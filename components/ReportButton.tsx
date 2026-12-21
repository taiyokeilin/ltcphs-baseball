"use client";

import { useRef, useState } from "react";
import { fmtRate, meetsGoal, type Counts, type RateKey } from "@/lib/metrics";
import { PA_COLUMNS, PITCH_COLUMNS, PLAYER_PITCH_EXTRAS } from "./StatTable";

/** `last` / `first` come from the Player Lookup Table when the pitcher is in it. */
type ReportRow = { name: string; last?: string; first?: string; counts: Counts };

/** One choice in the "Which dates?" dialog: the full season or one Sunday–Saturday week. */
export type ReportOption = {
  id: string;
  label: string;
  subtitle: string;
  rows: ReportRow[];
  team?: ReportRow;
  /** End of the file name: "w20260301" for a week. Full season uses the download date. */
  fileTag?: string;
};
type Column = (typeof PITCH_COLUMNS)[number];

// Report columns: the pitch-level columns plus Whiff % and SwStr %, then K %, BB %, K-BB %,
// and Eff PA %.
const pick = (cols: Column[], id: string) => cols.find((c) => c.id === id)!;
const COLUMNS: Column[] = [
  ...PITCH_COLUMNS,
  ...PLAYER_PITCH_EXTRAS.filter((c) => c.id === "whiffPct" || c.id === "swStrPct"),
  ...["kPct", "bbPct", "kMinusBB", "efficientPct"].map((id) => pick(PA_COLUMNS, id)),
];

/** For now, everything after the first space in the name is the last name. */
/** Shorter headers in the PDF only. */
const PDF_LABELS: Record<string, string> = { preTwoKStrikePct: "Pre-2K S %" };

/** Fallback when a pitcher isn't in the lookup table: everything after the first space. */
const guessLastName = (name: string) => {
  const i = name.trim().indexOf(" ");
  return i < 0 ? name.trim() : name.trim().slice(i + 1).trim();
};

/**
 * Report names: the last name, or "Last, F." when another pitcher shares that last name, using as
 * many letters of the first name as it takes to tell them apart (e.g. "Smith, Jo." and "Smith, Ja.").
 * A first name used in full gets no period; identical names fall back to the full name.
 */
function reportNames(rows: ReportRow[], lastOf: (r: ReportRow) => string): Map<ReportRow, string> {
  const norm = (x: string) => x.trim().toLowerCase();
  const byLast = new Map<string, ReportRow[]>();
  for (const r of rows) byLast.set(norm(lastOf(r)), [...(byLast.get(norm(lastOf(r))) ?? []), r]);
  const out = new Map<ReportRow, string>();
  for (const group of byLast.values()) {
    if (group.length === 1) {
      out.set(group[0], lastOf(group[0]));
      continue;
    }
    for (const r of group) {
      const first = (r.first || r.name.trim().split(/\s+/)[0] || "").trim();
      const others = group.filter((o) => o !== r).map((o) => norm(o.first || o.name.trim().split(/\s+/)[0] || ""));
      let k = 1;
      while (k < first.length && others.some((o) => o.startsWith(norm(first.slice(0, k))))) k++;
      const unique = !others.includes(norm(first)); // an identical first name can't be told apart
      const initials = k >= first.length ? first : `${first.slice(0, k)}.`;
      out.set(r, first && unique ? `${lastOf(r)}, ${initials}` : r.name);
    }
  }
  return out;
}

// Goal met / not met
const MET: { fill: [number, number, number]; text: [number, number, number] } = { fill: [0x1c, 0x42, 0x20], text: [255, 255, 255] };
const NOT_MET: { fill: [number, number, number]; text: [number, number, number] } = { fill: [0xf0, 0xb3, 0x36], text: [0, 0, 0] };

const yyyymmdd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/**
 * Downloads the leaderboard as a one-table PDF (landscape letter), each rate with a target
 * colored goal met / not met. Built in the browser; nothing is uploaded.
 */
export default function ReportButton({ options, sample }: { options: ReportOption[]; sample: boolean }) {
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState(options[0]?.id ?? "season");
  const dialog = useRef<HTMLDialogElement>(null);

  const download = async () => {
    const option = options.find((o) => o.id === choice) ?? options[0];
    if (!option) return;
    const { rows, team, subtitle, fileTag } = option;
    setBusy(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
      const now = new Date();
      const margin = 22;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("Lane Tech Pitching Leaderboard", margin, 36);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(90);
      doc.text(`${subtitle}${sample ? " · SAMPLE DATA" : ""}`, margin, 51);

      // Alphabetical by last name (then first name), team row last.
      const last = (r: ReportRow) => r.last || guessLastName(r.name);
      const cmp = (x: string, y: string) => x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" });
      const sorted = [...rows].sort(
        (a, b) => cmp(last(a), last(b)) || cmp(a.first ?? "", b.first ?? "") || cmp(a.name, b.name),
      );
      const body = [...sorted, ...(team ? [team] : [])];
      const names = reportNames(rows, last);

      autoTable(doc, {
        startY: 64,
        margin: { left: margin, right: margin },
        head: [["Pitcher", ...COLUMNS.map((c) => PDF_LABELS[c.id] ?? c.label)]],
        body: body.map((r) => [
          r === team ? r.name : names.get(r) ?? last(r),
          ...COLUMNS.map((c) => {
            const v = c.value(r.counts);
            return c.rate ? fmtRate(v, 0) : String(v ?? ""); // whole percentages in the report
          }),
        ]),
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 7,
          cellPadding: { top: 4, bottom: 4, left: 2, right: 2 },
          halign: "center",
          valign: "middle",
          lineColor: [209, 213, 219],
          lineWidth: 0.5,
          textColor: 17,
          overflow: "linebreak",
        },
        headStyles: { fillColor: [255, 255, 255], textColor: 60, fontStyle: "bold", fontSize: 6.5 },
        columnStyles: { 0: { halign: "left", fontStyle: "bold", cellWidth: 62 } },
        // Thick black line above the Team row.
        didDrawCell: (data) => {
          if (data.section !== "body" || !team || body[data.row.index] !== team) return;
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.6);
          doc.line(data.cell.x, data.cell.y, data.cell.x + data.cell.width, data.cell.y);
        },
        didParseCell: (data) => {
          if (data.column.index === 0 && data.section === "head") data.cell.styles.halign = "left";
          if (data.section !== "body") return;
          const r = body[data.row.index];
          if (team && r === team) data.cell.styles.fontStyle = "bold";
          const col = COLUMNS[data.column.index - 1];
          if (!col?.rate || col.noShade) return;
          const met = meetsGoal(col.id as RateKey, col.value(r.counts));
          if (met === null) return;
          const look = met ? MET : NOT_MET;
          data.cell.styles.fillColor = look.fill;
          data.cell.styles.textColor = look.text;
        },
      });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(110);
      const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
      doc.text(`Generated ${now.toLocaleDateString("en-US")}`, margin, y);

      doc.save(`ltcphs_pitching_leaderboard_${fileTag ?? yyyymmdd(now)}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="report-button" onClick={() => dialog.current?.showModal()} disabled={busy}>
        {busy ? "Preparing…" : "Report"}
      </button>
      <dialog ref={dialog} className="report-dialog" aria-labelledby="report-dialog-title">
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            dialog.current?.close();
            download();
          }}
        >
          <h2 id="report-dialog-title">Which dates should the report cover?</h2>
          <div className="report-options">
            {options.map((o) => (
              <label key={o.id}>
                <input type="radio" name="range" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} />
                {o.label}
              </label>
            ))}
          </div>
          <div className="report-actions">
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button type="submit">Download PDF</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
