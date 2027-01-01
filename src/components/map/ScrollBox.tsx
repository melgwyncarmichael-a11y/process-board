'use client';

import type { ReactNode } from 'react';
import styles from './Map.module.css';

type Props = {
  label: string;
  /** Nothing inside can be tabbed to, so the box itself must be, or the keyboard can't scroll it. */
  still?: boolean;
  children: ReactNode;
};

/**
 * Browsers leave a card alone if part of it is already in view. This brings the whole card in when
 * someone tabs to it. Not for a mouse, where moving the card mid-click would lose the click.
 */
export function ScrollBox({ label, still, children }: Props) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- it only scrolls
    <section
      aria-label={label}
      tabIndex={still ? 0 : undefined}
      className={styles.scroll}
      onFocus={({ target, currentTarget }) => {
        if (target !== currentTarget && target.matches(':focus-visible')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }}
    >
      {children}
    </section>
  );
}
