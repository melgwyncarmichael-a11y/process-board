import Link from 'next/link';
import styles from './Process.module.css';

export function Breadcrumb({ trail }: { trail: string[] }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
      <Link href="/processes">Processes</Link>
      {trail.map((name) => ` / ${name}`).join('')}
    </nav>
  );
}
