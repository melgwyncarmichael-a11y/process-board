import type { HomeData } from '@/lib/home';
import styles from './Home.module.css';

export function Tiles({ tiles }: { tiles: HomeData['tiles'] }) {
  const items = [
    { value: tiles.blocking, label: 'Blocking others', style: tiles.blocking > 0 ? styles.alert : '' },
    { value: tiles.yours, label: tiles.yours === 1 ? 'Your process' : 'Your processes', style: '' },
    {
      value: tiles.verifiedThisMonth,
      label: `${tiles.verifiedThisMonth === 1 ? 'Step' : 'Steps'} you verified this month`,
      style: '',
    },
    {
      value: tiles.approved,
      label: `Approved ${tiles.approved === 1 ? 'process' : 'processes'} in use`,
      style: styles.soft,
    },
  ];
  return (
    <ul aria-label="Summary" className={styles.tiles}>
      {items.map(({ value, label, style }) => (
        <li key={label} className={`${styles.tile} ${style}`}>
          <b className={styles.number}>{value}</b> <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}
