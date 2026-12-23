'use client';

import { useFormStatus } from 'react-dom';

/** A form's main button. Ignores a second press while the first is on its way. */
export function SendOnce({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="btn btn-primary"
      aria-disabled={pending}
      onClick={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
