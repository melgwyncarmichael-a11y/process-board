import { render, screen, within } from '@testing-library/react';
import { around, isSlow } from '@/lib/map';
import { draftFor } from '@/server/draft';
import { PEOPLE, PROCESSES, type ProcessRecord } from '@/server/sample-data';
import { DraftPageView } from './DraftPageView';

const process = (id: string) => PROCESSES.find((p) => p.id === id)!;
const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const show = (id: string, who: string, open: { step?: string; list?: boolean } = {}, record: ProcessRecord = process(id)) =>
  render(<DraftPageView processId={id} name={record.name} view={draftFor(record, person(who))!} {...open} />);
const OWNERS = { onboarding: 'mei-lin', recruitment: 'arjun-rao', 'expense-claims': 'tan-wei-ling', 'supplier-onboarding': 'omar-hassan', 'disciplinary-cases': 'daniel-ong' };

test('says how big the draft is, and explains only the marks it uses', () => {
  const { unmount } = show('onboarding', 'mei-lin');
  expect(screen.getByRole('heading', { level: 1, name: 'Onboarding, draft 3' })).toBeInTheDocument();
  expect(screen.getByText('8 steps · 4 teams and 1 outside company. Red lines wait a day or more. “Low confidence” marks a step the AI is less sure about.')).toBeInTheDocument();
  unmount();
  show('expense-claims', 'tan-wei-ling');
  expect(screen.getByText('3 steps · 3 teams.')).toBeInTheDocument();
});

test('explains the question mark when there is one', () => {
  show('recruitment', 'arjun-rao');
  expect(screen.getByText(/A red \? is a step the AI still has questions about\./)).toBeInTheDocument();
});

test('each card is a link that says in words what the picture shows', () => {
  show('onboarding', 'mei-lin', { step: 'chase-role' });
  const map = within(screen.getByRole('region', { name: 'Map' }));
  expect(map.getAllByRole('link').map((a) => a.textContent)).toEqual([
    'Email HR: offer signed, Hiring manager',
    'Ask IT for laptop on WhatsApp, HR operations',
    'Chase role and approval, IT, waits 2 days first',
    'Deliver laptop, TechSupply, outside company',
    'Set up laptop and accounts, IT, waits 3 days first',
    'Email salary file to payroll, HR operations',
    'Add to payroll, Payroll',
    'Plan first week, Hiring manager, low confidence',
  ]);
  const card = map.getByRole('link', { name: /^Chase role/ });
  expect(card).toHaveAttribute('href', '/p/onboarding/draft?step=chase-role#step');
  expect(card).toHaveAttribute('aria-current', 'true');
  expect(map.getByText('Outside company')).toBeInTheDocument();
});

test('a wait of a day or more is red and written out; a shorter one is not red', () => {
  const { container } = show('onboarding', 'mei-lin');
  expect(container.querySelectorAll('path[data-slow="true"]')).toHaveLength(2);
  expect(screen.getByText('2 days').className).toMatch(/slow/);
  expect(screen.getByText('weekly file').className).not.toMatch(/slow/);
});

test('the box says what comes before and after, and how long it waits', () => {
  show('onboarding', 'mei-lin', { step: 'chase-role' });
  const box = screen.getByRole('region', { name: 'Chase role and approval' });
  expect(box).toHaveTextContent('Comes after: Ask IT for laptop on WhatsApp (HR operations). Waits 2 days.');
  expect(box).toHaveTextContent('Then: Deliver laptop (TechSupply, outside company).');
  expect(box).not.toHaveTextContent('question');
  expect(within(box).getByRole('link', { name: 'Deliver laptop' })).toHaveAttribute(
    'href',
    '/p/onboarding/draft?step=deliver-laptop#step',
  );
  expect(within(box).getByRole('link', { name: 'Back to the map' })).toHaveAttribute(
    'href',
    '/p/onboarding/draft#at-chase-role',
  );
});

test('first and last steps, questions, and work that is sent back', () => {
  const box = (step: string) => {
    const { unmount } = show('recruitment', 'arjun-rao', { step });
    const text = document.querySelector('#step')!.closest('section')!.textContent;
    unmount();
    return text;
  };
  expect(box('ask-for-role')).toContain('Starts the process');
  expect(box('say-no')).toContain('Last step');
  expect(box('check-shortlist')).toContain('The AI has a question about this step');
  expect(box('check-shortlist')).toContain('Can go back to: Shortlist people');
  expect(box('shortlist')).toContain('Can come back from: Check the shortlist');
});

test('the list says everything the map says, for every draft', () => {
  for (const [id, who] of Object.entries(OWNERS)) {
    const { unmount } = show(id, who, { list: true });
    const items = within(screen.getByRole('list', { name: 'Steps' })).getAllByRole('listitem');
    const view = draftFor(process(id), person(who))!;
    if (!view.canSee || !view.draft) throw new Error(id);
    const { draft } = view;
    expect(items).toHaveLength(draft.steps.length);
    draft.steps.forEach((step, i) => {
      const row = draft.rows.find((r) => r.id === step.rowId)!;
      const { after, backFrom, backTo } = around(draft, step.id);
      const parts = [step.name, row.name, ...[...after, ...backFrom, ...backTo].map((n) => n.step.name)];
      if (row.outside) parts.push('outside company');
      if (step.hasQuestion) parts.push('The AI has a question');
      const [first] = step.evidence;
      if (first.state !== 'shown') throw new Error(step.id);
      parts.push(`From: ${first.source}`, ...(first.at ? [first.at] : []));
      if (step.evidence.length > 1) parts.push(`and ${step.evidence.length - 1} more`);
      if (step.confidence.level === 'low') parts.push('Low confidence');
      for (const { arrow } of after) if (arrow.wait) parts.push(isSlow(arrow) ? `waits ${arrow.wait}` : arrow.wait);
      for (const part of parts) expect(items[i], `${id} ${step.id}`).toHaveTextContent(part);
    });
    unmount();
  }
});

test('choosing a step in the list stays in the list', () => {
  show('onboarding', 'mei-lin', { list: true, step: 'chase-role' });
  expect(screen.queryByRole('region', { name: 'Map' })).not.toBeInTheDocument();
  const view = within(screen.getByRole('navigation', { name: 'View' }));
  expect(view.getByRole('link', { name: 'Steps list' })).toHaveAttribute('aria-current', 'true');
  expect(view.getByRole('link', { name: 'Map' })).toHaveAttribute('href', '/p/onboarding/draft?step=chase-role');
  expect(screen.getByRole('link', { name: 'Back to the list' })).toHaveAttribute(
    'href',
    '/p/onboarding/draft?view=list#at-chase-role',
  );
  expect(screen.getAllByRole('link', { name: 'Deliver laptop' })[0]).toHaveAttribute(
    'href',
    '/p/onboarding/draft?view=list&step=deliver-laptop#step',
  );
});

test('a made-up step opens nothing', () => {
  show('onboarding', 'mei-lin', { step: 'constructor' });
  expect(document.querySelector('#step')).toBeNull();
});

test('no draft yet, and what a viewer sees', () => {
  const { unmount } = show('payroll-changes', 'mei-lin');
  expect(screen.getByRole('heading', { name: 'Payroll changes: no draft yet' })).toBeInTheDocument();
  expect(screen.getByText('The AI drafts the map from your sources.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to Sources' })).toHaveAttribute('href', '/p/payroll-changes/sources');
  unmount();
  const { container } = show('onboarding', 'ben-carter');
  expect(
    screen.getByText("Drafts are for people working on this process. You'll see the map here once a version is approved."),
  ).toBeInTheDocument();
  expect(container).not.toHaveTextContent('laptop');
});

test('never says lane', () => {
  const { container } = show('onboarding', 'mei-lin', { step: 'chase-role' });
  expect(container.innerHTML).not.toMatch(/\b(swim)?lanes?\b/i);
});

const without = (id: string, sourceId: string): ProcessRecord => ({
  ...process(id),
  sources: process(id).sources.filter((s) => s.id !== sourceId),
});
/** Raj said no to the chat. */
const refused: ProcessRecord = {
  ...process('onboarding'),
  sources: process('onboarding').sources.map((s) =>
    s.id === 's1' ? { ...s, consent: { type: 'people', people: [{ personId: 'raj-kumar', answer: 'refused' }] } } : s,
  ),
};
const evidence = () => within(screen.getByRole('list', { name: 'Where this came from' })).getAllByRole('listitem');

test('the box shows the words, the source and when', () => {
  show('onboarding', 'mei-lin', { step: 'chase-role' });
  expect(evidence().map((li) => li.textContent)).toEqual([
    '“Which role? Need role to set access” HR–IT onboarding chat, 2 Dec, 11:40',
    "“can't create accounts without manager approval” HR–IT onboarding chat, 3 Dec, 16:06",
  ]);
  expect(within(evidence()[0]).getByRole('link', { name: 'HR–IT onboarding chat' })).toHaveAttribute(
    'href',
    '/p/onboarding/sources?preview=s1#preview',
  );
});

test('hidden words show as labels', () => {
  const { unmount } = show('onboarding', 'mei-lin', { step: 'ask-it-laptop' });
  expect(evidence()[0]).toHaveTextContent('new joiner NAME, hidden starts Monday');
  unmount();
  const record: ProcessRecord = {
    ...process('onboarding'),
    sources: process('onboarding').sources.map((s) =>
      s.id === 's1'
        ? { ...s, consent: { type: 'not_needed' }, visible: [{ id: 'v', what: 'names', by: 'mei-lin', reason: 'x' }] }
        : s,
    ),
  };
  show('onboarding', 'mei-lin', { step: 'ask-it-laptop' }, record);
  expect(evidence()[0]).toHaveTextContent('new joiner NAME, visible to the AI starts Monday');
});

test('low confidence says why, beside a question mark too', () => {
  show('recruitment', 'arjun-rao', { step: 'make-offer' });
  const box = screen.getByRole('region', { name: 'Make the offer' });
  expect(box).toHaveTextContent('Low confidence');
  expect(box).toHaveTextContent('It rests on one line in a guide. Ask HR operations to check it.');
  expect(
    screen.getByRole('link', { name: 'Make the offer, HR operations, the AI has a question, low confidence' }),
  ).toBeInTheDocument();
});

test('a source that can no longer be used', () => {
  show('onboarding', 'mei-lin', { step: 'chase-role' }, refused);
  const box = screen.getByRole('region', { name: 'Chase role and approval' });
  expect(box).toHaveTextContent('No evidence');
  expect(box).toHaveTextContent('Nothing it came from can be used now.');
  expect(evidence().map((li) => li.textContent)).toEqual([
    "The words aren't shown, because this source can't be used now. HR–IT onboarding chat",
  ]);
  expect(screen.getByText(/“No evidence” marks a step whose sources can't be used now\./)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Chase role and approval, IT, waits 2 days first, no evidence' })).toBeInTheDocument();
});

test('a removed source is not named', () => {
  const { container, unmount } = show('onboarding', 'mei-lin', { step: 'plan-first-week' }, without('onboarding', 's4'));
  expect(evidence().map((li) => li.textContent)).toEqual(['The source this came from was removed.']);
  expect(container).not.toHaveTextContent('voice note');
  unmount();
  show('onboarding', 'mei-lin', { list: true }, without('onboarding', 's4'));
  const item = within(screen.getByRole('list', { name: 'Steps' })).getAllByRole('listitem')[7];
  expect(item).toHaveTextContent('No evidence');
  expect(item).not.toHaveTextContent('From:');
});
