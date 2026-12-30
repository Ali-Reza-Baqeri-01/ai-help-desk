"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/app/actions";
import { buttonLook, type Look } from "./ui";

type Props = {
  /** A server action, with its arguments already filled in. */
  action: () => Promise<Result | void>;
  label: string;
  busyLabel?: string;
  /** For screen readers, when the label alone is not clear, such as "Check now". */
  name?: string;
  look?: Look;
};

/** A button that runs a server action, shows that it is working, and shows an error if it fails. */
export function ActionButton({ action, label, busyLabel = label, name, look = "light" }: Props) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        aria-label={busy ? undefined : name}
        className={buttonLook(look)}
        onClick={() =>
          startTransition(async () => {
            const result = await action();
            setError(result?.error ?? "");
          })
        }
      >
        {busy ? busyLabel : label}
      </button>
      {error && <span role="alert" className="text-sm text-problem-ink">{error}</span>}
    </span>
  );
}
