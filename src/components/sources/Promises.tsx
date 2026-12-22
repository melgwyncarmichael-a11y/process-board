import { PROMISES } from '@/lib/privacy';
import styles from './Sources.module.css';

export function Promises() {
  return (
    <section className={styles.promises} aria-labelledby="promises-heading">
      <h2 id="promises-heading">Promises shown to everyone whose words are used</h2>
      <PromiseList />
    </section>
  );
}

export const PromiseList = () => (
  <ul>
    {PROMISES.map((promise) => (
      <li key={promise}>{promise}</li>
    ))}
  </ul>
);
