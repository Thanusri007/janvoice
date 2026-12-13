"use client";

import { useEffect, useRef } from "react";

const OPACITIES = [0.045, 0.085, 0.14, 0.21, 0.3, 0.43] as const;
const PARTICLE_COUNT = 88;

export default function HeroWave() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    const hero = canvas.closest<HTMLElement>(".jhero");
    const home = canvas.closest<HTMLElement>(".jhome");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointGroups = Array.from({ length: 12 }, () => [] as number[]);
    const particleGroups = [[], []] as number[][];
    let seed = 71231;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: random(),
      y: random(),
      radius: 0.45 + random() * 0.8,
      phase: random() * Math.PI * 2,
      group: random() > 0.68 ? 1 : 0,
    }));
    let frame = 0;
    let timer = 0;
    let width = 0;
    let height = 0;
    let ratio = 1;
    let phase = 0;
    let lastFrame = 0;
    let visible = false;
    let bounds = canvas.getBoundingClientRect();
    let targetX = -1000;
    let targetY = -1000;
    let mouseX = targetX;
    let mouseY = targetY;

    const render = (advance: number) => {
      context.clearRect(0, 0, width, height);
      mouseX += (targetX - mouseX) * 0.1;
      mouseY += (targetY - mouseY) * 0.1;

      const gapX = width < 600 ? 16 : 15;
      const gapY = width < 600 ? 16 : 15;
      const center = height * 0.52;
      const beat = (Math.sin(phase * 1.65 - 0.7) + 1) / 2;
      const velocity = Number(canvas.style.getPropertyValue("--scroll-velocity")) || 0;
      const amplitude = Math.min(height * 0.23, (34 + beat * 44) * (1 + velocity * 0.22));
      const radius = 40 + beat * 12;

      for (const points of pointGroups) points.length = 0;
      for (let x = 0; x < width; x += gapX) {
        const waveY = center
          + Math.sin(x * 0.012 + phase) * amplitude
          + Math.sin(x * 0.022 - phase * 0.58) * amplitude * 0.25;
        const proximity = Math.max(0, 1 - Math.abs(x - mouseX) / 260);
        const top = Math.max(0, waveY - radius);
        const bottom = Math.min(height, waveY + radius);

        for (let y = top; y <= bottom; y += gapY) {
          const distance = Math.abs(y - waveY);
          const body = Math.max(0, 1 - distance / (7 + beat * 3));
          const haze = Math.max(0, 1 - distance / radius);
          const pointerLift = proximity * Math.max(0, 1 - Math.abs(y - mouseY) / 170) * 0.24;
          const alpha = Math.min(0.43, 0.025 + body * (0.26 + beat * 0.15) + haze * 0.065 + pointerLift);
          if (alpha < 0.04) continue;

          const level = Math.min(5, Math.max(0, Math.round((alpha / 0.43) * 5)));
          const group = (body > 0.28 ? 6 : 0) + level;
          pointGroups[group].push(x, y);
        }
      }

      pointGroups.forEach((points, index) => {
        if (points.length === 0) return;
        context.beginPath();
        for (let point = 0; point < points.length; point += 2) {
          context.moveTo(points[point] + 1.35, points[point + 1]);
          context.arc(points[point], points[point + 1], 1.35, 0, Math.PI * 2);
        }
        context.globalAlpha = OPACITIES[index % 6];
        context.fillStyle = index < 6 ? "#69D5FF" : "#E8D3FA";
        context.fill();
      });

      // Small, seeded particles drift across the hero in two batched canvas paths.
      particleGroups[0].length = 0;
      particleGroups[1].length = 0;
      for (const particle of particles) {
        const x = particle.x * width + Math.sin(phase * 0.45 + particle.phase) * 8;
        const y = particle.y * height + Math.sin(phase * 0.7 + particle.phase) * 12;
        particleGroups[particle.group].push(x, y, particle.radius);
      }
      particleGroups.forEach((points, index) => {
        context.beginPath();
        for (let point = 0; point < points.length; point += 3) {
          context.moveTo(points[point] + points[point + 2], points[point + 1]);
          context.arc(points[point], points[point + 1], points[point + 2], 0, Math.PI * 2);
        }
        context.globalAlpha = 0.16 + beat * 0.06;
        context.fillStyle = index === 0 ? "#69D5FF" : "#E8D3FA";
        context.fill();
      });

      // A sparse ASCII trace rides the dot wave without hundreds of animated DOM nodes.
      context.font = width < 600 ? "10px monospace" : "13px monospace";
      context.textBaseline = "middle";
      const glyphs = ".:+=*#";
      const glyphGap = width < 600 ? 30 : 42;
      for (let x = glyphGap; x < width - glyphGap; x += glyphGap) {
        const waveY = center + Math.sin(x * 0.012 + phase) * amplitude;
        const y = waveY + Math.sin(x * 0.02 - phase) * 19;
        const proximity = Math.max(0, 1 - Math.abs(x - mouseX) / 260);
        context.globalAlpha = Math.min(0.28, 0.07 + proximity * 0.18 + beat * 0.05);
        context.fillStyle = (Math.floor(x / glyphGap) + Math.floor(phase * 2)) % 3 === 0 ? "#E8D3FA" : "#69D5FF";
        context.fillText(glyphs[(Math.floor(x / glyphGap) + Math.floor(phase * 2)) % glyphs.length], x, y);
      }
      context.globalAlpha = 1;
      phase += advance;
    };

    const isRunning = () => visible && !home?.classList.contains("paused") && !reducedMotion && !document.hidden;
    const stop = () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      timer = 0;
      frame = 0;
    };
    const animate = (time: number) => {
      frame = 0;
      if (!isRunning()) return;
      const delta = lastFrame ? Math.min(0.08, (time - lastFrame) / 1000) : 1 / 30;
      lastFrame = time;
      render(delta * 1.05);
      timer = window.setTimeout(() => {
        if (isRunning()) frame = window.requestAnimationFrame(animate);
      }, 33);
    };
    const sync = () => {
      stop();
      lastFrame = 0;
      render(0);
      if (isRunning()) frame = window.requestAnimationFrame(animate);
    };
    const resize = () => {
      bounds = (hero ?? canvas).getBoundingClientRect();
      ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      sync();
    };
    const pointerMove = (event: PointerEvent) => {
      targetX = event.clientX - bounds.left;
      targetY = event.clientY - bounds.top;
    };
    const pointerLeave = () => {
      targetX = -1000;
      targetY = -1000;
    };
    const visibilityChange = () => sync();
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { threshold: 0 });
    const motionObserver = home ? new MutationObserver(sync) : null;

    resize();
    observer.observe(hero ?? canvas);
    motionObserver?.observe(home!, { attributes: true, attributeFilter: ["class"] });
    hero?.addEventListener("pointermove", pointerMove, { passive: true });
    hero?.addEventListener("pointerleave", pointerLeave, { passive: true });
    document.addEventListener("visibilitychange", visibilityChange);

    return () => {
      stop();
      observer.disconnect();
      motionObserver?.disconnect();
      hero?.removeEventListener("pointermove", pointerMove);
      hero?.removeEventListener("pointerleave", pointerLeave);
      document.removeEventListener("visibilitychange", visibilityChange);
    };
  }, []);

  return <canvas className="heroWaveCanvas" ref={canvasRef} aria-hidden="true" />;
}
