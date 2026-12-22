import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrencyInput, parseCurrencyInput } from '../utils/currency';
import { normalizeProductName } from '../utils/dataNormalizer';
import ExportMenuButton from './ExportMenuButton';
import SearchableSelect from './SearchableSelect';
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from '../utils/exportHelper';

function YearSearchSelect({ value, onChange, nearYears, allYearsRange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const filteredYears = useMemo(() => {
    const q = query.trim();
    if (!q) {
      const list = [...nearYears];
      if (!list.includes(Number(value))) list.push(Number(value));
      return list.sort((a, b) => a - b);
    }
    return allYearsRange.filter((y) => String(y).includes(q));
  }, [query, nearYears, allYearsRange, value]);

  return (
    <div ref={wrapperRef} style={{ position: 'relative', display: 'inline-block', minWidth: '108px' }}>
      <button
        type="button"
        className="filter-select"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setQuery('');
        }}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontWeight: 700,
          cursor: 'pointer',
          backgroundColor: '#ffffff',
        }}
      >
        <span>{value}</span>
        <span style={{ fontSize: '10px', color: '#64748b' }}>▾</span>
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            minWidth: '175px',
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxShadow: '0 8px 20px rgba(15, 23, 42, 0.14)',
            zIndex: 1200,
            padding: '6px',
          }}
        >
          <input
            type="text"
            className="search-input"
            placeholder="Ketik tahun (2010-2050)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            style={{ width: '100%', padding: '5px 8px', fontSize: '12px', marginBottom: '6px' }}
          />
          <div style={{ maxHeight: '190px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {filteredYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  onChange(yr);
                  setIsOpen(false);
                  setQuery('');
                }}
                style={{
                  textAlign: 'left',
                  padding: '5px 8px',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12.5px',
                  fontWeight: Number(yr) === Number(value) ? 800 : 500,
                  backgroundColor: Number(yr) === Number(value) ? '#dcfce7' : 'transparent',
                  color: Number(yr) === Number(value) ? '#166534' : '#1e293b',
                  cursor: 'pointer',
                }}
              >
                {yr}
              </button>
            ))}
            {filteredYears.length === 0 && (
              <div style={{ padding: '6px 8px', fontSize: '11.5px', color: '#64748b' }}>
                Tahun tidak ditemukan (2010–2050)
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const getFertilizerSortRank = (name) => {
  const n = String(name || '').trim().toLowerCase();
  if (n.includes('urea')) return 1;
  if (n.includes('phonska') || n.includes('npk')) return 2;
  if (n.includes('organik') || n.includes('pganik') || n.includes('petroganik')) return 3;
  if (/\bza\b/i.test(n) || n === 'za' || n.startsWith('za ') || n.endsWith(' za')) return 4;
  return 5;
};

export default function EstimasiView({
  selectedBranch = 'ALL',
  settings = {},
  fertilizers = [],
  penebusanList = [],
  penyaluranList = [],
  kasAngkutanList = [],
  kasUmumList = [],
}) {
  const currentYear = new Date().getFullYear();
  const branch1 = settings.branch1Name || 'Magetan';
  const branch2 = settings.branch2Name || 'Sragen';

  const nearYears = useMemo(
    () => [currentYear - 2, currentYear - 1, currentYear, currentYear + 1, currentYear + 2],
    [currentYear]
  );
  const allYearsRange = useMemo(() => {
    const arr = [];
    for (let y = 2010; y <= 2050; y += 1) arr.push(y);
    return arr;
  }, []);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [absorptionPct, setAbsorptionPct] = useState(100);
  const [transportMode, setTransportMode] = useState('hpp'); // 'hpp' | 'actual_avg' | 'custom'
  const [customTransportPerTon, setCustomTransportPerTon] = useState(0);
  const [estKasUmumTahunan, setEstKasUmumTahunan] = useState(0);

  const formatRp = (val) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);
  const formatTon = (val) => Number(val || 0).toLocaleString('id-ID', { maximumFractionDigits: 4 });

  const matchBranch = (itemBranch) => {
    if (selectedBranch === 'ALL') return true;
    const b = String(itemBranch || '').trim().toLowerCase();
    return !b || b === 'all' || b === selectedBranch.toLowerCase();
  };

  const visibleBranches = useMemo(
    () => (selectedBranch === 'ALL' ? [branch1, branch2] : [selectedBranch]),
    [selectedBranch, branch1, branch2]
  );

  // Realisasi aktual pada tahun terpilih (sebagai pembanding & referensi rata-rata biaya)
  const actualStats = useMemo(() => {
    const yrPrefix = String(selectedYear);
    const salurYr = penyaluranList.filter((s) => String(s?.date || '').startsWith(yrPrefix) && matchBranch(s?.branch));
    const tebusYr = penebusanList.filter((p) => String(p?.date || '').startsWith(yrPrefix) && matchBranch(p?.branch));
    const kaYr = kasAngkutanList.filter((k) => String(k?.date || '').startsWith(yrPrefix) && matchBranch(k?.branch));
    const kuYr = kasUmumList.filter((k) => String(k?.date || '').startsWith(yrPrefix) && matchBranch(k?.branch));

    const realSalurTon = salurYr.reduce((s, i) => s + Number(i.qtyTon || i.qty || 0), 0);
    const realOmzet = salurYr.reduce((s, i) => s + Number(i.totalAmount || 0), 0);
    const realTebusVal = tebusYr.reduce((s, i) => s + Number(i.totalAmount || 0), 0);

    const isKaMasuk = (k) => {
      const raw = String(k.type || k.transactionType || 'PENGELUARAN').toUpperCase();
      return raw.includes('PEMASUKAN') || raw.includes('MASUK') || raw.includes('REIMBURSE');
    };
    const getKaAmt = (k) => {
      let val = Number(k.nominal !== undefined ? k.nominal : (k.amount !== undefined ? k.amount : (k.totalNominal || 0)));
      if ((Number.isNaN(val) || val === 0) && !isKaMasuk(k)) {
        val =
          Number(k.admin || k.adminFee || 0) +
          Number(k.uangMakan || k.mealFee || 0) +
          Number(k.palang || k.palangFee || 0) +
          Number(k.solar || k.solarFee || 0) +
          Number(k.upahSopir || k.driverWage || 0) +
          Number(k.lembur || k.overtimeFee || 0) +
          Number(k.helper || k.helperFee || 0) +
          Number(k.lainLain || k.otherFee || 0);
      }
      return Number.isNaN(val) ? 0 : val;
    };
    const realKaKeluar = kaYr.filter((k) => !isKaMasuk(k)).reduce((s, k) => s + getKaAmt(k), 0);

    const isKuMasuk = (k) => {
      const t = String(k.type || k.tipe || '').toLowerCase();
      return t === 'pemasukan' || t.includes('masuk') || t.includes('in');
    };
    const realKuKeluar = kuYr
      .filter((k) => !isKuMasuk(k))
      .reduce((s, k) => s + (Number(k.amount !== undefined ? k.amount : (k.nominal || 0)) || 0), 0);

    const actualAvgAngkutPerTon = realSalurTon > 0 ? realKaKeluar / realSalurTon : 0;
    const realLabaBersih = realOmzet - realTebusVal - realKaKeluar - realKuKeluar;

    return {
      realSalurTon,
      realOmzet,
      realTebusVal,
      realKaKeluar,
      realKuKeluar,
      actualAvgAngkutPerTon,
      realLabaBersih,
    };
  }, [selectedYear, selectedBranch, penyaluranList, penebusanList, kasAngkutanList, kasUmumList]);

  // Helper mencocokkan produk di alokasi dengan master Daftar Produk
  const resolveMasterProduct = (pName, br) => {
    const cleanTarget = String(pName || '').trim().toLowerCase();
    const normTarget = normalizeProductName(pName || '', br || '').toLowerCase();
    return (
      fertilizers.find(
        (f) =>
          String(f.branch || '').trim().toLowerCase() === String(br || '').trim().toLowerCase() &&
          (String(f.name || '').trim().toLowerCase() === cleanTarget ||
            normalizeProductName(f.name || '', f.branch || '').toLowerCase() === normTarget)
      ) ||
      fertilizers.find(
        (f) =>
          String(f.name || '').trim().toLowerCase() === cleanTarget ||
          normalizeProductName(f.name || '', f.branch || '').toLowerCase() === normTarget
      ) ||
      null
    );
  };

  // Hitung estimasi per (Cabang, Produk) dari data Alokasi Tahunan + HPP Produk
  const estimationData = useMemo(() => {
    const sheets = settings?.allocationSheets || {};
    const productMap = new Map();
    const ratio = Math.max(0, Math.min(200, Number(absorptionPct) || 0)) / 100;

    visibleBranches.forEach((br) => {
      const sheet = sheets[`${selectedYear}_${br}`];
      const rows = Array.isArray(sheet?.rows) ? sheet.rows : [];
      rows.forEach((row) => {
        Object.entries(row.quantities || {}).forEach(([pName, qtyRaw]) => {
          const qty = Number(qtyRaw) || 0;
          if (qty <= 0) return;
          const mapKey = `${br}__${pName}`;
          if (!productMap.has(mapKey)) {
            const master = resolveMasterProduct(pName, br);
            const buyPrice = Number(master?.buyPrice || master?.priceBuy || 0);
            const sellPrice = Number(master?.sellPrice || master?.priceSell || 0);
            const hppAngkut = Number(master?.hppAngkut || 0);
            productMap.set(mapKey, {
              branch: br,
              productName: pName,
              alokasiTon: 0,
              buyPrice,
              sellPrice,
              hppAngkut,
            });
          }
          productMap.get(mapKey).alokasiTon += qty;
        });
      });
    });

    const items = Array.from(productMap.values())
      .sort((a, b) => {
        const brCmp = String(a.branch).localeCompare(String(b.branch), 'id');
        if (brCmp !== 0) return brCmp;
        const rankDiff = getFertilizerSortRank(a.productName) - getFertilizerSortRank(b.productName);
        if (rankDiff !== 0) return rankDiff;
        return String(a.productName).localeCompare(String(b.productName), 'id');
      })
      .map((item) => {
        const targetTon = item.alokasiTon * ratio;
        const angkutPerTon =
          transportMode === 'actual_avg'
            ? actualStats.actualAvgAngkutPerTon
            : transportMode === 'custom'
            ? Number(customTransportPerTon) || 0
            : item.hppAngkut;

        const estOmzet = targetTon * item.sellPrice;
        const estModalTebus = targetTon * item.buyPrice;
        const estMarginKotor = estOmzet - estModalTebus;
        const estBiayaAngkut = targetTon * angkutPerTon;
        const estMarginBersih = estMarginKotor - estBiayaAngkut;
        const marginBersihPerTon = item.sellPrice - item.buyPrice - angkutPerTon;

        return {
          ...item,
          targetTon,
          angkutPerTon,
          marginBersihPerTon,
          estOmzet,
          estModalTebus,
          estMarginKotor,
          estBiayaAngkut,
          estMarginBersih,
        };
      });

    const totals = items.reduce(
      (acc, it) => ({
        alokasiTon: acc.alokasiTon + it.alokasiTon,
        targetTon: acc.targetTon + it.targetTon,
        estOmzet: acc.estOmzet + it.estOmzet,
        estModalTebus: acc.estModalTebus + it.estModalTebus,
        estMarginKotor: acc.estMarginKotor + it.estMarginKotor,
        estBiayaAngkut: acc.estBiayaAngkut + it.estBiayaAngkut,
        estMarginBersih: acc.estMarginBersih + it.estMarginBersih,
      }),
      {
        alokasiTon: 0,
        targetTon: 0,
        estOmzet: 0,
        estModalTebus: 0,
        estMarginKotor: 0,
        estBiayaAngkut: 0,
        estMarginBersih: 0,
      }
    );

    const estBiayaUmum = Number(estKasUmumTahunan) || 0;
    const estLabaBersihAkhir = totals.estMarginBersih - estBiayaUmum;

    return { items, totals, estBiayaUmum, estLabaBersihAkhir };
  }, [
    settings?.allocationSheets,
    visibleBranches,
    selectedYear,
    absorptionPct,
    transportMode,
    customTransportPerTon,
    estKasUmumTahunan,
    fertilizers,
    actualStats.actualAvgAngkutPerTon,
  ]);

  const activeBranchTitle = selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch;
  const exportFileName = `Estimasi_Budget_${selectedBranch}_${selectedYear}`;

  const buildExportRows = () => {
    const rows = estimationData.items.map((it) => ({
      Cabang: it.branch,
      Produk: it.productName,
      'Alokasi (Ton)': Number(it.alokasiTon.toFixed(4)),
      'Target Serapan (Ton)': Number(it.targetTon.toFixed(4)),
      'Harga Beli / Ton': it.buyPrice,
      'Harga Jual / Ton': it.sellPrice,
      'Tarif Angkut / Ton': Math.round(it.angkutPerTon),
      'Margin Bersih / Ton': Math.round(it.marginBersihPerTon),
      'Est. Omzet': Math.round(it.estOmzet),
      'Est. Modal Tebus': Math.round(it.estModalTebus),
      'Est. Margin Kotor': Math.round(it.estMarginKotor),
      'Est. Biaya Angkut': Math.round(it.estBiayaAngkut),
      'Est. Margin Bersih': Math.round(it.estMarginBersih),
    }));
    rows.push({
      Cabang: 'TOTAL',
      Produk: '',
      'Alokasi (Ton)': Number(estimationData.totals.alokasiTon.toFixed(4)),
      'Target Serapan (Ton)': Number(estimationData.totals.targetTon.toFixed(4)),
      'Harga Beli / Ton': '',
      'Harga Jual / Ton': '',
      'Tarif Angkut / Ton': '',
      'Margin Bersih / Ton': '',
      'Est. Omzet': Math.round(estimationData.totals.estOmzet),
      'Est. Modal Tebus': Math.round(estimationData.totals.estModalTebus),
      'Est. Margin Kotor': Math.round(estimationData.totals.estMarginKotor),
      'Est. Biaya Angkut': Math.round(estimationData.totals.estBiayaAngkut),
      'Est. Margin Bersih': Math.round(estimationData.totals.estMarginBersih),
    });
    rows.push({
      Cabang: 'EST. BIAYA UMUM',
      Produk: `Tahun ${selectedYear}`,
      'Est. Margin Bersih': -Math.round(estimationData.estBiayaUmum),
    });
    rows.push({
      Cabang: 'EST. BUDGET / LABA BERSIH',
      Produk: `Serapan ${absorptionPct}%`,
      'Est. Margin Bersih': Math.round(estimationData.estLabaBersihAkhir),
    });
    return rows;
  };

  return (
    <div>
      {/* HEADER */}
      <div className="page-header-box btn-print-hide">
        <div>
          <h2 className="page-title">Estimasi Budget ({selectedYear})</h2>
          <p className="page-desc">
            Proyeksi omzet, HPP, angkutan, dan margin ({activeBranchTitle}).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <ExportMenuButton
            label="Export Data"
            onExportCsv={() => exportRowsToCsv(buildExportRows(), exportFileName)}
            onExportExcel={() => exportRowsToExcel(buildExportRows(), `Estimasi_${selectedYear}`, exportFileName)}
            onExportPdf={() =>
              exportRowsToPdf({
                rows: buildExportRows(),
                title: `Estimasi Budget & Proyeksi Laba — ${activeBranchTitle} (${selectedYear})`,
                subtitle: `Serapan: ${absorptionPct}% | Est. Budget Bersih: ${formatRp(estimationData.estLabaBersihAkhir)}`,
                fileName: exportFileName,
                orientation: 'landscape',
              })
            }
          />
          <button type="button" className="btn-primary" onClick={() => window.print()}>
            Cetak Estimasi
          </button>
        </div>
      </div>

      {/* PANEL SIMULASI & ASUMSI */}
      <div className="card btn-print-hide" style={{ marginBottom: '14px' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <label className="form-label" style={{ marginBottom: '4px' }}>Tahun Estimasi:</label>
            <YearSearchSelect
              value={selectedYear}
              onChange={setSelectedYear}
              nearYears={nearYears}
              allYearsRange={allYearsRange}
            />
          </div>

          <div>
            <label className="form-label" style={{ marginBottom: '4px' }}>Target Serapan Alokasi (%):</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="number"
                className="form-input"
                min="0"
                max="200"
                step="1"
                value={absorptionPct}
                onChange={(e) => setAbsorptionPct(Number(e.target.value) || 0)}
                style={{ width: '85px', fontWeight: 700 }}
              />
              {[80, 90, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={Number(absorptionPct) === pct ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '5px 9px', fontSize: '11.5px' }}
                  onClick={() => setAbsorptionPct(pct)}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="form-label" style={{ marginBottom: '4px' }}>Patokan Biaya Angkutan:</label>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <SearchableSelect
                style={{ width: '260px' }}
                triggerStyle={{ fontWeight: 600 }}
                value={transportMode}
                onChange={(e) => setTransportMode(e.target.value)}
              >
                <option value="hpp">HPP Angkut / Ton (Daftar Produk)</option>
                <option value="actual_avg">
                  Rata-rata Aktual {selectedYear} ({formatRp(actualStats.actualAvgAngkutPerTon)}/Ton)
                </option>
                <option value="custom">Input Manual / Ton</option>
              </SearchableSelect>
              {transportMode === 'custom' && (
                <input
                  type="text"
                  className="form-input"
                  value={formatCurrencyInput(customTransportPerTon)}
                  onChange={(e) => setCustomTransportPerTon(parseCurrencyInput(e.target.value))}
                  placeholder="Rp / Ton"
                  style={{ width: '120px' }}
                />
              )}
            </div>
          </div>

          <div>
            <label className="form-label" style={{ marginBottom: '4px' }}>Est. Biaya Kas Umum / Tahun (Rp):</label>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="text"
                className="form-input"
                value={formatCurrencyInput(estKasUmumTahunan)}
                onChange={(e) => setEstKasUmumTahunan(parseCurrencyInput(e.target.value))}
                placeholder="0"
                style={{ width: '145px', fontWeight: 700 }}
              />
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '11.5px', padding: '6px 9px' }}
                onClick={() => setEstKasUmumTahunan(Math.round(actualStats.realKuKeluar))}
                title={`Isi dengan realisasi Kas Umum Keluar tahun ${selectedYear}`}
              >
                Pakai Aktual ({formatRp(actualStats.realKuKeluar)})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid-4" style={{ marginBottom: '14px' }}>
        <div className="card" style={{ borderLeft: '4px solid #1d4ed8', marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>TARGET TONASE ALOKASI ({absorptionPct}%)</div>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#1d4ed8', marginTop: '6px' }}>
            {formatTon(estimationData.totals.targetTon)} Ton
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
            Total Alokasi: {formatTon(estimationData.totals.alokasiTon)} Ton | Realisasi: {formatTon(actualStats.realSalurTon)} Ton
          </div>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #0284c7', marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>ESTIMASI OMZET PENJUALAN</div>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#0369a1', marginTop: '6px' }}>
            {formatRp(estimationData.totals.estOmzet)}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
            Modal Tebus: {formatRp(estimationData.totals.estModalTebus)}
          </div>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #b45309', marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>ESTIMASI BIAYA ANGKUTAN &amp; UMUM</div>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#b45309', marginTop: '6px' }}>
            {formatRp(estimationData.totals.estBiayaAngkut + estimationData.estBiayaUmum)}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
            Angkut: {formatRp(estimationData.totals.estBiayaAngkut)} | Umum: {formatRp(estimationData.estBiayaUmum)}
          </div>
        </div>

        <div className="card" style={{ borderLeft: `4px solid ${estimationData.estLabaBersihAkhir >= 0 ? '#15803d' : '#dc2626'}`, marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>ESTIMASI BUDGET / LABA BERSIH</div>
          <div
            style={{
              fontSize: '20px',
              fontWeight: 800,
              color: estimationData.estLabaBersihAkhir >= 0 ? '#15803d' : '#dc2626',
              marginTop: '6px',
            }}
          >
            {formatRp(estimationData.estLabaBersihAkhir)}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
            Margin Kotor Pupuk: {formatRp(estimationData.totals.estMarginKotor)}
          </div>
        </div>
      </div>

      {/* TABEL RINCIAN ESTIMASI PER PRODUK */}
      <div className="printable-document">
        <div className="table-container" style={{ marginBottom: '14px' }}>
          <div className="table-toolbar">
            <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a' }}>
              Rincian Proyeksi Budget Per Produk ({activeBranchTitle} — Tahun {selectedYear})
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              Sumber harga &amp; HPP Angkut: Master Daftar Produk
            </div>
          </div>
          <table className="data-table" style={{ fontSize: '12px' }}>
            <thead>
              <tr>
                <th>Cabang</th>
                <th>Produk</th>
                <th className="text-right">Alokasi (Ton)</th>
                <th className="text-right">Target ({absorptionPct}%)</th>
                <th className="text-right">Harga Beli/Ton</th>
                <th className="text-right">Harga Jual/Ton</th>
                <th className="text-right">HPP Angkut/Ton</th>
                <th className="text-right">Margin Bersih/Ton</th>
                <th className="text-right">Est. Omzet</th>
                <th className="text-right">Est. Modal Tebus</th>
                <th className="text-right">Est. Margin Kotor</th>
                <th className="text-right">Est. Biaya Angkut</th>
                <th className="text-right" style={{ backgroundColor: '#f0fdf4', color: '#166534' }}>Est. Margin Bersih</th>
              </tr>
            </thead>
            <tbody>
              {estimationData.items.map((it) => (
                <tr key={`${it.branch}_${it.productName}`}>
                  <td style={{ fontWeight: 700 }}>{it.branch}</td>
                  <td style={{ fontWeight: 700, color: '#0f172a' }}>{it.productName}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTon(it.alokasiTon)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{formatTon(it.targetTon)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(it.buyPrice)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(it.sellPrice)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#b45309' }}>{formatRp(it.angkutPerTon)}</td>
                  <td
                    className="text-right"
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: 700,
                      color: it.marginBersihPerTon >= 0 ? '#15803d' : '#dc2626',
                    }}
                  >
                    {formatRp(it.marginBersihPerTon)}
                  </td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(it.estOmzet)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(it.estModalTebus)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{formatRp(it.estMarginKotor)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#dc2626' }}>{formatRp(it.estBiayaAngkut)}</td>
                  <td
                    className="text-right"
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: 800,
                      backgroundColor: '#f0fdf4',
                      color: it.estMarginBersih >= 0 ? '#166534' : '#dc2626',
                    }}
                  >
                    {formatRp(it.estMarginBersih)}
                  </td>
                </tr>
              ))}
              {estimationData.items.length === 0 && (
                <tr>
                  <td colSpan={13} style={{ textAlign: 'center', padding: '22px', color: '#6b7280' }}>
                    Belum ada data Alokasi untuk {activeBranchTitle} tahun {selectedYear}. Silakan isi di menu <strong>Distribusi ▾ → Alokasi Tahunan</strong>.
                  </td>
                </tr>
              )}
              {estimationData.items.length > 0 && (
                <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 800 }}>
                  <td colSpan={2}>TOTAL KESELURUHAN</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTon(estimationData.totals.alokasiTon)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTon(estimationData.totals.targetTon)}</td>
                  <td colSpan={4}></td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estOmzet)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estModalTebus)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estMarginKotor)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#dc2626' }}>{formatRp(estimationData.totals.estBiayaAngkut)}</td>
                  <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#166534' }}>{formatRp(estimationData.totals.estMarginBersih)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* RINGKASAN PROYEKSI BUDGET VS REALISASI TAHUN BERJALAN */}
        <div className="card">
          <div className="card-title">Ringkasan Proyeksi Budget vs Realisasi Tahun {selectedYear}</div>
          <table className="data-table" style={{ marginBottom: 0 }}>
            <thead>
              <tr>
                <th>Komponen Budget / Laba Rugi</th>
                <th className="text-right">Estimasi Budget ({absorptionPct}% Alokasi)</th>
                <th className="text-right">Realisasi Berjalan ({selectedYear})</th>
                <th className="text-right">Sisa Potensi / Selisih</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Pendapatan Penjualan Pupuk</td>
                <td className="text-right" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estOmzet)}</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(actualStats.realOmzet)}</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#0369a1' }}>{formatRp(estimationData.totals.estOmzet - actualStats.realOmzet)}</td>
              </tr>
              <tr>
                <td>Modal Penebusan Supplier (Harga Beli)</td>
                <td className="text-right" style={{ color: '#b45309', fontVariantNumeric: 'tabular-nums' }}>({formatRp(estimationData.totals.estModalTebus)})</td>
                <td className="text-right" style={{ color: '#b45309', fontVariantNumeric: 'tabular-nums' }}>({formatRp(actualStats.realTebusVal)})</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estModalTebus - actualStats.realTebusVal)}</td>
              </tr>
              <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700 }}>
                <td>Margin Kotor Pupuk</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estMarginKotor)}</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(actualStats.realOmzet - actualStats.realTebusVal)}</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatRp(estimationData.totals.estMarginKotor - (actualStats.realOmzet - actualStats.realTebusVal))}
                </td>
              </tr>
              <tr>
                <td>Biaya Angkutan (HPP Angkut vs Kas Angkutan)</td>
                <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(estimationData.totals.estBiayaAngkut)})</td>
                <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(actualStats.realKaKeluar)})</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.totals.estBiayaAngkut - actualStats.realKaKeluar)}</td>
              </tr>
              <tr>
                <td>Biaya Operasional Umum (Kas Umum)</td>
                <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(estimationData.estBiayaUmum)})</td>
                <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(actualStats.realKuKeluar)})</td>
                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(estimationData.estBiayaUmum - actualStats.realKuKeluar)}</td>
              </tr>
              <tr style={{ backgroundColor: '#dcfce7', fontWeight: 800, fontSize: '13.5px' }}>
                <td style={{ color: '#166534' }}>ESTIMASI BUDGET / LABA BERSIH ({selectedYear})</td>
                <td className="text-right" style={{ color: estimationData.estLabaBersihAkhir >= 0 ? '#166534' : '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>
                  {formatRp(estimationData.estLabaBersihAkhir)}
                </td>
                <td className="text-right" style={{ color: actualStats.realLabaBersih >= 0 ? '#166534' : '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>
                  {formatRp(actualStats.realLabaBersih)}
                </td>
                <td className="text-right" style={{ color: '#1d4ed8', fontVariantNumeric: 'tabular-nums' }}>
                  {formatRp(estimationData.estLabaBersihAkhir - actualStats.realLabaBersih)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

