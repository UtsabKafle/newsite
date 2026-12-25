import { serializeProject } from "../core/serializer.js";
import { assertSafeProjectFilePath } from "../core/project-paths.js";
import { createZip } from "./zip.js";

export function exportProjectJson(project) {
  const blob = new Blob([serializeProject(project)], { type: "application/json" });
  downloadBlob(blob, `${slug(project.metadata.name)}.nexora-blocks.json`);
}

export function exportSourceZip(project) {
  const entries = project.files.map((file) => ({ path: file.path, content: file.generatedSource ?? "" }));
  const manifest = {
    generatedBy: "NEXORA Visual Block Programming",
    project: project.metadata.name,
    schemaVersion: project.version,
    files: entries.map((entry) => entry.path)
  };
  entries.push({ path: "nexora-project.json", content: JSON.stringify(manifest, null, 2) });
  downloadBlob(createZip(entries), `${slug(project.metadata.name)}-source.zip`);
}

export function downloadSourceFile(file) {
  const safePath = assertSafeProjectFilePath(file.path, { label: "Source file path" });
  const blob = new Blob([file.generatedSource ?? ""], { type: sourceMime(file.language) });
  downloadBlob(blob, safePath.split("/").at(-1));
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readTextFile(file) {
  if (!file) throw new Error("No file was selected.");
  const text = await file.text();
  if (!text.trim()) throw new Error("The selected file is empty.");
  return text;
}

function sourceMime(language) {
  if (language === "html") return "text/html";
  if (language === "css") return "text/css";
  if (language === "javascript") return "text/javascript";
  if (language === "python") return "text/x-python";
  return "text/plain";
}

function slug(value) {
  return String(value || "nexora-project")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "nexora-project";
}
