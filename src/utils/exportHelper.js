import * as XLSX from 'xlsx';
import { getActiveAppFontCss, GOOGLE_FONTS_LINK_URL } from './companySettings';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Ekspor array of objects ke file CSV (UTF-8 dengan BOM agar rapi di Excel).
 */
export function exportRowsToCsv(rows, fileName) {
  const safeRows = Array.isArray(rows) && rows.length > 0 ? rows : [{ Info: 'Tidak ada data' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${fileName}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Ekspor array of objects ke file Excel (.xlsx).
 */
export function exportRowsToExcel(rows, sheetName, fileName) {
  const safeRows = Array.isArray(rows) && rows.length > 0 ? rows : [{ Info: 'Tidak ada data' }];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, String(sheetName || 'Data').slice(0, 31));
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

/**
 * Ekspor array of objects ke file PDF menggunakan jsPDF + autoTable.
 */
function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isNumericLike(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return false;
  return /^[\d.,+\-%()/\\\sRpTon]+$/i.test(s) && /\d/.test(s);
}

function getRowKind(row) {
  const joined = row.map((c) => String(c ?? '').toUpperCase()).join(' ');
  if (joined.includes('TOTAL KESELURUHAN') || joined.includes('GRAND TOTAL')) return 'grand';
  if (joined.includes('SUBTOTAL') || joined.includes('SUB-TOTAL') || joined.includes('TOTAL HALAMAN')) return 'subtotal';
  return 'normal';
}

function detectNumericCols(headers, body) {
  return headers.map((_, colIdx) => {
    if (colIdx === 0) return false;
    let nonEmpty = 0;
    let numeric = 0;
    body.forEach((r) => {
      const v = String(r[colIdx] ?? '').trim();
      if (!v) return;
      nonEmpty += 1;
      if (isNumericLike(v)) numeric += 1;
    });
    return nonEmpty > 0 && numeric / nonEmpty >= 0.7;
  });
}

function buildRowsReportHtml({ headers, body, numericCols, title, subtitle, fileName }) {
  const thCells = headers
    .map((h, i) => `<th${numericCols[i] ? ' class="num"' : ''}>${escapeHtml(h)}</th>`)
    .join('');
  const trRows = body
    .map((row, idx) => {
      const kind = getRowKind(row);
      const cls = kind === 'grand' ? 'grand' : kind === 'subtotal' ? 'subtotal' : idx % 2 === 1 ? 'alt' : '';
      const tds = row
        .map((cell, cIdx) => `<td${numericCols[cIdx] ? ' class="num"' : ''}>${escapeHtml(String(cell ?? ''))}</td>`)
        .join('');
      return `<tr class="${cls}">${tds}</tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(fileName || title)}</title>
<link rel="stylesheet" href="${GOOGLE_FONTS_LINK_URL}" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px 24px;
    font-family: ${getActiveAppFontCss()};
    color: #0f172a;
    background: #ffffff;
    font-size: 11px;
  }
  .doc-header {
    border-bottom: 2px solid #15803d;
    padding-bottom: 8px;
    margin-bottom: 12px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
  }
  .doc-title {
    font-size: 15px;
    font-weight: 800;
    color: #14532d;
    margin: 0;
  }
  .doc-subtitle {
    font-size: 10.5px;
    color: #475569;
    margin-top: 3px;
  }
  .doc-meta {
    font-size: 10px;
    color: #64748b;
    text-align: right;
    white-space: nowrap;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: ${headers.length > 9 ? '9.5px' : '10.5px'};
  }
  th {
    background: #15803d;
    color: #ffffff;
    font-weight: 700;
    text-align: left;
    padding: 6px 7px;
    border: 1px solid #166534;
  }
  th.num {
    text-align: right;
  }
  td {
    padding: 5px 7px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
    word-break: break-word;
  }
  td.num {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  tr.alt td {
    background: #f8fafc;
  }
  tr.subtotal td {
    background: #eef2ff;
    font-weight: 800;
    color: #1e293b;
  }
  tr.grand td {
    background: #dcfce7;
    font-weight: 800;
    color: #14532d;
  }
</style>
</head>
<body>
  <div class="doc-header">
    <div>
      <h1 class="doc-title">${escapeHtml(title)}</h1>
      ${subtitle ? `<div class="doc-subtitle">${escapeHtml(subtitle)}</div>` : ''}
    </div>
    <div class="doc-meta">Total Baris: <strong>${body.length}</strong></div>
  </div>
  <table>
    <thead><tr>${thCells}</tr></thead>
    <tbody>${trRows}</tbody>
  </table>
</body>
</html>`;
}

export function exportRowsToPdf({
  rows,
  title = 'Laporan Data',
  subtitle = '',
  fileName = 'Export_Data',
  orientation = 'landscape',
  preview = true,
}) {
  const safeRows = Array.isArray(rows) && rows.length > 0 ? rows : [{ Info: 'Tidak ada data' }];

  const headerSet = new Set();
  safeRows.forEach((row) => {
    if (row && typeof row === 'object') {
      Object.keys(row).forEach((k) => headerSet.add(k));
    }
  });
  const headers = Array.from(headerSet);

  const body = safeRows.map((row) =>
    headers.map((h) => {
      const val = row?.[h];
      if (val === null || val === undefined) return '';
      if (typeof val === 'number') return val.toLocaleString('id-ID', { maximumFractionDigits: 4 });
      return String(val);
    })
  );

  const numericCols = detectNumericCols(headers, body);
  const columnStyles = {};
  numericCols.forEach((isNum, idx) => {
    if (isNum) columnStyles[idx] = { halign: 'right' };
  });

  const doc = new jsPDF({
    orientation: headers.length > 7 ? 'landscape' : orientation,
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 28;

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 83, 45);
  doc.text(String(title), marginX, 34);

  if (subtitle) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(String(subtitle), marginX, 49);
  }

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Total Baris: ${body.length}`, pageWidth - marginX, subtitle ? 49 : 34, { align: 'right' });

  const dividerY = subtitle ? 57 : 42;
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(1.5);
  doc.line(marginX, dividerY, pageWidth - marginX, dividerY);
  doc.setTextColor(0, 0, 0);

  autoTable(doc, {
    startY: dividerY + 10,
    head: [headers],
    body,
    theme: 'grid',
    columnStyles,
    styles: {
      fontSize: headers.length > 9 ? 7.5 : 8.5,
      cellPadding: 4,
      overflow: 'linebreak',
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [21, 128, 61],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      if (data.section === 'head' && numericCols[data.column.index]) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body') {
        const rawRow = body[data.row.index] || [];
        const kind = getRowKind(rawRow);
        if (kind === 'grand') {
          data.cell.styles.fillColor = [220, 252, 231];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [20, 83, 45];
        } else if (kind === 'subtotal') {
          data.cell.styles.fillColor = [238, 242, 255];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [30, 41, 59];
        }
      }
    },
    margin: { left: marginX, right: marginX, bottom: 28 },
  });

  if (preview && typeof window !== 'undefined') {
    const html = buildRowsReportHtml({ headers, body, numericCols, title, subtitle, fileName });
    window.dispatchEvent(
      new CustomEvent('tani-pdf-preview', {
        detail: { html, title, subtitle, fileName, doc },
      })
    );
    return;
  }

  doc.save(`${fileName}.pdf`);
}

