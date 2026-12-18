import type { ReactNode } from 'react';
import styles from './PageHeading.module.css';

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className={styles.heading}>
      <h1>{title}</h1>
      {children}
      <p className={styles.sample}>Sample company, people and data, made up.</p>
    </header>
  );
}
