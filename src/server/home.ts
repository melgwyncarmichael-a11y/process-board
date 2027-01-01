import 'server-only';
import type { HomeData, ProcessItem, Task } from '@/lib/home';
import type { GrantedProcess } from '@/lib/types';
import { type Due, agoLabel, dueLabel } from '@/lib/when';
import { summaryFor } from './access';
import { openQuestions } from './question-status';
import { canAnswer } from './questions';
import { ACTIVITY, PEOPLE, PROCESSES, type Person, type ProcessRecord, SAMPLE_NOW } from './sample-data';
import { answerNow } from './source-status';

type Visible = { record: ProcessRecord; process: GrantedProcess };
type DatedTask = Omit<Task, 'due'> & { due: Due };

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function statusLine({ draft, version }: GrantedProcess): string {
  if (version?.status === 'approved') return `Approved v${version.number}`;
  if (version) return `Verified ${version.verified} of ${version.verifiers}`;
  return draft ? `Draft ${draft.number}, ${count(draft.openQuestions, 'question')} open` : 'Adding sources';
}

/** Everything waiting for this person on one process they can see. */
export function tasksOn({ record, process: p }: Visible, person: Person, now: Date): DatedTask[] {
  const { id, name, draft, version } = record;
  const base = `/p/${id}`;
  const mine = <T extends { personId: string }>(items: T[] = []) => items.filter((i) => i.personId === person.id);
  const tasks: DatedTask[] = [];

  if (version?.status === 'in_review') {
    for (const w of mine(version.waitingOn)) {
      tasks.push({
        id: `${id}-verify`,
        kind: 'verify',
        title: `${w.steps} of your team's steps`,
        detail: `${name}, version ${version.number}`,
        due: w.due,
        blocking: true,
        href: base,
        action: 'Verify',
      });
    }
    if (p.can.canApprove && version.waitingOn.length === 0) {
      tasks.push({
        id: `${id}-approve`,
        kind: 'approve',
        title: `Version ${version.number} is ready to approve`,
        detail: name,
        due: { date: now.toISOString().slice(0, 10) },
        blocking: true,
        href: base,
        action: 'Review',
      });
    }
  }

  const asked = openQuestions(record).filter((q) => q.forId === person.id && canAnswer(record, q, person));
  if (asked.length > 0) {
    const n = asked.filter((q) => q.kind === 'pushback').length;
    const pushBacks = n > 0 ? `, ${count(n, 'push-back')}` : '';
    tasks.push({
      id: `${id}-answer`,
      kind: 'answer',
      title: `${count(asked.length, 'question')} from the AI${pushBacks}`,
      detail: `${name}, draft ${draft?.number}`,
      due: asked.map((q) => q.due).sort((a, b) => a.date.localeCompare(b.date))[0],
      blocking: false,
      href: `${base}/draft#q-${asked[0].id}`,
      action: 'Answer',
    });
  }

  if (p.can.canManageAccess) {
    for (const r of record.accessRequests ?? []) {
      const who = PEOPLE.find((x) => x.id === r.personId)!;
      tasks.push({
        id: `${id}-access-${r.personId}`,
        kind: 'access_request',
        title: `${who.name} (${who.job}) asks to ${r.role === 'viewer' ? 'view' : `be ${r.role}`}`,
        detail: name,
        due: r.due,
        blocking: true,
        href: `${base}/access`,
        action: 'Review',
      });
    }
  }

  for (const source of record.sources) {
    if (source.consent.type !== 'people') continue;
    for (const request of mine(source.consent.people)) {
      const { due } = request;
      if (answerNow(request, source.visible) !== 'waiting' || !due) continue;
      tasks.push({
        id: `${id}-consent-${source.id}`,
        kind: 'consent',
        title: `Allow ${source.inTasks ?? source.name} to be used`,
        detail: name,
        due,
        blocking: false,
        href: `${base}/sources`,
        action: 'Give consent',
      });
    }
  }
  return tasks;
}

function summarise(total: number, blocking: number): string {
  if (total === 0) return 'Nothing needs you.';
  const needs = total === 1 ? '1 thing needs you.' : `${total} things need you.`;
  if (blocking === 0) return needs;
  if (total === 1) return `${needs} It is blocking someone else.`;
  return `${needs} ${blocking} ${blocking === 1 ? 'is' : 'are'} blocking someone else.`;
}

/** Home for one person. Everything starts from `visible`, so nothing else can slip in. */
export function homeFor(person: Person, records = PROCESSES, now = SAMPLE_NOW, activity = ACTIVITY): HomeData {
  const visible: Visible[] = records.flatMap((record) => {
    const process = summaryFor(record, person);
    return process.access === 'granted' ? [{ record, process }] : [];
  });

  const tasks = visible
    .flatMap((v) => tasksOn(v, person, now))
    .sort((a, b) => Number(b.blocking) - Number(a.blocking) || a.due.date.localeCompare(b.due.date))
    .map((t): Task => ({ ...t, due: dueLabel(t.due, now) }));

  const items = visible.map(
    ({ process: p }): ProcessItem => ({ id: p.id, name: p.name, status: statusLine(p), role: p.role }),
  );
  const yours = items.filter((p) => p.role !== 'viewer');
  const blocking = tasks.filter((t) => t.blocking).length;
  const month = now.toISOString().slice(0, 7);

  return {
    summary: summarise(tasks.length, blocking),
    tiles: {
      blocking,
      yours: yours.length,
      verifiedThisMonth: visible
        .flatMap(({ record }) => record.version?.verifications ?? [])
        .filter((v) => v.personId === person.id && v.at.startsWith(month))
        .reduce((sum, v) => sum + v.steps, 0),
      approved: visible.filter(({ process: p }) => p.version?.status === 'approved').length,
    },
    tasks,
    yours,
    canView: items.filter((p) => p.role === 'viewer'),
    activity: activity.flatMap((a) => {
      const process = visible.find((v) => v.process.id === a.processId)?.process;
      if (!process || (a.evidenceOnly && !process.can.canViewEvidence)) return [];
      const full = process.can.canComment;
      if (a.workersOnly && !full) return [];
      return [
        {
          id: a.id,
          actor: a.actor,
          text: (!full && a.viewerText) || a.text,
          comment: full ? a.comment : undefined,
          when: agoLabel(a.at, now),
        },
      ];
    }),
  };
}
