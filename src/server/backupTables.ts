import { Prisma } from "@prisma/client";

/**
 * EVERY table in the database, in an order that is safe to INSERT
 * (parents before the children that point at them). Restore deletes in the
 * reverse order. Backup and restore both read this one list, so they cannot
 * drift apart.
 *
 * `key` is the name used inside the backup file (existing names are kept so
 * older backups still restore); `model` is the Prisma client delegate.
 */
export const BACKUP_TABLES = [
  { key: "users", model: "user" },
  { key: "customers", model: "customer" },
  { key: "collaterals", model: "collateral" },
  { key: "collateralItems", model: "collateralItem" },
  { key: "transactions", model: "transaction" },
  { key: "collateralProofs", model: "collateralProof" },
  { key: "financierTickets", model: "financierGirviTicket" },
  { key: "financierMappings", model: "financierCollateralMapping" },
  { key: "financierPayments", model: "financierPayment" },
  { key: "udhariSales", model: "udhariSale" },
  { key: "udhariRepayments", model: "udhariRepayment" },
  { key: "dealers", model: "dealer" },
  { key: "vyapariEntries", model: "vyapariEntry" },
  { key: "inventoryItems", model: "inventoryItem" },
  { key: "inventoryLedgerEntries", model: "inventoryLedgerEntry" },
  { key: "oldGoldPurchases", model: "oldGoldPurchase" },
  { key: "oldGoldLines", model: "oldGoldLine" },
  { key: "oldGoldProofs", model: "oldGoldProof" },
  { key: "inventorySales", model: "inventorySale" },
  // No foreign keys: order is free.
  { key: "ushinas", model: "ushina" },
  { key: "goldStockEntries", model: "goldStockEntry" },
  { key: "silverStockEntries", model: "silverStockEntry" },
  { key: "sales", model: "sale" },
  { key: "miscTransactions", model: "miscTransaction" },
  { key: "purchaseProofs", model: "purchaseProof" },
  { key: "editLogs", model: "editLog" },
] as const;

export type BackupTableKey = (typeof BACKUP_TABLES)[number]["key"];

/** Delegate name -> model name in the schema (e.g. "oldGoldLine" -> "OldGoldLine"). */
const modelName = (delegate: string) => delegate.charAt(0).toUpperCase() + delegate.slice(1);

/**
 * Models in schema.prisma that BACKUP_TABLES does not cover. A backup that
 * silently skipped a table would look fine until the day you needed it, so
 * the backup refuses to run when this list is not empty.
 */
export function modelsMissingFromBackup(): string[] {
  const covered = new Set<string>(BACKUP_TABLES.map((t) => modelName(t.model)));
  return Prisma.dmmf.datamodel.models.map((m) => m.name).filter((n) => !covered.has(n));
}
