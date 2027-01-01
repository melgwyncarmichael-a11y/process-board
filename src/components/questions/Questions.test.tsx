import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { DraftPageView } from '@/components/map/DraftPageView';
import { draftFor } from '@/server/draft';
import { passOn, saveUnsent, sendAnswer } from '@/server/question-actions';
import { PEOPLE, PROCESSES, type ProcessRecord, type QuestionRecord } from '@/server/sample-data';

vi.mock('@/server/question-actions', () => ({
  answerCompany: vi.fn(),
  changeAnswer: vi.fn(),
  passOn: vi.fn(),
  saveUnsent: vi.fn(),
  sendAnswer: vi.fn(),
}));
const save = vi.mocked(saveUnsent);
const send = vi.mocked(sendAnswer);

const recruitment = PROCESSES.find((p) => p.id === 'recruitment')!;
const having = (changes: Record<string, Partial<QuestionRecord>>): ProcessRecord => ({
  ...recruitment,
  questions: recruitment.questions!.map((q) => ({ ...q, ...changes[q.id] })),
});
const answer = (text: string) => ({ answer: { by: 'arjun-rao', at: '2026-12-18T09:30:00+08:00', text } });
const show = (who: string, record = recruitment, open: { ask?: string; answer?: string; step?: string; list?: boolean } = {}) =>
  render(
    <DraftPageView processId={record.id} name={record.name} view={draftFor(record, PEOPLE.find((p) => p.id === who)!)!} {...open} />,
  );
const card = (name: RegExp) => within(screen.getByRole('article', { name }));
const SHORTLIST = /turns down the whole shortlist/;

beforeEach(() => {
  save.mockReset().mockResolvedValue({ saved: 'at 09:42' });
  send.mockReset().mockResolvedValue({ values: { text: 'Kept' }, errors: { text: 'Mei Lin has already answered this.' } });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test('yours first, each with its type, step, reason and quotes', () => {
  show('arjun-rao');
  expect(screen.getByRole('heading', { level: 2, name: "The AI's questions (4 open)" })).toBeInTheDocument();
  expect(screen.getByText('2 are for you. People working on Recruitment see your answers and your name.')).toBeInTheDocument();
  const cards = within(screen.getByRole('region', { name: /^The AI's questions/ })).getAllByRole('article');
  expect(cards.map((c) => c.textContent!.match(/^(.*?)On: /)![1].trim())).toEqual(['Gap', 'Outside company?', 'Push back', 'Gap']);
  expect(cards[0]).toHaveTextContent('“Two of these are too junior. Can you send me three more?” Shortlisting chat, 13 Nov, 09:05');
  expect(cards[0]).not.toHaveTextContent('For Arjun');
  expect(cards[2]).toHaveTextContent('For Mei Lin');
  expect(card(SHORTLIST).getByRole('link', { name: 'Check the shortlist' })).toHaveAttribute(
    'href',
    '/p/recruitment/draft?step=check-shortlist#step',
  );
});

test('who can answer, and who can only look', () => {
  const { unmount } = show('arjun-rao');
  expect(card(SHORTLIST).getByRole('textbox', { name: 'Your answer' })).toHaveAccessibleDescription(/^Leave out names, pay/);
  expect(card(SHORTLIST).getByRole('link', { name: 'Ask someone else' })).toHaveAttribute('href', '/p/recruitment/draft?ask=q3#q-q3');
  expect(card(/TalentCheck/).getAllByRole('button').map((b) => b.textContent)).toEqual(['Yes, add it', "No, it's one of our teams"]);
  expect(card(/The guide says/).queryByRole('textbox')).not.toBeInTheDocument();
  expect(card(/The guide says/).getByRole('link', { name: 'Answer it yourself' })).toHaveAttribute('href', '/p/recruitment/draft?answer=q1#q-q1');
  unmount();
  const owner = show('arjun-rao', recruitment, { answer: 'q1' });
  expect(card(/The guide says/).getByRole('textbox')).toBeInTheDocument();
  owner.unmount();
  show('farah-aziz');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByText(/for you/)).not.toBeInTheDocument();
});

test('asking someone else', async () => {
  vi.mocked(passOn).mockResolvedValue({ values: { personId: '' }, errors: { personId: 'Choose someone from the list.' } });
  show('arjun-rao', recruitment, { ask: 'q3', list: true });
  const c = card(SHORTLIST);
  expect(c.queryByRole('textbox')).not.toBeInTheDocument();
  expect(c.getAllByRole('option').map((o) => o.textContent)).toEqual(['Farah Aziz, Recruitment coordinator', 'Mei Lin, HR operations']);
  expect(c.getByText("Anything you've typed isn't passed on. It's deleted.")).toBeInTheDocument();
  expect(c.getByRole('link', { name: 'Keep it' })).toHaveAttribute('href', '/p/recruitment/draft?view=list#q-q3');
  await act(async () => fireEvent.click(c.getByRole('button', { name: 'Ask them' })));
  expect(c.getByText('Choose someone from the list.')).toBeInTheDocument();
  expect(vi.mocked(passOn).mock.calls[0][1].get('list')).toBe('1');
});

test('saves a second after typing stops, and only once', async () => {
  show('arjun-rao');
  const box = card(SHORTLIST).getByRole('textbox');
  fireEvent.change(box, { target: { value: 'Tal' } });
  await act(async () => vi.advanceTimersByTimeAsync(900));
  fireEvent.change(box, { target: { value: 'Talent' } });
  await act(async () => vi.advanceTimersByTimeAsync(900));
  expect(save).not.toHaveBeenCalled();
  await act(async () => vi.advanceTimersByTimeAsync(200));
  expect(save).toHaveBeenCalledTimes(1);
  expect(Object.fromEntries(save.mock.calls[0][0])).toMatchObject({ processId: 'recruitment', questionId: 'q3', text: 'Talent' });
  expect(screen.getByText('Saved at 09:42. Only you can see this until you send it.')).toBeInTheDocument();
  await act(async () => fireEvent.blur(box));
  expect(save).toHaveBeenCalledTimes(1);
});

test('a save that fails says so, keeps the words, and is tried again', async () => {
  show('arjun-rao');
  const box = card(SHORTLIST).getByRole('textbox');
  save.mockRejectedValueOnce(new Error('offline'));
  fireEvent.change(box, { target: { value: 'Talent' } });
  await act(async () => fireEvent.blur(box));
  expect(screen.getByText('Not saved yet. Check your connection. Your words are still here.')).toBeInTheDocument();
  expect(box).toHaveValue('Talent');
  await act(async () => fireEvent.blur(box));
  expect(screen.getByText(/^Saved at 09:42/)).toBeInTheDocument();
  save.mockResolvedValueOnce({});
  fireEvent.change(box, { target: { value: 'Talent team' } });
  await act(async () => fireEvent.blur(box));
  expect(screen.getByText("Not saved. This question isn't open for you any more.")).toBeInTheDocument();
});

test('sending stops a save that was about to happen, and a problem keeps the words', async () => {
  show('arjun-rao');
  const c = card(SHORTLIST);
  const box = c.getByRole('textbox');
  fireEvent.change(box, { target: { value: 'Kept' } });
  await act(async () => fireEvent.click(c.getByRole('button', { name: 'Send answer' })));
  await act(async () => vi.advanceTimersByTimeAsync(3000));
  expect(send.mock.calls[0][1].get('text')).toBe('Kept');
  expect(save).not.toHaveBeenCalled();
  expect(c.getByText('Mei Lin has already answered this.')).toBeInTheDocument();
  expect(box).toHaveValue('Kept');
  await vi.waitFor(() => expect(box).toHaveFocus());
});

test('what was saved before is still in the box', () => {
  show('arjun-rao', having({ q1: { unsent: { 'arjun-rao': { text: 'Half', at: '2026-12-01T09:42:00+08:00' } } } }));
  // Saved words open the box, even on someone else's question.
  expect(card(/The guide says/).getByRole('textbox')).toHaveValue('Half');
  expect(card(/The guide says/).getByText('Saved on 1 Dec. Only you can see this until you send it.')).toBeInTheDocument();
});

test('nothing left, paused, and never any', () => {
  const all = show('arjun-rao', having({ q1: answer('a'), q2: answer('b'), q3: answer('Line one\nLine two'), q4: answer('d') }));
  expect(screen.getByText('No questions left. The answers go into the next draft.')).toBeInTheDocument();
  const done = screen.getByText('4 questions answered in draft 2').closest('details')!;
  expect(done).toHaveTextContent('Arjun Rao, 18 Dec');
  expect(within(done).getAllByRole('button', { name: /^Change my answer/, hidden: true })).toHaveLength(4);
  all.unmount();
  const refused = { type: 'people' as const, people: [{ personId: 'farah-aziz', answer: 'refused' as const }] };
  const paused = show('mei-lin', {
    ...recruitment,
    sources: recruitment.sources.map((s) => (s.id === 's4' ? { ...s, consent: refused } : s)),
  });
  expect(screen.getByText("1 question is paused, because a source it rests on can't be used now.")).toBeInTheDocument();
  paused.unmount();
  const hidden = show('mei-lin', { ...having({ q3: answer('Ours') }), sources: recruitment.sources.filter((s) => s.id !== 's4') });
  expect(screen.getByText('1 question answered in draft 2').closest('details')).toHaveTextContent("The question can't be shown now.");
  hidden.unmount();
  show('mei-lin', { ...recruitment, questions: [] });
  expect(screen.getByText('The AI has no questions about this draft.')).toBeInTheDocument();
});

test("the step's box links to its question, or shows the answers", () => {
  const { unmount } = show('arjun-rao', recruitment, { step: 'check-shortlist' });
  const box = () => within(screen.getByRole('region', { name: 'Check the shortlist' }));
  expect(box().getByRole('link', { name: 'The AI has a question about this step.' })).toHaveAttribute(
    'href',
    '/p/recruitment/draft?step=check-shortlist#q-q3',
  );
  expect(box().queryByText('Answers for the next draft')).not.toBeInTheDocument();
  unmount();
  show('mei-lin', having({ q3: answer('Talent tries again') }), { step: 'check-shortlist' });
  expect(box().getByRole('list', { name: 'Answers for the next draft' })).toHaveTextContent('“Talent tries again” Arjun Rao, 18 Dec');
});
