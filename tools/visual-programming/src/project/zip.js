import { assertSafeProjectFilePath } from "../core/project-paths.js";

const CRC_TABLE = buildCrcTable();

export function createZip(entries) {
  if (!Array.isArray(entries)) throw new Error("ZIP entries must be an array.");
  if (entries.length > 65535) throw new Error("ZIP contains too many entries for the supported archive format.");
  const files = entries.map((entry) => normalizeEntry(entry));
  const seenPaths = new Set();
  for (const file of files) {
    const pathKey = file.path.toLocaleLowerCase("en-US");
    if (seenPaths.has(pathKey)) throw new Error(`ZIP contains a duplicate entry path '${file.path}'.`);
    seenPaths.add(pathKey);
  }
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const now = new Date();
  const { dosDate, dosTime } = toDosDateTime(now);

  for (const file of files) {
    const crc = crc32(file.data);
    const localHeader = concatUint8([
      u32(0x04034b50),
      u16(20),
      u16(0x0800),
      u16(0),
      u16(dosTime),
      u16(dosDate),
      u32(crc),
      u32(file.data.length),
      u32(file.data.length),
      u16(file.name.length),
      u16(0),
      file.name,
      file.data
    ]);
    localParts.push(localHeader);

    const centralHeader = concatUint8([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0x0800),
      u16(0),
      u16(dosTime),
      u16(dosDate),
      u32(crc),
      u32(file.data.length),
      u32(file.data.length),
      u16(file.name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      file.name
    ]);
    centralParts.push(centralHeader);
    offset += localHeader.length;
  }

  const centralDirectory = concatUint8(centralParts);
  const localDirectory = concatUint8(localParts);
  const end = concatUint8([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralDirectory.length),
    u32(localDirectory.length),
    u16(0)
  ]);

  return new Blob([localDirectory, centralDirectory, end], { type: "application/zip" });
}

function normalizeEntry(entry) {
  const encoder = new TextEncoder();
  const safePath = assertSafeProjectFilePath(entry?.path, { label: "ZIP entry path" });
  const name = encoder.encode(safePath);
  const data = entry.content instanceof Uint8Array ? entry.content : encoder.encode(String(entry.content ?? ""));
  if (name.length > 65535) throw new Error(`ZIP entry path '${safePath}' is too long.`);
  if (data.length > 0xffffffff) throw new Error(`ZIP entry '${safePath}' is too large for the supported archive format.`);
  return { path: safePath, name, data };
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

function buildCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}

function toDosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  return {
    dosTime: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    dosDate: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}

function u16(value) {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, value, true);
  return bytes;
}

function u32(value) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value >>> 0, true);
  return bytes;
}

function concatUint8(parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}
