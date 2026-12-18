import { STEP_NAMES, type StepId } from '@/components/process/progress';
import styles from './Areas.module.css';

const STEPS: [StepId, string][] = [
  ['sources', 'Add what shows how the work gets done today, such as chats, emails and documents.'],
  ['draft', 'The AI draws a map and asks about anything unclear.'],
  ['verify', 'Each team checks its own steps.'],
  ['approve', 'One named person approves the map.'],
  ['automate', 'See where automation could help.'],
];

export function NoProcesses() {
  return (
    <section className={styles.none}>
      <h2>There are no processes you can open yet.</h2>
      <p>Every process is mapped in five steps:</p>
      <ol aria-label="How a process is mapped" className={styles.steps}>
        {STEPS.map(([id, text], i) => (
          <li key={id}>
            <b>
              {i + 1} {STEP_NAMES[id]}
            </b>{' '}
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
