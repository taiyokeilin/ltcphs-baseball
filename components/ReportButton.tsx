"use client";

import { useState } from "react";
import { fmtRate, shade, type Counts, type RateKey } from "@/lib/metrics";
import { PA_COLUMNS, PITCH_COLUMNS, PLAYER_PITCH_EXTRAS } from "./StatTable";

type ReportRow = { name: string; counts: Counts };
type Column = (typeof PITCH_COLUMNS)[number];

const yyyymmdd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

function rgb(css: string | undefined): [number, number, number] | undefined {
  const m = css?.match(/\d+/g);
  return m && m.length >= 3 ? [Number(m[0]), Number(m[1]), Number(m[2])] : undefined;
}

/**
 * Downloads the leaderboard as a PDF: the Pitch Level table (plus Whiff % and SwStr %) and the
 * Plate Appearance Level table, shaded like the site. Built in the browser; nothing is uploaded.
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
      const margin = 32;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("Lane Tech College Prep High School Pitching: Leaderboard", margin, 40);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(90);
      doc.text(
        `${subtitle} · Generated ${now.toLocaleDateString("en-US")}${sample ? " · SAMPLE DATA" : ""}`,
        margin,
        56,
      );

      const table = (title: string, columns: Column[], order: (a: ReportRow, b: ReportRow) => number, startY: number) => {
        const sorted = [...rows].sort(order);
        const body = [...sorted, ...(team ? [team] : [])];
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(17);
        doc.text(title, margin, startY);
        autoTable(doc, {
          startY: startY + 6,
          margin: { left: margin, right: margin },
          head: [["Pitcher", ...columns.map((c) => c.label)]],
          body: body.map((r) => [
            r.name,
            ...columns.map((c) => {
              const v = c.value(r.counts);
              return c.rate ? fmtRate(v) : String(v ?? "");
            }),
          ]),
          theme: "grid",
          styles: { font: "helvetica", fontSize: 7.5, cellPadding: 3, halign: "right", lineColor: [229, 231, 235], lineWidth: 0.5, textColor: 17 },
          headStyles: { fillColor: [255, 255, 255], textColor: 90, fontStyle: "bold", halign: "right", valign: "bottom" },
          columnStyles: { 0: { halign: "left", fontStyle: "bold", cellWidth: 82 } },
          didParseCell: (data) => {
            if (data.section === "head" && data.column.index === 0) data.cell.styles.halign = "left";
            if (data.section !== "body") return;
            const r = body[data.row.index];
            if (team && r === team) {
              data.cell.styles.fontStyle = "bold";
              data.cell.styles.fillColor = [249, 250, 251];
            }
            const col = columns[data.column.index - 1];
            if (col?.rate && !col.noShade) {
              const fill = rgb(shade(col.id as RateKey, r.counts));
              if (fill) data.cell.styles.fillColor = fill;
            }
          },
        });
        return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
      };

      const byRate = (key: keyof Counts) => (a: ReportRow, b: ReportRow) =>
        ((b.counts[key] as number | null) ?? -Infinity) - ((a.counts[key] as number | null) ?? -Infinity);

      const y = table("Pitch Level (sorted by All Lev. Win %)", [...PITCH_COLUMNS, ...PLAYER_PITCH_EXTRAS], byRate("levWin"), 80);
      table("Plate Appearance Level (sorted by K-BB %)", PA_COLUMNS, byRate("kMinusBB"), y + 26);

      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(120);
        doc.text(
          "Shading: white = target met, red = above target, blue = below; lighter = small sample (under 10 pitches or 5 PA). Whiff % and SwStr % unshaded.",
          margin,
          doc.internal.pageSize.getHeight() - 20,
        );
      }

      doc.save(`ltcphs_pitching_leadboard_${yyyymmdd(now)}.pdf`);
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
