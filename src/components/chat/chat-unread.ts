"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function useChatUnread(meId: string | null | undefined) {
  const supabase = createClient();
  const [counts, setCounts] = useState<Record<string, number>>({});

  const refresh = useCallback(async () => {
    if (!meId) {
      setCounts({});
      return;
    }
    const [{ data: reads, error: readError }, { data: messages, error: messageError }] = await Promise.all([
      supabase.from("team_chat_reads").select("chat_id, last_read_at").eq("member_id", meId),
      supabase
        .from("team_chat_messages")
        .select("chat_id, sender_id, created_at")
        .neq("sender_id", meId)
        .order("created_at", { ascending: false })
        .limit(400),
    ]);
    if (readError || messageError) return;

    const seenAt = new Map(
      (reads ?? []).map((row) => [row.chat_id as string, new Date(row.last_read_at as string).getTime()])
    );
    const next: Record<string, number> = {};
    for (const message of messages ?? []) {
      const chatId = message.chat_id as string;
      const sentAt = new Date(message.created_at as string).getTime();
      if (sentAt > (seenAt.get(chatId) ?? 0)) {
        next[chatId] = (next[chatId] ?? 0) + 1;
      }
    }
    setCounts(next);
  }, [meId, supabase]);

  useEffect(() => {
    refresh();
    const channel = supabase
      .channel(`chat-unread-${meId ?? "none"}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "team_chat_messages" },
        () => {
          refresh();
        }
      )
      .subscribe();
    const onRead = () => {
      refresh();
    };
    window.addEventListener("team-chat-read", onRead);
    const timer = setInterval(refresh, 20_000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("team-chat-read", onRead);
      void supabase.removeChannel(channel);
    };
  }, [meId, refresh, supabase]);

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return { counts, total };
}
