'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV, activeHref } from './nav';
import styles from './Shell.module.css';

export function Sidebar() {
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
        <div>Harbourline Services</div>
        <div>Signed in: Mei Lin, HR operations</div>
      </div>
    </nav>
  );
}
