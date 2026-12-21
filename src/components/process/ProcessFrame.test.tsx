import { render, screen } from '@testing-library/react';
import { PEOPLE } from '@/server/sample-data';
import { ProcessFrame } from './ProcessFrame';

vi.mock('next/headers', () => ({ cookies: async () => new Map() }));
vi.mock('@/server/viewer', () => ({ getViewer: async () => PEOPLE[0] }));

test('without access, shows only the name and how to ask', async () => {
  const children = vi.fn();
  render(await ProcessFrame({ processId: 'disciplinary-cases', children }));
  expect(children).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'Disciplinary cases' })).toBeInTheDocument();
  expect(
    screen.getByText("You don't have access to this process. Requesting access is coming soon."),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Request access' })).toBeDisabled();
  expect(screen.getByRole('link', { name: 'Back to processes' })).toHaveAttribute('href', '/processes');
  expect(screen.queryByText(/People cases/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Hire to retire/)).not.toBeInTheDocument();
});

test('with access, shows the breadcrumb and the page', async () => {
  render(await ProcessFrame({ processId: 'onboarding', children: (p) => <h1>{p.name} page</h1> }));
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(
    'Processes / Hire to retire / New starters / Onboarding',
  );
  expect(screen.getByRole('link', { name: 'Hire to retire' })).toHaveAttribute('href', '/processes?area=Hire+to+retire');
  expect(screen.getByRole('heading', { name: 'Onboarding page' })).toBeInTheDocument();
});

test('an unknown process goes to the not-found page', async () => {
  await expect(ProcessFrame({ processId: 'nope', children: () => null })).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
});
