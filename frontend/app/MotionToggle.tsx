"use client";

import { useState } from "react";

export default function MotionToggle() {
  const [paused, setPaused] = useState(false);
  const toggle = () => {
    const next = !paused;
    document.querySelector(".jhome")?.classList.toggle("paused", next);
    setPaused(next);
  };

  return (
    <button className="motion" aria-pressed={paused} onClick={toggle}>
      {paused ? "Play motion" : "Pause motion"}
    </button>
  );
}
