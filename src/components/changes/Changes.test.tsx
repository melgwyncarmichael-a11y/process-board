import { render, screen, within } from '@testing-library/react';
import { DraftPageView } from '@/components/map/DraftPageView';
import { draftFor } from '@/server/draft';
import { PEOPLE, PROCESSES, type ProcessRecord } from '@/server/sample-data';
import { GoBack } from './GoBack';

vi.mock('@/server/question-actions', () => ({
  answerCompany: vi.fn(),
  changeAnswer: vi.fn(),
  passOn: vi.fn(),
  saveUnsent: vi.fn(),
  sendAnswer: vi.fn(),
}));
vi.mock('@/server/go-back', () => ({ goBack: vi.fn() }));

const record = (id: string) => PROCESSES.find((p) => p.id === id)!;
const seen = (r: ProcessRecord, who: string) => draftFor(r, PEOPLE.find((p) => p.id === who)!)!;
const show = (r: ProcessRecord, who: string, open: { compare?: string; list?: boolean; step?: string } = {}) =>
  render(<DraftPageView processId={r.id} name={r.name} view={seen(r, who)} {...open} />);
const recruitment = record('recruitment');
const CHANGES = [
  'Post the advert now waits 1 week, not 2 days.',
  'Added Check the shortlist, done by Hiring manager.',
  'Book interviews moved from HR operations to Talent.',
];
const items = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').map((li) => li.textContent);

test('beside the questions: what changed, and the guide against what people say', () => {
  show(recruitment, 'mei-lin');
  expect(items('What changed in draft 2')).toEqual(CHANGES);
  expect(screen.getByRole('link', { name: 'Book interviews', description: '' })).toBeInTheDocument();
  const compare = screen.getAllByRole('link', { name: 'Compare with draft 1' });
  expect(compare.map((a) => a.getAttribute('href'))).toEqual(['/p/recruitment/draft?compare=1']);
  const pair = screen.getByRole('article', { name: 'On: Agree the role and budget' });
  expect(pair).toHaveTextContent('The guide says“Agree the role and the budget before the advert goes out.” Hiring guide, section 2');
  expect(pair).toHaveTextContent('What people say“Finance analyst, advert live, budget to be agreed.” Vacancy tracker, row 21');
});

test('a hidden pair is counted, not described', () => {
  show({ ...recruitment, sources: recruitment.sources.filter((s) => s.id !== 's8') }, 'mei-lin');
  expect(screen.getByText("1 difference isn't shown, because a source behind it can't be used now.")).toBeInTheDocument();
  expect(screen.queryByRole('article', { name: /^On: / })).not.toBeInTheDocument();
});

test('with one draft and no differences there is nothing extra', () => {
  show(record('supplier-onboarding'), 'omar-hassan');
  expect(screen.queryByText(/What changed|The official guide|Compare with/)).not.toBeInTheDocument();
});

test('comparing: both maps, marked in words too, and only the newer one has links', () => {
  const { container } = show(recruitment, 'arjun-rao', { compare: '1' });
  expect(screen.getByRole('heading', { level: 1, name: 'Recruitment: draft 1 and draft 2' })).toBeInTheDocument();
  expect(screen.getByText('1 new step and 2 changed. “New” and “Changed” mark them on draft 2.')).toBeInTheDocument();
  expect(items('What changed in draft 2')).toEqual(CHANGES);
  const now = within(screen.getByRole('region', { name: 'Map of draft 2' }));
  expect(now.getByRole('link', { name: 'Check the shortlist, Hiring manager, new' })).toHaveAttribute('href', '/p/recruitment/draft?step=check-shortlist#step');
  expect(now.getByRole('link', { name: 'Book interviews, Talent, changed' })).toBeInTheDocument();
  expect(now.queryByText(/question|confidence/i)).not.toBeInTheDocument();
  const before = within(screen.getByRole('region', { name: 'Map of draft 1' }));
  expect(before.queryByRole('link')).not.toBeInTheDocument();
  expect(before.getAllByRole('listitem').map((li) => li.textContent)).toContain('Book interviews, HR operations');
  const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(screen.queryByText(/The AI's questions/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to draft 2' })).toHaveAttribute('href', '/p/recruitment/draft');
  expect(screen.getByRole('link', { name: 'Go back to draft 1' })).toHaveAttribute('href', '/p/recruitment/draft/back');
});

test('comparing as lists', () => {
  show(recruitment, 'mei-lin', { compare: '1', list: true });
  const now = screen.getByRole('list', { name: 'Steps in draft 2' });
  expect(within(now).getAllByText('Changed')).toHaveLength(2);
  expect(within(now).getAllByText('New')).toHaveLength(1);
  const before = screen.getByRole('list', { name: 'Steps in draft 1' });
  expect(within(before).queryByRole('link')).not.toBeInTheDocument();
  expect(before).toHaveTextContent('After: Agree the role and budget (waits 2 days)');
  expect(screen.getByRole('link', { name: 'Map' })).toHaveAttribute('href', '/p/recruitment/draft?compare=1');
  // Not the owner.
  expect(screen.queryByRole('link', { name: /^Go back to/ })).not.toBeInTheDocument();
});

test('any other number shows the draft as usual', () => {
  for (const compare of ['2', '9', 'x', '']) {
    const { unmount } = show(recruitment, 'mei-lin', { compare });
    expect(screen.getByRole('heading', { level: 1, name: 'Recruitment, draft 2' })).toBeInTheDocument();
    unmount();
  }
});

test('nothing changed, and a copy says so', () => {
  const same = { ...recruitment.draft!, number: 1 };
  show(
    { ...recruitment, earlierDrafts: [same], draft: { ...recruitment.draft!, copyOf: { number: 1, by: 'arjun-rao', at: '2026-12-18T09:30:00+08:00' } } },
    'mei-lin',
  );
  expect(screen.getByText('Nothing changed on the map.')).toBeInTheDocument();
  expect(screen.getByText('A copy of draft 1. Arjun Rao went back to it on 18 Dec.')).toBeInTheDocument();
});

test('while a version is being verified, comparing says why there is no way back', () => {
  show(record('onboarding'), 'mei-lin', { compare: '2' });
  expect(screen.getByText("You can't go back to draft 2 while version 1 is being verified.")).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /^Go back to/ })).not.toBeInTheDocument();
});

test('asking first says what happens to the questions', () => {
  type Plan = Parameters<typeof GoBack>[0]['plan'];
  const yes: Plan = { state: 'yes', to: 1, makes: 3, open: 4, coming: 3, returning: 0, aside: [{ name: 'Check the shortlist', count: 1 }] };
  const ask = (changes: Partial<Plan> = {}) => render(<GoBack processId="recruitment" plan={{ ...yes, ...changes }} />);
  const { container, unmount } = ask();
  expect(screen.getByText('This makes draft 3, a copy of draft 1. Draft 2 is kept, so you can go back to it the same way.')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    '3 of the 4 open questions come with it, and so does anything people have typed.',
    "1 is about “Check the shortlist”, which draft 1 doesn't have. It's set aside until that step is back.",
  ]);
  expect(container.querySelector('input[name="from"]')).toHaveValue('2');
  expect(screen.getByRole('link', { name: 'Keep draft 2' })).toHaveAttribute('href', '/p/recruitment/draft?compare=1');
  unmount();
  const b = ask({ open: 3, coming: 3, returning: 1, aside: [] });
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'All 3 open questions come with it, and so does anything people have typed.',
    '1 question that was set aside opens again.',
  ]);
  b.unmount();
  const c = ask({ open: 2, coming: 0, aside: [{ name: 'X', count: 2 }] });
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    "2 are about “X”, which draft 1 doesn't have. They're set aside until that step is back.",
  ]);
  c.unmount();
  ask({ open: 0, coming: 0, aside: [] });
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});
