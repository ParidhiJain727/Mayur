"use server";

// Owner-only corrections to recorded data. Every edit is written together with
// an EditLog row (what changed, from what to what, by whom) in ONE transaction,
// so a change can never exist without its trail. getSession() reads only the
// owner's cookie: an employee (or any other login) is refused here even if
// they call these actions by hand.

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { loanMonthInfo } from "@/lib/format";
import { jewelleryLabel } from "@/lib/jewellery";
import { isPeriodsPerMonth, runningPeriod } from "@/lib/interestPeriods";
import type { ActionResult } from "@/server/actions";

type Change = { field: string; from: string; to: string };

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

function note(out: Change[], field: string, from: unknown, to: unknown) {
  const a = show(from);
  const b = show(to);
  if (a !== b) out.push({ field, from: a, to: b });
}

/** yyyy-mm-dd of a stored date, in local time (dates are kept at local noon). */
function ymd(d: Date | null | undefined): string {
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Parse yyyy-mm-dd at local noon (avoids a timezone day-shift); null when blank/invalid. */
function parseDay(v: string | null | undefined): Date | null {
  if (!v) return null;
  const [y, m, d] = v.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0);
}

const text = (v: string | null | undefined) => (v ?? "").trim() || null;
const num = (v: unknown) => Number(v);

async function owner() {
  const s = await getSession();
  return s && s.role === "admin" ? s : null;
}

function logRow(
  entity: string,
  entityId: string,
  label: string,
  changes: Change[],
  by: string
): Prisma.EditLogCreateInput {
  return {
    entity,
    entityId,
    label,
    changes: changes as unknown as Prisma.InputJsonValue,
    editedBy: by,
  };
}

function refresh(...paths: string[]) {
  revalidatePath("/", "layout");
  for (const p of paths) revalidatePath(p);
}

/* ───────────────────────────── Customer ───────────────────────────── */

export interface UpdateCustomerInput {
  id: string;
  name: string;
  phone: string;
  address: string;
  birthDate: string; // yyyy-mm-dd or ""
  anniversaryDate: string; // yyyy-mm-dd or ""
}

export async function updateCustomer(input: UpdateCustomerInput): Promise<ActionResult> {
  const s = await owner();
  if (!s) return { ok: false, error: "unauthorised" };
  const name = input.name?.trim();
  if (!name) return { ok: false, error: "edit.errName" };
  if (input.birthDate && !parseDay(input.birthDate)) return { ok: false, error: "edit.errDate" };
  if (input.anniversaryDate && !parseDay(input.anniversaryDate)) return { ok: false, error: "edit.errDate" };

  const cur = await prisma.customer.findUnique({ where: { id: input.id } });
  if (!cur) return { ok: false, error: "not-found" };

  const data = {
    name,
    phone: text(input.phone),
    address: text(input.address),
    birthDate: parseDay(input.birthDate),
    anniversaryDate: parseDay(input.anniversaryDate),
  };
  const changes: Change[] = [];
  note(changes, "name", cur.name, data.name);
  note(changes, "phone", cur.phone, data.phone);
  note(changes, "address", cur.address, data.address);
  note(changes, "birthDate", ymd(cur.birthDate), ymd(data.birthDate));
  note(changes, "anniversaryDate", ymd(cur.anniversaryDate), ymd(data.anniversaryDate));
  if (changes.length === 0) return { ok: true };

  try {
    await prisma.$transaction([
      prisma.customer.update({ where: { id: cur.id }, data }),
      prisma.editLog.create({ data: logRow("customer", cur.id, cur.name, changes, s.name || s.username) }),
    ]);
  } catch {
    return { ok: false, error: "mo.errSave" };
  }
  refresh(`/customers/${cur.id}`);
  return { ok: true };
}

/* ─────────────────────────────── Loan ─────────────────────────────── */

export interface UpdateLoanInput {
  id: string; // collateral id
  borrowingDate: string; // yyyy-mm-dd
  amountLended: number; // current principal, extra advances included
  interestRate: number | null; // % per month
  note: string;
}

export async function updateLoan(input: UpdateLoanInput): Promise<ActionResult> {
  const s = await owner();
  if (!s) return { ok: false, error: "unauthorised" };

  const date = parseDay(input.borrowingDate);
  if (!date) return { ok: false, error: "edit.errDate" };
  const amount = num(input.amountLended);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "mo.errAmount" };
  let rate: number | null = null;
  if (input.interestRate !== null && input.interestRate !== undefined && String(input.interestRate) !== "") {
    rate = num(input.interestRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return { ok: false, error: "mo.errInterestRate" };
  }

  const cur = await prisma.collateral.findUnique({
    where: { id: input.id },
    include: { customer: { select: { name: true } } },
  });
  if (!cur) return { ok: false, error: "not-found" };

  const changes: Change[] = [];
  note(changes, "borrowingDate", ymd(cur.borrowingDate), ymd(date));
  note(changes, "amountLended", Number(cur.amountLended), amount);
  note(changes, "interestRate", cur.interestRate === null ? null : Number(cur.interestRate), rate);
  note(changes, "note", cur.note, text(input.note));
  if (changes.length === 0) return { ok: true };

  try {
    await prisma.$transaction([
      prisma.collateral.update({
        where: { id: cur.id },
        data: { borrowingDate: date, amountLended: amount, interestRate: rate, note: text(input.note) },
      }),
      prisma.editLog.create({
        data: logRow(
          "loan",
          cur.id,
          `${cur.customer.name} · ${cur.identifier.toUpperCase()}`,
          changes,
          s.name || s.username
        ),
      }),
    ]);
  } catch {
    return { ok: false, error: "mo.errSave" };
  }
  refresh(`/collateral/${cur.id}`, `/customers/${cur.customerId}`);
  return { ok: true };
}

export interface EditItemInput {
  metal: "GOLD" | "SILVER";
  type: string;
  weight: number | null;
  purity: number | null;
  quantity: number;
  note: string;
}

export interface UpdateLoanItemsInput {
  collateralId: string;
  goldWeight: number;
  silverWeight: number;
  items: EditItemInput[];
}

const itemLine = (i: { metal: string; type: string; weight: unknown; purity: unknown; quantity: number }) =>
  [
    jewelleryLabel(i.type, "en"),
    i.weight ? `${Number(i.weight)} g` : null,
    i.purity !== null && i.purity !== undefined ? `${Number(i.purity)}%` : null,
    i.quantity > 1 ? `×${i.quantity}` : null,
    i.metal === "SILVER" ? "silver" : "gold",
  ]
    .filter(Boolean)
    .join(" ");

export async function updateLoanItems(input: UpdateLoanItemsInput): Promise<ActionResult> {
  const s = await owner();
  if (!s) return { ok: false, error: "unauthorised" };

  const gold = num(input.goldWeight);
  const silver = num(input.silverWeight);
  if (!Number.isFinite(gold) || gold < 0 || !Number.isFinite(silver) || silver < 0) {
    return { ok: false, error: "edit.errWeight" };
  }
  const items = (input.items || []).filter((i) => i.type);
  for (const i of items) {
    if (i.metal !== "GOLD" && i.metal !== "SILVER") return { ok: false, error: "mo.errSave" };
    if (i.weight !== null && i.weight !== undefined && (!Number.isFinite(num(i.weight)) || num(i.weight) < 0)) {
      return { ok: false, error: "edit.errWeight" };
    }
    if (i.purity !== null && i.purity !== undefined) {
      const p = num(i.purity);
      if (!Number.isFinite(p) || p <= 0 || p > 100) return { ok: false, error: "mo.errPurity" };
    }
    if (!Number.isInteger(num(i.quantity)) || num(i.quantity) < 1) return { ok: false, error: "edit.errQty" };
  }

  const cur = await prisma.collateral.findUnique({
    where: { id: input.collateralId },
    include: { items: true, customer: { select: { name: true } } },
  });
  if (!cur) return { ok: false, error: "not-found" };

  const changes: Change[] = [];
  note(changes, "goldWeight", Number(cur.goldWeight), gold);
  note(changes, "silverWeight", Number(cur.silverWeight), silver);
  const before = cur.items.map(itemLine).join("; ");
  const after = items.map(itemLine).join("; ");
  note(changes, "items", before, after);
  if (changes.length === 0) return { ok: true };

  try {
    await prisma.$transaction([
      prisma.collateralItem.deleteMany({ where: { collateralId: cur.id } }),
      prisma.collateralItem.createMany({
        data: items.map((i) => ({
          collateralId: cur.id,
          metal: i.metal,
          type: i.type,
          weight: i.weight === null || i.weight === undefined ? null : num(i.weight),
          purity: i.purity === null || i.purity === undefined ? null : num(i.purity),
          quantity: num(i.quantity),
          note: text(i.note),
        })),
      }),
      prisma.collateral.update({ where: { id: cur.id }, data: { goldWeight: gold, silverWeight: silver } }),
      prisma.editLog.create({
        data: logRow(
          "items",
          cur.id,
          `${cur.customer.name} · ${cur.identifier.toUpperCase()}`,
          changes,
          s.name || s.username
        ),
      }),
    ]);
  } catch {
    return { ok: false, error: "mo.errSave" };
  }
  refresh(`/collateral/${cur.id}`, `/customers/${cur.customerId}`);
  return { ok: true };
}

/* ───────────────────────── Payment / extra advance ───────────────────────── */

export interface UpdateTransactionInput {
  id: string;
  hardCash: number; // portion received in cash (TOPUP: the whole amount)
  eMoney: number; // portion by UPI / bank (0 for TOPUP)
  date: string; // yyyy-mm-dd
  note: string;
  months?: number | null; // INTEREST (monthly)
  periods?: number | null; // INTEREST (vyapari: half / third / whole months)
  interestRate?: number | null; // INTEREST: % per month used
}

export async function updateTransaction(input: UpdateTransactionInput): Promise<ActionResult> {
  const s = await owner();
  if (!s) return { ok: false, error: "unauthorised" };

  const date = parseDay(input.date);
  if (!date) return { ok: false, error: "edit.errDate" };
  const hardCash = num(input.hardCash) || 0;
  const eMoney = num(input.eMoney) || 0;
  const amount = hardCash + eMoney;
  if (!Number.isFinite(amount) || amount <= 0 || hardCash < 0 || eMoney < 0) {
    return { ok: false, error: "mo.errAmount" };
  }

  const cur = await prisma.transaction.findUnique({
    where: { id: input.id },
    include: {
      collateral: {
        select: {
          id: true,
          identifier: true,
          customerId: true,
          borrowingDate: true,
          amountLended: true,
          customer: { select: { name: true } },
        },
      },
    },
  });
  if (!cur) return { ok: false, error: "not-found" };
  const col = cur.collateral;

  let months: number | null = cur.months;
  let periods: number | null = cur.periods;
  let rate: number | null = cur.interestRate === null ? null : Number(cur.interestRate);
  let emoney = eMoney;

  if (cur.type === "INTEREST") {
    if (input.interestRate === null || input.interestRate === undefined || String(input.interestRate) === "") {
      rate = null;
    } else {
      rate = num(input.interestRate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) return { ok: false, error: "mo.errInterestRate" };
    }
    if (cur.periodsPerMonth !== null) {
      if (!isPeriodsPerMonth(cur.periodsPerMonth)) return { ok: false, error: "mo.errSave" };
      periods = num(input.periods);
      const total = runningPeriod(col.borrowingDate, cur.periodsPerMonth).count;
      if (!Number.isInteger(periods) || periods < 1 || periods > total) return { ok: false, error: "vgi.errPeriods" };
      months = cur.periodsPerMonth === 1 ? periods : null;
    } else if (input.months === null || input.months === undefined || String(input.months) === "") {
      months = null;
    } else {
      months = num(input.months);
      const totalMonths = loanMonthInfo(col.borrowingDate).month;
      if (!Number.isInteger(months) || months < 1 || months > totalMonths) return { ok: false, error: "mi.errMonths" };
    }
  }

  // An extra advance is money out: no cash/e-money split, and it moves the principal with it.
  let principalDelta = 0;
  if (cur.type === "TOPUP") {
    emoney = 0;
    principalDelta = amount - Number(cur.amount);
    if (Number(col.amountLended) + principalDelta <= 0) return { ok: false, error: "mo.errAmount" };
  }

  const changes: Change[] = [];
  note(changes, "amount", Number(cur.amount), amount);
  if (cur.type !== "TOPUP") note(changes, "eMoney", Number(cur.eMoney), emoney);
  note(changes, "date", ymd(cur.date), ymd(date));
  note(changes, "note", cur.note, text(input.note));
  if (cur.type === "INTEREST") {
    note(changes, "months", cur.months, months);
    note(changes, "periods", cur.periods, periods);
    note(changes, "interestRate", cur.interestRate === null ? null : Number(cur.interestRate), rate);
  }
  if (principalDelta !== 0) {
    note(changes, "principal", Number(col.amountLended), Number(col.amountLended) + principalDelta);
  }
  if (changes.length === 0) return { ok: true };

  const label = `${col.customer.name} · ${col.identifier.toUpperCase()} · ${cur.type}`;
  try {
    await prisma.$transaction([
      prisma.transaction.update({
        where: { id: cur.id },
        data: { amount, eMoney: emoney, date, note: text(input.note), months, periods, interestRate: rate },
      }),
      ...(principalDelta !== 0
        ? [
            prisma.collateral.update({
              where: { id: col.id },
              data: { amountLended: { increment: principalDelta } },
            }),
          ]
        : []),
      prisma.editLog.create({ data: logRow("payment", cur.id, label, changes, s.name || s.username) }),
    ]);
  } catch {
    return { ok: false, error: "mo.errSave" };
  }
  refresh(`/collateral/${col.id}`, `/customers/${col.customerId}`);
  return { ok: true };
}

/* ───────────────────────────── Financier ───────────────────────────── */

export interface UpdateFinancierItemInput {
  mappingId: string;
  financierName: string; // ticket-wide
  date: string; // ticket-wide: date of borrowing
  interestRate: number; // ticket-wide: % per year
  principal: number; // this item only
}

export async function updateFinancierItem(input: UpdateFinancierItemInput): Promise<ActionResult> {
  const s = await owner();
  if (!s) return { ok: false, error: "unauthorised" };

  const name = input.financierName?.trim();
  if (!name) return { ok: false, error: "edit.errName" };
  const date = parseDay(input.date);
  if (!date) return { ok: false, error: "edit.errDate" };
  const rate = num(input.interestRate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return { ok: false, error: "mo.errInterestRate" };
  const principal = num(input.principal);
  if (!Number.isFinite(principal) || principal <= 0) return { ok: false, error: "mo.errAmount" };

  const cur = await prisma.financierCollateralMapping.findUnique({
    where: { id: input.mappingId },
    include: {
      ticket: { include: { mappings: { select: { id: true, principal: true, financierItemNo: true } } } },
      collateral: { select: { identifier: true, customer: { select: { name: true } } } },
    },
  });
  if (!cur) return { ok: false, error: "not-found" };
  const ticket = cur.ticket;

  // Renaming onto another financier merges their Sr No. series: refuse if numbers would repeat.
  if (name.toLowerCase() !== ticket.financierName.trim().toLowerCase()) {
    const others = await prisma.financierGirviTicket.findMany({
      where: { financierName: { equals: name, mode: "insensitive" }, id: { not: ticket.id } },
      select: { mappings: { select: { financierItemNo: true } } },
    });
    const taken = new Set(others.flatMap((t) => t.mappings.map((m) => m.financierItemNo)));
    if (ticket.mappings.some((m) => taken.has(m.financierItemNo))) {
      return { ok: false, error: "edit.errNameClash" };
    }
  }

  const newTotal = ticket.mappings.reduce((n, m) => n + (m.id === cur.id ? principal : Number(m.principal)), 0);
  const changes: Change[] = [];
  note(changes, "financierName", ticket.financierName, name);
  note(changes, "date", ymd(ticket.date), ymd(date));
  note(changes, "interestRate", Number(ticket.interestRate), rate);
  note(changes, "principal", Number(cur.principal), principal);
  if (changes.length === 0) return { ok: true };

  try {
    await prisma.$transaction([
      prisma.financierGirviTicket.update({
        where: { id: ticket.id },
        data: { financierName: name, date, interestRate: rate, amount: newTotal },
      }),
      prisma.financierCollateralMapping.update({ where: { id: cur.id }, data: { principal } }),
      prisma.editLog.create({
        data: logRow(
          "financier",
          cur.id,
          `${name} · Sr ${cur.financierItemNo} · ${cur.collateral.customer.name} ${cur.collateral.identifier.toUpperCase()}`,
          changes,
          s.name || s.username
        ),
      }),
    ]);
  } catch {
    return { ok: false, error: "mo.errSave" };
  }
  refresh("/financier");
  return { ok: true };
}
