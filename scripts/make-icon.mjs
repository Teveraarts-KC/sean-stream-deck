// Draws build/icon.png (512×512): three coloured bars on a dark rounded square. No image libraries needed.
import fs from 'node:fs';
import zlib from 'node:zlib';

const S = 512;
const px = Buffer.alloc(S * S * 4);

function inRounded(x, y, x0, y0, w, h, r) {
  const cx = Math.min(Math.max(x, x0 + r), x0 + w - r);
  const cy = Math.min(Math.max(y, y0 + r), y0 + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r && x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
}
function paint(x0, y0, w, h, r, [cr, cg, cb]) {
  for (let y = Math.floor(y0); y < y0 + h; y++)
    for (let x = Math.floor(x0); x < x0 + w; x++)
      if (inRounded(x + 0.5, y + 0.5, x0, y0, w, h, r)) px.set([cr, cg, cb, 255], (y * S + x) * 4);
}

paint(16, 16, 480, 480, 96, [22, 27, 36]);
const bars = [
  { y: 104, fill: 0.92, c: [226, 87, 76] },
  { y: 220, fill: 0.62, c: [76, 141, 226] },
  { y: 336, fill: 0.35, c: [166, 110, 226] },
];
for (const b of bars) {
  paint(80, b.y, 352, 72, 24, [8, 10, 14]);
  paint(80, b.y, Math.max(48, 352 * b.fill), 72, 24, b.c);
}

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0);
ihdr.writeUInt32BE(S, 4);
ihdr.set([8, 6, 0, 0, 0], 8);
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync(
  'build/icon.png',
  Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]),
);
console.log('build/icon.png written');
