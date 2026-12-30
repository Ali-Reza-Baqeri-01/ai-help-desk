"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { markAsRead } from "@/app/actions";

/** The scrolling part of the chat. It stays at the newest message and marks the chat as read. */
export function ChatMessages({ ticketId, isUnread, newest, children }: {
  ticketId: number;
  isUnread: boolean;
  /** Changes when there is something new to show. */
  newest: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [newest]);

  useEffect(() => {
    if (isUnread) void markAsRead(ticketId);
  }, [ticketId, isUnread]);

  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
      <div className="mx-auto flex max-w-170 flex-col gap-5">{children}</div>
    </div>
  );
}
