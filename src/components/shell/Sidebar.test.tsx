import { render, screen } from '@testing-library/react';
import { Sidebar } from './Sidebar';

vi.mock('next/navigation', () => ({ usePathname: () => '/p/onboarding/draft' }));

test('marks exactly one current section', () => {
  render(<Sidebar company="Harbourline Services" viewer={{ name: 'Raj Kumar', job: 'IT' }} />);
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  const current = screen.getAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'page');
  expect(current.map((a) => a.textContent)).toEqual(['Processes']);
});

test('shows the company and who is signed in', () => {
  render(<Sidebar company="Harbourline Services" viewer={{ name: 'Raj Kumar', job: 'IT' }} />);
  expect(screen.getByText('Harbourline Services')).toBeInTheDocument();
  expect(screen.getByText('Signed in: Raj Kumar, IT')).toBeInTheDocument();
});
