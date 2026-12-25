export function stableImportId(prefix, ...parts) {
  const input = parts.map((part) => String(part ?? "")).join("\u0000");
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${prefix}_${hash.toString(36).padStart(7, "0")}`;
}
