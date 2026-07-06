"use client";

import {
  Bot,
  Check,
  Clipboard,
  Copy,
  Database,
  FileText,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
  User
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type ApiDocument = {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  pageCount: number;
  chunkCount: number;
  embeddingProvider: string;
  embeddingModel: string;
  uploadedAt: string;
};

type Citation = {
  sourceNumber: number;
  documentId: string;
  title: string;
  filename: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  similarity: number;
};

type Message = {
  id: string | number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
};

type ChatSession = {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

type Notice = {
  tone: "error" | "success" | "info";
  text: string;
};

const SAMPLE_PROMPTS = [
  "Summarize this document",
  "List the key findings",
  "Explain the methodology",
  "What are the limitations?"
];

async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "Request failed.";

    throw new Error(message);
  }

  return data as T;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function compactTitle(value: string, maxLength = 42) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength).trim()}...`
    : normalized;
}

function similarityLabel(value: number) {
  return `${Math.max(0, Math.min(100, Math.round(value * 100)))}% match`;
}

function compactText(value: string, maxLength = 340) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength).trim()}...`
    : normalized;
}

function contextSummary(documents: ApiDocument[]) {
  if (!documents.length) {
    return "No documents selected";
  }

  if (documents.length === 1) {
    return documents[0].title;
  }

  const names = documents
    .slice(0, 2)
    .map((document) => document.title)
    .join(", ");

  return documents.length > 2
    ? `${names} + ${documents.length - 2} more`
    : names;
}

function newId() {
  return crypto.randomUUID();
}

export function ResearchAssistant() {
  const [documents, setDocuments] = useState<ApiDocument[]>([]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnswering, setIsAnswering] = useState(false);
  const [isManagingContext, setIsManagingContext] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) || null,
    [activeSessionId, sessions]
  );
  const selectedDocuments = useMemo(
    () => documents.filter((document) => selectedIds.includes(document.id)),
    [documents, selectedIds]
  );
  const visibleDocuments = isManagingContext ? documents : selectedDocuments;
  const totalChunks = useMemo(
    () => documents.reduce((sum, document) => sum + document.chunkCount, 0),
    [documents]
  );

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [documentData, sessionData] = await Promise.all([
          readJson<{ documents: ApiDocument[] }>(await fetch("/api/documents")),
          readJson<{ sessions: ChatSession[] }>(await fetch("/api/chats"))
        ]);

        setDocuments(documentData.documents);

        if (sessionData.sessions.length) {
          setSessions(sessionData.sessions);
          await openChat(sessionData.sessions[0].id, sessionData.sessions, documentData.documents);
          return;
        }

        const created = await createChat([]);
        setSessions([created]);
        setActiveSessionId(created.id);
        setSelectedIds(created.selectedDocumentIds);
      } catch (error) {
        setNotice({
          tone: "error",
          text:
            error instanceof Error
              ? error.message
              : "Could not load the research workspace."
        });
      } finally {
        setIsLoading(false);
      }
    }

    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const scrollContainer = chatScrollRef.current;

    if (!scrollContainer) {
      return;
    }

    scrollContainer.scrollTo({
      top: scrollContainer.scrollHeight,
      behavior: "smooth"
    });
  }, [messages, isAnswering]);

  async function createChat(documentIds: string[]) {
    const data = await readJson<{ session: ChatSession }>(
      await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentIds })
      })
    );

    return data.session;
  }

  async function openChat(
    id: string,
    knownSessions = sessions,
    knownDocuments = documents
  ) {
    setNotice(null);
    const data = await readJson<{ session: ChatSession; messages: Message[] }>(
      await fetch(`/api/chats/${id}`)
    );
    const documentIds = new Set(knownDocuments.map((document) => document.id));
    const liveSelectedIds = data.session.selectedDocumentIds.filter((docId) =>
      documentIds.has(docId)
    );

    setActiveSessionId(id);
    setSelectedIds(liveSelectedIds);
    setMessages(data.messages);
    setIsManagingContext(false);
    setSessions((current) =>
      (current.length ? current : knownSessions).map((session) =>
        session.id === data.session.id ? data.session : session
      )
    );
  }

  async function startNewChat() {
    const created = await createChat([]);

    setSessions((current) => [created, ...current]);
    setActiveSessionId(created.id);
    setSelectedIds(created.selectedDocumentIds);
    setMessages([]);
    setQuestion("");
    setIsManagingContext(false);
  }

  async function patchActiveSession(documentIds: string[]) {
    if (!activeSessionId) {
      return;
    }

    const data = await readJson<{ session: ChatSession }>(
      await fetch(`/api/chats/${activeSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentIds })
      })
    );

    setSessions((current) =>
      current.map((session) => (session.id === data.session.id ? data.session : session))
    );
  }

  function toggleDocument(id: string) {
    const nextIds = selectedIds.includes(id)
      ? selectedIds.filter((documentId) => documentId !== id)
      : [...selectedIds, id];

    setSelectedIds(nextIds);
    patchActiveSession(nextIds).catch((error) => {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not update chat documents."
      });
    });
  }

  function selectAllDocuments() {
    const allIds = documents.map((document) => document.id);
    setSelectedIds(allIds);
    patchActiveSession(allIds).catch((error) => {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not update chat documents."
      });
    });
  }

  async function uploadFile(file: File) {
    setIsUploading(true);
    setNotice({ tone: "info", text: "Indexing PDF..." });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const data = await readJson<{ document: ApiDocument }>(
        await fetch("/api/upload", {
          method: "POST",
          body: formData
        })
      );

      const nextSelectedIds = [...new Set([data.document.id, ...selectedIds])];

      setDocuments((current) => [data.document, ...current]);
      setSelectedIds(nextSelectedIds);
      await patchActiveSession(nextSelectedIds);
      setNotice({ tone: "success", text: "PDF indexed." });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Upload failed."
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function deleteDocument(id: string) {
    setNotice(null);

    try {
      await readJson<{ ok: boolean }>(
        await fetch(`/api/documents?id=${encodeURIComponent(id)}`, {
          method: "DELETE"
        })
      );

      setDocuments((current) => current.filter((document) => document.id !== id));
      setSelectedIds((current) => current.filter((documentId) => documentId !== id));
      setSessions((current) =>
        current.map((session) => ({
          ...session,
          selectedDocumentIds: session.selectedDocumentIds.filter(
            (documentId) => documentId !== id
          )
        }))
      );
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not delete document."
      });
    }
  }

  async function deleteAllDocuments() {
    if (!documents.length || !window.confirm("Delete all indexed PDFs?")) {
      return;
    }

    setNotice({ tone: "info", text: "Deleting documents..." });

    try {
      for (const document of documents) {
        await readJson<{ ok: boolean }>(
          await fetch(`/api/documents?id=${encodeURIComponent(document.id)}`, {
            method: "DELETE"
          })
        );
      }

      setDocuments([]);
      setSelectedIds([]);
      setSessions((current) =>
        current.map((session) => ({ ...session, selectedDocumentIds: [] }))
      );
      setNotice({ tone: "success", text: "Documents deleted." });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not delete all documents."
      });
    }
  }

  async function clearChat() {
    if (!activeSessionId || !messages.length) {
      return;
    }

    try {
      const data = await readJson<{ session: ChatSession; messages: Message[] }>(
        await fetch(`/api/chats/${activeSessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clearMessages: true })
        })
      );

      setMessages(data.messages);
      setSessions((current) =>
        current.map((session) => (session.id === data.session.id ? data.session : session))
      );
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not clear chat."
      });
    }
  }

  async function deleteActiveChat() {
    if (!activeSessionId || !window.confirm("Delete this chat session?")) {
      return;
    }

    try {
      await readJson<{ ok: boolean }>(
        await fetch(`/api/chats/${activeSessionId}`, { method: "DELETE" })
      );

      const remaining = sessions.filter((session) => session.id !== activeSessionId);
      setSessions(remaining);

      if (remaining.length) {
        await openChat(remaining[0].id, remaining);
        return;
      }

      const created = await createChat([]);
      setSessions([created]);
      setActiveSessionId(created.id);
      setSelectedIds(created.selectedDocumentIds);
      setMessages([]);
      setIsManagingContext(false);
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not delete chat."
      });
    }
  }

  async function copyAnswer(content: string) {
    await navigator.clipboard.writeText(content);
    setNotice({ tone: "success", text: "Answer copied." });
  }

  async function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      return;
    }

    if (!activeSessionId) {
      setNotice({ tone: "error", text: "Create a chat first." });
      return;
    }

    if (!selectedIds.length) {
      setNotice({ tone: "error", text: "Select at least one document." });
      return;
    }

    const userMessage: Message = {
      id: newId(),
      role: "user",
      content: trimmedQuestion
    };
    const history = messages.map(({ role, content }) => ({ role, content }));

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setIsAnswering(true);
    setNotice(null);

    try {
      const data = await readJson<{ answer: string; citations: Citation[] }>(
        await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: activeSessionId,
            question: trimmedQuestion,
            documentIds: selectedIds,
            messages: history
          })
        })
      );

      setMessages((current) => [
        ...current,
        {
          id: newId(),
          role: "assistant",
          content: data.answer,
          citations: data.citations
        }
      ]);
      setSessions((current) =>
        current
          .map((session) =>
            session.id === activeSessionId
              ? {
                  ...session,
                  title:
                    session.messageCount === 0
                      ? compactTitle(trimmedQuestion)
                      : session.title,
                  selectedDocumentIds: selectedIds,
                  messageCount: session.messageCount + 2,
                  updatedAt: new Date().toISOString()
                }
              : session
          )
          .sort(
            (a, b) =>
              new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          )
      );
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not answer question."
      });
      setMessages((current) => current.filter((message) => message.id !== userMessage.id));
      setQuestion(trimmedQuestion);
    } finally {
      setIsAnswering(false);
    }
  }

  return (
    <main className="min-h-screen overflow-x-hidden px-3 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
        <header className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">
              Document Research Workspace
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950 sm:text-4xl">
              AI Research Assistant
            </h1>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2 text-sm sm:grid-cols-3 xl:min-w-[420px]">
            <Metric icon={<FileText size={17} />} label="Docs" value={documents.length} />
            <Metric icon={<Database size={17} />} label="Chunks" value={totalChunks} />
            <Metric icon={<Check size={17} />} label="Context" value={selectedIds.length} />
          </div>
        </header>

        {notice ? <NoticeBanner notice={notice} /> : null}

        <div className="grid min-w-0 gap-5 lg:grid-cols-[390px_minmax(0,1fr)]">
          <aside className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white shadow-soft sm:min-h-[640px] lg:min-h-[760px]">
            <section className="border-b border-slate-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-950">Chats</h2>
                <button
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-950 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto sm:px-3"
                  type="button"
                  title="New chat"
                  aria-label="New chat"
                  onClick={startNewChat}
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
                        onClick={() => openChat(session.id)}
                      >
                        <span className="block truncate text-sm font-semibold">
                          {session.title}
                        </span>
                        <span
                          className={[
                            "mt-1 block text-xs",
                            activeSessionId === session.id
                              ? "text-slate-300"
                              : "text-slate-500"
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

            <section className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-slate-200 p-4">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-slate-950">
                      Chat context
                    </h2>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {isManagingContext
                        ? "Choose from the full library"
                        : activeSession?.title || "Current chat"}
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
                        onClick={deleteAllDocuments}
                      >
                        <Trash2 size={16} />
                      </button>
                    ) : null}
                    <input
                      ref={fileInputRef}
                      className="hidden"
                      type="file"
                      accept="application/pdf"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) {
                          uploadFile(file);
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
                      ? `${selectedDocuments.length} selected for this chat`
                      : `${selectedDocuments.length} documents in this chat`}
                  </span>
                  <button
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-slate-400"
                    type="button"
                    disabled={isManagingContext && !documents.length}
                    onClick={() => {
                      if (isManagingContext) {
                        selectAllDocuments();
                        return;
                      }

                      setIsManagingContext(true);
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
                    onClick={() => setIsManagingContext(false)}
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
                    onToggle={toggleDocument}
                    onDelete={deleteDocument}
                  />
                ) : (
                  <EmptyContext
                    isManagingContext={isManagingContext}
                    hasDocuments={documents.length > 0}
                    isUploading={isUploading}
                    onAddDocuments={() => setIsManagingContext(true)}
                    onUpload={() => fileInputRef.current?.click()}
                  />
                )}
              </div>
            </section>
          </aside>

          <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white shadow-soft sm:min-h-[700px] lg:min-h-[760px]">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-950 text-white">
                  <MessageSquareText size={20} />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold text-slate-950">
                    {activeSession?.title || "Research Chat"}
                  </h2>
                  <p className="truncate text-sm text-slate-500">
                    {selectedDocuments.length
                      ? contextSummary(selectedDocuments)
                      : "No documents selected"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 sm:flex">
                  <Search size={16} />
                  <span>Semantic search</span>
                </div>
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                  type="button"
                  disabled={!messages.length}
                  onClick={clearChat}
                >
                  <Clipboard size={16} />
                  <span>Clear</span>
                </button>
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400"
                  type="button"
                  disabled={!activeSessionId}
                  onClick={deleteActiveChat}
                >
                  <Trash2 size={16} />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4">
              {messages.length ? (
                <div className="flex flex-col gap-4">
                  {messages.map((message) => (
                    <MessageBubble
                      key={message.id}
                      message={message}
                      onCopy={copyAnswer}
                    />
                  ))}

                  {isAnswering ? (
                    <div className="mr-auto inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                      <Loader2 size={17} className="animate-spin" />
                      Thinking
                    </div>
                  ) : null}

                </div>
              ) : (
                <EmptyChat onPrompt={setQuestion} />
              )}
            </div>

            <form className="border-t border-slate-200 p-4" onSubmit={askQuestion}>
              <div className="mb-3 flex flex-wrap gap-2">
                {SAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-900"
                    type="button"
                    onClick={() => setQuestion(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <textarea
                  className="min-h-24 flex-1 resize-none rounded-lg border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-950 shadow-sm transition placeholder:text-slate-400 focus:border-teal-600"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Ask about selected documents..."
                  disabled={isAnswering}
                />
                <button
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 sm:self-end"
                  type="submit"
                  disabled={isAnswering || !question.trim()}
                >
                  {isAnswering ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Send size={18} />
                  )}
                  <span>Send</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

function NoticeBanner({ notice }: { notice: Notice }) {
  return (
    <div
      className={[
        "rounded-lg border px-4 py-3 text-sm shadow-sm",
        notice.tone === "error"
          ? "border-red-200 bg-red-50 text-red-800"
          : notice.tone === "success"
            ? "border-teal-200 bg-teal-50 text-teal-800"
            : "border-amber-200 bg-amber-50 text-amber-900"
      ].join(" ")}
      role={notice.tone === "error" ? "alert" : "status"}
    >
      {notice.text}
    </div>
  );
}

function DocumentList({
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

function EmptyContext({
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

function EmptyChat({ onPrompt }: { onPrompt: (prompt: string) => void }) {
  return (
    <div className="flex h-full min-h-[460px] flex-col items-center justify-center text-center text-slate-500">
      <Bot className="mb-3 text-teal-700" size={34} />
      <p className="text-sm">No conversation yet.</p>
      <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
        {SAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-900"
            type="button"
            onClick={() => onPrompt(prompt)}
          >
            <Sparkles size={15} />
            <span>{prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  onCopy
}: {
  message: Message;
  onCopy: (content: string) => void;
}) {
  const isUser = message.role === "user";

  return (
    <article
      className={[
        "w-full max-w-full rounded-lg border px-4 py-3 sm:max-w-[94%]",
        isUser
          ? "ml-auto sm:w-fit sm:max-w-[460px] border-teal-200 bg-teal-700 text-white"
          : "mr-auto border-slate-200 bg-slate-50 text-slate-950"
      ].join(" ")}
    >
      <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold">
        <div className="flex items-center gap-2">
          {isUser ? <User size={16} /> : <Bot size={16} />}
          <span>{isUser ? "You" : "Assistant"}</span>
        </div>
        {!isUser ? (
          <button
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-slate-900"
            type="button"
            title="Copy answer"
            aria-label="Copy answer"
            onClick={() => onCopy(message.content)}
          >
            <Copy size={15} />
          </button>
        ) : null}
      </div>

      <RichText content={message.content} inverted={isUser} />

      {!isUser && message.citations?.length ? (
        <details className="mt-4 border-t border-slate-200 pt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-slate-800">
            Sources ({message.citations.length})
          </summary>
          <div className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {message.citations.map((citation) => (
              <details key={`${message.id}-${citation.sourceNumber}`} className="p-3">
                <summary className="cursor-pointer list-none text-sm font-semibold text-slate-800">
                  <span className="mr-2 rounded-md bg-teal-50 px-2 py-1 text-xs text-teal-800 ring-1 ring-teal-200">
                    [{citation.sourceNumber}]
                  </span>
                  {citation.title} - page {citation.pageNumber}
                  <span className="ml-2 text-xs font-medium text-slate-500">
                    {similarityLabel(citation.similarity)}
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {compactText(citation.content)}
                </p>
              </details>
            ))}
          </div>
        </details>
      ) : null}
    </article>
  );
}

function RichText({ content, inverted = false }: { content: string; inverted?: boolean }) {
  const blocks = content.split(/\n{2,}/).filter((block) => block.trim());

  return (
    <div
      className={[
        "space-y-3 break-words text-sm leading-6",
        inverted ? "text-white" : "text-slate-800"
      ].join(" ")}
    >
      {blocks.map((block, index) => {
        const lines = block.split("\n").filter((line) => line.trim());
        const isList = lines.every((line) => /^\s*[-*+]\s+/.test(line));

        if (isList) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line) => (
                <li key={line}>{renderInline(line.replace(/^\s*[-*+]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }

        if (lines.length === 1 && /^\*\*.+\*\*:?$/.test(lines[0].trim())) {
          return (
            <p key={index} className="font-semibold">
              {renderInline(lines[0].replace(/:$/, ""))}
            </p>
          );
        }

        return (
          <p key={index} className="whitespace-pre-wrap">
            {renderInline(block)}
          </p>
        );
      })}
    </div>
  );
}

function renderInline(value: string) {
  const parts = value.split(/(\*\*[^*]+\*\*|\[\d+\])/g);

  return parts.map((part, index) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return <strong key={`${part}-${index}`}>{part.slice(2, -2)}</strong>;
    }

    if (/^\[\d+\]$/.test(part)) {
      return (
        <span
          key={`${part}-${index}`}
          className="rounded bg-teal-50 px-1 font-semibold text-teal-800 ring-1 ring-teal-200"
        >
          {part}
        </span>
      );
    }

    return part;
  });
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="flex h-24 items-center justify-center text-sm text-slate-500">
      <Loader2 size={18} className="mr-2 animate-spin" />
      {label}
    </div>
  );
}

function Metric({
  icon,
  label,
  value
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="flex items-center gap-2 text-slate-500">
        {icon}
        <span className="text-xs font-medium uppercase tracking-[0.12em]">{label}</span>
      </div>
      <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}
