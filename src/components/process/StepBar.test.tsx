import { render, screen, within } from '@testing-library/react';
import { getProcessSummary } from '@/lib/process-summary';
import type { GrantedProcess } from '@/lib/types';
import { StepBar } from './StepBar';
import { processSteps } from './progress';

test('shows done, current and locked steps in words', async () => {
  const p = (await getProcessSummary('onboarding')) as GrantedProcess;
  render(<StepBar items={processSteps(p)} viewing="draft" />);
  const items = within(screen.getByRole('list', { name: 'Process steps' })).getAllByRole('listitem');

  expect(items).toHaveLength(5);
  expect(items[0]).toHaveTextContent('✓');
  expect(items[0]).toHaveTextContent('Done');
  expect(items[2]).not.toHaveTextContent('Done');
  expect(items.map((i) => i.querySelector('[aria-current="step"]') !== null)).toEqual([false, false, true, false, false]);
  expect(items.map((i) => i.textContent!.includes('Viewing'))).toEqual([false, true, false, false, false]);
  expect(within(items[3]).getByRole('link')).toHaveAttribute('href', '/p/onboarding');
  expect(within(items[4]).queryByRole('link')).not.toBeInTheDocument();
});
