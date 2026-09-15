"use client";

import * as React from "react";

interface MagneticButtonProps extends React.HTMLAttributes<HTMLDivElement> {
  strength?: number;
  children: React.ReactNode;
  as?: React.ElementType;
}

/**
 * Magnetic button — the element subtly follows the cursor when hovered.
 * Inspired by 21st.dev / reactbits interactive components.
 */
export function MagneticButton({
  children,
  strength = 0.35,
  className,
  as: Tag = "div",
  ...rest
}: MagneticButtonProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  const handleMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - (rect.left + rect.width / 2);
    const y = e.clientY - (rect.top + rect.height / 2);
    el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
  };

  const reset = () => {
    if (ref.current) ref.current.style.transform = "translate(0,0)";
  };

  return (
    <Tag
      ref={ref as any}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      className={className}
      style={{ transition: "transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)", willChange: "transform" }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
