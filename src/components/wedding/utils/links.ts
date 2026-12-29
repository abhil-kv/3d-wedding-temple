import type { WeddingInvitationConfig } from "../config/types";

export const coupleTitle = ({ couple }: WeddingInvitationConfig) => `${couple.partnerOne} & ${couple.partnerTwo}`;

export function locationUrl({ event }: WeddingInvitationConfig) {
  if (event.locationUrl) return event.locationUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event.venue}, ${event.address}`)}`;
}

/** Builds an .ics file as a data URL; null when the config has no usable start time. */
export function calendarUrl(config: WeddingInvitationConfig) {
  const { event } = config;
  const start = event.startsAt ? new Date(event.startsAt) : null;
  if (!start || Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + (event.durationHours ?? 4) * 3_600_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const esc = (t: string) => t.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CHaaril//Wedding Invitation//EN", "BEGIN:VEVENT",
    `UID:${stamp(start)}-chaaril`, `DTSTAMP:${stamp(start)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(`Wedding of ${coupleTitle(config)}`)}`, `LOCATION:${esc(`${event.venue}, ${event.address}`)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}
