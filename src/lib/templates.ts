import type { TemplateStep } from "@/db/schema";

/** Default steps; each project type switches them on/off through project flags. */
export const BASE_STEPS: TemplateStep[] = [
  { key: "contract", section: "pre", name: "Contract confirmed" },
  { key: "details", section: "pre", name: "Project details set" },
  { key: "creative", section: "pre", name: "Creative concepts chosen (top 3)", offsetDays: -35 },
  { key: "intake", section: "pre", name: "Client intake form received", offsetDays: -28 },
  { key: "nda", section: "pre", name: "NDA signed", when: "ndaRequired", offsetDays: -30 },
  { key: "script", section: "pre", name: "Script approved by client", when: "scriptRequired", offsetDays: -21 },
  { key: "storyboard", section: "pre", name: "Storyboard approved by client", when: "storyboardRequired", offsetDays: -18 },
  { key: "shotlist", section: "pre", name: "Shot list ready", when: "shotListRequired", offsetDays: -14 },
  { key: "talent", section: "pre", name: "All talent secured", when: "talentRequired", offsetDays: -14 },
  { key: "crew", section: "pre", name: "Crew booked", offsetDays: -14 },
  { key: "locations", section: "pre", name: "Locations set and released", offsetDays: -14 },
  { key: "travel", section: "pre", name: "Travel and lodging booked", when: "overnight", offsetDays: -10 },
  { key: "callsheet", section: "pre", name: "Call sheet sent", offsetDays: -7 },
  { key: "schedule", section: "production", name: "Shot schedule built", offsetDays: -3 },
  { key: "shoot", section: "production", name: "Shoot day(s) complete", offsetDays: 0 },
  { key: "offload", section: "post", name: "Media offloaded and backed up", offsetDays: 1 },
  { key: "roughcut", section: "post", name: "Rough cut", offsetDays: 5 },
  { key: "internal", section: "post", name: "Internal approval", offsetDays: 8 },
  { key: "client", section: "post", name: "Client approval", offsetDays: 14 },
  { key: "delivery", section: "post", name: "Final delivery and review request", offsetDays: 21 },
  { key: "wrapup", section: "post", name: "Post-project wrap-up", offsetDays: 28 },
];

export const DEFAULT_PROJECT_TYPES: { name: string; defaults: Record<string, boolean | number> }[] = [
  { name: "30-second commercial", defaults: { scriptRequired: true, storyboardRequired: true, talentRequired: true, shootDays: 1 } },
  { name: "60-second commercial", defaults: { scriptRequired: true, storyboardRequired: true, talentRequired: true, shootDays: 1 } },
  { name: "Event highlight video", defaults: { shotListRequired: true, shootDays: 1 } },
  { name: "Client testimonial video", defaults: { shotListRequired: true, shootDays: 1 } },
  { name: "Studio recording", defaults: { shootDays: 1 } },
  { name: "Location / build shoot", defaults: { shotListRequired: true, shootDays: 1 } },
  { name: "Other", defaults: {} },
];

export const SECTION_LABEL = { pre: "Pre-production", production: "Production", post: "Post-production" } as const;
