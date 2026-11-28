import { NextResponse } from "next/server";
import { answerQuiz, NO_STORE } from "../../../../lib/serverQuestions";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const result = answerQuiz(body.id, body.optionKey);
  if (!result) return NextResponse.json({ error: "not found" }, { status: 404, headers: NO_STORE });
  return NextResponse.json(result, { headers: NO_STORE });
}
