import styles from "../wedding.module.css";

export function SceneCaption({ id, text }: { id: string; text: string }) {
  return (
    <div className={`${styles.panel} ${styles.captionWrap}`}>
      <p className={styles.caption} data-anim={id}>{text}</p>
    </div>
  );
}
