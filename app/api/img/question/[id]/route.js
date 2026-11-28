import { getQuestionById, verifyImageToken } from "../../../../../lib/serverQuestions";
import { renderQuestionImage } from "../../../../../lib/renderImage";

export const runtime = "nodejs";

export async function GET(request, { params }) {
  const { id } = await params;
  const url = new URL(request.url);
  if (!verifyImageToken(id, "question", url.searchParams.get("t"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const q = getQuestionById(id);
  if (!q) return new Response("Not found", { status: 404 });
  const theme = url.searchParams.get("theme") === "dark" ? "dark" : "light";
  const png = await renderQuestionImage(q, theme);
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" },
  });
}
