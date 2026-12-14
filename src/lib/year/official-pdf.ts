import type { YearOverview } from "@/lib/year/overview";
import { YEAR_MONTHS } from "@/lib/year/overview";

export const PAGE_W = 595.28;
export const PAGE_H = 841.89;
export const BURGUNDY = "0.482 0.118 0.227";

function esc(value: string) {
  return value
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function money(amount: number) {
  const rounded = Math.round(amount * 100) / 100;
  return `$${rounded.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function text(font: "F1" | "F2" | "F3", size: number, x: number, y: number, value: string, color = "0 0 0") {
  return `BT\n${color} rg\n/${font} ${size} Tf\n1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm\n(${esc(value)}) Tj\nET\n`;
}

export function fill(color: string, x: number, y: number, w: number, h: number) {
  return `${color} rg\n${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re\nf\n`;
}

export function line(x1: number, y1: number, x2: number, y2: number) {
  return `0.48 0.12 0.23 RG\n0.8 w\n${x1.toFixed(2)} ${y1.toFixed(2)} m\n${x2.toFixed(2)} ${y2.toFixed(2)} l\nS\n`;
}

export function buildOfficialYearPdf(input: {
  overview: YearOverview;
  memberName: string;
  signerName: string;
  issuedOn: string;
}) {
  const { overview, memberName, signerName, issuedOn } = input;
  const person = overview.people[0];
  const totals = person?.totals ?? overview.totals;
  const months = person?.months ?? overview.months;
  const ref = `UT-${overview.year}-${(person?.id ?? "TEAM").slice(0, 8).toUpperCase()}`;
  const ops: string[] = [];

  ops.push(fill(BURGUNDY, 0, PAGE_H - 78, PAGE_W, 78));
  ops.push(fill("0.922 0.910 0.835", 0, PAGE_H - 86, PAGE_W, 8));
  ops.push(text("F2", 11, 40, PAGE_H - 32, "UNSTOPPABLE TEAM", "1 1 1"));
  ops.push(text("F2", 18, 40, PAGE_H - 54, "OFFICIAL YEAR RECORD", "1 1 1"));
  ops.push(text("F1", 9, 400, PAGE_H - 36, ref, "1 1 1"));
  ops.push(text("F1", 9, 400, PAGE_H - 52, `Issued ${issuedOn}`, "1 1 1"));

  ops.push(text("F1", 10, 40, 730, "This record is issued to"));
  ops.push(text("F2", 16, 40, 708, memberName));
  ops.push(text("F1", 10, 40, 688, `Calendar year ${overview.year}, counted from the date on each record.`));

  const cards: [string, string][] = [
    ["Messages", String(totals.messages)],
    ["Accounts", String(person?.accountsLive ?? overview.accountsLive)],
    ["5 stars", String(totals.stars)],
    ["Orders", String(totals.orders)],
    ["Pages", String(totals.pages)],
    ["Gigs", String(totals.gigs)],
    ["Money", money(totals.moneyUsd)],
  ];
  cards.forEach((card, index) => {
    const x = 40 + (index % 4) * 135;
    const y = index < 4 ? 620 : 568;
    ops.push(fill("0.965 0.910 0.925", x, y, 125, 42));
    ops.push(text("F1", 8, x + 8, y + 26, card[0], BURGUNDY));
    ops.push(text("F2", 12, x + 8, y + 10, card[1]));
  });

  let y = 540;
  ops.push(text("F2", 9, 40, y, "Month", BURGUNDY));
  const heads = ["Msg", "Accts", "Stars", "Orders", "Emails", "Pages", "Gigs", "Money"];
  heads.forEach((head, index) => {
    ops.push(text("F2", 7, 108 + index * 56, y, head, BURGUNDY));
  });
  y -= 8;
  ops.push(line(40, y, 555, y));
  y -= 16;

  YEAR_MONTHS.forEach((label, index) => {
    const month = months[index];
    if (index % 2 === 0) ops.push(fill("0.980 0.973 0.968", 36, y - 4, 520, 16));
    ops.push(text("F2", 9, 40, y, label));
    const values = [
      String(month?.messages ?? 0),
      String(month?.accounts ?? 0),
      String(month?.stars ?? 0),
      String(month?.orders ?? 0),
      String(month?.emails ?? 0),
      String(month?.pages ?? 0),
      String(month?.gigs ?? 0),
      money(month?.moneyUsd ?? 0),
    ];
    values.forEach((value, col) => {
      ops.push(text("F1", 7, 108 + col * 56, y, value));
    });
    y -= 16;
  });

  ops.push(line(40, y + 6, 555, y + 6));
  y -= 8;
  ops.push(text("F2", 9, 40, y, "Year"));
  const yearValues = [
    String(totals.messages),
    String(totals.accounts),
    String(totals.stars),
    String(totals.orders),
    String(totals.emails),
    String(totals.pages),
    String(totals.gigs),
    money(totals.moneyUsd),
  ];
  yearValues.forEach((value, col) => {
    ops.push(text("F2", 7, 108 + col * 56, y, value));
  });

  ops.push(text("F1", 9, 40, 168, "Authorised and signed for UNSTOPPABLE TEAM"));
  ops.push(text("F3", 16, 40, 142, signerName, BURGUNDY));
  ops.push(line(40, 132, 240, 132));
  ops.push(text("F2", 9, 40, 116, signerName));
  ops.push(text("F1", 8, 40, 102, "Super Admin"));
  ops.push(text("F1", 8, 40, 72, "This is an official record. The signature above is the Super Admin by default."));
  ops.push(text("F1", 8, 40, 48, "UNSTOPPABLE TEAM  ·  Africa/Lagos"));

  return encodePdf([ops.join("")]);
}

export function encodePdf(pages: string[]) {
  const streams = pages.map((stream) => (stream.endsWith("\n") ? stream : `${stream}\n`));
  const fontStart = 3;
  const pageObjectStart = 6;
  const kids = streams.map((_, index) => `${pageObjectStart + index * 2} 0 R`).join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${kids}] /Count ${streams.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>",
  ];
  streams.forEach((body, index) => {
    const contentId = pageObjectStart + index * 2 + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontStart} 0 R /F2 ${fontStart + 1} 0 R /F3 ${fontStart + 2} 0 R >> >> >>`
    );
    objects.push(`<< /Length ${body.length} >>\nstream\n${body}endstream`);
  });

  let out = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(out.length);
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n`;
  out += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}
