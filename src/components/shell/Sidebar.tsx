'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';
import type { GroupLink } from '@/lib/types';
import { ICONS, ICON_SIZE } from '../icons';
import { NAV, activeHref } from './nav';
import styles from './Shell.module.css';

type Props = {
  company: string;
  viewer: { name: string; job: string };
  /** Groups this person can see. The first five get their own link. */
  groups: GroupLink[];
  switcher?: ReactNode;
};

export function Sidebar({ company, viewer, groups, switcher }: Props) {
  const shown = groups.slice(0, 5).map((g) => ({ href: `/groups/${g.id}`, label: g.name }));
  const current = activeHref(
    usePathname(),
    shown.map((g) => g.href),
  );
  return (
    <nav aria-label="Main" className={styles.sidebar}>
      <div className={styles.brand}>Process board</div>
      {NAV.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        return (
          <Fragment key={href}>
            <Link href={href} className={styles.link} aria-current={href === current ? 'page' : undefined}>
              <Icon size={ICON_SIZE.menu} />
              {label}
            </Link>
            {href === '/processes' && (
              <ul aria-label="Groups" className={styles.groups}>
                {[...shown, { href: '/groups', label: 'All groups' }].map((g) => (
                  <li key={g.href}>
                    <Link href={g.href} className={styles.link} aria-current={g.href === current ? 'page' : undefined}>
                      {g.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Fragment>
        );
      })}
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
