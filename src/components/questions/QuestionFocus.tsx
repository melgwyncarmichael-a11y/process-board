'use client';

import { useEffect, useRef } from 'react';

/**
 * Next.js changes the page without moving focus. When a question is answered or passed on, this moves it to
 * the heading, which says how many are left. When one is opened or closed, to that question.
 */
export function QuestionFocus({ state, opened }: { state: string; opened?: string }) {
  const last = useRef({ state, opened });
  useEffect(() => {
    const before = last.current;
    last.current = { state, opened };
    if (before.state !== state) document.getElementById('questions')?.focus();
    else if (before.opened !== opened) document.getElementById(`q-${opened ?? before.opened}`)?.focus();
  }, [state, opened]);
  return null;
}
