import { render } from '@testing-library/react';
import { grantedTo } from '@/server/testing';
import { ProcessMeta } from './ProcessMeta';

test('says who can see it, who owns it and your role', () => {
  const { container } = render(<ProcessMeta process={grantedTo('raj-kumar', 'onboarding')} />);
  expect(container).toHaveTextContent('Team access · Owner: Mei Lin · Your role: Verifier');
});
