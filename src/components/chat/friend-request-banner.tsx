"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { acceptFriendRequest, useFriendRequests } from "@/components/chat/friend-requests";

/** Shows a pending friend request on every page, not only inside Chat. */
export function FriendRequestBanner() {
  const pathname = usePathname();
  const router = useRouter();
  const { incoming } = useFriendRequests(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const told = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const item of incoming) {
      if (told.current.has(item.id)) continue;
      told.current.add(item.id);
      toast(`${item.name} sent you a friend request`, {
        duration: 12_000,
        action: {
          label: "Open",
          onClick: () => router.push("/team-chat"),
        },
      });
    }
  }, [incoming, router]);

  if (pathname === "/team-chat" || incoming.length === 0) return null;

  async function accept(memberId: string) {
    setBusyId(memberId);
    const result = await acceptFriendRequest(memberId);
    setBusyId(null);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    toast.success("Friend request accepted");
    router.push(`/team-chat?open=${result.chatId}`);
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-md flex-col gap-2">
      {incoming.map((item) => (
        <div
          key={item.id}
          className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#f0c14b]/50 bg-[#0c1a30] px-4 py-3 shadow-lg"
        >
          <p className="text-sm font-semibold text-[#f4f0e6]">{item.name} sent you a friend request</p>
          <Button type="button" size="sm" disabled={busyId === item.memberId} onClick={() => accept(item.memberId)}>
            Accept
          </Button>
        </div>
      ))}
    </div>
  );
}
