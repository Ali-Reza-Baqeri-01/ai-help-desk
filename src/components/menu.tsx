import Link from "next/link";
import { resetDemo } from "@/app/actions";
import { getOverview, type Desk } from "@/lib/desk";
import { when } from "@/lib/time";
import { ActionButton } from "./action-button";
import { MenuLink } from "./shell";
import { Badge, Icon, textLink } from "./ui";

export function Menu({ desk, isRealAi }: { desk: Desk; isRealAi: boolean }) {
  const { todo, problems } = getOverview(desk);
  const unread = desk.tickets.filter((ticket) => ticket.unread).length;
  const now = new Date();

  return (
    <>
      <p className="px-5 pt-5 pb-3 text-xl font-bold tracking-tight">Help desk</p>
      <nav aria-label="Pages" className="border-b border-line px-2.5 pb-3">
        <MenuLink href="/overview" also="/">
          <span className="grid w-10 place-items-center"><Icon name="list" /></span>
          <span className="flex-1 text-[15px] font-semibold">Overview</span>
          <span className="text-sm text-soft">{todo.length ? `${todo.length} to do` : "All done"}</span>
        </MenuLink>
        <MenuLink href="/new">
          <span className="grid w-10 place-items-center"><Icon name="plus" /></span>
          <span className="flex-1 text-[15px] font-semibold">Write as a client</span>
        </MenuLink>
        <MenuLink href="/systems">
          <span className="grid w-10 place-items-center"><Icon name="server" /></span>
          <span className="flex-1 text-[15px] font-semibold">Our systems</span>
          {problems ? (
            <Badge>{problems === 1 ? "1 problem" : `${problems} problems`}</Badge>
          ) : (
            <span className="text-sm text-soft">All good</span>
          )}
        </MenuLink>
      </nav>

      <div className="flex items-baseline justify-between px-5 pt-3.5 pb-2">
        <h2 className="text-[15px] font-semibold">Clients</h2>
        <span className="text-sm text-soft">{unread ? `${unread} new` : "All read"}</span>
      </div>
      <nav aria-label="Clients" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-3">
        {desk.tickets.map(({ id, clientName, client, lastMessage, status, unread }) => (
          <MenuLink key={id} href={`/tickets/${id}`}>
            <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full text-sm font-semibold" style={{ background: client.colour }}>
              {clientName.split(" ").map((word) => word[0]).join("")}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className={`flex-1 truncate text-[15px] ${unread ? "font-bold" : "font-medium"}`}>{clientName}</span>
                <span className="text-[13px] text-soft">{when(lastMessage.sentAt, now)}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="flex-1 truncate text-sm text-soft">
                  {status === "closed" ? "Closed" : `${lastMessage.sender === "support" ? "You: " : ""}${lastMessage.text}`}
                </span>
                {unread && <span className="size-2.5 flex-none rounded-full bg-brand"><span className="sr-only">Unread</span></span>}
              </span>
            </span>
          </MenuLink>
        ))}
      </nav>

      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13px] text-soft">
        <p>
          {isRealAi ? "Demo with made-up clients." : "Demo with made-up clients and sample AI answers."}{" "}
          <Link href="/about" className={textLink}>About this demo</Link>
        </p>
        <ActionButton action={resetDemo} label="Reset" busyLabel="Resetting…" name="Reset the demo" />
      </div>
    </>
  );
}
