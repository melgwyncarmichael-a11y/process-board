'use client';

import { type DragEvent, useEffect, useRef, useState } from 'react';
import form from '@/components/form/Form.module.css';
import { ICONS, ICON_SIZE } from '@/components/icons';
import { type Colleague, FOLDER, MAX_FILES, type NewSource, TOO_MANY, checkFile, checkSource } from '@/lib/sources';
import { addSources } from '@/server/source-actions';
import { CheckFile, type Item } from './CheckFiles';
import { PasteText } from './PasteText';
import styles from './Sources.module.css';

type Props = { processId: string; taken: string[]; colleagues: Colleague[] };
type Picked = { name: string; bytes: number; folder?: boolean };

const count = (n: number) => `${n} ${n === 1 ? 'source' : 'sources'}`;
const isBad = (item: Item) => item.problem?.field === 'file';

/** Leaves out what the browser keeps to itself. */
const toSend = ({ name, kind, bytes, words, whose, people }: Item): NewSource => ({
  name,
  kind,
  ...(words === undefined ? { bytes } : { words }),
  whose,
  people: whose === 'colleagues' ? people : [],
});

/**
 * Reads only a file's name and size. Its contents are never opened, and never leave this computer.
 */
export function AddSources({ processId, taken, colleagues }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [pasting, setPasting] = useState(false);
  const [over, setOver] = useState(false);
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  /** Where to move the keyboard to after the next change. */
  const [focus, setFocus] = useState<{ to: 'heading' | 'problem' | 'message' }>();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const attempt = useRef('');

  useEffect(() => {
    if (focus?.to === 'heading') heading.current?.focus();
    if (focus?.to === 'message') status.current?.focus();
    if (focus?.to === 'problem') box.current?.querySelector<HTMLElement>('[data-problem]')?.focus();
  }, [focus]);

  // A file dropped beside the box would otherwise open in the browser, and lose this list.
  useEffect(() => {
    const stop = (event: globalThis.DragEvent) => event.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  const namesInUse = () => [...taken, ...items.filter((i) => !isBad(i)).map((i) => i.name)];

  function show(added: Item[], tooMany: boolean) {
    attempt.current = crypto.randomUUID();
    setItems((all) => [...all, ...added]);
    setProblem(tooMany ? TOO_MANY : '');
    setMessage('');
    setPasting(false);
    setFocus({ to: 'heading' });
  }

  function pick(picked: Picked[]) {
    if (picked.length === 0) return;
    const names = namesInUse();
    const room = Math.max(0, MAX_FILES - items.length);
    const added = picked.slice(0, room).map(({ name, bytes, folder }): Item => {
      const checked = folder ? { error: FOLDER } : checkFile(name, bytes, names);
      const base = { key: crypto.randomUUID(), name, bytes, whose: '' as const, people: [] };
      if ('error' in checked) return { ...base, kind: 'document', problem: { field: 'file', text: checked.error } };
      names.push(name);
      return { ...base, kind: checked.kind };
    });
    show(added, picked.length > room);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    pick(
      [...event.dataTransfer.items].flatMap((item) => {
        const file = item.getAsFile();
        return file ? [{ name: file.name, bytes: file.size, folder: item.webkitGetAsEntry()?.isDirectory }] : [];
      }),
    );
  }

  const change = (key: string, changes: Partial<NewSource>) =>
    // The answer was just changed, so what was said about the old one no longer holds.
    setItems((all) => all.map((i) => (i.key === key ? { ...i, ...changes, problem: undefined } : i)));

  function remove(key: string) {
    const left = items.filter((i) => i.key !== key);
    setItems(left);
    setProblem('');
    setMessage(left.length > 0 ? '' : 'Nothing left to add.');
    setFocus({ to: left.length > 0 ? 'heading' : 'message' });
  }

  async function add() {
    if (sending) return;
    const ids = colleagues.map((c) => c.id);
    const checked = items.map((i) => (isBad(i) ? i : { ...i, problem: checkSource(i, taken, ids) ?? undefined }));
    const good = checked.filter((i) => !i.problem);
    setItems(checked);
    if (good.length === 0) {
      setFocus({ to: 'problem' });
      return;
    }
    setSending(true);
    setProblem('');
    try {
      const { errors } = await addSources(processId, good.map(toSend), attempt.current);
      const sent = new Map(good.map((i, at) => [i.key, errors[at]]));
      const n = good.length - Object.keys(errors).length;
      attempt.current = crypto.randomUUID();
      // Starts from the list as it is now: more may have been chosen in the meantime.
      setItems((all) =>
        all.flatMap((i) => {
          if (!sent.has(i.key)) return [i];
          const wrong = sent.get(i.key);
          return wrong ? [{ ...i, problem: wrong }] : [];
        }),
      );
      setMessage(n > 0 ? `Added ${count(n)}.` : '');
      setFocus({ to: n < checked.length ? 'problem' : 'message' });
    } catch {
      setProblem(`We couldn't tell if ${good.length === 1 ? 'this was' : 'these were'} added. Check your connection, then try again.`);
    } finally {
      setSending(false);
    }
  }

  const toAdd = items.filter((i) => !isBad(i)).length;
  return (
    <div className={`${styles.add} needs-js`}>
      <div
        className={`${styles.drop} ${over ? styles.over : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={onDrop}
      >
        <div>
          <b className={styles.dropTitle}>Drop files here</b>
          <p className={form.hint}>
            Chat exports · .eml and .msg emails · Word, PDF, Excel · screenshots · audio and voice notes. Up to 50 MB
            each.
          </p>
        </div>
        <div className={form.actions}>
          <button type="button" className="btn btn-primary" onClick={() => input.current!.click()}>
            <ICONS.upload size={ICON_SIZE.button} />
            Choose files
          </button>
          <button type="button" className="btn" onClick={() => setPasting(true)}>
            <ICONS.paste size={ICON_SIZE.button} />
            Paste text
          </button>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            pick([...e.target.files!].map((f) => ({ name: f.name, bytes: f.size })));
            // So the same file can be chosen again.
            e.target.value = '';
          }}
        />
      </div>
      <p className={form.hint}>
        In this version only a file&apos;s name, type and size are kept. What&apos;s inside never leaves your computer.
      </p>
      <p ref={status} role="status" tabIndex={-1} className={styles.message}>
        {message}
      </p>

      {pasting && (
        <PasteText
          taken={namesInUse()}
          onDone={(name, words) =>
            show(
              items.length < MAX_FILES
                ? [{ key: crypto.randomUUID(), name, words, kind: 'chat', whose: '', people: [] }]
                : [],
              items.length >= MAX_FILES,
            )
          }
          onCancel={() => setPasting(false)}
        />
      )}

      {items.length > 0 && (
        <section ref={box} className={styles.box} aria-labelledby="check-heading">
          <h2 ref={heading} id="check-heading" tabIndex={-1}>
            Check before adding
          </h2>
          {items.map((item) => (
            <CheckFile
              key={item.key}
              item={item}
              colleagues={colleagues}
              onChange={(changes) => change(item.key, changes)}
              onRemove={() => remove(item.key)}
            />
          ))}
          <p role="alert" className={form.problem}>
            {problem}
          </p>
          <div className={form.actions}>
            {toAdd > 0 && (
              <button type="button" className="btn btn-primary" onClick={add} aria-disabled={sending}>
                {sending ? 'Adding…' : `Add ${count(toAdd)}`}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                setItems([]);
                setProblem('');
              }}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
