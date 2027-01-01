'use client';

import { useEffect, useRef } from 'react';
import form from '@/components/form/Form.module.css';

export type ErrorProps = { error: unknown; retry: () => void };

/** The code Next.js also writes in the server's log. The error itself is never shown: it may hold private details. */
const codeOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined;

export function ErrorMessage({ error, retry }: ErrorProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  // What they were using has gone, so the keyboard would be nowhere.
  useEffect(() => heading.current?.focus(), []);
  const code = codeOf(error);
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Something went wrong
      </h1>
      <p>This page stopped working. What you saved is kept, but anything you hadn&apos;t saved may be gone.</p>
      <div className={form.actions}>
        <button type="button" className="btn btn-primary" onClick={retry}>
          Try again
        </button>
        {/* A fresh start, without anything that broke, so not a Next.js link. */}
        {/* oxlint-disable-next-line nextjs/no-html-link-for-pages */}
        <a href="/" className="btn">
          Go to Home
        </a>
      </div>
      {code && <p className={form.hint}>If you ask for help, mention {code}.</p>}
    </>
  );
}
