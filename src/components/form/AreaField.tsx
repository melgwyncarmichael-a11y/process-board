import styles from './Form.module.css';
import { Problem } from './Problem';
import { problemMark } from './useServerForm';

export function AreaField({ areas, value, error }: { areas: string[]; value: string; error?: string }) {
  return (
    <div className={styles.field}>
      <label htmlFor="area">Which process area is it in?</label>
      <select
        id="area"
        name="area"
        defaultValue={value}
        aria-describedby={error && 'area-problem'}
        aria-invalid={Boolean(error)}
        data-problem={problemMark(error)}
      >
        <option value="">Choose an area</option>
        {areas.map((area) => (
          <option key={area}>{area}</option>
        ))}
      </select>
      <Problem id="area-problem">{error}</Problem>
    </div>
  );
}
