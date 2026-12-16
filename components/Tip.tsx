"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Shows `text` in a small box under the wrapped element on hover or keyboard focus.
 * The box is drawn on the page body so a scrolling table can't clip it.
 */
export default function Tip({
  title,
  text,
  children,
  className,
  style,
}: {
  title?: string;
  text?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const width = 260;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - width - 8));
    setPos({ left, top: r.bottom + 6 });
  };
  const hide = () => setPos(null);

  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [pos]);

  if (!text) return <span className={className} style={style}>{children}</span>;

  return (
    <span
      ref={ref}
      className={["tip-anchor", className].filter(Boolean).join(" ")}
      style={style}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {pos &&
        createPortal(
          <div className="tip-box" role="tooltip" style={{ left: pos.left, top: pos.top }}>
            {title && <div className="tip-title">{title}</div>}
            {text}
          </div>,
          document.body,
        )}
    </span>
  );
}
