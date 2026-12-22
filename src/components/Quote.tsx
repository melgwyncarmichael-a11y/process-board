import type { QuotePart } from '@/lib/privacy';
import styles from './Quote.module.css';

/** Words from a source, with a label in place of anything hidden. */
export const Quote = ({ parts }: { parts: QuotePart[] }) =>
  parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <span key={i} className={part.visible ? styles.shown : styles.hidden}>
        {part.label}
        {part.visible ? ', visible to the AI' : <span className="visually-hidden">, hidden</span>}
      </span>
    ),
  );
