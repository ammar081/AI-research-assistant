import { Bot, Copy, User } from "lucide-react";
import type { Message } from "./types";
import { compactText, similarityLabel } from "./utils";

// One chat bubble - user question or assistant answer, plus a sources list
// for assistant answers that have citations.
export function MessageBubble({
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

// Turns the model's answer text into paragraphs/lists, since we don't want to
// pull in a full markdown renderer for this small amount of formatting.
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

        // A block where every line starts with -, *, or + becomes a bullet list.
        if (isList) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line) => (
                <li key={line}>{renderInline(line.replace(/^\s*[-*+]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }

        // A single bolded line on its own (like "**Summary**") becomes a heading.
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

// Highlights **bold** text and [1]-style citation markers inside a line.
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
