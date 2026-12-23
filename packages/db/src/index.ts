import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { sql } from "drizzle-orm";
import ws from "ws";
import * as schema from "./schema";

export * from "./schema";
export { eq, and, or, desc, asc, sql } from "drizzle-orm";

neonConfig.webSocketConstructor = ws;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL!,
});
export const db = drizzle(pool, { schema });

export type TenantTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function withTenantContext<T>(
  schoolId: string,
  callback: (tx: TenantTx) => Promise<T>
): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(schoolId)) {
    throw new Error("Invalid tenant schoolId");
  }
  return db.transaction(async (tx) => {
    await tx.execute(sql.raw(`SET LOCAL app.is_super_admin = 'false'`));
    await tx.execute(sql.raw(`SET LOCAL app.current_school_id = '${schoolId}'`));
    return callback(tx);
  });
}

export async function withSuperAdminContext<T>(
  callback: (tx: TenantTx) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql.raw(`SET LOCAL app.is_super_admin = 'true'`));
    return callback(tx);
  });
}
