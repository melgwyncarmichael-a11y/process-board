import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorPage from '@/app/error';

const secret = Object.assign(new Error('Salary of Ben Carter'), { digest: '12345' });

test('says what happened in plain words, and never what the error said', () => {
  render(<ErrorPage error={secret} retry={() => {}} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Something went wrong' })).toHaveFocus();
  expect(screen.getByText(/If you ask for help, mention 12345/)).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent('Ben Carter');
});

test('offers to try again, or to start from Home', async () => {
  const retry = vi.fn();
  render(<ErrorPage error={secret} retry={retry} />);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledOnce();
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
});

test.each([new Error('no code'), 'just text', undefined, null])('has no code to mention for %s', (error) => {
  render(<ErrorPage error={error} retry={() => {}} />);
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
  expect(screen.queryByText(/ask for help/)).not.toBeInTheDocument();
});
