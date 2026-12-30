import { notFound } from "next/navigation";
import { closeTicket, reopenTicket } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { CategoryCard } from "@/components/category-card";
import { ChatFrame } from "@/components/chat-frame";
import { ChatMessages } from "@/components/chat-messages";
import { ClientInfo } from "@/components/client-info";
import { Composer } from "@/components/composer";
import { Suggestion } from "@/components/suggestion";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";
import { getTicket } from "@/lib/desk";
import { when } from "@/lib/time";

export default async function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  const { id } = await params;
  const ticket = /^\d{1,6}$/.test(id) ? await getTicket(db, Number(id)) : null;
  if (!ticket) notFound();

  const { client, messages, suggestion, draft, firstName } = ticket;
  const isClosed = ticket.status === "closed";
  const now = new Date();
  const statusButton = isClosed ? (
    <ActionButton action={reopenTicket.bind(null, ticket.id)} label="Reopen ticket" />
  ) : (
    <ActionButton action={closeTicket.bind(null, ticket.id)} label="Close ticket" />
  );

  return (
    <ChatFrame
      key={ticket.id}
      header={
        <PageHeader title={client.name} subtitle={client.company}>
          <div className="mr-28 hidden tablet:block wide:mr-0">{statusButton}</div>
          <div className="w-28 tablet:hidden" />
        </PageHeader>
      }
      info={
        <>
          <div className="mb-5 tablet:hidden">{statusButton}</div>
          <ClientInfo ticket={ticket} />
        </>
      }
    >
      <ChatMessages
        ticketId={ticket.id}
        isUnread={ticket.unread}
        newest={`${messages.length} ${ticket.proposedCategory} ${ticket.category} ${suggestion?.createdAt.getTime()} ${isClosed}`}
      >
        {messages.map((message) => {
          const isMine = message.sender === "support";
          return (
            <div key={message.id} className={`flex max-w-[86%] flex-col ${isMine ? "items-end self-end" : "items-start self-start"}`}>
              <p className="mb-1 text-sm text-soft">{isMine ? "You" : firstName}, {when(message.sentAt, now)}</p>
              <p className={`rounded-[20px] px-4 py-2.5 break-words whitespace-pre-wrap ${isMine ? "bg-brand text-white" : "bg-client"}`}>
                {message.text}
              </p>
            </div>
          );
        })}
        {!isClosed && (ticket.proposal || !ticket.category) && (
          <CategoryCard key={ticket.proposedCategory} ticketId={ticket.id} proposal={ticket.proposal} />
        )}
        {suggestion && <Suggestion ticketId={ticket.id} suggestion={suggestion} />}
        {isClosed && <p className="text-center text-sm text-soft">This ticket is closed. Sending a message opens it again.</p>}
      </ChatMessages>
      <Composer
        ticketId={ticket.id}
        firstName={firstName}
        draft={draft && { text: draft.text, canUndo: draft.previousText !== null, source: draft.source, writtenAt: draft.writtenAt.getTime() }}
      />
    </ChatFrame>
  );
}
