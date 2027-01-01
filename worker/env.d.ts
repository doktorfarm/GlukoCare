// Types for worker/index.js, used only by the type check (worker/tsconfig.json); nothing here runs.
// D1 is described only as far as the worker uses it, so the in-memory databases of local.mjs and the hosted build
// (hosted/minisql.js) fit the same shape.

interface D1Result { meta: { changes: number } }
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  /** The row, or null; the caller says which table's row type it is. */
  first(): Promise<unknown>;
  run(): Promise<D1Result>;
}
interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  /** Cloudflare D1 sessions: reads after writes see them. Missing in the local and hosted databases. */
  withSession?(constraint: string): D1Database;
}
interface Env {
  DB?: D1Database;
  /** "access" on Cloudflare (wrangler.toml): only Cloudflare Access tokens sign in. Unset for the private demo host. */
  AUTH?: string;
  /** The Cloudflare Access team name (<team>.cloudflareaccess.com) and the application's AUD tag. */
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  /** Optional Worker secrets for "Podsumowanie sprawy dla SOR" (lib/sor-summary.mjs). Without both, a fixed template is shown. */
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  /** Optional model name for that summary; defaults are in lib/sor-summary.mjs. */
  AI_MODEL?: string;
  /** Static assets of wrangler.toml [assets] (media/: the landing film); local.mjs gives the same from disk. */
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

/** One row of `demo` (drizzle/0000–0005): the run of the alert demo. Times are ms since epoch. */
interface DemoRow {
  owner: string; run: string; started: number; scenario: string;
  received: number | null; accepted: number | null; contacted: number | null; accepted_by: string | null;
  failed_a: number | null; failed_a_accepted: number | null; failed_b: number | null;
  timed_a: number | null; timed_b: number | null;
  desk_taken: number | null; desk_attempt: number | null; desk_result: string | null; desk_ended: number | null;
  sensor_lost: number | null;
  safety_confirmed?: number | null; safety_by?: string | null;  // drizzle/0011
  trend_log?: string | null; patient_seen?: number | null;  // drizzle/0012, lib/patient-trend.mjs
  loop_id?: string | null;  // drizzle/0013: the dashboards' case this family alert belongs to
}
/** One row of `research` (drizzle/0006): pseudonym and the append-only access log as JSON. */
interface ResearchRow { owner: string; pseudonym: string; created: number; audit: string }
/** One row of `chat` or `zrm` (drizzle/0007, 0008): the whole state as JSON. */
interface StateRow { owner: string; state: string }
interface RoomRow { host: string; code: string; created: number; expires: number }
interface RoomMemberRow { account: string; code: string | null; joined: number }

type Phase = "idle" | "monitoring" | "alert" | "backup" | "accepted" | "contacted" | "no_contact" | "unclaimed" | "sensor_stale";
type DeskPhase = "waiting" | "unattended" | "owned" | "attempted" | "confirmed" | "unresolved" | "no_result";
/**
 * What /api/state answers: built by stateOf from a DemoRow (manual run), by scripted from a scenario's timeline, or the
 * idle state when there is no run. Fields one of them does not set are absent; times are ms since epoch.
 */
type LiveState = {
  phase: Phase; now: number; samples: number[]; sampleMs: number; totalSamples: number;
  run?: string; scenario?: string; started?: number; sampleObservedAt?: number;
  received?: number | null; accepted?: number | null; contacted?: number | null; acceptedBy?: string | null;
  target?: "A" | "B" | null; secondsLeft?: number | null; alertAt?: number | null; backupAt?: number | null;
  failedA?: number | null; firstAccepted?: number | null; failedB?: number | null; timedA?: number | null; timedB?: number | null;
  familySeconds?: number | null; deliveryA?: "pending" | "failed" | "unknown"; lateA?: boolean;
  sensorLost?: number | null; sensorStale?: boolean;
  deskPhase?: DeskPhase | null; deskStart?: number | null; deskTaken?: number | null; deskAttempt?: number | null;
  deskEnded?: number | null; deskLate?: boolean; deskMissed?: number | null; deskSeconds?: number | null;
  deskDeadline?: number | null; safetyConfirmed?: number | null; safetyBy?: string | null;
  safety?: import("../lib/safety-loop.mjs").SafetyLoop & { text: string };
  timeline?: { at: number; offset: number; actor: string; label: string }[]; scenarioComplete?: boolean;
  summary?: ReturnType<typeof import("../lib/cgm-metrics.mjs").cgmMetrics>;
  // Manual run only (lib/patient-trend.mjs): which way the reading goes, where it falls, the patient's controls.
  direction?: ReturnType<typeof import("../lib/patient-trend.mjs").directionOf>;
  level?: ReturnType<typeof import("../lib/patient-trend.mjs").levelOf>;
  trend?: import("../lib/patient-trend.mjs").Trend | null; trendSteps?: number; steerable?: boolean; patientSeen?: number | null;
  // A run linked to the dashboards' case (drizzle/0013): its id, variant, stage and the next step in this phone's words.
  linked?: { caseId: string; variant: string; stage: string; open: boolean; text: string; scenario?: string; stayed?: boolean; name?: string | null; adult?: boolean;
    reading?: { mgdl: number; stale: boolean; lost: boolean; kind: string | null; kindText: string | null } | null;
    // preview: the case before its sensor alarm (no family alarm yet); sphere: Sfera's level (lib/early-alarm.mjs).
    preview?: boolean; sphere?: import("../lib/early-alarm.mjs").Early | null };
  family?: { phase?: string; deskPhase: string | null; acceptedBy: string | null; contacted: number | null; text: string; tone: string };
};
/** One person of the fixed synthetic cohort as /api/research/synthetic and its CSV use it. */
type CohortMember = {
  id: string; label: string; metrics: ReturnType<typeof import("../lib/cgm-metrics.mjs").cgmMetrics>;
  agp: (number[] | null)[];  // [p5, p25, p50, p75, p95] per 15-minute bin, or null for a sparse bin
};
/** CGM metrics of a run (lib/cgm-metrics.mjs). */
type Summary = NonNullable<LiveState["summary"]>;
/** The same once at least one reading is in the period: then every metric has a value (cgmMetrics gives null only for none). */
type SummaryWithReadings = Summary & { mean: number; sd: number; cvPercent: number; gmiPercent: number; percent: NonNullable<Summary["percent"]> };
