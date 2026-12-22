import type { Answer } from '@/lib/sources';
import { PRIVATE_KINDS, type Private } from '@/lib/privacy';
import type { SourceRecord } from './sample-data';
import { answerNow, isCovered, statusOf } from './source-status';

const sets: Private[][] = [[], ['names'], ['pay'], ['contact'], ['names', 'pay'], ['names', 'contact'], ['pay', 'contact'], PRIVATE_KINDS];
const show = (...what: Private[]) => what.map((w) => ({ id: w, what: w, by: 'mei-lin', reason: 'x' }));
const source = (rest: Partial<SourceRecord>): SourceRecord => ({
  id: 's',
  name: 'Chat',
  kind: 'chat',
  size: '1 KB',
  addedBy: 'mei-lin',
  used: true,
  consent: { type: 'not_needed' },
  ...rest,
});

test('a yes covers only what was visible when it was given', () => {
  expect(isCovered(undefined, [])).toBe(true);
  expect(isCovered(undefined, show('pay'))).toBe(false);
  for (const covers of sets) {
    for (const visible of sets) {
      const expected = visible.every((v) => covers.includes(v));
      expect(isCovered(covers, show(...visible)), `${covers} / ${visible}`).toBe(expected);
      for (const answer of ['given', 'waiting', 'refused'] as Answer[]) {
        const now = answer === 'given' && !expected ? 'waiting' : answer;
        expect(answerNow({ answer, covers }, show(...visible))).toBe(now);
        const consent = { type: 'people' as const, people: [{ personId: 'raj-kumar', answer, covers }] };
        expect(statusOf(source({ consent, visible: show(...visible) }))).toBe(
          { given: 'read', waiting: 'on_hold', refused: 'refused' }[now],
        );
      }
    }
  }
});

test('permission from outside works the same way; official documents ask no one', () => {
  const outside = { type: 'outside' as const, note: 'By email', recordedBy: 'mei-lin' };
  expect(statusOf(source({ consent: outside }))).toBe('read');
  expect(statusOf(source({ consent: outside, visible: show('pay') }))).toBe('on_hold');
  expect(statusOf(source({ consent: { ...outside, covers: ['pay'] }, visible: show('pay') }))).toBe('read');
  expect(statusOf(source({ visible: show('pay', 'names') }))).toBe('read');
});
