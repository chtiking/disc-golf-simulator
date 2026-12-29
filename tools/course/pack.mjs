import zlib from 'zlib';import fs from 'fs';
/** Typed arrays -> one deflated, base64 JSON file. */
export function pack(file, arrays, meta = {}) {
  const parts = [], idx = []; let off = 0;
  for (const [name, a] of Object.entries(arrays)) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; idx.push([name, a.constructor.name, off, a.length]); parts.push(b, Buffer.alloc(pad)); off += b.length + pad; }
  const raw = Buffer.concat(parts), z = zlib.deflateRawSync(raw, { level: 9 }); fs.writeFileSync(file, JSON.stringify({ meta, idx, data: z.toString('base64') })); console.log(file, raw.length, '->', fs.statSync(file).size);
}
