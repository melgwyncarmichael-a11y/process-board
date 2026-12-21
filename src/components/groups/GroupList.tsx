import Link from 'next/link';
import type { GroupListItem } from '@/lib/groups';
import styles from './Groups.module.css';

export function GroupList({ groups }: { groups: GroupListItem[] }) {
  if (groups.length === 0) return <p>Groups keep related processes together. You can&apos;t see any yet.</p>;
  return (
    <ul aria-label="Groups" className={styles.list}>
      {groups.map(({ id, name, area, open }) => (
        <li key={id}>
          <Link href={`/groups/${id}`} className={styles.item}>
            <b>{name}</b>{' '}
            <span className={styles.detail}>
              {area} · {open} {open === 1 ? 'process' : 'processes'} you can open
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
