import { unstable_rethrow } from 'next/navigation';
import { type FormEvent, startTransition, useActionState, useEffect, useRef } from 'react';

type Sent<State> = { state: State; failed: boolean };

/**
 * A form checked by the server. Without browser code it posts by itself. With it, sending this way
 * keeps what was typed, also when the connection drops, ignores a second press, and moves to the first
 * field marked `data-problem`. Show `NotSent` with `notSent` near the button.
 */
export function useServerForm<State extends { errors: object }>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  start: Awaited<State>,
) {
  // Only for sending without browser code, which needs the server's own action.
  const [posted, post] = useActionState(action, start);
  const [{ state, failed }, send, sending] = useActionState<Sent<Awaited<State>>, FormData>(
    async (previous, form) => {
      try {
        return { state: (await action(previous.state, form)) as Awaited<State>, failed: false };
      } catch (error) {
        // Going to another page also arrives as an error.
        unstable_rethrow(error);
        return { ...previous, failed: true };
      }
    },
    { state: posted, failed: false },
  );
  const ref = useRef<HTMLFormElement>(null);
  const { errors } = state;

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-problem]')?.focus();
  }, [errors]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => send(data));
  }

  return { state, sending, notSent: failed && !sending, form: { ref, action: post, onSubmit, noValidate: true } };
}

/** For `data-problem`: present only when there is a problem. */
export const problemMark = (has: unknown) => (has ? '' : undefined);
