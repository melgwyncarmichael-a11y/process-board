import type { ReactNode } from 'react';
import styles from './PageHeading.module.css';

type Props = { title: string; children?: ReactNode; action?: ReactNode };

export function PageHeading({ title, children, action }: Props) {
  return (
    <header className={styles.heading}>
      <div className={styles.text}>
        <h1>{title}</h1>
        {children}
        <p className={styles.sample}>Sample company, people and data, made up.</p>
      </div>
      {action}
    </header>
  );
}
