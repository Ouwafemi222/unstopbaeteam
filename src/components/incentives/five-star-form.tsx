"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/shared/date-input";
import { uploadMemberImage } from "@/lib/storage/member-uploads";
import { publishLiveEvent } from "@/lib/live/publish-live-event";
import { StarScore } from "@/components/incentives/star-score";
import { encodeStarNote, formatStarRating, starSummary } from "@/lib/incentives/star-rating";

const MAX_BYTES = 5 * 1024 * 1024;

export function FiveStarForm({
  teamMemberId,
  memberName,
  returnTo,
}: {
  teamMemberId: string;
  memberName: string;
  returnTo: string;
}) {
  const [loading, setLoading] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(next: File | null) {
    if (next && !next.type.startsWith("image/")) {
      toast.error("The evidence has to be an image.");
      return;
    }
    setFile(next);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating == null) {
      toast.error("Check the stars the buyer left.");
      return;
    }
    if (!file) {
      toast.error("Add a screenshot of the review.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("The evidence has to be an image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Use an image under 5 MB.");
      return;
    }

    setLoading(true);
    const form = new FormData(event.currentTarget);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const ext = file.name.split(".").pop() || "jpg";
    const path = `five-stars/${teamMemberId}/${Date.now()}.${ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg"}`;

    try {
      await uploadMemberImage(supabase, file, path);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the screenshot");
      setLoading(false);
      return;
    }

    const userNote = ((form.get("note") as string) || "").trim();
    const payload = {
      team_member_id: teamMemberId,
      received_date: form.get("received_date") as string,
      buyer_name: ((form.get("buyer_name") as string) || "").trim() || null,
      gig_name: ((form.get("gig_name") as string) || "").trim() || null,
      note: encodeStarNote(rating, userNote),
      screenshot_path: path,
      recorded_by: user?.id ?? null,
      star_rating: rating,
    };
    let { error } = await supabase.from("five_star_reviews").insert(payload);
    if (error && /star_rating/i.test(error.message)) {
      const { star_rating: _rating, ...basic } = payload;
      const retry = await supabase.from("five_star_reviews").insert(basic);
      error = retry.error;
    }

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const name = memberName.trim() || "A teammate";
    publishLiveEvent({
      kind: "five_star",
      actorName: name,
      summary: starSummary(rating),
      href: "/stars",
      teamMemberId,
    });
    window.dispatchEvent(
      new CustomEvent("five-star-champ", {
        detail: { id: `local-${Date.now()}`, name, rating },
      })
    );
    toast.success("5-star evidence saved");
    router.push(returnTo);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="space-y-2 rounded-2xl border-2 border-dashed border-[#7b1e3a] bg-[#f6e8ec] p-4">
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-[#5c1228]">Stars the buyer left</p>
          <span className="rounded-full bg-[#7b1e3a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            Required
          </span>
        </div>
        <p className="text-sm text-neutral-600">
          The five stars start empty. Check 5, 4, 3, 2, or 1. After that, the bar slides for the point, such as 4.7.
        </p>
        <StarScore value={rating} onChange={setRating} />
        {rating != null ? (
          <p className="text-sm font-semibold text-[#7b1e3a]">Recording {formatStarRating(rating)}</p>
        ) : null}
      </div>
      <DateInput
        id="star-received-date"
        name="received_date"
        label="Date you received it"
        required
        defaultToday
      />
      <div className="space-y-2">
        <Label htmlFor="buyer_name">Buyer</Label>
        <Input id="buyer_name" name="buyer_name" placeholder="Buyer name on Fiverr" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="gig_name">Gig or order</Label>
        <Input id="gig_name" name="gig_name" placeholder="What they ordered" />
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Label htmlFor="screenshot">Screenshot of the 5 stars</Label>
          <span className="rounded-full bg-[#7b1e3a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            Required
          </span>
        </div>
        <input
          ref={fileRef}
          id="screenshot"
          name="screenshot"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          required
          className="sr-only"
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-[#7b1e3a] bg-[#f6e8ec] px-4 py-8 text-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#7b1e3a] text-white">
            {previewUrl ? <Star className="h-7 w-7" /> : <ImagePlus className="h-7 w-7" />}
          </span>
          <span className="mt-3 text-base font-bold text-[#5c1228]">
            {file ? "Change the screenshot" : "Choose the 5-star screenshot"}
          </span>
          <span className="mt-1 max-w-sm text-sm text-neutral-600">
            This picture is required. Open the review on Fiverr and upload the screenshot. PNG, JPG, or WEBP, under 5 MB.
          </span>
        </button>
        {previewUrl ? (
          <div className="overflow-hidden rounded-2xl border border-[#7b1e3a]/20 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Preview of the 5-star screenshot" className="max-h-80 w-full object-contain" />
            <p className="border-t border-neutral-100 px-3 py-2 text-xs text-neutral-500">{file?.name}</p>
          </div>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="note">Note</Label>
        <Textarea id="note" name="note" rows={3} placeholder="Optional. What the buyer said." />
      </div>
      <Button type="submit" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Save the star review
      </Button>
    </form>
  );
}
