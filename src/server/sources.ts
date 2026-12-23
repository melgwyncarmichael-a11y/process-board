import 'server-only';
import { LABELS, PRIVATE, type QuotePart, sentenceCase, stillHidden } from '@/lib/privacy';
import type { Answer, Asked, SourceRow, SourcesView } from '@/lib/sources';
import { capabilitiesFor, roleFor } from './access';
import { draftingFor } from './drafting';
import { PEOPLE, type ExcerptPart, type Person, type ProcessRecord, type SourceRecord } from './sample-data';
import { isGone, isLatest } from './question-status';
import { answerNow, canQuote, isCovered, needsPermission, statusOf } from './source-status';

const nameOf = (id: string) => PEOPLE.find((p) => p.id === id)!.name;
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });

function consentText({ consent, visible }: SourceRecord, viewer: Person): string {
  if (consent.type === 'not_needed') return 'Not needed: official document';
  if (consent.type === 'outside') {
    if (!consent.note) return 'Waiting: say how they agreed';
    return needsPermission(consent, visible)
      ? 'Waiting: ask them again'
      : `Agreed, recorded by ${nameOf(consent.recordedBy!)}`;
  }
  const who = (answer: Answer) =>
    consent.people.filter((p) => answerNow(p, visible) === answer).map((p) => (p.personId === viewer.id ? 'you' : nameOf(p.personId)));

  const refused = who('refused');
  if (refused.length > 0) return `${list.format(refused).replace(/^you/, 'You')} said no`;
  const waiting = who('waiting');
  if (waiting.length > 0) return `Waiting for ${list.format(waiting)}`;
  const given = who('given');
  return given.length === 1 && given[0] === 'you' ? 'You agreed' : `Given by ${list.format(given)}`;
}

/** This person's own answer, if they were asked. */
export const answerOf = (source: SourceRecord, person: Person) =>
  source.consent.type === 'people' ? source.consent.people.find((p) => p.personId === person.id) : undefined;

/** People who can already open the process. Asking anyone else would tell them it exists. */
export const colleaguesOn = (record: ProcessRecord, person: Person) =>
  PEOPLE.filter((p) => p.id !== person.id && roleFor(record, p));

export function canRemoveSource(record: ProcessRecord, source: SourceRecord, person: Person): boolean {
  const role = roleFor(record, person);
  return role === 'owner' || (role === 'contributor' && source.addedBy === person.id);
}

/** Such as '1 name and 3 phone numbers hidden'. */
function personalIn(source: SourceRecord): SourceRow['personal'] {
  const { found, visible = [] } = source;
  const isVisible = (kind: string) => visible.some((v) => v.what === kind);
  if (!found) {
    const status = statusOf(source);
    const hidden =
      source.progress !== undefined
        ? 'Checked after transcript'
        : status === 'on_hold' || status === 'refused'
          ? 'Not read yet'
          : 'Not checked yet';
    return { hidden, ...shownAnyway(source) };
  }
  if (found.length === 0) return { hidden: 'None found', ...shownAnyway(source) };
  const words = (items: typeof found) => list.format(items.map((f) => f.text));
  const hidden = found.filter((f) => !isVisible(f.hides));
  const shown = found.filter((f) => isVisible(f.hides));
  return {
    hidden: hidden.length > 0 ? `${words(hidden)} hidden` : '',
    ...(shown.length > 0 ? { visible: `${words(shown)} visible to the AI` } : shownAnyway(source)),
  };
}

/** Visible to the AI if it turns up, though none was found. */
const shownAnyway = ({ visible = [] }: SourceRecord) =>
  visible.length > 0 ? { visible: `${sentenceCase(list.format(visible.map((v) => PRIVATE[v.what])))} visible to the AI` } : {};

/** Marks each label with whether the AI can see what is behind it. */
export const quoteFrom = ({ visible = [] }: SourceRecord, line: ExcerptPart[]): QuotePart[] =>
  line.map((part) =>
    typeof part === 'string'
      ? part
      : { label: part.label, visible: visible.some((v) => v.what === LABELS[part.label]) },
  );

export const visibleKey = ({ visible = [] }: SourceRecord) => visible.map((v) => v.id).join(' ');

function askedAbout(source: SourceRecord, person: Person): Asked[] {
  const mine = answerOf(source, person);
  if (!mine) return [];
  const { id, name, addedBy, visible = [] } = source;
  const answer = answerNow(mine, visible);
  return [
    {
      id,
      name,
      addedBy: nameOf(addedBy),
      answer,
      before: mine.answer === 'given' && answer === 'waiting',
      shows: visible.map((v) => ({
        label: PRIVATE[v.what],
        by: nameOf(v.by),
        reason: v.reason,
        isNew: !isCovered(mine.covers, [v]),
      })),
      hidden: stillHidden(visible.map((v) => v.what)),
      visible: visibleKey(source),
    },
  ];
}

/** null without access to the process. */
export function sourcesFor(record: ProcessRecord, person: Person): SourcesView | null {
  if (!roleFor(record, person)) return null;
  const can = capabilitiesFor(record, person);

  const row = (source: SourceRecord): SourceRow => {
    const { id, name, kind, size, consent, progress, used, excerpt, visible = [] } = source;
    const mine = answerOf(source, person);
    const permission = consent.type === 'outside' && needsPermission(consent, visible);
    return {
      id,
      name,
      kind,
      size,
      consent: consentText(source, person),
      note: consent.type === 'outside' && !permission ? consent.note : undefined,
      status: statusOf(source),
      progress,
      canChangeAnswer: Boolean(mine && answerNow(mine, visible) !== 'waiting'),
      canRecordPermission: can.canAddSources && permission,
      canManage: canRemoveSource(record, source, person),
      usedBy: used && record.draft?.readBy.includes(id) ? record.draft.number : undefined,
      usedInSteps: (record.draft?.steps ?? []).filter((s) => s.evidence.some((e) => e.sourceId === id)).length,
      openQuestions: (record.questions ?? []).filter(
        (q) => !q.answer && isLatest(record, q) && !isGone(record, q) && q.because.some((b) => b.sourceId === id),
      ).length,
      personal: personalIn(source),
      preview: canQuote(source) ? excerpt?.map((line) => quoteFrom(source, line)) : undefined,
      visible: Object.fromEntries(visible.map((v) => [v.what, { by: nameOf(v.by), reason: v.reason }])),
      visibleKey: visibleKey(source),
      asksAgain:
        consent.type === 'outside' ||
        (consent.type === 'people' && consent.people.some((p) => p.answer !== 'refused' && p.personId !== person.id)),
    };
  };

  return {
    total: record.sources.length,
    rows: can.canViewEvidence ? record.sources.map(row) : null,
    companies: can.canViewEvidence ? (record.companies ?? []) : null,
    asked: record.sources.flatMap((source) => askedAbout(source, person)),
    canAdd: can.canAddSources,
    colleagues: can.canAddSources
      ? colleaguesOn(record, person).map((p) => ({ id: p.id, label: `${p.name}, ${p.job}` }))
      : [],
    // A viewer isn't told about drafts.
    hasDraft: roleFor(record, person) !== 'viewer' && Boolean(record.draft),
    drafting: draftingFor(record, person),
  };
}
