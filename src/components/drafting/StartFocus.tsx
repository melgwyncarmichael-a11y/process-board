'use client';

import { useEffect } from 'react';

/** The button that started the draft is gone, so focus moves here. Only for the person who pressed it. */
export function StartFocus({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash === `#${id}`) document.getElementById(id)?.focus();
  }, [id]);
  return null;
}
