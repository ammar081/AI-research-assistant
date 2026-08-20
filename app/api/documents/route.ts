import { NextResponse } from "next/server";
import { deleteDocument, listDocuments } from "@/lib/rag/repository";
import { toErrorMessage, toStatus } from "@/lib/rag/errors";
import { isUuid } from "@/lib/rag/validation";

export const runtime = "nodejs";

// Lists every indexed document, newest first.
export async function GET() {
  try {
    const documents = await listDocuments();
    return NextResponse.json({ documents });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}

// Deletes a document by id, passed as a query param (?id=...).
export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!isUuid(id)) {
      return NextResponse.json({ error: "A valid document id is required." }, { status: 400 });
    }

    await deleteDocument(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}
