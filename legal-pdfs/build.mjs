// One-off generator: turns each .md in ./source into a clean A4 PDF in ./
// using pdf-lib (already a Bedly dep). Renders headings (#/##/###),
// paragraphs with wrapping, bullet lists, simple tables, and section
// dividers (---). Not a full markdown renderer — kept minimal so we
// can ship four lawyer-ready PDFs without adding dependencies.

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC_DIR = join(__dirname, "source");
const OUT_DIR = __dirname;

// A4 in pt
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 56;            // margin
const CONTENT_W = PAGE_W - 2 * M;

const C_BLACK = rgb(0.05, 0.05, 0.05);
const C_GRAY = rgb(0.35, 0.35, 0.35);
const C_RULE = rgb(0.85, 0.85, 0.85);
const C_TABLE_HDR = rgb(0.95, 0.95, 0.95);

function sanitize(s) {
  // pdf-lib's StandardFonts can't encode some Unicode — keep ASCII-safe.
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/–|—/g, "-")
    .replace(/…/g, "...")
    .replace(/ /g, " ")
    .replace(/→/g, "->")
    .replace(/€/g, "EUR ");
}

function wrap(text, font, size, maxW) {
  const words = sanitize(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const probe = cur ? cur + " " + w : w;
    if (font.widthOfTextAtSize(probe, size) <= maxW) {
      cur = probe;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function parseTable(blockLines) {
  // Markdown-ish table: rows are |a|b|c|, separator row is |-|-|-|.
  const rows = blockLines
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|"))
    .map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  if (rows.length < 2) return null;
  const header = rows[0];
  const body = rows.slice(1).filter((r) => !r.every((c) => /^[-:]+$/.test(c)));
  return { header, body };
}

async function renderDoc(text, outPath) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(basename(outPath, ".pdf"));
  pdf.setProducer("Bedly internal generator");

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdf.embedFont(StandardFonts.HelveticaOblique);

  let page = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - M;

  function ensure(space) {
    if (y - space < M) {
      page = pdf.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - M;
    }
  }

  function drawText(line, opts) {
    const { size = 11, bold = false, italic = false, color = C_BLACK, indent = 0 } = opts || {};
    const f = bold ? fontBold : italic ? fontItalic : font;
    const lines = wrap(line, f, size, CONTENT_W - indent);
    for (const l of lines) {
      ensure(size + 2);
      page.drawText(l, { x: M + indent, y: y - size, size, font: f, color });
      y -= size + 4;
    }
  }

  function spacer(h) {
    y -= h;
  }

  function drawRule() {
    ensure(8);
    page.drawLine({
      start: { x: M, y: y - 4 },
      end: { x: PAGE_W - M, y: y - 4 },
      thickness: 0.5,
      color: C_RULE,
    });
    y -= 12;
  }

  function drawTable(table) {
    if (!table) return;
    const { header, body } = table;
    const cols = header.length;
    const colW = CONTENT_W / cols;
    const rowH = 18;
    const cellPad = 6;
    const fontSize = 9.5;

    // Header background
    ensure(rowH);
    page.drawRectangle({
      x: M, y: y - rowH, width: CONTENT_W, height: rowH,
      color: C_TABLE_HDR,
    });
    header.forEach((h, i) => {
      const cellLines = wrap(h, fontBold, fontSize, colW - 2 * cellPad);
      cellLines.forEach((cl, idx) => {
        page.drawText(cl, {
          x: M + i * colW + cellPad,
          y: y - fontSize - 4 - idx * (fontSize + 2),
          size: fontSize, font: fontBold, color: C_BLACK,
        });
      });
    });
    y -= rowH;

    // Body rows
    for (const row of body) {
      // pre-compute lines per cell to determine row height
      const cellsLines = row.map((c, i) =>
        wrap(c, font, fontSize, colW - 2 * cellPad)
      );
      const maxLines = Math.max(1, ...cellsLines.map((l) => l.length));
      const dynRowH = Math.max(rowH, maxLines * (fontSize + 2) + 6);
      ensure(dynRowH);
      page.drawLine({
        start: { x: M, y: y }, end: { x: PAGE_W - M, y: y },
        thickness: 0.3, color: C_RULE,
      });
      cellsLines.forEach((lines, i) => {
        lines.forEach((l, idx) => {
          page.drawText(l, {
            x: M + i * colW + cellPad,
            y: y - fontSize - 4 - idx * (fontSize + 2),
            size: fontSize, font, color: C_BLACK,
          });
        });
      });
      y -= dynRowH;
    }
    page.drawLine({
      start: { x: M, y: y }, end: { x: PAGE_W - M, y: y },
      thickness: 0.3, color: C_RULE,
    });
    spacer(8);
  }

  // ── Parse & render ──────────────────────────────────────────────────────
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) { spacer(6); i++; continue; }

    if (line.startsWith("# ")) {
      ensure(28);
      drawText(line.slice(2), { size: 22, bold: true });
      spacer(6);
      i++; continue;
    }
    if (line.startsWith("## ")) {
      spacer(6);
      ensure(20);
      drawText(line.slice(3), { size: 15, bold: true });
      spacer(2);
      i++; continue;
    }
    if (line.startsWith("### ")) {
      spacer(4);
      ensure(16);
      drawText(line.slice(4), { size: 12, bold: true });
      i++; continue;
    }
    if (line === "---") {
      drawRule();
      i++; continue;
    }
    if (line.startsWith("- ")) {
      // Collect contiguous bullets
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        ensure(14);
        page.drawText(".", { x: M + 4, y: y - 11, size: 16, font: fontBold, color: C_GRAY });
        drawText(lines[i].trim().slice(2), { indent: 16 });
        i++;
      }
      spacer(2);
      continue;
    }
    if (line.startsWith("|")) {
      // Collect table block
      const block = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        block.push(lines[i]); i++;
      }
      drawTable(parseTable(block));
      continue;
    }
    // Paragraph (may be multi-line; gather until blank/special)
    const para = [line];
    i++;
    while (i < lines.length) {
      const nx = lines[i].trim();
      if (!nx) break;
      if (/^(#{1,3} |---|- |\|)/.test(nx)) break;
      para.push(nx);
      i++;
    }
    drawText(para.join(" "), {});
    spacer(4);
  }

  // Footer on every page (page number + brand)
  const pages = pdf.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`Bedly - draft for legal review`, {
      x: M, y: 24, size: 9, font: fontItalic, color: C_GRAY,
    });
    p.drawText(`${idx + 1} / ${pages.length}`, {
      x: PAGE_W - M - 30, y: 24, size: 9, font, color: C_GRAY,
    });
  });

  const bytes = await pdf.save();
  writeFileSync(outPath, bytes);
  console.log(`  wrote ${outPath} (${pages.length} pages)`);
}

const files = readdirSync(SRC_DIR)
  .filter((f) => f.endsWith(".md"))
  .sort();

for (const f of files) {
  const md = readFileSync(join(SRC_DIR, f), "utf8");
  const out = join(OUT_DIR, f.replace(/\.md$/, ".pdf"));
  await renderDoc(md, out);
}

console.log(`\nDone. ${files.length} PDFs in ${OUT_DIR}/`);
