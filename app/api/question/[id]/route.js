import { NextResponse } from "next/server";
import { explanationById, NO_STORE } from "../../../../lib/serverQuestions";

export async function GET(request, { params }) {
  const { id } = await params;
  const explanation = explanationById(id);
  if (!explanation) return NextResponse.json({ error: "not found" }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ explanation }, { headers: NO_STORE });
}
