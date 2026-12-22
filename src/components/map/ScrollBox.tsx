'use client';

import type { ReactNode } from 'react';
import styles from './Map.module.css';

/**
 * Browsers leave a card alone if part of it is already in view. This brings the whole card in when
 * someone tabs to it. Not for a mouse, where moving the card mid-click would lose the click.
 */
export function ScrollBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className={styles.scroll}
      onFocus={({ target }) => {
        if (target.matches(':focus-visible')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }}
    >
      {children}
    </section>
  );
}
