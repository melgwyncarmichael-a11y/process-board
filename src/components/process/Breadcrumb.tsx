import Link from 'next/link';
import { libraryHref } from '@/lib/library';
import type { GroupLink } from '@/lib/types';
import styles from './Process.module.css';

/** Leave out the area and group for someone who can't open the process. */
export function Breadcrumb({ area, group, name }: { area?: string; group?: GroupLink; name: string }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
      <Link href="/processes">Processes</Link>
      {area && (
        <>
          {' / '}
          <Link href={libraryHref({ show: 'all', query: '' }, { area })}>{area}</Link>
        </>
      )}
      {group && (
        <>
          {' / '}
          <Link href={`/groups/${group.id}`}>{group.name}</Link>
        </>
      )}
      {` / ${name}`}
    </nav>
  );
}
