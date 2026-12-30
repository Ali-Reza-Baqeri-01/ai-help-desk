"use client";

import { useState, useTransition } from "react";
import { writeAsClient } from "@/app/actions";
import { buttonLook, Select } from "./ui";

type Props = { clients: { id: string; name: string; company: string }[] };

const EXAMPLES = [
  { clientId: "giulia", text: "Since this morning I can't save my invoices in the shared folder. It just keeps loading." },
  { clientId: "matteo", text: "I'm working from home and the connection to the office drops all the time." },
  { clientId: "giulia", text: "One of our computers is very slow when it starts. The others are fine." },
];

/** Lets a visitor play the client, to see what the AI does with a new message. */
export function NewMessageForm({ clients }: Props) {
  const [clientId, setClientId] = useState(clients[0].id);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await writeAsClient(clientId, text);
          setError(result?.error ?? "");
        });
      }}
    >
      <label className="mb-1.5 block font-semibold" htmlFor="client">Client</label>
      <Select id="client" value={clientId} onChange={(event) => setClientId(event.target.value)} className="w-full">
        {clients.map((client) => <option key={client.id} value={client.id}>{client.name}, {client.company}</option>)}
      </Select>

      <label className="mt-5 mb-1.5 block font-semibold" htmlFor="message">Message</label>
      <textarea
        id="message" required minLength={3} maxLength={1000} rows={4} value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Describe a computer problem in your own words"
        className="w-full rounded-2xl border border-edge px-3.5 py-2.5 placeholder:text-soft"
      />

      {error && <p role="alert" className="mt-2 rounded-xl bg-problem px-3.5 py-2 text-[15px] text-problem-ink">{error}</p>}
      <button type="submit" disabled={busy || text.trim().length < 3} className={`${buttonLook("dark")} mt-3`}>
        {busy ? "AI is reading the message…" : "Send as client"}
      </button>

      <h2 className="mt-9 mb-2.5 font-semibold">Or try one of these</h2>
      <ul className="space-y-2">
        {EXAMPLES.map((example) => (
          <li key={example.text}>
            <button
              type="button"
              onClick={() => { setClientId(example.clientId); setText(example.text); }}
              className="min-h-11 w-full rounded-2xl border border-line px-4 py-2.5 text-left text-[15px] hover:bg-side"
            >
              <span className="font-semibold">{clients.find((client) => client.id === example.clientId)?.name}:</span> {example.text}
            </button>
          </li>
        ))}
      </ul>
    </form>
  );
}
