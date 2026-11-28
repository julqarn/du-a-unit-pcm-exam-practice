import { NextResponse } from "next/server";
import { listBank, NO_STORE } from "../../../lib/serverQuestions";

export async function GET(request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  params.page = Number(params.page) || 1;
  return NextResponse.json(listBank(params), { headers: NO_STORE });
}
