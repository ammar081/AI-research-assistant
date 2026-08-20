"use client";

import { Check, Database, FileText } from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ChatPanel } from "./ChatPanel";
import { NoticeBanner } from "./NoticeBanner";
import { Sidebar } from "./Sidebar";
import type { ApiDocument, ChatSession, Citation, Message, Notice } from "./types";
import { Metric } from "./ui";
import { compactTitle, contextSummary, newId, readJson } from "./utils";

// Top-level component. Owns all the app state (documents, chats, messages)
// and every handler that talks to the API; Sidebar and ChatPanel are just
// the two halves of the layout and only get props/callbacks, no state of their own.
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
  // "Managing context" mode shows the whole library so you can add more docs;
  // otherwise we only show what's already picked for this chat.
  const visibleDocuments = isManagingContext ? documents : selectedDocuments;
  const totalChunks = useMemo(
    () => documents.reduce((sum, document) => sum + document.chunkCount, 0),
    [documents]
  );

  // On first load: fetch documents + chats, then open the most recent chat.
  // If there are no chats yet, create one so there's always something active.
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

  // Keep the chat scrolled to the latest message.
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

  // Creates a new chat session on the server and returns it (doesn't touch state).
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

  // Switches to a chat: loads its messages, and figures out which of its
  // selected documents still exist (in case one was deleted since).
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

  // Saves which documents are selected for the active chat, and syncs the
  // returned session (title/counts) back into local state.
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

  // Flips one document in/out of the current selection, updating the UI
  // right away and saving in the background.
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

  // Uploads a PDF, then auto-selects it for the current chat once it's indexed.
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
        // Reset so picking the same file again still fires onChange.
        fileInputRef.current.value = "";
      }
    }
  }

  // Deletes a document and scrubs it out of every chat's selection locally too.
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

  // Deletes every document one by one, after a confirm prompt.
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

  // Wipes the messages in the active chat but keeps the chat itself.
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

  // Deletes the active chat, then falls back to another existing chat or
  // creates a fresh one so the app never ends up with no active chat.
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

  // Sends a question: shows it right away, calls the chat API, then appends
  // the answer. On failure, rolls the optimistic user message back out and
  // puts the question back in the input box so nothing gets lost.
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
      // Update the sidebar's copy of this session without waiting on a
      // round trip: title (if this was the first message), doc list, message
      // count (+2 for the question and answer we just added), and re-sort by
      // most-recently-updated.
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
          <Sidebar
            sessions={sessions}
            activeSessionId={activeSessionId}
            activeSessionTitle={activeSession?.title || "Current chat"}
            isLoading={isLoading}
            onNewChat={startNewChat}
            onOpenChat={(id) => openChat(id)}
            documents={documents}
            selectedIds={selectedIds}
            selectedDocumentCount={selectedDocuments.length}
            visibleDocuments={visibleDocuments}
            isManagingContext={isManagingContext}
            onSetManagingContext={setIsManagingContext}
            isUploading={isUploading}
            fileInputRef={fileInputRef}
            onFileSelected={uploadFile}
            onToggleDocument={toggleDocument}
            onDeleteDocument={deleteDocument}
            onSelectAllDocuments={selectAllDocuments}
            onDeleteAllDocuments={deleteAllDocuments}
          />

          <ChatPanel
            activeSessionId={activeSessionId}
            activeSessionTitle={activeSession?.title || "Research Chat"}
            selectedDocuments={selectedDocuments}
            messages={messages}
            isAnswering={isAnswering}
            chatScrollRef={chatScrollRef}
            onClearChat={clearChat}
            onDeleteChat={deleteActiveChat}
            onCopyAnswer={copyAnswer}
            question={question}
            onQuestionChange={setQuestion}
            onSubmit={askQuestion}
            contextSummaryText={contextSummary(selectedDocuments)}
          />
        </div>
      </div>
    </main>
  );
}
