import styles from "../wedding.module.css";

export function ScrollIndicator({ label }: { label: string }) {
  return (
    <p className={styles.scroll}>
      <span>{label}</span>
      <i aria-hidden="true" />
    </p>
  );
}
