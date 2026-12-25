// Original geometric playing-card artwork for High-Low Stage (no external assets).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const r = Math.round(((bg >> 16) & 255) * (1 - alpha) + ((fg >> 16) & 255) * alpha);
  const g = Math.round(((bg >> 8) & 255) * (1 - alpha) + ((fg >> 8) & 255) * alpha);
  const b = Math.round((bg & 255) * (1 - alpha) + (fg & 255) * alpha);
  return (r << 16) | (g << 8) | b;
}

function sdRoundedBox(px, py, hx, hy, r) {
  const qx = Math.abs(px) - hx + r;
  const qy = Math.abs(py) - hy + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return out + Math.min(Math.max(qx, qy), 0) - r;
}

function sdDiamond(px, py, rx, ry) {
  const ax = Math.abs(px) / rx;
  const ay = Math.abs(py) / ry;
  return (ax + ay - 1) * Math.min(rx, ry) * 0.7071;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

const BG = 0x22362d;       // deep matte forest slate
const CARD_BACK = 0x354d42;
const CARD = 0xfaf7ef;     // warm porcelain ivory
const CARD_EDGE = 0xd6d0c2;
const RED = 0xa92525;      // classic poker crimson
const INK = 0x1c2320;      // deep charcoal ink

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const aa = 1.25 / n;
  const cov = d => Math.max(0, Math.min(1, 0.5 - d / aa));

  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1) + 1;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n - 0.5;
      const v = (y + 0.5) / n - 0.5;
      let col = BG;

      // Subtle back card tilted slightly counter-clockwise
      {
        const ang = -0.14;
        const c = Math.cos(ang), s = Math.sin(ang);
        const rx = (u + 0.055) * c - (v - 0.015) * s;
        const ry = (u + 0.055) * s + (v - 0.015) * c;
        const d = sdRoundedBox(rx, ry, 0.195, 0.275, 0.036);
        const a = cov(d);
        if (a > 0) col = blend(col, CARD_BACK, a);
        const ring = cov(Math.abs(d + 0.008) - 0.005);
        if (ring > 0) col = blend(col, 0x4c685b, ring * 0.7);
      }

      // Front hero card tilted slightly clockwise
      {
        const ang = 0.08;
        const c = Math.cos(ang), s = Math.sin(ang);
        const rx = (u - 0.035) * c - v * s;
        const ry = (u - 0.035) * s + v * c;
        const d = sdRoundedBox(rx, ry, 0.205, 0.285, 0.036);
        const shadow = cov(sdRoundedBox(rx + 0.018, ry - 0.022, 0.205, 0.285, 0.036) - 0.012);
        if (shadow > 0) col = blend(col, 0x101c16, shadow * 0.38);

        const cardA = cov(d);
        if (cardA > 0) {
          col = blend(col, CARD, cardA);
          const border = cov(Math.abs(d + 0.006) - 0.005);
          if (border > 0) col = blend(col, CARD_EDGE, border * 0.65);

          // Center classic diamond pip
          const dia = cov(sdDiamond(rx, ry, 0.088, 0.118));
          if (dia > 0) col = blend(col, RED, dia);

          // Top-left crisp upward chevron (higher)
          const up = Math.min(
            sdSegment(rx, ry, -0.145, -0.175, -0.115, -0.215),
            sdSegment(rx, ry, -0.115, -0.215, -0.085, -0.175)
          ) - 0.012;
          const upA = cov(up);
          if (upA > 0) col = blend(col, INK, upA);

          // Bottom-right crisp downward chevron (lower)
          const dn = Math.min(
            sdSegment(rx, ry, 0.085, 0.175, 0.115, 0.215),
            sdSegment(rx, ry, 0.115, 0.215, 0.145, 0.175)
          ) - 0.012;
          const dnA = cov(dn);
          if (dnA > 0) col = blend(col, RED, dnA);
        }
      }

      data.writeUIntBE(col, rowStart + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated custom icons: 180, 192, 512');
