/**
 * Market Briefing → DOCX generator
 *
 * Usage:
 *   node generate_report.js <output.docx> [data.json]
 *
 * data.json schema (optional — falls back to demo data):
 * {
 *   "title": "한국·미국 증시 시황 리포트",
 *   "subtitle": "주도 종목·테마 중심 분석",
 *   "asOfDate": "2026-05-01",
 *   "summary": "한 줄 요약 ...",
 *   "korea": {
 *     "indices": [{ "name": "코스피", "close": "6,598.87", "change": "▼ 1.38%", "note": "..." }, ...],
 *     "themes": [{ "name": "전력기기", "narrative": "...", "stocks": [{ "name": "산일전기", "change": "+20.36%", "note": "..." }, ...] }, ...],
 *     "weakSectors": ["건설주: ...", "자동차: ...", ...]
 *   },
 *   "us": {
 *     "indices": [...],
 *     "bigtech": [{ "name": "Microsoft", "revenue": "$828.9억 (+18%)", "eps": "$4.27", "cloud": "Azure +40%" }, ...],
 *     "themes": [...]
 *   },
 *   "macro": ["브렌트유 ...", "FOMC ...", ...],
 *   "sources": [{ "label": "한국경제 메인", "url": "https://www.hankyung.com/" }, ...]
 * }
 */

const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, LevelFormat, ExternalHyperlink,
  HeadingLevel, BorderStyle, WidthType, ShadingType, PageNumber
} = require('docx');

// ---------- Theme tokens ----------
const COLOR_PRIMARY = "1F4E79";
const COLOR_GREEN = "00643C";
const COLOR_RED = "C00000";
const COLOR_GRAY = "595959";
const COLOR_LIGHT = "D9E2F3";

const border = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const cellBorders = { top: border, bottom: border, left: border, right: border };
const TABLE_WIDTH = 9360;

// ---------- Helpers ----------
function colorFor(change) {
  if (!change) return "000000";
  if (/▲|\+/.test(change)) return COLOR_GREEN;
  if (/▼|-/.test(change)) return COLOR_RED;
  return "000000";
}

function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120, line: 320 },
    ...opts,
    children: [new TextRun({ text, ...(opts.run || {}) })]
  });
}

function bullet(runs, level = 0) {
  return new Paragraph({
    numbering: { reference: "bullets", level },
    spacing: { after: 80, line: 300 },
    children: Array.isArray(runs) ? runs : [new TextRun({ text: runs })]
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 180 },
    children: [new TextRun({ text, bold: true, size: 32, color: COLOR_PRIMARY })]
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 140 },
    children: [new TextRun({ text, bold: true, size: 26, color: COLOR_PRIMARY })]
  });
}

function divider() {
  return new Paragraph({
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: COLOR_PRIMARY, space: 1 } },
    spacing: { after: 200 },
    children: []
  });
}

function makeCell(text, opts = {}) {
  const { width, bold = false, fill, color, align = AlignmentType.LEFT } = opts;
  return new TableCell({
    borders: cellBorders,
    width: { size: width, type: WidthType.DXA },
    shading: fill ? { fill, type: ShadingType.CLEAR } : undefined,
    margins: { top: 100, bottom: 100, left: 140, right: 140 },
    children: [new Paragraph({
      alignment: align,
      children: [new TextRun({ text, bold, color: color || "000000", size: 22 })]
    })]
  });
}

function indexTable(rows) {
  return new Table({
    width: { size: TABLE_WIDTH, type: WidthType.DXA },
    columnWidths: [2400, 2400, 2280, 2280],
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell("구분", { width: 2400, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
          makeCell("종가", { width: 2400, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
          makeCell("등락률", { width: 2280, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
          makeCell("특이사항", { width: 2280, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
        ]
      }),
      ...rows.map(r => new TableRow({
        children: [
          makeCell(r.name || "", { width: 2400, bold: true }),
          makeCell(r.close || "—", { width: 2400, align: AlignmentType.CENTER }),
          makeCell(r.change || "—", { width: 2280, color: colorFor(r.change), bold: true, align: AlignmentType.CENTER }),
          makeCell(r.note || "", { width: 2280 }),
        ]
      }))
    ]
  });
}

function bigtechTable(rows) {
  return new Table({
    width: { size: TABLE_WIDTH, type: WidthType.DXA },
    columnWidths: [1800, 2400, 1800, 3360],
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell("기업", { width: 1800, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
          makeCell("매출", { width: 2400, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
          makeCell("EPS", { width: 1800, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
          makeCell("클라우드/코멘트", { width: 3360, bold: true, fill: COLOR_LIGHT, align: AlignmentType.CENTER }),
        ]
      }),
      ...rows.map(r => new TableRow({
        children: [
          makeCell(r.name || "", { width: 1800, bold: true }),
          makeCell(r.revenue || "—", { width: 2400, align: AlignmentType.CENTER }),
          makeCell(r.eps || "—", { width: 1800, align: AlignmentType.CENTER }),
          makeCell(r.cloud || "", { width: 3360, color: COLOR_GREEN, bold: true }),
        ]
      }))
    ]
  });
}

// ---------- Load data ----------
const outputPath = process.argv[2] || "market_report.docx";
const dataPath = process.argv[3];

let data = null;
if (dataPath && fs.existsSync(dataPath)) {
  data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
} else {
  // Fallback demo data
  data = {
    title: "한국·미국 증시 시황 리포트",
    subtitle: "주도 종목·테마 중심 분석",
    asOfDate: new Date().toISOString().slice(0, 10),
    summary: "데이터를 주입하지 않은 상태에서 생성된 데모 리포트입니다. data.json을 함께 전달하세요.",
    korea: { indices: [], themes: [], weakSectors: [] },
    us: { indices: [], bigtech: [], themes: [] },
    macro: [],
    sources: []
  };
}

// ---------- Build document ----------
const children = [];

// Title block
children.push(new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { after: 120 },
  children: [new TextRun({ text: data.title, bold: true, size: 44, color: COLOR_PRIMARY })]
}));
if (data.subtitle) {
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: data.subtitle, size: 24, color: COLOR_GRAY })]
  }));
}
children.push(new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { after: 240 },
  children: [new TextRun({ text: `작성일: ${data.asOfDate}  |  자료: 한국경제, 네이버 뉴스`, size: 20, color: COLOR_GRAY, italics: true })]
}));
children.push(divider());

// Executive summary
children.push(h1("핵심 요약"));
children.push(p(data.summary || ""));

// Korea
children.push(h1("1. 한국 증시"));
if (data.korea.indices.length) {
  children.push(h2("지수 동향"));
  children.push(indexTable(data.korea.indices));
  children.push(new Paragraph({ children: [], spacing: { after: 200 } }));
}
(data.korea.themes || []).forEach((t, i) => {
  children.push(h2(`주도 테마 ${i + 1} — ${t.name}`));
  if (t.narrative) children.push(p(t.narrative));
  (t.stocks || []).forEach(s => {
    children.push(bullet([
      new TextRun({ text: `${s.name} `, bold: true }),
      new TextRun({ text: s.change || "", color: colorFor(s.change), bold: true }),
      ...(s.note ? [new TextRun({ text: ` — ${s.note}` })] : [])
    ]));
  });
});
if ((data.korea.weakSectors || []).length) {
  children.push(h2("약세 섹터"));
  data.korea.weakSectors.forEach(s => children.push(bullet(s)));
}

// US
children.push(h1("2. 미국 증시"));
if (data.us.indices.length) {
  children.push(h2("지수 동향"));
  children.push(indexTable(data.us.indices));
  children.push(new Paragraph({ children: [], spacing: { after: 200 } }));
}
if ((data.us.bigtech || []).length) {
  children.push(h2("빅테크 실적"));
  children.push(bigtechTable(data.us.bigtech));
  children.push(new Paragraph({ children: [], spacing: { after: 200 } }));
}
(data.us.themes || []).forEach((t, i) => {
  children.push(h2(`주도 테마 ${i + 1} — ${t.name}`));
  if (t.narrative) children.push(p(t.narrative));
  (t.stocks || []).forEach(s => {
    children.push(bullet([
      new TextRun({ text: `${s.name} `, bold: true }),
      new TextRun({ text: s.change || "", color: colorFor(s.change), bold: true }),
      ...(s.note ? [new TextRun({ text: ` — ${s.note}` })] : [])
    ]));
  });
});

// Macro
if ((data.macro || []).length) {
  children.push(h1("3. 매크로·통합 인사이트"));
  data.macro.forEach(m => children.push(bullet(m)));
}

// Sources
if ((data.sources || []).length) {
  children.push(h1("출처"));
  data.sources.forEach(s => {
    children.push(new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({ text: "• " }),
        new ExternalHyperlink({
          children: [new TextRun({ text: s.label || s.url, style: "Hyperlink", color: "0563C1", underline: {} })],
          link: s.url
        })
      ]
    }));
  });
}

// ---------- Document ----------
const doc = new Document({
  creator: "Claude (market-briefing skill)",
  title: data.title,
  styles: {
    default: { document: { run: { font: "Malgun Gothic", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 32, bold: true, font: "Malgun Gothic", color: COLOR_PRIMARY },
        paragraph: { spacing: { before: 360, after: 180 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 26, bold: true, font: "Malgun Gothic", color: COLOR_PRIMARY },
        paragraph: { spacing: { before: 280, after: 140 }, outlineLevel: 1 } },
    ]
  },
  numbering: {
    config: [{
      reference: "bullets",
      levels: [
        { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } } },
        { level: 1, format: LevelFormat.BULLET, text: "◦", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 1440, hanging: 360 } } } },
      ]
    }]
  },
  sections: [{
    properties: {
      page: {
        size: { width: 12240, height: 15840 },
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
      }
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: data.title, color: COLOR_GRAY, size: 18 })]
        })]
      })
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "Page ", color: COLOR_GRAY, size: 18 }),
            new TextRun({ children: [PageNumber.CURRENT], color: COLOR_GRAY, size: 18 }),
            new TextRun({ text: " / ", color: COLOR_GRAY, size: 18 }),
            new TextRun({ children: [PageNumber.TOTAL_PAGES], color: COLOR_GRAY, size: 18 }),
          ]
        })]
      })
    },
    children
  }]
});

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync(outputPath, buffer);
  console.log(`DOCX created: ${path.resolve(outputPath)}`);
});
