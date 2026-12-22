// The WASM libraries read CBOR recursively. Deep enough data overflows their stack and leaves the
// instance broken for every later request, so anything from outside is checked here first.

export const MAX_CBOR_DEPTH = 64

const BREAK = 0xff
/** Marks a container whose length ends with a break instead of a count. */
const INDEFINITE = -1

/**
 * True when `hex` is a complete CBOR item of at most `maxBytes` that nests no deeper than
 * MAX_CBOR_DEPTH, counting CBOR carried inside byte strings. Uses no recursion.
 */
export function isSafeCbor(hex: string, maxBytes: number): boolean {
  if (hex.length === 0 || hex.length > maxBytes * 2 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return false
  }
  // Byte strings still to be looked into, with the depth they sit at.
  const embedded: { data: Buffer; depth: number }[] = []
  if (walk(Buffer.from(hex, 'hex'), 0, embedded) !== 'complete') return false

  for (let next = embedded.pop(); next; next = embedded.pop()) {
    // A byte string need not hold CBOR at all: only its nesting matters.
    if (walk(next.data, next.depth, embedded) === 'too-deep') return false
  }
  return true
}

function walk(data: Buffer, baseDepth: number, embedded: { data: Buffer; depth: number }[]) {
  /** Items left in each open container. */
  const open: number[] = []
  let offset = 0
  let items = 0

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
    let argument = info
    if (info >= 24 && info <= 27) {
      const size = 1 << (info - 24)
      if (offset + size > data.length) return 'malformed'
      argument = 0
      for (let i = 0; i < size; i++) argument = argument * 256 + data[offset++]!
    } else if (info > 27 && (info !== 31 || major < 2 || major > 5)) {
      return 'malformed'
    }

    let children = 0
    if (info === 31 && major >= 2 && major <= 5) children = INDEFINITE
    else if (major === 2 || major === 3) {
      if (offset + argument > data.length) return 'malformed'
      // Too short to nest past the limit otherwise: hashes, keys and signatures.
      if (major === 2 && argument > MAX_CBOR_DEPTH) {
        embedded.push({ data: data.subarray(offset, offset + argument), depth: baseDepth + open.length + 1 })
      }
      offset += argument
    } else if (major === 4) children = argument
    else if (major === 5) children = argument * 2
    else if (major === 6) children = 1

    if (children === 0) close()
    else {
      open.push(children)
      if (baseDepth + open.length > MAX_CBOR_DEPTH) return 'too-deep'
    }
  }
  return open.length === 0 && items === 1 ? 'complete' : 'malformed'
}
