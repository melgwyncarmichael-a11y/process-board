'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import styles from './Drafting.module.css';

const EVERY = 2000;

type Props = {
  /** The draft on the page. 0 before the first one. */
  current: number;
  making?: number;
  failed?: number;
};

/** Asks for the page again while the AI works, and says when it starts and ends. Focus stays where it is. */
export function KeepChecking({ current, making, failed }: Props) {
  const router = useRouter();
  const [waitedFor, setWaitedFor] = useState(making);
  if (making !== undefined && making !== waitedFor) setWaitedFor(making);

  useEffect(() => {
    if (making === undefined) return;
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, EVERY);
    return () => clearInterval(timer);
  }, [making, router]);

  const ready = making === undefined && failed === undefined && waitedFor === current;
  return (
    <p role="status" className={ready ? styles.ready : 'visually-hidden'}>
      {making !== undefined && `The AI is making draft ${making}.`}
      {failed !== undefined && `Draft ${failed} didn't finish.`}
      {ready && `Draft ${current} is ready.`}
    </p>
  );
}
