import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import form from '@/components/form/Form.module.css';
import areas from '@/components/areas/Areas.module.css';
import type { SourcesView as View } from '@/lib/sources';
import { AddSources } from './AddSources';
import { ConsentRequest } from './ConsentRequest';
import { OutsideCompanies } from './OutsideCompanies';
import { RecordPermission } from './RecordPermission';
import { SourceTable } from './SourceTable';
import styles from './Sources.module.css';

type Props = {
  processId: string;
  name: string;
  view: View;
  /** From the address: the source this person wants to answer again about, or write down permission for. */
  answering?: string;
  permitting?: string;
};

export function SourcesView({ processId, name, view, answering, permitting }: Props) {
  const { total, rows, companies, asked, canAdd, colleagues } = view;
  const permission = rows?.find((r) => r.id === permitting && r.canRecordPermission);
  const answered = asked.filter((a) => a.answer !== 'waiting');
  return (
    <>
      <PageHeading title="What happens today?">
        <p>
          {canAdd
            ? `Add anything that shows how ${name} really runs: chats, emails, documents, voice notes, ticket exports. The messier the better.`
            : `What shows how ${name} really runs.`}
        </p>
      </PageHeading>
      {asked
        .filter((a) => a.answer === 'waiting' || a.id === answering)
        .map((a) => (
          <ConsentRequest key={a.id} processId={processId} processName={name} source={a} />
        ))}
      {permission && <RecordPermission key={permission.id} processId={processId} source={permission} />}
      <div className={areas.columns}>
        <div className={areas.main}>
          {canAdd && (
            <>
              <noscript>
                <style>{'.needs-js { display: none !important; }'}</style>
                <p>Adding files needs JavaScript. Everything else here works without it.</p>
              </noscript>
              <AddSources processId={processId} taken={rows?.map((r) => r.name) ?? []} colleagues={colleagues} />
            </>
          )}
          <section className={styles.section}>
            <h2>Sources</h2>
            {rows === null ? (
              <p>
                This process has {total} {total === 1 ? 'source' : 'sources'}. Only people working on it can see what
                they are.
              </p>
            ) : rows.length === 0 ? (
              <p>No sources yet.</p>
            ) : (
              <SourceTable processId={processId} rows={rows} />
            )}
          </section>
          {rows === null && answered.length > 0 && (
            <section className={styles.section}>
              <h2 id="yours-heading">Sources with your words in them</h2>
              <ul className={styles.yours} aria-labelledby="yours-heading">
                {answered.map((a) => (
                  <li key={a.id}>
                    <b>{a.name}</b> {a.answer === 'given' ? 'You agreed' : 'You said no'}
                    <Link href={`/p/${processId}/sources?answer=${a.id}`} className={styles.link}>
                      Change my answer <span className="visually-hidden">about {a.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {canAdd && (
            <div className={styles.section}>
              <div>
                <button type="button" className="btn btn-primary" disabled>
                  Read sources and draft the workflow
                </button>
              </div>
              <p className={form.hint}>
                Drafting is coming soon. Sources on hold are left out until everyone has agreed.
              </p>
            </div>
          )}
        </div>
        {companies && <OutsideCompanies processId={processId} companies={companies} canAdd={canAdd} />}
      </div>
    </>
  );
}
