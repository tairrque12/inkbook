"use client";

import { useState, type FormEvent } from "react";
import type { ConsultationMessage } from "@/services/consultation-service";

/** One conversation per request, used by both sides. */
export function MessageThread({
  messages,
  me,
  them,
  onSend,
  quickReplies = [],
}: {
  messages: ConsultationMessage[];
  me: "artist" | "client";
  them: string;
  /** Resolves to an error message, or null when sent. */
  onSend: (body: string) => Promise<string | null>;
  quickReplies?: string[];
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const problem = await onSend(body);
    setSending(false);
    if (problem) setError(problem);
    else setDraft("");
  }

  return (
    <div>
      {messages.length > 0 && (
        <ol className="mb-4 flex flex-col gap-3">
          {messages.map((m) => (
            <li key={m.id} className={`flex flex-col ${m.author === me ? "items-end" : "items-start"}`}>
              <p
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-md px-3.5 py-2.5 text-[15px] ${
                  m.author === me ? "bg-stencil text-white" : "border border-line bg-sheet text-ink"
                }`}
              >
                {m.body}
              </p>
              <span className="mt-1 text-xs text-graphite">
                {m.author === me ? "You" : them},{" "}
                <time dateTime={m.createdAt} suppressHydrationWarning>
                  {new Date(m.createdAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </span>
            </li>
          ))}
        </ol>
      )}
      {quickReplies.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {quickReplies.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => setDraft(text)}
              className="min-h-11 rounded-md border border-ink/25 bg-sheet px-3 text-left text-sm text-ink hover:border-stencil"
            >
              {text}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
        <textarea
          aria-label={`Message ${them}`}
          rows={2}
          maxLength={2000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Message ${them}`}
          className="resize-y"
        />
        <button type="submit" disabled={sending || !draft.trim()} className="btn btn-line shrink-0">
          {sending ? "Sending…" : "Send"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-alarm">
          {error}
        </p>
      )}
    </div>
  );
}
