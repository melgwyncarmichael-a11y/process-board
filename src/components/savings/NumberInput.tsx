import { problemMark } from '@/components/form/useServerForm';

type Props = {
  name: string;
  /** Given when no visible label belongs to this input alone. */
  label?: string;
  value: string;
  placeholder?: string;
  /** The ids of its problem and its hint. */
  describedBy?: string;
  isWrong: boolean;
  onChange: (value: string) => void;
};

export const NumberInput = ({ name, label, value, placeholder, describedBy, isWrong, onChange }: Props) => (
  <input
    id={name}
    name={name}
    type="text"
    inputMode="decimal"
    autoComplete="off"
    aria-label={label}
    aria-invalid={isWrong || undefined}
    aria-describedby={describedBy}
    data-problem={problemMark(isWrong)}
    placeholder={placeholder}
    value={value}
    onChange={(e) => onChange(e.target.value)}
  />
);
