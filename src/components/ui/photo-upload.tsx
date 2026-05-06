"use client";

import { useState } from "react";
// import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ImagePlus, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function PhotoUpload({
  photos,
  onPhotosChange,
  roomId,
  maxPhotos = 20,
  className,
}: {
  photos: string[];
  onPhotosChange: (photos: string[]) => void;
  roomId?: string;
  maxPhotos?: number;
  className?: string;
}) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    const newPhotos = [...photos];

    for (let i = 0; i < files.length && newPhotos.length < maxPhotos; i++) {
      const formData = new FormData();
      formData.append("file", files[i]);
      if (roomId) formData.append("roomId", roomId);

      try {
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = await res.json();
        if (data.url) newPhotos.push(data.url);
      } catch { /* ignore */ }
    }

    onPhotosChange(newPhotos);
    setUploading(false);
    e.target.value = "";
  };

  const removePhoto = (index: number) => {
    onPhotosChange(photos.filter((_, i) => i !== index));
  };

  return (
    <div className={cn("space-y-2", className)}>
      {/* Photo grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((url, i) => (
            <div key={i} className="relative aspect-[4/3] rounded-xl overflow-hidden border border-border group">
              <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(i)}
                className="absolute top-1 right-1 h-6 w-6 rounded-full bg-foreground/70 text-background flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {photos.length < maxPhotos && (
        <label className={cn(
          "flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border cursor-pointer transition-colors hover:border-primary/30 hover:bg-muted/30",
          photos.length === 0 ? "h-32" : "h-16",
          uploading && "pointer-events-none opacity-50"
        )}>
          {uploading ? (
            <><Spinner className="h-4 w-4" /><span className="text-sm text-muted-foreground">Uploading...</span></>
          ) : (
            <><ImagePlus size={18} className="text-muted-foreground" /><span className="text-sm text-muted-foreground">{photos.length === 0 ? "Add photos" : "Add more"}</span></>
          )}
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleUpload}
            className="sr-only"
          />
        </label>
      )}
    </div>
  );
}
