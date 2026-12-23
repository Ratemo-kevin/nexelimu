import * as SQLite from "expo-sqlite";

export const localDb = SQLite.openDatabaseSync("nexelimu_offline.db");

export function initOfflineTables() {
  localDb.execSync(`
    CREATE TABLE IF NOT EXISTS cached_bundle (
      slug TEXT PRIMARY KEY,
      json_payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      mutation_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

export function saveCachedBundle(slug: string, payload: unknown) {
  localDb.runSync(
    "INSERT OR REPLACE INTO cached_bundle (slug, json_payload, updated_at) VALUES (?, ?, ?)",
    [slug, JSON.stringify(payload), new Date().toISOString()]
  );
}

export function getCachedBundle<T>(slug: string): T | null {
  const row = localDb.getFirstSync<{ json_payload: string }>(
    "SELECT json_payload FROM cached_bundle WHERE slug = ?",
    [slug]
  );
  return row ? (JSON.parse(row.json_payload) as T) : null;
}

export function enqueueOfflineMutation(schoolId: string, type: "ROLL_CALL" | "EXAM_MARK", payload: unknown) {
  const id = `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  localDb.runSync(
    "INSERT INTO sync_outbox (id, school_id, mutation_type, payload_json, created_at) VALUES (?, ?, ?, ?, ?)",
    [id, schoolId, type, JSON.stringify(payload), new Date().toISOString()]
  );
}

export function getOutboxCount(): number {
  const row = localDb.getFirstSync<{ cnt: number }>("SELECT COUNT(*) as cnt FROM sync_outbox");
  return row?.cnt || 0;
}

export async function flushOutboxToServer(apiBaseUrl: string, schoolId: string): Promise<number> {
  const rows = localDb.getAllSync<{ id: string; mutation_type: string; payload_json: string }>(
    "SELECT id, mutation_type, payload_json FROM sync_outbox WHERE school_id = ?",
    [schoolId]
  );
  if (rows.length === 0) return 0;

  const res = await fetch(`${apiBaseUrl}/api/mobile/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      schoolId,
      mutations: rows.map((r) => ({ id: r.id, type: r.mutation_type, payload: JSON.parse(r.payload_json) })),
    }),
  });
  if (!res.ok) throw new Error("Offline sync failed");
  const { ackIds } = (await res.json()) as { ackIds: string[] };
  for (const id of ackIds) {
    localDb.runSync("DELETE FROM sync_outbox WHERE id = ?", [id]);
  }
  return ackIds.length;
}
