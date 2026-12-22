// The WASM libraries read CBOR recursively. Deep enough data overflows their stack and leaves the
// instance broken for every later request, so anything from outside is checked here first.

export const MAX_CBOR_DEPTH = 64

const BREAK = 0xff
/** Marks a container whose length ends with a break instead of a count. */
const INDEFINITE = -1

/**
 * True when `hex` is a complete CBOR item of at most `maxBytes` that nests no deeper than
 * MAX_CBOR_DEPTH, counting CBOR carried inside byte strings (tagged 24 or not, also when split
 * into chunks). Uses no recursion.
 *
 * Where the libraries are known to decode a byte string (tag 24, and the protected header that
 * starts a COSE_Sign1) it must be complete CBOR however short it is, which also refuses element
 * counts far beyond what is there. Other short byte strings are hashes and keys, not CBOR.
 */
export function isSafeCbor(hex: string, maxBytes: number): boolean {
  if (hex.length === 0 || hex.length > maxBytes * 2 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return false
  }
  // Byte strings still to be looked into, with the depth they sit at.
  const embedded: Embedded[] = []
  if (walk(Buffer.from(hex, 'hex'), 0, embedded) !== 'complete') return false

  for (let next = embedded.pop(); next; next = embedded.pop()) {
    const result = walk(next.data, next.depth, embedded)
    // A byte string need not hold CBOR at all: then only its nesting matters.
    if (result === 'too-deep' || (next.isCbor && result !== 'complete')) return false
  }
  return true
}

/** A byte string still to be looked into. */
interface Embedded {
  data: Buffer
  depth: number
  isCbor: boolean
}

const EMBEDDED_CBOR_TAG = 24

function walk(data: Buffer, baseDepth: number, embedded: Embedded[]) {
  /** Items left in each open container. */
  const open: number[] = []
  let offset = 0
  let items = 0
  let afterTag24 = false
  // Where the first element of an outermost array starts (after COSE_Sign1's optional tag 18).
  const arrayStart = data[0] === 0xd2 ? 1 : 0
  const protectedHeaderAt = baseDepth === 0 && (data[arrayStart] ?? 0) >> 5 === 4 ? arrayStart + 1 : -1

  /** Reads the length or value that follows the first byte of an item. Null when cut off. */
  const argumentOf = (info: number): number | null => {
    if (info < 24) return info
    if (info > 27) return null
    const size = 1 << (info - 24)
    if (offset + size > data.length) return null
    let value = 0
    for (let i = 0; i < size; i++) value = value * 256 + data[offset++]!
    return value
  }

  const lookInside = (bytes: Buffer, isCbor: boolean) => {
    // Anything else this short cannot nest past the limit: hashes, keys and signatures.
    if (bytes.length > (isCbor ? 0 : MAX_CBOR_DEPTH)) {
      embedded.push({ data: bytes, depth: baseDepth + open.length + 1, isCbor })
    }
  }

  const close = () => {
    for (let top = open.length - 1; top >= 0 && open[top] !== INDEFINITE; top--) {
      open[top]!--
      if (open[top] !== 0) return
      open.pop()
    }
    if (open.length === 0) items++
  }

  while (offset < data.length) {
    const byte = data[offset++]!
    if (byte === BREAK) {
      if (open.pop() !== INDEFINITE) return 'malformed'
      close()
      continue
    }
    const major = byte >> 5
    const info = byte & 31
    const holdsCbor = afterTag24 || offset - 1 === protectedHeaderAt
    afterTag24 = false
    if (info === 31) {
      if (major < 2 || major > 5) return 'malformed'
      // A byte string in chunks is read as one by the libraries, so look into it as one.
      if (major === 2) {
        const chunks: Buffer[] = []
        while (data[offset] !== BREAK) {
          const head = data[offset++]
          const length = head === undefined || head >> 5 !== 2 ? null : argumentOf(head & 31)
          if (length === null || offset + length > data.length) return 'malformed'
          chunks.push(data.subarray(offset, offset + length))
          offset += length
        }
        offset++
        lookInside(Buffer.concat(chunks), holdsCbor)
        close()
        continue
      }
    }
    const argument = info === 31 ? INDEFINITE : argumentOf(info)
    if (argument === null) return 'malformed'

    let children = 0
    if (info === 31) children = INDEFINITE
    else if (major === 2 || major === 3) {
      if (offset + argument > data.length) return 'malformed'
      if (major === 2) lookInside(data.subarray(offset, offset + argument), holdsCbor)
      offset += argument
    } else if (major === 4) children = argument
    else if (major === 5) children = argument * 2
    else if (major === 6) {
      children = 1
      afterTag24 = argument === EMBEDDED_CBOR_TAG
    }

    if (children === 0) close()
    else {
      open.push(children)
      if (baseDepth + open.length > MAX_CBOR_DEPTH) return 'too-deep'
    }
  }
  return open.length === 0 && items === 1 ? 'complete' : 'malformed'
}
