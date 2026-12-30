import Link from "next/link";
import type { ReactNode } from "react";
import type { TicketDetails } from "@/lib/desk";
import { shortDate } from "@/lib/time";
import { CategoryChoice } from "./category-card";
import { textLink } from "./ui";

export function ClientInfo({ ticket }: { ticket: TicketDetails }) {
  const { client, peers, system } = ticket;
  const systemByName = new Map(client.systems.map((link) => [link.system.name, link.system.id]));

  return (
    <div className="space-y-6 text-[15px]">
      <div className="rounded-2xl bg-ai px-4 py-3">
        <h3 className="text-sm text-ai-ink">AI summary</h3>
        <p className="mt-0.5">{client.summary}</p>
      </div>

      {ticket.category && (
        <Block title="Kind of problem">
          <CategoryChoice key={ticket.category} ticketId={ticket.id} current={ticket.category} />
        </Block>
      )}

      <Block title="Contact">
        <p>{client.name}, {client.role}</p>
        <p>{client.phone}</p>
        <p className="break-words">{client.email}</p>
      </Block>

      <Block title="Their system">
        <dl>
          {client.facts.map(({ id, label, value }) => {
            const systemId = systemByName.get(value);
            return (
              <div key={id} className="flex justify-between gap-4 border-b border-line py-2">
                <dt className="text-soft">{label}</dt>
                <dd className="text-right">
                  {systemId ? <Link href={`/systems?show=${systemId}`} className={textLink}>{value}</Link> : value}
                </dd>
              </div>
            );
          })}
        </dl>
        {system && peers.length > 0 && (
          <p className="mt-4 text-soft">
            Same {system.kind === "vpn" ? "VPN" : "storage"} server as{" "}
            {peers.map((peer) => (
              <Link key={peer.id} href={`/tickets/${peer.id}`} className={`${textLink} mr-2`}>{peer.clientName}</Link>
            ))}
          </p>
        )}
      </Block>

      <Block title="Past problems">
        <ul className="space-y-2.5">
          {client.pastProblems.map((past) => (
            <li key={past.id}>
              {past.problem}
              <span className="block text-sm text-soft">{shortDate(past.happenedOn)}, {past.fix}</span>
            </li>
          ))}
        </ul>
      </Block>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 font-semibold">{title}</h3>
      {children}
    </section>
  );
}
