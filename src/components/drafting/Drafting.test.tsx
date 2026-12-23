import { act, render, screen, within } from '@testing-library/react';
import { DraftPageView } from '@/components/map/DraftPageView';
import { SourcesView } from '@/components/sources/SourcesView';
import { draftFor } from '@/server/draft';
import { type DraftingRecord, PEOPLE, PROCESSES, type ProcessRecord } from '@/server/sample-data';
import { sourcesFor } from '@/server/sources';
import { KeepChecking } from './KeepChecking';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/server/question-actions', () => ({
  answerCompany: vi.fn(),
  changeAnswer: vi.fn(),
  passOn: vi.fn(),
  saveUnsent: vi.fn(),
  sendAnswer: vi.fn(),
}));
vi.mock('@/server/draft-actions', () => ({ startDraft: vi.fn(), retryDraft: vi.fn(), keepDraft: vi.fn() }));
vi.mock('@/server/source-actions', () => ({
  addSources: vi.fn(),
  answerConsent: vi.fn(),
  recordPermission: vi.fn(),
  removeSource: vi.fn(),
}));
vi.mock('@/server/privacy-actions', () => ({ hideFromAi: vi.fn(), showToAi: vi.fn() }));
vi.mock('@/server/company-actions', () => ({ addCompany: vi.fn(), removeCompany: vi.fn() }));

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const record = (id: string) => PROCESSES.find((p) => p.id === id)!;
const show = (r: ProcessRecord, who: string, step?: string) =>
  render(<DraftPageView processId={r.id} name={r.name} view={draftFor(r, person(who))!} step={step} />);
const sources = (r: ProcessRecord, who: string) =>
  render(<SourcesView processId={r.id} name={r.name} view={sourcesFor(r, person(who))!} />);

const recruitment = record('recruitment');
const answer = { by: 'arjun-rao', at: '2026-12-18T09:30:00+08:00', text: 'Talent searches further.' };
const answered: ProcessRecord = {
  ...recruitment,
  questions: recruitment.questions!.map((q) => (q.id === 'q3' ? { ...q, answer } : q)),
};
const payroll = record('payroll-changes');
const started = (r: ProcessRecord, ago: number, rest: Partial<DraftingRecord> = {}): ProcessRecord => ({
  ...r,
  drafting: {
    id: 'j', makes: (r.draft?.number ?? 0) + 1, startedAt: Date.now() - ago,
    reads: r.sources.filter((s) => s.excerpt).map((s) => s.id), answers: ['q3'], willFail: false, ...rest,
  },
});
const box = (name: string) => within(screen.getByRole('region', { name }));
const texts = (scope: { getAllByRole: (role: 'listitem') => HTMLElement[] }) => scope.getAllByRole('listitem').map((li) => li.textContent);

test('what the AI can and can\'t see', () => {
  show(recruitment, 'farah-aziz');
  const limits = box("What the AI can and can't see");
  expect(limits.getByText(/^9 sources: 1 chat, 2 emails, 4 documents, 1 screenshot and 1 voice note\./)).toBeInTheDocument();
  expect(texts(limits)).toEqual([
    'HR–IT chat, on hold',
    'Make the offer: It rests on one line in a guide. Ask HR operations to check it.',
  ]);
  expect(limits.getByRole('link', { name: 'Make the offer' })).toHaveAttribute('href', '/p/recruitment/draft?step=make-offer#step');
});

test('the owner can make the next draft once there is a new answer', () => {
  const { unmount } = show(recruitment, 'arjun-rao');
  expect(screen.queryByRole('region', { name: 'Make draft 3' })).not.toBeInTheDocument();
  unmount();
  show(answered, 'arjun-rao');
  const make = box('Make draft 3');
  expect(texts(make)).toEqual([
    '1 new answer goes into it.',
    '3 questions are still open. They come along, with anything people have typed.',
    'Left out: HR–IT chat (on hold).',
  ]);
  expect(make.getByRole('button', { name: 'Make draft 3' })).toBeEnabled();
  expect(make.getByRole('checkbox', { name: 'Make the AI stop partway (development only)' })).not.toBeChecked();
});

test('nobody else is offered it', () => {
  show(answered, 'mei-lin');
  expect(screen.queryByText(/Make draft 3/)).not.toBeInTheDocument();
});

test('while it works, everyone who sees the draft sees how far it is, and the map stays', () => {
  show(started(answered, 4000), 'mei-lin');
  const making = box('The AI is making draft 3');
  expect(making.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '29');
  expect(making.getByText('Reading Shortlisting chat, 4 of 9 sources.')).toBeInTheDocument();
  expect(making.getByText('You can leave this page, or keep answering. New answers wait for draft 4.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^Post the advert, Talent/ })).toBeInTheDocument();
});

test('a viewer sees nothing of it', () => {
  const { container } = show(started(answered, 4000), 'ben-carter');
  expect(container).not.toHaveTextContent(/draft 3|Reading/);
});

test('when it fails: words for everyone, buttons for the owner', () => {
  const broken = started(answered, 60_000, { willFail: true });
  const { unmount } = show(broken, 'arjun-rao');
  const failed = box("Draft 3 didn't finish");
  expect(failed.getByText("The AI stopped partway. Every answer is saved, and draft 2 hasn't changed.")).toBeInTheDocument();
  expect(failed.getAllByRole('button').map((b) => b.textContent)).toEqual(['Try again', 'Keep draft 2']);
  unmount();
  show(broken, 'mei-lin');
  expect(box("Draft 3 didn't finish").queryByRole('button')).not.toBeInTheDocument();
});

test('Sources starts the first draft, and says what is left out', () => {
  sources(payroll, 'mei-lin');
  const make = box('Make the first draft');
  expect(texts(make)).toEqual([
    'The AI reads 1 source: Payroll calendar.',
    'Left out: Month-end voice note (still being turned into text).',
    'Left out: Emails from the payroll provider (on hold).',
  ]);
  expect(make.getByRole('button', { name: 'Read sources and draft the workflow' })).toBeEnabled();
});

test('the first draft in the making, on both pages', () => {
  const { unmount } = show(started(payroll, 2000, { reads: ['s1'] }), 'mei-lin');
  expect(box('The AI is making draft 1').getByText('Drawing the map.')).toBeInTheDocument();
  expect(box('The AI is making draft 1').getByText('You can leave this page.')).toBeInTheDocument();
  unmount();
  sources(started(payroll, 2000), 'mei-lin');
  expect(screen.getByText(/The AI is making draft 1\./)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Read sources/ })).not.toBeInTheDocument();
});

test('a process the demo has no draft for, for its owner and for a contributor', () => {
  const { firstDraft: _, ...own } = payroll;
  const { unmount } = sources(own, 'mei-lin');
  expect(screen.getByText(/can't draft this process/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Read sources and draft the workflow' })).toBeDisabled();
  unmount();
  sources({ ...own, members: [...own.members, { personId: 'farah-aziz', role: 'contributor' }] }, 'farah-aziz');
  expect(screen.getByText('Only the owner can have the AI make the first draft.')).toBeInTheDocument();
});

test('an answer a draft used says so on its step', () => {
  show(record('onboarding'), 'mei-lin', 'email-salary');
  expect(screen.getByRole('list', { name: 'Answers this draft used' })).toHaveTextContent('Siti Rahman, 16 Dec');
  expect(screen.queryByText('Answers for the next draft')).not.toBeInTheDocument();
  expect(screen.getByText("2 answers went into it. They're on their steps.")).toBeInTheDocument();
});

test('the page asks again while the AI works, then says the draft is ready', () => {
  vi.useFakeTimers();
  const { rerender } = render(<KeepChecking current={2} making={3} />);
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('The AI is making draft 3.');
  act(() => vi.advanceTimersByTime(4000));
  expect(refresh).toHaveBeenCalledTimes(2);
  rerender(<KeepChecking current={3} />);
  act(() => vi.advanceTimersByTime(10_000));
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(status).toHaveTextContent('Draft 3 is ready.');
  expect(screen.getByRole('status')).toBe(status);
  vi.useRealTimers();
});

test('a page that never waited says nothing', () => {
  render(<KeepChecking current={3} />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
