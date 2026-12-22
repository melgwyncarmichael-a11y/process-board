import type { Confidence } from '@/lib/map';
import styles from './Map.module.css';

export const CONFIDENCE = { low: 'Low confidence', none: 'No evidence' };

/** Black and white, because red is for waits and questions. Nothing when the AI is sure. */
export function ConfidenceTag({ level }: { level: Confidence['level'] }) {
  if (level === 'normal') return null;
  return <span className={`${styles.tag} ${level === 'none' ? styles.noEvidence : ''}`}>{CONFIDENCE[level]}</span>;
}
