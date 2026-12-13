"use client";

import { useEffect } from "react";

/** Load the scroll engine after the first paint and keep one trigger per rail. */
export function useJanVoiceScroll() {
  useEffect(() => {
    let cancelled = false;
    let cleanupAnimations = () => {};
    let refreshTimer = 0;
    let lastY = window.scrollY;
    let lastScrollTime = performance.now();
    let scrollDirection: "up" | "down" = "down";
    let scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    const progress = document.querySelector<HTMLElement>(".pageProgress");
    const heroCanvas = document.querySelector<HTMLElement>(".heroWaveCanvas");
    const nav = document.querySelector<HTMLElement>(".jnav");
    const setPageState = () => {
      const ratio = Math.min(1, window.scrollY / scrollRange);
      progress?.style.setProperty("--progress", String(ratio));

      const delta = window.scrollY - lastY;
      const now = performance.now();
      if (Math.abs(delta) > 1) scrollDirection = delta > 0 ? "down" : "up";
      const velocity = Math.min(1, Math.abs(delta) / Math.max(1, now - lastScrollTime) / 2.2);
      heroCanvas?.style.setProperty("--scroll-velocity", String(velocity));
      nav?.classList.toggle("scrolled", window.scrollY > 80);
      nav?.classList.toggle("scrolling-up", scrollDirection === "up");
      nav?.classList.toggle("scrolling-down", scrollDirection === "down");
      lastY = window.scrollY;
      lastScrollTime = now;
    };
    const updateScrollRange = () => {
      scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setPageState();
    };

    window.addEventListener("scroll", setPageState, { passive: true });
    window.addEventListener("resize", updateScrollRange, { passive: true });
    setPageState();

    const initialize = async () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      const context = gsap.context(() => {
        media.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
          const sections = gsap.utils.toArray<HTMLElement>(".h-section");
          const focusCleanups: Array<() => void> = [];

          sections.forEach((section, railIndex) => {
            const track = section.querySelector<HTMLElement>(".h-track");
            if (!track) return;
            const cards = Array.from(track.querySelectorAll<HTMLElement>(".h-card, .voicePerson"));
            const counter = section.querySelector<HTMLElement>(".h-current");
            const progressBar = section.querySelector<HTMLElement>(".h-progress span");
            const ghost = section.querySelector<HTMLElement>(".h-ghost");
            const hint = section.querySelector<HTMLElement>(".h-hint");
            const distance = () => Math.max(0, track.scrollWidth - section.clientWidth + 80);
            let lastCard = "";

            gsap.set(track, { x: 0 });
            const timeline = gsap.timeline({
              scrollTrigger: {
                id: `janvoice-horizontal-${railIndex}`,
                trigger: section,
                start: "top top",
                end: () => `+=${distance()}`,
                pin: true,
                pinSpacing: true,
                scrub: 0.65,
                anticipatePin: 1,
                invalidateOnRefresh: true,
                onUpdate: (self) => {
                  if (progressBar) progressBar.style.transform = `scaleX(${self.progress})`;
                  const cardNumber = String(Math.min(cards.length, Math.floor(self.progress * Math.max(0, cards.length - 1)) + 1)).padStart(2, "0");
                  if (counter && cardNumber !== lastCard) {
                    counter.textContent = cardNumber;
                    lastCard = cardNumber;
                  }
                },
              },
            });

            timeline.to(track, { x: () => -distance(), ease: "none" }, 0);
            if (ghost) timeline.to(ghost, { x: () => distance() * 0.32, ease: "none" }, 0);
            if (hint) timeline.to(hint, { autoAlpha: 0, ease: "none" }, 0);

            const trigger = timeline.scrollTrigger;
            const focusHandler = (event: FocusEvent) => {
              const card = (event.target as HTMLElement).closest<HTMLElement>(".h-card");
              if (!card || !trigger) return;
              const index = cards.indexOf(card);
              if (index < 0) return;
              const fraction = cards.length < 2 ? 0 : index / (cards.length - 1);
              window.scrollTo({
                top: trigger.start + (trigger.end - trigger.start) * fraction,
                behavior: "smooth",
              });
            };
            section.addEventListener("focusin", focusHandler);
            focusCleanups.push(() => section.removeEventListener("focusin", focusHandler));
          });

          return () => focusCleanups.forEach((cleanup) => cleanup());
        });

        media.add("(prefers-reduced-motion: no-preference)", () => {
          gsap.utils.toArray<HTMLElement>(".jsection:not(.h-section), .fieldNotes, .jfaq").forEach((section) => {
            const targets = section.querySelectorAll<HTMLElement>("h2, :scope > small, .jfeature, .toolgrid article, .fieldGrid article, details");
            gsap.fromTo(targets, { y: 28, autoAlpha: 0 }, {
              y: 0,
              autoAlpha: 1,
              duration: 0.55,
              stagger: 0.05,
              ease: "power2.out",
              scrollTrigger: { trigger: section, start: "top 84%", once: true },
            });
          });

          const heroMotion = gsap.timeline({
            scrollTrigger: { trigger: ".jhero", start: "top top", end: "bottom top", scrub: true },
          });
          heroMotion.to(".mapstage", { y: 38, ease: "none" }, 0);
          heroMotion.to(".jpeople", { y: 24, ease: "none" }, 0);
          heroMotion.to(".heroGhost", { x: -70, y: -24, ease: "none" }, 0);
        });
      }, document.querySelector(".jhome") ?? document.body);

      const refresh = () => {
        window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => {
          if (!cancelled) {
            ScrollTrigger.refresh();
            updateScrollRange();
          }
        }, 120);
      };
      ScrollTrigger.addEventListener("refresh", updateScrollRange);
      cleanupAnimations = () => {
        window.clearTimeout(refreshTimer);
        media.revert();
        context.revert();
      };

      document.fonts?.ready.then(refresh);
      window.addEventListener("resize", refresh, { passive: true });
      window.addEventListener("orientationchange", refresh, { passive: true });
      const loadHandler = () => refresh();
      window.addEventListener("load", loadHandler, { once: true });
      if (document.readyState === "complete") refresh();

      const priorCleanup = cleanupAnimations;
      cleanupAnimations = () => {
        window.removeEventListener("resize", refresh);
        window.removeEventListener("orientationchange", refresh);
        window.removeEventListener("load", loadHandler);
        ScrollTrigger.removeEventListener("refresh", updateScrollRange);
        priorCleanup();
      };
    };

    void initialize().catch((error: unknown) => {
      if (!cancelled) console.error("JanVoice scroll motion could not initialize.", error);
    });

    return () => {
      cancelled = true;
      cleanupAnimations();
      window.removeEventListener("scroll", setPageState);
      window.removeEventListener("resize", updateScrollRange);
      document.querySelector(".pageProgress")?.removeAttribute("style");
      document.querySelector<HTMLElement>(".heroWaveCanvas")?.style.removeProperty("--scroll-velocity");
    };
  }, []);
}

export default function ScrollExperience() {
  useJanVoiceScroll();
  return null;
}
