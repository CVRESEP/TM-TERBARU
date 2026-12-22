import React, { useState, useMemo } from 'react';
import { formatDateDisplay } from '../utils/currency';
import { getPenyaluranPaymentStats } from '../utils/paymentStats';
import { useSortableTable, SortIcon } from '../utils/useSortableTable';
import ExportMenuButton from './ExportMenuButton';
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from '../utils/exportHelper';

export default function ModalKiosHistory({
  kios,
  penyaluranList = [],
  payments = [],
  deposits = [],
  onClose,
  onOpenPayment,
  onOpenDeposit
}) {
  const [activeTab, setActiveTab] = useState('salur'); // 'salur' | 'bayar'

  // Helper pencocokan kios fleksibel (support ID, Name, & Code dari data legacy)
  const kiosSalur = useMemo(() => {
    if (!kios) return [];
    const kId = String(kios.id || '').toLowerCase().trim();
    const kName = String(kios.name || '').toLowerCase().trim();
    const kCode = String(kios.code || '').toLowerCase().trim();

    return (penyaluranList || [])
      .filter((item) => {
        if (!item) return false;
        const itemKId = String(item.kiosId || '').toLowerCase().trim();
        const itemKName = String(item.kiosName || '').toLowerCase().trim();
        return (
          (itemKId && itemKId === kId) ||
          (itemKName && itemKName === kName) ||
          (itemKId && itemKId === kName) ||
          (itemKId && itemKId === kCode) ||
          (itemKName && itemKName === kId)
        );
      })
      .map((p) => {
        const stats = getPenyaluranPaymentStats(p, payments);
        return {
          ...p,
          totalTagihanCalc: stats.totalTagihan,
          terbayar: stats.terbayar,
          kurangBayar: stats.sisa,
          paymentStatus: stats.sisa === 0 ? 'Lunas' : 'Tempo',
        };
      });
  }, [kios, penyaluranList, payments]);

  const kiosPayments = useMemo(() => {
    if (!kios) return [];
    const kId = String(kios.id || '').toLowerCase().trim();
    const kName = String(kios.name || '').toLowerCase().trim();
    const kCode = String(kios.code || '').toLowerCase().trim();
    return (payments || []).filter((item) => {
      if (!item) return false;
      const itemKId = String(item.kiosId || '').toLowerCase().trim();
      const itemKName = String(item.kiosName || '').toLowerCase().trim();
      return (
        (itemKId && itemKId === kId) ||
        (itemKName && itemKName === kName) ||
        (itemKId && itemKId === kName) ||
        (itemKId && itemKId === kCode) ||
        (itemKName && itemKName === kId)
      );
    });
  }, [kios, payments]);

  const kiosDeposits = useMemo(() => {
    if (!kios) return [];
    const kId = String(kios.id || '').toLowerCase().trim();
    const kName = String(kios.name || '').toLowerCase().trim();
    const kCode = String(kios.code || '').toLowerCase().trim();
    return (deposits || []).filter((item) => {
      if (!item) return false;
      const itemKId = String(item.kiosId || '').toLowerCase().trim();
      const itemKName = String(item.kiosName || '').toLowerCase().trim();
      return (
        (itemKId && itemKId === kId) ||
        (itemKName && itemKName === kName) ||
        (itemKId && itemKId === kName) ||
        (itemKId && itemKId === kCode) ||
        (itemKName && itemKName === kId)
      );
    });
  }, [kios, deposits]);

  const combinedHistory = useMemo(() => {
    const kiosDpLogs = kiosSalur
      .filter((p) => Number(p?.dpAmount || p?.diBayar || 0) > 0)
      .map((p) => ({
        id: `DP-${p.id}`,
        date: p.date,
        doNo: p.doNo || p.id,
        amount: Number(p.dpAmount || p.diBayar || 0),
        logType: 'DP Penyaluran',
        method: 'Tunai (DP Awal)',
        notes: `Pembayaran Awal (DP) saat Penyaluran: ${p.fertilizerName || ''} (${Number(p.qtyTon || p.qty || 0)} Ton)`
      }));

    return [
      ...kiosPayments.map((p) => ({ ...p, logType: 'Pelunasan', method: p.method || p.paymentMethod })),
      ...kiosDeposits.map((d) => ({ ...d, logType: 'Deposit', method: d.method || d.paymentMethod })),
      ...kiosDpLogs
    ];
  }, [kiosSalur, kiosPayments, kiosDeposits]);

  const {
    sorted: sortedSalur,
    sortKey: sortKeySalur,
    sortDir: sortDirSalur,
    sortConfigs: sortConfigsSalur,
    thProps: thSalur
  } = useSortableTable(kiosSalur, 'date', 'desc');

  const {
    sorted: sortedHistory,
    sortKey: sortKeyHistory,
    sortDir: sortDirHistory,
    sortConfigs: sortConfigsHistory,
    thProps: thHistory
  } = useSortableTable(combinedHistory, 'date', 'desc');

  if (!kios) return null;

  const formatRp = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);

  // Financial calculations
  const totalTagihan = kiosSalur.reduce((s, p) => s + Number(p?.totalTagihanCalc || p?.totalAmount || 0), 0);
  const totalTerbayar = kiosSalur.reduce((s, p) => s + Number(p?.terbayar || 0), 0);
  const kekuranganPembayaran = Math.max(0, totalTagihan - totalTerbayar);
  const depositTotal = kiosDeposits.reduce((s, d) => s + Number(d?.amount || 0), 0);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '880px', width: '92%' }} onClick={(e) => e.stopPropagation()}>
        {/* MODAL HEADER */}
        <div className="modal-header" style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#1e293b' }}>
                Riwayat Transaksi: {kios.name}
              </h3>
              <span className={`badge ${kios.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>
                {kios.branch}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
              Pemilik: <strong>{kios.owner || '-'}</strong> | Telepon/WA: <strong>{kios.phone || '-'}</strong> | Alamat: <strong>{kios.address || '-'}</strong>
            </div>
          </div>
          <button className="btn-secondary" onClick={onClose} style={{ fontSize: '14px', fontWeight: 800 }}>Tutup</button>
        </div>

        <div className="modal-body" style={{ paddingTop: '14px' }}>
          {/* SUMMARY MINI CARDS */}
          <div className="grid-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '16px' }}>
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '10px' }}>
              <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 700 }}>TOTAL TAGIHAN</div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#1e293b', marginTop: '2px' }}>{formatRp(totalTagihan)}</div>
              <div style={{ fontSize: '10px', color: '#94a3b8' }}>{kiosSalur.length} Pengiriman DO</div>
            </div>

            <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '10px' }}>
              <div style={{ fontSize: '10px', color: '#15803d', fontWeight: 700 }}>TERBAYAR (DP/LUNAS)</div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>{formatRp(totalTerbayar)}</div>
              <div style={{ fontSize: '10px', color: '#16a34a' }}>Uang Masuk</div>
            </div>

            <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '10px' }}>
              <div style={{ fontSize: '10px', color: '#dc2626', fontWeight: 700 }}>KEKURANGAN TAGIHAN</div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#dc2626', marginTop: '2px' }}>{formatRp(kekuranganPembayaran)}</div>
              <div style={{ fontSize: '10px', color: '#ef4444' }}>Sisa Tempo</div>
            </div>

            <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '10px' }}>
              <div style={{ fontSize: '10px', color: '#1d4ed8', fontWeight: 700 }}>SALDO DEPOSIT</div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#1d4ed8', marginTop: '2px' }}>{formatRp(depositTotal)}</div>
              <div style={{ fontSize: '10px', color: '#2563eb' }}>Titipan Kios</div>
            </div>
          </div>

          {/* TAB BUTTONS + EKSPORT */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={activeTab === 'salur' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setActiveTab('salur')}
              style={{ fontSize: '12px', padding: '5px 12px' }}
            >
              Penyaluran Pupuk ({kiosSalur.length})
            </button>
            <button
              type="button"
              className={activeTab === 'bayar' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setActiveTab('bayar')}
              style={{ fontSize: '12px', padding: '5px 12px' }}
            >
              Pelunasan & Deposit ({combinedHistory.length})
            </button>
            <div style={{ marginLeft: 'auto' }}>
              {(() => {
                const safeKiosName = String(kios.name || 'Kios').replace(/[^a-zA-Z0-9_-]+/g, '_');
                const todayStr = new Date().toISOString().slice(0, 10);
                const buildExportRows = () =>
                  activeTab === 'salur'
                    ? sortedSalur.map((p) => ({
                        Tanggal: formatDateDisplay(p.date),
                        'Nomor DO': p.doNo || '-',
                        Pupuk: p.fertilizerName || '-',
                        'Qty (Ton)': Number(p.qtyTon || 0),
                        'Total Tagihan (Rp)': Number(p.totalTagihanCalc || 0),
                        'Terbayar (Rp)': Number(p.terbayar || 0),
                        'Kekurangan (Rp)': Number(p.kurangBayar || 0),
                        Status: p.paymentStatus || '-',
                      }))
                    : sortedHistory.map((log) => ({
                        Tanggal: formatDateDisplay(log.date),
                        'Tipe Log': log.logType || '-',
                        'No. DO Terkait': log.doNo || '-',
                        'Nominal (Rp)': Number(log.amount || 0),
                        'Metode / Keterangan': `${log.method ? `[${log.method}] ` : ''}${log.notes || '-'}`,
                      }));
                const fileName =
                  activeTab === 'salur'
                    ? `Riwayat_Penyaluran_${safeKiosName}_${todayStr}`
                    : `Riwayat_Pelunasan_Deposit_${safeKiosName}_${todayStr}`;
                const pdfTitle =
                  activeTab === 'salur'
                    ? `Riwayat Penyaluran Pupuk — ${kios.name}`
                    : `Riwayat Pelunasan & Deposit — ${kios.name}`;
                return (
                  <ExportMenuButton
                    label="Eksport"
                    buttonStyle={{ fontSize: '12px', padding: '5px 12px' }}
                    onExportCsv={() => exportRowsToCsv(buildExportRows(), fileName)}
                    onExportExcel={() => exportRowsToExcel(buildExportRows(), activeTab === 'salur' ? 'Penyaluran' : 'Pelunasan_Deposit', fileName)}
                    onExportPdf={() =>
                      exportRowsToPdf({
                        rows: buildExportRows(),
                        title: pdfTitle,
                        subtitle: `${kios.branch || ''} • Dicetak: ${todayStr}`,
                        fileName,
                      })
                    }
                  />
                );
              })()}
            </div>
          </div>

          {/* TAB 1: PENYALURAN DO */}
          {activeTab === 'salur' && (
            <div className="table-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <table className="data-table" style={{ fontSize: '12px' }}>
                <thead>
                  <tr>
                    <th {...thSalur('date')} className="sortable-th">Tanggal <SortIcon colKey="date" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('doNo')} className="sortable-th" style={{ backgroundColor: '#dcfce7' }}>Nomor DO <SortIcon colKey="doNo" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('fertilizerName')} className="sortable-th">Pupuk <SortIcon colKey="fertilizerName" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('qtyTon')} className="sortable-th">Qty (Ton) <SortIcon colKey="qtyTon" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('totalTagihanCalc')} className="sortable-th">Total Tagihan <SortIcon colKey="totalTagihanCalc" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('terbayar')} className="sortable-th">Terbayar <SortIcon colKey="terbayar" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('kurangBayar')} className="sortable-th">Kekurangan <SortIcon colKey="kurangBayar" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                    <th {...thSalur('paymentStatus')} className="sortable-th">Status <SortIcon colKey="paymentStatus" sortKey={sortKeySalur} sortDir={sortDirSalur} sortConfigs={sortConfigsSalur} /></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedSalur.map(p => (
                    <tr key={p.id}>
                      <td>{formatDateDisplay(p.date)}</td>
                      <td style={{ fontWeight: 800, color: '#15803d', fontFamily: 'monospace' }}>{p.doNo}</td>
                      <td style={{ fontWeight: 600 }}>{p.fertilizerName}</td>
                      <td style={{ fontWeight: 700 }}>{Number(p.qtyTon || 0).toFixed(1)} Ton</td>
                      <td>{formatRp(p.totalTagihanCalc)}</td>
                      <td style={{ color: '#15803d', fontWeight: 600 }}>{formatRp(p.terbayar)}</td>
                      <td style={{ color: p.kurangBayar > 0 ? '#dc2626' : '#6b7280', fontWeight: 700 }}>{formatRp(p.kurangBayar)}</td>
                      <td>
                        <span className={`badge ${p.kurangBayar === 0 ? 'badge-success' : 'badge-warning'}`}>
                          {p.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {kiosSalur.length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: '16px', color: '#6b7280' }}>Belum ada riwayat penyaluran pupuk untuk kios ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: PELUNASAN & DEPOSIT */}
          {activeTab === 'bayar' && (
            <div className="table-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <table className="data-table" style={{ fontSize: '12px' }}>
                <thead>
                  <tr>
                    <th {...thHistory('date')} className="sortable-th">Tanggal <SortIcon colKey="date" sortKey={sortKeyHistory} sortDir={sortDirHistory} sortConfigs={sortConfigsHistory} /></th>
                    <th {...thHistory('logType')} className="sortable-th">Tipe Log <SortIcon colKey="logType" sortKey={sortKeyHistory} sortDir={sortDirHistory} sortConfigs={sortConfigsHistory} /></th>
                    <th {...thHistory('doNo')} className="sortable-th">No. DO Terkait <SortIcon colKey="doNo" sortKey={sortKeyHistory} sortDir={sortDirHistory} sortConfigs={sortConfigsHistory} /></th>
                    <th {...thHistory('amount')} className="sortable-th">Nominal (Rp) <SortIcon colKey="amount" sortKey={sortKeyHistory} sortDir={sortDirHistory} sortConfigs={sortConfigsHistory} /></th>
                    <th {...thHistory('notes')} className="sortable-th">Metode / Keterangan <SortIcon colKey="notes" sortKey={sortKeyHistory} sortDir={sortDirHistory} sortConfigs={sortConfigsHistory} /></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedHistory.map(log => (
                    <tr key={log.id}>
                      <td>{formatDateDisplay(log.date)}</td>
                      <td>
                        <span className={`badge ${log.logType === 'Pelunasan' ? 'badge-success' : (log.logType === 'DP Penyaluran' ? 'badge-warning' : 'badge-info')}`}>
                          {log.logType}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: '#15803d' }}>{log.doNo || '-'}</td>
                      <td style={{ fontWeight: 800, color: log.logType === 'Pelunasan' ? '#15803d' : (log.logType === 'DP Penyaluran' ? '#b45309' : '#1d4ed8') }}>
                        {formatRp(log.amount)}
                      </td>
                      <td>{log.method ? `[${log.method}] ` : ''}{log.notes || '-'}</td>
                    </tr>
                  ))}
                  {combinedHistory.length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: '#6b7280' }}>Belum ada riwayat pembayaran atau deposit untuk kios ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="modal-footer" style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ backgroundColor: '#15803d', fontSize: '12px' }}
              onClick={() => {
                onClose();
                if (onOpenPayment) onOpenPayment(kios.id);
              }}
            >
              + Terima Pelunasan Kios Ini
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ backgroundColor: '#1d4ed8', fontSize: '12px' }}
              onClick={() => {
                onClose();
                if (onOpenDeposit) onOpenDeposit(kios.id);
              }}
            >
              + Catat Deposit Kios Ini
            </button>
          </div>

          <button type="button" className="btn-secondary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
