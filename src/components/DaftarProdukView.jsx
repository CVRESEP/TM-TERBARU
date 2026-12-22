import React, { useState } from 'react';
import { History, Pencil, Trash2 } from 'lucide-react';
import ModalPriceHistory from './ModalPriceHistory';
import ImportModuleButton from './ImportModuleButton';
import SearchableSelect from './SearchableSelect';
import SearchInput from './SearchInput';
import { formatCurrencyInput, parseCurrencyInput } from '../utils/currency';

export default function DaftarProdukView({ 
  selectedBranch = 'ALL',
  settings = {},
  fertilizers = [], 
  onAddFertilizer,
  onEditFertilizer,
  onDeleteFertilizer,
  onImportModuleData,
  onSyncData
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [historyProduct, setHistoryProduct] = useState(null);

  // Form states
  const [name, setName] = useState('');
  const [branch, setBranch] = useState('ALL');
  const [supplier, setSupplier] = useState('PT PETROKIMIA GRESIK');
  const [buyPrice, setBuyPrice] = useState(2100000);
  const [sellPrice, setSellPrice] = useState(2250000);
  const [hppAngkut, setHppAngkut] = useState(0);
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().split('T')[0]);
  const [priceChangeNotes, setPriceChangeNotes] = useState('');

  const filtered = fertilizers.filter(item => {
    const matchBranch = selectedBranch === 'ALL' || !item.branch || item.branch === 'ALL' || item.branch === selectedBranch;
    const matchSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (item.supplier && item.supplier.toLowerCase().includes(searchTerm.toLowerCase())) ||
                        item.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchBranch && matchSearch;
  });

  const formatRp = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setName('');
    setBranch(selectedBranch !== 'ALL' ? selectedBranch : 'ALL');
    setSupplier('PT PETROKIMIA GRESIK');
    setBuyPrice(2100000);
    setSellPrice(2250000);
    setHppAngkut(0);
    setEffectiveDate(new Date().toISOString().split('T')[0]);
    setPriceChangeNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setName(item.name || item.fertilizerName || item.pupukName || '');
    setBranch(item.branch || 'ALL');
    setSupplier(item.supplier || item.supplierName || 'PT PETROKIMIA GRESIK');
    setBuyPrice(item.buyPrice || item.priceBuy || item.defaultPriceTon || item.pricePerTon || 2100000);
    setSellPrice(item.sellPrice || item.priceSell || item.defaultPriceTon || item.pricePerTon || 2250000);
    setHppAngkut(Number(item.hppAngkut || 0));
    setEffectiveDate(new Date().toISOString().split('T')[0]);
    setPriceChangeNotes('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const bPrice = Number(buyPrice);
    const sPrice = Number(sellPrice);
    const aHpp = Number(hppAngkut) || 0;

    if (editingItem) {
      const prevBuy = editingItem.buyPrice || editingItem.priceBuy || editingItem.defaultPriceTon || 0;
      const prevSell = editingItem.sellPrice || editingItem.priceSell || editingItem.defaultPriceTon || 0;

      let updatedHistory = [...(editingItem.priceHistory || [])];

      if (bPrice !== prevBuy || sPrice !== prevSell) {
        const historyEntry = {
          date: effectiveDate || new Date().toISOString().split('T')[0],
          oldBuyPrice: prevBuy,
          newBuyPrice: bPrice,
          oldSellPrice: prevSell,
          newSellPrice: sPrice,
          notes: priceChangeNotes || 'Penyesuaian patokan harga terbaru'
        };
        updatedHistory = [historyEntry, ...updatedHistory];
      }

      onEditFertilizer({
        ...editingItem,
        name: name || editingItem.fertilizerName || editingItem.id,
        branch,
        supplier,
        buyPrice: bPrice,
        priceBuy: bPrice,
        sellPrice: sPrice,
        priceSell: sPrice,
        hppAngkut: aHpp,
        defaultPriceTon: sPrice,
        priceHistory: updatedHistory
      });
    } else {
      const initialHistory = [{
        date: effectiveDate || new Date().toISOString().split('T')[0],
        oldBuyPrice: bPrice,
        newBuyPrice: bPrice,
        oldSellPrice: sPrice,
        newSellPrice: sPrice,
        notes: 'Pendaftaran harga awal produk'
      }];

      const newProduct = {
        id: `PROD-${Date.now().toString().slice(-4)}`,
        name: name || 'PRODUK BARU',
        branch,
        supplier,
        unit: 'Ton',
        buyPrice: bPrice,
        priceBuy: bPrice,
        sellPrice: sPrice,
        priceSell: sPrice,
        hppAngkut: aHpp,
        defaultPriceTon: sPrice,
        priceHistory: initialHistory
      };
      onAddFertilizer(newProduct);
    }
    setIsModalOpen(false);
    setEditingItem(null);
    setName('');
    setBranch('ALL');
    setBuyPrice(2100000);
    setSellPrice(2250000);
    setHppAngkut(0);
    setEffectiveDate(new Date().toISOString().split('T')[0]);
    setPriceChangeNotes('');
  };

  const isBranchLocked = selectedBranch !== 'ALL';

  const [selectedIds, setSelectedIds] = useState([]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filtered.map(i => i.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  return (
    <div className="fixed-table-page">
      <div className="page-header-box">
        <div>
          <h2 className="page-title">Daftar Produk &amp; HPP</h2>
          <p className="page-desc">Harga beli, HPP angkut, dan harga jual per cabang.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button type="button" className="btn-primary" onClick={handleOpenAdd}>
            + Tambah Produk Baru
          </button>
          {onSyncData && (
            <button
              type="button"
              className="btn-secondary"
              style={{ backgroundColor: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }}
              onClick={() => onSyncData('Sinkronisasi Produk Pupuk')}
              title="Sinkronkan data master pupuk dengan database Turso"
            >
              Sinkronkan Data
            </button>
          )}
          {onImportModuleData && (
            <ImportModuleButton moduleName="fertilizers" onImport={onImportModuleData} label="Import Produk" />
          )}
        </div>
      </div>

      <div className="table-container">
        <div className="table-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <SearchInput
            placeholder="Cari nama produk / supplier..."
            style={{ width: '380px', maxWidth: '100%' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <span style={{ fontSize: '13px', color: '#6b7280' }}>
            Total: <strong>{filtered.length} Jenis Produk</strong>
          </span>
        </div>

        <div className="table-scroll-body">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}>
                <input 
                  type="checkbox" 
                  checked={filtered.length > 0 && selectedIds.length === filtered.length}
                  onChange={handleSelectAll}
                />
              </th>
              <th style={{ width: '60px' }}>NO</th>
              <th>NAMA PRODUK ↑↓</th>
              <th>KABUPATEN ↑↓</th>
              <th>SUPPLIER ↑↓</th>
              <th style={{ textAlign: 'right' }}>HARGA BELI ↑↓</th>
              <th style={{ textAlign: 'right' }}>HPP ANGKUT / TON</th>
              <th style={{ textAlign: 'right' }}>HPP TOTAL / TON</th>
              <th style={{ textAlign: 'right' }}>HARGA JUAL ↑↓</th>
              <th style={{ textAlign: 'right' }}>MARGIN BERSIH / TON</th>
              <th style={{ textAlign: 'center', width: '120px' }}>AKSI</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item, idx) => {
              const bPrice = Number(item.buyPrice || item.priceBuy || item.defaultPriceTon || item.pricePerTon || 0);
              const sPrice = Number(item.sellPrice || item.priceSell || item.defaultPriceTon || item.pricePerTon || 0);
              const aHpp = Number(item.hppAngkut || 0);
              const hppTotal = bPrice + aHpp;
              const marginNet = sPrice - hppTotal;
              const prodName = item.name || item.fertilizerName || item.pupukName || item.id;
              const supplierName = item.supplier || item.supplierName || 'PT PETROKIMIA GRESIK';
              const itemBranch = (item.branch || 'MAGETAN').toUpperCase();
              const isChecked = selectedIds.includes(item.id);

              return (
                <tr 
                  key={item.id}
                  style={{ backgroundColor: isChecked ? '#f0f9ff' : 'transparent', cursor: 'pointer' }}
                  onClick={() => setHistoryProduct(item)}
                  className="table-row-hover"
                >
                  <td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <input 
                      type="checkbox" 
                      checked={isChecked}
                      onChange={() => handleSelectOne(item.id)}
                    />
                  </td>
                  <td style={{ fontWeight: 700, color: '#374151' }}>{idx + 1}</td>
                  <td style={{ fontWeight: 800, color: '#15803d' }}>
                    <span 
                      style={{ 
                        textDecoration: 'underline', 
                        textUnderlineOffset: '3px',
                        cursor: 'pointer' 
                      }}
                      title="Klik untuk melihat riwayat perubahan harga produk ini"
                    >
                      {prodName}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700, color: '#374151' }}>
                    {itemBranch === 'ALL' ? 'SEMUA CABANG' : itemBranch}
                  </td>
                  <td style={{ fontWeight: 600, color: '#4b5563' }}>
                    {supplierName}
                  </td>
                  <td style={{ fontWeight: 700, color: '#111827', textAlign: 'right' }}>
                    Rp {bPrice.toLocaleString('id-ID')}
                  </td>
                  <td style={{ fontWeight: 700, color: '#b45309', textAlign: 'right' }}>
                    Rp {aHpp.toLocaleString('id-ID')}
                  </td>
                  <td style={{ fontWeight: 800, color: '#1d4ed8', textAlign: 'right', backgroundColor: '#f8fafc' }}>
                    Rp {hppTotal.toLocaleString('id-ID')}
                  </td>
                  <td style={{ fontWeight: 800, color: '#111827', textAlign: 'right' }}>
                    Rp {sPrice.toLocaleString('id-ID')}
                  </td>
                  <td style={{ fontWeight: 800, color: marginNet >= 0 ? '#15803d' : '#dc2626', textAlign: 'right' }}>
                    Rp {marginNet.toLocaleString('id-ID')}
                  </td>
                  <td className="action-col" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <div className="action-group">
                      <button 
                        className="btn-secondary action-btn-icon" 
                        style={{ color: '#0369a1', borderColor: '#bae6fd' }} 
                        onClick={() => setHistoryProduct(item)}
                        title="Lihat Riwayat Harga"
                        aria-label="Riwayat"
                      >
                        <History size={13} />
                      </button>
                      <button 
                        className="btn-secondary" 
                        style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center' }} 
                        onClick={() => handleOpenEdit(item)}
                        title="Edit"
                        aria-label="Edit"
                      >
                        <Pencil size={13} />
                      </button>
                      <button 
                        className="btn-danger" 
                        style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center' }} 
                        onClick={() => onDeleteFertilizer(item.id)}
                        title="Hapus"
                        aria-label="Hapus"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={11} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                  Tidak ada produk pupuk yang sesuai.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* POPUP MODAL RIWAYAT PERUBAHAN HARGA */}
      {historyProduct && (
        <ModalPriceHistory
          product={historyProduct}
          onClose={() => setHistoryProduct(null)}
          onOpenEdit={handleOpenEdit}
        />
      )}

      {/* POPUP MODAL TAMBAH / EDIT PRODUK */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>{editingItem ? 'Edit Harga & Data Produk Pupuk' : 'Tambah Produk Pupuk Baru'}</div>
              <button className="btn-secondary" onClick={() => setIsModalOpen(false)}>Tutup</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Nama Produk Pupuk:</label>
                    <input type="text" className="form-input" placeholder="misal: NPK Phonska Bersubsidi" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Cabang Operasional:</label>
                    <SearchableSelect
                      value={isBranchLocked ? selectedBranch : branch}
                      onChange={(e) => !isBranchLocked && setBranch(e.target.value)}
                      disabled={isBranchLocked}
                    >
                      <option value="ALL">Semua Cabang (Global)</option>
                      <option value={settings.branch1Name || 'Magetan'}>{settings.branch1Name || 'Magetan'}</option>
                      <option value={settings.branch2Name || 'Sragen'}>{settings.branch2Name || 'Sragen'}</option>
                    </SearchableSelect>
                    {isBranchLocked && <small style={{ color: '#dc2626', fontSize: '10px' }}>Terkunci ke cabang akun Anda ({selectedBranch}).</small>}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Supplier Produksi:</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="misal: PT PETROKIMIA GRESIK / PT PUPUK SRIWIDJAJA" 
                    value={supplier} 
                    onChange={(e) => setSupplier(e.target.value)} 
                    required 
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" style={{ color: '#1d4ed8', fontWeight: 700 }}>
                      Harga Beli / Ton (Penebusan):
                    </label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={formatCurrencyInput(buyPrice)} 
                      onChange={(e) => setBuyPrice(parseCurrencyInput(e.target.value))} 
                      placeholder="misal: 2.100.000"
                      required 
                    />
                    <small style={{ color: '#6b7280' }}>Harga awal saat Penebusan dari Produsen.</small>
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ color: '#15803d', fontWeight: 700 }}>
                      Harga Jual / Ton (Penyaluran):
                    </label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={formatCurrencyInput(sellPrice)} 
                      onChange={(e) => setSellPrice(parseCurrencyInput(e.target.value))} 
                      placeholder="misal: 2.250.000"
                      required 
                    />
                    <small style={{ color: '#6b7280' }}>Harga penagihan ke Kios Pengecer.</small>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" style={{ color: '#b45309', fontWeight: 700 }}>
                      Biaya Angkutan / HPP Tambahan per Ton (Rp):
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      value={formatCurrencyInput(hppAngkut)}
                      onChange={(e) => setHppAngkut(parseCurrencyInput(e.target.value))}
                      placeholder="misal: 75.000"
                    />
                    <small style={{ color: '#6b7280' }}>Patokan ongkos angkut pemerintah per ton untuk perhitungan HPP Produk.</small>
                  </div>
                  <div className="form-group" style={{ backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>Ringkasan HPP &amp; Margin / Ton:</div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>
                      HPP Total: Rp {((Number(buyPrice) || 0) + (Number(hppAngkut) || 0)).toLocaleString('id-ID')}
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: ((Number(sellPrice) || 0) - ((Number(buyPrice) || 0) + (Number(hppAngkut) || 0))) >= 0 ? '#15803d' : '#dc2626', marginTop: '2px' }}>
                      Margin Bersih: Rp {((Number(sellPrice) || 0) - ((Number(buyPrice) || 0) + (Number(hppAngkut) || 0))).toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Tanggal Perubahan Harga / Berlaku:
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    required
                  />
                  <small style={{ color: '#6b7280' }}>Tanggal resmi saat patokan harga ini berlaku.</small>
                </div>

                {editingItem && (
                  <div className="form-group">
                    <label className="form-label">Alasan / Keterangan Perubahan Harga (Opsional):</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="misal: Penyesuaian HET Pabrik per 1 Agustus"
                      value={priceChangeNotes}
                      onChange={(e) => setPriceChangeNotes(e.target.value)}
                    />
                  </div>
                )}

                {Number(sellPrice) > 0 && Number(buyPrice) > 0 && (
                  <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '8px 12px', borderRadius: '6px', fontSize: '12px' }}>
                    Estimasi Margin Keuntungan: <strong style={{ color: '#15803d' }}>{formatRp(Number(sellPrice) - Number(buyPrice))} / Ton</strong>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Batal</button>
                <button type="submit" className="btn-primary">{editingItem ? 'Simpan Perubahan' : 'Simpan Produk'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}



