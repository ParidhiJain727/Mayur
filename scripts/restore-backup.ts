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

const prisma = new PrismaClient();

const SUPPORTED_VERSION = 1;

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

  const { users, customers, collaterals, collateralItems, transactions } =
    dump.tables;
  // Older backups predate the Ushina / CollateralProof tables; default to empty.
  const ushinas = dump.tables.ushinas ?? [];
  const collateralProofs = dump.tables.collateralProofs ?? [];
  const financierTickets = dump.tables.financierTickets ?? [];
  const financierMappings = dump.tables.financierMappings ?? [];
  const financierPayments = dump.tables.financierPayments ?? [];

  console.log(`Backup taken: ${dump.generatedAt}`);
  console.log(
    `Contains: ${users.length} user(s), ${customers.length} customer(s), ` +
      `${collaterals.length} collateral(s), ${collateralItems.length} item(s), ` +
      `${transactions.length} transaction(s), ${ushinas.length} ushina(s), ` +
      `${collateralProofs.length} loan ID proof(s), ` +
      `${financierTickets.length} financier ticket(s)`
  );

  if (!force) {
    console.log(
      "\nDry run only — re-run with --force to REPLACE the current database with this backup."
    );
    return;
  }

  console.log("\nRestoring (this replaces ALL current data)...");
  await prisma.$transaction(async (tx) => {
    // Delete children before parents...
    await tx.financierPayment.deleteMany();
    await tx.financierCollateralMapping.deleteMany();
    await tx.financierGirviTicket.deleteMany();
    await tx.collateralProof.deleteMany();
    await tx.transaction.deleteMany();
    await tx.collateralItem.deleteMany();
    await tx.collateral.deleteMany();
    await tx.customer.deleteMany();
    await tx.user.deleteMany();
    await tx.ushina.deleteMany();
    // ...then insert parents before children. Prisma accepts the ISO date
    // strings and decimal strings exactly as the dump stored them.
    await tx.user.createMany({ data: users });
    await tx.customer.createMany({ data: customers });
    await tx.collateral.createMany({ data: collaterals });
    await tx.collateralItem.createMany({ data: collateralItems });
    await tx.transaction.createMany({ data: transactions });
    await tx.collateralProof.createMany({ data: collateralProofs });
    await tx.financierGirviTicket.createMany({ data: financierTickets });
    await tx.financierCollateralMapping.createMany({ data: financierMappings });
    await tx.financierPayment.createMany({ data: financierPayments });
    // Ushina is standalone (no FKs), so its order relative to the rest is free.
    await tx.ushina.createMany({ data: ushinas });
  });

  console.log("✔ Restore complete.");
}

main()
  .catch((e) => {
    console.error("Restore failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
