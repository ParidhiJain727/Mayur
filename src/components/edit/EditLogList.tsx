"use client";

import { useI18n } from "@/i18n/provider";
import { PencilIcon } from "@/components/Icons";

interface Row {
  id: string;
  entity: string;
  label: string;
  changes: { field: string; from: string; to: string }[];
  editedBy: string;
  createdAt: string;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function EditLogList({ rows }: { rows: Row[] }) {
  const { t } = useI18n();
  const field = (f: string) => {
    const k = `edit.fld.${f}`;
    const v = t(k);
    return v === k ? f : v;
  };
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-900 text-white">
          <PencilIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("edit.logTitle")}</h1>
          <p className="text-sm text-gray-500">{t("edit.logSub")}</p>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="card py-14 text-center font-semibold text-gray-500">{t("edit.logEmpty")}</div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="chip bg-gray-100 text-gray-600">{t(`edit.ent.${r.entity}`)}</span>
                  <span className="font-semibold">{r.label}</span>
                </div>
                <span className="text-xs text-gray-400">
                  {when(r.createdAt)} · {r.editedBy}
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {r.changes.map((c, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="w-36 shrink-0 text-gray-500">{field(c.field)}</span>
                    <span className="text-gray-400 line-through">{c.from}</span>
                    <span className="text-gray-400">→</span>
                    <span className="font-semibold">{c.to}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
