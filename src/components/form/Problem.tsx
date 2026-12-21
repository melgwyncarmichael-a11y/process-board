import type { ReactNode } from 'react';
import styles from './Form.module.css';

export const Problem = ({ id, children }: { id: string; children?: ReactNode }) =>
  children ? (
    <p id={id} className={styles.problem}>
      {children}
    </p>
  ) : null;
