import type { WeddingInvitationConfig } from "../config/types";
import styles from "../wedding.module.css";

export function CoupleNames({ couple }: { couple: WeddingInvitationConfig["couple"] }) {
  return (
    <div className={`${styles.panel} ${styles.names}`}>
      <div className={styles.namesScrim} data-anim="name-scrim" />
      <h2>
        <span data-anim="name">{couple.partnerOne}</span>
        <em data-anim="name">&amp;</em>
        <span data-anim="name">{couple.partnerTwo}</span>
      </h2>
    </div>
  );
}
