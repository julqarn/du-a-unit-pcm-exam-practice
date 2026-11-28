import { NextResponse } from "next/server";
import { gradeExam, NO_STORE } from "../../../../lib/serverQuestions";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const result = gradeExam(body.answers || [], Boolean(body.negative));
  return NextResponse.json(result, { headers: NO_STORE });
}
