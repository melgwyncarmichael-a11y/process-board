import { PageHeading } from '@/components/PageHeading';
import form from '@/components/form/Form.module.css';
import areas from '@/components/areas/Areas.module.css';
import type { SourcesView as View } from '@/lib/sources';
import { AddSources } from './AddSources';
import { SourceTable } from './SourceTable';
import styles from './Sources.module.css';

type Props = { processId: string; name: string; view: View };

export function SourcesView({ processId, name, view: { total, rows, canAdd, colleagues } }: Props) {
  return (
    <>
      <PageHeading title="What happens today?">
        <p>
          {canAdd
            ? `Add anything that shows how ${name} really runs: chats, emails, documents, voice notes, ticket exports. The messier the better.`
            : `What shows how ${name} really runs.`}
        </p>
      </PageHeading>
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
      </div>
    </>
  );
}
