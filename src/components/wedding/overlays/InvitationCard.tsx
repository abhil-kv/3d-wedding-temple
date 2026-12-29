import { useEffect, useState } from "react";
import type { WeddingInvitationConfig } from "../config/types";
import { cardLayout, drawCardArt } from "../utils/cardArt";
import { InvitationActions } from "./InvitationActions";
import styles from "../wedding.module.css";

/** The finale: a floral card filling the screen, its details revealed by scrolling. */
export function InvitationCard({ config }: { config: WeddingInvitationConfig }) {
  const [layout, setLayout] = useState(() => cardLayout(window.innerWidth, window.innerHeight));
  const [art, setArt] = useState<{ aspect: number; url: string } | null>(null);

  useEffect(() => {
    const resize = () => setLayout(cardLayout(window.innerWidth, window.innerHeight));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  if (art?.aspect !== layout.aspect) setArt({ aspect: layout.aspect, url: drawCardArt(layout.aspect).toDataURL("image/jpeg", 0.92) });

  const { couple, event, messages } = config;
  return (
    <div className={`${styles.panel} ${styles.cardWrap}`}>
      <div className={styles.cardScrim} data-anim="card-scrim" />
      <article className={styles.invite} data-anim="card" aria-label="Wedding invitation" style={{ width: layout.width, height: layout.height, backgroundImage: art ? `url(${art.url})` : undefined }}>
        <div className={styles.inviteBody}>
          <p className={styles.kicker} data-anim="card-line">{messages.families}</p>
          <h2 className={styles.inviteNames} data-anim="card-line">
            <span>{couple.partnerOne}</span> <em>&amp;</em> <span>{couple.partnerTwo}</span>
          </h2>
          <p className={styles.inviteLine} data-anim="card-line">{messages.invitation}</p>
          <p className={styles.when} data-anim="card-line">
            <span>{event.date}</span>
            <span>{event.time}</span>
          </p>
          <p className={styles.where} data-anim="card-line">
            {event.venue}<br />{event.address}
          </p>
          <p className={styles.closingLine} data-anim="card-line">{messages.closing}</p>
          <div data-anim="card-line" style={{ alignSelf: "stretch" }}>
            <InvitationActions config={config} />
          </div>
        </div>
      </article>
    </div>
  );
}
