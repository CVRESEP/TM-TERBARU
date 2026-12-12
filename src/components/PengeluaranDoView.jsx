import React, { useState } from 'react';
import { formatDateDisplay } from '../utils/currency';
import DateFilterBar, { matchesDateFilter } from './DateFilterBar';
import { useSortableTable, SortIcon } from '../utils/useSortableTable';
import { usePagination } from '../utils/usePagination';
import TablePagination from './TablePagination';
import ModalDetailTransaksi from './ModalDetailTransaksi';
import ImportModuleButton from './ImportModuleButton';

export default function PengeluaranDoView({ 
  selectedBranch, doList, penebusanList, penyaluranList = [], onAddNew, onEdit, onOpenNextStage, onDelete, onDeleteMultiple, onOpenPrint, settings, onNavigate, onImportModuleData, onSyncData
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [detailModalItem, setDetailModalItem] = useState(null);
  const [onlyReadyDo, setOnlyReadyDo] = useState(false);
  const [filterState, setFilterState] = useState({
    mode: 'all', dailyDate: '', startDate: '', endDate: '', month: '',
    year: new Date().getFullYear().toString()
  });

  const filtered = doList.filter(item => {
    const matchBranch = selectedBranch === 'ALL' || item.branch === selectedBranch;
    const matchSearch = (item.doNo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.driverName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.fertilizerName || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchDate = matchesDateFilter(item.date, filterState);
    if (!matchBranch || !matchSearch || !matchDate) return false;
    if (onlyReadyDo) {
      const salurQty = (penyaluranList || [])
        .filter(s => s.doRefId === item.id || (item.doNo && s.doNo === item.doNo))
        .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
      return Number(item.qtyTon || 0) - salurQty > 0.0001;
    }
    return true;
  });
  const summary = filtered.reduce(
    (acc, item) => {
      const qty = Number(item.qtyTon || 0);
      const salurQty = (penyaluranList || [])
        .filter(s => s.doRefId === item.id || (item.doNo && s.doNo === item.doNo))
        .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
      acc.totalDoTon += qty;
      acc.totalSudahSalur += salurQty;
      acc.totalSisaSiapSalur += Math.max(0, qty - salurQty);
      return acc;
    },
    { totalDoTon: 0, totalSudahSalur: 0, totalSisaSiapSalur: 0 }
  );

  const { sorted, sortKey, sortDir, sortConfigs, thProps } = useSortableTable(filtered, 'date', 'desc');
  const { currentPage, setCurrentPage, totalPages, paginatedData, itemsPerPage, setItemsPerPage } = usePagination(sorted, 10);

  return (
    <div>
      <div className="page-header-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
        {/* Bagian Kiri: Ringkasan */}
        <div style={{ flex: '1 1 420px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', alignItems: 'center', minWidth: 0 }}>
          <div
            className="summary-stat-item"
            onClick={() => {
              setOnlyReadyDo(false);
              setSearchTerm('');
              setCurrentPage(1);
            }}
            title="Klik untuk tampilkan semua Pengeluaran DO"
            style={{ borderLeft: '4px solid #b45309', minWidth: 0 }}
          >
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Total Pengeluaran DO</div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#b45309', marginTop: '2px', whiteSpace: 'nowrap' }}>
              {summary.totalDoTon.toFixed(1)} Ton
            </div>
            <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '1px' }}>{filtered.length} Data DO</div>
          </div>
          <div
            className="summary-stat-item"
            onClick={() => onNavigate && onNavigate('penyaluran_kios')}
            title="Klik untuk buka halaman Penyaluran Kios"
            style={{ borderLeft: '4px solid #0284c7', minWidth: 0 }}
          >
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sudah Disalurkan</div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0284c7', marginTop: '2px', whiteSpace: 'nowrap' }}>
              {summary.totalSudahSalur.toFixed(1)} Ton
            </div>
            <div style={{ fontSize: '10.5px', color: '#0284c7', marginTop: '1px' }}>Lihat penyaluran →</div>
          </div>
          <div
            className="summary-stat-item"
            onClick={() => {
              setOnlyReadyDo(prev => !prev);
              setCurrentPage(1);
            }}
            title="Klik untuk saring DO yang masih memiliki sisa siap salur"
            style={{
              borderLeft: `4px solid ${summary.totalSisaSiapSalur > 0 ? '#15803d' : '#64748b'}`,
              minWidth: 0,
              backgroundColor: onlyReadyDo ? '#f0fdf4' : undefined,
            }}
          >
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sisa DO Siap Salur</div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: summary.totalSisaSiapSalur > 0 ? '#15803d' : '#64748b', marginTop: '2px', whiteSpace: 'nowrap' }}>
              {summary.totalSisaSiapSalur.toFixed(1)} Ton
            </div>
            <div style={{ fontSize: '10.5px', color: onlyReadyDo ? '#15803d' : '#64748b', fontWeight: onlyReadyDo ? 700 : 400, marginTop: '1px' }}>
              {onlyReadyDo ? 'Filter aktif (klik reset)' : 'Klik saring sisa > 0'}
            </div>
          </div>
        </div>

        {/* Sekat Pemisah */}
        <div style={{ width: '1px', backgroundColor: '#e2e8f0', alignSelf: 'stretch' }} />

        {/* Bagian Kanan: Judul & Aksi */}
        <div style={{ flex: '1.25 1 480px', display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <h2 className="page-title" style={{ margin: 0 }}>{settings.stage2Name || '2. Pengeluaran DO Gudang'}</h2>
              <p className="page-desc" style={{ margin: '2px 0 0 0' }}>Pengambilan pupuk dari Gudang Supplier ke Gudang Distributor.</p>
            </div>
            <button 
              className="btn-primary" 
              style={{ padding: '8px 16px', fontSize: '13.5px', fontWeight: 'bold', whiteSpace: 'nowrap' }} 
              onClick={() => onAddNew('do')}
            >
              + Input Pengeluaran DO
            </button>
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {onNavigate && (
              <>
                <button className="btn-secondary" onClick={() => onNavigate('penebusan')}>
                  ← Ke Penebusan
                </button>
                <button className="btn-secondary" onClick={() => onNavigate('dashboard')}>
                  Dashboard
                </button>
                <button className="btn-primary" style={{ backgroundColor: '#15803d' }} onClick={() => onNavigate('penyaluran_kios')}>
                  Lanjut ke Penyaluran Kios →
                </button>
              </>
            )}
            {onSyncData && (
              <button 
                type="button"
                className="btn-secondary" 
                style={{ backgroundColor: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0', fontWeight: 700 }}
                onClick={() => onSyncData('Sinkronisasi Pengeluaran DO')}
                title="Sinkronkan data pengeluaran DO dengan database Turso"
              >
                Sinkronkan Data
              </button>
            )}
            {onImportModuleData && (
              <ImportModuleButton moduleName="pengeluaran_do" onImport={onImportModuleData} label="Import DO" />
            )}
          </div>
        </div>
      </div>

      <div className="table-container">
        <DateFilterBar filterState={filterState} setFilterState={setFilterState} />
        
        {/* BAR PENGHAPUSAN TERPILIH */}
        {selectedIds.length > 0 && (
          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fca5a5', padding: '10px 14px', borderRadius: '8px', marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', color: '#991b1b', fontWeight: 700 }}>
               <strong>{selectedIds.length}</strong>data DO dipilih
            </span>
            <button 
              className="btn-danger" 
              style={{ fontSize: '12px', padding: '5px 12px', fontWeight: 800 }}
              onClick={() => {
                if (onDeleteMultiple) {
                  onDeleteMultiple('do', selectedIds);
                  setSelectedIds([]);
                }
              }}
            >
               Hapus {selectedIds.length} Data Terpilih
            </button>
          </div>
        )}

        <div className="table-toolbar">
          <input type="text" placeholder="Cari No. DO / Supir / Pupuk..." className="search-input"
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          <span style={{ fontSize: '13px', color: '#6b7280' }}>Total: <strong>{filtered.length} DO</strong></span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}>
                <input 
                  type="checkbox" 
                  checked={paginatedData.length > 0 && paginatedData.every(item => selectedIds.includes(item.id))}
                  onChange={() => {
                    const allSelected = paginatedData.every(item => selectedIds.includes(item.id));
                    if (allSelected) {
                      setSelectedIds(prev => prev.filter(id => !paginatedData.some(item => item.id === id)));
                    } else {
                      const newIds = new Set([...selectedIds, ...paginatedData.map(item => item.id)]);
                      setSelectedIds(Array.from(newIds));
                    }
                  }}
                  title="Pilih Semua di Halaman Ini"
                />
              </th>
              <th {...thProps('branch')} className="sortable-th text-center" style={{ width: '90px' }}>Cabang <SortIcon colKey="branch" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('doNo')} className="sortable-th" style={{ backgroundColor: '#dcfce7' }}>Nomor DO <SortIcon colKey="doNo" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('date')} className="sortable-th text-center" style={{ width: '100px' }}>Tanggal <SortIcon colKey="date" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('fertilizerName')} className="sortable-th" >Jenis Pupuk <SortIcon colKey="fertilizerName" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('qtyTon')} className="sortable-th text-right" >Qty DO (Ton) <SortIcon colKey="qtyTon" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th className="text-right" >Sudah Disalurkan (Ton)</th>
              <th className="text-right" >Sisa DO Siap Salur (Ton)</th>
              <th className="text-center" >Aksi</th>
            </tr>
          </thead>
          <tbody>
            {paginatedData.map((item) => {
              const salurDariDO = (penyaluranList || [])
                .filter(s => (s.doRefId === item.id || (item.doNo && (s.doNo === item.doNo || s.doRefId === item.doNo))))
                .reduce((sum, s) => sum + Number(s.qtyTon || s.qty || 0), 0);
              const sisaStokDO = Math.max(0, Number(item.qtyTon || item.qty || 0) - salurDariDO);

              return (
                <tr 
                  key={item.id} 
                  style={{ backgroundColor: selectedIds.includes(item.id) ? '#fef2f2' : undefined, cursor: 'pointer' }}
                  onClick={() => setDetailModalItem(item)}
                  className="table-row-hover"
                >
                  <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <input 
                      type="checkbox" 
                      checked={selectedIds.includes(item.id)}
                      onChange={() => {
                        setSelectedIds(prev => prev.includes(item.id) ? prev.filter(i => i !== item.id) : [...prev, item.id]);
                      }}
                    />
                  </td>
                  <td className="text-center"><span className={`badge ${item.branch === (settings.branch1Name || 'Magetan') ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{item.branch}</span></td>
                  <td style={{ fontWeight: 800, color: '#15803d', fontFamily: 'monospace' }}>{item.doNo || item.penebusanId || item.id}</td>
                  <td className="text-center">{formatDateDisplay(item.date)}</td>
                  <td style={{ fontWeight: 600 }}>{item.fertilizerName}</td>
                  <td className="text-right" style={{ fontWeight: 700 }}>{Number(item.qtyTon || item.qty || 0).toFixed(1)} Ton</td>
                  <td className="text-right">{salurDariDO.toFixed(1)} Ton</td>
                  <td className="text-right" style={{ fontWeight: 700, color: sisaStokDO > 0 ? '#15803d' : '#9ca3af' }}>{sisaStokDO.toFixed(1)} Ton</td>
                  <td className="text-center" onClick={(e) => e.stopPropagation()}>
                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                      {sisaStokDO > 0 && (
                        <button
                          className="btn-primary"
                          style={{ fontSize: '11px', padding: '3px 7px', backgroundColor: '#15803d' }}
                          onClick={() => onOpenNextStage('penyaluran', item)}
                          title="Lanjut Penyaluran Ke Kios dari DO ini"
                        >
                          + Salur Kios
                        </button>
                      )}
                      <button className="btn-secondary" style={{ fontSize: '11px', padding: '3px 7px' }} onClick={() => onEdit('do', item)}>Edit</button>
                      <button className="btn-secondary" style={{ fontSize: '11px', padding: '3px 7px' }} onClick={() => onOpenPrint(item, 'do')}>Cetak</button>
                      <button className="btn-danger" style={{ fontSize: '11px', padding: '3px 7px' }} onClick={() => onDelete('do', item.id)}>Hapus</button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={9} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                Belum ada data pengeluaran DO.
              </td></tr>
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr style={{ fontWeight: 800, backgroundColor: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                <td colSpan={5} style={{ textAlign: 'right', padding: '10px 14px' }}>TOTAL KESELURUHAN:</td>
                <td className="text-right" style={{ color: '#0369a1' }}>
                  {filtered.reduce((s, i) => s + Number(i.qtyTon || i.qty || 0), 0).toFixed(1)} Ton
                </td>
                <td className="text-right" style={{ color: '#475569' }}>
                  {filtered.reduce((sum, item) => {
                    const salur = (penyaluranList || []).filter(p => p && (p.doNo === item.doNo || p.doRefId === item.id)).reduce((s, p) => s + Number(p.qtyTon || p.qty || 0), 0);
                    return sum + salur;
                  }, 0).toFixed(1)} Ton
                </td>
                <td className="text-right" style={{ color: '#15803d' }}>
                  {filtered.reduce((sum, item) => {
                    const salur = (penyaluranList || []).filter(p => p && (p.doNo === item.doNo || p.doRefId === item.id)).reduce((s, p) => s + Number(p.qtyTon || p.qty || 0), 0);
                    const sisa = Math.max(0, Number(item.qtyTon || item.qty || 0) - salur);
                    return sum + sisa;
                  }, 0).toFixed(1)} Ton
                </td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
        <TablePagination 
          currentPage={currentPage} 
          totalPages={totalPages} 
          setCurrentPage={setCurrentPage} 
          totalItems={filtered.length} 
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
        />
      </div>

      <ModalDetailTransaksi 
        isOpen={Boolean(detailModalItem)}
        onClose={() => setDetailModalItem(null)}
        data={detailModalItem}
        type="do"
      />
    </div>
  );
}
