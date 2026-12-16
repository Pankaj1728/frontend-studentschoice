'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Shows the Sia loan-eligibility tool (public/loan-eligibility/index.html)
 * inside the site's own header and footer. The embedded page reports its
 * height via postMessage, so the iframe grows with the conversation and
 * there is never a second scrollbar.
 */
export function EligibilityFrame() {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(1400);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      const data = e.data as { type?: string; height?: number };
      if (data?.type === 'sc-eligibility-height' && typeof data.height === 'number') {
        setHeight(Math.max(600, data.height));
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={ref}
      src="/loan-eligibility/index.html"
      title="Education loan eligibility check with Sia"
      className="block w-full border-0"
      style={{ height }}
      scrolling="no"
    />
  );
}
