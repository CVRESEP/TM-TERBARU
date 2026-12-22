import React, { useState, useEffect } from 'react';
import ModalNotification from './ModalNotification';
import SearchableSelect from './SearchableSelect';
import DateInputDdmmyyyy, { getTodayDdmmyyyy, isoToDdmmyyyy, parseDdmmyyyyToIso } from './DateInputDdmmyyyy';
import { formatCurrencyInput, parseCurrencyInput } from '../utils/currency';

const MAGETAN_VILLAGES_BY_KECAMATAN = {
  Maospati: [
    'Kel. Kraton',
    'Kel. Maospati',
    'Kel. Mranggen',
    'Desa Gulun',
    'Desa Klagen Gambiran',
    'Desa Malang',
    'Desa Ngujung',
    'Desa Pandeyan',
    'Desa Pesu',
    'Desa Ronowijayan',
    'Desa Sempol',
    'Desa Sugihwaras',
    'Desa Sumberejo',
    'Desa Suratmajan',
    'Desa Tanjungsepreh',
  ],
  Barat: [
    'Kel. Mangge',
    'Kel. Tebon',
    'Desa Bangunasri',
    'Desa Banjarejo',
    'Desa Blaran',
    'Desa Bogorejo',
    'Desa Jonggrang',
    'Desa Karangsono',
    'Desa Klagen',
    'Desa Manjung',
    'Desa Ngumpul',
    'Desa Panggung',
    'Desa Purwodadi',
    'Desa Rejomulyo',
  ],
  Karangrejo: [
    'Kel. Karangrejo',
    'Kel. Manisrejo',
    'Desa Baluk',
    'Desa Gandri',
    'Desa Gebyok',
    'Desa Gondang',
    'Desa Grabahan',
    'Desa Kauman',
    'Desa Mantren',
    'Desa Maron',
    'Desa Patihan',
    'Desa Pelem',
    'Desa Prampelan',
    'Desa Sambirembe',
  ],
};

export default function ModalTransaction(props) {
  if (!props.isOpen) return null;
  return <ModalTransactionContent {...props} />;
}

function ModalTransactionContent({
  onClose, formType,
  defaultBranch, suppliers, kiosks, fertilizers, drivers = [],
  penebusanList, doList, penyaluranList, onSave,
  editData = null, initialPenebusanId = '', initialDoRefId = ''
}) {

  const [alertConfig, setAlertConfig] = useState(null);

  const isBranchLocked = defaultBranch !== 'ALL';
  const activeBranch = isBranchLocked ? defaultBranch : (editData?.branch || 'Magetan');

  const [branch, setBranch] = useState(activeBranch);

  useEffect(() => {
    if (isBranchLocked) {
      setBranch(defaultBranch);
    }
  }, [defaultBranch, isBranchLocked]);
  const [date, setDate] = useState(() => isoToDdmmyyyy(editData?.date) || getTodayDdmmyyyy());
  const [doNo, setDoNo] = useState(editData?.doNo || '');
  const [supplierId, setSupplierId] = useState(editData?.supplierId || suppliers[0]?.id || '');
  const [fertilizerId, setFertilizerId] = useState(editData?.fertilizerId || fertilizers[0]?.id || 'UREA');
  const [qtyTon, setQtyTon] = useState(editData?.qtyTon || 8);
  const [pricePerTon, setPricePerTon] = useState(editData?.pricePerTon || 2250000);
  const [notes, setNotes] = useState(editData?.notes || '');

  // DO fields
  const [penebusanId, setPenebusanId] = useState(editData?.penebusanId || initialPenebusanId || '');
  const [driverName, setDriverName] = useState(editData?.driverName || '');
  const [vehiclePlate, setVehiclePlate] = useState(editData?.vehiclePlate || '');
  const [targetWarehouse, setTargetWarehouse] = useState(editData?.targetWarehouse || '');

  // Penyaluran fields
  const [doRefId, setDoRefId] = useState(editData?.doRefId || initialDoRefId || '');
  const [penyaluranNo, setPenyaluranNo] = useState(editData?.penyaluranNo || editData?.nomorPenyaluran || '');
  const [kiosId, setKiosId] = useState(editData?.kiosId || '');
  const [paymentStatus, setPaymentStatus] = useState(editData?.paymentStatus || 'Lunas');
  const [dpAmount, setDpAmount] = useState(editData?.dpAmount !== undefined ? editData?.dpAmount : (editData?.diBayar || 0));
  const [selectedDriverId, setSelectedDriverId] = useState('');

  // Master data: Kios & Supplier
  const [kiosName, setKiosName] = useState(editData?.name || '');
  const [kiosOwner, setKiosOwner] = useState(editData?.owner || '');
  const [kiosDistrict, setKiosDistrict] = useState(editData?.district || '');
  const [kiosVillage, setKiosVillage] = useState(editData?.village || '');
  const [kiosAddress, setKiosAddress] = useState(editData?.address || '');
  const [kiosPhone, setKiosPhone] = useState(editData?.phone || '');
  const [supplierName, setSupplierName] = useState(editData?.name || '');
  const [supplierContact, setSupplierContact] = useState(editData?.contact || '');
  const [supplierAddress, setSupplierAddress] = useState(editData?.address || '');

  // Master data: Driver
  const [drName, setDrName] = useState(editData?.name || '');
  const [drPlate, setDrPlate] = useState(editData?.vehiclePlate || editData?.truckNumber || '');
  const [drPhone, setDrPhone] = useState(editData?.phone || '');

  const availablePenebusan = penebusanList.filter(p => p.branch === branch);
  const availableDoList = doList.filter(d => d.branch === branch);
  const availableKiosks = kiosks.filter(k => k.branch === branch);
  const availableDrivers = drivers.filter(d => d.branch === branch || d.branch === 'ALL');
  const availableFertilizers = fertilizers.filter(f => !f.branch || f.branch === 'ALL' || f.branch.toLowerCase() === branch.toLowerCase());

  // Filter only items with available quota (sisa > 0)
  const selectablePenebusan = availablePenebusan.filter(p => {
    const taken = doList.filter(d => (d.penebusanId === p.id || (p.doNo && d.doNo === p.doNo)) && d.id !== editData?.id).reduce((s, i) => s + Number(i.qtyTon || 0), 0);
    const sisa = Number(p.qtyTon || 0) - taken;
    return sisa > 0.0001 || p.id === editData?.penebusanId;
  });

  const selectableDoList = availableDoList.filter(d => {
    const salur = penyaluranList.filter(s => (s.doRefId === d.id || (d.doNo && s.doNo === d.doNo)) && s.id !== editData?.id).reduce((s, i) => s + Number(i.qtyTon || 0), 0);
    const stok = Number(d.qtyTon || 0) - salur;
    return stok > 0.0001 || d.id === editData?.doRefId;
  });

  useEffect(() => {
    if (!editData && availableFertilizers.length > 0) {
      const exists = availableFertilizers.some(f => f.id === fertilizerId);
      if (!exists) {
        setFertilizerId(availableFertilizers[0].id);
      }
    }
  }, [branch, availableFertilizers, editData]);

  // Auto-fill from selected Penebusan if not editing
  const selectedPenebusan = penebusanList.find(p => p.id === penebusanId);
  useEffect(() => {
    if (selectedPenebusan && !editData) {
      setDoNo(selectedPenebusan.doNo || '');
      setFertilizerId(selectedPenebusan.fertilizerId || fertilizerId);
      setTargetWarehouse(`Gudang Utama ${branch}`);
      if (formType === 'do') {
        const pQty = Number(selectedPenebusan.qtyTon || selectedPenebusan.qty || 0);
        if (pQty > 0) {
          const taken = doList
            .filter(d => (d.penebusanId === selectedPenebusan.id || (selectedPenebusan.doNo && d.doNo === selectedPenebusan.doNo)) && d.id !== editData?.id)
            .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
          const sisa = Math.max(0, pQty - taken);
          const baseQuota = sisa > 0 ? sisa : pQty;
          setQtyTon(Math.min(8, baseQuota));
        }
      }
    }
  }, [penebusanId, editData, formType]);

  // Auto-fill from selected DO for Penyaluran if not editing
  const selectedDO = doList.find(d => d.id === doRefId);
  useEffect(() => {
    if (selectedDO) {
      setDoNo(selectedDO.doNo || '');
      if (!editData) {
        setFertilizerId(selectedDO.fertilizerId || fertilizerId);
        
        // Auto-generate NO PENYALURAN format: [NO_DO]-[INCREMENT] (e.g. 12345-01, 12345-02)
        const targetDoNo = selectedDO.doNo || '';
        const countExisting = penyaluranList.filter(s => 
          s.doNo === targetDoNo || (s.penyaluranNo && s.penyaluranNo.startsWith(`${targetDoNo}-`))
        ).length;
        const nextSeq = countExisting + 1;
        const seqStr = String(nextSeq).padStart(2, '0');
        setPenyaluranNo(`${targetDoNo}-${seqStr}`);

        if (formType === 'penyaluran') {
          const doQty = Number(selectedDO.qtyTon || selectedDO.qty || 0);
          if (doQty > 0) {
            const salurDariDO = penyaluranList
              .filter(s => (s.doRefId === selectedDO.id || (selectedDO.doNo && s.doNo === selectedDO.doNo)) && s.id !== editData?.id)
              .reduce((sum, i) => sum + Number(i.qtyTon || 0), 0);
            const sisaStokDO = Math.max(0, Number((doQty - salurDariDO).toFixed(4)));
            setQtyTon(Math.min(8, sisaStokDO));
          }
        }
      }
    }
  }, [doRefId, editData, selectedDO, penyaluranList, formType]);

  // Default auto-select first available options if empty
  useEffect(() => {
    if (formType === 'do' && !penebusanId && selectablePenebusan.length > 0 && !editData) {
      setPenebusanId(selectablePenebusan[0].id);
    }
  }, [formType, selectablePenebusan, penebusanId, editData]);

  useEffect(() => {
    if (formType === 'penyaluran' && !doRefId && selectableDoList.length > 0 && !editData) {
      setDoRefId(selectableDoList[0].id);
    }
  }, [formType, selectableDoList, doRefId, editData]);

  // Driver selection handler for Penyaluran
  useEffect(() => {
    if (formType === 'penyaluran') {
      if (editData?.driverName) {
        const match = availableDrivers.find(d => d.name === editData.driverName);
        if (match) {
          setSelectedDriverId(match.id);
        } else {
          setSelectedDriverId('manual');
        }
      } else if (availableDrivers.length > 0 && !selectedDriverId) {
        setSelectedDriverId(availableDrivers[0].id);
        setDriverName(availableDrivers[0].name);
        setVehiclePlate(availableDrivers[0].vehiclePlate);
      }
    }
  }, [formType, branch, editData, availableDrivers.length]);

  const handleDriverSelectChange = (e) => {
    const val = e.target.value;
    setSelectedDriverId(val);
    if (val === 'manual') {
      setDriverName('');
      setVehiclePlate('');
    } else {
      const found = drivers.find(d => d.id === val);
      if (found) {
        setDriverName(found.name);
        setVehiclePlate(found.vehiclePlate);
      }
    }
  };

  // Set defaults on open
  useEffect(() => {
    if (!editData) {
      if (initialPenebusanId) setPenebusanId(initialPenebusanId);
      else if (availablePenebusan.length > 0 && formType === 'do' && !penebusanId) {
        setPenebusanId(availablePenebusan[0].id);
      }

      if (initialDoRefId) setDoRefId(initialDoRefId);
      else if (availableDoList.length > 0 && formType === 'penyaluran' && !doRefId) {
        setDoRefId(availableDoList[0].id);
      }
    }
  }, [formType, branch, editData, initialPenebusanId, initialDoRefId]);

  // Auto price & supplier from fertilizer master data if not editing
  useEffect(() => {
    if (!editData) {
      const targetFertId = fertilizerId || availableFertilizers[0]?.id || fertilizers[0]?.id;
      const f = fertilizers.find(x => x.id === targetFertId);
      if (f) {
        if (formType === 'penebusan') {
          const buyP = f.buyPrice ?? f.priceBuy ?? f.defaultPriceTon ?? 2100000;
          setPricePerTon(buyP);

          // Auto select matching supplier from product data
          const fertSupplier = f.supplier || f.supplierId || f.supplierName;
          if (fertSupplier) {
            const sQuery = String(fertSupplier).trim().toLowerCase();
            const matchedSup = suppliers.find(s => 
              s.id.toLowerCase() === sQuery || 
              s.name.toLowerCase() === sQuery ||
              s.name.toLowerCase().includes(sQuery) ||
              sQuery.includes(s.name.toLowerCase())
            );
            if (matchedSup) {
              setSupplierId(matchedSup.id);
            } else {
              setSupplierId(fertSupplier);
            }
          } else if (suppliers.length > 0) {
            setSupplierId(suppliers[0].id);
          }
        } else if (formType === 'penyaluran') {
          const sellP = f.sellPrice ?? f.priceSell ?? f.defaultPriceTon ?? 2250000;
          setPricePerTon(sellP);
        } else {
          setPricePerTon(f.defaultPriceTon || 2250000);
        }
      }
    }
  }, [fertilizerId, formType, editData, branch, fertilizers, availableFertilizers, suppliers]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const selectedFert = fertilizers.find(f => f.id === fertilizerId) || fertilizers[0];
    const selectedSup = suppliers.find(s => s.id === supplierId || s.name.toLowerCase() === String(supplierId).toLowerCase()) || (supplierId ? { id: supplierId, name: supplierId } : suppliers[0]);
    const selectedKios = kiosks.find(k => k.id === kiosId);

    if (formType === 'penebusan' || formType === 'do' || formType === 'penyaluran') {
      const isoDate = parseDdmmyyyyToIso(date);
      if (!isoDate) {
        setAlertConfig({
          title: 'Format Tanggal Tidak Valid',
          variant: 'warning',
          message: 'Format tanggal harus DD/MM/YYYY yang valid (contoh: 12/12/2026).'
        });
        return;
      }

      if (formType === 'penebusan') {
        onSave('penebusan', {
          id: editData?.id || `PNB-${Date.now()}`,
          branch, date: isoDate,
          doNo,
          supplierId,
          supplierName: selectedSup?.name || '-',
          fertilizerId,
          fertilizerName: selectedFert?.name || '',
          qtyTon: Number(qtyTon),
          pricePerTon: Number(pricePerTon),
          totalAmount: Number(qtyTon) * Number(pricePerTon),
          status: editData?.status || 'Aktif', notes
        }, Boolean(editData));
      } else if (formType === 'do') {
        if (!selectedPenebusan) {
          setAlertConfig({
            title: 'Peringatan Data',
            variant: 'warning',
            message: 'Silakan pilih No. DO Penebusan terlebih dahulu!'
          });
          return;
        }

        const takenDo = doList
          .filter(d => (d.penebusanId === selectedPenebusan.id || (selectedPenebusan.doNo && d.doNo === selectedPenebusan.doNo)) && d.id !== editData?.id)
          .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
        const maxAllowedDo = Math.max(0, Number(selectedPenebusan.qtyTon || 0) - takenDo);

        if (Number(qtyTon) > maxAllowedDo + 0.0001) {
          setAlertConfig({
            title: 'Penolakan Transaksi (Batas Kuota DO)',
            variant: 'danger',
            message: `Jumlah Pengeluaran DO (${qtyTon} Ton) melebihi sisa kuota Penebusan No. DO "${selectedPenebusan.doNo}"!\n\n` +
              `• Total Penebusan Awal: ${selectedPenebusan.qtyTon} Ton\n` +
              `• Sudah Dikeluarkan ke Gudang: ${takenDo.toFixed(1)} Ton\n` +
              `• Sisa Kuota Maksimal Boleh Dikeluarkan: ${maxAllowedDo.toFixed(1)} Ton\n\n` +
              `Silakan sesuaikan tonase pengeluaran DO agar tidak melebihi ${maxAllowedDo.toFixed(1)} Ton.`
          });
          return;
        }

        onSave('do', {
          id: editData?.id || `DO-${Date.now()}`,
          branch, date: isoDate,
          doNo: selectedPenebusan?.doNo || doNo,
          penebusanId,
          fertilizerId: selectedPenebusan?.fertilizerId || fertilizerId,
          fertilizerName: selectedPenebusan?.fertilizerName || selectedFert?.name || '',
          qtyTon: Number(qtyTon),
          driverName: '', vehiclePlate: '', targetWarehouse: `Gudang Utama ${branch}`,
          status: editData?.status || 'Sampai di Gudang', notes
        }, Boolean(editData));
      } else if (formType === 'penyaluran') {
        if (!selectedDO) {
          setAlertConfig({
            title: 'Peringatan Data',
            variant: 'warning',
            message: 'Silakan pilih No. DO yang tersedia!'
          });
          return;
        }

        if (!kiosId || !selectedKios) {
          setAlertConfig({
            title: 'Peringatan Data',
            variant: 'warning',
            message: 'Silakan ketik atau pilih Kios Tujuan terlebih dahulu!'
          });
          return;
        }

        const salurDariDO = penyaluranList
          .filter(s => (s.doRefId === selectedDO.id || (selectedDO.doNo && s.doNo === selectedDO.doNo)) && s.id !== editData?.id)
          .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
        const sisaStokDO = Math.max(0, Number(selectedDO.qtyTon || 0) - salurDariDO);

        if (Number(qtyTon) > sisaStokDO + 0.0001) {
          setAlertConfig({
            title: 'Penolakan Transaksi (Batas Kuota Penyaluran)',
            variant: 'danger',
            message: `Jumlah Penyaluran ke Kios (${qtyTon} Ton) melebihi sisa stok kuota No. DO "${selectedDO.doNo}"!\n\n` +
              `• Kuota Pengeluaran DO Gudang: ${selectedDO.qtyTon} Ton\n` +
              `• Sudah Disalurkan ke Kios Lain: ${salurDariDO.toFixed(1)} Ton\n` +
              `• Sisa Kuota Maksimal Boleh Disalurkan: ${sisaStokDO.toFixed(1)} Ton\n\n` +
              `Silakan sesuaikan tonase penyaluran ini agar tidak melebihi ${sisaStokDO.toFixed(1)} Ton!`
          });
          return;
        }

        const totalAmt = Number(qtyTon) * Number(pricePerTon);
        const paidDp = paymentStatus === 'Lunas' ? totalAmt : Number(dpAmount || 0);

        onSave('penyaluran', {
          id: editData?.id || `SLR-${Date.now()}`,
          penyaluranNo: penyaluranNo || (selectedDO?.doNo ? `${selectedDO.doNo}-01` : ''),
          nomorPenyaluran: penyaluranNo || (selectedDO?.doNo ? `${selectedDO.doNo}-01` : ''),
          branch, date: isoDate,
          doNo: selectedDO?.doNo || doNo,
          doRefId,
          kiosId: selectedKios?.id || '',
          kiosName: selectedKios?.name || '-',
          fertilizerId: selectedDO?.fertilizerId || fertilizerId,
          fertilizerName: selectedDO?.fertilizerName || selectedFert?.name || '',
          qtyTon: Number(qtyTon),
          pricePerTon: Number(pricePerTon),
          totalAmount: totalAmt,
          dpAmount: paidDp,
          diBayar: paidDp,
          paidAmount: paidDp,
          kurangBayar: Math.max(0, totalAmt - paidDp),
          remainingAmount: Math.max(0, totalAmt - paidDp),
          keterangan: paymentStatus === 'Lunas' ? 'LUNAS' : 'BELUM LUNAS',
          paymentStatus, driverName, vehiclePlate,
          deliveryStatus: editData?.deliveryStatus || 'Tersalurkan', notes
        }, Boolean(editData));
      }
    } else if (formType === 'kios') {
      onSave('kios', {
        id: editData?.id || `KS-${branch.toUpperCase()}-${Date.now().toString().slice(-4)}`,
        code: editData?.code || `Kios-${branch === 'Magetan' ? '3520' : '3314'}${Math.floor(100 + Math.random() * 900)}`,
        name: kiosName,
        owner: kiosOwner,
        branch,
        district: kiosDistrict,
        village: kiosVillage,
        address: kiosAddress,
        phone: kiosPhone
      }, Boolean(editData));
    } else if (formType === 'supplier') {
      onSave('supplier', {
        id: editData?.id || `SUP-${Date.now().toString().slice(-4)}`,
        name: supplierName, contact: supplierContact, address: supplierAddress
      }, Boolean(editData));
    } else if (formType === 'driver') {
      onSave('driver', {
        id: editData?.id || `DRV-${Date.now().toString().slice(-4)}`,
        name: drName,
        vehiclePlate: drPlate,
        truckNumber: drPlate,
        phone: drPhone,
        branch
      }, Boolean(editData));
    }
    onClose();
  };

  const isEdit = Boolean(editData);
  const titles = {
    penebusan: isEdit ? 'Edit Data Penebusan' : 'Input Penebusan — Nomor DO sebagai Kunci Transaksi',
    do: isEdit ? 'Edit Data Pengeluaran DO' : 'Input Pengeluaran DO Gudang',
    penyaluran: isEdit ? 'Edit Data Penyaluran Kios' : 'Input Penyaluran Ke Kios',
    kios: isEdit ? 'Edit Data Kios Pengecer' : 'Tambah Kios Pengecer Baru',
    supplier: isEdit ? 'Edit Data Supplier / Produsen' : 'Tambah Supplier / Produsen Baru',
    driver: isEdit ? 'Edit Data Supir / Armada' : 'Tambah Supir / Armada Baru',
  };

  const totalTagihanCalculated = Number(qtyTon || 0) * Number(pricePerTon || 0);
  const sisaUtangCalculated = Math.max(0, totalTagihanCalculated - Number(dpAmount || 0));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>{titles[formType]}</div>
          <button className="btn-secondary" onClick={onClose}>Tutup</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Branch selector */}
            {formType !== 'supplier' && (
              <div className="form-group">
                <label className="form-label">Cabang Operasional:</label>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  {['Magetan', 'Sragen'].map(b => (
                    <label key={b} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: isBranchLocked ? 'not-allowed' : 'pointer', fontWeight: 600, opacity: isBranchLocked && branch !== b ? 0.4 : 1 }}>
                      <input type="radio" name="br" value={b} checked={branch === b} onChange={() => !isBranchLocked && setBranch(b)} disabled={isBranchLocked} />
                      Cabang {b} {isBranchLocked && branch === b ? '(Terkunci Sesuai Akun)' : ''}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* ═══ PENEBUSAN ═══ */}
            {formType === 'penebusan' && (<>
              <div className="form-group" style={{ border: '2px solid #15803d', borderRadius: '4px', padding: '10px', backgroundColor: '#f0fdf4' }}>
                <label className="form-label" style={{ color: '#15803d', fontSize: '13px' }}>
                  NOMOR DO:
                </label>
                <input type="text" className="form-input" placeholder="cth: DO/TMB-MGT/2607/001" value={doNo} onChange={(e) => setDoNo(e.target.value)} required />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Tanggal Penebusan:</label>
                  <DateInputDdmmyyyy value={date} onChange={setDate} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Supplier / Produsen:</label>
                  <SearchableSelect value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    {(() => {
                      const selectedFertObj = fertilizers.find(f => f.id === fertilizerId);
                      const prodSupplier = selectedFertObj?.supplier || selectedFertObj?.supplierId || selectedFertObj?.supplierName;
                      let displaySuppliers = [...suppliers];
                      if (prodSupplier && !displaySuppliers.some(s => s.id === prodSupplier || s.name.toLowerCase() === String(prodSupplier).toLowerCase())) {
                        displaySuppliers = [{ id: prodSupplier, name: prodSupplier }, ...displaySuppliers];
                      }
                      return displaySuppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>);
                    })()}
                  </SearchableSelect>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Jenis Pupuk:</label>
                  <SearchableSelect value={fertilizerId} onChange={(e) => setFertilizerId(e.target.value)}>
                    {availableFertilizers.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </SearchableSelect>
                </div>
                <div className="form-group">
                  <label className="form-label">Jumlah Penebusan (Ton):</label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setQtyTon(prev => Math.max(8, Number(prev || 0) - 8))}
                      style={{ padding: '7px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#334155', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                      title="Kurangi 8 Ton (1 Rit)"
                    >
                      -8
                    </button>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      className="form-input"
                      style={{ textAlign: 'center', fontWeight: 700 }}
                      value={qtyTon}
                      onChange={(e) => setQtyTon(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setQtyTon(prev => Number(prev || 0) + 8)}
                      style={{ padding: '7px 10px', borderRadius: '4px', border: '1px solid #86efac', backgroundColor: '#f0fdf4', color: '#15803d', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                      title="Tambah 8 Ton (1 Rit)"
                    >
                      +8
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Harga per Ton (Rp):</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={formatCurrencyInput(pricePerTon)} 
                  onChange={(e) => setPricePerTon(parseCurrencyInput(e.target.value))} 
                  placeholder="misal: 2.250.000"
                  required 
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#dcfce7', border: '1px solid #86efac', borderRadius: '4px', padding: '10px 12px', color: '#14532d' }}>
                <span style={{ fontWeight: 800, fontSize: '14px' }}>Total Nominal Penebusan:</span>
                <strong style={{ fontSize: '16px', fontWeight: 900, color: '#15803d' }}>Rp {(Number(qtyTon || 0) * Number(pricePerTon || 0)).toLocaleString('id-ID')}</strong>
              </div>
            </>)}

            {/* ═══ PENGELUARAN DO ═══ */}
            {formType === 'do' && (<>
              <div className="form-group">
                <label className="form-label">Pilih No. DO Penebusan:</label>
                <SearchableSelect
                  value={penebusanId}
                  onChange={(e) => setPenebusanId(e.target.value)}
                  placeholder="-- Ketik atau Pilih No. DO Penebusan --"
                  required
                  options={selectablePenebusan.map(p => {
                    const taken = doList.filter(d => (d.penebusanId === p.id || (p.doNo && d.doNo === p.doNo)) && d.id !== editData?.id).reduce((s, i) => s + Number(i.qtyTon || 0), 0);
                    const sisa = Math.max(0, Number(p.qtyTon || 0) - taken);
                    return {
                      value: p.id,
                      label: `${p.doNo || p.id} — ${p.fertilizerName}`,
                      sublabel: `Sisa Kuota: ${sisa.toFixed(1)} Ton | Supplier: ${p.supplierName || '-'}`
                    };
                  })}
                />
              </div>

              {selectedPenebusan && (() => {
                const takenDo = doList
                  .filter(d => (d.penebusanId === selectedPenebusan.id || (selectedPenebusan.doNo && d.doNo === selectedPenebusan.doNo)) && d.id !== editData?.id)
                  .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
                const maxAllowedDo = Math.max(0, Number(selectedPenebusan.qtyTon || 0) - takenDo);
                const isOver = Number(qtyTon) > maxAllowedDo;

                return (
                  <div style={{ backgroundColor: isOver ? '#fef2f2' : '#f0fdf4', border: `1px solid ${isOver ? '#fca5a5' : '#bbf7d0'}`, borderRadius: '4px', padding: '8px 12px', marginBottom: '12px', fontSize: '12px' }}>
                    <strong>No. DO:</strong> {selectedPenebusan.doNo} &nbsp;|&nbsp;
                    <strong>Penebusan Awal:</strong> {selectedPenebusan.qtyTon} Ton &nbsp;|&nbsp;
                    <strong>Sisa Kuota Boleh Dikeluarkan:</strong> <span style={{ color: isOver ? '#dc2626' : '#15803d', fontWeight: 800 }}>{maxAllowedDo.toFixed(1)} Ton</span>
                    {isOver && (
                      <div style={{ color: '#dc2626', fontWeight: 700, marginTop: '4px' }}>
                        Perhatian: Qty diinput ({qtyTon} Ton) melebihi sisa kuota Penebusan ({maxAllowedDo.toFixed(1)} Ton)!
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Tanggal Pengeluaran DO:</label>
                  <DateInputDdmmyyyy value={date} onChange={setDate} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Qty Diambil (Ton):</label>
                  {(() => {
                    const takenDo = selectedPenebusan
                      ? doList
                          .filter(d => (d.penebusanId === selectedPenebusan.id || (selectedPenebusan.doNo && d.doNo === selectedPenebusan.doNo)) && d.id !== editData?.id)
                          .reduce((s, i) => s + Number(i.qtyTon || 0), 0)
                      : 0;
                    const maxAllowedDo = selectedPenebusan ? Math.max(0, Number(selectedPenebusan.qtyTon || 0) - takenDo) : null;
                    const minRit = maxAllowedDo !== null && maxAllowedDo > 0 ? Math.min(8, maxAllowedDo) : 8;
                    return (
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setQtyTon(prev => Math.max(minRit, Number(prev || 0) - 8))}
                          style={{ padding: '7px 10px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#334155', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                          title="Kurangi 8 Ton (1 Rit)"
                        >
                          -8
                        </button>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          className="form-input"
                          style={{ textAlign: 'center', fontWeight: 700 }}
                          value={qtyTon}
                          onChange={(e) => setQtyTon(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setQtyTon(prev => {
                            const next = Number(prev || 0) + 8;
                            return maxAllowedDo !== null && maxAllowedDo > 0 ? Math.min(maxAllowedDo, next) : next;
                          })}
                          style={{ padding: '7px 10px', borderRadius: '4px', border: '1px solid #86efac', backgroundColor: '#f0fdf4', color: '#15803d', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                          title="Tambah 8 Ton (1 Rit)"
                        >
                          +8
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </>)}

            {/* ═══ PENYALURAN KIOS ═══ */}
            {formType === 'penyaluran' && (<>
              <div className="form-group">
                <label className="form-label">Pilih No. DO:</label>
                <SearchableSelect
                  value={doRefId}
                  onChange={(e) => setDoRefId(e.target.value)}
                  placeholder="-- Ketik atau Pilih No. DO Gudang --"
                  required
                  options={selectableDoList.map(d => {
                    const salurDariDO = penyaluranList.filter(s => (s.doRefId === d.id || (d.doNo && s.doNo === d.doNo)) && s.id !== editData?.id).reduce((s, i) => s + Number(i.qtyTon || 0), 0);
                    const stok = Math.max(0, Number(d.qtyTon || 0) - salurDariDO);
                    return {
                      value: d.id,
                      label: `${d.doNo || d.id} — ${d.fertilizerName}`,
                      sublabel: `Sisa Kuota Salur: ${stok.toFixed(1)} Ton | Gudang: ${d.targetWarehouse || '-'}`
                    };
                  })}
                />
              </div>

              <div className="form-group" style={{ border: '2px solid #3b82f6', borderRadius: '4px', padding: '10px', backgroundColor: '#eff6ff' }}>
                <label className="form-label" style={{ color: '#1d4ed8', fontSize: '13px', fontWeight: 700 }}>
                  NOMOR PENYALURAN (Otomatis: NO DO-Urutan):
                </label>
                <input 
                  type="text" 
                  className="form-input" 
                  style={{ fontWeight: 800, color: '#1d4ed8', fontFamily: 'monospace', fontSize: '14px' }} 
                  value={penyaluranNo} 
                  onChange={(e) => setPenyaluranNo(e.target.value)} 
                  placeholder="cth: 3101388084-01" 
                  required 
                />
              </div>

              {selectedDO && (() => {
                const salurDariDO = penyaluranList
                  .filter(s => (s.doRefId === selectedDO.id || (selectedDO.doNo && s.doNo === selectedDO.doNo)) && s.id !== editData?.id)
                  .reduce((s, i) => s + Number(i.qtyTon || 0), 0);
                const sisaStokDO = Math.max(0, Number(selectedDO.qtyTon || 0) - salurDariDO);
                const isOver = Number(qtyTon) > sisaStokDO;

                return (
                  <div style={{ backgroundColor: isOver ? '#fef2f2' : '#f0fdf4', border: `1px solid ${isOver ? '#fca5a5' : '#bbf7d0'}`, borderRadius: '4px', padding: '8px 12px', marginBottom: '12px', fontSize: '12px' }}>
                    <strong>No. DO:</strong> {selectedDO.doNo} &nbsp;|&nbsp;
                    <strong>Kuota DO:</strong> {selectedDO.qtyTon} Ton &nbsp;|&nbsp;
                    <strong>Disalurkan Kios Lain:</strong> {salurDariDO.toFixed(1)} Ton &nbsp;|&nbsp;
                    <strong>Sisa Kuota Salur:</strong> <span style={{ color: isOver ? '#dc2626' : '#15803d', fontWeight: 800 }}>{sisaStokDO.toFixed(1)} Ton</span>
                    {isOver && (
                      <div style={{ color: '#dc2626', fontWeight: 700, marginTop: '4px' }}>
                        Perhatian: Qty disalurkan ({qtyTon} Ton) melebihi sisa kuota DO ({sisaStokDO.toFixed(1)} Ton)!
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Tanggal Penyaluran:</label>
                  <DateInputDdmmyyyy value={date} onChange={setDate} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Kios Tujuan ({branch}):</label>
                  <SearchableSelect
                    value={kiosId}
                    onChange={(e) => setKiosId(e.target.value)}
                    placeholder="-- Ketik atau Pilih Kios --"
                    required
                    options={availableKiosks.map(k => ({
                      value: k.id,
                      label: `${k.name} (${k.owner || '-'})`,
                      sublabel: `Kec: ${k.district || '-'}, Kab: ${k.regency || k.branch || '-'}`
                    }))}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Qty Salur (Ton):</label>
                  {(() => {
                    const maxSalurQty = selectedDO
                      ? Math.max(
                          0,
                          Number(
                            (
                              Number(selectedDO.qtyTon || selectedDO.qty || 0) -
                              penyaluranList
                                .filter(s => (s.doRefId === selectedDO.id || (selectedDO.doNo && s.doNo === selectedDO.doNo)) && s.id !== editData?.id)
                                .reduce((sum, i) => sum + Number(i.qtyTon || 0), 0)
                            ).toFixed(4)
                          )
                        )
                      : undefined;
                    return (
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        max={maxSalurQty}
                        className="form-input"
                        value={qtyTon}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setQtyTon('');
                            return;
                          }
                          const num = Number(raw);
                          if (maxSalurQty !== undefined && !Number.isNaN(num) && num > maxSalurQty) {
                            setQtyTon(maxSalurQty);
                          } else {
                            setQtyTon(raw);
                          }
                        }}
                        required
                      />
                    );
                  })()}
                </div>
                <div className="form-group">
                  <label className="form-label">Harga HET / Ton (Rp):</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={formatCurrencyInput(pricePerTon)} 
                    onChange={(e) => setPricePerTon(parseCurrencyInput(e.target.value))} 
                    placeholder="misal: 2.250.000"
                    required 
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Status Pembayaran:</label>
                  <SearchableSelect value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
                    <option value="Lunas">Lunas (100% Terbayar)</option>
                    <option value="Tempo">Tempo / Utang Kios</option>
                  </SearchableSelect>
                </div>

                {paymentStatus === 'Tempo' && (
                  <div className="form-group" style={{ backgroundColor: '#fffbeb', padding: '6px', borderRadius: '4px', border: '1px solid #fde68a' }}>
                    <label className="form-label" style={{ color: '#92400e', fontWeight: 700 }}>
                      Nominal Pembayaran Awal / DP (Rp):
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="0 (kosongkan jika belum bayar)"
                      value={dpAmount ? formatCurrencyInput(dpAmount) : ''}
                      onChange={(e) => setDpAmount(parseCurrencyInput(e.target.value))}
                    />
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Pilih Supir &amp; Armada Pengirim ({branch}):</label>
                <SearchableSelect value={selectedDriverId} onChange={handleDriverSelectChange}>
                  {availableDrivers.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} — Truk {d.vehiclePlate}
                    </option>
                  ))}
                  <option value="manual">+ Input Supir / Truk Manual</option>
                </SearchableSelect>
              </div>

              {selectedDriverId === 'manual' && (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Nama Supir (Manual):</label>
                    <input type="text" className="form-input" placeholder="Pak Sujono" value={driverName} onChange={(e) => setDriverName(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Plat Nomor (Manual):</label>
                    <input type="text" className="form-input" placeholder="AE 8492 UN" value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} required />
                  </div>
                </div>
              )}

              <div style={{ backgroundColor: '#f3f4f6', padding: '10px', borderRadius: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#dcfce7', border: '1px solid #86efac', borderRadius: '4px', padding: '8px 10px', color: '#14532d' }}>
                  <span style={{ fontWeight: 800, fontSize: '14px' }}>Total Tagihan:</span>
                  <strong style={{ fontSize: '16px', fontWeight: 900, color: '#15803d' }}>Rp {totalTagihanCalculated.toLocaleString('id-ID')}</strong>
                </div>
                {paymentStatus === 'Tempo' && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803d', fontSize: '13px' }}>
                      <span>Pembayaran Awal / DP:</span>
                      <span>- Rp {Number(dpAmount || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#dc2626', fontWeight: 800, borderTop: '1px solid #d1d5db', paddingTop: '4px' }}>
                      <span>Sisa Piutang / Utang Tempo:</span>
                      <span>Rp {sisaUtangCalculated.toLocaleString('id-ID')}</span>
                    </div>
                  </>
                )}
              </div>
            </>)}

            {/* ═══ KIOS BARU / EDIT ═══ */}
            {formType === 'kios' && (<>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Nama Kios:</label>
                  <input type="text" className="form-input" placeholder="Kios Tani Subur" value={kiosName} onChange={(e) => setKiosName(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Nama Pemilik:</label>
                  <input type="text" className="form-input" placeholder="Bpk. Sugeng" value={kiosOwner} onChange={(e) => setKiosOwner(e.target.value)} required />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">1. Kabupaten:</label>
                  <SearchableSelect
                    value={branch}
                    disabled={isBranchLocked}
                    onChange={(e) => {
                      const nextBr = e.target.value;
                      setBranch(nextBr);
                      setKiosDistrict('');
                      setKiosVillage('');
                    }}
                  >
                    <option value="Magetan">Magetan</option>
                    <option value="Sragen">Sragen</option>
                  </SearchableSelect>
                </div>
                <div className="form-group">
                  <label className="form-label">2. Kecamatan:</label>
                  {String(branch || '').toLowerCase() === 'magetan' ? (
                    <SearchableSelect
                      value={kiosDistrict}
                      placeholder="-- Pilih Kecamatan --"
                      onChange={(e) => {
                        setKiosDistrict(e.target.value);
                        setKiosVillage('');
                      }}
                      required
                    >
                      <option value="Maospati">Maospati</option>
                      <option value="Barat">Barat</option>
                      <option value="Karangrejo">Karangrejo</option>
                    </SearchableSelect>
                  ) : (
                    <input
                      type="text"
                      className="form-input"
                      placeholder="misal: Masaran"
                      value={kiosDistrict}
                      onChange={(e) => setKiosDistrict(e.target.value)}
                      required
                    />
                  )}
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">3. Kelurahan / Desa:</label>
                  {String(branch || '').toLowerCase() === 'magetan' && MAGETAN_VILLAGES_BY_KECAMATAN[kiosDistrict] ? (
                    <SearchableSelect
                      value={kiosVillage}
                      placeholder="-- Pilih Kelurahan / Desa --"
                      onChange={(e) => setKiosVillage(e.target.value)}
                      required
                    >
                      {MAGETAN_VILLAGES_BY_KECAMATAN[kiosDistrict].map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </SearchableSelect>
                  ) : (
                    <input
                      type="text"
                      className="form-input"
                      placeholder={String(branch || '').toLowerCase() === 'magetan' ? 'Pilih kecamatan dulu...' : 'misal: Desa Suratmajan'}
                      value={kiosVillage}
                      onChange={(e) => setKiosVillage(e.target.value)}
                      required
                    />
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Telepon / WA:</label>
                  <input type="text" className="form-input" placeholder="0812-3456-7890" value={kiosPhone} onChange={(e) => setKiosPhone(e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">4. Alamat Lengkap:</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Jl. Raya Maospati No. 12, RT 02 / RW 01"
                  value={kiosAddress}
                  onChange={(e) => setKiosAddress(e.target.value)}
                  required
                />
              </div>
            </>)}

            {/* ═══ SUPIR / ARMADA BARU / EDIT ═══ */}
            {formType === 'driver' && (<>
              <div className="form-group">
                <label className="form-label">Nama Supir:</label>
                <input type="text" className="form-input" placeholder="Pak Budi" value={drName} onChange={(e) => setDrName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Plat Nomor Truk:</label>
                <input type="text" className="form-input" placeholder="AE 8899 MGT" value={drPlate} onChange={(e) => setDrPlate(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Telepon / WA Supir (Opsional):</label>
                <input type="text" className="form-input" placeholder="0812-3456-7890" value={drPhone} onChange={(e) => setDrPhone(e.target.value)} />
              </div>
            </>)}

            {/* ═══ SUPPLIER BARU / EDIT ═══ */}
            {formType === 'supplier' && (<>
              <div className="form-group">
                <label className="form-label">Nama Produsen / Supplier:</label>
                <input type="text" className="form-input" placeholder="PT Pupuk Kaltim" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Kontak / Telepon:</label>
                <input type="text" className="form-input" placeholder="0812-9999-0000" value={supplierContact} onChange={(e) => setSupplierContact(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Alamat Depo / Gudang:</label>
                <input type="text" className="form-input" placeholder="Jl. Raya Solo - Sragen Km. 12" value={supplierAddress} onChange={(e) => setSupplierAddress(e.target.value)} required />
              </div>
            </>)}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn-primary">{isEdit ? 'Simpan Perubahan' : 'Simpan'}</button>
          </div>
        </form>
      </div>

      {/* CUSTOM IN-APP NOTIFICATION POPUP */}
      {alertConfig && (
        <ModalNotification
          isOpen={Boolean(alertConfig)}
          type="alert"
          variant={alertConfig.variant || 'warning'}
          title={alertConfig.title}
          message={alertConfig.message}
          onClose={() => setAlertConfig(null)}
        />
      )}
    </div>
  );
}

