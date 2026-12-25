import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateDisplay } from './currency';
import { resolveBranchCompanyName, resolveBranchDirectorName, getActiveAppFontCss, GOOGLE_FONTS_LINK_URL } from './companySettings';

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

export function buildPembayaranReportData({
  activeTabSection = 'tagihan_do',
  selectedBranch = 'ALL',
  selectedKiosName = 'Semua Kios',
  filterState,
  searchTerm = '',
  settings = {},
  currentUser = null,
  recapStats = {},
  tagihanItems = [],
  rekapKiosRows = [],
  riwayatItems = [],
}) {
  const tabMetaMap = {
    tagihan_do: {
      filePart: 'TAGIHAN DO',
      docTitle: 'LAPORAN TAGIHAN & PEMBAYARAN PER NO. DO',
      tableTitle: 'II. RINCIAN TAGIHAN & STATUS PEMBAYARAN PER NO. DO',
    },
    rekap_kios: {
      filePart: 'REKAP KIOS',
      docTitle: 'LAPORAN REKAPITULASI PEMBAYARAN PER KIOS',
      tableTitle: 'II. REKAPITULASI TAGIHAN, PEMBAYARAN & DEPOSIT PER KIOS',
    },
    riwayat: {
      filePart: 'RIWAYAT PEMBAYARAN',
      docTitle: 'LAPORAN RIWAYAT PELUNASAN, DP & DEPOSIT KIOS',
      tableTitle: 'II. RINCIAN RIWAYAT TRANSAKSI PEMBAYARAN & DEPOSIT',
    },
  };

  const tabMeta = tabMetaMap[activeTabSection] || tabMetaMap.tagihan_do;
  const branchPart = selectedBranch === 'ALL' ? 'SEMUA CABANG' : String(selectedBranch).toUpperCase();
  const filterPart = getFilterFileSegment(filterState);
  const exportDateStamp = getExportDateStamp();
  const fileName = `${sanitizeFileSegment(`PEMBAYARAN KIOS_${tabMeta.filePart}_${branchPart}_${filterPart}_${exportDateStamp}`)}.pdf`;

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

  let summaryCards = [];
  let headers = [];
  let rows = [];
  let footRow = null;
  let emptyText = 'Tidak ada data pada filter ini.';
  let itemCount = 0;

  if (activeTabSection === 'rekap_kios') {
    itemCount = rekapKiosRows.length;
    const sumTagihan = rekapKiosRows.reduce((s, r) => s + Number(r.tagihanTotal || 0), 0);
    const sumTerbayar = rekapKiosRows.reduce((s, r) => s + Number(r.terbayarTotal || 0), 0);
    const sumKurang = rekapKiosRows.reduce((s, r) => s + Number(r.kekuranganPembayaran || 0), 0);
    const sumDeposit = rekapKiosRows.reduce((s, r) => s + Number(r.depositTotal || 0), 0);
    const sumNet = rekapKiosRows.reduce((s, r) => s + Number(r.netKekurangan || 0), 0);

    summaryCards = [
      { label: 'Total Tagihan Salur', value: formatRpPlain(sumTagihan), tone: 'neutral' },
      { label: 'Total Terbayar', value: formatRpPlain(sumTerbayar), tone: 'green' },
      { label: 'Kurang Bayar', value: formatRpPlain(sumNet), tone: 'orange', sub: `Murni: ${formatRpPlain(sumKurang)}` },
      { label: 'Total Saldo Deposit', value: formatRpPlain(sumDeposit), tone: 'blue' },
    ];

    headers = ['No', 'Cabang', 'Nama Kios', 'Pemilik', 'Total Tagihan', 'Terbayar', 'Kurang Bayar', 'Saldo Deposit', 'Net Kekurangan', 'Status'];
    rows = rekapKiosRows.map((r, idx) => [
      idx + 1,
      r.branch || '-',
      r.name || '-',
      r.owner || '-',
      formatRpPlain(r.tagihanTotal),
      formatRpPlain(r.terbayarTotal),
      formatRpPlain(r.kekuranganPembayaran),
      formatRpPlain(r.depositTotal),
      formatRpPlain(r.netKekurangan),
      r.netKekurangan <= 0.01 ? 'Lunas' : 'Belum Lunas',
    ]);
    footRow = [
      { content: 'TOTAL REKAPITULASI KIOS', colSpan: 4, align: 'right' },
      { content: formatRpPlain(sumTagihan), align: 'right' },
      { content: formatRpPlain(sumTerbayar), align: 'right', tone: 'green' },
      { content: formatRpPlain(sumKurang), align: 'right', tone: 'red' },
      { content: formatRpPlain(sumDeposit), align: 'right', tone: 'blue' },
      { content: formatRpPlain(sumNet), align: 'right', tone: 'orange' },
      { content: '', align: 'center' },
    ];
    emptyText = 'Tidak ada data rekap kios pada filter ini.';
  } else if (activeTabSection === 'riwayat') {
    const sortedRiwayat = [...(riwayatItems || [])].sort((a, b) => String(a?.date || '').localeCompare(String(b?.date || '')));
    itemCount = sortedRiwayat.length;

    let sumPelunasan = 0;
    let sumDp = 0;
    let sumDeposit = 0;
    sortedRiwayat.forEach((log) => {
      const amt = Number(log?.amount || 0);
      if (log.logCategory === 'Deposit') sumDeposit += amt;
      else if (log.logCategory === 'DP Penyaluran') sumDp += amt;
      else sumPelunasan += amt;
    });
    const sumTotal = sumPelunasan + sumDp + sumDeposit;

    summaryCards = [
      { label: 'Total Pelunasan Tempo', value: formatRpPlain(sumPelunasan), tone: 'green' },
      { label: 'Total DP / Tunai Salur', value: formatRpPlain(sumDp), tone: 'neutral' },
      { label: 'Total Mutasi Deposit', value: formatRpPlain(sumDeposit), tone: 'blue' },
      { label: 'Total Nominal Riwayat', value: formatRpPlain(sumTotal), tone: 'orange' },
    ];

    headers = ['No', 'Tanggal', 'Cabang', 'Kategori', 'No. DO', 'Nama Kios', 'Metode', 'Keterangan', 'Nominal'];
    rows = sortedRiwayat.map((log, idx) => [
      idx + 1,
      formatDateDisplay(log.date),
      log.branch || '-',
      log.logCategory || 'Pelunasan',
      log.doNo || '-',
      log.kiosName || '-',
      log.method || log.paymentMethod || '-',
      log.notes || '-',
      formatRpPlain(log.amount),
    ]);
    footRow = [
      { content: 'TOTAL NOMINAL RIWAYAT PEMBAYARAN & DEPOSIT', colSpan: 8, align: 'right' },
      { content: formatRpPlain(sumTotal), align: 'right', tone: 'green' },
    ];
    emptyText = 'Tidak ada riwayat pembayaran atau deposit pada filter ini.';
  } else {
    // tagihan_do
    const sortedTagihan = [...(tagihanItems || [])].sort((a, b) => String(a?.date || '').localeCompare(String(b?.date || '')));
    itemCount = sortedTagihan.length;

    const sumTagihan = sortedTagihan.reduce((s, p) => s + Number(p.totalAmount || 0), 0);
    const sumTerbayar = sortedTagihan.reduce((s, p) => s + Number(p.terbayar || 0), 0);
    const sumKurang = sortedTagihan.reduce((s, p) => s + Number(p.kurangBayar ?? p.remainingAmount ?? 0), 0);
    const sumQty = sortedTagihan.reduce((s, p) => s + Number(p.qtyTon || p.qty || 0), 0);
    const totalDep = Number(recapStats.totalDepositSemua || 0);
    const totalNet = Number(recapStats.totalNetKekuranganSemua ?? sumKurang);

    summaryCards = [
      { label: 'Total Tagihan Salur', value: formatRpPlain(sumTagihan), tone: 'neutral', sub: `${sortedTagihan.length} Trx • ${sumQty.toFixed(1)} Ton` },
      { label: 'Total Terbayar (Lunas/DP)', value: formatRpPlain(sumTerbayar), tone: 'green' },
      { label: 'Kurang Bayar', value: formatRpPlain(sumKurang), tone: 'orange', sub: `Net: ${formatRpPlain(totalNet)}` },
      { label: 'Total Saldo Deposit', value: formatRpPlain(totalDep), tone: 'blue' },
    ];

    headers = ['No', 'Tanggal', 'Cabang', 'No. DO', 'No. Penyaluran', 'Nama Kios', 'Pupuk (Ton)', 'Total Tagihan', 'Terbayar', 'Kekurangan', 'Status'];
    rows = sortedTagihan.map((item, idx) => {
      const kurang = Number(item.kurangBayar ?? item.remainingAmount ?? 0);
      const terbayar = Number(item.terbayar || 0);
      const statusText = kurang <= 0.01 && Number(item.totalAmount || 0) > 0 ? 'Lunas' : 'Tempo';
      const qtyVal = Number(item.qtyTon || item.qty || 0);
      return [
        idx + 1,
        formatDateDisplay(item.date),
        item.branch || '-',
        item.doNo || '-',
        item.penyaluranNo || item.nomorPenyaluran || '-',
        item.kiosName || '-',
        `${item.fertilizerName || '-'} (${qtyVal} T)`,
        formatRpPlain(item.totalAmount),
        formatRpPlain(terbayar),
        formatRpPlain(kurang),
        statusText,
      ];
    });
    footRow = [
      { content: `TOTAL (${sumQty.toFixed(1)} TON)`, colSpan: 7, align: 'right' },
      { content: formatRpPlain(sumTagihan), align: 'right' },
      { content: formatRpPlain(sumTerbayar), align: 'right', tone: 'green' },
      { content: formatRpPlain(sumKurang), align: 'right', tone: 'red' },
      { content: '', align: 'center' },
    ];
    emptyText = 'Tidak ada data tagihan penyaluran pada filter ini.';
  }

  return {
    activeTabSection,
    docTitle: tabMeta.docTitle,
    tableTitle: tabMeta.tableTitle,
    fileName,
    companyName,
    companySubtitle,
    exporterName,
    directorName,
    branchLabel,
    selectedKiosName,
    periodLabel,
    printedAt,
    searchTerm,
    itemCount,
    summaryCards,
    headers,
    rows,
    footRow,
    emptyText,
  };
}

export function buildPembayaranReportHtml(report) {
  const isCenterCol = (idx) => {
    if (report.activeTabSection === 'rekap_kios') return idx === 0 || idx === 1 || idx === 9;
    if (report.activeTabSection === 'riwayat') return idx <= 3;
    return idx <= 2 || idx === 10;
  };
  const isRightCol = (idx) => {
    if (report.activeTabSection === 'rekap_kios') return idx >= 4 && idx <= 8;
    if (report.activeTabSection === 'riwayat') return idx === 8;
    return idx >= 7 && idx <= 9;
  };

  const isFitContentCol = (idx) =>
    report.activeTabSection === 'riwayat' && (idx === 1 || idx === 3 || idx === 6);

  const headHtml = `<tr>${report.headers
    .map((h, i) => {
      const cls = [isCenterCol(i) ? 'tc' : isRightCol(i) ? 'tr' : '', isFitContentCol(i) ? 'fit' : ''].filter(Boolean).join(' ');
      return `<th${cls ? ` class="${cls}"` : ''}>${escapeHtml(h)}</th>`;
    })
    .join('')}</tr>`;

  const bodyHtml = report.rows.length
    ? report.rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell, i) => {
                const cls = isCenterCol(i) ? 'tc' : isRightCol(i) ? 'tr num' : '';
                let extraStyle = '';
                if (String(cell) === 'Lunas') extraStyle = ' style="color:#15803d;font-weight:800;"';
                else if (String(cell) === 'Tempo' || String(cell) === 'Belum Lunas') extraStyle = ' style="color:#b45309;font-weight:800;"';
                return `<td class="${cls}"${extraStyle}>${escapeHtml(cell)}</td>`;
              })
              .join('')}</tr>`
        )
        .join('')
    : `<tr><td colspan="${report.headers.length}" class="tc muted">${escapeHtml(report.emptyText)}</td></tr>`;

  const toneColorMap = {
    green: '#15803d',
    red: '#dc2626',
    orange: '#ea580c',
    blue: '#1d4ed8',
    neutral: '#0f172a',
  };

  const footHtml = report.footRow
    ? `<tfoot><tr>${report.footRow
        .map((c) => {
          const color = c.tone ? ` style="color:${toneColorMap[c.tone]};"` : '';
          const alignCls = c.align === 'right' ? 'tr num' : c.align === 'center' ? 'tc' : '';
          const colSpanAttr = c.colSpan ? ` colspan="${c.colSpan}"` : '';
          return `<td${colSpanAttr} class="${alignCls}"${color}>${escapeHtml(c.content)}</td>`;
        })
        .join('')}</tr></tfoot>`
    : '';

  const summaryHtml = report.summaryCards
    .map((card) => {
      const toneClass = card.tone || 'neutral';
      const valColor = toneColorMap[toneClass] || '#0f172a';
      return `
        <div class="summary-card ${toneClass}">
          <div class="summary-label">${escapeHtml(card.label)}</div>
          <div class="summary-value" style="color:${valColor};">${escapeHtml(card.value)}</div>
          ${card.sub ? `<div class="summary-sub">${escapeHtml(card.sub)}</div>` : ''}
        </div>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <link rel="stylesheet" href="${GOOGLE_FONTS_LINK_URL}" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: ${getActiveAppFontCss()};
      color: #0f172a;
      margin: 0;
      padding: 18px;
      font-size: 10.5px;
      line-height: 1.4;
      background: #ffffff;
    }
    .header {
      border-bottom: 3px double #14532d;
      padding-bottom: 10px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .company-name { font-size: 16px; font-weight: 900; color: #14532d; letter-spacing: 0.3px; }
    .company-sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .report-title-box { text-align: right; }
    .report-title { font-size: 13.5px; font-weight: 800; color: #0f172a; }
    .report-meta { font-size: 9.5px; color: #475569; margin-top: 2px; }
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
      margin: 12px 0 6px 0;
      border-left: 3px solid #15803d;
      padding-left: 6px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }
    .summary-card { border: 1px solid #cbd5e1; border-radius: 4px; padding: 7px 9px; background: #f8fafc; }
    .summary-card.neutral { border-left: 4px solid #475569; background: #f8fafc; }
    .summary-card.green { border-left: 4px solid #15803d; background: #f0fdf4; }
    .summary-card.orange { border-left: 4px solid #ea580c; background: #fff7ed; }
    .summary-card.blue { border-left: 4px solid #1d4ed8; background: #eff6ff; }
    .summary-label { font-size: 9px; color: #475569; font-weight: 700; text-transform: uppercase; }
    .summary-value { font-size: 13px; font-weight: 900; margin-top: 3px; }
    .summary-sub { font-size: 9px; color: #64748b; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 9.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 4.5px 5.5px; vertical-align: top; }
    th { background: #1e293b; color: #ffffff; font-weight: 700; text-align: left; font-size: 9px; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td { background: #e2e8f0; font-weight: 800; border-top: 2px solid #475569; }
    .tc { text-align: center; }
    .tr { text-align: right; }
    .fit { width: 1%; white-space: nowrap; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .muted { color: #64748b; font-style: italic; padding: 12px !important; }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-top: 22px;
      text-align: center;
      font-size: 10px;
    }
    .sig-line { margin-top: 48px; border-top: 1px solid #334155; padding-top: 4px; font-weight: 700; }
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
    <div><strong>Kios:</strong> ${escapeHtml(report.selectedKiosName)}</div>
    <div><strong>Periode:</strong> ${escapeHtml(report.periodLabel)}</div>
    <div><strong>Total Data:</strong> ${report.itemCount} Baris</div>
    ${report.searchTerm ? `<div><strong>Pencarian:</strong> "${escapeHtml(report.searchTerm)}"</div>` : ''}
  </div>

  <div class="section-title">I. IKHTISAR PEMBAYARAN KIOS</div>
  <div class="summary-grid">
    ${summaryHtml}
  </div>

  <div class="section-title">${escapeHtml(report.tableTitle)}</div>
  <table>
    <thead>${headHtml}</thead>
    <tbody>${bodyHtml}</tbody>
    ${footHtml}
  </table>

  <div class="signatures">
    <div>
      <div>Dibuat Oleh,</div>
      <div class="sig-line">${escapeHtml(report.exporterName)}</div>
    </div>
    <div>
      <div>Diperiksa Oleh,</div>
      <div class="sig-line">Tamara Oca Viandita</div>
    </div>
    <div>
      <div>Mengetahui,</div>
      <div class="sig-line">${report.directorName ? `${escapeHtml(report.directorName)}<div style="font-size: 9px; font-weight: 500; color: #475569; margin-top: 2px;">Direktur</div>` : 'Direktur'}</div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadPembayaranPdf(report) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // Header Kop Perusahaan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 83, 45);
  doc.text(report.companyName, margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(report.companySubtitle, margin, 17.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(report.docTitle, pageWidth - margin, 13, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Dicetak: ${report.printedAt}`, pageWidth - margin, 17.5, { align: 'right' });

  doc.setDrawColor(20, 83, 45);
  doc.setLineWidth(0.7);
  doc.line(margin, 20, pageWidth - margin, 20);
  doc.setLineWidth(0.2);
  doc.line(margin, 21, pageWidth - margin, 21);

  // Meta bar
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, 23.5, contentWidth, 8.5, 1, 1, 'FD');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`Cabang: ${report.branchLabel}`, margin + 3, 28.8);
  doc.text(`Kios: ${report.selectedKiosName}`, margin + 68, 28.8);
  doc.text(`Periode: ${report.periodLabel}`, margin + 150, 28.8);
  doc.text(`Total: ${report.itemCount} Baris`, pageWidth - margin - 3, 28.8, { align: 'right' });

  // Section I: Ikhtisar
  let y = 37.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 83, 45);
  doc.text('I. IKHTISAR PEMBAYARAN KIOS', margin, y);
  y += 2.5;

  const tonePalette = {
    neutral: { fill: [248, 250, 252], border: [71, 85, 105], text: [15, 23, 42] },
    green: { fill: [240, 253, 244], border: [21, 128, 61], text: [21, 128, 61] },
    orange: { fill: [255, 247, 237], border: [234, 88, 12], text: [234, 88, 12] },
    blue: { fill: [239, 246, 255], border: [29, 78, 216], text: [29, 78, 216] },
    red: { fill: [254, 242, 242], border: [220, 38, 38], text: [220, 38, 38] },
  };

  const boxGap = 3.5;
  const cardCount = report.summaryCards.length || 4;
  const boxW = (contentWidth - boxGap * (cardCount - 1)) / cardCount;
  const boxH = 14.5;

  report.summaryCards.forEach((c, idx) => {
    const pal = tonePalette[c.tone] || tonePalette.neutral;
    const x = margin + idx * (boxW + boxGap);
    doc.setFillColor(...pal.fill);
    doc.setDrawColor(203, 213, 225);
    doc.rect(x, y, boxW, boxH, 'FD');
    doc.setFillColor(...pal.border);
    doc.rect(x, y, 1.3, boxH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text(c.label.toUpperCase(), x + 3.2, y + 4.3);
    doc.setFontSize(9.5);
    doc.setTextColor(...pal.text);
    doc.text(c.value, x + 3.2, y + 9.8);
    if (c.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(c.sub, x + 3.2, y + 13.2);
    }
  });

  // Section II: Table
  y += boxH + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 83, 45);
  doc.text(report.tableTitle, margin, y);

  const toneRgb = {
    green: [21, 128, 61],
    red: [220, 38, 38],
    orange: [234, 88, 12],
    blue: [29, 78, 216],
  };

  let columnStyles = {};
  if (report.activeTabSection === 'rekap_kios') {
    columnStyles = {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'center', cellWidth: 18 },
      4: { halign: 'right', cellWidth: 26 },
      5: { halign: 'right', cellWidth: 26 },
      6: { halign: 'right', cellWidth: 26 },
      7: { halign: 'right', cellWidth: 26 },
      8: { halign: 'right', cellWidth: 26, fontStyle: 'bold' },
      9: { halign: 'center', cellWidth: 20, fontStyle: 'bold' },
    };
  } else if (report.activeTabSection === 'riwayat') {
    columnStyles = {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'center', cellWidth: 'wrap' },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'center', cellWidth: 'wrap' },
      4: { cellWidth: 26 },
      6: { cellWidth: 'wrap' },
      8: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
    };
  } else {
    columnStyles = {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'center', cellWidth: 20 },
      2: { halign: 'center', cellWidth: 17 },
      3: { cellWidth: 25 },
      4: { cellWidth: 27 },
      7: { halign: 'right', cellWidth: 26 },
      8: { halign: 'right', cellWidth: 26 },
      9: { halign: 'right', cellWidth: 26 },
      10: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
    };
  }

  const bodyData = report.rows.length
    ? report.rows
    : [[{ content: report.emptyText, colSpan: report.headers.length, styles: { halign: 'center', fontStyle: 'italic' } }]];

  const footData = report.footRow
    ? [
        report.footRow.map((c) => ({
          content: c.content,
          colSpan: c.colSpan || 1,
          styles: {
            halign: c.align || 'left',
            fontStyle: 'bold',
            ...(c.tone && toneRgb[c.tone] ? { textColor: toneRgb[c.tone] } : {}),
          },
        })),
      ]
    : undefined;

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin },
    head: [report.headers],
    body: bodyData,
    foot: footData,
    showFoot: 'lastPage',
    theme: 'grid',
    styles: { fontSize: 7.2, cellPadding: 1.6, textColor: [15, 23, 42], overflow: 'linebreak' },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'body') {
        const val = String(data.cell.raw ?? '');
        if (val === 'Lunas') {
          data.cell.styles.textColor = [21, 128, 61];
        } else if (val === 'Tempo' || val === 'Belum Lunas') {
          data.cell.styles.textColor = [180, 83, 9];
        }
      }
    },
  });

  // Signatures
  let sigY = doc.lastAutoTable.finalY + 9;
  if (sigY + 30 > pageHeight - 10) {
    doc.addPage();
    sigY = 18;
  }

  const colW = contentWidth / 3;
  const sigCols = [
    { title: 'Dibuat Oleh,', name: report.exporterName, sub: '' },
    { title: 'Diperiksa Oleh,', name: 'Tamara Oca Viandita', sub: '' },
    { title: 'Mengetahui,', name: report.directorName || 'Direktur', sub: report.directorName ? 'Direktur' : '' },
  ];

  sigCols.forEach((s, idx) => {
    const centerX = margin + colW * idx + colW / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(s.title, centerX, sigY, { align: 'center' });

    const lineY = sigY + 17;
    doc.setDrawColor(51, 65, 85);
    doc.line(centerX - 26, lineY, centerX + 26, lineY);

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
