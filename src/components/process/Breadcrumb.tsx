import Link from 'next/link';
import { libraryHref } from '@/lib/library';
import styles from './Process.module.css';

/** Leave out the area for someone who can't open the process. */
export function Breadcrumb({ area, name }: { area?: string; name: string }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
      <Link href="/processes">Processes</Link>
      {area && (
        <>
          {' / '}
          <Link href={libraryHref({ show: 'all', query: '' }, { area })}>{area}</Link>
        </>
      )}
      {` / ${name}`}
    </nav>
  );
}
