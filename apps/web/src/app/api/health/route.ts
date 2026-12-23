import { NextResponse } from "next/server";
import { db, sql } from "@nexelimu/db";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({
      status: "ok",
      service: "nexelimu-core",
      db: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { status: "error", db: "unreachable", detail: err instanceof Error ? err.message : "DB error" },
      { status: 503 }
    );
  }
}
