import Link from 'next/link';
import { roleName } from '@/lib/role-name';
import { MIN_QUERY, type SearchResults as Results } from '@/lib/search';
import styles from './Home.module.css';

export function SearchResults({ results: { query, processes, steps, people } }: { results: Results }) {
  if (query.length < MIN_QUERY) return <p>Type at least 2 letters.</p>;
  if (processes.length + steps.length + people.length === 0) {
    return <p className={styles.wrap}>Nothing matches “{query}”. Search covers only processes you can see.</p>;
  }
  return (
    <>
      {processes.length > 0 && (
        <section className={styles.section}>
          <h2>Processes ({processes.length})</h2>
          <ul className={styles.list}>
            {processes.map((p) => (
              <li key={p.id}>
                <Link href={`/p/${p.id}`} className={styles.process}>
                  <span className={styles.processText}>
                    <b>{p.name}</b> <span className={styles.detail}>{p.area}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {steps.length > 0 && (
        <section className={styles.section}>
          <h2>Steps ({steps.length})</h2>
          <ul className={styles.list}>
            {steps.map((s) => (
              <li key={`${s.processId}-${s.id}`}>
                <Link href={`/p/${s.processId}`} className={styles.process}>
                  <span className={styles.processText}>
                    <b>{s.name}</b>{' '}
                    <span className={styles.detail}>
                      {s.team} · {s.processName}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {people.length > 0 && (
        <section className={styles.section}>
          <h2>People ({people.length})</h2>
          <ul className={styles.list}>
            {people.map((p) => (
              <li key={p.id} className={styles.activity}>
                <b>{p.name}</b> <span className={styles.detail}>{p.job}</span>
                <ul className={styles.roles}>
                  {p.on.map((r) => (
                    <li key={r.processId}>
                      <Link href={`/p/${r.processId}`} className={styles.more}>
                        {roleName(r.role)}, {r.processName}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
