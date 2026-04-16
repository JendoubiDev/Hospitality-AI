"use client";

import { useState, useCallback, useEffect } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, BedDouble } from "lucide-react";
import { cn } from "@/lib/utils";

interface PhotoCarouselProps {
  photos: string[];
  alt: string;
  height?: string;
  showArrows?: boolean;
  className?: string;
}

export function PhotoCarousel({
  photos,
  alt,
  height = "h-40",
  showArrows = true,
  className,
}: PhotoCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, dragFree: false });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi, onSelect]);

  if (!photos || photos.length === 0) {
    return (
      <div className={cn(height, "bg-muted flex items-center justify-center", className)}>
        <BedDouble size={32} className="text-muted-foreground/30" />
      </div>
    );
  }

  if (photos.length === 1) {
    return (
      <div className={cn(height, "overflow-hidden", className)}>
        <img src={photos[0]} alt={alt} className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div className={cn("relative group", className)}>
      <div ref={emblaRef} className={cn(height, "overflow-hidden")}>
        <div className="flex h-full">
          {photos.map((photo, i) => (
            <div key={i} className="flex-[0_0_100%] min-w-0 h-full">
              <img src={photo} alt={`${alt} ${i + 1}`} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      </div>

      {/* Arrows — show on hover (desktop) */}
      {showArrows && (
        <>
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); emblaApi?.scrollPrev(); }}
            className="absolute left-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-background/80 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
            aria-label="Previous photo"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); emblaApi?.scrollNext(); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-background/80 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
            aria-label="Next photo"
          >
            <ChevronRight size={14} />
          </button>
        </>
      )}

      {/* Dots */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
        {photos.map((_, i) => (
          <button
            key={i}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); emblaApi?.scrollTo(i); }}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === selectedIndex ? "w-4 bg-background" : "w-1.5 bg-background/50"
            )}
            aria-label={`Go to photo ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
