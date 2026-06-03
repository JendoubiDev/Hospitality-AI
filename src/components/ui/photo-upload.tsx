"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { ImagePlus, X, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

interface SortablePhotoProps {
  id: string;
  url: string;
  index: number;
  onRemove: () => void;
  coverLabel: string;
}

function SortablePhoto({ id, url, index, onRemove, coverLabel }: SortablePhotoProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative aspect-[4/3] rounded-xl overflow-hidden border border-border group touch-none"
      {...attributes}
      {...listeners}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={`Photo ${index + 1}`} className="w-full h-full object-cover pointer-events-none" />
      {index === 0 && (
        <Badge variant="secondary" className="absolute top-1 left-1 text-xs gap-1">
          {coverLabel}
        </Badge>
      )}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onRemove}
        className="absolute top-1 right-1 h-6 w-6 rounded-full bg-foreground/70 text-background flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Remove photo"
      >
        <X size={12} />
      </button>
      <div className="absolute bottom-1 right-1 h-6 w-6 rounded-full bg-foreground/30 text-background flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        <GripVertical size={12} />
      </div>
    </div>
  );
}

/**
 * Photo upload + reorder grid. Drag any photo to a new position; the
 * first-position photo gets a "Cover" badge so the host always knows
 * which one becomes the public cover image. Touch- and keyboard-
 * accessible via @dnd-kit sensors.
 */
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
  const { t } = useI18n();
  const [uploading, setUploading] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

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

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = photos.findIndex((p) => p === active.id);
    const newIndex = photos.findIndex((p) => p === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    onPhotosChange(arrayMove(photos, oldIndex, newIndex));
  };

  return (
    <div className={cn("space-y-2", className)}>
      {photos.length > 0 && (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={photos} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 gap-2">
                {photos.map((url, i) => (
                  <SortablePhoto
                    key={url}
                    id={url}
                    url={url}
                    index={i}
                    onRemove={() => removePhoto(i)}
                    coverLabel={t("photoUpload.cover")}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {photos.length > 1 && (
            <p className="text-xs text-muted-foreground">{t("photoUpload.dragHint")}</p>
          )}
        </>
      )}

      {photos.length < maxPhotos && (
        <label
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border cursor-pointer transition-colors hover:border-primary/30 hover:bg-muted/30",
            photos.length === 0 ? "h-32" : "h-16",
            uploading && "pointer-events-none opacity-50",
          )}
        >
          {uploading ? (
            <>
              <Spinner className="h-4 w-4" />
              <span className="text-sm text-muted-foreground">{t("photoUpload.uploading")}</span>
            </>
          ) : (
            <>
              <ImagePlus size={18} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {photos.length === 0 ? t("photoUpload.addPhotos") : t("photoUpload.addMore")}
              </span>
            </>
          )}
          <input type="file" accept="image/*" multiple onChange={handleUpload} className="sr-only" />
        </label>
      )}
    </div>
  );
}
