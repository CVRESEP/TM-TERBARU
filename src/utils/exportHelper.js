import * as XLSX from 'xlsx';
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
export function exportRowsToPdf({
  rows,
  title = 'Laporan Data',
  subtitle = '',
  fileName = 'Export_Data',
  orientation = 'landscape',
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

  const doc = new jsPDF({
    orientation: headers.length > 7 ? 'landscape' : orientation,
    unit: 'pt',
    format: 'a4',
  });

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(String(title), 32, 34);

  if (subtitle) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(String(subtitle), 32, 50);
    doc.setTextColor(0, 0, 0);
  }

  autoTable(doc, {
    startY: subtitle ? 62 : 48,
    head: [headers],
    body,
    theme: 'grid',
    styles: {
      fontSize: headers.length > 9 ? 7.5 : 8.5,
      cellPadding: 4,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [21, 128, 61],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 28, right: 28, bottom: 28 },
  });

  doc.save(`${fileName}.pdf`);
}

