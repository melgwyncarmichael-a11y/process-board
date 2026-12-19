import { FiveSteps } from '@/components/process/FiveSteps';
import styles from './NewProcess.module.css';

export function WhatHappensNext() {
  return (
    <section className={styles.next}>
      <h2>What happens next</h2>
      <p>
        You&apos;ll be the <b>owner</b>. You add sources, answer the AI&apos;s questions and decide who can see the map.
      </p>
      <FiveSteps />
    </section>
  );
}
