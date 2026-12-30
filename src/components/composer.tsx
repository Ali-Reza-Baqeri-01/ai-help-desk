"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { askForDraft, askForSolution, saveDraft, sendMessage, undoDraft, type Result } from "@/app/actions";
import type { DraftSource } from "@/db/schema";
import { Icon } from "./ui";

type Props = {
  ticketId: number;
  firstName: string;
  draft: { text: string; canUndo: boolean; source: DraftSource; writtenAt: number } | null;
};

const AI_BUTTONS = [
  { label: "Find a solution", kind: "solution" },
  { label: "Draft a reply", kind: "reply" },
  { label: "Ask for more info", kind: "info" },
  { label: "Send a check to try", kind: "check" },
] as const;

/** The reply box and the four AI buttons above it. */
export function Composer({ ticketId, firstName, draft }: Props) {
  const [text, setText] = useState(draft?.text ?? "");
  const [readyFrom, setReadyFrom] = useState(draft?.canUndo ? draft.source : null);
  const [error, setError] = useState("");

  // A new ready text can also come from the yellow note. Then it replaces what is in the box.
  const [shownDraft, setShownDraft] = useState(draft?.writtenAt);
  if (draft && draft.writtenAt !== shownDraft) {
    setShownDraft(draft.writtenAt);
    setText(draft.text);
    setReadyFrom(draft.source);
  }

  const [status, setStatus] = useState("");
  const [busy, startTransition] = useTransition();

  // What the person typed is saved a moment after they stop, or when they leave the chat.
  const unsaved = useRef<{ text: string; timer: number } | null>(null);
  const forgetUnsaved = () => {
    if (unsaved.current) window.clearTimeout(unsaved.current.timer);
    unsaved.current = null;
  };
  useEffect(() => () => {
    if (!unsaved.current) return;
    window.clearTimeout(unsaved.current.timer);
    void saveDraft(ticketId, unsaved.current.text);
  }, [ticketId]);

  function type(next: string) {
    setText(next);
    forgetUnsaved();
    const save = () => {
      unsaved.current = null;
      void saveDraft(ticketId, next);
    };
    unsaved.current = { text: next, timer: window.setTimeout(save, 500) };
  }

  function run(message: string, work: () => Promise<Result>, done: (result: Result) => void) {
    if (busy) return;
    setStatus(message);
    setError("");
    startTransition(async () => {
      // Save first, so Undo can bring back exactly what was in the box.
      if (unsaved.current) {
        const { text } = unsaved.current;
        forgetUnsaved();
        await saveDraft(ticketId, text);
      }
      const result = await work();
      if (result.error) setError(result.error);
      else done(result);
    });
  }

  function askAi(kind: (typeof AI_BUTTONS)[number]["kind"]) {
    if (kind === "solution") {
      run("AI is looking for a solution…", () => askForSolution(ticketId), () => {});
    } else {
      run("AI is writing a draft…", () => askForDraft(ticketId, kind), () => {});
    }
  }

  const undo = () =>
    run("", () => undoDraft(ticketId), (result) => {
      setText(result.text ?? "");
      setReadyFrom(null);
    });

  function send() {
    if (!text.trim()) return;
    run("Sending…", () => sendMessage(ticketId, text), () => {
      setText("");
      setReadyFrom(null);
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    // "isComposing" is true while a word is being chosen on some keyboards, such as Japanese.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <div className="px-5 pt-2 pb-5">
      <div className="mx-auto max-w-170">
        <p role="status" className="min-h-5 text-sm text-ai-ink">{busy && status}</p>
        {error && <p role="alert" className="mb-2 rounded-xl bg-problem px-3.5 py-2 text-[15px] text-problem-ink">{error}</p>}

        <div className="my-2 flex flex-wrap gap-2">
          {AI_BUTTONS.map(({ label, kind }) => (
            <button key={kind} type="button" disabled={busy} onClick={() => askAi(kind)} className="min-h-11 rounded-full border border-ai-edge bg-white px-4 text-[15px] font-medium hover:bg-ai disabled:opacity-60">
              {label}
            </button>
          ))}
        </div>

        {readyFrom && text.trim() && !busy && (
          <p className={`mb-2 flex items-center justify-between gap-3 rounded-xl py-1 pr-1.5 pl-3.5 text-[15px] ${readyFrom === "ai" ? "bg-ai text-ai-ink" : "bg-side"}`}>
            {readyFrom === "ai" ? "AI draft. Check it before you send it." : "Draft ready. Check it before you send it."}
            <button type="button" onClick={undo} className="min-h-11 rounded-full px-3 font-semibold text-ink hover:underline">Undo</button>
          </p>
        )}

        <form
          onSubmit={(event) => { event.preventDefault(); send(); }}
          className="flex items-end gap-2 rounded-[30px] border border-edge py-2 pr-2 pl-4.5 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand"
        >
          <textarea
            aria-label={`Reply to ${firstName}`}
            placeholder={`Reply to ${firstName}`}
            value={text}
            readOnly={busy}
            maxLength={2000}
            rows={1}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
            className="field-sizing-content max-h-48 min-h-11 flex-1 resize-none self-center py-2.5 outline-none placeholder:text-soft"
          />
          <button type="submit" aria-label="Send" disabled={busy || !text.trim()} className="grid size-11 flex-none place-items-center rounded-full bg-brand text-white disabled:bg-edge">
            <Icon name="send" />
          </button>
        </form>
      </div>
    </div>
  );
}
