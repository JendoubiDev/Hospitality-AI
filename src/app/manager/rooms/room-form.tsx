"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRoom, updateRoom } from "@/lib/actions/rooms";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { PhotoUpload } from "@/components/ui/photo-upload";

type RoomData = {
  id?: string;
  name?: string;
  type?: string;
  price?: number;
  max_guests?: number;
  size_sqm?: number | null;
  amenities?: string[];
  photos?: string[];
  description?: string | null;
  emoji?: string | null;
};

const EMOJIS = ["🏠", "🫒", "💜", "🌿", "🌸", "🌊", "☀️", "🍋", "🌺", "🏔️"];

export default function RoomForm({ room, onSuccess }: { room?: RoomData; onSuccess?: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [emoji, setEmoji] = useState(room?.emoji || "🏠");
  const [roomType, setRoomType] = useState(room?.type || "Double");
  const [photos, setPhotos] = useState<string[]>(room?.photos || []);
  const isEdit = !!room?.id;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("emoji", emoji);
    formData.set("type", roomType);

    const result = isEdit
      ? await updateRoom(room!.id!, formData)
      : await createRoom(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (onSuccess) {
      onSuccess();
    }
  };

  return (
    <Card className={cn("lg:max-w-xl", onSuccess && "border-0 shadow-none")}>
      <CardContent className="p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Photos */}
          <div>
            <Label className="mb-2 block">Photos</Label>
            <PhotoUpload photos={photos} onPhotosChange={setPhotos} roomId={room?.id} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Room Name</Label>
            <div className="flex gap-2">
              <div className="relative">
                <select
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  className="h-12 w-14 rounded-lg border border-input bg-background text-center text-xl appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                >
                  {EMOJIS.map((e) => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </div>
              <Input
                id="name"
                name="name"
                defaultValue={room?.name}
                placeholder="Olive Suite"
                required
                className="flex-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select value={roomType} onValueChange={setRoomType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Double">Double</SelectItem>
                  <SelectItem value="Twin">Twin</SelectItem>
                  <SelectItem value="Single">Single</SelectItem>
                  <SelectItem value="Family">Family</SelectItem>
                  <SelectItem value="Suite">Suite</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="price">Price / Night (&euro;)</Label>
              <Input
                id="price"
                name="price"
                type="number"
                min="1"
                step="0.01"
                defaultValue={room?.price}
                placeholder="89"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="max_guests">Max Guests</Label>
              <Input
                id="max_guests"
                name="max_guests"
                type="number"
                min="1"
                max="10"
                defaultValue={room?.max_guests || 2}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="size_sqm">Size (m²)</Label>
              <Input
                id="size_sqm"
                name="size_sqm"
                type="number"
                min="1"
                defaultValue={room?.size_sqm ?? ""}
                placeholder="28"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amenities">Amenities (comma-separated)</Label>
            <Input
              id="amenities"
              name="amenities"
              defaultValue={room?.amenities?.join(", ")}
              placeholder="Wi-Fi, A/C, Balcony, Mini Bar"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={room?.description ?? ""}
              placeholder="A cozy room with beautiful views..."
              rows={3}
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onSuccess ? onSuccess() : router.back()}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "Saving..." : isEdit ? "Update Room" : "Create Room"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
