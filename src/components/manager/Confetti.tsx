"use client";

import { useEffect, useState } from "react";

const COLORS = ["#FF385C", "#FFB400", "#00A699", "#484848", "#767676"];

/**
 * Lightweight CSS confetti burst.
 * Renders 30 particles that burst outward and fade.
 * Auto-cleans up after animation (1.5s).
 */
export function Confetti({ active }: { active: boolean }) {
  const [particles, setParticles] = useState<Array<{
    id: number; x: number; y: number; r: number; color: string; delay: number; size: number; round: boolean;
  }>>([]);

  useEffect(() => {
    if (!active) { requestAnimationFrame(() => setParticles([])); return; }
    const p = Array.from({ length: 30 }, (_, i) => ({
      id: i,
      x: (Math.random() - 0.5) * 300,
      y: -(Math.random() * 200 + 50),
      r: Math.random() * 720 - 360,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      delay: Math.random() * 0.2,
      size: Math.random() * 6 + 4,
      round: Math.random() > 0.5,
    }));
    requestAnimationFrame(() => setParticles(p));
    const timer = setTimeout(() => setParticles([]), 1500);
    return () => clearTimeout(timer);
  }, [active]);

  if (particles.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute animate-[confetti_1.2s_ease-out_forwards]"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            borderRadius: p.round ? "50%" : "2px",
            animationDelay: `${p.delay}s`,
            // @ts-expect-error CSS custom properties for animation
            "--x": `${p.x}px`,
            "--y": `${p.y}px`,
            "--r": `${p.r}deg`,
          }}
        />
      ))}
    </div>
  );
}
