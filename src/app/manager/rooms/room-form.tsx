"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRoom, updateRoom } from "@/lib/actions/rooms";

type RoomData = {
  id?: string;
  name?: string;
  type?: string;
  price?: number;
  max_guests?: number;
  size_sqm?: number | null;
  amenities?: string[];
  description?: string | null;
  emoji?: string | null;
};

const EMOJIS = ["🏠", "🫒", "💜", "🌿", "🌸", "🌊", "☀️", "🍋", "🌺", "🏔️"];

export default function RoomForm({ room }: { room?: RoomData }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [emoji, setEmoji] = useState(room?.emoji || "🏠");
  const isEdit = !!room?.id;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("emoji", emoji);

    const result = isEdit
      ? await updateRoom(room!.id!, formData)
      : await createRoom(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Emoji picker */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
          Icon
        </label>
        <div className="flex gap-2 flex-wrap">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              className={`h-11 w-11 rounded-xl text-xl flex items-center justify-center border-2 transition-all ${
                emoji === e ? "border-primary bg-primary/10" : "border-border"
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
          Room Name
        </label>
        <input
          name="name"
          defaultValue={room?.name}
          placeholder="Olive Suite"
          required
          className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
            Type
          </label>
          <select
            name="type"
            defaultValue={room?.type || "Double"}
            className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option>Double</option>
            <option>Twin</option>
            <option>Single</option>
            <option>Family</option>
            <option>Suite</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
            Price / Night (€)
          </label>
          <input
            name="price"
            type="number"
            min="1"
            step="0.01"
            defaultValue={room?.price}
            placeholder="89"
            required
            className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
            Max Guests
          </label>
          <input
            name="max_guests"
            type="number"
            min="1"
            max="10"
            defaultValue={room?.max_guests || 2}
            required
            className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
            Size (m²)
          </label>
          <input
            name="size_sqm"
            type="number"
            min="1"
            defaultValue={room?.size_sqm ?? ""}
            placeholder="28"
            className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
          Amenities (comma-separated)
        </label>
        <input
          name="amenities"
          defaultValue={room?.amenities?.join(", ")}
          placeholder="Wi-Fi, A/C, Balcony, Mini Bar"
          className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
          Description
        </label>
        <textarea
          name="description"
          defaultValue={room?.description ?? ""}
          placeholder="A cozy room with beautiful views..."
          rows={3}
          className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
        />
      </div>

      {error && (
        <div className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex-1 rounded-xl border border-border py-3.5 text-sm font-semibold text-muted-foreground"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {loading ? "Saving..." : isEdit ? "Update Room" : "Create Room"}
        </button>
      </div>
    </form>
  );
}
