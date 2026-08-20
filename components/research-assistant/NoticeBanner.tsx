import type { Notice } from "./types";

// The colored banner at the top of the page for errors/success/info messages.
export function NoticeBanner({ notice }: { notice: Notice }) {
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
