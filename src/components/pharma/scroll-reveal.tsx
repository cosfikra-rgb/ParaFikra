"use client";

import * as React from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  /** y offset in px to animate from */
  y?: number;
  /** delay in seconds */
  delay?: number;
  duration?: number;
  /** animate once (default true) */
  once?: boolean;
  as?: React.ElementType;
}

/**
 * GSAP-powered scroll reveal. Animates children from opacity 0 + y offset
 * into view when the element enters the viewport.
 */
export function ScrollReveal({
  children,
  className,
  y = 40,
  delay = 0,
  duration = 0.8,
  once = true,
  as: Tag = "div",
}: ScrollRevealProps) {
  const ref = React.useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!ref.current) return;
      gsap.fromTo(
        ref.current,
        { autoAlpha: 0, y },
        {
          autoAlpha: 1,
          y: 0,
          duration,
          delay,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ref.current,
            start: "top 85%",
            toggleActions: once
              ? "play none none none"
              : "play reverse play reverse",
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref as any} className={className} style={{ visibility: "hidden" }}>
      {children}
    </Tag>
  );
}
