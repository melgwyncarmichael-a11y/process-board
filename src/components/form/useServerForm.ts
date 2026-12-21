import { type FormEvent, startTransition, useActionState, useEffect, useRef } from 'react';

/**
 * A form checked by the server. Without browser code it posts by itself. With it, sending this way
 * keeps what was typed, ignores a second press, and moves to the first field marked `data-problem`.
 */
export function useServerForm<State extends { errors: object }>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  start: Awaited<State>,
) {
  const [state, send, sending] = useActionState(action, start);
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

  return { state, sending, form: { ref, action: send, onSubmit, noValidate: true } };
}

/** For `data-problem`: present only when there is a problem. */
export const problemMark = (has: unknown) => (has ? '' : undefined);
