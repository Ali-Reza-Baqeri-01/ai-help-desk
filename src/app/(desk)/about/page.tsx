import Link from "next/link";
import type { ReactNode } from "react";
import { aiOptions } from "@/ai";
import { buttonLook, PageHeader } from "@/components/ui";

export default function AboutPage() {
  const { ai, dailyLimit } = aiOptions();
  return (
    <>
      <PageHeader title="About this demo" subtitle="What it does, and what it does not" />
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-170">
          <p className="text-lg">
            This is a small portfolio project, not a finished product. It shows how AI can help one support
            person see that different complaints can come from the same fault.
          </p>

          <Part title="What the AI does">
            <li>Reads a new message and proposes what kind of problem it is</li>
            <li>Suggests the likely cause, and shows which facts it used</li>
            <li>Writes drafts of replies</li>
          </Part>

          <Part title="What a person does">
            <li>Agrees with the AI, or changes its choice</li>
            <li>Checks the system: only a check can confirm a cause</li>
            <li>Sends every message and closes every ticket</li>
          </Part>

          <Part title="What is not real">
            <li>The clients, companies and messages are made up</li>
            <li>Our systems do not exist. A check waits one second and shows a cause prepared in advance</li>
            <li>Messages are not sent to anybody</li>
            <li>The “AI summary” of each client was written in advance</li>
          </Part>

          <Part title="Good to know">
            <li>
              {ai.isReal
                ? `The AI is real, so it can be wrong. It stops after ${dailyLimit} calls in 24 hours, but the rest of the app keeps working`
                : "This copy uses sample answers written in advance, not a real AI"}
            </li>
            <li>There is no login. All visitors share the same data, and anybody can reset it</li>
            <li>Please do not write real names, passwords or other private details</li>
          </Part>

          <h2 className="mt-8 mb-2 text-[17px] font-semibold">Try it in one minute</h2>
          <p className="mb-4">
            Write as Giulia that you can’t save your invoices. The AI proposes the kind of problem. Agree, and
            she joins the two clients who have the same fault.
          </p>
          <Link href="/new" className={buttonLook("dark")}>Write as a client</Link>
        </div>
      </div>
    </>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-[17px] font-semibold">{title}</h2>
      <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
    </section>
  );
}
