import { NextResponse } from "next/server";
import { deleteDocument, listDocuments } from "@/lib/rag/repository";
import { toErrorMessage, toStatus } from "@/lib/rag/errors";

export const runtime = "nodejs";

function isUuid(value: string | null) {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value
      )
  );
}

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

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!isUuid(id)) {
      return NextResponse.json({ error: "A valid document id is required." }, { status: 400 });
    }

    await deleteDocument(id as string);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}
