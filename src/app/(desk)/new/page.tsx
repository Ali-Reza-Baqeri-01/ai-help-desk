import { NewMessageForm } from "@/components/new-message-form";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";

export default async function NewMessagePage() {
  const clients = await db.query.clients.findMany({ columns: { id: true, name: true, company: true } });
  // The clients who start without a ticket are the most interesting to try.
  const order = ["giulia", "matteo"];
  clients.sort((a, b) => order.indexOf(b.id) - order.indexOf(a.id) || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title="Write as a client" subtitle="In real life this message comes from email or a chat" />
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-170">
          <p className="mb-6 text-soft">
            The AI reads your message and proposes what kind of problem it is. Then you decide, as the support person.
            Please do not write real personal details.
          </p>
          <NewMessageForm clients={clients} />
        </div>
      </div>
    </>
  );
}
