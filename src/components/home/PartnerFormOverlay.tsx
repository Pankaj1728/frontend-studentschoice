'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type PartnerFormId = 'agent' | 'inst';

export type PartnerFormHandle = { open: (id: PartnerFormId) => void };

type FrameWindow = Window & { __pfOpen?: (id: PartnerFormId, cta?: string) => void };

const HASH: Record<string, PartnerFormId> = {
  '#become-partner': 'agent',
  '#partner-with-us': 'inst',
};

/**
 * The partner popup forms (public/partner-forms/index.html) shown in a
 * transparent full-screen iframe. The iframe stays mounted after the first
 * open, so a partner's answers are kept if they close and reopen the form.
 */
export const PartnerFormOverlay = forwardRef<PartnerFormHandle>(function PartnerFormOverlay(_, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const pending = useRef<PartnerFormId | null>(null);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  const callOpen = useCallback((id: PartnerFormId) => {
    const w = frame.current?.contentWindow as FrameWindow | null | undefined;
    if (w?.__pfOpen) {
      w.__pfOpen(id);
      pending.current = null;
    } else {
      pending.current = id; // opened from onLoad once the page is ready
    }
  }, []);

  const open = useCallback(
    (id: PartnerFormId) => {
      setMounted(true);
      setVisible(true);
      callOpen(id);
    },
    [callOpen],
  );

  useImperativeHandle(ref, () => ({ open }), [open]);

  // Close message from the form page
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      if ((e.data as { type?: string })?.type === 'sc-partner-close') setVisible(false);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Direct links: studentschoice.in/#become-partner and /#partner-with-us
  useEffect(() => {
    const fromHash = () => {
      const id = HASH[window.location.hash];
      if (id) open(id);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [open]);

  // Lock page scroll while a form is open
  useEffect(() => {
    if (!visible) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prev;
    };
  }, [visible]);

  if (!mounted) return null;

  return createPortal(
    <iframe
      ref={frame}
      src="/partner-forms/index.html"
      title="Partner with Students Choice"
      onLoad={() => {
        if (pending.current) callOpen(pending.current);
      }}
      className="fixed inset-0 z-[300] h-full w-full border-0"
      style={{
        background: 'transparent',
        colorScheme: 'light',
        visibility: visible ? 'visible' : 'hidden',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    />,
    document.body,
  );
});
