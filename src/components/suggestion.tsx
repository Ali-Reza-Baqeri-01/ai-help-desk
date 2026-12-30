import Link from "next/link";
import { askForDraft, dismissSuggestion } from "@/app/actions";
import type { Certainty } from "@/db/schema";
import type { TicketDetails } from "@/lib/desk";
import { ActionButton } from "./action-button";
import { textLink } from "./ui";

// The words come from the code, so the AI cannot sound more certain than it is.
const HOW_SURE: Record<Certainty, string> = {
  confirmed: "Confirmed by our check.",
  likely: "Likely, but not confirmed by a check.",
  possible: "Not certain yet. Other causes are possible.",
  unknown: "Not enough facts to know the cause.",
};

type Props = {
  ticketId: number;
  suggestion: NonNullable<TicketDetails["suggestion"]>;
};

/** The yellow note from "Find a solution". Only the support person sees it. */
export function Suggestion({ ticketId, suggestion }: Props) {
  return (
    <section aria-label="AI suggestion" className="rounded-[20px] bg-ai px-4.5 py-4">
      <p className="text-sm text-ai-ink">AI suggestion, only you can see this</p>
      {suggestion.isOld && (
        <p className="mt-2 rounded-lg bg-white/60 px-3 py-2 text-[15px]">
          Our system has changed since this was written. Press “Find a solution” again.
        </p>
      )}
      <h2 className="mt-1.5 text-[17px] font-semibold">{suggestion.cause}</h2>
      <p className="mt-1.5">{suggestion.reason}</p>
      {suggestion.alsoReportedBy.length > 0 && (
        <p className="mt-1.5">
          Open tickets about the same system:{" "}
          {suggestion.alsoReportedBy.map(({ ticketId, name }) => (
            <Link key={ticketId} href={`/tickets/${ticketId}`} className={`${textLink} mr-2`}>{name}</Link>
          ))}
        </p>
      )}
      <ol className="mt-2.5 list-decimal space-y-1 pl-5.5">
        {suggestion.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="mt-2.5 text-sm text-ai-ink">{HOW_SURE[suggestion.certainty]}</p>
      {suggestion.evidence.length > 0 && (
        <p className="text-sm text-ai-ink">Based on: {suggestion.evidence.map((fact) => fact.label).join(" · ")}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-1">
        {!suggestion.isOld && (
          <ActionButton look="dark" action={askForDraft.bind(null, ticketId, "reply")} label="Draft a reply with this" busyLabel="Writing…" />
        )}
        <ActionButton look="plain" action={dismissSuggestion.bind(null, ticketId)} label="Dismiss" name="Dismiss the suggestion" />
      </div>
    </section>
  );
}
