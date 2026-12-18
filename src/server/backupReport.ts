import { type BackupData } from "@/server/queries";
import { formatINR, formatWeight, formatDateIN } from "@/lib/format";
import { jewelleryLabel } from "@/lib/jewellery";

/** Escape a value for safe embedding in the generated HTML report. */
function esc(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const TXN_LABEL: Record<string, string> = {
  INTEREST: "Interest (Byaj)",
  MUDDAL: "Principal (Muddal)",
  TOPUP: "Top-up (Extra advance)",
};

function dateTime(d: Date): string {
  return `${formatDateIN(d)} ${d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

type Customer = BackupData["customers"][number];
type Collateral = Customer["collaterals"][number];

function itemsHtml(col: Collateral): string {
  if (col.items.length === 0) return `<p class="muted">No items recorded.</p>`;
  const rows = col.items
    .map(
      (it) => `<tr>
        <td>${esc(jewelleryLabel(it.type, "en"))}</td>
        <td>${it.metal === "GOLD" ? "Gold" : "Silver"}</td>
        <td class="num">${it.weight != null ? formatWeight(it.weight) : "—"}</td>
        <td class="num">${it.purity != null ? `${it.purity}%` : "—"}</td>
        <td class="num">${it.quantity}</td>
        <td>${esc(it.note)}</td>
      </tr>`
    )
    .join("");
  return `<table class="tbl">
    <thead><tr><th>Item</th><th>Metal</th><th class="num">Weight</th><th class="num">Purity</th><th class="num">Qty</th><th>Note</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function txnHtml(col: Collateral): string {
  if (col.transactions.length === 0)
    return `<p class="muted">No transactions logged.</p>`;
  const rows = col.transactions
    .map(
      (t) => `<tr>
        <td>${formatDateIN(t.date)}</td>
        <td>${esc(TXN_LABEL[t.type] ?? t.type)}${
          t.eMoney > 0
            ? ` <span class="tag">E-Money ${formatINR(t.eMoney)}</span>`
            : ""
        }</td>
        <td class="num">${t.type === "TOPUP" ? "−" : "+"}${formatINR(t.amount)}</td>
        <td>${esc(t.note)}</td>
      </tr>`
    )
    .join("");
  return `<table class="tbl">
    <thead><tr><th>Date</th><th>Type</th><th class="num">Amount</th><th>Note</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function collateralHtml(col: Collateral): string {
  const badge =
    col.status === "ACTIVE"
      ? `<span class="badge active">Active</span>`
      : `<span class="badge settled">Settled</span>`;
  const settledLine =
    col.status === "SETTLED"
      ? `<div><span class="k">Settled on</span> ${formatDateIN(col.settledAt)}${
          col.settledBy ? ` · by ${esc(col.settledBy)}` : ""
        }</div>`
      : "";
  const advanceLine =
    col.advancesTotal > 0
      ? `<div><span class="k">Original principal</span> ${formatINR(
          col.originalPrincipal
        )} + ${formatINR(col.advancesTotal)} extra advanced</div>`
      : "";

  return `<div class="collateral">
    <h3>Collateral ${esc(col.identifier.toUpperCase())} ${badge}</h3>
    <div class="meta">
      <div><span class="k">Amount lent</span> ${formatINR(col.amountLended)}</div>
      ${advanceLine}
      <div><span class="k">Borrowing date</span> ${formatDateIN(col.borrowingDate)}</div>
      ${col.interestRate != null ? `<div><span class="k">Rate of interest</span> ${col.interestRate}%</div>` : ""}
      <div><span class="k">Interest paid</span> ${formatINR(col.interestPaid)}</div>
      <div><span class="k">Principal paid</span> ${formatINR(col.principalPaid)}</div>
      <div><span class="k">Outstanding</span> ${formatINR(col.outstanding)}</div>
      <div><span class="k">Gold weight</span> ${formatWeight(col.goldWeight)}</div>
      <div><span class="k">Silver weight</span> ${formatWeight(col.silverWeight)}</div>
      ${col.note ? `<div><span class="k">Note</span> ${esc(col.note)}</div>` : ""}
      ${settledLine}
    </div>
    <h4>Items held</h4>
    ${itemsHtml(col)}
    <h4>Transaction log</h4>
    ${txnHtml(col)}
  </div>`;
}

function customerHtml(c: Customer, index: number): string {
  const contact = [
    c.phone ? `Phone: ${esc(c.phone)}` : "",
    c.address ? `Address: ${esc(c.address)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const collaterals =
    c.collaterals.length === 0
      ? `<p class="muted">No collaterals on record.</p>`
      : c.collaterals.map(collateralHtml).join("");

  return `<section class="customer">
    <h2>${index}. ${esc(c.name)}</h2>
    ${contact ? `<p class="contact">${contact}</p>` : ""}
    ${c.note ? `<p class="contact">Note: ${esc(c.note)}</p>` : ""}
    <p class="contact muted">Customer since ${formatDateIN(c.createdAt)} · ${
      c.collaterals.length
    } collateral(s)</p>
    ${collaterals}
  </section>`;
}

function ushinaHtml(data: BackupData): string {
  if (!data.ushinas || data.ushinas.length === 0) return "";
  const rows = data.ushinas
    .map((u) => {
      const isIn = u.direction === "IN";
      return `<tr>
        <td>${formatDateIN(u.date)}</td>
        <td>${esc(u.name)}</td>
        <td>${isIn ? "Received (In)" : "Given (Out)"}${
          u.eMoney > 0
            ? ` <span class="tag">E-Money ${formatINR(u.eMoney)}</span>`
            : ""
        }</td>
        <td class="num">${isIn ? "+" : "−"}${formatINR(u.amount)}</td>
        <td>${esc(u.note)}</td>
      </tr>`;
    })
    .join("");
  return `<section class="customer">
    <h2>Ushina — interest-free partner loans</h2>
    <p class="contact muted">${data.ushinas.length} entr${
      data.ushinas.length === 1 ? "y" : "ies"
    } · Given ${formatINR(data.totals.ushinaOut ?? 0)} · Received ${formatINR(
      data.totals.ushinaIn ?? 0
    )} · Outstanding ${formatINR(data.totals.ushinaTotal ?? 0)}</p>
    <table class="tbl">
      <thead><tr><th>Date</th><th>Partner</th><th>Direction</th><th class="num">Amount</th><th>Note</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>`;
}

export function buildReport(data: BackupData): string {
  const { totals } = data;
  const body = data.customers
    .map((c, i) => customerHtml(c, i + 1))
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>CRM MAYUR — Data Backup ${formatDateIN(data.generatedAt)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; color: #1f2937; margin: 0; padding: 32px; background: #f8fafc; }
  .page { max-width: 960px; margin: 0 auto; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  .sub { color: #6b7280; font-size: 13px; margin: 0 0 24px; }
  .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 32px; }
  .summary div { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 12px 14px; }
  .summary .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #9ca3af; }
  .summary .val { font-size: 18px; font-weight: 700; margin-top: 2px; }
  .customer { background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 20px 22px; margin-bottom: 20px; page-break-inside: avoid; }
  .customer h2 { font-size: 19px; margin: 0 0 4px; border-bottom: 2px solid #111827; padding-bottom: 8px; }
  .contact { font-size: 13px; color: #4b5563; margin: 4px 0; }
  .muted { color: #9ca3af; }
  .collateral { margin-top: 18px; padding: 14px 16px; background: #f9fafb; border: 1px solid #eef2f7; border-radius: 12px; page-break-inside: avoid; }
  .collateral h3 { font-size: 15px; margin: 0 0 10px; }
  .collateral h4 { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #6b7280; margin: 14px 0 6px; }
  .badge { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; vertical-align: middle; margin-left: 6px; }
  .badge.active { background: #dbeafe; color: #1d4ed8; }
  .badge.settled { background: #d1fae5; color: #047857; }
  .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 4px 18px; font-size: 13px; }
  .meta .k { color: #9ca3af; margin-right: 4px; }
  .tbl { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 4px; }
  .tbl th, .tbl td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #eef2f7; }
  .tbl th { font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: #9ca3af; }
  .tbl .num { text-align: right; white-space: nowrap; }
  .tag { display: inline-block; font-size: 10px; font-weight: 700; color: #0369a1; background: #e0f2fe; border-radius: 999px; padding: 1px 6px; margin-left: 4px; }
  @media print { body { background: #fff; padding: 0; } .customer, .collateral { border-color: #d1d5db; } }
</style>
</head>
<body>
<div class="page">
  <h1>CRM MAYUR — Data Backup</h1>
  <p class="sub">Generated ${dateTime(data.generatedAt)}</p>
  <div class="summary">
    <div><div class="lbl">Customers</div><div class="val">${totals.customers}</div></div>
    <div><div class="lbl">Collaterals</div><div class="val">${totals.collaterals}</div></div>
    <div><div class="lbl">Total Lent</div><div class="val">${formatINR(totals.totalLent)}</div></div>
    <div><div class="lbl">Outstanding</div><div class="val">${formatINR(totals.outstanding)}</div></div>
    <div><div class="lbl">Interest Collected</div><div class="val">${formatINR(totals.interestCollected)}</div></div>
    <div><div class="lbl">Principal Recovered</div><div class="val">${formatINR(totals.principalRecovered)}</div></div>
    <div><div class="lbl">Ushina Outstanding</div><div class="val">${formatINR(totals.ushinaTotal ?? 0)}</div></div>
  </div>
  ${
    data.customers.length === 0
      ? `<p class="muted">No customer records found.</p>`
      : body
  }
  ${ushinaHtml(data)}
</div>
</body>
</html>`;
}
