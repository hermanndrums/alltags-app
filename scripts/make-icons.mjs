// Erzeugt einfache App-Icons (dunkles Quadrat mit weißem Haken) ohne Zusatzpakete.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function icon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const s = size / 24, w = 2.6 * s;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const d = Math.min(distToSeg(x, y, 6 * s, 12.5 * s, 10 * s, 16.5 * s), distToSeg(x, y, 10 * s, 16.5 * s, 18 * s, 7.5 * s));
      const a = Math.max(0, Math.min(1, w - d));
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = Math.round(0x1c + (0xff - 0x1c) * a); raw[o + 1] = Math.round(0x1b + (0xff - 0x1b) * a); raw[o + 2] = Math.round(0x1a + (0xff - 0x1a) * a); raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

for (const n of [192, 512]) writeFileSync(`public/icon-${n}.png`, icon(n));
writeFileSync('public/apple-touch-icon.png', icon(180));
console.log('Icons geschrieben');
