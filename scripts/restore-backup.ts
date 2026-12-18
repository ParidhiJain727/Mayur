/**
 * Restore the database from an auto-backup JSON dump.
 *
 * Usage:
 *   npm run db:restore -- backups/auto-backup-2026-07-16_09-30-05.json --force
 *
 * WARNING: --force REPLACES all current data with the backup's contents.
 * Without --force the script only inspects the file and reports what it holds.
 */
import { readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";
import { BACKUP_TABLES, modelsMissingFromBackup } from "../src/server/backupTables";

const prisma = new PrismaClient();

const SUPPORTED_VERSION = 1;

type Delegate = {
  deleteMany: () => Promise<unknown>;
  createMany: (a: { data: unknown[] }) => Promise<unknown>;
};

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const file = args.find((a) => !a.startsWith("--"));

  if (!file) {
    console.error(
      "Usage: npm run db:restore -- <backup.json> [--force]\n" +
        "  Without --force, only shows what the backup contains."
    );
    process.exit(1);
  }

  const dump = JSON.parse(readFileSync(file, "utf8"));
  if (dump.version !== SUPPORTED_VERSION || !dump.tables) {
    console.error(`Not a recognised backup file (expected version ${SUPPORTED_VERSION}).`);
    process.exit(1);
  }

  const uncovered = modelsMissingFromBackup();
  if (uncovered.length) {
    console.error(`Restore list is out of date, missing: ${uncovered.join(", ")}. Nothing changed.`);
    process.exit(1);
  }

  // Tables an older backup never saved. They restore as EMPTY, so say so loudly.
  const absent = BACKUP_TABLES.filter((t) => !Array.isArray(dump.tables[t.key]));

  console.log(`Backup taken: ${dump.generatedAt}`);
  for (const t of BACKUP_TABLES) {
    const n = Array.isArray(dump.tables[t.key]) ? dump.tables[t.key].length : "not in this backup";
    console.log(`  ${t.key.padEnd(24)} ${n}`);
  }
  if (absent.length) {
    console.warn(
      `\n⚠ This backup is from an older version and does NOT contain: ${absent
        .map((t) => t.key)
        .join(", ")}.\n  Restoring it will leave those tables empty.`
    );
  }

  if (!force) {
    console.log(
      "\nDry run only — re-run with --force to REPLACE the current database with this backup."
    );
    return;
  }

  console.log("\nRestoring (this replaces ALL current data)...");
  await prisma.$transaction(
    async (tx) => {
      const db = tx as unknown as Record<string, Delegate>;
      // Delete children before parents (the reverse of insert order)...
      for (const t of [...BACKUP_TABLES].reverse()) await db[t.model].deleteMany();
      // ...then insert parents before children. Prisma accepts the ISO date
      // strings and decimal strings exactly as the dump stored them.
      for (const t of BACKUP_TABLES) {
        const rows = dump.tables[t.key] ?? [];
        if (rows.length) await db[t.model].createMany({ data: rows });
      }
    },
    { timeout: 300_000, maxWait: 30_000 }
  );

  console.log("✔ Restore complete.");
}

main()
  .catch((e) => {
    console.error("Restore failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
