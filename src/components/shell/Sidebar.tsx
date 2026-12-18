'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { NAV, activeHref } from './nav';
import styles from './Shell.module.css';

type Props = { company: string; viewer: { name: string; job: string }; switcher?: ReactNode };

export function Sidebar({ company, viewer, switcher }: Props) {
  const current = activeHref(usePathname());
  return (
    <nav aria-label="Main" className={styles.sidebar}>
      <div className={styles.brand}>Process board</div>
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={styles.link}
          aria-current={item.href === current ? 'page' : undefined}
        >
          {item.label}
        </Link>
      ))}
      <div className={styles.account}>
        <div>{company}</div>
        <div>
          Signed in: {viewer.name}, {viewer.job}
        </div>
        {switcher}
      </div>
    </nav>
  );
}
