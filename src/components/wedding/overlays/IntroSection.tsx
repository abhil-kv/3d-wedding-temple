import type { WeddingInvitationConfig } from "../config/types";
import { ScrollIndicator } from "./ScrollIndicator";
import styles from "../wedding.module.css";

export function IntroSection({ config }: { config: WeddingInvitationConfig }) {
  return (
    <div className={`${styles.panel} ${styles.intro}`} data-anim="intro">
      <p className={styles.eyebrow}>{config.couple.partnerOne} &amp; {config.couple.partnerTwo}</p>
      <h1 className={styles.heading}>{config.introduction.heading}</h1>
      <ScrollIndicator label={config.introduction.subtitle} />
    </div>
  );
}
