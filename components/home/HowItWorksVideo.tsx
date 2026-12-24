"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * Silent walkthrough. Loads and plays when scrolled into view; stays on the
 * poster for people who ask for less motion. The button works for everyone.
 */
export function HowItWorksVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stoppedRef = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) video.pause();
        else if (!stoppedRef.current) video.play().catch(() => {});
      },
      { threshold: 0.25 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    stoppedRef.current = !video.paused;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  return (
    <div className="relative mx-auto max-w-[900px] border border-[#0C1B33]/15 shadow-[0_40px_80px_-40px_rgba(12,27,51,0.45)]">
      <video
        ref={videoRef}
        loop
        muted
        playsInline
        preload="none"
        width={1920}
        height={1080}
        className="block h-auto w-full"
        poster="/facade/howto-poster.jpg"
        src="/facade/howto.mp4"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label="Silent walkthrough: an address is typed, its block lights up, incentive zones cover it, and a location report opens with programs, documents and a local contact"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause video" : "Play video"}
        className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center bg-[#0C1B33]/85 text-white transition-colors hover:bg-[#2563EB]"
      >
        {playing ? (
          <Pause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
