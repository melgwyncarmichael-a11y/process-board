import 'server-only';
import type { Answer, SourceRow, SourcesView } from '@/lib/sources';
import { capabilitiesFor, roleFor } from './access';
import { PEOPLE, type Person, type ProcessRecord, type SourceRecord } from './sample-data';
import { statusOf } from './source-status';

const nameOf = (id: string) => PEOPLE.find((p) => p.id === id)!.name;
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });

function consentText({ consent }: SourceRecord, viewer: Person): string {
  if (consent.type === 'not_needed') return 'Not needed: official document';
  if (consent.type === 'outside') {
    return consent.note ? `Agreed, recorded by ${nameOf(consent.recordedBy!)}` : 'Waiting: say how they agreed';
  }
  const who = (answer: Answer) =>
    consent.people.filter((p) => p.answer === answer).map((p) => (p.personId === viewer.id ? 'you' : nameOf(p.personId)));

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

/** null without access to the process. */
export function sourcesFor(record: ProcessRecord, person: Person): SourcesView | null {
  if (!roleFor(record, person)) return null;
  const can = capabilitiesFor(record, person);

  const row = (source: SourceRecord): SourceRow => {
    const { id, name, kind, size, consent, progress, used } = source;
    const mine = answerOf(source, person);
    return {
      id,
      name,
      kind,
      size,
      consent: consentText(source, person),
      note: consent.type === 'outside' ? consent.note : undefined,
      status: statusOf(source),
      progress,
      canChangeAnswer: Boolean(mine && mine.answer !== 'waiting'),
      canRecordPermission: can.canAddSources && consent.type === 'outside' && !consent.note,
      canRemove: canRemoveSource(record, source, person),
      usedBy: used ? record.draft?.number : undefined,
    };
  };

  return {
    total: record.sources.length,
    rows: can.canViewEvidence ? record.sources.map(row) : null,
    companies: can.canViewEvidence ? (record.companies ?? []) : null,
    asked: record.sources.flatMap((source) => {
      const mine = answerOf(source, person);
      return mine ? [{ id: source.id, name: source.name, addedBy: nameOf(source.addedBy), answer: mine.answer }] : [];
    }),
    canAdd: can.canAddSources,
    colleagues: can.canAddSources
      ? colleaguesOn(record, person).map((p) => ({ id: p.id, label: `${p.name}, ${p.job}` }))
      : [],
  };
}
