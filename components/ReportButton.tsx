"use client";

import { useState } from "react";
import { fmtRate, meetsGoal, type Counts, type RateKey } from "@/lib/metrics";
import { PA_COLUMNS, PITCH_COLUMNS, PLAYER_PITCH_EXTRAS } from "./StatTable";

/** `last` / `first` come from the Player Lookup Table when the pitcher is in it. */
type ReportRow = { name: string; last?: string; first?: string; counts: Counts };
type Column = (typeof PITCH_COLUMNS)[number];

// Report columns: the pitch-level columns plus Whiff % and SwStr %, then K %, BB %, K-BB %,
// and Eff PA %.
const pick = (cols: Column[], id: string) => cols.find((c) => c.id === id)!;
const COLUMNS: Column[] = [
  ...PITCH_COLUMNS,
  ...PLAYER_PITCH_EXTRAS,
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

// Goal met / not met
const MET: { fill: [number, number, number]; text: [number, number, number] } = { fill: [0x1c, 0x42, 0x20], text: [255, 255, 255] };
const NOT_MET: { fill: [number, number, number]; text: [number, number, number] } = { fill: [0xf0, 0xb3, 0x36], text: [0, 0, 0] };

const yyyymmdd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/**
 * Downloads the leaderboard as a one-table PDF (landscape letter), each rate with a target
 * colored goal met / not met. Built in the browser; nothing is uploaded.
 */
export default function ReportButton({
  rows,
  team,
  subtitle,
  sample,
}: {
  rows: ReportRow[];
  team?: ReportRow;
  subtitle: string;
  sample: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
      const now = new Date();
      const margin = 22;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("Lane Tech College Prep High School Pitching Leaderboard", margin, 36);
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

      autoTable(doc, {
        startY: 64,
        margin: { left: margin, right: margin },
        head: [["Pitcher", ...COLUMNS.map((c) => PDF_LABELS[c.id] ?? c.label)]],
        body: body.map((r) => [
          r === team ? r.name : last(r),
          ...COLUMNS.map((c) => {
            const v = c.value(r.counts);
            return c.rate ? fmtRate(v) : String(v ?? "");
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

      doc.save(`ltcphs_pitching_leaderboard_${yyyymmdd(now)}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className="report-button" onClick={download} disabled={busy}>
      {busy ? "Preparing…" : "Report"}
    </button>
  );
}
