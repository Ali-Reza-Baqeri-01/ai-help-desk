"use client";

import { useState, type ReactNode } from "react";
import { buttonLook, Icon } from "./ui";

/** The chat with the client info beside it. On smaller screens a button opens the info over the chat. */
export function ChatFrame({ header, info, children }: { header: ReactNode; info: ReactNode; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative flex min-h-0 flex-1" onKeyDown={(event) => event.key === "Escape" && setIsOpen(false)}>
      <section aria-label="Chat" className="flex min-w-0 flex-1 flex-col">
        <div className="relative">
          {header}
          <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(true)} className={`${buttonLook("light")} absolute top-3.5 right-5 wide:hidden`}>
            Client info
          </button>
        </div>
        {children}
      </section>
      <aside
        aria-label="Client info"
        className={`${isOpen ? "block" : "hidden"} absolute inset-y-0 right-0 w-full overflow-y-auto border-l border-line bg-white p-5 tablet:w-90 tablet:shadow-2xl wide:static wide:block wide:w-80 wide:flex-none wide:shadow-none`}
      >
        <div className="mb-4 flex min-h-11 items-center justify-between">
          <h2 className="text-[17px] font-semibold">Client info</h2>
          <button type="button" aria-label="Close client info" onClick={() => setIsOpen(false)} className="grid size-11 place-items-center rounded-full hover:bg-side wide:hidden">
            <Icon name="close" />
          </button>
        </div>
        {info}
      </aside>
    </div>
  );
}
