import { promises as fs } from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getBackupData } from "@/server/queries";
import { buildReport } from "@/server/backupReport";

/**
 * Automatic scheduled backups.
 *
 * Every backup run writes two files into the backup directory:
 *   - auto-backup-<stamp>.json  — full-fidelity dump of every table,
 *     restorable with `npm run db:restore -- <file>`
 *   - auto-backup-<stamp>.html  — the same human-readable report the
 *     "Generate Backup" button produces
 *
 * Configuration (all optional, via .env):
 *   BACKUP_DIR            — where to write backups (default: <project>/backups)
 *   BACKUP_INTERVAL_HOURS — how often a backup is due (default: 24)
 *   BACKUP_KEEP           — how many backups to retain (default: 30)
 */

const AUTO_PREFIX = "auto-backup-";
/** Current shape of the JSON dump; bump if the schema changes. */
const DUMP_VERSION = 1;

export function getBackupDir(): string {
  return process.env.BACKUP_DIR || path.join(process.cwd(), "backups");
}

function intervalMs(): number {
  const hours = Number(process.env.BACKUP_INTERVAL_HOURS);
  return (Number.isFinite(hours) && hours > 0 ? hours : 24) * 60 * 60 * 1000;
}

function keepCount(): number {
  const n = Number(process.env.BACKUP_KEEP);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 30;
}

/** e.g. 2026-07-16_09-30-05 (local time, filesystem-safe, sorts chronologically) */
function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(
    d.getHours()
  )}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

/**
 * Raw dump of every table. Prisma Decimals serialize to strings and Dates to
 * ISO strings under JSON.stringify, both of which Prisma accepts back on
 * restore, so no custom (de)serialization is needed.
 */
async function getRawDump() {
  const [
    users,
    customers,
    collaterals,
    collateralItems,
    transactions,
    ushinas,
    collateralProofs,
    financierTickets,
    financierMappings,
    financierPayments,
  ] = await Promise.all([
      prisma.user.findMany(),
      prisma.customer.findMany(),
      prisma.collateral.findMany(),
      prisma.collateralItem.findMany(),
      prisma.transaction.findMany(),
      prisma.ushina.findMany(),
      prisma.collateralProof.findMany(),
      prisma.financierGirviTicket.findMany(),
      prisma.financierCollateralMapping.findMany(),
      prisma.financierPayment.findMany(),
    ]);
  return {
    version: DUMP_VERSION,
    generatedAt: new Date(),
    counts: {
      users: users.length,
      customers: customers.length,
      collaterals: collaterals.length,
      collateralItems: collateralItems.length,
      transactions: transactions.length,
      ushinas: ushinas.length,
      collateralProofs: collateralProofs.length,
      financierTickets: financierTickets.length,
      financierMappings: financierMappings.length,
      financierPayments: financierPayments.length,
    },
    tables: {
      users,
      customers,
      collaterals,
      collateralItems,
      transactions,
      ushinas,
      collateralProofs,
      financierTickets,
      financierMappings,
      financierPayments,
    },
  };
}

/** Delete the oldest auto-backups beyond the retention limit. */
async function pruneOldBackups(dir: string): Promise<void> {
  const files = await fs.readdir(dir);
  // A "backup" is the pair of files sharing one stamp; prune by stamp.
  const stems = [
    ...new Set(
      files
        .filter((f) => f.startsWith(AUTO_PREFIX))
        .map((f) => f.replace(/\.(json|html)$/, ""))
    ),
  ].sort(); // stamp format sorts chronologically
  const excess = stems.slice(0, Math.max(0, stems.length - keepCount()));
  for (const stem of excess) {
    for (const ext of [".json", ".html"]) {
      await fs.rm(path.join(dir, stem + ext), { force: true });
    }
  }
}

/** Run one backup now. Returns the path of the JSON dump written. */
export async function runAutoBackup(): Promise<string> {
  const dir = getBackupDir();
  await fs.mkdir(dir, { recursive: true });

  const now = new Date();
  const stem = path.join(dir, `${AUTO_PREFIX}${stamp(now)}`);

  const [dump, reportData] = await Promise.all([getRawDump(), getBackupData()]);
  await fs.writeFile(`${stem}.json`, JSON.stringify(dump, null, 2), "utf8");
  await fs.writeFile(`${stem}.html`, buildReport(reportData), "utf8");

  await pruneOldBackups(dir);
  console.log(`[auto-backup] Backup written: ${stem}.json`);
  return `${stem}.json`;
}

/** When the newest auto-backup was written, or null if none exist yet. */
export async function getLastAutoBackupTime(): Promise<Date | null> {
  try {
    const dir = getBackupDir();
    const files = (await fs.readdir(dir)).filter(
      (f) => f.startsWith(AUTO_PREFIX) && f.endsWith(".json")
    );
    if (files.length === 0) return null;
    const newest = files.sort().at(-1)!;
    return (await fs.stat(path.join(dir, newest))).mtime;
  } catch {
    return null; // backup dir doesn't exist yet
  }
}

async function backupIfDue(): Promise<void> {
  try {
    const last = await getLastAutoBackupTime();
    if (!last || Date.now() - last.getTime() >= intervalMs()) {
      await runAutoBackup();
    }
  } catch (err) {
    // Never let a backup failure take the app down; surface it in the logs.
    console.error("[auto-backup] Backup failed:", err);
  }
}

const SCHEDULER_KEY = Symbol.for("crm-mayur.backup-scheduler");

/**
 * Start the background scheduler (called once from instrumentation.ts on
 * server boot). Checks shortly after startup — so a machine that was off at
 * backup time catches up as soon as the app starts — then hourly thereafter.
 * The global guard prevents duplicate timers on dev hot-reload.
 */
export function startBackupScheduler(): void {
  const g = globalThis as { [SCHEDULER_KEY]?: boolean };
  if (g[SCHEDULER_KEY]) return;
  g[SCHEDULER_KEY] = true;

  const CHECK_EVERY_MS = 60 * 60 * 1000; // hourly due-check
  setTimeout(backupIfDue, 15 * 1000); // catch-up check shortly after boot
  const timer = setInterval(backupIfDue, CHECK_EVERY_MS);
  timer.unref(); // don't keep the process alive just for backups
  console.log(
    `[auto-backup] Scheduler started — backups every ${
      intervalMs() / 3_600_000
    }h into ${getBackupDir()} (keeping last ${keepCount()})`
  );
}
