import { NextResponse } from "next/server";
import { buildItems, filterPool, NO_STORE } from "../../../../lib/serverQuestions";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const pool = filterPool(body);
  const count = Math.min(Math.max(1, Number(body.count) || 1), pool.length);
  const items = buildItems(pool, count, body.shuffleQ !== false, body.shuffleO !== false);
  return NextResponse.json({ items }, { headers: NO_STORE });
}
