import { useEffect, useState } from 'react';
import { type Savings, amount } from '@/lib/savings';
import styles from './Savings.module.css';

const money = (value: number) => `SGD ${amount(value)}`;
/** Below this, it would show as 0. */
const isNothing = (value: number, decimals = 0) => !/[1-9]/.test(amount(value, decimals));

function payback({ saved, paysBackIn, firstYear }: Savings): [string, string] {
  if (isNothing(saved.cost)) return ['Not yet', 'Nothing saved yet'];
  if (paysBackIn === null) return ['Never', 'It costs more than it saves'];
  const year = firstYear < 0 ? `${money(-firstYear)} short after a year` : `${money(firstYear)} ahead after a year`;
  if (paysBackIn === 0) return ['At once', year];
  return [`${amount(paysBackIn)} ${paysBackIn === 1 ? 'month' : 'months'}`, year];
}

/** What gets worse, in words, because a minus sign is easy to miss. */
function warnings({ saved }: Savings): string[] {
  return [
    saved.cost < 0 && !isNothing(saved.cost) && `These changes cost ${money(-saved.cost)} more a month than they save.`,
    saved.hours < 0 && !isNothing(saved.hours, 1) && `They take ${amount(-saved.hours, 1)} more hours a month.`,
    saved.errors < 0 && !isNothing(saved.errors, 1) && `They cause ${amount(-saved.errors, 1)} more errors a month.`,
  ].filter((w) => typeof w === 'string');
}

export function Totals({ savings }: { savings: Savings }) {
  const { today, after, saved } = savings;
  const [months, year] = payback(savings);
  const tiles: [string, string, string][] = [
    ['Time saved a month', `${amount(saved.hours, 1)} hours`, `${amount(today.hours, 1)} today, ${amount(after.hours, 1)} after`],
    ['Cost saved a month', money(saved.cost), `${amount(today.cost)} today, ${amount(after.cost)} after`],
    ['Errors avoided a month', amount(saved.errors, 1), `${amount(today.errors, 1)} today, ${amount(after.errors, 1)} after`],
    ['Pays for itself in', months, year],
  ];
  const worse = warnings(savings);
  const spoken = [...tiles.map(([label, value]) => `${label}: ${value}.`), ...worse].join(' ');

  // Said once, after typing stops.
  const [said, setSaid] = useState('');
  const [first] = useState(spoken);
  useEffect(() => {
    if (spoken === first && !said) return;
    const timer = setTimeout(() => setSaid(spoken), 1000);
    return () => clearTimeout(timer);
  }, [spoken, first, said]);

  return (
    <>
      <dl className={styles.totals}>
        {tiles.map(([label, value, detail]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={styles.number}>{value}</dd>
            <dd className={styles.detail}>{detail}</dd>
          </div>
        ))}
      </dl>
      {worse.length > 0 && <p className={styles.worse}>{worse.join(' ')}</p>}
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {said}
      </p>
    </>
  );
}
