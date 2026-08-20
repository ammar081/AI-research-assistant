import { Loader2, Plus, Trash2, UploadCloud } from "lucide-react";
import type { RefObject } from "react";
import { DocumentList, EmptyContext } from "./DocumentList";
import type { ApiDocument, ChatSession } from "./types";
import { LoadingRow } from "./ui";
import { formatDate } from "./utils";

// Left-hand column: the list of chats up top, and the document/context picker below it.
export function Sidebar({
  sessions,
  activeSessionId,
  activeSessionTitle,
  isLoading,
  onNewChat,
  onOpenChat,
  documents,
  selectedIds,
  selectedDocumentCount,
  visibleDocuments,
  isManagingContext,
  onSetManagingContext,
  isUploading,
  fileInputRef,
  onFileSelected,
  onToggleDocument,
  onDeleteDocument,
  onSelectAllDocuments,
  onDeleteAllDocuments
}: {
  sessions: ChatSession[];
  activeSessionId: string | null;
  activeSessionTitle: string;
  isLoading: boolean;
  onNewChat: () => void;
  onOpenChat: (id: string) => void;
  documents: ApiDocument[];
  selectedIds: string[];
  selectedDocumentCount: number;
  visibleDocuments: ApiDocument[];
  isManagingContext: boolean;
  onSetManagingContext: (value: boolean) => void;
  isUploading: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileSelected: (file: File) => void;
  onToggleDocument: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onSelectAllDocuments: () => void;
  onDeleteAllDocuments: () => void;
}) {
  return (
    <aside className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white shadow-soft sm:min-h-[640px] lg:min-h-[760px]">
      {/* Chat list */}
      <section className="border-b border-slate-200 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-950">Chats</h2>
          <button
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-950 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto sm:px-3"
            type="button"
            title="New chat"
            aria-label="New chat"
            onClick={onNewChat}
          >
            <Plus size={16} />
            <span className="hidden sm:inline">New</span>
          </button>
        </div>

        <div className="mt-3 max-h-56 overflow-y-auto pr-1">
          {isLoading ? (
            <LoadingRow label="Loading chats" />
          ) : sessions.length ? (
            <div className="flex flex-col gap-2">
              {sessions.map((session) => (
                <button
                  key={session.id}
                  className={[
                    "rounded-lg border px-3 py-2 text-left transition",
                    activeSessionId === session.id
                      ? "border-slate-900 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  ].join(" ")}
                  type="button"
                  onClick={() => onOpenChat(session.id)}
                >
                  <span className="block truncate text-sm font-semibold">
                    {session.title}
                  </span>
                  <span
                    className={[
                      "mt-1 block text-xs",
                      activeSessionId === session.id ? "text-slate-300" : "text-slate-500"
                    ].join(" ")}
                  >
                    {session.selectedDocumentIds.length} docs - {session.messageCount} messages -{" "}
                    {formatDate(session.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No chats yet.</p>
          )}
        </div>
      </section>

      {/* Document context for the active chat */}
      <section className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-slate-200 p-4">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-950">Chat context</h2>
              <p className="mt-1 truncate text-xs text-slate-500">
                {isManagingContext ? "Choose from the full library" : activeSessionTitle}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {isManagingContext ? (
                <button
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:text-slate-300"
                  type="button"
                  title="Delete all documents"
                  aria-label="Delete all documents"
                  disabled={!documents.length}
                  onClick={onDeleteAllDocuments}
                >
                  <Trash2 size={16} />
                </button>
              ) : null}
              {/* Hidden file input - the visible "Upload" button just clicks this */}
              <input
                ref={fileInputRef}
                className="hidden"
                type="file"
                accept="application/pdf"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onFileSelected(file);
                  }
                }}
              />
              {isManagingContext ? (
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-700 px-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <UploadCloud size={16} />
                  )}
                  <span>Upload</span>
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex min-w-0 flex-col gap-2 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {isManagingContext
                ? `${selectedDocumentCount} selected for this chat`
                : `${selectedDocumentCount} documents in this chat`}
            </span>
            <button
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-slate-400"
              type="button"
              disabled={isManagingContext && !documents.length}
              onClick={() => {
                // Same button does double duty: "Add documents" opens the full
                // library view, "Use all" (once open) selects everything.
                if (isManagingContext) {
                  onSelectAllDocuments();
                  return;
                }

                onSetManagingContext(true);
              }}
            >
              <Plus size={15} />
              <span>{isManagingContext ? "Use all" : "Add documents"}</span>
            </button>
          </div>
          {isManagingContext ? (
            <button
              className="mt-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
              type="button"
              onClick={() => onSetManagingContext(false)}
            >
              Done
            </button>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {isLoading ? (
            <LoadingRow label="Loading documents" />
          ) : visibleDocuments.length ? (
            <DocumentList
              documents={visibleDocuments}
              selectedIds={selectedIds}
              onToggle={onToggleDocument}
              onDelete={onDeleteDocument}
            />
          ) : (
            <EmptyContext
              isManagingContext={isManagingContext}
              hasDocuments={documents.length > 0}
              isUploading={isUploading}
              onAddDocuments={() => onSetManagingContext(true)}
              onUpload={() => fileInputRef.current?.click()}
            />
          )}
        </div>
      </section>
    </aside>
  );
}
