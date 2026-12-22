import React, { useState } from 'react';
import { formatCurrencyInput, parseCurrencyInput, formatDateDisplay, getCurrentTimeHHMMSS } from '../utils/currency';
import DateFilterBar, { matchesDateFilter } from './DateFilterBar';
import { useSortableTable, SortIcon } from '../utils/useSortableTable';
import { usePagination } from '../utils/usePagination';
import TablePagination from './TablePagination';
import ImportModuleButton from './ImportModuleButton';
import ModalKasPdfPreview from './ModalKasPdfPreview';
import { buildKasReportData } from '../utils/exportKasPdf';
import SearchableSelect from './SearchableSelect';
import ExportMenuButton from './ExportMenuButton';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exportHelper';

export default function KasUmumView({
  selectedBranch,
  kasUmumList = [],
  onAddKasUmum,
  onDeleteKasUmum,
  onDeleteMultiple,
  settings,
  onImportModuleData,
  onTransferKas,
  onSyncData,
  currentUser
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [filterState, setFilterState] = useState({
    mode: 'all', dailyDate: '', startDate: '', endDate: '', month: '',
    year: new Date().getFullYear().toString()
  });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [pdfPreviewData, setPdfPreviewData] = useState(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  // Transfer Modal State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [trfAmount, setTrfAmount] = useState('');
  const [trfDate, setTrfDate] = useState(new Date().toISOString().split('T')[0]);
  const [trfBranch, setTrfBranch] = useState(selectedBranch === 'ALL' ? (settings.branch1Name || 'Magetan') : selectedBranch);
  const [trfNotes, setTrfNotes] = useState('');

  const handleOpenTransfer = () => {
    setTrfAmount('');
    setTrfDate(new Date().toISOString().split('T')[0]);
    setTrfBranch(selectedBranch === 'ALL' ? (settings.branch1Name || 'Magetan') : selectedBranch);
    setTrfNotes('');
    setIsTransferModalOpen(true);
  };

  const handleSubmitTransfer = (e) => {
    e.preventDefault();
    const parsed = parseCurrencyInput(trfAmount);
    if (!parsed || parsed <= 0) {
      alert('Masukkan nominal transfer kas yang valid!');
      return;
    }
    if (onTransferKas) {
      onTransferKas({
        from: 'kas_umum',
        to: 'kas_angkutan',
        amount: parsed,
        date: trfDate,
        inputTime: getCurrentTimeHHMMSS(),
        branch: trfBranch,
        notes: trfNotes
      });
    }
    setIsTransferModalOpen(false);
  };

  // Form State
  const [branch, setBranch] = useState(selectedBranch === 'ALL' ? (settings.branch1Name || 'Magetan') : selectedBranch);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [type, setType] = useState('Pengeluaran'); // 'Pemasukan' | 'Pengeluaran'
  const [category, setCategory] = useState('Operasional Kantor'); 
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [notes, setNotes] = useState('');

  const formatRp = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);

  const getItemAmount = (item) => {
    if (!item) return 0;
    const num = Number(item.amount !== undefined ? item.amount : (item.nominal !== undefined ? item.nominal : (item.total || 0)));
    return (!isNaN(num) && num > 0) ? num : 0;
  };

  const filtered = kasUmumList.filter(item => {
    const itemBranch = (item.branch || '').toLowerCase();
    const matchBranch = selectedBranch === 'ALL' || itemBranch === selectedBranch.toLowerCase();
    const matchSearch = (item.category || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.recipient || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.description || item.notes || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchDate = matchesDateFilter(item.date, filterState);
    return matchBranch && matchSearch && matchDate;
  }).map(item => ({
    ...item,
    sortTimestamp: `${item.date || ''} ${item.inputTime || '00:00:00'}`
  }));

  const { sorted, sortKey, sortDir, sortConfigs, thProps } = useSortableTable(filtered, 'sortTimestamp', 'desc');
  const { currentPage, setCurrentPage, totalPages, paginatedData, itemsPerPage, setItemsPerPage } = usePagination(sorted, 10);

  // Calculations — follow filtered items
  const totalMasuk = filtered
    .filter(i => {
      const t = String(i.type || i.tipe || '').toLowerCase();
      return t === 'pemasukan' || t.includes('masuk') || t.includes('in');
    })
    .reduce((s, i) => s + getItemAmount(i), 0);

  const totalKeluar = filtered
    .filter(i => {
      const t = String(i.type || i.tipe || '').toLowerCase();
      return t !== 'pemasukan' && !t.includes('masuk') && !t.includes('in');
    })
    .reduce((s, i) => s + getItemAmount(i), 0);

  const saldoAkhir = totalMasuk - totalKeluar;

  const handleOpenModal = (item = null) => {
    if (item) {
      setEditingItem(item);
      setBranch(item.branch);
      setDate(item.date);
      setType(item.type);
      setCategory(item.category);
      setAmount(formatCurrencyInput(item.amount));
      setRecipient(item.recipient || '');
      setNotes(item.notes || '');
    } else {
      setEditingItem(null);
      setBranch(selectedBranch === 'ALL' ? (settings.branch1Name || 'Magetan') : selectedBranch);
      setDate(new Date().toISOString().split('T')[0]);
      setType('Pengeluaran');
      setCategory('Operasional Kantor');
      setAmount('');
      setRecipient('');
      setNotes('');
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedAmt = parseCurrencyInput(amount);
    if (!parsedAmt || parsedAmt <= 0) {
      alert('Masukkan nominal kas umum yang valid!');
      return;
    }

    const payload = {
      id: editingItem ? editingItem.id : `KAS-UMUM-${Date.now()}`,
      branch,
      date,
      inputTime: editingItem ? (editingItem.inputTime || getCurrentTimeHHMMSS()) : getCurrentTimeHHMMSS(),
      type,
      category,
      description: notes || category,
      amount: parsedAmt,
      recipient,
      notes
    };

    onAddKasUmum(payload, Boolean(editingItem));
    if (!editingItem) {
      setCurrentPage(1);
    }
    setIsModalOpen(false);
  };

  const isBranchLocked = selectedBranch !== 'ALL';

  return (
    <div>
      <div className="page-header-box">
        <div>
          <h2 className="page-title">Kas Umum</h2>
          <p className="page-desc">Pencatatan kas masuk &amp; biaya operasional kantor.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => handleOpenModal()}
          >
            + Catat Kas Umum
          </button>
          {onTransferKas && (
            <button
              type="button"
              className="btn-primary"
              style={{ backgroundColor: '#2563eb' }}
              onClick={handleOpenTransfer}
              title="Transfer saldo dari Kas Umum ke Kas Angkutan"
            >
              Transfer ke Kas Angkutan
            </button>
          )}
          <ExportMenuButton
            label="Export Laporan"
            buttonStyle={{ backgroundColor: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca' }}
            title="Export Laporan Kas Umum ke CSV, Excel, atau PDF"
              onExportCsv={() => {
                const rows = filtered.map((item) => ({
                  Cabang: item.branch || '-',
                  Tanggal: formatDateDisplay(item.date),
                  Jenis: item.type || '-',
                  Kategori: item.category || '-',
                  Uraian: item.description || '-',
                  'Nominal (Rp)': Number(item.amount || 0),
                  Catatan: item.notes || '-',
                }));
                exportRowsToCsv(rows, `Kas_Umum_${selectedBranch}_${new Date().toISOString().slice(0, 10)}`);
              }}
              onExportExcel={() => {
                const rows = filtered.map((item) => ({
                  Cabang: item.branch || '-',
                  Tanggal: formatDateDisplay(item.date),
                  Jenis: item.type || '-',
                  Kategori: item.category || '-',
                  Uraian: item.description || '-',
                  'Nominal (Rp)': Number(item.amount || 0),
                  Catatan: item.notes || '-',
                }));
                exportRowsToExcel(rows, 'Kas_Umum', `Kas_Umum_${selectedBranch}_${new Date().toISOString().slice(0, 10)}`);
              }}
              onExportPdf={() => setPdfPreviewData(buildKasReportData({
                mode: 'kas_umum',
                items: filtered,
                selectedBranch,
                filterState,
                settings,
                searchTerm,
                currentUser
              }))}
            />
          {(onSyncData || onImportModuleData) && (
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setIsMoreMenuOpen((prev) => !prev)}
              >
                <span>Menu Lainnya</span>
                <span style={{ fontSize: '10px' }}>{isMoreMenuOpen ? '▴' : '▾'}</span>
              </button>
              {isMoreMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 4px)',
                    minWidth: '200px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    boxShadow: '0 10px 25px rgba(15, 23, 42, 0.16)',
                    zIndex: 1200,
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {onSyncData && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onSyncData('Sinkronisasi Kas Umum');
                      }}
                      style={{ textAlign: 'left', padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: '4px', fontSize: '12.5px', fontWeight: 600, color: '#15803d', cursor: 'pointer' }}
                    >
                      Sinkronkan Data
                    </button>
                  )}
                  {onImportModuleData && (
                    <div style={{ padding: '4px 6px' }}>
                      <ImportModuleButton moduleName="kas_umum" onImport={onImportModuleData} label="Import Kas Umum" />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid-3" style={{ marginBottom: '15px' }}>
        <div className="card" style={{ borderLeft: '4px solid #166534' }}>
          <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 600 }}>Total Pemasukan Kas Umum</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#166534', marginTop: '4px' }}>{formatRp(totalMasuk)}</div>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #dc2626' }}>
          <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 600 }}>Total Pengeluaran Kas Umum</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#dc2626', marginTop: '4px' }}>{formatRp(totalKeluar)}</div>
        </div>
        <div className="card" style={{ borderLeft: `4px solid ${saldoAkhir >= 0 ? '#15803d' : '#dc2626'}` }}>
          <div style={{ fontSize: '12px', color: '#6b7280', fontWeight: 600 }}>Saldo Akhir Kas Umum</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: saldoAkhir >= 0 ? '#15803d' : '#dc2626', marginTop: '4px' }}>
            {formatRp(saldoAkhir)}
          </div>
        </div>
      </div>

      <div className="table-container">
        <DateFilterBar filterState={filterState} setFilterState={setFilterState} />
        
        {/* BAR PENGHAPUSAN TERPILIH */}
        {selectedIds.length > 0 && (
          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fca5a5', padding: '10px 14px', borderRadius: '8px', marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', color: '#991b1b', fontWeight: 700 }}>
               <strong>{selectedIds.length}</strong>data kas umum dipilih
            </span>
            <button 
              className="btn-danger" 
              style={{ fontSize: '12px', padding: '5px 12px', fontWeight: 800 }}
              onClick={() => {
                if (onDeleteMultiple) {
                  onDeleteMultiple('kas_umum', selectedIds);
                  setSelectedIds([]);
                } else if (window.confirm(`Yakin ingin menghapus ${selectedIds.length} data kas umum terpilih?`)) {
                  selectedIds.forEach(id => onDeleteKasUmum(id));
                  setSelectedIds([]);
                }
              }}
            >
               Hapus {selectedIds.length} Data Terpilih
            </button>
          </div>
        )}

        <div className="table-toolbar">
          <input 
            type="text" 
            placeholder="Cari Kategori / Penerima / Keterangan..." 
            className="search-input"
            value={searchTerm} 
            onChange={(e) => setSearchTerm(e.target.value)} 
          />
          <span style={{ fontSize: '13px', color: '#6b7280' }}>Total: <strong>{filtered.length} Transaksi Kas</strong></span>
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
              <th style={{ width: '45px' }} className="text-center">NO</th>
              <th {...thProps('branch')} className="sortable-th text-center">Cabang <SortIcon colKey="branch" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('sortTimestamp')} className="sortable-th text-center">Tanggal &amp; Jam <SortIcon colKey="sortTimestamp" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('category')} className="sortable-th">Kategori <SortIcon colKey="category" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('type')} className="sortable-th text-center">Tipe Kas <SortIcon colKey="type" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('recipient')} className="sortable-th">Penerima / Sumber <SortIcon colKey="recipient" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th {...thProps('amount')} className="sortable-th text-right">Nominal (Rp) <SortIcon colKey="amount" sortKey={sortKey} sortDir={sortDir} sortConfigs={sortConfigs} /></th>
              <th>Keterangan / Catatan</th>
              <th className="text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {paginatedData.map((item, idx) => (
              <tr 
                key={item.id} 
                style={{ backgroundColor: selectedIds.includes(item.id) ? '#fef2f2' : undefined, cursor: 'pointer' }}
                onClick={() => setDetailItem(item)}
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
                <td className="text-center font-mono" style={{ color: '#64748b', fontWeight: 600 }}>
                  {(currentPage - 1) * itemsPerPage + idx + 1}
                </td>
                <td className="text-center">
                  <span className={`badge ${item.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{item.branch}</span>
                </td>
                <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                  {formatDateDisplay(item.date)}{item.inputTime ? `, ${item.inputTime}` : ''}
                </td>
                <td style={{ fontWeight: 600 }}>{item.category}</td>
                <td className="text-center">
                  <span className={`badge ${item.type === 'Pemasukan' ? 'badge-success' : 'badge-danger'}`}>
                    {item.type === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                  </span>
                </td>
                <td>{item.recipient || item.penerima || '-'}</td>
                <td className="text-right" style={{ fontWeight: 800, color: item.type === 'Pemasukan' ? '#15803d' : '#dc2626' }}>
                  {formatRp(getItemAmount(item))}
                </td>
                <td style={{ fontSize: '12px' }}>{item.uraian || item.notes || item.description || item.catatan || '-'}</td>
                <td className="text-center" onClick={(e) => e.stopPropagation()}>
                  <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                    <button className="btn-secondary" style={{ fontSize: '11px', padding: '3px 7px' }} onClick={() => handleOpenModal(item)}>Edit</button>
                    <button className="btn-danger" style={{ fontSize: '11px', padding: '3px 7px' }} onClick={() => onDeleteKasUmum(item.id)}>Hapus</button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                  Belum ada transaksi Kas Umum. Klik "+ Catat Kas Umum" untuk membuat catatan baru.
                </td>
              </tr>
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr style={{ fontWeight: 800, backgroundColor: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                <td colSpan={7} style={{ textAlign: 'right', padding: '10px 14px' }}>TOTAL SALDO KAS UMUM:</td>
                <td className="text-right" style={{
                  color: filtered.reduce((s, i) => s + (i.type === 'Pemasukan' ? Number(i.amount || 0) : -Number(i.amount || 0)), 0) >= 0 ? '#15803d' : '#dc2626'
                }}>
                  {formatRp(filtered.reduce((s, i) => s + (i.type === 'Pemasukan' ? Number(i.amount || 0) : -Number(i.amount || 0)), 0))}
                </td>
                <td colSpan={2}></td>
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

      {/* MODAL FORM KAS UMUM */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>{editingItem ? 'Edit Transaksi Kas Umum' : 'Tambah Catatan Kas Umum'}</div>
              <button className="btn-secondary" onClick={() => setIsModalOpen(false)}>Tutup</button>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Cabang</label>
                  <SearchableSelect
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    disabled={isBranchLocked}
                  >
                    <option value="Magetan">{settings.branch1Name || 'Magetan'}</option>
                    <option value="Sragen">{settings.branch2Name || 'Sragen'}</option>
                  </SearchableSelect>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Tanggal</label>
                  <input type="date" className="search-input" style={{ width: '100%' }} value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Jenis Kas</label>
                  <SearchableSelect value={type} onChange={(e) => setType(e.target.value)}>
                    <option value="Pengeluaran">Pengeluaran (Kas Keluar)</option>
                    <option value="Pemasukan">Pemasukan (Kas Masuk)</option>
                  </SearchableSelect>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Kategori</label>
                  <SearchableSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="Operasional Kantor">Operasional Kantor</option>
                    <option value="Gaji Pegawai">Gaji &amp; Honor Pegawai</option>
                    <option value="Listrik, Air & Internet">Listrik, Air &amp; Internet</option>
                    <option value="ATK & Perlengkapan">ATK &amp; Perlengkapan Kantor</option>
                    <option value="Konsumsi & Dapur">Konsumsi &amp; Dapur</option>
                    <option value="Kasbon Pegawai">Kasbon Pegawai</option>
                    <option value="Setoran Modal / Investor">Setoran Modal / Investor</option>
                    <option value="Lain-lain">Lain-lain</option>
                  </SearchableSelect>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Penerima / Sumber Dana</label>
                  <input 
                    type="text" 
                    className="search-input" 
                    placeholder="Nama Penerima/Pemberi..." 
                    style={{ width: '100%' }}
                    value={recipient} 
                    onChange={(e) => setRecipient(e.target.value)} 
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Nominal (Rp)</label>
                  <input 
                    type="text" 
                    className="search-input" 
                    placeholder="0" 
                    style={{ width: '100%', fontSize: '15px', fontWeight: 700 }}
                    value={amount} 
                    onChange={(e) => setAmount(formatCurrencyInput(e.target.value))} 
                    required 
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Keterangan Detail</label>
                <textarea 
                  className="search-input" 
                  rows={2} 
                  placeholder="Deskripsi transaksi kas umum..." 
                  style={{ width: '100%' }}
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)} 
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Batal</button>
                <button type="submit" className="btn-primary">Simpan Transaksi Kas</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {detailItem && (
        <div className="modal-overlay" style={{ zIndex: 1100 }} onClick={() => setDetailItem(null)}>
          <div className="modal-content" style={{ maxWidth: '540px', padding: 0, borderRadius: '8px', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '14px 20px', borderBottom: '1px solid #e5e7eb',
              backgroundColor: detailItem.type === 'Pemasukan' ? '#15803d' : '#b91c1c', color: '#ffffff'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, textTransform: 'uppercase' }}>
                  RINCIAN DETAIL KAS UMUM
                </h3>
                <div style={{ fontSize: '12px', opacity: 0.9, marginTop: '2px', fontFamily: 'monospace' }}>
                  ID: <strong>{detailItem.id || '-'}</strong> | {formatDateDisplay(detailItem.date)}
                </div>
              </div>
              <button
                onClick={() => setDetailItem(null)}
                style={{ background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#ffffff', fontWeight: 800 }}
              >
                &times;
              </button>
            </div>
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: '#ffffff' }}>
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '13px' }}>
                <div><strong>Cabang:</strong> <span className={`badge ${detailItem.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{detailItem.branch}</span></div>
                <div><strong>Tanggal:</strong> <span>{formatDateDisplay(detailItem.date)}</span></div>
                <div>
                  <strong>Jenis:</strong>{' '}
                  <span className={`badge ${detailItem.type === 'Pemasukan' ? 'badge-success' : 'badge-danger'}`}>
                    {detailItem.type === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                  </span>
                </div>
                <div><strong>Kategori:</strong> <span>{detailItem.category || '-'}</span></div>
                <div style={{ gridColumn: '1 / -1' }}><strong>Penerima / Pihak Terkait:</strong> <span>{detailItem.recipient || detailItem.penerima || '-'}</span></div>
              </div>

              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                backgroundColor: detailItem.type === 'Pemasukan' ? '#dcfce7' : '#fef2f2',
                border: `1px solid ${detailItem.type === 'Pemasukan' ? '#86efac' : '#fecaca'}`,
                borderRadius: '6px', padding: '12px 16px'
              }}>
                <span style={{ fontWeight: 700, fontSize: '14px', color: detailItem.type === 'Pemasukan' ? '#14532d' : '#7f1d1d' }}>
                  Nominal {detailItem.type === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran'}:
                </span>
                <strong style={{ fontSize: '18px', fontWeight: 900, color: detailItem.type === 'Pemasukan' ? '#15803d' : '#dc2626' }}>
                  {formatRp(getItemAmount(detailItem))}
                </strong>
              </div>

              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px', fontSize: '13px' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
                  Uraian / Keterangan
                </div>
                <div style={{ color: '#0f172a', whiteSpace: 'pre-wrap' }}>
                  {detailItem.uraian || detailItem.notes || detailItem.description || detailItem.catatan || '-'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    handleOpenModal(target);
                  }}
                >
                  Edit Transaksi
                </button>
                <button type="button" className="btn-primary" onClick={() => setDetailItem(null)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POP UP FORM TRANSFER KAS UMUM -> KAS ANGKUTAN */}
      {isTransferModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 9999 }} onClick={() => setIsTransferModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '480px', borderRadius: '16px', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ backgroundColor: '#1e3a8a', color: '#fff' }}>
              <div>Transfer Kas: Kas Umum → Kas Angkutan</div>
              <button className="btn-secondary" onClick={() => setIsTransferModalOpen(false)} style={{ color: '#fff' }}>Tutup</button>
            </div>
            <form onSubmit={handleSubmitTransfer}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '12px', marginBottom: '16px', fontSize: '13px', color: '#1e40af' }}>
                  Saldo akan <strong>dikurangkan</strong> dari Kas Umum Kantor dan secara otomatis <strong>ditambahkan</strong> sebagai kas masuk di Kas Angkutan.
                </div>

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label className="form-label" style={{ fontWeight: 700, fontSize: '12px' }}>Cabang Transaksi:</label>
                  <SearchableSelect
                    value={trfBranch}
                    onChange={(e) => setTrfBranch(e.target.value)}
                    disabled={isBranchLocked}
                  >
                    <option value="Magetan">Magetan</option>
                    <option value="Sragen">Sragen</option>
                  </SearchableSelect>
                </div>

                <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 700, fontSize: '12px' }}>Tanggal Transfer:</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      value={trfDate} 
                      onChange={(e) => setTrfDate(e.target.value)} 
                      required 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 700, fontSize: '12px' }}>Nominal Transfer (Rp):</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="misal: 5.000.000" 
                      value={trfAmount ? formatCurrencyInput(trfAmount) : ''} 
                      onChange={(e) => setTrfAmount(parseCurrencyInput(e.target.value))} 
                      required 
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700, fontSize: '12px' }}>Keterangan / Keperluan:</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="misal: Tambahan dana operasional solar armada supir..." 
                    value={trfNotes} 
                    onChange={(e) => setTrfNotes(e.target.value)} 
                  />
                </div>
              </div>

              <div className="modal-footer" style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', padding: '14px 20px', borderTop: '1px solid #e2e8f0' }}>
                <button type="button" className="btn-secondary" onClick={() => setIsTransferModalOpen(false)}>Batal</button>
                <button type="submit"className="btn-primary"style={{ backgroundColor: '#2563eb' }}>Kirim Transfer Saldo </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ModalKasPdfPreview reportData={pdfPreviewData} onClose={() => setPdfPreviewData(null)} />
    </div>
  );
}
