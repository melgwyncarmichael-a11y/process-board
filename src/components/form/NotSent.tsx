import styles from './Form.module.css';

/** Said when the server never answered. It may have got the form all the same. */
export const NotSent = ({ show }: { show: boolean }) =>
  show ? (
    <p role="alert" className={styles.problem}>
      This may not have been sent. Your changes are still here. Check your connection, then try again.
    </p>
  ) : null;
