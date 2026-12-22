import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';
import styles from './Map.module.css';

const VIEWS = [
  { name: 'Map', asList: false, Icon: ICONS.map },
  { name: 'Steps list', asList: true, Icon: ICONS.stepsList },
];

export function ViewSwitch({ list, href }: { list: boolean; href: (asList: boolean) => string }) {
  return (
    <nav aria-label="View" className={styles.switch}>
      {VIEWS.map(({ name, asList, Icon }) => (
        <Link
          key={name}
          href={href(asList)}
          className={`btn ${asList === list ? 'btn-primary' : ''}`}
          aria-current={asList === list ? 'true' : undefined}
        >
          <Icon size={ICON_SIZE.button} />
          {name}
        </Link>
      ))}
    </nav>
  );
}
