import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateDisplay } from './currency';
import { resolveBranchCompanyName, resolveBranchDirectorName } from './companySettings';

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatRpPlain = (val) => {
  const num = Number(val || 0);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(num));
  return num < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
};

const getExportDateStamp = () => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  return `${dd}-${mm}-${yyyy}`;
};

const sanitizeFileSegment = (val) =>
  String(val || '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

const MONTH_ID_MAP = {
  '01': 'Januari',
  '02': 'Februari',
  '03': 'Maret',
  '04': 'April',
  '05': 'Mei',
  '06': 'Juni',
  '07': 'Juli',
  '08': 'Agustus',
  '09': 'September',
  '10': 'Oktober',
  '11': 'November',
  '12': 'Desember',
};

const getMonthNameId = (monthVal) => {
  if (!monthVal) return '';
  const key = String(monthVal).trim().padStart(2, '0');
  return MONTH_ID_MAP[key] || String(monthVal).trim();
};

const getFilterPeriodLabel = (filterState) => {
  if (!filterState || !filterState.mode || filterState.mode === 'all') {
    return 'Semua Periode';
  }
  if (filterState.mode === 'daily' && filterState.dailyDate) {
    return `Tanggal ${formatDateDisplay(filterState.dailyDate)}`;
  }
  if (filterState.mode === 'range') {
    const start = filterState.startDate ? formatDateDisplay(filterState.startDate) : '-';
    const end = filterState.endDate ? formatDateDisplay(filterState.endDate) : '-';
    return `Periode ${start} sd ${end}`;
  }
  if (filterState.mode === 'monthYear' || filterState.mode === 'monthly') {
    const monthName = getMonthNameId(filterState.month);
    if (monthName && filterState.year) return `Bulan ${monthName} ${filterState.year}`;
    if (monthName) return `Bulan ${monthName}`;
    if (filterState.year) return `Tahun ${filterState.year}`;
  }
  if (filterState.mode === 'yearly' && filterState.year) {
    return `Tahun ${filterState.year}`;
  }
  return 'Periode Terpilih';
};

const getFilterFileSegment = (filterState) => {
  if (!filterState || !filterState.mode || filterState.mode === 'all') {
    return 'SEMUA PERIODE';
  }
  if (filterState.mode === 'daily' && filterState.dailyDate) {
    return formatDateDisplay(filterState.dailyDate).replace(/\//g, '-');
  }
  if (filterState.mode === 'range') {
    const start = filterState.startDate ? formatDateDisplay(filterState.startDate).replace(/\//g, '-') : '-';
    const end = filterState.endDate ? formatDateDisplay(filterState.endDate).replace(/\//g, '-') : '-';
    return `${start} sd ${end}`;
  }
  if (filterState.mode === 'monthYear' || filterState.mode === 'monthly') {
    const monthName = getMonthNameId(filterState.month).toUpperCase();
    if (monthName && filterState.year) return `${monthName} ${filterState.year}`;
    if (monthName) return monthName;
    if (filterState.year) return `TAHUN ${filterState.year}`;
  }
  if (filterState.mode === 'yearly' && filterState.year) {
    return `TAHUN ${filterState.year}`;
  }
  return 'FILTER';
};

const getItemAmount = (item) =>
  Number(item?.nominal ?? item?.totalNominal ?? item?.amount ?? item?.totalAmount ?? 0);

const buildKasUmumData = (sortedItems) => {
  const catMap = new Map();
  let totalMasuk = 0;
  let totalKeluar = 0;
  let runningSaldo = 0;

  const ledgerRows = sortedItems.map((item, idx) => {
    const amt = getItemAmount(item);
    const isMasuk = item.type === 'Pemasukan';
    const debit = isMasuk ? amt : 0;
    const kredit = isMasuk ? 0 : amt;
    totalMasuk += debit;
    totalKeluar += kredit;
    runningSaldo += debit - kredit;

    const cat = item.category || 'Lain-lain';
    if (!catMap.has(cat)) {
      catMap.set(cat, { category: cat, count: 0, masuk: 0, keluar: 0 });
    }
    const cEntry = catMap.get(cat);
    cEntry.count += 1;
    cEntry.masuk += debit;
    cEntry.keluar += kredit;

    const pihak = item.recipient || item.penerima || '-';
    const uraian = item.uraian || item.notes || item.description || item.catatan || '-';

    return {
      no: idx + 1,
      date: formatDateDisplay(item.date),
      branch: item.branch || '-',
      col4: cat,
      col5: pihak,
      uraian,
      debit,
      kredit,
      saldo: runningSaldo,
    };
  });

  const rekapRows = Array.from(catMap.values())
    .sort((a, b) => b.keluar + b.masuk - (a.keluar + a.masuk))
    .map((c, idx) => [
      idx + 1,
      c.category,
      c.count,
      formatRpPlain(c.masuk),
      formatRpPlain(c.keluar),
      formatRpPlain(c.masuk - c.keluar),
    ]);

  return {
    totalMasuk,
    totalKeluar,
    saldoAkhir: totalMasuk - totalKeluar,
    rekapTitle: 'II. REKAPITULASI PER KATEGORI KAS UMUM',
    rekapHeaders: ['No', 'Kategori', 'Jml Trx', 'Pemasukan (Debit)', 'Pengeluaran (Kredit)', 'Neto'],
    rekapRows,
    rekapEmptyText: 'Tidak ada data pada periode ini.',
    ledgerHeaders: ['No', 'Tanggal', 'Cabang', 'Kategori', 'Pihak Terkait', 'Uraian / Keterangan', 'Debit (Masuk)', 'Kredit (Keluar)', 'Saldo'],
    ledgerRows,
    ledgerEmptyText: 'Tidak ada transaksi kas umum pada filter ini.',
  };
};

const buildKasAngkutanData = (sortedItems) => {
  let totalMasuk = 0;
  let totalKeluar = 0;
  let runningSaldo = 0;

  const costTotals = {
    admin: 0,
    solar: 0,
    upahSopir: 0,
    uangMakan: 0,
    palang: 0,
    lembur: 0,
    helper: 0,
    lainLain: 0,
  };

  const ledgerRows = sortedItems.map((item, idx) => {
    const amt = getItemAmount(item);
    const isMasuk = (item.type || item.transactionType || 'PENGELUARAN') === 'PEMASUKAN';
    const debit = isMasuk ? amt : 0;
    const kredit = isMasuk ? 0 : amt;
    totalMasuk += debit;
    totalKeluar += kredit;
    runningSaldo += debit - kredit;

    if (!isMasuk) {
      costTotals.admin += Number(item.admin ?? item.adminFee ?? 0);
      costTotals.solar += Number(item.solar ?? item.solarFee ?? 0);
      costTotals.upahSopir += Number(item.upahSopir ?? item.driverWage ?? 0);
      costTotals.uangMakan += Number(item.uangMakan ?? item.mealFee ?? 0);
      costTotals.palang += Number(item.palang ?? item.palangFee ?? 0);
      costTotals.lembur += Number(item.lembur ?? item.overtimeFee ?? 0);
      costTotals.helper += Number(item.helper ?? item.helperFee ?? 0);
      costTotals.lainLain += Number(item.lainLain ?? item.otherFee ?? 0);
    }

    const cabang = item.kabupaten || item.branch || '-';
    const refDo = [item.doNo, item.penyaluranNo].filter(Boolean).join(' / ') || '-';
    const pihak = [item.kiosName, item.driverName].filter(Boolean).join(' — ') || '-';
    const uraian = item.uraian || item.notes || '-';

    return {
      no: idx + 1,
      date: formatDateDisplay(item.date),
      branch: cabang,
      col4: refDo,
      col5: pihak,
      uraian,
      debit,
      kredit,
      saldo: runningSaldo,
    };
  });

  const costComponents = [
    { label: 'Biaya Admin', val: costTotals.admin },
    { label: 'Biaya Solar / BBM', val: costTotals.solar },
    { label: 'Upah Sopir', val: costTotals.upahSopir },
    { label: 'Uang Makan', val: costTotals.uangMakan },
    { label: 'Biaya Palang / Tol', val: costTotals.palang },
    { label: 'Biaya Lembur', val: costTotals.lembur },
    { label: 'Biaya Helper / Kernet', val: costTotals.helper },
    { label: 'Biaya Lain-lain', val: costTotals.lainLain },
  ];

  const summedComponents = costComponents.reduce((s, c) => s + c.val, 0);
  if (totalKeluar > summedComponents) {
    costComponents.push({
      label: 'Pengeluaran Non-Rincian / Transfer',
      val: totalKeluar - summedComponents,
    });
  }

  const rekapRows = costComponents
    .filter((c) => c.val > 0)
    .map((c, idx) => [
      idx + 1,
      c.label,
      formatRpPlain(c.val),
      `${totalKeluar > 0 ? ((c.val / totalKeluar) * 100).toFixed(1) : '0.0'}%`,
    ]);

  return {
    totalMasuk,
    totalKeluar,
    saldoAkhir: totalMasuk - totalKeluar,
    rekapTitle: 'II. REKAPITULASI KOMPONEN BEBAN ANGKUTAN',
    rekapHeaders: ['No', 'Komponen Biaya Angkutan', 'Total Pengeluaran', 'Porsi'],
    rekapRows,
    rekapEmptyText: 'Tidak ada pengeluaran beban angkutan pada periode ini.',
    ledgerHeaders: ['No', 'Tanggal', 'Cabang', 'No. DO / Salur', 'Kios / Sopir', 'Uraian', 'Debit (Masuk)', 'Kredit (Keluar)', 'Saldo'],
    ledgerRows,
    ledgerEmptyText: 'Tidak ada transaksi kas angkutan pada filter ini.',
  };
};

export function buildKasReportData({
  mode,
  items = [],
  selectedBranch = 'ALL',
  filterState,
  settings = {},
  searchTerm = '',
  currentUser = null,
}) {
  const isKasUmum = mode === 'kas_umum';
  const modulePart = isKasUmum ? 'KAS UMUM' : 'KAS ANGKUTAN';
  const branchPart = selectedBranch === 'ALL' ? 'SEMUA CABANG' : String(selectedBranch).toUpperCase();
  const filterPart = getFilterFileSegment(filterState);
  const exportDateStamp = getExportDateStamp();

  const fileName = `${sanitizeFileSegment(`${modulePart}_${branchPart}_${filterPart}_${exportDateStamp}`)}.pdf`;

  const companyName = resolveBranchCompanyName(settings, selectedBranch);
  const companySubtitle = settings?.appSubtitle || settings?.companySubtitle || 'Sistem Informasi Distribusi Pupuk Bersubsidi';
  const exporterProfile = settings?.userProfiles?.[currentUser?.id || currentUser?.username];
  const exporterName = exporterProfile?.name || currentUser?.name || currentUser?.username || '-';
  const directorName = resolveBranchDirectorName(settings, selectedBranch);
  const branchLabel = selectedBranch === 'ALL' ? 'Semua Cabang' : `Cabang ${selectedBranch}`;
  const periodLabel = getFilterPeriodLabel(filterState);
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const sortedItems = [...(items || [])].sort((a, b) => {
    const da = String(a?.date || '');
    const db = String(b?.date || '');
    if (da !== db) return da.localeCompare(db);
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });

  const sections = isKasUmum ? buildKasUmumData(sortedItems) : buildKasAngkutanData(sortedItems);

  return {
    mode,
    isKasUmum,
    docTitle: isKasUmum ? 'LAPORAN KEUANGAN KAS UMUM' : 'LAPORAN KEUANGAN KAS ANGKUTAN',
    fileName,
    companyName,
    companySubtitle,
    exporterName,
    directorName,
    branchLabel,
    periodLabel,
    printedAt,
    searchTerm,
    itemCount: sortedItems.length,
    ...sections,
  };
}

export function buildKasReportHtml(report) {
  const rekapHeadHtml = `<tr>${report.rekapHeaders
    .map((h, i) => `<th class="${i === 0 || (report.isKasUmum && i === 2) ? 'tc' : i >= (report.isKasUmum ? 3 : 2) ? 'tr' : ''}">${escapeHtml(h)}</th>`)
    .join('')}</tr>`;

  const rekapBodyHtml = report.rekapRows.length
    ? report.rekapRows
        .map(
          (row) =>
            `<tr>${row
              .map((cell, i) => {
                const isCenter = i === 0 || (report.isKasUmum && i === 2);
                const isRight = i >= (report.isKasUmum ? 3 : 2);
                return `<td class="${isCenter ? 'tc' : isRight ? 'tr num' : ''}">${escapeHtml(cell)}</td>`;
              })
              .join('')}</tr>`
        )
        .join('')
    : `<tr><td colspan="${report.rekapHeaders.length}" class="tc muted">${escapeHtml(report.rekapEmptyText)}</td></tr>`;

  const ledgerHeadHtml = `<tr>${report.ledgerHeaders
    .map((h, i) => `<th class="${i <= 2 ? 'tc' : i >= 6 ? 'tr' : ''}">${escapeHtml(h)}</th>`)
    .join('')}</tr>`;

  const ledgerBodyHtml = report.ledgerRows.length
    ? report.ledgerRows
        .map(
          (r) => `
      <tr>
        <td class="tc">${r.no}</td>
        <td class="tc nowrap">${escapeHtml(r.date)}</td>
        <td class="tc">${escapeHtml(r.branch)}</td>
        <td class="${report.isKasUmum ? '' : 'mono'}">${escapeHtml(r.col4)}</td>
        <td>${escapeHtml(r.col5)}</td>
        <td>${escapeHtml(r.uraian)}</td>
        <td class="tr num debit">${r.debit > 0 ? escapeHtml(formatRpPlain(r.debit)) : '-'}</td>
        <td class="tr num kredit">${r.kredit > 0 ? escapeHtml(formatRpPlain(r.kredit)) : '-'}</td>
        <td class="tr num bold">${escapeHtml(formatRpPlain(r.saldo))}</td>
      </tr>
    `
        )
        .join('')
    : `<tr><td colspan="9" class="tc muted">${escapeHtml(report.ledgerEmptyText)}</td></tr>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 20px;
      font-size: 11px;
      line-height: 1.4;
      background: #ffffff;
    }
    .header {
      border-bottom: 3px double #14532d;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .company-name { font-size: 16px; font-weight: 900; color: #14532d; letter-spacing: 0.3px; }
    .company-sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .report-title-box { text-align: right; }
    .report-title { font-size: 14px; font-weight: 800; color: #0f172a; }
    .report-meta { font-size: 10px; color: #475569; margin-top: 2px; }
    .meta-bar {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 7px 10px;
      margin-bottom: 12px;
      font-size: 10px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 800;
      color: #14532d;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin: 14px 0 6px 0;
      border-left: 3px solid #15803d;
      padding-left: 6px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 12px;
    }
    .summary-card { border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px 10px; }
    .summary-card.debit { border-left: 4px solid #15803d; background: #f0fdf4; }
    .summary-card.kredit { border-left: 4px solid #dc2626; background: #fef2f2; }
    .summary-card.saldo { border-left: 4px solid #1d4ed8; background: #eff6ff; }
    .summary-label { font-size: 9.5px; color: #475569; font-weight: 700; text-transform: uppercase; }
    .summary-value { font-size: 14px; font-weight: 900; margin-top: 3px; }
    .debit { color: #15803d; }
    .kredit { color: #dc2626; }
    .bold { font-weight: 700; }
    .mono { font-family: Consolas, monospace; font-size: 10px; }
    .nowrap { white-space: nowrap; }
    .muted { color: #64748b; font-style: italic; padding: 12px !important; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: top; }
    th { background: #1e293b; color: #ffffff; font-weight: 700; text-align: left; font-size: 9.5px; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td { background: #e2e8f0; font-weight: 800; border-top: 2px solid #475569; }
    .tc { text-align: center; }
    .tr { text-align: right; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-top: 24px;
      text-align: center;
      font-size: 10px;
    }
    .sig-line { margin-top: 52px; border-top: 1px solid #334155; padding-top: 4px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-name">${escapeHtml(report.companyName)}</div>
      <div class="company-sub">${escapeHtml(report.companySubtitle)}</div>
    </div>
    <div class="report-title-box">
      <div class="report-title">${escapeHtml(report.docTitle)}</div>
      <div class="report-meta">Dicetak: ${escapeHtml(report.printedAt)}</div>
    </div>
  </div>

  <div class="meta-bar">
    <div><strong>Cabang:</strong> ${escapeHtml(report.branchLabel)}</div>
    <div><strong>Periode:</strong> ${escapeHtml(report.periodLabel)}</div>
    <div><strong>Jumlah Transaksi:</strong> ${report.itemCount} Data</div>
    ${report.searchTerm ? `<div><strong>Filter Pencarian:</strong> "${escapeHtml(report.searchTerm)}"</div>` : ''}
  </div>

  <div class="section-title">I. IKHTISAR KEUANGAN</div>
  <div class="summary-grid">
    <div class="summary-card debit">
      <div class="summary-label">Total Kas Masuk (Debit)</div>
      <div class="summary-value debit">${escapeHtml(formatRpPlain(report.totalMasuk))}</div>
    </div>
    <div class="summary-card kredit">
      <div class="summary-label">Total Kas Keluar (Kredit)</div>
      <div class="summary-value kredit">${escapeHtml(formatRpPlain(report.totalKeluar))}</div>
    </div>
    <div class="summary-card saldo">
      <div class="summary-label">Saldo Akhir Kas</div>
      <div class="summary-value" style="color: ${report.saldoAkhir >= 0 ? '#1d4ed8' : '#dc2626'};">${escapeHtml(formatRpPlain(report.saldoAkhir))}</div>
    </div>
  </div>

  <div class="section-title">${escapeHtml(report.rekapTitle)}</div>
  <table>
    <thead>${rekapHeadHtml}</thead>
    <tbody>${rekapBodyHtml}</tbody>
  </table>

  <div class="section-title">III. BUKU BESAR MUTASI KAS (RINCIAN TRANSAKSI)</div>
  <table>
    <thead>${ledgerHeadHtml}</thead>
    <tbody>${ledgerBodyHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="6" class="tr">TOTAL MUTASI &amp; SALDO AKHIR</td>
        <td class="tr num debit">${escapeHtml(formatRpPlain(report.totalMasuk))}</td>
        <td class="tr num kredit">${escapeHtml(formatRpPlain(report.totalKeluar))}</td>
        <td class="tr num">${escapeHtml(formatRpPlain(report.saldoAkhir))}</td>
      </tr>
    </tfoot>
  </table>

  <div class="signatures">
    <div>
      <div>Dibuat Oleh,</div>
      <div class="sig-line">${escapeHtml(report.exporterName)}</div>
    </div>
    <div>
      <div>Diperiksa Oleh,</div>
      <div class="sig-line">&nbsp;</div>
    </div>
    <div>
      <div>Mengetahui,</div>
      <div class="sig-line">${report.directorName ? `${escapeHtml(report.directorName)}<div style="font-size: 9px; font-weight: 500; color: #475569; margin-top: 2px;">Direktur</div>` : 'Direktur'}</div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadKasPdf(report) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // Header Kop Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 83, 45);
  doc.text(report.companyName, margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(report.companySubtitle, margin, 18.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(report.docTitle, pageWidth - margin, 14, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Dicetak: ${report.printedAt}`, pageWidth - margin, 18.5, { align: 'right' });

  doc.setDrawColor(20, 83, 45);
  doc.setLineWidth(0.7);
  doc.line(margin, 21, pageWidth - margin, 21);
  doc.setLineWidth(0.2);
  doc.line(margin, 22, pageWidth - margin, 22);

  // Meta bar
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, 25, contentWidth, 9, 1, 1, 'FD');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`Cabang: ${report.branchLabel}`, margin + 3, 30.5);
  doc.text(`Periode: ${report.periodLabel}`, margin + 62, 30.5);
  doc.text(`Transaksi: ${report.itemCount} Data`, pageWidth - margin - 3, 30.5, { align: 'right' });

  // Section I: Ikhtisar Keuangan
  let y = 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 83, 45);
  doc.text('I. IKHTISAR KEUANGAN', margin, y);
  y += 3;

  const boxGap = 4;
  const boxW = (contentWidth - boxGap * 2) / 3;
  const cards = [
    { label: 'TOTAL KAS MASUK (DEBIT)', val: formatRpPlain(report.totalMasuk), fill: [240, 253, 244], border: [21, 128, 61], text: [21, 128, 61] },
    { label: 'TOTAL KAS KELUAR (KREDIT)', val: formatRpPlain(report.totalKeluar), fill: [254, 242, 242], border: [220, 38, 38], text: [220, 38, 38] },
    { label: 'SALDO AKHIR KAS', val: formatRpPlain(report.saldoAkhir), fill: [239, 246, 255], border: [29, 78, 216], text: report.saldoAkhir >= 0 ? [29, 78, 216] : [220, 38, 38] },
  ];

  cards.forEach((c, idx) => {
    const x = margin + idx * (boxW + boxGap);
    doc.setFillColor(...c.fill);
    doc.setDrawColor(203, 213, 225);
    doc.rect(x, y, boxW, 13, 'FD');
    doc.setFillColor(...c.border);
    doc.rect(x, y, 1.3, 13, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(c.label, x + 3.5, y + 4.5);
    doc.setFontSize(10);
    doc.setTextColor(...c.text);
    doc.text(c.val, x + 3.5, y + 10.5);
  });

  y += 19;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 83, 45);
  doc.text(report.rekapTitle, margin, y);

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin },
    head: [report.rekapHeaders],
    body: report.rekapRows.length ? report.rekapRows : [[{ content: report.rekapEmptyText, colSpan: report.rekapHeaders.length, styles: { halign: 'center', fontStyle: 'italic' } }]],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: report.isKasUmum
      ? {
          0: { halign: 'center', cellWidth: 10 },
          2: { halign: 'center', cellWidth: 16 },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right', fontStyle: 'bold' },
        }
      : {
          0: { halign: 'center', cellWidth: 10 },
          2: { halign: 'right' },
          3: { halign: 'right', cellWidth: 20 },
        },
  });

  y = doc.lastAutoTable.finalY + 7;
  if (y > pageHeight - 40) {
    doc.addPage();
    y = 14;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 83, 45);
  doc.text('III. BUKU BESAR MUTASI KAS (RINCIAN TRANSAKSI)', margin, y);

  const ledgerBody = report.ledgerRows.length
    ? report.ledgerRows.map((r) => [
        r.no,
        r.date,
        r.branch,
        r.col4,
        r.col5,
        r.uraian,
        r.debit > 0 ? formatRpPlain(r.debit) : '-',
        r.kredit > 0 ? formatRpPlain(r.kredit) : '-',
        formatRpPlain(r.saldo),
      ])
    : [[{ content: report.ledgerEmptyText, colSpan: 9, styles: { halign: 'center', fontStyle: 'italic' } }]];

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin },
    head: [report.ledgerHeaders],
    body: ledgerBody,
    foot: [
      [
        { content: 'TOTAL MUTASI & SALDO AKHIR', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatRpPlain(report.totalMasuk), styles: { halign: 'right', fontStyle: 'bold', textColor: [21, 128, 61] } },
        { content: formatRpPlain(report.totalKeluar), styles: { halign: 'right', fontStyle: 'bold', textColor: [220, 38, 38] } },
        { content: formatRpPlain(report.saldoAkhir), styles: { halign: 'right', fontStyle: 'bold' } },
      ],
    ],
    showFoot: 'lastPage',
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.6, textColor: [15, 23, 42], overflow: 'linebreak' },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'center', cellWidth: 18 },
      2: { halign: 'center', cellWidth: 15 },
      3: { cellWidth: 23 },
      4: { cellWidth: 23 },
      6: { halign: 'right', cellWidth: 22 },
      7: { halign: 'right', cellWidth: 22 },
      8: { halign: 'right', cellWidth: 23, fontStyle: 'bold' },
    },
  });

  let sigY = doc.lastAutoTable.finalY + 10;
  if (sigY + 32 > pageHeight - 10) {
    doc.addPage();
    sigY = 20;
  }

  const colW = contentWidth / 3;
  const sigCols = [
    { title: 'Dibuat Oleh,', name: report.exporterName, sub: '' },
    { title: 'Diperiksa Oleh,', name: '', sub: '' },
    { title: 'Mengetahui,', name: report.directorName || 'Direktur', sub: report.directorName ? 'Direktur' : '' },
  ];

  sigCols.forEach((s, idx) => {
    const centerX = margin + colW * idx + colW / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(s.title, centerX, sigY, { align: 'center' });

    const lineY = sigY + 18;
    doc.setDrawColor(51, 65, 85);
    doc.line(centerX - 24, lineY, centerX + 24, lineY);

    if (s.name) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(s.name, centerX, lineY + 4.5, { align: 'center' });
    }
    if (s.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(s.sub, centerX, lineY + 8.5, { align: 'center' });
    }
  });

  // Page numbers
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
  }

  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = report.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
