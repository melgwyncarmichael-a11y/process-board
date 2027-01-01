'use client';

import { ErrorMessage, type ErrorProps } from '@/components/error/ErrorMessage';
import styles from '@/components/shell/Shell.module.css';
import './globals.css';

/** When the menu itself breaks. It replaces the whole page, so it brings its own. */
export default function GlobalError({ error, retry }: ErrorProps) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · Process board</title>
        <main className={styles.content}>
          <ErrorMessage error={error} retry={() => retry()} />
        </main>
      </body>
    </html>
  );
}
