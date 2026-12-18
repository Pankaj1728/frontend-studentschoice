'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const REPORT_PATH = '/tools/loan-eligibility/report';

/**
 * Shows the Sia loan-eligibility tool (public/loan-eligibility/index.html)
 * inside the site's own header and footer. The embedded page reports its
 * height via postMessage, so the iframe grows with the conversation and
 * there is never a second scrollbar. When the student submits, the chat saves
 * their answers to sessionStorage and asks us to open the report page – no
 * waiting: the report page sends the lead to /api/lead itself.
 */
export function EligibilityFrame() {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(1400);
  const router = useRouter();

  useEffect(() => {
    router.prefetch(REPORT_PATH);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.origin !== window.location.origin) return;
      const data = e.data as { type?: string; height?: number };
      if (data?.type === 'sc-eligibility-height' && typeof data.height === 'number') {
        setHeight(Math.max(600, data.height));
      } else if (data?.type === 'sc-eligibility-report') {
        router.push(REPORT_PATH);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [router]);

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
