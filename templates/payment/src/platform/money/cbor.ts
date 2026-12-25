// A strict reader of the CBOR of a transaction, enough to check it before signing. It refuses what
// could be read in two ways: a key that appears twice in a map, or bytes left over at the end.

export type Cbor = bigint | string | boolean | null | Uint8Array | Cbor[] | CborMap | CborTag;
export type CborMap = { map: [Cbor, Cbor][] };
export type CborTag = { tag: number; value: Cbor };

const MAX_BYTES = 64 * 1024;
const MAX_DEPTH = 64;

export function decodeHex(hex: string): Cbor {
  if (!hex || hex.length > MAX_BYTES * 2 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error('Not hex, or too long.');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return decode(bytes);
}

export function decode(bytes: Uint8Array): Cbor {
  let at = 0;
  const fail = () => new Error('Not valid CBOR.');
  const byte = (): number => {
    const next = bytes[at++];
    if (next === undefined) throw fail();
    return next;
  };
  const take = (length: number): Uint8Array => {
    if (length > bytes.length - at) throw fail();
    at += length;
    return bytes.slice(at - length, at);
  };
  /** The number after the first byte of an item, or null for one of indefinite length. */
  const argument = (info: number): bigint | null => {
    if (info < 24) return BigInt(info);
    if (info === 31) return null;
    if (info > 27) throw fail();
    return take(1 << (info - 24)).reduce((value, next) => (value << 8n) | BigInt(next), 0n);
  };
  const atBreak = () => (bytes[at] === 0xff ? (at++, true) : false);

  function item(depth: number): Cbor {
    if (depth > MAX_DEPTH) throw fail();
    const first = byte();
    const major = first >> 5;
    const info = first & 31;
    if (major === 7) {
      if (info === 20 || info === 21) return info === 21;
      if (info === 22) return null;
      throw fail();
    }
    const value = argument(info);
    switch (major) {
      case 0:
      case 1:
        if (value === null) throw fail();
        return major === 0 ? value : -1n - value;
      case 2:
      case 3: {
        let content: Uint8Array;
        if (value !== null) content = take(Number(value));
        else {
          // Chunks of one string, each with its own length.
          const chunks: number[] = [];
          while (!atBreak()) {
            const head = byte();
            const length = head >> 5 === major ? argument(head & 31) : null;
            if (length === null) throw fail();
            chunks.push(...take(Number(length)));
          }
          content = Uint8Array.from(chunks);
        }
        return major === 2 ? content : new TextDecoder().decode(content);
      }
      case 4:
      case 5: {
        const items: Cbor[] = [];
        const each = major === 4 ? 1 : 2;
        if (value === null) while (!atBreak()) items.push(item(depth + 1));
        // Every item takes a byte, so a count beyond what is left is a lie.
        else {
          if (value * BigInt(each) > BigInt(bytes.length - at)) throw fail();
          for (let i = 0; i < Number(value) * each; i++) items.push(item(depth + 1));
        }
        if (major === 4) return items;
        if (items.length % 2 !== 0) throw fail();
        const map: [Cbor, Cbor][] = [];
        const keys = new Set<string>();
        for (let i = 0; i < items.length; i += 2) {
          const key = nameOf(items[i]!);
          if (keys.has(key)) throw new Error('A key appears twice.');
          keys.add(key);
          map.push([items[i]!, items[i + 1]!]);
        }
        return { map };
      }
      default:
        if (value === null) throw fail();
        return { tag: Number(value), value: item(depth + 1) };
    }
  }

  const result = item(0);
  if (at !== bytes.length) throw fail();
  return result;
}

/** The same string for the same value, however it was written. */
function nameOf(value: Cbor): string {
  if (typeof value === 'bigint') return `i${value}`;
  if (value instanceof Uint8Array) return `b${value.join('.')}`;
  if (Array.isArray(value)) return `[${value.map(nameOf).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if ('tag' in value) return `t${value.tag}(${nameOf(value.value)})`;
  return `{${value.map.map(([key, item]) => `${nameOf(key)}:${nameOf(item)}`).join(',')}}`;
}
