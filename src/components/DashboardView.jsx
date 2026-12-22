import React, { useState, useMemo } from 'react';
import { formatDateDisplay } from '../utils/currency';
import { getPenyaluranPaymentStats } from '../utils/paymentStats';
import DateFilterBar, { matchesDateFilter } from './DateFilterBar';
import SearchableSelect from './SearchableSelect';

export default function DashboardView({
  selectedBranch,
  penebusanList = [],
  doList = [],
  penyaluranList = [],
  kiosks = [],
  payments = [],
  fertilizers = [],
  onNavigate,
  onAddNew,
  onOpenPrint,
  settings,
  onSyncData,
}) {
  const [salurMetric, setSalurMetric] = useState('ton'); // 'ton' | 'amount'
  const [chartLimit, setChartLimit] = useState('12'); // '10' | '12' | '20' | 'all'
  const [kiosSearch, setKiosSearch] = useState('');
  const [chartTooltip, setChartTooltip] = useState(null);
  const [hoveredBarKey, setHoveredBarKey] = useState(null);
  const [hoveredLineIdx, setHoveredLineIdx] = useState(null);
  const [kiosFilterState, setKiosFilterState] = useState({
    mode: 'all',
    dailyDate: '',
    startDate: '',
    endDate: '',
    month: '',
    year: new Date().getFullYear().toString(),
  });

  const currentPenebusan = useMemo(
    () => penebusanList.filter((item) => selectedBranch === 'ALL' || item.branch === selectedBranch),
    [penebusanList, selectedBranch]
  );
  const currentDO = useMemo(
    () => doList.filter((item) => selectedBranch === 'ALL' || item.branch === selectedBranch),
    [doList, selectedBranch]
  );
  const currentPenyaluran = useMemo(
    () => penyaluranList.filter((item) => selectedBranch === 'ALL' || item.branch === selectedBranch),
    [penyaluranList, selectedBranch]
  );

  const totalPenebusanTon = currentPenebusan.reduce((s, i) => s + Number(i.qtyTon || 0), 0);
  const totalPenebusanVal = currentPenebusan.reduce((s, i) => s + Number(i.totalAmount || 0), 0);
  const totalDOTon = currentDO.reduce((s, i) => s + Number(i.qtyTon || 0), 0);
  const totalSalurTon = currentPenyaluran.reduce((s, i) => s + Number(i.qtyTon || 0), 0);
  const totalSalurVal = currentPenyaluran.reduce((s, i) => s + Number(i.totalAmount || 0), 0);
  const sisaQuotaTon = Math.max(0, totalPenebusanTon - totalDOTon);
  const stokGudangKitaTon = Math.max(0, totalDOTon - totalSalurTon);

  const formatRp = (v) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);

  const formatCompactRp = (v) => {
    const num = Number(v || 0);
    if (num >= 1_000_000_000) return `Rp ${(num / 1_000_000_000).toFixed(1)}M`;
    if (num >= 1_000_000) return `Rp ${(num / 1_000_000).toFixed(0)}Jt`;
    if (num >= 1_000) return `Rp ${(num / 1_000).toFixed(0)}Rb`;
    return formatRp(num);
  };

  const shortKiosName = (name = '') => {
    const clean = String(name).trim();
    return clean.length > 13 ? `${clean.slice(0, 12)}…` : clean;
  };

  // Build Kiosk Performance Data
  const kioskPerformance = useMemo(() => {
    const kiosLookup = new Map();
    (kiosks || []).forEach((k) => {
      if (!k) return;
      if (k.id) kiosLookup.set(String(k.id).trim().toLowerCase(), k);
      if (k.name) kiosLookup.set(String(k.name).trim().toLowerCase(), k);
      if (k.code) kiosLookup.set(String(k.code).trim().toLowerCase(), k);
    });

    const map = new Map();
    currentPenyaluran.forEach((p) => {
      if (!p || !matchesDateFilter(p.date, kiosFilterState)) return;
      const rawKey = String(p.kiosId || p.kiosName || 'UNKNOWN').trim();
      const matchedKios =
        kiosLookup.get(rawKey.toLowerCase()) ||
        kiosLookup.get(String(p.kiosName || '').trim().toLowerCase());

      const groupKey = matchedKios
        ? `K-${matchedKios.id}`
        : `N-${String(p.kiosName || rawKey).trim().toLowerCase()}`;
      const displayName = matchedKios?.name || p.kiosName || rawKey;
      const branch = matchedKios?.branch || p.branch || 'Magetan';

      if (!map.has(groupKey)) {
        map.set(groupKey, {
          key: groupKey,
          name: displayName,
          branch,
          totalTon: 0,
          totalAmount: 0,
          paidAmount: 0,
          remainingAmount: 0,
          trxCount: 0,
        });
      }

      const entry = map.get(groupKey);
      const stats = getPenyaluranPaymentStats(p, payments);
      entry.totalTon += Number(p.qtyTon || 0);
      entry.totalAmount += stats.totalTagihan;
      entry.paidAmount += stats.terbayar;
      entry.remainingAmount += stats.sisa;
      entry.trxCount += 1;
    });

    let list = Array.from(map.values()).map((item) => ({
      ...item,
      paidPercent: item.totalAmount > 0 ? Math.min(100, Math.round((item.paidAmount / item.totalAmount) * 100)) : 100,
    }));

    if (kiosSearch.trim()) {
      const q = kiosSearch.trim().toLowerCase();
      list = list.filter((k) => k.name.toLowerCase().includes(q) || k.branch.toLowerCase().includes(q));
    }

    return list;
  }, [currentPenyaluran, kiosks, payments, kiosFilterState, kiosSearch]);

  const salurChartData = useMemo(() => {
    const sorted = [...kioskPerformance].sort((a, b) =>
      salurMetric === 'amount' ? b.totalAmount - a.totalAmount : b.totalTon - a.totalTon
    );
    return chartLimit === 'all' ? sorted : sorted.slice(0, Number(chartLimit));
  }, [kioskPerformance, salurMetric, chartLimit]);

  const paymentChartData = useMemo(() => {
    const sorted = [...kioskPerformance].sort((a, b) => b.totalAmount - a.totalAmount);
    return chartLimit === 'all' ? sorted : sorted.slice(0, Number(chartLimit));
  }, [kioskPerformance, chartLimit]);

  const maxSalurVal = useMemo(() => {
    if (salurChartData.length === 0) return 1;
    return Math.max(
      1,
      ...salurChartData.map((k) => (salurMetric === 'amount' ? k.totalAmount : k.totalTon))
    );
  }, [salurChartData, salurMetric]);

  const maxPaymentVal = useMemo(() => {
    if (paymentChartData.length === 0) return 1;
    return Math.max(1, ...paymentChartData.map((k) => k.totalAmount));
  }, [paymentChartData]);

  const chartTotals = useMemo(() => {
    return kioskPerformance.reduce(
      (acc, k) => {
        acc.ton += k.totalTon;
        acc.amount += k.totalAmount;
        acc.paid += k.paidAmount;
        acc.remaining += k.remainingAmount;
        return acc;
      },
      { ton: 0, amount: 0, paid: 0, remaining: 0 }
    );
  }, [kioskPerformance]);

  const branchLineData = useMemo(() => {
    const b1Name = settings?.branch1Name || 'Magetan';
    const b2Name = settings?.branch2Name || 'Sragen';
    const filtered = (penyaluranList || []).filter(
      (item) =>
        item &&
        (selectedBranch === 'ALL' || item.branch === selectedBranch) &&
        matchesDateFilter(item.date, kiosFilterState)
    );

    const monthSet = new Set();
    filtered.forEach((item) => {
      const mKey = String(item.date || '').trim().slice(0, 7);
      if (mKey.length === 7) monthSet.add(mKey);
    });
    const useDaily = monthSet.size < 2;

    const bucketMap = new Map();
    const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    const formatBucketLabel = (key) => {
      if (useDaily && key.length === 10) {
        const [, mm, dd] = key.split('-');
        return `${dd}/${mm}`;
      }
      if (key.length === 7) {
        const [yy, mm] = key.split('-');
        const mIdx = Number(mm) - 1;
        return `${MONTH_SHORT[mIdx] || mm} ${yy.slice(2)}`;
      }
      return key;
    };

    const branchTotals = { b1Ton: 0, b1Amount: 0, b2Ton: 0, b2Amount: 0 };

    filtered.forEach((item) => {
      const rawDate = String(item.date || '').trim();
      const key = useDaily ? rawDate.slice(0, 10) : rawDate.slice(0, 7);
      if (!key) return;
      if (!bucketMap.has(key)) {
        bucketMap.set(key, {
          key,
          label: formatBucketLabel(key),
          b1Ton: 0,
          b1Amount: 0,
          b2Ton: 0,
          b2Amount: 0,
        });
      }
      const b = bucketMap.get(key);
      const qty = Number(item.qtyTon || 0);
      const amt = Number(item.totalAmount || 0);
      const brLower = String(item.branch || '').trim().toLowerCase();
      const isB2 = brLower === b2Name.toLowerCase() || brLower.includes('sragen');
      if (isB2) {
        b.b2Ton += qty;
        b.b2Amount += amt;
        branchTotals.b2Ton += qty;
        branchTotals.b2Amount += amt;
      } else {
        b.b1Ton += qty;
        b.b1Amount += amt;
        branchTotals.b1Ton += qty;
        branchTotals.b1Amount += amt;
      }
    });

    const points = Array.from(bucketMap.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-12);

    const maxVal = Math.max(
      1,
      ...points.flatMap((p) =>
        salurMetric === 'amount' ? [p.b1Amount, p.b2Amount] : [p.b1Ton, p.b2Ton]
      )
    );

    return { b1Name, b2Name, points, maxVal, branchTotals };
  }, [penyaluranList, selectedBranch, kiosFilterState, salurMetric, settings]);

  const recentPenyaluran = useMemo(() => {
    return [...currentPenyaluran]
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, 5);
  }, [currentPenyaluran]);

  return (
    <div>
      {/* Header */}
      <div
        className="page-header-box"
        style={{
          background: 'linear-gradient(135deg, #0f3d21 0%, #166534 100%)',
          color: '#ffffff',
          borderRadius: '8px',
          padding: '16px 20px',
          marginBottom: '14px',
          border: 'none',
        }}
      >
        <div>
          <h2 className="page-title" style={{ color: '#ffffff', margin: 0, fontSize: '19px' }}>
            Dashboard — {selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch}
          </h2>
          <p className="page-desc" style={{ color: '#bbf7d0', margin: '3px 0 0 0', fontSize: '12px' }}>
            Ringkasan distribusi &amp; pembayaran kios
          </p>
        </div>
        {onSyncData && (
          <button
            type="button"
            className="btn-secondary"
            style={{
              backgroundColor: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              borderColor: 'rgba(255,255,255,0.35)',
              fontWeight: 700,
            }}
            onClick={() => onSyncData('Sinkronisasi Data Dashboard')}
            title="Sinkronkan seluruh data aplikasi dengan database Turso"
          >
             Sinkronkan Data
          </button>
        )}
      </div>

      {/* SHORTCUT BAR */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          padding: '10px 14px',
          marginBottom: '14px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginRight: '4px' }}>Aksi Cepat:</span>
        <button
          className="btn-primary"
          style={{ fontSize: '12px', padding: '5px 11px', backgroundColor: '#1d4ed8' }}
          onClick={() => onAddNew('penebusan')}
        >
          + Penebusan Baru
        </button>
        <span style={{ color: '#cbd5e1', fontWeight: 700 }}>→</span>
        <button
          className="btn-primary"
          style={{ fontSize: '12px', padding: '5px 11px', backgroundColor: '#b45309' }}
          onClick={() => onAddNew('do')}
        >
          + Pengeluaran DO
        </button>
        <span style={{ color: '#cbd5e1', fontWeight: 700 }}>→</span>
        <button
          className="btn-primary"
          style={{ fontSize: '12px', padding: '5px 11px', backgroundColor: '#15803d' }}
          onClick={() => onAddNew('penyaluran')}
        >
          + Penyaluran Kios
        </button>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
          <button className="btn-secondary" style={{ fontSize: '12px' }} onClick={() => onAddNew('kios')}>
            + Kios Baru
          </button>
          <button className="btn-secondary" style={{ fontSize: '12px' }} onClick={() => onAddNew('supplier')}>
            + Supplier Baru
          </button>
        </div>
      </div>

      {/* 3 WORKFLOW CARDS */}
      <div className="grid-3" style={{ gap: '12px', marginBottom: '14px' }}>
        <div className="card" style={{ borderTop: '4px solid #1d4ed8', borderRadius: '8px', padding: '14px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8', letterSpacing: '0.5px' }}>TAHAP 1 — PENEBUSAN SUPPLIER</div>
          <div style={{ fontSize: '24px', fontWeight: 800, margin: '4px 0', color: '#0f172a' }}>{totalPenebusanTon.toFixed(1)} Ton</div>
          <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>Total Nilai: <strong>{formatRp(totalPenebusanVal)}</strong></div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              style={{ flex: 1, fontSize: '12px', padding: '5px 0', backgroundColor: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 700 }}
              onClick={() => onAddNew('penebusan')}
            >
              + Input
            </button>
            <button className="btn-secondary" style={{ flex: 1, fontSize: '12px' }} onClick={() => onNavigate('penebusan')}>
              Lihat Daftar
            </button>
          </div>
        </div>

        <div className="card" style={{ borderTop: '4px solid #b45309', borderRadius: '8px', padding: '14px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#b45309', letterSpacing: '0.5px' }}>TAHAP 2 — PENGELUARAN DO</div>
          <div style={{ fontSize: '24px', fontWeight: 800, margin: '4px 0', color: '#0f172a' }}>{totalDOTon.toFixed(1)} Ton</div>
          <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>Sisa Kuota Supplier: <strong>{sisaQuotaTon.toFixed(1)} Ton</strong></div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              style={{ flex: 1, fontSize: '12px', padding: '5px 0', backgroundColor: '#b45309', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 700 }}
              onClick={() => onAddNew('do')}
            >
              + Input
            </button>
            <button className="btn-secondary" style={{ flex: 1, fontSize: '12px' }} onClick={() => onNavigate('pengeluaran_do')}>
              Lihat Daftar
            </button>
          </div>
        </div>

        <div className="card" style={{ borderTop: '4px solid #15803d', borderRadius: '8px', padding: '14px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#15803d', letterSpacing: '0.5px' }}>TAHAP 3 — PENYALURAN KIOS</div>
          <div style={{ fontSize: '24px', fontWeight: 800, margin: '4px 0', color: '#0f172a' }}>{totalSalurTon.toFixed(1)} Ton</div>
          <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>
            Total Tagihan: <strong>{formatCompactRp(totalSalurVal)}</strong> • Stok: <strong>{stokGudangKitaTon.toFixed(1)} Ton</strong>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              style={{ flex: 1, fontSize: '12px', padding: '5px 0', backgroundColor: '#15803d', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 700 }}
              onClick={() => onAddNew('penyaluran')}
            >
              + Input
            </button>
            <button className="btn-secondary" style={{ flex: 1, fontSize: '12px' }} onClick={() => onNavigate('penyaluran_kios')}>
              Lihat Daftar
            </button>
          </div>
        </div>
      </div>

      {/* FILTER BAR UNTUK KEDUA GRAFIK KIOS */}
      <div
        style={{
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: '12px',
          padding: '10px 14px',
          backgroundColor: '#ffffff',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
        }}
      >
        <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>Filter Grafik Kios:</span>
        <div style={{ flex: '1 1 260px' }}>
          <DateFilterBar filterState={kiosFilterState} setFilterState={setKiosFilterState} />
        </div>
        <input
          type="text"
          className="search-input"
          placeholder="Cari nama kios..."
          value={kiosSearch}
          onChange={(e) => setKiosSearch(e.target.value)}
          style={{ width: '180px', margin: 0 }}
        />
        <SearchableSelect
          style={{ width: '145px', margin: 0 }}
          triggerStyle={{ padding: '6px 8px', fontSize: '12px' }}
          value={chartLimit}
          onChange={(e) => setChartLimit(e.target.value)}
        >
          <option value="10">Top 10 Kios</option>
          <option value="12">Top 12 Kios</option>
          <option value="20">Top 20 Kios</option>
          <option value="all">Semua ({kioskPerformance.length})</option>
        </SearchableSelect>
      </div>

      {/* 3 CHARTS SIDE BY SIDE: PENYALURAN KIOS | GARIS PERFORMA CABANG | PEMBAYARAN KIOS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '14px',
          marginBottom: '15px',
          width: '100%',
          maxWidth: '100%',
        }}
      >
        {/* CHART 1: GRAFIK PERFORMA PENYALURAN TIAP KIOS */}
        <div className="card" style={{ borderRadius: '8px', padding: '16px', marginBottom: 0, minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                 Grafik Performa Penyaluran Kios
              </h3>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Total Tersalur: <strong>{chartTotals.ton.toFixed(1)} Ton</strong> ({formatCompactRp(chartTotals.amount)})
              </div>
            </div>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                onClick={() => setSalurMetric('ton')}
                className={salurMetric === 'ton' ? 'btn-primary' : 'btn-secondary'}
                style={{ fontSize: '11px', padding: '4px 8px', backgroundColor: salurMetric === 'ton' ? '#15803d' : undefined }}
              >
                Ton
              </button>
              <button
                type="button"
                onClick={() => setSalurMetric('amount')}
                className={salurMetric === 'amount' ? 'btn-primary' : 'btn-secondary'}
                style={{ fontSize: '11px', padding: '4px 8px', backgroundColor: salurMetric === 'amount' ? '#1d4ed8' : undefined }}
              >
                Rp
              </button>
            </div>
          </div>

          {salurChartData.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 12px', color: '#64748b', fontSize: '12px', backgroundColor: '#f8fafc', borderRadius: '6px' }}>
              Tidak ada data penyaluran pada filter ini.
            </div>
          ) : (
            <div style={{ overflowX: 'auto', paddingBottom: '4px', maxWidth: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: '6px',
                  height: '210px',
                  padding: '22px 4px 0 4px',
                  borderBottom: '2px solid #cbd5e1',
                  minWidth: salurChartData.length > 10 ? `${salurChartData.length * 46}px` : '100%',
                }}
              >
                {salurChartData.map((kios) => {
                  const val = salurMetric === 'amount' ? kios.totalAmount : kios.totalTon;
                  const heightPct = Math.max(4, Math.round((val / maxSalurVal) * 100));
                  const topLabel = salurMetric === 'amount' ? formatCompactRp(kios.totalAmount).replace('Rp ', '') : `${kios.totalTon.toFixed(1)}T`;
                  const isHovered = hoveredBarKey === `salur-${kios.key}`;
                  const showSalurTip = (e) => {
                    setHoveredBarKey(`salur-${kios.key}`);
                    setChartTooltip({
                      x: e.clientX,
                      y: e.clientY,
                      title: kios.name,
                      subtitle: `Cabang ${kios.branch}`,
                      rows: [
                        { label: 'Tonase Tersalur', value: `${kios.totalTon.toFixed(1)} Ton`, color: '#4ade80' },
                        { label: 'Total Tagihan', value: formatRp(kios.totalAmount), color: '#60a5fa' },
                        { label: 'Jumlah Pengiriman', value: `${kios.trxCount} DO`, color: '#cbd5e1' },
                      ],
                    });
                  };
                  return (
                    <div
                      key={kios.key}
                      onClick={() => onNavigate && onNavigate('penyaluran_kios')}
                      onMouseEnter={showSalurTip}
                      onMouseMove={showSalurTip}
                      onMouseLeave={() => {
                        setHoveredBarKey(null);
                        setChartTooltip(null);
                      }}
                      style={{
                        flex: '1 1 0',
                        minWidth: '32px',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ fontSize: '10px', fontWeight: 700, color: salurMetric === 'amount' ? '#1d4ed8' : '#15803d', marginBottom: '3px', whiteSpace: 'nowrap' }}>
                        {topLabel}
                      </span>
                      <div
                        style={{
                          width: '68%',
                          maxWidth: '32px',
                          height: `${heightPct}%`,
                          borderRadius: '4px 4px 0 0',
                          background:
                            salurMetric === 'amount'
                              ? 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)'
                              : 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                          transform: isHovered ? 'scaleY(1.03)' : 'none',
                          transformOrigin: 'bottom',
                          filter: isHovered ? 'brightness(1.12)' : 'none',
                          boxShadow: isHovered ? '0 0 0 2px rgba(21, 128, 61, 0.25)' : 'none',
                          transition: 'height 0.25s ease, transform 0.15s ease, filter 0.15s ease',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  padding: '6px 4px 0 4px',
                  minWidth: salurChartData.length > 10 ? `${salurChartData.length * 46}px` : '100%',
                }}
              >
                {salurChartData.map((kios) => (
                  <div
                    key={`lbl-${kios.key}`}
                    title={kios.name}
                    style={{
                      flex: '1 1 0',
                      minWidth: '32px',
                      textAlign: 'center',
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#334155',
                      lineHeight: 1.2,
                      wordBreak: 'break-word',
                    }}
                  >
                    {shortKiosName(kios.name)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* CHART 2: GRAFIK GARIS PERFORMA TIAP CABANG */}
        <div className="card" style={{ borderRadius: '8px', padding: '16px', marginBottom: 0, minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                 Grafik Garis Performa Tiap Cabang
              </h3>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {(selectedBranch === 'ALL' || selectedBranch === branchLineData.b1Name) && (
                  <span style={{ color: '#15803d', fontWeight: 700 }}>
                    ● {branchLineData.b1Name}: {salurMetric === 'amount' ? formatCompactRp(branchLineData.branchTotals.b1Amount) : `${branchLineData.branchTotals.b1Ton.toFixed(1)} Ton`}
                  </span>
                )}
                {(selectedBranch === 'ALL' || selectedBranch === branchLineData.b2Name) && (
                  <span style={{ color: '#2563eb', fontWeight: 700 }}>
                    ● {branchLineData.b2Name}: {salurMetric === 'amount' ? formatCompactRp(branchLineData.branchTotals.b2Amount) : `${branchLineData.branchTotals.b2Ton.toFixed(1)} Ton`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {branchLineData.points.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 12px', color: '#64748b', fontSize: '12px', backgroundColor: '#f8fafc', borderRadius: '6px' }}>
              Tidak ada data performa cabang pada filter ini.
            </div>
          ) : (
            (() => {
              const svgW = 440;
              const svgH = 250;
              const padL = 38;
              const padR = 28;
              const padT = 26;
              const padB = 36;
              const plotW = svgW - padL - padR;
              const plotH = svgH - padT - padB;
              const pts = branchLineData.points;
              const maxV = branchLineData.maxVal;
              const showB1 = selectedBranch === 'ALL' || selectedBranch === branchLineData.b1Name;
              const showB2 = selectedBranch === 'ALL' || selectedBranch === branchLineData.b2Name;

              const getX = (idx) => (pts.length === 1 ? padL + plotW / 2 : padL + (idx / (pts.length - 1)) * plotW);
              const getY = (val) => padT + plotH - (val / maxV) * plotH;

              const b1Coords = pts.map((p, i) => ({
                x: getX(i),
                y: getY(salurMetric === 'amount' ? p.b1Amount : p.b1Ton),
                p,
              }));
              const b2Coords = pts.map((p, i) => ({
                x: getX(i),
                y: getY(salurMetric === 'amount' ? p.b2Amount : p.b2Ton),
                p,
              }));

              const labelStep = pts.length > 6 ? Math.ceil(pts.length / 5) : 1;

              return (
                <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: '250px', display: 'block', marginTop: 'auto' }}>
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const gy = padT + plotH - ratio * plotH;
                    const tickVal = maxV * ratio;
                    const tickLabel =
                      salurMetric === 'amount'
                        ? formatCompactRp(tickVal).replace('Rp ', '')
                        : `${tickVal.toFixed(0)}T`;
                    return (
                      <g key={ratio}>
                        <line x1={padL} y1={gy} x2={svgW - padR} y2={gy} stroke={ratio === 0 ? '#cbd5e1' : '#e2e8f0'} strokeWidth={ratio === 0 ? 2 : 1} />
                        <text x={padL - 6} y={gy + 3.5} textAnchor="end" fontSize="10" fill="#64748b" fontWeight={ratio === 0 ? 700 : 400}>
                          {tickLabel}
                        </text>
                      </g>
                    );
                  })}

                  {showB1 && b1Coords.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#15803d"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={b1Coords.map((c) => `${c.x},${c.y}`).join(' ')}
                    />
                  )}
                  {showB2 && b2Coords.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={b2Coords.map((c) => `${c.x},${c.y}`).join(' ')}
                    />
                  )}

                  {hoveredLineIdx !== null && pts[hoveredLineIdx] && (
                    <line
                      x1={getX(hoveredLineIdx)}
                      y1={padT}
                      x2={getX(hoveredLineIdx)}
                      y2={padT + plotH}
                      stroke="#94a3b8"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  )}

                  {showB1 &&
                    b1Coords.map((c, idx) => {
                      const rawVal = salurMetric === 'amount' ? c.p.b1Amount : c.p.b1Ton;
                      const valLabel =
                        salurMetric === 'amount'
                          ? formatCompactRp(rawVal).replace('Rp ', '')
                          : `${rawVal >= 100 ? Math.round(rawVal) : Number(rawVal.toFixed(1))}T`;
                      const b2Y = b2Coords[idx]?.y;
                      const isCloseToB2 = showB2 && typeof b2Y === 'number' && Math.abs(c.y - b2Y) < 18;
                      const placeBelow = isCloseToB2 && c.y > b2Y && c.y + 16 < padT + plotH;
                      const labelY = placeBelow ? c.y + 15 : Math.max(12, c.y - 9);
                      return (
                        <g key={`b1-${c.p.key}`} style={{ pointerEvents: 'none' }}>
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r={hoveredLineIdx === idx ? '6.5' : '4.5'}
                            fill="#15803d"
                            stroke="#ffffff"
                            strokeWidth="1.8"
                            style={{ transition: 'r 0.12s ease' }}
                          />
                          <text
                            x={c.x}
                            y={labelY}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="700"
                            fill="#166534"
                            stroke="#ffffff"
                            strokeWidth="3"
                            paintOrder="stroke"
                          >
                            {valLabel}
                          </text>
                        </g>
                      );
                    })}
                  {showB2 &&
                    b2Coords.map((c, idx) => {
                      const rawVal = salurMetric === 'amount' ? c.p.b2Amount : c.p.b2Ton;
                      const valLabel =
                        salurMetric === 'amount'
                          ? formatCompactRp(rawVal).replace('Rp ', '')
                          : `${rawVal >= 100 ? Math.round(rawVal) : Number(rawVal.toFixed(1))}T`;
                      const b1Y = b1Coords[idx]?.y;
                      const isCloseToB1 = showB1 && typeof b1Y === 'number' && Math.abs(c.y - b1Y) < 18;
                      const placeBelow = isCloseToB1 && c.y >= b1Y && c.y + 16 < padT + plotH;
                      const labelY = placeBelow ? c.y + 15 : Math.max(12, c.y - 9);
                      return (
                        <g key={`b2-${c.p.key}`} style={{ pointerEvents: 'none' }}>
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r={hoveredLineIdx === idx ? '6.5' : '4.5'}
                            fill="#2563eb"
                            stroke="#ffffff"
                            strokeWidth="1.8"
                            style={{ transition: 'r 0.12s ease' }}
                          />
                          <text
                            x={c.x}
                            y={labelY}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="700"
                            fill="#1d4ed8"
                            stroke="#ffffff"
                            strokeWidth="3"
                            paintOrder="stroke"
                          >
                            {valLabel}
                          </text>
                        </g>
                      );
                    })}

                  {pts.map((p, idx) => {
                    const cx = getX(idx);
                    const sliceW = pts.length === 1 ? plotW : plotW / Math.max(1, pts.length - 1);
                    const rx = Math.max(padL, cx - sliceW / 2);
                    const rw = Math.min(svgW - padR - rx, idx === 0 || idx === pts.length - 1 ? sliceW / 2 + 12 : sliceW);
                    const showLineTip = (e) => {
                      setHoveredLineIdx(idx);
                      const rows = [];
                      if (showB1) {
                        rows.push({
                          label: branchLineData.b1Name,
                          value: `${p.b1Ton.toFixed(1)} Ton (${formatCompactRp(p.b1Amount)})`,
                          color: '#4ade80',
                        });
                      }
                      if (showB2) {
                        rows.push({
                          label: branchLineData.b2Name,
                          value: `${p.b2Ton.toFixed(1)} Ton (${formatCompactRp(p.b2Amount)})`,
                          color: '#60a5fa',
                        });
                      }
                      if (showB1 && showB2) {
                        rows.push({
                          label: 'Total Cabang',
                          value: `${(p.b1Ton + p.b2Ton).toFixed(1)} Ton (${formatCompactRp(p.b1Amount + p.b2Amount)})`,
                          color: '#e2e8f0',
                        });
                      }
                      setChartTooltip({
                        x: e.clientX,
                        y: e.clientY,
                        title: `Periode ${p.label}`,
                        subtitle: 'Performa Penyaluran Cabang',
                        rows,
                      });
                    };
                    return (
                      <rect
                        key={`hit-${p.key}`}
                        x={rx}
                        y={padT}
                        width={Math.max(10, rw)}
                        height={plotH + 10}
                        fill="transparent"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={showLineTip}
                        onMouseMove={showLineTip}
                        onMouseLeave={() => {
                          setHoveredLineIdx(null);
                          setChartTooltip(null);
                        }}
                      />
                    );
                  })}

                  {pts.map((p, i) => {
                    const isLast = i === pts.length - 1;
                    const tooCloseToLast = !isLast && pts.length - 1 - i < labelStep * 0.6;
                    if ((i % labelStep !== 0 || tooCloseToLast) && !isLast) return null;
                    return (
                      <text key={`lbl-${p.key}`} x={getX(i)} y={svgH - 12} textAnchor="middle" fontSize="9.5" fill="#475569" fontWeight="600">
                        {p.label}
                      </text>
                    );
                  })}
                </svg>
              );
            })()
          )}
        </div>

        {/* CHART 3: GRAFIK PEMBAYARAN TIAP KIOS (TERBAYAR VS KURANG BAYAR) */}
        <div className="card" style={{ borderRadius: '8px', padding: '16px', marginBottom: 0, minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                 Grafik Pembayaran Tiap Kios
              </h3>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ color: '#15803d', fontWeight: 700 }}>● Terbayar: {formatCompactRp(chartTotals.paid)}</span>
                <span style={{ color: '#ea580c', fontWeight: 700 }}>● Kurang Bayar: {formatCompactRp(chartTotals.remaining)}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 8px' }}
              onClick={() => onNavigate('pembayaran_kios')}
            >
              Detail Pembayaran →
            </button>
          </div>

          {paymentChartData.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 12px', color: '#64748b', fontSize: '12px', backgroundColor: '#f8fafc', borderRadius: '6px' }}>
              Tidak ada data pembayaran pada filter ini.
            </div>
          ) : (
            <div style={{ overflowX: 'auto', paddingBottom: '4px', maxWidth: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: '6px',
                  height: '210px',
                  padding: '22px 4px 0 4px',
                  borderBottom: '2px solid #cbd5e1',
                  minWidth: paymentChartData.length > 10 ? `${paymentChartData.length * 46}px` : '100%',
                }}
              >
                {paymentChartData.map((kios) => {
                  const totalHeightPct = Math.max(4, Math.round((kios.totalAmount / maxPaymentVal) * 100));
                  const paidShare = kios.totalAmount > 0 ? Math.round((kios.paidAmount / kios.totalAmount) * 100) : 100;
                  const unpaidShare = Math.max(0, 100 - paidShare);
                  const isHovered = hoveredBarKey === `pay-${kios.key}`;
                  const showPayTip = (e) => {
                    setHoveredBarKey(`pay-${kios.key}`);
                    setChartTooltip({
                      x: e.clientX,
                      y: e.clientY,
                      title: kios.name,
                      subtitle: `Cabang ${kios.branch} • Lunas ${kios.paidPercent}%`,
                      rows: [
                        { label: 'Total Tagihan', value: formatRp(kios.totalAmount), color: '#cbd5e1' },
                        { label: 'Sudah Terbayar', value: formatRp(kios.paidAmount), color: '#4ade80' },
                        { label: 'Kurang Bayar', value: formatRp(kios.remainingAmount), color: kios.remainingAmount > 0 ? '#fb923c' : '#4ade80' },
                      ],
                    });
                  };

                  return (
                    <div
                      key={`pay-${kios.key}`}
                      onClick={() => onNavigate && onNavigate('pembayaran_kios')}
                      onMouseEnter={showPayTip}
                      onMouseMove={showPayTip}
                      onMouseLeave={() => {
                        setHoveredBarKey(null);
                        setChartTooltip(null);
                      }}
                      style={{
                        flex: '1 1 0',
                        minWidth: '32px',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          color: kios.remainingAmount > 0 ? '#ea580c' : '#15803d',
                          marginBottom: '3px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {kios.paidPercent}%
                      </span>
                      <div
                        style={{
                          width: '68%',
                          maxWidth: '32px',
                          height: `${totalHeightPct}%`,
                          borderRadius: '4px 4px 0 0',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-end',
                          transform: isHovered ? 'scaleY(1.03)' : 'none',
                          transformOrigin: 'bottom',
                          filter: isHovered ? 'brightness(1.1)' : 'none',
                          boxShadow: isHovered ? '0 0 0 2px rgba(29, 78, 216, 0.25)' : 'none',
                          transition: 'height 0.25s ease, transform 0.15s ease, filter 0.15s ease',
                        }}
                      >
                        {unpaidShare > 0 && (
                          <div
                            style={{
                              width: '100%',
                              height: `${unpaidShare}%`,
                              backgroundColor: '#f97316',
                            }}
                          />
                        )}
                        {paidShare > 0 && (
                          <div
                            style={{
                              width: '100%',
                              height: `${paidShare}%`,
                              background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                            }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  padding: '6px 4px 0 4px',
                  minWidth: paymentChartData.length > 10 ? `${paymentChartData.length * 46}px` : '100%',
                }}
              >
                {paymentChartData.map((kios) => (
                  <div
                    key={`pay-lbl-${kios.key}`}
                    title={kios.name}
                    style={{
                      flex: '1 1 0',
                      minWidth: '32px',
                      textAlign: 'center',
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#334155',
                      lineHeight: 1.2,
                      wordBreak: 'break-word',
                    }}
                  >
                    {shortKiosName(kios.name)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TRANSAKSI TERBARU */}
      <div className="table-container">
        <div className="table-toolbar">
          <strong>Transaksi Penyaluran Ke Kios Terbaru</strong>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              className="btn-primary"
              style={{ fontSize: '12px', padding: '4px 12px', backgroundColor: '#15803d' }}
              onClick={() => onAddNew('penyaluran')}
            >
              + Penyaluran Baru
            </button>
            <button className="btn-secondary" style={{ fontSize: '12px' }} onClick={() => onNavigate('penyaluran_kios')}>
              Lihat Semua
            </button>
          </div>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Cabang</th>
              <th>Nomor DO</th>
              <th>Tanggal</th>
              <th>Kios Tujuan</th>
              <th>Jenis Pupuk</th>
              <th>Qty (Ton)</th>
              <th>Total Tagihan</th>
              <th>Pembayaran</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {recentPenyaluran.map((item) => (
              <tr key={item.id}>
                <td>
                  <span className={`badge ${item.branch === (settings?.branch1Name || 'Magetan') ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>
                    {item.branch}
                  </span>
                </td>
                <td style={{ fontWeight: 700, fontFamily: 'monospace', color: '#15803d' }}>{item.doNo}</td>
                <td>{formatDateDisplay(item.date)}</td>
                <td>{item.kiosName}</td>
                <td>{item.fertilizerName}</td>
                <td style={{ fontWeight: 700 }}>{Number(item.qtyTon || 0).toFixed(1)} Ton</td>
                <td>{formatRp(item.totalAmount || 0)}</td>
                <td>
                  <span className={`badge ${item.paymentStatus === 'Lunas' ? 'badge-success' : 'badge-warning'}`}>
                    {item.paymentStatus}
                  </span>
                </td>
                <td>
                  <button className="btn-secondary" style={{ fontSize: '11px' }} onClick={() => onOpenPrint(item, 'penyaluran')}>
                    Cetak SJ
                  </button>
                </td>
              </tr>
            ))}
            {recentPenyaluran.length === 0 && (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                  Belum ada penyaluran. Gunakan tombol shortcut di atas untuk mulai input.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {/* INTERACTIVE FLOATING CHART TOOLTIP */}
      {chartTooltip && (
        <div
          style={{
            position: 'fixed',
            left: Math.min(chartTooltip.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 250),
            top: Math.max(10, chartTooltip.y - 16),
            zIndex: 2500,
            pointerEvents: 'none',
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            color: '#ffffff',
            borderRadius: '8px',
            padding: '10px 12px',
            minWidth: '210px',
            maxWidth: '280px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.28)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            fontSize: '11.5px',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '12.5px', color: '#f8fafc', marginBottom: '2px' }}>
            {chartTooltip.title}
          </div>
          {chartTooltip.subtitle && (
            <div style={{ fontSize: '10.5px', color: '#94a3b8', marginBottom: '6px' }}>
              {chartTooltip.subtitle}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '6px' }}>
            {chartTooltip.rows.map((r) => (
              <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <span style={{ color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: r.color || '#94a3b8', display: 'inline-block' }} />
                  {r.label}
                </span>
                <strong style={{ color: '#ffffff', fontWeight: 700, whiteSpace: 'nowrap' }}>{r.value}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
