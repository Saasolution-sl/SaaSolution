'use client';

/** Runs before the first paint on a full page load. See Next.js guide "Preventing flash before hydration". */
export function InlineScript({ html }: { html: string }) {
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
