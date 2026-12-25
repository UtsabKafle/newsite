import { PROJECT_SCHEMA_VERSION } from "../core/serializer.js";

const migrations = new Map();

export function migrateProject(project) {
  let current = structuredClone(project);
  let version = Number(current?.version ?? 0);
  if (version > PROJECT_SCHEMA_VERSION) {
    throw new Error(`Project schema version ${version} is newer than this application supports.`);
  }
  while (version < PROJECT_SCHEMA_VERSION) {
    const migration = migrations.get(version);
    if (!migration) throw new Error(`No migration path exists from project version ${version}.`);
    current = migration(current);
    version = Number(current.version);
  }
  return current;
}

export function registerMigration(fromVersion, migration) {
  migrations.set(fromVersion, migration);
}
