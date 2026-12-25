/**
 * Small rollback boundary used only inside the already-staged Source Import
 * project. It snapshots the file records that a one-file import may replace,
 * plus the workspace pointers that importer setup can change. This avoids
 * cloning the complete growing project for every source file while preserving
 * per-file failure isolation.
 */
export function beginSourceFileProjectTransaction(project, paths) {
  if (!project?.files || !Array.isArray(paths)) throw new Error("A project and source paths are required for staged file mutation.");
  const uniquePaths = [...new Set(paths)];
  const files = uniquePaths.map((path) => {
    const index = project.files.findIndex((file) => file.path === path);
    return { path, index, file: index >= 0 ? structuredClone(project.files[index]) : null };
  });
  const workspaceFiles = structuredClone(project.workspace?.files ?? {});
  const activeFileId = project.activeFileId ?? null;
  const selectedIds = structuredClone(project.workspace?.selectedIds ?? []);
  let active = true;

  return {
    commit() { active = false; },
    rollback() {
      if (!active) return;
      for (const snapshot of files) {
        const currentIndex = project.files.findIndex((file) => file.path === snapshot.path);
        if (!snapshot.file) {
          if (currentIndex >= 0) project.files.splice(currentIndex, 1);
          continue;
        }
        const restored = structuredClone(snapshot.file);
        if (currentIndex >= 0) project.files[currentIndex] = restored;
        else project.files.splice(Math.min(snapshot.index, project.files.length), 0, restored);
      }
      project.workspace ??= {};
      project.workspace.files = structuredClone(workspaceFiles);
      project.workspace.selectedIds = structuredClone(selectedIds);
      project.activeFileId = activeFileId;
      active = false;
    }
  };
}
