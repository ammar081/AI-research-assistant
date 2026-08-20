import { NextResponse } from "next/server";
import { toErrorMessage, toStatus } from "@/lib/rag/errors";
import { createChatSession, listChatSessions } from "@/lib/rag/repository";
import { validDocumentIds } from "@/lib/rag/validation";

export const runtime = "nodejs";

// Lists all chat sessions, most recently updated first.
export async function GET() {
  try {
    const sessions = await listChatSessions();
    return NextResponse.json({ sessions });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}

// Starts a new chat session, optionally pre-selecting some documents.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const title = typeof body.title === "string" ? body.title.trim() : undefined;
    const session = await createChatSession({
      title: title || undefined,
      documentIds: validDocumentIds(body.documentIds)
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}
