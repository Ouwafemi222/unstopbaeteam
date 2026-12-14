import type { YearOverview, YearPerson } from "@/lib/year/overview";
import { YEAR_MONTHS } from "@/lib/year/overview";
import { BURGUNDY, PAGE_H, PAGE_W, encodePdf, fill, line, money, text } from "@/lib/year/official-pdf";

function clip(value: string, max = 26) {
  const clean = value.replace(/[^\x20-\x7E]/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 3)}...` : clean;
}

function header(ops: string[], title: string, issuedOn: string, pageLabel: string) {
  ops.push(fill(BURGUNDY, 0, PAGE_H - 78, PAGE_W, 78));
  ops.push(fill("0.922 0.910 0.835", 0, PAGE_H - 86, PAGE_W, 8));
  ops.push(text("F2", 11, 40, PAGE_H - 32, "UNSTOPPABLE TEAM", "1 1 1"));
  ops.push(text("F2", 16, 40, PAGE_H - 54, title, "1 1 1"));
  ops.push(text("F1", 9, 400, PAGE_H - 36, pageLabel, "1 1 1"));
  ops.push(text("F1", 9, 400, PAGE_H - 52, `Issued ${issuedOn}`, "1 1 1"));
}

function footer(ops: string[], signerName: string) {
  ops.push(text("F1", 9, 40, 78, "Authorised and signed for UNSTOPPABLE TEAM"));
  ops.push(text("F3", 14, 40, 58, signerName, BURGUNDY));
  ops.push(text("F1", 8, 280, 58, "Super Admin  ·  One summary for the whole team"));
}

const MEMBER_HEADS = ["Msg", "Accts", "Stars", "Orders", "Pages", "Gigs", "Money"];

function memberLine(ops: string[], y: number, person: YearPerson) {
  const name = clip(person.preferredName || person.fullName);
  ops.push(text("F1", 8, 40, y, name));
  const values = [
    String(person.totals.messages),
    String(person.accountsLive),
    String(person.totals.stars),
    String(person.totals.orders),
    String(person.totals.pages),
    String(person.totals.gigs),
    money(person.totals.moneyUsd),
  ];
  values.forEach((value, index) => {
    ops.push(text("F1", 8, 190 + index * 52, y, value));
  });
}

export function buildTeamYearPdf(input: { overview: YearOverview; signerName: string; issuedOn: string }) {
  const { overview, signerName, issuedOn } = input;
  const totals = overview.totals;
  const pages: string[] = [];

  const cover: string[] = [];
  header(cover, "TEAM YEAR SUMMARY", issuedOn, `Year ${overview.year}`);
  cover.push(text("F1", 10, 40, 730, "This summary covers every active team member."));
  cover.push(text("F2", 14, 40, 708, `Calendar year ${overview.year}`));
  cover.push(
    text(
      "F1",
      9,
      40,
      690,
      "Pages, gigs, and recorded income sit in the month they belong to, then add to the orders saved on this site."
    )
  );

  const cards: [string, string][] = [
    ["Messages", String(totals.messages)],
    ["Accounts", String(overview.accountsLive)],
    ["5 stars", String(totals.stars)],
    ["Orders", String(totals.orders)],
    ["Pages", String(totals.pages)],
    ["Gigs", String(totals.gigs)],
    ["Money", money(totals.moneyUsd)],
  ];
  cards.forEach((card, index) => {
    const x = 40 + (index % 4) * 135;
    const y = index < 4 ? 620 : 568;
    cover.push(fill("0.965 0.910 0.925", x, y, 125, 42));
    cover.push(text("F1", 8, x + 8, y + 26, card[0], BURGUNDY));
    cover.push(text("F2", 11, x + 8, y + 10, card[1]));
  });

  let y = 540;
  cover.push(text("F2", 8, 40, y, "Month", BURGUNDY));
  const heads = ["Msg", "Accts", "Stars", "Orders", "Pages", "Gigs", "Money"];
  heads.forEach((head, index) => {
    cover.push(text("F2", 7, 120 + index * 60, y, head, BURGUNDY));
  });
  y -= 8;
  cover.push(line(40, y, 555, y));
  y -= 16;
  YEAR_MONTHS.forEach((label, index) => {
    const month = overview.months[index];
    if (index % 2 === 0) cover.push(fill("0.980 0.973 0.968", 36, y - 4, 520, 16));
    cover.push(text("F2", 8, 40, y, label));
    const values = [
      String(month?.messages ?? 0),
      String(month?.accounts ?? 0),
      String(month?.stars ?? 0),
      String(month?.orders ?? 0),
      String(month?.pages ?? 0),
      String(month?.gigs ?? 0),
      money(month?.moneyUsd ?? 0),
    ];
    values.forEach((value, col) => {
      cover.push(text("F1", 7, 120 + col * 60, y, value));
    });
    y -= 16;
  });
  cover.push(line(40, y + 6, 555, y + 6));
  y -= 8;
  cover.push(text("F2", 8, 40, y, "Year"));
  [
    String(totals.messages),
    String(totals.accounts),
    String(totals.stars),
    String(totals.orders),
    String(totals.pages),
    String(totals.gigs),
    money(totals.moneyUsd),
  ].forEach((value, col) => {
    cover.push(text("F2", 7, 120 + col * 60, y, value));
  });
  footer(cover, signerName);
  pages.push(cover.join(""));

  const people = overview.people;
  const perPage = 28;
  const chunks: YearPerson[][] = [];
  for (let start = 0; start < people.length; start += perPage) {
    chunks.push(people.slice(start, start + perPage));
  }
  if (chunks.length === 0) chunks.push([]);

  chunks.forEach((chunk, index) => {
    const ops: string[] = [];
    header(ops, "TEAM YEAR SUMMARY", issuedOn, `Members ${index + 1} of ${chunks.length}`);
    ops.push(text("F2", 12, 40, 730, "Each team member"));
    let rowY = 700;
    ops.push(text("F2", 8, 40, rowY, "Name", BURGUNDY));
    MEMBER_HEADS.forEach((head, col) => {
      ops.push(text("F2", 8, 190 + col * 52, rowY, head, BURGUNDY));
    });
    rowY -= 8;
    ops.push(line(40, rowY, 555, rowY));
    rowY -= 16;
    chunk.forEach((person, row) => {
      if (row % 2 === 0) ops.push(fill("0.980 0.973 0.968", 36, rowY - 4, 520, 16));
      memberLine(ops, rowY, person);
      rowY -= 18;
    });
    footer(ops, signerName);
    pages.push(ops.join(""));
  });

  return encodePdf(pages);
}
