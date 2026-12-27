// The replies as files: a PDF to print, an Excel workbook to work in, and a plain CSV for other programs.
import { el } from './util.js';

const INK = { wine: '2B0509', burgundy: '4F0C16', ivory: 'F7F2E6', paper: 'FDFAF2', line: 'D9CDBB', champagne: 'ECDFC6', olive: '454F2D', wait: '8A6D2F' };
const REPLY = { Coming: INK.olive, 'Can’t come': 'A3142E', Waiting: INK.wait };
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const names = cfg => `${cfg.couple.first} & ${cfg.couple.second}`;
const file = (cfg, end) => `${cfg.couple.first}-${cfg.couple.second}-replies-${new Date().toLocaleDateString('en-CA')}.${end}`;
const count = (rows, reply) => rows.filter(r => r.reply === reply).length;

export function save(blob, name) {
  const url = URL.createObjectURL(blob);
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
// The logo in one flat colour, as a picture both kinds of file can hold.
async function logo(cfg, color, size = 360) {
  const img = new Image(); img.src = cfg.logo || 'img/monogram.svg';
  try { await img.decode(); } catch { return null; }
  const c = el('canvas', { width: String(size), height: String(size) }), g = c.getContext('2d'), k = size / Math.max(img.naturalWidth, img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#' + color; g.fillRect(0, 0, size, size);
  return c;
}

// ---- CSV: only the table, in a form that Excel, Sheets and Numbers all open with the accents right
export async function csv({ cfg, cols, rows }) {
  // A cell that starts like a formula is kept as text.
  const cell = v => { const t = String(v ?? '').replace(/\s*[\r\n]+\s*/g, ' '); return `"${(/^[=+\-@\t]/.test(t) ? "'" + t : t).replaceAll('"', '""')}"`; };
  const text = [cols.map(c => c[1]), ...rows.map(r => cols.map(([k]) => r[k]))].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
  return save(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), file(cfg, 'csv'));
}

// ---- Excel: an .xlsx file is a zip of small XML files
const crcs = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const parts = [], index = []; let at = 0;
  for (const [name, body] of files) {
    const n = new TextEncoder().encode(name), b = typeof body === 'string' ? new TextEncoder().encode(body) : body;
    const head = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [4, 0], [6, 0], [8, 0x21]].forEach(([o, v]) => head.setUint16(o, v, true));       // version, UTF-8 names, stored, time, date
    head.setUint32(10, crc(b), true); head.setUint32(14, b.length, true); head.setUint32(18, b.length, true); head.setUint16(22, n.length, true); head.setUint16(24, 0, true);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), head.buffer, n, b);
    const tail = new DataView(new ArrayBuffer(14)); tail.setUint32(10, at, true);
    index.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), head.buffer, tail.buffer, n);
    at += 30 + n.length + b.length;
  }
  const size = index.reduce((s, x) => s + (x.byteLength ?? x.length), 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const esc = v => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const letter = n => (n > 25 ? letter(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);

export async function xlsx({ cfg, cols, rows, invitations, note }) {
  const mark = await logo(cfg, INK.ivory), png = mark && new Uint8Array(await (await new Promise(done => mark.toBlob(done))).arrayBuffer());
  // Fonts, fills and borders are numbered; a cell names its style by position in the last list.
  const font = (size, color, more = '') => `<font>${more}<sz val="${size}"/><color rgb="FF${color}"/><name val="Georgia"/><family val="1"/></font>`;
  const FONTS = [font(11, INK.wine), font(24, INK.ivory), font(11, INK.champagne), font(11, INK.ivory, '<b/>'), font(11, INK.wine, '<b/>'), ...Object.values(REPLY).map(c => font(11, c, '<b/>')), font(16, INK.burgundy), font(10, '7A6A5E')];
  const FILLS = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', ...[INK.burgundy, INK.wine, INK.paper, INK.ivory].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`)];
  const xf = (f, fill, border = 0, h = '', v = 'center', wrap = 0) => `<xf numFmtId="0" fontId="${f}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="${v}"${h && ` horizontal="${h}"`}${wrap ? ' wrapText="1"' : ''}/></xf>`;
  const XFS = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>', xf(1, 2), xf(2, 2), xf(3, 3, 0, 'left', 'center', 1),
    ...[4, 5].flatMap(fill => [xf(0, fill, 1, 'left', 'top', 1), xf(4, fill, 1, 'left', 'top', 1), ...[5, 6, 7].map(f => xf(f, fill, 1, 'left', 'top'))]),   // 4 to 8, then 9 to 13
    xf(8, 0), xf(9, 0), xf(0, 4, 1, 'left'), xf(4, 4, 1, 'right')];                                                                      // 14 heading, 15 small, 16 label, 17 number
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${FONTS.length}">${FONTS.join('')}</fonts><fills count="${FILLS.length}">${FILLS.join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF${INK.line}"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${XFS.length}">${XFS.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const c = (col, row, v, s) => v === '' || v == null ? `<c r="${letter(col)}${row}" s="${s}"/>` : typeof v === 'number' ? `<c r="${letter(col)}${row}" s="${s}"><v>${v}</v></c>` : `<c r="${letter(col)}${row}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  const row = (n, height, cells) => `<row r="${n}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells.join('')}</row>`;
  const W = Math.max(cols.length, 5), band = (n, h, text, s) => row(n, h, Array.from({ length: W }, (_, i) => c(i, n, i === 1 ? text : '', s)));
  const width = ([k, t]) => Math.min(40, Math.max(k === 'name' ? 26 : 15, t.length * .62 + 7, ...rows.map(r => Math.min(40, String(r[k] ?? '').length * 1.1 + 3))));
  const sheet = (view, body, more = '') => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><tabColor rgb="FF${INK.burgundy}"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">${view}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/>${body}${more}</worksheet>`;
  const HEAD = 4, last = HEAD + rows.length, kinds = Object.keys(REPLY);
  const widths = cols.map(width);
  const list = sheet(`<pane ySplit="${HEAD}" topLeftCell="A${HEAD + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${HEAD + 1}"/>`,
    `<cols>${Array.from({ length: W }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${(widths[i] || 15).toFixed(1)}" customWidth="1"/>`).join('')}</cols><sheetData>${band(1, 46, names(cfg), 1)}${band(2, 20, `Guest replies, ${cfg.dateText}`, 2)}${band(3, 26, `${note}. Made on ${today()}`, 2)}${row(HEAD, 32, cols.map((x, i) => c(i, HEAD, x[1], 3)))}${
      rows.map((r, n) => {
        const o = 4 + (n % 2) * 5, lines = Math.max(...cols.map(([k], i) => Math.ceil(String(r[k] ?? '').length * 1.12 / widths[i])), 1);
        return row(HEAD + 1 + n, 8 + lines * 15, cols.map(([k], i) => c(i, HEAD + 1 + n, r[k], o + (k === 'name' ? 1 : k === 'reply' ? 2 + kinds.indexOf(r.reply) : 0))));
      }).join('')}</sheetData><autoFilter ref="A${HEAD}:${letter(cols.length - 1)}${Math.max(last, HEAD + 1)}"/>`,
    `<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;"Georgia"&amp;9Page &amp;P of &amp;N</oddFooter></headerFooter>${png ? '<drawing r:id="rId1"/>' : ''}`);
  // The totals are formulas, so they follow when a reply is corrected in the sheet.
  const ref = k => `Replies!$${letter(cols.findIndex(x => x[0] === k))}$${HEAD + 1}:$${letter(cols.findIndex(x => x[0] === k))}$${Math.max(last, HEAD + 1)}`;
  const sum = (n, label, formula, v) => row(n, 24, [c(0, n, label, 16), formula ? `<c r="B${n}" s="17"><f>${esc(formula)}</f><v>${v}</v></c>` : c(1, n, v, 17)]);
  const total = sheet('', `<cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="2" width="14" customWidth="1"/></cols><sheetData>${row(1, 40, [c(0, 1, 'Totals', 14)])}${row(2, 22, [c(0, 2, `${names(cfg)}, ${cfg.dateText}`, 15)])}${sum(3, 'Invitations', '', invitations)}${kinds.map((k, i) => sum(4 + i, k, `COUNTIF(${ref('reply')},"${k}")`, count(rows, k))).join('')}${sum(7, 'With allergies or diet', `COUNTIF(${ref('diet')},"?*")`, rows.filter(r => r.diet).length)}${sum(8, 'Invitations with a pet', `COUNTIF(${ref('pet')},"?*")`, rows.filter(r => r.pet).length)}</sheetData>`,
    '<pageMargins left="0.7" right="0.7" top="0.7" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>');
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', rels = list => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, to]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${to}"/>`).join('')}</Relationships>`;
  const MAIN = 'application/vnd.openxmlformats-officedocument.spreadsheetml', files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="${MAIN}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${MAIN}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${MAIN}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${MAIN}.styles+xml"/>${png ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}</Types>`],
    ['_rels/.rels', rels([['rId1', 'officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Replies" sheetId="1" r:id="rId1"/><sheet name="Totals" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Replies!$A$${HEAD}:$${letter(cols.length - 1)}$${Math.max(last, HEAD + 1)}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">Replies!$${HEAD}:$${HEAD}</definedName></definedNames><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', rels([['rId1', 'worksheet', 'worksheets/sheet1.xml'], ['rId2', 'worksheet', 'worksheets/sheet2.xml'], ['rId3', 'styles', 'styles.xml']])],
    ['xl/styles.xml', styles], ['xl/worksheets/sheet1.xml', list], ['xl/worksheets/sheet2.xml', total],
  ];
  if (png) files.push(['xl/worksheets/_rels/sheet1.xml.rels', rels([['rId1', 'drawing', '../drawings/drawing1.xml']])], ['xl/drawings/_rels/drawing1.xml.rels', rels([['rId1', 'image', '../media/logo.png']])], ['xl/media/logo.png', png],
    ['xl/drawings/drawing1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>180000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>130000</xdr:rowOff></xdr:from><xdr:ext cx="880000" cy="880000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="${esc(names(cfg))}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${REL}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="880000" cy="880000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`]);
  return save(zip(files), file(cfg, 'xlsx'));
}

// ---- PDF: a printed list. The two libraries load only when someone asks for one.
const script = src => new Promise((done, stop) => { const s = el('script', { src, onload: done, onerror: () => stop(new Error('The PDF could not be made. Please try again.')) }); document.head.append(s); });
let tools;
const FACES = { Read: 'fonts/read.ttf', Title: 'fonts/title.ttf', Script: 'fonts/script.ttf' };
async function prepare() {
  if (!self.jspdf) await script('vendor/jspdf.js');
  await script('vendor/jspdf-table.js');
  return Object.fromEntries(await Promise.all(Object.entries(FACES).map(async ([k, url]) => { const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return [k, btoa(s)]; })));
}
// The faces hold Latin letters. Pictures such as emoji are left out, and other scripts show as question marks.
const plain = v => String(v ?? '').normalize('NFC').replaceAll('₱', 'PHP ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/[^\n\x20-\x7e\u00a0-\u017f\u0218-\u021b\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, '?').trim();

export async function pdf({ cfg, cols, rows, invitations, note, asked }) {
  const faces = await (tools ||= prepare().catch(e => { tools = null; throw e; }));
  const d = new self.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true }), W = 297, H = 210, M = 16;
  for (const [k, data] of Object.entries(faces)) { d.addFileToVFS(k + '.ttf', data); d.addFont(k + '.ttf', k, 'normal'); }
  d.setProperties({ title: `${names(cfg)}, guest replies`, creator: names(cfg) });
  const write = (text, x, y, face, size, color, align = 'left') => { d.setFont(face, 'normal'); d.setFontSize(size); d.setTextColor('#' + color); d.text(plain(text), x, y, { align }); };
  const paper = () => { d.setFillColor('#' + INK.paper); d.rect(0, 0, W, H, 'F'); };

  // first page: the couple's band, lace edge and totals
  paper(); d.setFillColor('#' + INK.burgundy); d.rect(0, 0, W, 45, 'F');
  const mark = await logo(cfg, INK.ivory, 480), lace = new Image(); lace.src = 'img/lace.svg';
  if (mark) d.addImage(mark.toDataURL('image/png'), 'PNG', M, 9, 24, 24, 'logo', 'FAST');
  try {
    await lace.decode(); const c = el('canvas', { width: '2376', height: '72' }), g = c.getContext('2d');
    g.translate(0, 72); g.scale(1, -1); for (let x = 0; x < 2376; x += 88) g.drawImage(lace, x, 2, 88.6, 70);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#' + INK.burgundy; g.fillRect(0, 0, 2376, 72); d.addImage(c.toDataURL('image/png'), 'PNG', 0, 44.8, W, 9, 'lace', 'FAST');
  } catch { /* the band stands without its lace */ }
  write(names(cfg), M + 31, 25, 'Script', 36, INK.ivory); write(`Guest replies, ${cfg.dateText}`, M + 31.5, 34, 'Read', 11.5, INK.champagne);
  write(today(), W - M, 34, 'Read', 10, INK.champagne, 'right');
  const sums = [['Invitations', invitations], ...Object.keys(REPLY).map(k => [k, count(rows, k), REPLY[k]]), ['With a diet', rows.filter(r => r.diet).length], ['With a pet', rows.filter(r => r.pet).length]], step = (W - 2 * M) / sums.length;
  sums.forEach(([t, n, color], i) => { write(String(n), M + i * step, 71, 'Title', 25, color || INK.wine); write(t, M + i * step, 78, 'Read', 10, '6B5A50'); });

  const look = {
    margin: { left: M, right: M, top: 20, bottom: 18 }, theme: 'plain', rowPageBreak: 'avoid',
    styles: { font: 'Read', fontStyle: 'normal', fontSize: 10, textColor: '#' + INK.wine, cellPadding: { top: 2.4, bottom: 2.4, left: 3, right: 3 }, lineColor: '#' + INK.line, lineWidth: { bottom: .15 }, overflow: 'linebreak', valign: 'top' },
    headStyles: { font: 'Title', fontStyle: 'normal', fontSize: 11, fillColor: '#' + INK.wine, textColor: '#' + INK.ivory, lineWidth: 0, valign: 'middle' }, alternateRowStyles: { fillColor: '#' + INK.ivory },
  };
  let page = 1;
  const fresh = () => { const n = d.getNumberOfPages(); if (n > page) { page = n; paper(); write(`${names(cfg)}, guest replies`, M, 13, 'Title', 11, INK.burgundy); } };
  const main = cols.filter(([k]) => ['name', 'reply', 'invitation', 'diet', 'pet'].includes(k));
  d.autoTable({ ...look, startY: 86, willDrawPage: fresh, head: [main.map(c => plain(c[1]))], body: rows.length ? rows.map(r => main.map(([k]) => plain(r[k]))) : [[{ content: 'No replies to show.', colSpan: main.length }]],
    columnStyles: { 0: { cellWidth: 58 }, 1: { cellWidth: 32 }, 2: { cellWidth: 56 } },
    didParseCell: h => { if (h.section === 'body' && main[h.column.index]?.[0] === 'reply' && rows[h.row.index]) h.cell.styles.textColor = '#' + REPLY[rows[h.row.index].reply]; } });
  // The couple's own questions, one after the other. Each invitation answers once.
  const said = asked.flatMap(([id, q]) => rows.filter(r => r[id]).map((r, i) => [i ? '' : plain(q), plain(r.invitation), plain(r[id])]));
  if (said.length) {
    let y = d.lastAutoTable.finalY + 16;
    if (y > H - 45) { d.addPage(); fresh(); y = 28; }
    write('Answers to your questions', M, y, 'Title', 16, INK.burgundy);
    d.autoTable({ ...look, startY: y + 5, willDrawPage: fresh, head: [['Question', 'Invitation', 'Answer']], body: said, columnStyles: { 0: { cellWidth: 82 }, 1: { cellWidth: 62 } } });
  }
  const pages = d.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { d.setPage(i); write(i === 1 ? note : '', M, H - 9, 'Read', 9, '6B5A50'); write(`Page ${i} of ${pages}`, W - M, H - 9, 'Read', 9, '6B5A50', 'right'); }
  return save(d.output('blob'), file(cfg, 'pdf'));
}
