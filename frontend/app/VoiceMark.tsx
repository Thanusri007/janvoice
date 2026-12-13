"use client";

import { useEffect, useRef } from "react";

const BAR_HEIGHTS = [6, 12, 17, 10, 15, 9, 5];

export default function VoiceMark({
  active = false,
  levelRef,
}: {
  active?: boolean;
  levelRef?: { current: number };
}) {
  const markRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const mark = markRef.current;
    if (!mark || !active || !levelRef) {
      mark?.querySelectorAll("i").forEach((bar) => ((bar as HTMLElement).style.height = ""));
      return;
    }

    const bars = Array.from(mark.querySelectorAll<HTMLElement>("i"));
    const update = () => {
      const energy = Math.max(0, Math.min(1, levelRef.current));
      bars.forEach((bar, index) => {
        bar.style.height = `${Math.round(BAR_HEIGHTS[index] * (0.3 + energy * 1.35))}px`;
      });
    };
    update();
    const timer = window.setInterval(update, 40);
    return () => {
      window.clearInterval(timer);
      bars.forEach((bar) => (bar.style.height = ""));
    };
  }, [active, levelRef]);

  return (
    <span ref={markRef} className={`voiceMark${active ? " is-live" : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
