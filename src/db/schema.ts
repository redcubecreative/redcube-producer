import {
  pgTable, uuid, text, timestamp, boolean, integer, jsonb, date, pgEnum, primaryKey, numeric,
} from "drizzle-orm/pg-core";

/**
 * Every record carries company_id so the app can serve more than one
 * production company later (multi-tenant from day one).
 */

export const PERMISSIONS = [
  "view_all_projects",
  "edit_project",
  "approve_creative",
  "approve_cuts",
  "send_client_emails",
  "edit_budget",
  "manage_team",
  "manage_settings",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  view_all_projects: "See every project",
  edit_project: "Edit project details",
  approve_creative: "Approve script and storyboard",
  approve_cuts: "Approve cuts",
  send_client_emails: "Approve and send client emails",
  edit_budget: "Edit budget",
  manage_team: "Manage people, roles and groups",
  manage_settings: "Manage company settings",
};

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  settings: jsonb("settings").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Anyone who can log in: core team or an outside project member. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  title: text("title"),
  passwordHash: text("password_hash"),
  isOutside: boolean("is_outside").default(false).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** An editable bundle of permission checkboxes, e.g. Director, Editor. */
export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  description: text("description"),
  permissions: jsonb("permissions").$type<Permission[]>().default([]).notNull(),
});

/** Company-wide roles held by a user. */
export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.roleId] })]);

/** Groups / teams people join by checkbox; members inherit the group's roles. */
export const groups = pgTable("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  description: text("description"),
});

export const groupRoles = pgTable("group_roles", {
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.groupId, t.roleId] })]);

export const groupMembers = pgTable("group_members", {
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.groupId, t.userId] })]);

export type TemplateStep = {
  key: string;
  section: "pre" | "production" | "post";
  name: string;
  /** Only include when this project flag is true (e.g. "scriptRequired"). */
  when?: string;
  /** Days relative to first shoot day (negative = before). */
  offsetDays?: number;
};

export const projectTypes = pgTable("project_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  defaults: jsonb("defaults").$type<Record<string, boolean | number>>().default({}).notNull(),
  steps: jsonb("steps").$type<TemplateStep[]>().default([]).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  active: boolean("active").default(true).notNull(),
  driveFolderId: text("drive_folder_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const clientContacts = pgTable("client_contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  title: text("title"),
  decisionMaker: boolean("decision_maker").default(false).notNull(),
  active: boolean("active").default(true).notNull(),
});

export const personKind = pgEnum("person_kind", ["talent", "crew", "contractor", "location_contact"]);

/** Directory of non-login people: talent, crew, post contractors, location contacts. */
export const people = pgTable("people", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  kind: personKind("kind").notNull(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  specialty: text("specialty"),
  rates: jsonb("rates").$type<{ halfDay?: number; fullDay?: number; gearPerDay?: number; perDiem?: number; travel?: string; rush?: number }>().default({}).notNull(),
  gear: text("gear"),
  dietary: text("dietary"),
  emergencyContact: text("emergency_contact"),
  w9OnFile: boolean("w9_on_file").default(false).notNull(),
  notes: text("notes"),
});

export const projectStage = pgEnum("project_stage", ["setup", "pre", "production", "post", "delivered", "closed"]);

export type ProjectDetails = {
  location?: "on_location" | "studio";
  multipleLocations?: boolean;
  talentRequired?: boolean;
  scriptRequired?: boolean;
  storyboardRequired?: boolean;
  shotListRequired?: boolean;
  ndaRequired?: boolean;
  overnight?: boolean;
  shootDays?: number;
  notes?: string;
  /** The top 3 concepts sent to the client with the intake form. */
  concepts?: { title: string; summary: string }[];
  /** Shoot dates the client may pick from (from the production calendar). */
  availableDates?: string[];
};

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  name: text("name").notNull(),
  clientId: uuid("client_id").references(() => clients.id),
  typeId: uuid("type_id").references(() => projectTypes.id),
  stage: projectStage("stage").default("setup").notNull(),
  details: jsonb("details").$type<ProjectDetails>().default({}).notNull(),
  includedRevisions: integer("included_revisions").default(2).notNull(),
  firstShootDate: date("first_shoot_date"),
  dueDate: date("due_date"),
  budgetPlanned: numeric("budget_planned"),
  driveFolderId: text("drive_folder_id"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Who is on a project, their project roles, and per-permission checkbox overrides. */
export const projectMembers = pgTable("project_members", {
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleIds: jsonb("role_ids").$type<string[]>().default([]).notNull(),
  extraPermissions: jsonb("extra_permissions").$type<Permission[]>().default([]).notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.projectId, t.userId] })]);

export type ContractTerms = {
  clientName?: string;
  deliverables?: { name: string; spec?: string }[];
  includedRevisions?: number;
  shootDates?: string[];
  dueDate?: string;
  totalPrice?: string;
  overnight?: boolean;
  ndaRequired?: boolean;
  notes?: string;
};

export const contracts = pgTable("contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  source: text("source").default("upload").notNull(),
  extractedTerms: jsonb("extracted_terms").$type<ContractTerms>(),
  confirmedBy: uuid("confirmed_by").references(() => users.id),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const deliverables = pgTable("deliverables", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  aspectRatio: text("aspect_ratio"),
  resolution: text("resolution"),
  format: text("format"),
  status: text("status").default("not_started").notNull(),
  revisionRoundsUsed: integer("revision_rounds_used").default(0).notNull(),
});

export const milestones = pgTable("milestones", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  section: text("section").notNull(),
  name: text("name").notNull(),
  dueDate: date("due_date"),
  ownerId: uuid("owner_id").references(() => users.id),
  done: boolean("done").default(false).notNull(),
  doneAt: timestamp("done_at", { withTimezone: true }),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address"),
  parking: text("parking"),
  nearestHospital: text("nearest_hospital"),
  contactPersonId: uuid("contact_person_id").references(() => people.id),
  permitNeeded: boolean("permit_needed").default(false).notNull(),
  coiNeeded: boolean("coi_needed").default(false).notNull(),
});

export const shootDays = pgTable("shoot_days", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  rainDate: date("rain_date"),
  generalCall: text("general_call"),
  locationId: uuid("location_id").references(() => locations.id),
  notes: text("notes"),
});

/** Bookings of directory people onto a project (talent, crew, location contacts). */
export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  personId: uuid("person_id").notNull().references(() => people.id),
  role: text("role").notNull(),
  callTime: text("call_time"),
  status: text("status").default("confirmed").notNull(),
  rate: numeric("rate"),
});

/** Secure, expiring, per-person links for people without logins. */
export const secureLinks = pgTable("secure_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  token: text("token").notNull().unique(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  recipientName: text("recipient_name"),
  recipientEmail: text("recipient_email"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revoked: boolean("revoked").default(false).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const intakeSubmissions = pgTable("intake_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  linkId: uuid("link_id").references(() => secureLinks.id),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Log of every email the app drafts or sends. */
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  kind: text("kind").notNull(),
  toEmails: jsonb("to_emails").$type<string[]>().notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").default("draft").notNull(),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const activity = pgTable("activity", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id),
  action: text("action").notNull(),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const aiRuns = pgTable("ai_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  userId: uuid("user_id").references(() => users.id),
  purpose: text("purpose").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").default(0).notNull(),
  outputTokens: integer("output_tokens").default(0).notNull(),
  costUsd: numeric("cost_usd").default("0").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
