import { render, screen } from '@testing-library/react';
import { ProcessFrame } from './ProcessFrame';

test('without access, shows only the name and how to ask', async () => {
  const children = vi.fn();
  render(await ProcessFrame({ processId: 'disciplinary-cases', children }));
  expect(children).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'Disciplinary cases' })).toBeInTheDocument();
  expect(screen.getByText(/The owner will get your request/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Request access' })).toBeDisabled();
  expect(screen.getByRole('link', { name: 'Back to processes' })).toHaveAttribute('href', '/processes');
  expect(screen.queryByText(/Hire to retire/)).not.toBeInTheDocument();
});

test('with access, shows the breadcrumb and the page', async () => {
  render(await ProcessFrame({ processId: 'onboarding', children: (p) => <h1>{p.name} page</h1> }));
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(
    'Processes / Hire to retire / Onboarding',
  );
  expect(screen.getByRole('heading', { name: 'Onboarding page' })).toBeInTheDocument();
});

test('an unknown process goes to the not-found page', async () => {
  await expect(ProcessFrame({ processId: 'nope', children: () => null })).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
});
