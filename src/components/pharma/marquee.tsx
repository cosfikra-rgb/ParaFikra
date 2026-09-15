"use client";

import * as React from "react";

interface MarqueeProps {
  children: React.ReactNode;
  className?: string;
  speed?: number; // seconds per loop
  reverse?: boolean;
}

/**
 * Infinite marquee using pure CSS (duplicated content, translateX animation).
 */
export function Marquee({ children, className, speed = 32, reverse }: MarqueeProps) {
  return (
    <div className={`group flex overflow-hidden ${className ?? ""}`}>
      <div
        className="flex shrink-0 items-center gap-12 pr-12"
        style={{
          animation: `marquee ${speed}s linear infinite`,
          animationDirection: reverse ? "reverse" : "normal",
        }}
      >
        {children}
      </div>
      <div
        aria-hidden
        className="flex shrink-0 items-center gap-12 pr-12"
        style={{
          animation: `marquee ${speed}s linear infinite`,
          animationDirection: reverse ? "reverse" : "normal",
        }}
      >
        {children}
      </div>
    </div>
  );
}
