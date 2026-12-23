'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { roleFor } from './access';
import { demoRolesEnabled } from './demo-roles';
import { startFor } from './drafting';
import { stageOf } from './make-draft';
import type { Person, ProcessRecord } from './sample-data';
import { text } from './source-form';
import { type Data, changeData, getData } from './store';
import { getViewer } from './viewer';

// These can be called directly, so each one checks who is asking and trusts nothing in the form.

const owned = ({ records }: Data, id: string, viewer: Person) =>
  records.find((r) => r.id === id && roleFor(r, viewer) === 'owner');

function start(record: ProcessRecord, willFail: boolean) {
  const plan = startFor(record);
  if (plan?.state !== 'can_start') return;
  record.drafting = {
    id: crypto.randomUUID(),
    makes: plan.makes,
    startedAt: Date.now(),
    reads: plan.reads.map((s) => s.id),
    answers: plan.answers.map((q) => q.id),
    willFail,
  };
}

/** Changes a process of theirs, then shows its draft page. Does nothing for anyone else. */
async function change(form: FormData, how: (record: ProcessRecord) => void): Promise<never> {
  const viewer = await getViewer();
  const id = text(form, 'processId');
  if (owned(await getData(), id, viewer)) {
    await changeData((data) => {
      const record = owned(data, id, viewer);
      if (record) how(record);
    });
    revalidatePath('/', 'layout');
  }
  redirect(`/p/${encodeURIComponent(id)}/draft${text(form, 'list') === '1' ? '?view=list' : ''}#making`);
}

export async function startDraft(form: FormData): Promise<void> {
  // The draft on their page. A second press finds a job, or a newer draft, and does nothing.
  const from = text(form, 'from');
  await change(form, (record) => {
    if (record.drafting || from !== `${record.draft?.number ?? 0}`) return;
    start(record, demoRolesEnabled() && text(form, 'fail') === '1');
  });
}

const failed = ({ drafting: job }: ProcessRecord, form: FormData) =>
  job?.id === text(form, 'job') && stageOf(job, Date.now()).state === 'failed';

/** Starts afresh, so it uses what people have answered since. */
export async function retryDraft(form: FormData): Promise<void> {
  await change(form, (record) => {
    if (!failed(record, form)) return;
    delete record.drafting;
    start(record, false);
  });
}

export async function keepDraft(form: FormData): Promise<void> {
  await change(form, (record) => {
    if (failed(record, form)) delete record.drafting;
  });
}
