import type { WeddingInvitationConfig } from "../config/types";
import { InvitationActions } from "./InvitationActions";
import { DetailList } from "./WeddingDetails";
import styles from "../wedding.module.css";

interface Props { config: WeddingInvitationConfig; reason: string; onPlay?: () => void }

/** A complete invitation with no WebGL and no motion. */
export function FallbackInvitation({ config, reason, onPlay }: Props) {
  return (
    <main className={styles.fallback}>
      <article className={styles.card}>
        <p className={styles.eyebrow}>{config.introduction.heading}</p>
        <h1 className={styles.fallbackNames}>
          <span>{config.couple.partnerOne}</span>
          <em>&amp;</em>
          <span>{config.couple.partnerTwo}</span>
        </h1>
        <p className={styles.eyebrow}>{config.messages.families}</p>
        <p className={styles.title}>{config.messages.invitation}</p>
        <DetailList event={config.event} />
        <p className={styles.fallbackClosing}>{config.messages.closing}</p>
        <InvitationActions config={config} />
        {reason && <p className={styles.status}>{reason}</p>}
        {onPlay && <button type="button" className={styles.textButton} onClick={onPlay}>Watch the cinematic version</button>}
      </article>
    </main>
  );
}
