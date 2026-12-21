'use client';

import { useEffect, useRef, useState } from 'react';
import form from '@/components/form/Form.module.css';
import { Problem } from '@/components/form/Problem';
import { MAX_NAME, countWords, nameProblem } from '@/lib/sources';
import styles from './Sources.module.css';

type Props = { taken: string[]; onDone: (title: string, words: number) => void; onCancel: () => void };

/** Not a form, and the boxes have no names, so the text itself can't be sent. */
export function PasteText({ taken, onDone, onCancel }: Props) {
  const title = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const [problem, setProblem] = useState<{ field: 'title' | 'text'; text: string }>();
  useEffect(() => title.current?.focus(), []);

  function check() {
    const name = title.current!.value.trim();
    const words = countWords(text.current!.value);
    const wrong = name ? nameProblem(name, taken, true) : 'Give it a title, such as "Chat with IT, 2 December".';
    if (wrong) {
      setProblem({ field: 'title', text: wrong });
      title.current!.focus();
    } else if (words === 0) {
      setProblem({ field: 'text', text: 'Paste some text first.' });
      text.current!.focus();
    } else {
      onDone(name, words);
    }
  }

  return (
    <section className={styles.box} aria-labelledby="paste-heading">
      <h2 id="paste-heading">Paste text</h2>
      <div className={form.field}>
        <label htmlFor="paste-title">Title</label>
        <input
          ref={title}
          id="paste-title"
          type="text"
          maxLength={MAX_NAME}
          autoComplete="off"
          aria-invalid={problem?.field === 'title'}
          aria-describedby={problem?.field === 'title' ? 'paste-problem' : undefined}
        />
        {problem?.field === 'title' && <Problem id="paste-problem">{problem.text}</Problem>}
      </div>
      <div className={form.field}>
        <label htmlFor="paste-text">Text</label>
        <textarea
          ref={text}
          id="paste-text"
          rows={6}
          autoComplete="off"
          aria-invalid={problem?.field === 'text'}
          aria-describedby={problem?.field === 'text' ? 'paste-hint paste-problem' : 'paste-hint'}
        />
        <p id="paste-hint" className={form.hint}>
          Only the title and the number of words are kept.
        </p>
        {problem?.field === 'text' && <Problem id="paste-problem">{problem.text}</Problem>}
      </div>
      <div className={form.actions}>
        <button type="button" className="btn btn-primary" onClick={check}>
          Check it
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}
