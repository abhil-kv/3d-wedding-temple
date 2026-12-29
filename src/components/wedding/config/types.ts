export type Quality = "high" | "medium" | "low";

/** Customer-specific data. Nothing here is referenced by name inside 3D components. */
export interface WeddingInvitationConfig {
  couple: { partnerOne: string; partnerTwo: string };
  introduction: { heading: string; subtitle: string };
  event: {
    date: string;
    time: string;
    venue: string;
    address: string;
    locationUrl?: string;
    /** ISO 8601 with offset. Enables "Add to calendar". */
    startsAt?: string;
    durationHours?: number;
  };
  messages: { families: string; invitation: string; closing: string };
  rsvp: { url?: string; whatsapp?: string; email?: string };
  theme: { primaryColor: string; secondaryColor: string; accentColor: string };
  experience: {
    template: string;
    enableParticles: boolean;
    enableMusic: boolean;
    musicUrl?: string;
    enableCameraAnimation: boolean;
    quality: Quality;
  };
}

export type Vec3 = [number, number, number];
export interface CameraKeyframe { at: number; position: Vec3; target: Vec3; fov: number }

/** Scroll ranges, in percent of the whole sequence. */
export type Range = [number, number];
export interface StageRanges {
  introOut: Range;
  approachCaption: Range;
  doors: Range;
  petals: Range;
  names: Range;
  mandapCaption: Range;
  rise: Range;
  open: Range;
  cardOut: Range;
  cardFit: Range;
  reveal: Range;
}

export interface TemplateConfig {
  id: string;
  /** World point the invitation envelope rises from. */
  emergeFrom: Vec3;
  scrollLength: number; // viewport heights of scrolling
  stages: StageRanges;
  captions: { approach: string; mandap: string };
  camera: { landscape: CameraKeyframe[]; portrait: CameraKeyframe[] };
  /** Optional GLB replacements for the procedural models. Paths under /public. */
  models: { palace?: string; doors?: string; mandap?: string };
  /** HDR/EXR environment under /public, used for reflections and fill light. */
  environmentHdr: string;
}
