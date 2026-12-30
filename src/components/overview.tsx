import Link from "next/link";
import { checkSystem, closeTicket, reopenTicket } from "@/app/actions";
import type { getOverview } from "@/lib/desk";
import type { Todo } from "@/lib/rules";
import { ActionButton } from "./action-button";
import { Badge, buttonLook, PageHeader } from "./ui";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Props = { data: ReturnType<typeof getOverview>; agreement: { accepted: number; changed: number } };

export function Overview({ data, agreement }: Props) {
  const { todo, waiting, done, openTickets, problems } = data;
  return (
    <>
      <PageHeader title="Overview" subtitle="Most urgent first" />
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-205">
          <h2 className="text-3xl font-bold tracking-tight">
            {todo.length ? count(todo.length, "thing to do", "things to do") : "Nothing to do right now"}
          </h2>
          <p className="mt-1 mb-5 text-soft">
            {count(openTickets, "open ticket", "open tickets")}, {count(problems, "system", "systems")} with problems
          </p>

          {agreement.accepted + agreement.changed > 0 && (
            <p className="mb-5 rounded-xl bg-side px-4 py-2.5 text-[15px]">
              Your decisions on the AI’s work: {agreement.accepted} accepted as it was, {agreement.changed} changed by you.
            </p>
          )}

          <ul className="space-y-2.5">
            {todo.map((item) => (
              <li key={item.key} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[20px] border border-[#c9c9cf] px-5 py-4">
                <div className="min-w-60 flex-1">
                  <h3 className="flex flex-wrap items-center gap-2.5 font-semibold">
                    {item.title}
                    {item.tag && <Badge>{item.tag}</Badge>}
                  </h3>
                  <p className="line-clamp-2 text-[15px] text-soft">{item.reason}</p>
                </div>
                <TodoButton item={item} />
              </li>
            ))}
          </ul>

          {waiting.length > 0 && (
            <Section title="Waiting for the client">
              {waiting.map((item) => (
                <Row key={item.ticketId} name={item.name} detail={item.reason}>
                  <Link href={`/tickets/${item.ticketId}`} aria-label={`Open the chat with ${item.name}`} className={buttonLook("light")}>Open chat</Link>
                </Row>
              ))}
            </Section>
          )}
          {done.length > 0 && (
            <Section title="Done">
              {done.map((item) => (
                <Row key={item.ticketId} name={item.name} detail="Ticket closed">
                  <ActionButton action={reopenTicket.bind(null, item.ticketId)} label="Reopen" name={`Reopen ${item.name}'s ticket`} />
                </Row>
              ))}
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

function TodoButton({ item: { action, title } }: { item: Todo }) {
  switch (action.type) {
    case "check":
      return <ActionButton look="dark" action={checkSystem.bind(null, action.systemId)} label="Check now" busyLabel="Checking…" name={`${title} now`} />;
    case "close":
      return <ActionButton look="dark" action={closeTicket.bind(null, action.ticketId)} label="Close ticket" name={title} />;
    case "open-system":
      return <Link href={`/systems?show=${action.systemId}`} aria-label={`Open system: ${title}`} className={buttonLook("dark")}>Open system</Link>;
    case "open-chat":
      return <Link href={`/tickets/${action.ticketId}`} aria-label={`Open chat: ${title}`} className={buttonLook("dark")}>Open chat</Link>;
  }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

function Row({ name, detail, children }: { name: string; detail: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-4 border-b border-line py-3">
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{name}</h3>
        <p className="truncate text-sm text-soft">{detail}</p>
      </div>
      {children}
    </li>
  );
}
