/*
 * The WASM libraries decode CBOR recursively. A few thousand levels overflow their stack, and every
 * later call in the process fails too, so data from a request is measured before they see it.
 */

/** Far deeper than any real transaction, far shallower than what breaks the libraries. */
const MAX_DEPTH = 256;

const BYTES = 2;
const TEXT = 3;
const ARRAY = 4;
const MAP = 5;
const TAG = 6;
const BREAK = 0xff;

/**
 * A byte string may hold CBOR itself, as inline datums and script references do, and the libraries
 * read it too. Each is measured on top of the depth it sits at.
 */
interface Embedded {
  bytes: Buffer;
  depth: number;
}

/** Throws when `hex` nests too deeply, or is cut off or malformed in a way that hides its depth. */
export function assertShallowCbor(hex: string): void {
  // A list to work through, not recursion: data can hold data as often as its length allows.
  const embedded: Embedded[] = [];
  if (!measure({ bytes: Buffer.from(hex, 'hex'), depth: 0 }, embedded)) throw new Error('The data is not valid CBOR.');
  // A byte string need not hold CBOR at all (hashes, keys), so only its nesting matters.
  for (let next = embedded.pop(); next; next = embedded.pop()) measure(next, embedded);
}

/**
 * Walks one piece of CBOR, adding the byte strings it holds to `embedded`. Throws past the depth
 * limit and returns false where the data stops being CBOR.
 */
function measure({ bytes, depth }: Embedded, embedded: Embedded[]): boolean {
  // Items still to come in each open container; Infinity until the break of an indefinite one.
  const open: number[] = [];
  let at = 0;

  const finishItem = () => {
    while (open.length > 0) {
      const left = open[open.length - 1]! - 1;
      open[open.length - 1] = left;
      if (left > 0) return;
      open.pop();
    }
  };
  const enter = (items: number) => {
    if (depth + open.length >= MAX_DEPTH) throw new Error('The data nests too deeply.');
    if (items === 0) finishItem();
    else open.push(items);
  };
  /** The length or value that follows the first byte of an item. */
  const argument = (info: number): number | undefined => {
    if (info < 24) return info;
    const size = 1 << (info - 24);
    if (info > 27 || at + size > bytes.length) return undefined;
    let value = 0;
    for (let i = 0; i < size; i++) value = value * 256 + bytes[at++]!;
    return value;
  };
  /** The content of a string of `length` bytes, or undefined when it is cut off. */
  const take = (length: number | undefined): Buffer | undefined => {
    if (length === undefined || length > bytes.length - at) return undefined;
    at += length;
    return bytes.subarray(at - length, at);
  };
  const lookInside = (content: Buffer) => embedded.push({ bytes: content, depth: depth + open.length });

  while (at < bytes.length) {
    const initial = bytes[at++]!;
    if (initial === BREAK) {
      if (open.pop() !== Infinity) return false;
      finishItem();
      continue;
    }
    const major = initial >> 5;
    const info = initial & 0x1f;

    if (info === 31) {
      if (major < BYTES || major > MAP) return false;
      if (major !== BYTES) {
        enter(Infinity);
        continue;
      }
      // The libraries read the chunks of a byte string as one, so they are joined before looking.
      const chunks: Buffer[] = [];
      while (bytes[at] !== BREAK) {
        const head = bytes[at++];
        const chunk = head === undefined || head >> 5 !== BYTES ? undefined : take(argument(head & 0x1f));
        if (!chunk) return false;
        chunks.push(chunk);
      }
      at++;
      lookInside(Buffer.concat(chunks));
      finishItem();
      continue;
    }

    const value = argument(info);
    if (value === undefined) return false;
    if (major === BYTES || major === TEXT) {
      const content = take(value);
      if (!content) return false;
      if (major === BYTES) lookInside(content);
      finishItem();
    } else if (major === ARRAY || major === MAP) {
      enter(major === MAP ? value * 2 : value);
    } else if (major === TAG) {
      enter(1);
    } else {
      finishItem();
    }
  }
  return open.length === 0;
}
