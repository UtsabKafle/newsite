const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const WINDOWS_DRIVE_PATH = /^[A-Za-z]:(?:\/|$)/;

/**
 * Validate a path that will be stored as a project file or archive entry.
 *
 * Project file paths are intentionally stricter than references inside source
 * code. They must already be canonical, relative POSIX-style paths so the same
 * value can safely cross browser, JSON, ZIP, and host-integration boundaries.
 */
export function assertSafeProjectFilePath(path, { label = "Project file path" } = {}) {
  if (typeof path !== "string") throw new Error(`${label} must be text.`);
  const value = path.trim();
  if (!value) throw new Error(`${label} cannot be empty.`);
  if (value !== path) throw new Error(`${label} cannot start or end with whitespace.`);
  validatePathForm(value, label);

  // Defense against traversal strings that become dangerous only after a
  // downstream URL/decode step (for example "%2e%2e/%2f..."). A normal
  // percent-encoded filename remains valid as long as its decoded form is also
  // a safe relative path.
  let decoded = value;
  for (let pass = 0; pass < 4; pass += 1) {
    let next;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) break;
    validatePathForm(next, label);
    decoded = next;
  }
  return value;
}

/** Normalize project-relative references without consulting the host filesystem. */
export function normalizeProjectPath(path) {
  const parts = String(path ?? "").replaceAll("\\", "/").split("/");
  const output = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") output.pop();
    else output.push(part);
  }
  return output.join("/");
}

/** Resolve an HTML/CSS-style project reference without fetching it. */
export function resolveProjectReference(fromPath, reference) {
  const raw = String(reference ?? "").trim();
  if (!raw) return { kind: "missing", path: "" };
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return { kind: "external", path: raw };
  const clean = raw.split("#", 1)[0].split("?", 1)[0];
  if (!clean) return { kind: "missing", path: "" };
  if (clean.startsWith("/")) return { kind: "internal", path: normalizeProjectPath(clean.slice(1)) };
  const base = normalizeProjectPath(fromPath).split("/").filter(Boolean);
  base.pop();
  return { kind: "internal", path: normalizeProjectPath([...base, clean].join("/")) };
}

/** Resolve a JavaScript module specifier conservatively. Bare package names are external. */
export function resolveJavaScriptModuleReference(fromPath, reference) {
  const raw = String(reference ?? "").trim();
  if (!raw) return { kind: "missing", path: "" };
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return { kind: "external", path: raw };
  if (!raw.startsWith(".") && !raw.startsWith("/")) return { kind: "external", path: raw, package: true };
  return resolveProjectReference(fromPath, raw);
}

export function relativeProjectPath(fromPath, toPath) {
  const from = normalizeProjectPath(fromPath);
  const to = normalizeProjectPath(toPath);
  const fromParts = from.split("/").filter(Boolean);
  fromParts.pop();
  const toParts = to.split("/").filter(Boolean);
  let shared = 0;
  while (shared < fromParts.length && shared < toParts.length && fromParts[shared] === toParts[shared]) shared += 1;
  const up = Array.from({ length: fromParts.length - shared }, () => "..");
  const down = toParts.slice(shared);
  const output = [...up, ...down].join("/");
  return output || toParts.at(-1) || "";
}

function validatePathForm(value, label) {
  if (CONTROL_CHARACTERS.test(value)) throw new Error(`${label} contains a control character.`);
  if (value.includes("\\")) throw new Error(`${label} must use forward slashes, not backslashes.`);
  if (value.startsWith("/") || value.startsWith("//")) throw new Error(`${label} must be relative.`);
  if (WINDOWS_DRIVE_PATH.test(value)) throw new Error(`${label} cannot use a Windows drive path.`);

  const segments = value.split("/");
  if (segments.some((segment) => segment === "")) throw new Error(`${label} contains an empty path segment.`);
  if (segments.some((segment) => segment === "." || segment === "..")) throw new Error(`${label} cannot contain '.' or '..' path segments.`);
}
