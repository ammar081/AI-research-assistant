import { Clipboard, Loader2, MessageSquareText, Search, Send, Trash2 } from "lucide-react";
import type { FormEvent, RefObject } from "react";
import { MessageBubble } from "./ChatMessage";
import { EmptyChat } from "./EmptyChat";
import type { ApiDocument, Message } from "./types";
import { SAMPLE_PROMPTS } from "./utils";

// Right-hand column: chat header, the message transcript, and the question form.
export function ChatPanel({
  activeSessionId,
  activeSessionTitle,
  selectedDocuments,
  messages,
  isAnswering,
  chatScrollRef,
  onClearChat,
  onDeleteChat,
  onCopyAnswer,
  question,
  onQuestionChange,
  onSubmit,
  contextSummaryText
}: {
  activeSessionId: string | null;
  activeSessionTitle: string;
  selectedDocuments: ApiDocument[];
  messages: Message[];
  isAnswering: boolean;
  chatScrollRef: RefObject<HTMLDivElement | null>;
  onClearChat: () => void;
  onDeleteChat: () => void;
  onCopyAnswer: (content: string) => void;
  question: string;
  onQuestionChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  contextSummaryText: string;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white shadow-soft sm:min-h-[700px] lg:min-h-[760px]">
      {/* Header: chat title + doc summary, clear/delete buttons */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-950 text-white">
            <MessageSquareText size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-950">
              {activeSessionTitle}
            </h2>
            <p className="truncate text-sm text-slate-500">
              {selectedDocuments.length ? contextSummaryText : "No documents selected"}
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
            onClick={onClearChat}
          >
            <Clipboard size={16} />
            <span>Clear</span>
          </button>
          <button
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400"
            type="button"
            disabled={!activeSessionId}
            onClick={onDeleteChat}
          >
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Message transcript - auto-scrolls to bottom via chatScrollRef */}
      <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4">
        {messages.length ? (
          <div className="flex flex-col gap-4">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} onCopy={onCopyAnswer} />
            ))}

            {isAnswering ? (
              <div className="mr-auto inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <Loader2 size={17} className="animate-spin" />
                Thinking
              </div>
            ) : null}
          </div>
        ) : (
          <EmptyChat onPrompt={onQuestionChange} />
        )}
      </div>

      {/* Question form: sample prompt chips + textarea + send button */}
      <form className="border-t border-slate-200 p-4" onSubmit={onSubmit}>
        <div className="mb-3 flex flex-wrap gap-2">
          {SAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-900"
              type="button"
              onClick={() => onQuestionChange(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <textarea
            className="min-h-24 flex-1 resize-none rounded-lg border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-950 shadow-sm transition placeholder:text-slate-400 focus:border-teal-600"
            value={question}
            onChange={(event) => onQuestionChange(event.target.value)}
            placeholder="Ask about selected documents..."
            disabled={isAnswering}
          />
          <button
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 sm:self-end"
            type="submit"
            disabled={isAnswering || !question.trim()}
          >
            {isAnswering ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            <span>Send</span>
          </button>
        </div>
      </form>
    </section>
  );
}
