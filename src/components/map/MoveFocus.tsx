'use client';

import { useEffect, useRef } from 'react';
import { placeId } from '@/lib/draft-links';

/** Next.js changes the page without moving focus. This moves it to the chosen step, and back again. */
export function MoveFocus({ step }: { step?: string }) {
  const last = useRef(step);
  useEffect(() => {
    if (last.current === step) return;
    const target = step ? 'step' : placeId(last.current!);
    last.current = step;
    document.getElementById(target)?.focus();
  }, [step]);
  return null;
}
