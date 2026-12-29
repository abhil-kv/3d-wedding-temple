import { useState } from "react";
import type { WeddingInvitationConfig } from "../config/types";
import { calendarUrl, coupleTitle, locationUrl } from "../utils/links";
import { Dialog } from "./Dialog";
import { DetailList } from "./WeddingDetails";
import { RSVPButton } from "./RSVPButton";
import styles from "../wedding.module.css";

/** Plain DOM actions: they work with or without the 3D experience. */
export function InvitationActions({ config, anim }: { config: WeddingInvitationConfig; anim?: string }) {
  const [details, setDetails] = useState(false);
  const [shared, setShared] = useState("");
  const calendar = calendarUrl(config);

  async function share() {
    const url = window.location.origin + window.location.pathname;
    const data = { title: `${coupleTitle(config)} — Wedding Invitation`, text: config.messages.invitation, url };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(url);
        setShared("Invitation link copied");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") setShared(`Copy this link: ${url}`);
    }
  }

  return (
    <div data-anim={anim}>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => setDetails(true)}>View Wedding Details</button>
        <a className={styles.button} href={locationUrl(config)} target="_blank" rel="noopener noreferrer">Open Location</a>
        <RSVPButton config={config} />
        <button type="button" className={styles.button} onClick={share}>Share Invitation</button>
      </div>
      <p role="status" className={styles.status}>{shared}</p>
      {details && (
        <Dialog title="Wedding Details" onClose={() => setDetails(false)}>
          <DetailList event={config.event} />
          {calendar && <a className={styles.button} href={calendar} download="wedding-invitation.ics">Add to Calendar</a>}
        </Dialog>
      )}
    </div>
  );
}
