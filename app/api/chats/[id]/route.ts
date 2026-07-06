import { NextResponse } from "next/server";
import { AppError, toErrorMessage, toStatus } from "@/lib/rag/errors";
import {
  clearChatSessionMessages,
  deleteChatSession,
  getChatSession,
  updateChatSession
} from "@/lib/rag/repository";
import { isUuid, validDocumentIds } from "@/lib/rag/validation";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function readId(context: RouteContext) {
  const { id } = await context.params;

  if (!isUuid(id)) {
    throw new AppError("A valid chat id is required.", 400);
  }

  return id;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = await readId(context);
    const chat = await getChatSession(id);
    return NextResponse.json(chat);
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const id = await readId(context);
    const body = await request.json().catch(() => ({}));

    if (body.clearMessages === true) {
      await clearChatSessionMessages(id);
      const chat = await getChatSession(id);
      return NextResponse.json(chat);
    }

    const title = typeof body.title === "string" ? body.title.trim() : undefined;
    const hasDocumentIds = Array.isArray(body.documentIds);
    const session = await updateChatSession({
      id,
      title: title || undefined,
      documentIds: hasDocumentIds ? validDocumentIds(body.documentIds) : undefined
    });

    return NextResponse.json({ session });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const id = await readId(context);
    await deleteChatSession(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}
