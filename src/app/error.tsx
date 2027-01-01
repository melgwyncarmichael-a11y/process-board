'use client';

import { ErrorMessage, type ErrorProps } from '@/components/error/ErrorMessage';

/** When a page breaks. The menu stays. */
export default function ErrorPage({ error, retry }: ErrorProps) {
  return <ErrorMessage error={error} retry={() => retry()} />;
}
