"use client";

import { useState } from "react";
import { fmtRate, meetsGoal, type Counts, type RateKey } from "@/lib/metrics";
import { PA_COLUMNS, PITCH_COLUMNS, PLAYER_PITCH_EXTRAS } from "./StatTable";

type ReportRow = { name: string; counts: Counts };
type Column = (typeof PITCH_COLUMNS)[number];

// Report columns: every pitch-level column plus Whiff % and SwStr %, then the PA-level
// columns without the batted-ball and contact ones.
const BATTED_BALL = new Set(["gbPct", "ldPct", "fbPct", "puPct", "softPct", "mediumPct", "hardPct"]);
const COLUMNS: Column[] = [
  ...PITCH_COLUMNS,
  ...PLAYER_PITCH_EXTRAS,
  ...PA_COLUMNS.filter((c) => !BATTED_BALL.has(c.id)),
];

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
      doc.text(`${subtitle} · Generated ${now.toLocaleDateString("en-US")}${sample ? " · SAMPLE DATA" : ""}`, margin, 51);

      // Sorted by All Lev. Win %, team row last.
      const sorted = [...rows].sort((a, b) => (b.counts.levWin ?? -Infinity) - (a.counts.levWin ?? -Infinity));
      const body = [...sorted, ...(team ? [team] : [])];

      autoTable(doc, {
        startY: 64,
        margin: { left: margin, right: margin },
        head: [["Pitcher", ...COLUMNS.map((c) => c.label)]],
        body: body.map((r) => [
          r.name,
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
      doc.setFontSize(7.5);
      doc.setTextColor(110);
      const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
      doc.setFillColor(...MET.fill);
      doc.rect(margin, y - 7, 9, 9, "F");
      doc.text("Goal met", margin + 13, y);
      doc.setFillColor(...NOT_MET.fill);
      doc.rect(margin + 60, y - 7, 9, 9, "F");
      doc.text("Goal not met", margin + 73, y);
      doc.text("Sorted by All Lev. Win %. Whiff % and SwStr % are not graded.", margin + 140, y);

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
