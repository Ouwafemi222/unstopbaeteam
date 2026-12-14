"use client";

import { useState } from "react";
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
          className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#7b1e3a] bg-white px-4 py-3 shadow-lg"
        >
          <p className="text-sm font-semibold text-[#5c1228]">{item.name} sent you a friend request</p>
          <Button type="button" size="sm" disabled={busyId === item.memberId} onClick={() => accept(item.memberId)}>
            Accept
          </Button>
        </div>
      ))}
    </div>
  );
}
