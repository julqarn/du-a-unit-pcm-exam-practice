import { NextResponse } from "next/server";
import { filterPool, NO_STORE } from "../../../lib/serverQuestions";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const pool = filterPool(body);
  return NextResponse.json({ count: pool.length }, { headers: NO_STORE });
}
