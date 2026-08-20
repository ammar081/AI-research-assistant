import { FileText, Loader2, Plus, Trash2, UploadCloud } from "lucide-react";
import type { ApiDocument } from "./types";
import { formatDate } from "./utils";

// The list of documents in the sidebar, each with a checkbox to include it in the chat.
export function DocumentList({
  documents,
  selectedIds,
  onToggle,
  onDelete
}: {
  documents: ApiDocument[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {documents.map((document) => {
        const selected = selectedIds.includes(document.id);

        return (
          <div
            key={document.id}
            className={[
              "rounded-lg border p-3 transition",
              selected
                ? "border-teal-300 bg-teal-50/70"
                : "border-slate-200 bg-white hover:border-slate-300"
            ].join(" ")}
          >
            <div className="flex items-start gap-3">
              <input
                className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700"
                type="checkbox"
                checked={selected}
                onChange={() => onToggle(document.id)}
                aria-label={`Select ${document.title}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <FileText className="mt-0.5 shrink-0 text-amber-700" size={18} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-950">
                      {document.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">{document.filename}</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <span>{document.pageCount} pages</span>
                  <span>{document.chunkCount} chunks</span>
                  <span>{document.embeddingProvider}</span>
                  <span>{formatDate(document.uploadedAt)}</span>
                </div>
              </div>
              <button
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                type="button"
                title="Delete document"
                aria-label={`Delete ${document.title}`}
                onClick={() => onDelete(document.id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Shown instead of the list when there's nothing to display - the message and
// button depend on whether the library has documents at all, and whether
// we're in "pick from full library" mode.
export function EmptyContext({
  isManagingContext,
  hasDocuments,
  isUploading,
  onAddDocuments,
  onUpload
}: {
  isManagingContext: boolean;
  hasDocuments: boolean;
  isUploading: boolean;
  onAddDocuments: () => void;
  onUpload: () => void;
}) {
  if (!isManagingContext && hasDocuments) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 px-6 text-center text-sm text-slate-500">
        <FileText className="mb-3 text-teal-700" size={28} />
        <span>No documents selected for this chat.</span>
        <button
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          type="button"
          onClick={onAddDocuments}
        >
          <Plus size={16} />
          <span>Add documents</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 px-6 text-center text-sm text-slate-500">
      <UploadCloud className="mb-3 text-teal-700" size={28} />
      <span>No PDFs indexed.</span>
      <button
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        type="button"
        disabled={isUploading}
        onClick={onUpload}
      >
        {isUploading ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
        <span>Upload PDF</span>
      </button>
    </div>
  );
}
