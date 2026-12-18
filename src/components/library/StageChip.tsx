import type { Stage } from '@/lib/library';
import styles from './Library.module.css';

export function StageChip({ stage }: { stage: Stage }) {
  return <span className={`${styles.stage} ${styles[stage.kind]}`}>{stage.label}</span>;
}
