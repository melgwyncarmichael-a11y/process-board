import Link from 'next/link';
import { NOT_FOUND_TITLE } from '@/server/process-title';

export const metadata = { title: NOT_FOUND_TITLE };

export default function NotFound() {
  return (
    <>
      <h1>We can&apos;t find that page</h1>
      <p>The link may be old or mistyped.</p>
      <div>
        <Link href="/processes" className="btn btn-primary">
          Go to processes
        </Link>
      </div>
    </>
  );
}
