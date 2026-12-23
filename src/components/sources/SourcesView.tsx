import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { MakeDraft } from '@/components/drafting/MakeDraft';
import areas from '@/components/areas/Areas.module.css';
import { PRIVATE, PRIVATE_KINDS, type Private, stillHidden } from '@/lib/privacy';
import type { SourcesView as View } from '@/lib/sources';
import { AddSources } from './AddSources';
import { ConsentRequest } from './ConsentRequest';
import { OutsideCompanies } from './OutsideCompanies';
import { Preview } from './Preview';
import { Promises } from './Promises';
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
  previewing?: string;
  /** Their yes didn't count, because more was shown to the AI while their page was open. */
  changed?: boolean;
};

/** What someone outside the company should know before they agree. */
function tellThem(visible: Private[]): string {
  const hidden = stillHidden(visible);
  const shown = visible.map((k) => PRIVATE[k]).join('; ');
  return [shown && `Tell them the AI will see: ${shown}.`, hidden && `Hidden from the AI: ${hidden}.`]
    .filter(Boolean)
    .join(' ');
}

export function SourcesView({ processId, name, view, answering, permitting, previewing, changed }: Props) {
  const { total, rows, companies, asked, canAdd, colleagues, hasDraft, drafting } = view;
  const permission = rows?.find((r) => r.id === permitting && r.canRecordPermission);
  const preview = rows?.find((r) => r.id === previewing) ?? rows?.find((r) => r.preview) ?? rows?.[0];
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
      {changed && (
        <p role="status" className={styles.message}>
          What the AI can see changed while your page was open. Please check it, then answer again.
        </p>
      )}
      {asked
        .filter((a) => a.answer === 'waiting' || a.id === answering)
        .map((a) => (
          <ConsentRequest key={a.id} processId={processId} processName={name} source={a} />
        ))}
      {permission && (
        <RecordPermission
          key={permission.id}
          processId={processId}
          source={{
            id: permission.id,
            name: permission.name,
            visibleKey: permission.visibleKey,
            sees: tellThem(PRIVATE_KINDS.filter((k) => permission.visible[k])),
          }}
        />
      )}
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
          {!hasDraft && drafting && drafting.state !== 'working' && drafting.state !== 'failed' && (
            <MakeDraft processId={processId} view={drafting} />
          )}
          {(drafting?.state === 'working' || drafting?.state === 'failed') && (
            <p>
              {drafting.state === 'working'
                ? `The AI is making draft ${drafting.makes}.`
                : `Draft ${drafting.makes} didn't finish.`}{' '}
              <Link href={`/p/${processId}/draft`}>Go to the draft</Link>
            </p>
          )}
          {canAdd && !hasDraft && !drafting && <p>Only the owner can have the AI make the first draft.</p>}
        </div>
        <div className={styles.side}>
          {rows && <Preview processId={processId} source={preview} />}
          <Promises />
          {companies && <OutsideCompanies processId={processId} companies={companies} canAdd={canAdd} />}
        </div>
      </div>
    </>
  );
}
