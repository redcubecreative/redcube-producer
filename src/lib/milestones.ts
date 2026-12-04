import type { ProjectDetails, TemplateStep } from "@/db/schema";

export function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Turn a type's template into this project's milestone list, skipping steps whose flag is off. */
export function buildMilestones(steps: TemplateStep[], details: ProjectDetails, firstShootDate: string | null) {
  return steps
    .filter((s) => !s.when || Boolean((details as Record<string, unknown>)[s.when]))
    .map((s, i) => ({
      key: s.key,
      section: s.section,
      name: s.name,
      sortOrder: i,
      dueDate: firstShootDate && s.offsetDays !== undefined ? addDays(firstShootDate, s.offsetDays) : null,
    }));
}
