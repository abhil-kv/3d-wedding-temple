import type { WeddingInvitationConfig } from "../config/types";
import styles from "../wedding.module.css";

export function DetailList({ event }: { event: WeddingInvitationConfig["event"] }) {
  const rows = [["Date", event.date], ["Time", event.time], ["Venue", event.venue], ["Location", event.address]];
  return (
    <dl className={styles.detailList}>
      {rows.map(([term, value]) => (
        <div key={term} data-anim="detail">
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
