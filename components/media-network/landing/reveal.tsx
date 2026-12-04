'use client';

import { useEffect, useRef, type ElementType, type ReactNode } from 'react';

/**
 * Scroll-triggered entrance. The server renders the content fully visible (no JavaScript = nothing hidden); after mount,
 * and only when the visitor has not asked for reduced motion, the element is "armed" (hidden) and revealed as it scrolls into view.
 */
export function Reveal({ children, as: Tag = 'div', className = '', delay = 0 }: { children: ReactNode; as?: ElementType; className?: string; delay?: number }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    el.dataset.armed = '1';
    if (delay) el.style.transitionDelay = `${delay}ms`;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { el.dataset.in = '1'; io.disconnect(); }
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [delay]);
  return <Tag ref={ref} className={`mn-reveal ${className}`}>{children}</Tag>;
}
