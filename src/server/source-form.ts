import 'server-only';
import { roleFor } from './access';
import type { ProcessRecord } from './sample-data';
import { getData } from './store';
import { getViewer } from './viewer';

export const text = (form: FormData, field: string) => {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
};

/** The source a form is about, if this person can open its process. */
export async function sourceIn(form: FormData) {
  const viewer = await getViewer();
  const processId = text(form, 'processId');
  const sourceId = text(form, 'sourceId');
  const find = (records: ProcessRecord[]) => {
    const record = records.find((r) => r.id === processId && roleFor(r, viewer));
    const source = record?.sources.find((s) => s.id === sourceId);
    return record && source && { record, source };
  };
  return { viewer, find, found: find((await getData()).records), back: `/p/${encodeURIComponent(processId)}/sources` };
}
