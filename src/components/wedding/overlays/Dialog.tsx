import { useEffect, useRef, type ReactNode } from "react";
import styles from "../wedding.module.css";

/** Native modal dialog: focus trapping, Escape and background inertness come free. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={title}>
      <div className={styles.dialogBody}>
        <h2 className={styles.title}>{title}</h2>
        {children}
        <button type="button" className={styles.textButton} onClick={() => ref.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
