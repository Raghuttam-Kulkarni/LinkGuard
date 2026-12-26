#!/usr/bin/env node
/**
 * scripts/package-extension.js
 *
 * Cross-platform (Node.js standard library only) script that zips
 * `apps/extension/dist/` into `linkguard-extension.zip` at the repo root,
 * suitable for GitHub Releases and Microsoft Edge Add-ons upload.
 *
 * No external dependencies: works on Windows, macOS, and Linux.
 *
 * Usage:
 *   npm run package:extension
 *   # or: node scripts/package-extension.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'apps', 'extension', 'dist');
const OUT_ZIP = path.join(ROOT, 'linkguard-extension.zip');

if (!fs.existsSync(DIST_DIR)) {
  console.error(`Error: ${DIST_DIR} does not exist. Run "npm run build:extension" first.`);
  process.exit(1);
}

// Collect every file under dist/, keyed by a forward-slash relative path, then
// sort for deterministic, reproducible output.
const files = [];
function walk(dir, base) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = base ? base + '/' + entry.name : entry.name;
    if (entry.isDirectory()) {
      walk(full, rel);
    } else {
      files.push({ full, rel });
    }
  }
}
walk(DIST_DIR, '');
files.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));

// CRC32 lookup table.
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

// Convert a JS Date to MS-DOS time/date used by ZIP headers.
function dosDateTime(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const seconds = d.getSeconds();
  const dosTime = ((hours << 11) | (minutes << 5) | (seconds >>> 1)) >>> 0;
  const dosDate = (((year - 1980) << 9) | (month << 5) | day) >>> 0;
  return { dosTime, dosDate };
}

const chunks = [];
let offset = 0;
const centralEntries = [];

for (const file of files) {
  const content = fs.readFileSync(file.full);
  const compressed = zlib.deflateRawSync(content, { level: 9 });
  const crc = crc32(content) >>> 0;
  const { dosTime, dosDate } = dosDateTime(fs.statSync(file.full).mtime);
  const nameBuf = Buffer.from(file.rel, 'utf8');

  // Local file header.
  const localHeader = Buffer.alloc(30 + nameBuf.length);
  localHeader.writeUInt32LE(0x04034b50, 0); // signature
  localHeader.writeUInt16LE(20, 4); // version needed to extract
  localHeader.writeUInt16LE(0, 6); // general purpose bit flag
  localHeader.writeUInt16LE(8, 8); // compression method: deflate
  localHeader.writeUInt16LE(dosTime, 10);
  localHeader.writeUInt16LE(dosDate, 12);
  localHeader.writeUInt32LE(crc, 14);
  localHeader.writeUInt32LE(compressed.length, 18); // compressed size
  localHeader.writeUInt32LE(content.length, 22); // uncompressed size
  localHeader.writeUInt16LE(nameBuf.length, 26);
  localHeader.writeUInt16LE(0, 28); // extra field length
  nameBuf.copy(localHeader, 30);

  chunks.push(localHeader);
  chunks.push(compressed);

  // Central directory entry.
  const centralHeader = Buffer.alloc(46 + nameBuf.length);
  centralHeader.writeUInt32LE(0x02014b50, 0); // signature
  centralHeader.writeUInt16LE(20, 4); // version made by
  centralHeader.writeUInt16LE(20, 6); // version needed to extract
  centralHeader.writeUInt16LE(0, 8); // general purpose bit flag
  centralHeader.writeUInt16LE(8, 10); // compression method: deflate
  centralHeader.writeUInt16LE(dosTime, 12);
  centralHeader.writeUInt16LE(dosDate, 14);
  centralHeader.writeUInt32LE(crc, 16);
  centralHeader.writeUInt32LE(compressed.length, 20);
  centralHeader.writeUInt32LE(content.length, 24);
  centralHeader.writeUInt16LE(nameBuf.length, 28);
  centralHeader.writeUInt16LE(0, 30); // extra field length
  centralHeader.writeUInt16LE(0, 32); // file comment length
  centralHeader.writeUInt16LE(0, 34); // disk start number
  centralHeader.writeUInt16LE(0, 36); // internal file attributes
  centralHeader.writeUInt16LE(0, 38); // external file attributes
  centralHeader.writeUInt32LE(offset, 42); // relative offset of local header
  nameBuf.copy(centralHeader, 46);

  centralEntries.push(centralHeader);
  offset += localHeader.length + compressed.length;
}

// End of central directory.
const centralDirStart = offset;
const centralDirBuffer = Buffer.concat(centralEntries);
chunks.push(centralDirBuffer);
offset += centralDirBuffer.length;

const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0); // signature
eocd.writeUInt16LE(0, 4); // number of this disk
eocd.writeUInt16LE(0, 6); // disk where central directory starts
eocd.writeUInt16LE(centralEntries.length, 8); // entries on this disk
eocd.writeUInt16LE(centralEntries.length, 10); // total entries
eocd.writeUInt32LE(centralDirBuffer.length, 12); // central directory size
eocd.writeUInt32LE(centralDirStart, 16); // central directory offset
eocd.writeUInt16LE(0, 20); // comment length
chunks.push(eocd);

fs.writeFileSync(OUT_ZIP, Buffer.concat(chunks));
console.log(
  `Created ${path.relative(ROOT, OUT_ZIP)} (${files.length} files, ${fs.statSync(OUT_ZIP).size} bytes)`
);