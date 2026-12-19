import { NewProcessLink } from '@/components/new-process/NewProcessLink';
import { FiveSteps } from '@/components/process/FiveSteps';
import styles from './Areas.module.css';

export function NoProcesses() {
  return (
    <section className={styles.none}>
      <h2>There are no processes you can open yet.</h2>
      <p>Every process is mapped in five steps:</p>
      <FiveSteps />
      <div>
        <NewProcessLink first />
      </div>
    </section>
  );
}
