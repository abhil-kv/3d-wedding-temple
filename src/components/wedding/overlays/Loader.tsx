import { useEffect, useState } from "react";
import styles from "../wedding.module.css";

export function Loader({ done, onSkip }: { done: boolean; onSkip: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div className={`${styles.loader} ${done ? styles.loaderDone : ""}`} role="status" aria-hidden={done}>
      <span className={styles.ring} />
      <p className={styles.eyebrow}>Preparing your invitation</p>
      {slow && !done && <button type="button" className={styles.button} onClick={onSkip}>View invitation without 3D</button>}
    </div>
  );
}
