// Globals the page script may find. The hosted copy (hosted/build.mjs) loads the server into the page as glukoWorker.
/** The sphere of /sfera (lib/sphere-art.mjs), loaded by the page before this script. */
declare var sphereArt: typeof import("../lib/sphere-art.mjs").sphereArt;
declare var glukoWorker: { fetch(request: Request, env: unknown): Promise<Response> } | undefined;

// What the server answers, typed from the code that builds it (lib/ and worker/env.d.ts), so the page and the server
// cannot drift apart unnoticed. Used only by the type check (client/tsconfig.json, which also reads worker/env.d.ts).
type ChatLib = typeof import("../lib/chat.mjs");
type ZrmLib = typeof import("../lib/zrm.mjs");
type Calculators = typeof import("../lib/diabetes-calc.mjs").CALCULATORS;

/** One channel in the list of /api/chat, and one channel as /api/chat/<id> shows it. */
type ChatTab = ReturnType<ChatLib["overview"]>[number];
type ChatChannel = ReturnType<ChatLib["channelView"]>;
type ChatMessageView = ChatChannel["messages"][number];

/** /api/places and /api/zrm. */
type PlacesAnswer = ReturnType<ZrmLib["nearest"]> & { positions: import("../lib/zrm.mjs").Position[] };
type ZrmAnswer = { run: string | null } & ReturnType<ZrmLib["zrmView"]>;

/** /api/room: the shared demo room as this account sees it (worker/index.js roomView). */
type RoomAnswer = { role: "host" | "member" | "none"; code: string | null; minutesLeft: number | null; note: string };

/** /api/demo/report: the case history of the current run (lib/case-report.mjs). */
type CaseReportAnswer = ReturnType<typeof import("../lib/case-report.mjs").caseReport>;

/** /api/research: the pseudonym and the newest entries of the access log, newest first. */
type AuditEntry = {
  at: number; role: string; action: "pseudonym" | "read" | "export";
  format?: string; dataset?: string; timeZone?: string; sufficient?: boolean; participants?: number; definitions?: string;
};
type ResearchAnswer = { pseudonym: string | null; audit: AuditEntry[] };
type ExportAnswer = ResearchAnswer & { format: string; filename: string; contentType: string; body: string; error?: string };
/** /api/research/synthetic: the cohort with the metrics the page shows. */
/** The cohort always has readings, so every metric has a value (SummaryWithReadings). */
type CohortAnswer = {
  timeZone: string;
  participants: { id: string; label: string; agp: CohortMember["agp"]; metrics: Pick<SummaryWithReadings,
    "readings" | "expectedReadings" | "activePercent" | "sufficient" | "insufficientBecause" | "percent" | "mean" | "cvPercent" | "gmiPercent" | "definitions"> }[];
};

/** /api/calc/<name>: the result of that calculator, with its evidence; offline when the service worker computed it. */
type CalcResults = { [K in keyof Calculators]: ReturnType<Calculators[K]> };
type CalcAnswer = { result: CalcResults[keyof Calculators]; evidence?: ReturnType<typeof import("../lib/evidence.mjs").evidenceFor>; offline?: boolean };
/** /api/evidence */
type EvidenceAnswer = ReturnType<typeof import("../lib/evidence.mjs").evidenceList>;
/** The five disjoint percentage bands and their sums (lib/cgm-metrics.mjs). */
type Percentages = SummaryWithReadings["percent"];
/** Fields the page reads from any calculator result, where a result has them. */
type CalcCommon = { source?: string; note?: string; eA1c?: { source: string }; bmi?: { source: string }; who?: { source: string } | null };
/** Chromium's install prompt (not in the DOM types). */
interface BeforeInstallPromptEvent extends Event { prompt(): Promise<unknown> }
