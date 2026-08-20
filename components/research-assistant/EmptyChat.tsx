import { Bot, Sparkles } from "lucide-react";
import { SAMPLE_PROMPTS } from "./utils";

// Placeholder shown in the chat panel before the first message is sent.
export function EmptyChat({ onPrompt }: { onPrompt: (prompt: string) => void }) {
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
