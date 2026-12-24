"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

const REST = 96;

/**
 * Two full footers stacked: 1909 below, today on top, clipped at the slider position (--slide, 0 to 1).
 * The top copy is inert and lets clicks through, so every link exists once
 * for keyboard, pointer and screen-reader users.
 */
export function LakefrontSlider({ past, today }: { past: ReactNode; today: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const touchedRef = useRef(false);

  // One small nudge the first time it is seen, so the handle reads as movable.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now() + 500;
        const step = (now: number) => {
          if (touchedRef.current) return;
          const p = Math.min(1, Math.max(0, (now - start) / 1500));
          root.style.setProperty("--slide", `${(REST - Math.sin(p * Math.PI) * 14) / 100}`);
          if (p < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.35 },
    );
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="facade-slider"
      style={{ "--slide": REST / 100 } as CSSProperties}
      onFocus={(e) => {
        // Keyboard focus on a link the top copy covers: slide back so it shows.
        const input = inputRef.current;
        if (!input || e.target === input || !e.target.matches(":focus-visible")) return;
        touchedRef.current = true;
        input.value = "100";
        rootRef.current?.style.setProperty("--slide", "1");
      }}
    >
      {past}
      <div className="facade-slider-today" aria-hidden="true" inert>
        {today}
      </div>
      <input
        ref={inputRef}
        type="range"
        min={0}
        max={100}
        defaultValue={REST}
        aria-label="Slide between the 1909 plan and today's map"
        onInput={(e) => {
          touchedRef.current = true;
          rootRef.current?.style.setProperty("--slide", `${Number(e.currentTarget.value) / 100}`);
        }}
      />
      <div className="facade-slider-bar" aria-hidden="true">
        <span>‹›</span>
      </div>
    </div>
  );
}
