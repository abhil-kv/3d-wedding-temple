import { useState, type FormEvent } from "react";
import type { WeddingInvitationConfig } from "../config/types";
import { coupleTitle } from "../utils/links";
import { Dialog } from "./Dialog";
import styles from "../wedding.module.css";

/**
 * Sends the reply through the guest's own WhatsApp or mail app, or an external form (`rsvp.url`).
 * Nothing is stored by this site, and the dialog never claims a reply was delivered.
 */
export function RSVPButton({ config }: { config: WeddingInvitationConfig }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const { url, whatsapp, email } = config.rsvp;

  if (url) return <a className={styles.button} href={url} target="_blank" rel="noopener noreferrer">RSVP</a>;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const coming = data.get("attending") === "yes";
    const message = `RSVP for the wedding of ${coupleTitle(config)} (${config.event.date})\nName: ${data.get("name")}\n` +
      (coming ? `Attending: Yes\nGuests: ${data.get("guests")}` : "Attending: No, with warm wishes");
    if (whatsapp) {
      window.open(`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
      setStatus("WhatsApp is opening. Press send there to deliver your reply.");
    } else if (email) {
      window.location.href = `mailto:${email}?subject=${encodeURIComponent("Wedding RSVP")}&body=${encodeURIComponent(message)}`;
      setStatus("Your mail app is opening. Press send there to deliver your reply.");
    } else {
      try {
        await navigator.clipboard.writeText(message);
        setStatus("Reply copied. Paste it into a message to your hosts to send it.");
      } catch {
        setStatus(`Please send this to your hosts:\n${message}`);
      }
    }
  }

  return (
    <>
      <button type="button" className={styles.button} onClick={() => { setStatus(""); setOpen(true); }}>RSVP</button>
      {open && (
        <Dialog title="Kindly reply" onClose={() => setOpen(false)}>
          <form className={styles.form} onSubmit={submit}>
            <label>Your name<input name="name" required autoComplete="name" /></label>
            <label>
              Will you attend?
              <select name="attending" defaultValue="yes">
                <option value="yes">Joyfully accepts</option>
                <option value="no">Regretfully declines</option>
              </select>
            </label>
            <label>Number of guests<input name="guests" type="number" min={1} max={10} defaultValue={1} /></label>
            <button type="submit" className={styles.button}>{whatsapp ? "Send by WhatsApp" : email ? "Send by email" : "Copy my reply"}</button>
            <p role="status" className={styles.status}>{status}</p>
          </form>
        </Dialog>
      )}
    </>
  );
}
