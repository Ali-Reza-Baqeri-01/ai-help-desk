"use client";

import { useState } from "react";
import { setCategory } from "@/app/actions";
import { CATEGORIES, type Category } from "@/db/schema";
import type { TicketDetails } from "@/lib/desk";
import { CATEGORY_NAMES } from "@/lib/rules";
import { ActionButton } from "./action-button";
import { Select } from "./ui";

type CardProps = { ticketId: number; proposal: TicketDetails["proposal"] };

/** Asks the person to agree with the category the AI proposes, or to choose another one. */
export function CategoryCard({ ticketId, proposal }: CardProps) {
  const [isChanging, setIsChanging] = useState(false);

  if (!proposal) {
    return (
      <section aria-label="Kind of problem" className="rounded-[20px] bg-side px-4.5 py-4">
        <h2 className="mb-2.5 text-[17px] font-semibold">What kind of problem is this?</h2>
        <CategoryChoice ticketId={ticketId} />
      </section>
    );
  }
  return (
    <section aria-label="AI proposal" className="rounded-[20px] bg-ai px-4.5 py-4">
      <p className="text-sm text-ai-ink">AI proposal, waiting for your decision</p>
      <h2 className="mt-1.5 text-[17px] font-semibold">Kind of problem: {proposal.name}</h2>
      <p className="mt-1.5">{proposal.reason}</p>
      {proposal.problemOn && (
        <p className="mt-1.5">If you agree, this ticket joins the open problem on <strong>{proposal.problemOn}</strong>.</p>
      )}
      <div className="mt-3 flex flex-wrap items-start gap-1">
        <ActionButton look="dark" action={setCategory.bind(null, ticketId, proposal.category)} label="Agree" busyLabel="Saving…" />
        {isChanging ? (
          <CategoryChoice ticketId={ticketId} current={proposal.category} />
        ) : (
          <button type="button" onClick={() => setIsChanging(true)} className="min-h-11 rounded-full px-4.5 text-[15px] font-semibold hover:underline">
            Change
          </button>
        )}
      </div>
    </section>
  );
}

/** A list to choose the category by hand. */
export function CategoryChoice({ ticketId, current }: { ticketId: number; current?: Category }) {
  const [chosen, setChosen] = useState(current);
  return (
    <div className="flex flex-wrap items-start gap-2">
      <Select
        aria-label="Kind of problem"
        value={chosen ?? ""}
        onChange={(event) => setChosen(event.target.value as Category)}
      >
        {!chosen && <option value="" disabled>Choose…</option>}
        {CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_NAMES[category]}</option>)}
      </Select>
      {chosen && chosen !== current && (
        <ActionButton action={setCategory.bind(null, ticketId, chosen)} label="Save" busyLabel="Saving…" name="Save the kind of problem" />
      )}
    </div>
  );
}
