'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import form from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import type { OpenQuestion } from '@/lib/questions';
import { saveUnsent, sendAnswer } from '@/server/question-actions';
import styles from './Questions.module.css';

/** How long after the last key before saving. */
const PAUSE = 1000;
const savedNote = (saved: string) => `Saved ${saved}. Only you can see this until you send it.`;

type Props = {
  processId: string;
  list: boolean;
  question: Pick<OpenQuestion, 'id' | 'unsent'>;
  /** Where to choose someone else, if this person may. */
  askHref?: string;
};

/** Saves by itself while someone types. Without browser code there is a button for that instead. */
export function AnswerBox({ processId, list, question: { id, unsent }, askHref }: Props) {
  const { state, sending, notSent, form: formProps } = useServerForm(sendAnswer, { values: { text: unsent?.text ?? '' }, errors: {} });
  const [note, setNote] = useState(unsent ? savedNote(unsent.saved) : '');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const last = useRef(unsent?.text ?? '');
  const { text } = state.errors;

  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);

  async function save() {
    stop();
    const data = new FormData(formProps.ref.current!);
    const words = String(data.get('text'));
    if (words === last.current) return;
    last.current = words;
    setNote('Saving…');
    let result: string;
    try {
      const { saved } = await saveUnsent(data);
      const gone = "Not saved. This question isn't open for you any more.";
      result = saved ? savedNote(saved) : words.trim() ? gone : '';
    } catch {
      // So leaving the box, or typing more, tries again.
      if (last.current === words) last.current = '';
      result = 'Not saved yet. Check your connection. Your words are still here.';
      setNote(result);
      return;
    }
    // A newer save has its own message.
    if (last.current === words) setNote(result);
  }

  return (
    <form
      {...formProps}
      className={form.field}
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        stop();
        formProps.onSubmit(event);
      }}
    >
      <input type="hidden" name="processId" value={processId} />
      <input type="hidden" name="questionId" value={id} />
      <input type="hidden" name="list" value={list ? '1' : ''} />
      <label htmlFor={`answer-${id}`}>Your answer</label>
      <p id={`answer-${id}-hint`} className={form.hint}>
        Leave out names, pay and phone numbers. Write “the new joiner” instead.
      </p>
      <textarea
        id={`answer-${id}`}
        name="text"
        rows={3}
        className={styles.box}
        autoComplete="off"
        defaultValue={state.values.text}
        onChange={() => {
          stop();
          timer.current = setTimeout(save, PAUSE);
        }}
        onBlur={save}
        aria-describedby={`answer-${id}-hint${text ? ` answer-${id}-problem` : ''}`}
        aria-invalid={Boolean(text)}
        data-problem={problemMark(text)}
      />
      <Problem id={`answer-${id}-problem`}>{text}</Problem>
      <p role="status" className={form.hint}>
        {note}
      </p>
      <NotSent show={notSent} />
      <div className={form.actions}>
        <button type="submit" className="btn btn-primary" aria-disabled={sending}>
          {sending ? 'Sending…' : 'Send answer'}
        </button>
        <noscript>
          <button type="submit" name="then" value="save" className="btn">
            Save for later
          </button>
        </noscript>
        {askHref && (
          <Link href={askHref} className="btn">
            Ask someone else
          </Link>
        )}
      </div>
    </form>
  );
}
