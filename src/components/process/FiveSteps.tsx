import styles from './FiveSteps.module.css';
import { STEP_NAMES, type StepId } from './progress';

const STEPS: [StepId, string][] = [
  ['sources', 'Add what shows how the work gets done today, such as chats, emails and documents.'],
  ['draft', 'The AI draws a map and asks about anything unclear.'],
  ['verify', 'Each team checks its own steps.'],
  ['approve', 'One named person approves the map.'],
  ['automate', 'See where automation could help.'],
];

export function FiveSteps() {
  return (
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
  );
}
