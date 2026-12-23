import * as SQLite from "expo-sqlite";

let dbInstance: SQLite.SQLiteDatabase | null = null;
const memoryBundles = new Map<string, string>();
let memoryOutbox: Array<{ id: string; school_id: string; mutation_type: string; payload_json: string; created_at: string }> = [];

function getDb(): SQLite.SQLiteDatabase | null {
  if (dbInstance) return dbInstance;
  try {
    dbInstance = SQLite.openDatabaseSync("nexelimu_offline.db");
    dbInstance.execSync(`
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
    return dbInstance;
  } catch {
    return null;
  }
}

export function initOfflineTables() {
  getDb();
}

export function saveCachedBundle(slug: string, payload: unknown) {
  const json = JSON.stringify(payload);
  const db = getDb();
  if (db) {
    db.runSync("INSERT OR REPLACE INTO cached_bundle (slug, json_payload, updated_at) VALUES (?, ?, ?)", [
      slug,
      json,
      new Date().toISOString(),
    ]);
  } else {
    memoryBundles.set(slug, json);
  }
}

export function getCachedBundle<T>(slug: string): T | null {
  const db = getDb();
  if (db) {
    const row = db.getFirstSync<{ json_payload: string }>("SELECT json_payload FROM cached_bundle WHERE slug = ?", [slug]);
    return row ? (JSON.parse(row.json_payload) as T) : null;
  }
  const mem = memoryBundles.get(slug);
  return mem ? (JSON.parse(mem) as T) : null;
}

export function enqueueOfflineMutation(schoolId: string, type: "ROLL_CALL" | "EXAM_MARK", payload: unknown) {
  const id = `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payloadJson = JSON.stringify(payload);
  const createdAt = new Date().toISOString();
  const db = getDb();
  if (db) {
    db.runSync("INSERT INTO sync_outbox (id, school_id, mutation_type, payload_json, created_at) VALUES (?, ?, ?, ?, ?)", [
      id,
      schoolId,
      type,
      payloadJson,
      createdAt,
    ]);
  } else {
    memoryOutbox.push({ id, school_id: schoolId, mutation_type: type, payload_json: payloadJson, created_at: createdAt });
  }
}

export function getOutboxCount(): number {
  const db = getDb();
  if (db) {
    const row = db.getFirstSync<{ cnt: number }>("SELECT COUNT(*) as cnt FROM sync_outbox");
    return row?.cnt || 0;
  }
  return memoryOutbox.length;
}

export async function flushOutboxToServer(apiBaseUrl: string, schoolId: string): Promise<number> {
  const db = getDb();
  const rows = db
    ? db.getAllSync<{ id: string; mutation_type: string; payload_json: string }>(
        "SELECT id, mutation_type, payload_json FROM sync_outbox WHERE school_id = ?",
        [schoolId]
      )
    : memoryOutbox.filter((r) => r.school_id === schoolId);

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
  if (db) {
    for (const id of ackIds) db.runSync("DELETE FROM sync_outbox WHERE id = ?", [id]);
  } else {
    memoryOutbox = memoryOutbox.filter((r) => !ackIds.includes(r.id));
  }
  return ackIds.length;
}
