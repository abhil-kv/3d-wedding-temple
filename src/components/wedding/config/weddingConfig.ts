import type { WeddingInvitationConfig } from "./types";

export const weddingConfig: WeddingInvitationConfig = {
  couple: { partnerOne: "Arjun", partnerTwo: "Meera" },
  introduction: { heading: "An Invitation to Celebrate Love", subtitle: "Scroll to Begin" },
  event: {
    date: "15 April 2027",
    time: "6:30 PM onwards",
    venue: "Royal Palace Convention Centre",
    address: "Bangalore, India",
    locationUrl: undefined, // falls back to a Google Maps search for venue + address
    startsAt: "2027-04-15T18:30:00+05:30",
    durationHours: 4,
  },
  messages: {
    families: "Together with our families",
    invitation: "Invite you to celebrate our wedding",
    closing: "Your presence will make our celebration even more special.",
  },
  // Fill in ONE of these before publishing, so replies reach the hosts.
  rsvp: { url: undefined, whatsapp: undefined, email: undefined },
  theme: { primaryColor: "#5c1424", secondaryColor: "#f5ecda", accentColor: "#d8b56d" },
  experience: {
    template: "kerala-temple",
    enableParticles: true,
    enableMusic: false,
    musicUrl: undefined,
    enableCameraAnimation: true,
    quality: "high",
  },
};
