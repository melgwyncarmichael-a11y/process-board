import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';
import type { ChangeTags } from '@/lib/changes';
import { type DraftMap, around, isSlow } from '@/lib/map';
import { CARD, NAMES_WIDTH, layoutMap } from '@/lib/map-layout';
import { ChangeMark, CONFIDENCE, ConfidenceTag } from './ConfidenceTag';
import { type DraftLinks, placeId } from '@/lib/draft-links';
import styles from './Map.module.css';
import { ScrollBox } from './ScrollBox';

export type StepsProps = {
  draft: DraftMap;
  chosen?: string;
  /** Without links the steps can't be opened. */
  links?: DraftLinks;
  /** When two drafts share the page: what changed, by step. */
  compared?: { tags: ChangeTags };
};

/** What the picture shows about a step, for people who can't see it. */
function inWords(draft: DraftMap, id: string): string {
  const step = draft.steps.find((s) => s.id === id)!;
  const row = draft.rows.find((r) => r.id === step.rowId)!;
  const waits = around(draft, id).after.filter((n) => isSlow(n.arrow) && n.arrow.wait);
  return [
    row.name,
    row.outside && 'outside company',
    ...waits.map((n) => `waits ${n.arrow.wait} first`),
    step.hasQuestion && 'the AI has a question',
    step.confidence.level !== 'normal' && CONFIDENCE[step.confidence.level].toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ');
}

export function ProcessMap({ draft, chosen, links, compared }: StepsProps) {
  const { rows, steps, arrows } = draft;
  const layout = layoutMap(rows, steps, arrows);
  const shade = (i: number) => (i % 2 ? styles.white : styles.grey);
  const marker = (kind: string) => `${kind}-${draft.number}`;
  return (
    <ScrollBox label={compared ? `Map of draft ${draft.number}` : 'Map'} still={!links}>
      <div className={styles.canvas} style={{ width: layout.width, height: layout.height }}>
        {layout.rows.map((row, i) => (
          <div
            key={row.id}
            className={`${styles.row} ${shade(i)} ${rows[i].outside ? styles.outside : ''}`}
            style={{ top: row.y, height: row.height }}
          />
        ))}
        {/* The cards and the steps list say all of this in words. */}
        <svg className={styles.lines} width={layout.width} height={layout.height} aria-hidden="true">
          <defs>
            {['line', 'slowLine'].map((kind) => (
              <marker
                key={kind}
                id={marker(kind)}
                className={styles[kind]}
                orient="auto"
                markerWidth="10"
                markerHeight="10"
                refX="8"
                refY="5"
                markerUnits="userSpaceOnUse"
              >
                <path d="M0 0L9 5L0 10Z" />
              </marker>
            ))}
          </defs>
          {layout.lines.map(({ arrow, points }) => {
            const kind = isSlow(arrow) ? 'slowLine' : 'line';
            return (
              <path
                key={`${arrow.from} ${arrow.to}`}
                className={styles[kind]}
                data-slow={isSlow(arrow)}
                d={`M${points.map((p) => p.join(' ')).join('L')}`}
                markerEnd={`url(#${marker(kind)})`}
              />
            );
          })}
        </svg>
        {layout.lines.map(
          ({ arrow, label }) =>
            label && (
              <span
                key={`${arrow.from} ${arrow.to}`}
                aria-hidden="true"
                className={`${styles.wait} ${isSlow(arrow) ? styles.slow : ''}`}
                style={{ left: label.x, top: label.y }}
              >
                {arrow.wait}
              </span>
            ),
        )}
        {/* Stays in view when the map scrolls sideways. */}
        <div className={styles.names} style={{ width: NAMES_WIDTH }} aria-hidden="true">
          {layout.rows.map((row, i) => (
            <div key={row.id} className={`${styles.team} ${shade(i)} ${rows[i].outside ? styles.outside : ''}`} style={{ top: row.y, height: row.height }}>
              <b className={styles.teamName}>{rows[i].name}</b>
              {rows[i].outside && (
                <span className={styles.outsideName}>
                  <ICONS.outside size={ICON_SIZE.chip} />
                  <span>Outside company</span>
                </span>
              )}
            </div>
          ))}
        </div>
        <ol className={styles.cards}>
          {layout.cards.map(({ id, x, y }, i) => {
            const { name, hasQuestion, confidence } = steps[i];
            const tag = compared?.tags[id];
            const words = (
              <>
                <span className={styles.cardName}>{name}</span>
                <span className="visually-hidden">
                  , {inWords(draft, id)}
                  {tag && `, ${tag.toLowerCase()}`}
                </span>
              </>
            );
            return (
              <li key={id} style={{ left: x, top: y, width: CARD.width, height: CARD.height }}>
                {links ? (
                  <Link
                    id={placeId(id)}
                    href={links.step(id)}
                    className={`${styles.card} ${hasQuestion ? styles.asks : ''}`}
                    aria-current={id === chosen ? 'true' : undefined}
                    title={name}
                  >
                    {words}
                  </Link>
                ) : (
                  <div className={`${styles.card} ${styles.still}`} title={name}>
                    {words}
                  </div>
                )}
                <span className={styles.onCard} aria-hidden="true">
                  {tag ? <ChangeMark tag={tag} /> : <ConfidenceTag level={confidence.level} />}
                </span>
                {hasQuestion && (
                  <span className={styles.mark} aria-hidden="true">
                    ?
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </ScrollBox>
  );
}
