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
/** Tag of a byte string that holds CBOR itself, as inline datums and script references do. */
const EMBEDDED_CBOR = 24;
const BREAK = 0xff;

/** Throws when `hex` nests too deeply, or is cut off or malformed in a way that hides its depth. */
export function assertShallowCbor(hex: string): void {
  measure(Buffer.from(hex, 'hex'), 0);
}

function measure(bytes: Buffer, outer: number): void {
  const malformed = () => new Error('The data is not valid CBOR.');
  // Items still to come in each open container; Infinity until the break of an indefinite one.
  const open: number[] = [];
  let embedded = false;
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
    if (outer + open.length >= MAX_DEPTH) throw new Error('The data nests too deeply.');
    if (items === 0) finishItem();
    else open.push(items);
  };

  while (at < bytes.length) {
    const initial = bytes[at++]!;
    if (initial === BREAK) {
      if (open.pop() !== Infinity) throw malformed();
      finishItem();
      continue;
    }
    const major = initial >> 5;
    const info = initial & 0x1f;
    const indefinite = info === 31;
    let value = info;
    if (info >= 24 && info <= 27) {
      const size = 1 << (info - 24);
      if (at + size > bytes.length) throw malformed();
      value = 0;
      for (let i = 0; i < size; i++) value = value * 256 + bytes[at++]!;
    } else if (info > 27 && !indefinite) {
      throw malformed();
    }

    const content = embedded;
    embedded = false;
    if (indefinite) {
      if (major < BYTES || major > MAP) throw malformed();
      enter(Infinity);
    } else if (major === BYTES || major === TEXT) {
      if (value > bytes.length - at) throw malformed();
      if (content) measure(bytes.subarray(at, at + value), outer + open.length);
      at += value;
      finishItem();
    } else if (major === ARRAY || major === MAP) {
      enter(major === MAP ? value * 2 : value);
    } else if (major === TAG) {
      enter(1);
      embedded = value === EMBEDDED_CBOR;
    } else {
      finishItem();
    }
  }
  if (open.length > 0) throw malformed();
}
