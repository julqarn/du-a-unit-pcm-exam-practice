import { NextResponse } from "next/server";
import { listWritten, NO_STORE } from "../../../lib/serverQuestions";

export async function GET(request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  return NextResponse.json({ items: listWritten(params) }, { headers: NO_STORE });
}
