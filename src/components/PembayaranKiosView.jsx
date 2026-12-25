import React, { useState, useMemo } from 'react';
import { Wallet, Coins, Pencil, Trash2, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import ModalKiosHistory from './ModalKiosHistory';
import ModalDetailTransaksi from './ModalDetailTransaksi';
import TablePagination from './TablePagination';
import SearchableSelect from './SearchableSelect';
import { formatCurrencyInput, parseCurrencyInput, formatDateDisplay, getCurrentTimeHHMMSS } from '../utils/currency';
import DateFilterBar, { matchesDateFilter, createDefaultDateFilter } from './DateFilterBar';
import { useSortableTable, SortIcon } from '../utils/useSortableTable';
import { usePagination } from '../utils/usePagination';
import { getPenyaluranPaymentStats as getPenyaluranPaymentStatsCentral } from '../utils/paymentStats';
import ImportModuleButton from './ImportModuleButton';
import ResizableTh from './ResizableTh';
import { useResizableColumns } from '../utils/useResizableColumns';
import DateInputDdmmyyyy, { getTodayDdmmyyyy, isoToDdmmyyyy, parseDdmmyyyyToIso } from './DateInputDdmmyyyy';
import ModalPembayaranPdfPreview from './ModalPembayaranPdfPreview';
import { buildPembayaranReportData } from '../utils/exportPembayaranPdf';
import ExportMenuButton from './ExportMenuButton';
import SearchInput from './SearchInput';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exportHelper';

export default function PembayaranKiosView({
  selectedBranch = 'ALL',
  activeTabSection: activeTabSectionProp,
  onChangeTabSection,
  penyaluranList = [],
  kiosks = [],
  payments = [],
  deposits = [],
  onAddPayment,
  onAddDeposit,
  onDeletePayment,
  onDeleteDeposit,
  onEditPayment,
  onEditDeposit,
  onDeleteMultiple,
  settings = {},
  onNavigate,
  onImportModuleData,
  onSyncPaymentStatus,
  currentUser
}) {
  const [localTabSection, setLocalTabSection] = useState('tagihan_do'); // 'tagihan_do' | 'rekap_kios' | 'riwayat'
  const activeTabSection = activeTabSectionProp || localTabSection;
  const setActiveTabSection = (nextTab) => {
    if (onChangeTabSection) onChangeTabSection(nextTab);
    else setLocalTabSection(nextTab);
  };
  const rekapCols = useResizableColumns('tmb_col_widths_rekap_kios');
  const tagihanCols = useResizableColumns('tmb_col_widths_tagihan_do');
  const riwayatCols = useResizableColumns('tmb_col_widths_riwayat_kios');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedKiosId, setSelectedKiosId] = useState('ALL');

  // Multi select for Riwayat tab
  const [selectedLogIds, setSelectedLogIds] = useState([]);

  // Detail Transaksi Modal state
  const [selectedDetailTrx, setSelectedDetailTrx] = useState(null);

  // Filter tanggal — per tab
  const [filterStateRekap, setFilterStateRekap] = useState(() => createDefaultDateFilter());
  const [filterStateTagihan, setFilterStateTagihan] = useState(() => createDefaultDateFilter());
  const [filterStateRiwayat, setFilterStateRiwayat] = useState(() => createDefaultDateFilter());
  
  // Per-Kios Deposit Deduction Map: { [kiosId]: boolean }
  const [kiosDeductMap, setKiosDeductMap] = useState({});

  // Kios History Modal State
  const [historyKios, setHistoryKios] = useState(null);
  const [pdfPreviewData, setPdfPreviewData] = useState(null);

  const handleOpenKiosHistoryByKiosId = (kiosId, fallbackName = '') => {
    const foundKios = (kiosks || []).find(k => k && k.id === kiosId);
    if (foundKios) {
      setHistoryKios(foundKios);
    } else {
      setHistoryKios({ id: kiosId, name: fallbackName || 'Kios', owner: '-', branch: selectedBranch, address: '-', phone: '-' });
    }
  };

  const isKiosDeductEnabled = (kiosId) => {
    return kiosDeductMap[kiosId] !== undefined ? kiosDeductMap[kiosId] : true;
  };

  const toggleKiosDeduct = (kiosId) => {
    setKiosDeductMap(prev => ({
      ...prev,
      [kiosId]: !isKiosDeductEnabled(kiosId)
    }));
  };

  const setAllKiosDeduct = (enabled) => {
    const updatedMap = {};
    filteredKiosks.forEach(k => {
      updatedMap[k.id] = enabled;
    });
    setKiosDeductMap(updatedMap);
  };

  // Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isDepositSettingsModalOpen, setIsDepositSettingsModalOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  // Form Payment States
  const [payKiosId, setPayKiosId] = useState('');
  const [payPenyaluranId, setPayPenyaluranId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => getTodayDdmmyyyy());
  const [payMethod, setPayMethod] = useState('Tunai');
  const [payNotes, setPayNotes] = useState('');
  const [useDepositForPayment, setUseDepositForPayment] = useState(false);

  // Form Deposit States
  const [depKiosId, setDepKiosId] = useState('');
  const [depDoNo, setDepDoNo] = useState('');
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState(new Date().toISOString().split('T')[0]);
  const [depNotes, setDepNotes] = useState('');

  // Modal Edit Log State
  const [editingLog, setEditingLog] = useState(null);
  const [editLogAmount, setEditLogAmount] = useState('');
  const [editLogDate, setEditLogDate] = useState('');
  const [editLogMethod, setEditLogMethod] = useState('Transfer Bank');
  const [editLogNotes, setEditLogNotes] = useState('');

  const handleOpenEditLog = (log) => {
    setEditingLog(log);
    setEditLogAmount(log.amount || 0);
    setEditLogDate(log.date || new Date().toISOString().split('T')[0]);
    setEditLogMethod(log.method || log.paymentMethod || 'Transfer Bank');
    setEditLogNotes(log.notes || '');
  };

  const handleSaveEditLog = (e) => {
    e.preventDefault();
    if (!editingLog) return;
    const updated = {
      ...editingLog,
      amount: Number(editLogAmount),
      date: editLogDate,
      inputTime: editingLog.inputTime || getCurrentTimeHHMMSS(),
      method: editLogMethod,
      paymentMethod: editLogMethod,
      notes: editLogNotes
    };
    if (editingLog.logCategory === 'Deposit') {
      if (onEditDeposit) onEditDeposit(updated);
    } else {
      if (onEditPayment) onEditPayment(updated);
    }
    setEditingLog(null);
  };

  const formatRp = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);

  // 1. Filter Kiosks
  const filteredKiosks = useMemo(() => {
    return (kiosks || []).filter(k => k && (selectedBranch === 'ALL' || k.branch === selectedBranch));
  }, [kiosks, selectedBranch]);

  // 3. Fast Lookup Map for Payments per Penyaluran / DO
  const penyaluranPaymentsMap = useMemo(() => {
    const map = {};
    (payments || []).forEach(pm => {
      if (!pm) return;
      if (pm.penyaluranId) {
        map[pm.penyaluranId] = (map[pm.penyaluranId] || 0) + Number(pm.amount || 0);
      }
      if (pm.doNo) {
        const key = `${pm.doNo}_${pm.kiosId || pm.kiosName}`;
        map[key] = (map[key] || 0) + Number(pm.amount || 0);
      }
    });
    return map;
  }, [payments]);

  // Helper statistik pembayaran — terpusat dari paymentStats.js
  const getPenyaluranPaymentStats = (item) => getPenyaluranPaymentStatsCentral(item, payments);

  // Fast Kios Matcher Helper
  const matchKiosObject = (item, kiosObj) => {
    if (!item || !kiosObj) return false;
    const itemKId = String(item.kiosId || '').toLowerCase().trim();
    const itemKName = String(item.kiosName || '').toLowerCase().trim();
    const kId = String(kiosObj.id || '').toLowerCase().trim();
    const kName = String(kiosObj.name || '').toLowerCase().trim();
    const kCode = String(kiosObj.code || '').toLowerCase().trim();
    return (
      (itemKId && itemKId === kId) ||
      (itemKName && itemKName === kName) ||
      (itemKId && itemKId === kName) ||
      (itemKId && itemKId === kCode) ||
      (itemKName && itemKName === kId)
    );
  };

  // 2. Filter Penyaluran List (mengikuti filter cabang, kios, search, dan tanggal pada tab aktif)
  const activeDateFilter = activeTabSection === 'rekap_kios' ? filterStateRekap : filterStateTagihan;
  const filteredPenyaluran = useMemo(() => {
    const selectedKiosObj = selectedKiosId !== 'ALL' ? (kiosks || []).find(k => k && k.id === selectedKiosId) : null;
    return (penyaluranList || []).map(item => {
      if (!item) return null;
      const stats = getPenyaluranPaymentStats(item);
      return { ...item, terbayar: stats.terbayar, kurangBayar: stats.sisa, remainingAmount: stats.sisa };
    }).filter(item => {
      if (!item) return false;
      const matchBranch = selectedBranch === 'ALL' || item.branch === selectedBranch;
      const matchKios = selectedKiosId === 'ALL' || item.kiosId === selectedKiosId || (selectedKiosObj && matchKiosObject(item, selectedKiosObj));
      const matchSearch = !searchTerm || (item.doNo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.penyaluranNo || item.nomorPenyaluran || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.kiosName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.fertilizerName || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchDate = matchesDateFilter(item.date, activeDateFilter);
      return matchBranch && matchKios && matchSearch && matchDate;
    });
  }, [penyaluranList, selectedBranch, selectedKiosId, searchTerm, activeDateFilter, payments, kiosks]);

  // 4. Fast Lookup Map for Deposits per Kios
  const kiosDepositMap = useMemo(() => {
    const map = {};
    (deposits || []).forEach(d => {
      if (!d) return;
      const amt = Number(d.amount || 0);
      if (d.kiosId) map[d.kiosId] = (map[d.kiosId] || 0) + amt;
      if (d.kiosName) map[d.kiosName] = (map[d.kiosName] || 0) + amt;
    });
    return map;
  }, [deposits]);

  const getKiosDepositSum = (kiosId) => {
    if (!kiosId) return 0;
    return kiosDepositMap[kiosId] || 0;
  };

  // 5. High-Performance Recap Calculation using useMemo (Optimized O(N))
  const recapStats = useMemo(() => {
    let totalTagihanSemua = 0;
    let totalTerbayarSemua = 0;
    let totalPiutangTempoSemua = 0;

    filteredPenyaluran.forEach(p => {
      if (!p) return;
      totalTagihanSemua += Number(p.totalAmount || 0);
      totalTerbayarSemua += Number(p.terbayar || 0);
      totalPiutangTempoSemua += Number(p.kurangBayar || 0);
    });

    // Total Deposits (mengikuti filter cabang & kios)
    const filteredDeposits = (deposits || []).filter(d => {
      if (!d) return false;
      const matchBranch = selectedBranch === 'ALL' || !d.branch || d.branch === selectedBranch;
      const matchKios = selectedKiosId === 'ALL' || d.kiosId === selectedKiosId || d.kiosName === selectedKiosId;
      return matchBranch && matchKios;
    });
    const totalDepositSemua = filteredDeposits.reduce((s, d) => s + Number(d?.amount || 0), 0);

    // Group Kekurangan per Kios berdasarkan data yang sudah difilter (filteredPenyaluran)
    const kiosKekuranganMap = new Map();
    filteredPenyaluran.forEach(p => {
      if (!p) return;
      const sisa = Number(p.kurangBayar || 0);
      const kId = String(p.kiosId || '').trim();
      const kName = String(p.kiosName || '').trim().toLowerCase();
      if (kId) kiosKekuranganMap.set(kId, (kiosKekuranganMap.get(kId) || 0) + sisa);
      if (kName && kName !== kId) kiosKekuranganMap.set(kName, (kiosKekuranganMap.get(kName) || 0) + sisa);
    });

    // Net Kekurangan per kios (mengikuti filter aktif)
    const targetKiosks = selectedKiosId === 'ALL'
      ? filteredKiosks
      : filteredKiosks.filter(k => k.id === selectedKiosId);
    let totalNetKekuranganSemua = 0;
    targetKiosks.forEach(kios => {
      const kId = String(kios.id || '').trim();
      const kName = String(kios.name || '').trim().toLowerCase();
      const kek = kiosKekuranganMap.get(kId) || (kName ? kiosKekuranganMap.get(kName) : 0) || 0;
      const dep = getKiosDepositSum(kios.id);
      const isDeduct = isKiosDeductEnabled(kios.id);
      const netK = isDeduct ? Math.max(0, kek - dep) : kek;
      totalNetKekuranganSemua += netK;
    });

    return {
      totalTagihanSemua,
      totalTerbayarSemua,
      totalPiutangTempoSemua,
      totalDepositSemua,
      totalNetKekuranganSemua
    };
  }, [filteredPenyaluran, filteredKiosks, deposits, kiosDepositMap, kiosDeductMap, selectedBranch, selectedKiosId]);

  const { totalTagihanSemua, totalTerbayarSemua, totalPiutangTempoSemua, totalDepositSemua, totalNetKekuranganSemua } = recapStats;

  // Sort untuk tab tagihan DO
  const { sorted: sortedTagihan, sortKey: sortKeyTagihan, sortDir: sortDirTagihan, sortConfigs: sortConfigsTagihan, thProps: thTagihan } = useSortableTable(filteredPenyaluran, 'date', 'desc');

  // Log riwayat gabungan (untuk tab 3) — termasuk Pelunasan, Deposit, dan DP Penyaluran
  const riwayatLogs = useMemo(() => {
    const dpLogs = (penyaluranList || [])
      .filter(p => p && Number(p.dpAmount || p.diBayar || 0) > 0)
      .map(p => ({
        id: `DP-${p.id}`,
        branch: p.branch,
        date: p.date,
        kiosId: p.kiosId,
        kiosName: p.kiosName,
        doNo: p.doNo || p.id,
        amount: Number(p.dpAmount || p.diBayar || 0),
        method: 'Tunai (DP Penyaluran)',
        notes: `Pembayaran Awal (DP) saat Penyaluran: ${p.fertilizerName || ''} (${Number(p.qtyTon || p.qty || 0)} Ton)`,
        logCategory: 'DP Penyaluran',
        isDirectTrx: true,
        penyaluranId: p.id
      }));

    return [
      ...(payments || []).filter(Boolean).map(p => ({ ...p, method: p.method || p.paymentMethod, logCategory: 'Pelunasan' })),
      ...(deposits || []).filter(Boolean).map(d => ({ ...d, method: d.method || d.paymentMethod, logCategory: 'Deposit' })),
      ...dpLogs
    ].filter(log => {
      if (!log) return false;
      const matchBranch = selectedBranch === 'ALL' || log.branch === selectedBranch;
      const matchKios = selectedKiosId === 'ALL' || log.kiosId === selectedKiosId || log.kiosName === selectedKiosId;
      const matchSearch = !searchTerm || (log.doNo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (log.kiosName || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchDate = matchesDateFilter(log.date, filterStateRiwayat);
      return matchBranch && matchKios && matchSearch && matchDate;
    }).map(log => ({
      ...log,
      sortTimestamp: `${log.date || ''} ${log.inputTime || '00:00:00'}`
    }));
  }, [payments, deposits, penyaluranList, filterStateRiwayat, selectedBranch, selectedKiosId, searchTerm]);

  const { sorted: sortedRiwayat, sortKey: sortKeyRiwayat, sortDir: sortDirRiwayat, sortConfigs: sortConfigsRiwayat, thProps: thRiwayat } = useSortableTable(riwayatLogs, 'sortTimestamp', 'desc');

  const { currentPage: pageKios, setCurrentPage: setPageKios, totalPages: totalKios, paginatedData: paginatedKios, itemsPerPage: limitKios, setItemsPerPage: setLimitKios } = usePagination(filteredKiosks, 10);
  const { currentPage: pageTagihan, setCurrentPage: setPageTagihan, totalPages: totalTagihan, paginatedData: paginatedTagihan, itemsPerPage: limitTagihan, setItemsPerPage: setLimitTagihan } = usePagination(sortedTagihan, 10);
  const { currentPage: pageRiwayat, setCurrentPage: setPageRiwayat, totalPages: totalRiwayat, paginatedData: paginatedRiwayat, itemsPerPage: limitRiwayat, setItemsPerPage: setLimitRiwayat } = usePagination(sortedRiwayat, 10);

  // Available Deposit for current selected payKiosId
  const availablePayKiosDeposit = payKiosId ? getKiosDepositSum(payKiosId) : 0;

  // Open Modal Pelunasan
  const handleOpenPayment = (kiosIdParam = '', penyaluranParam = null) => {
    const kId = kiosIdParam || '';
    setPayKiosId(kId);
    setUseDepositForPayment(kId ? isKiosDeductEnabled(kId) : false);

    if (penyaluranParam) {
      setPayPenyaluranId(penyaluranParam.id);
      const stats = getPenyaluranPaymentStats(penyaluranParam);
      setPayAmount(stats.sisa > 0 ? stats.sisa : stats.totalTagihan);
    } else {
      setPayPenyaluranId('');
      setPayAmount('');
    }
    setPayDate(getTodayDdmmyyyy());
    setPayNotes('');
    setIsPaymentModalOpen(true);
  };

  // Open Modal Deposit
  const handleOpenDeposit = (kiosIdParam = '', doNoParam = '') => {
    setDepKiosId(kiosIdParam || '');
    setDepDoNo(doNoParam || '');
    setDepAmount('');
    setDepNotes('');
    setIsDepositModalOpen(true);
  };

  // Submit Pelunasan
  const handleSubmitPayment = (e) => {
    e.preventDefault();
    const isoPayDate = parseDdmmyyyyToIso(payDate);
    if (!isoPayDate) {
      alert('Format Tanggal Bayar harus DDMMYYYY yang valid (contoh: 12012026)!');
      return;
    }

    const selectedKios = (kiosks || []).find(k => k && k.id === payKiosId);
    const selectedPenyaluran = (penyaluranList || []).find(p => p && (p.id === payPenyaluranId || p.penyaluranNo === payPenyaluranId));

    const totalEnteredAmount = Number(payAmount || 0);
    const paymentBranch = selectedPenyaluran?.branch || selectedKios?.branch || (selectedBranch !== 'ALL' ? selectedBranch : 'Magetan');

    if (useDepositForPayment && availablePayKiosDeposit > 0) {
      const depositDeducted = Math.min(availablePayKiosDeposit, totalEnteredAmount);
      const cashRemaining = Math.max(0, totalEnteredAmount - depositDeducted);

      // 1. Record deposit deduction payment
      if (depositDeducted > 0) {
        onAddPayment({
          id: `PAY-DEP-${Date.now()}`,
          date: isoPayDate,
          inputTime: getCurrentTimeHHMMSS(),
          branch: paymentBranch,
          kiosId: payKiosId,
          kiosName: selectedKios?.name || selectedPenyaluran?.kiosName || '-',
          penyaluranId: selectedPenyaluran?.id || payPenyaluranId || null,
          doNo: selectedPenyaluran?.doNo || '-',
          amount: depositDeducted,
          method: 'Potong Deposit',
          notes: `Pembayaran memotong deposit kios ${payNotes ? '(' + payNotes + ')' : ''}`,
        });

        // Add negative deposit record to deduct balance
        onAddDeposit({
          id: `DEP-USE-${Date.now()}`,
          date: isoPayDate,
          branch: paymentBranch,
          kiosId: payKiosId,
          kiosName: selectedKios?.name || selectedPenyaluran?.kiosName || '-',
          doNo: selectedPenyaluran?.doNo || '-',
          amount: -depositDeducted,
          notes: `Potong saldo deposit untuk pelunasan DO ${selectedPenyaluran?.doNo || '-'}`,
        });
      }

      // 2. Record remaining cash payment if any
      if (cashRemaining > 0) {
        onAddPayment({
          id: `PAY-${Date.now()}`,
          date: isoPayDate,
          inputTime: getCurrentTimeHHMMSS(),
          branch: paymentBranch,
          kiosId: payKiosId,
          kiosName: selectedKios?.name || selectedPenyaluran?.kiosName || '-',
          penyaluranId: selectedPenyaluran?.id || payPenyaluranId || null,
          doNo: selectedPenyaluran?.doNo || '-',
          amount: cashRemaining,
          method: payMethod,
          notes: payNotes,
        });
      }
    } else {
      // Standard cash/transfer payment
      const paymentRecord = {
        id: `PAY-${Date.now()}`,
        date: isoPayDate,
        inputTime: getCurrentTimeHHMMSS(),
        branch: paymentBranch,
        kiosId: payKiosId,
        kiosName: selectedKios?.name || selectedPenyaluran?.kiosName || '-',
        penyaluranId: selectedPenyaluran?.id || payPenyaluranId || null,
        doNo: selectedPenyaluran?.doNo || '-',
        amount: totalEnteredAmount,
        method: payMethod,
        notes: payNotes,
      };
      onAddPayment(paymentRecord);
    }

    setIsPaymentModalOpen(false);
  };

  // Submit Deposit
  const handleSubmitDeposit = (e) => {
    e.preventDefault();
    const selectedKios = (kiosks || []).find(k => k && k.id === depKiosId);
    const depositBranch = selectedKios?.branch || (selectedBranch !== 'ALL' ? selectedBranch : 'Magetan');

    const depositRecord = {
      id: `DEP-${Date.now()}`,
      date: depDate,
      inputTime: getCurrentTimeHHMMSS(),
      branch: depositBranch,
      kiosId: depKiosId,
      kiosName: selectedKios?.name || '-',
      doNo: depDoNo || '-',
      amount: Number(depAmount),
      notes: depNotes,
    };

    onAddDeposit(depositRecord);
    setIsDepositModalOpen(false);
  };

  return (
    <div className="fixed-table-page">
      {/* Header Info */}
      <div className="page-header-box">
        <div>
          <h2 className="page-title">Pembayaran Kios</h2>
          <p className="page-desc">Monitoring tagihan, pelunasan, dan deposit per kios.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn-primary"
            style={{ backgroundColor: '#15803d', height: '36px', padding: '0 14px', fontSize: '12.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}
            onClick={() => handleOpenPayment()}
          >
            + Terima Pelunasan
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ backgroundColor: '#1d4ed8', height: '36px', padding: '0 14px', fontSize: '12.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}
            onClick={() => handleOpenDeposit()}
          >
            Terima Deposit
          </button>
          <ExportMenuButton
            label="Eksport"
            buttonStyle={{ backgroundColor: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca', height: '36px', padding: '0 14px', fontSize: '12.5px', fontWeight: 700 }}
            title="Export Laporan Pembayaran Kios (sesuai tab & filter aktif) ke CSV, Excel, atau PDF"
              onExportCsv={() => {
                const todayStr = new Date().toISOString().slice(0, 10);
                let rows = [];
                if (activeTabSection === 'rekap_kios') {
                  const targetKiosksForExport = selectedKiosId === 'ALL'
                    ? filteredKiosks
                    : filteredKiosks.filter(k => k && k.id === selectedKiosId);
                  rows = targetKiosksForExport.map(kios => {
                    const kiosSalur = (penyaluranList || []).filter(p => matchKiosObject(p, kios) && matchesDateFilter(p.date, filterStateRekap));
                    const tagihanTotal = kiosSalur.reduce((s, p) => s + Number(p?.totalAmount || 0), 0);
                    const terbayarTotal = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).terbayar, 0);
                    const kekuranganPembayaran = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).sisa, 0);
                    const depositTotal = getKiosDepositSum(kios.id);
                    const netKekurangan = isKiosDeductEnabled(kios.id) ? Math.max(0, kekuranganPembayaran - depositTotal) : kekuranganPembayaran;
                    return {
                      Cabang: kios.branch || '-',
                      'Nama Kios': kios.name,
                      'Total Tagihan': tagihanTotal,
                      'Sudah Dibayar': terbayarTotal,
                      'Sisa Piutang': kekuranganPembayaran,
                      'Deposit Kios': depositTotal,
                      'Netto Kekurangan': netKekurangan,
                    };
                  });
                } else if (activeTabSection === 'riwayat') {
                  rows = riwayatLogs.map(r => ({
                    Cabang: r.branch || '-',
                    Tanggal: formatDateDisplay(r.date),
                    Kios: r.kiosName || '-',
                    Jenis: r.logType || '-',
                    Keterangan: r.notes || r.method || '-',
                    'Nominal (Rp)': Number(r.amount || 0),
                  }));
                } else {
                  rows = filteredPenyaluran.map(i => ({
                    Cabang: i.branch || '-',
                    Tanggal: formatDateDisplay(i.date),
                    'No. SJ': i.sjNo || '-',
                    Kios: i.kiosName || '-',
                    Pupuk: i.fertilizerName || '-',
                    'Qty (Ton)': Number(i.qtyTon || 0),
                    'Total Tagihan': Number(i.totalAmount || 0),
                    Status: getPenyaluranPaymentStats(i).statusDisplay,
                  }));
                }
                exportRowsToCsv(rows, `Pembayaran_Kios_${activeTabSection}_${selectedBranch}_${todayStr}`);
              }}
              onExportExcel={() => {
                const todayStr = new Date().toISOString().slice(0, 10);
                let rows = [];
                if (activeTabSection === 'rekap_kios') {
                  const targetKiosksForExport = selectedKiosId === 'ALL'
                    ? filteredKiosks
                    : filteredKiosks.filter(k => k && k.id === selectedKiosId);
                  rows = targetKiosksForExport.map(kios => {
                    const kiosSalur = (penyaluranList || []).filter(p => matchKiosObject(p, kios) && matchesDateFilter(p.date, filterStateRekap));
                    const tagihanTotal = kiosSalur.reduce((s, p) => s + Number(p?.totalAmount || 0), 0);
                    const terbayarTotal = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).terbayar, 0);
                    const kekuranganPembayaran = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).sisa, 0);
                    const depositTotal = getKiosDepositSum(kios.id);
                    const netKekurangan = isKiosDeductEnabled(kios.id) ? Math.max(0, kekuranganPembayaran - depositTotal) : kekuranganPembayaran;
                    return {
                      Cabang: kios.branch || '-',
                      'Nama Kios': kios.name,
                      'Total Tagihan': tagihanTotal,
                      'Sudah Dibayar': terbayarTotal,
                      'Sisa Piutang': kekuranganPembayaran,
                      'Deposit Kios': depositTotal,
                      'Netto Kekurangan': netKekurangan,
                    };
                  });
                } else if (activeTabSection === 'riwayat') {
                  rows = riwayatLogs.map(r => ({
                    Cabang: r.branch || '-',
                    Tanggal: formatDateDisplay(r.date),
                    Kios: r.kiosName || '-',
                    Jenis: r.logType || '-',
                    Keterangan: r.notes || r.method || '-',
                    'Nominal (Rp)': Number(r.amount || 0),
                  }));
                } else {
                  rows = filteredPenyaluran.map(i => ({
                    Cabang: i.branch || '-',
                    Tanggal: formatDateDisplay(i.date),
                    'No. SJ': i.sjNo || '-',
                    Kios: i.kiosName || '-',
                    Pupuk: i.fertilizerName || '-',
                    'Qty (Ton)': Number(i.qtyTon || 0),
                    'Total Tagihan': Number(i.totalAmount || 0),
                    Status: getPenyaluranPaymentStats(i).statusDisplay,
                  }));
                }
                exportRowsToExcel(rows, `Pembayaran_${activeTabSection}`, `Pembayaran_Kios_${activeTabSection}_${selectedBranch}_${todayStr}`);
              }}
              onExportPdf={() => {
                const selectedKiosObj = selectedKiosId !== 'ALL' ? (kiosks || []).find(k => k && k.id === selectedKiosId) : null;
                const selectedKiosName = selectedKiosObj ? selectedKiosObj.name : 'Semua Kios';
                const targetKiosksForExport = selectedKiosId === 'ALL'
                  ? filteredKiosks
                  : filteredKiosks.filter(k => k && k.id === selectedKiosId);

                const rekapKiosRows = targetKiosksForExport.map(kios => {
                  const kiosSalur = (penyaluranList || []).filter(p => matchKiosObject(p, kios) && matchesDateFilter(p.date, filterStateRekap));
                  const tagihanTotal = kiosSalur.reduce((s, p) => s + Number(p?.totalAmount || 0), 0);
                  const terbayarTotal = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).terbayar, 0);
                  const kekuranganPembayaran = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).sisa, 0);
                  const depositTotal = getKiosDepositSum(kios.id);
                  const isDeduct = isKiosDeductEnabled(kios.id);
                  const netKekurangan = isDeduct ? Math.max(0, kekuranganPembayaran - depositTotal) : kekuranganPembayaran;
                  return {
                    id: kios.id,
                    code: kios.code || kios.id,
                    name: kios.name,
                    owner: kios.owner || '-',
                    branch: kios.branch || '-',
                    tagihanTotal,
                    terbayarTotal,
                    kekuranganPembayaran,
                    depositTotal,
                    netKekurangan,
                  };
                });

                const currentFilterState = activeTabSection === 'rekap_kios'
                  ? filterStateRekap
                  : activeTabSection === 'riwayat'
                    ? filterStateRiwayat
                    : filterStateTagihan;

                setPdfPreviewData(buildPembayaranReportData({
                  activeTabSection,
                  selectedBranch,
                  selectedKiosName,
                  filterState: currentFilterState,
                  searchTerm,
                  settings,
                  currentUser,
                  recapStats,
                  tagihanItems: filteredPenyaluran,
                  rekapKiosRows,
                  riwayatItems: riwayatLogs,
                }));
              }}
            />

          <div style={{ position: 'relative', display: 'inline-block' }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ height: '36px', padding: '0 14px', fontSize: '12.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              onClick={() => setIsMoreMenuOpen((prev) => !prev)}
            >
              <span>Lainnya</span>
              <span style={{ fontSize: '10px' }}>{isMoreMenuOpen ? '▴' : '▾'}</span>
            </button>

            {isMoreMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 4px)',
                  minWidth: '215px',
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
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreMenuOpen(false);
                    setIsDepositSettingsModalOpen(true);
                  }}
                  style={{ textAlign: 'left', padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: '4px', fontSize: '12.5px', fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}
                >
                  ⚙ Pengaturan Deposit
                </button>
                {onSyncPaymentStatus && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onSyncPaymentStatus();
                    }}
                    style={{ textAlign: 'left', padding: '8px 10px', border: 'none', background: 'transparent', borderRadius: '4px', fontSize: '12.5px', fontWeight: 600, color: '#0284c7', cursor: 'pointer' }}
                  >
                    Sinkronkan Pembayaran
                  </button>
                )}
                {onImportModuleData && (
                  <div style={{ padding: '4px 6px' }}>
                    <ImportModuleButton moduleName="payments" onImport={onImportModuleData} label="Import Pembayaran" />
                  </div>
                )}
                {onNavigate && (
                  <>
                    <div style={{ borderTop: '1px solid #e2e8f0', margin: '3px 0' }} />
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onNavigate('penyaluran_kios');
                      }}
                      style={{ textAlign: 'left', padding: '7px 10px', border: 'none', background: 'transparent', borderRadius: '4px', fontSize: '12px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                    >
                      ← Ke Penyaluran Kios
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onNavigate('laporan');
                      }}
                      style={{ textAlign: 'left', padding: '7px 10px', border: 'none', background: 'transparent', borderRadius: '4px', fontSize: '12px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
                    >
                      Lanjut ke Laporan &amp; Cetak →
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RECAP SUMMARY CARDS */}
      <div className="grid-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '14px' }}>
        <div className="card" style={{ padding: '12px', borderLeft: '4px solid #6b7280' }}>
          <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 700 }}>TOTAL TAGIHAN SALUR</div>
          <div style={{ fontSize: '18px', fontWeight: 800, marginTop: '4px' }}>{formatRp(totalTagihanSemua)}</div>
          <div style={{ fontSize: '11px', color: '#9ca3af' }}>{filteredPenyaluran.length} Transaksi Penyaluran</div>
        </div>

        <div className="card" style={{ padding: '12px', borderLeft: '4px solid #15803d' }}>
          <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>TOTAL TERBAYAR (LUNAS/DP)</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>{formatRp(totalTerbayarSemua)}</div>
          <div style={{ fontSize: '11px', color: '#16a34a' }}>Uang Masuk Keuangan</div>
        </div>

        <div className="card" style={{ padding: '12px', borderLeft: '4px solid #ea580c' }}>
          <div style={{ fontSize: '11px', color: '#ea580c', fontWeight: 700 }}>NET KEKURANGAN GABUNGAN</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#ea580c', marginTop: '4px' }}>
            {formatRp(totalNetKekuranganSemua)}
          </div>
          <div style={{ fontSize: '11px', color: '#6b7280' }}>
            Kekurangan Murni: {formatRp(totalPiutangTempoSemua)}
          </div>
        </div>

        <div className="card" style={{ padding: '12px', borderLeft: '4px solid #1d4ed8' }}>
          <div style={{ fontSize: '11px', color: '#1d4ed8', fontWeight: 700 }}>TOTAL SALDO DEPOSIT KIOS</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>{formatRp(totalDepositSemua)}</div>
          <div style={{ fontSize: '11px', color: '#2563eb' }}>Saldo Titipan Kios</div>
        </div>
      </div>

      {/* ─── TAB 1: REKAP PER KIOS ─── */}
      {(() => {
        const renderSearchToolbar = (countLabel) => (
          <div className="table-toolbar">
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <SearchInput
                placeholder="Cari No. DO / No. Penyaluran / Kios..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <div style={{ width: '220px' }}>
                <SearchableSelect
                  value={selectedKiosId}
                  onChange={(e) => setSelectedKiosId(e.target.value)}
                  placeholder="-- Semua Kios --"
                  allowEmpty
                  emptyLabel={`-- Semua Kios (${filteredKiosks.length}) --`}
                  emptyValue="ALL"
                  options={filteredKiosks.map(k => ({
                    value: k.id,
                    label: `${k.name} (${k.owner || '-'})`,
                    sublabel: `Kec: ${k.district || '-'}, Kab: ${k.regency || k.branch || '-'}`
                  }))}
                />
              </div>
            </div>
            <span style={{ fontSize: '13px', color: '#6b7280' }}>{countLabel}</span>
          </div>
        );

        const SUB_MENU_TABS = [
          { key: 'tagihan_do', label: 'Tagihan per No. DO' },
          { key: 'rekap_kios', label: 'Rekap per Kios' },
          { key: 'riwayat', label: 'Riwayat Pelunasan & Deposit' },
        ];

        const renderFilterAndSubTabs = (tabFilterState, setTabFilterState, colsConfig) => (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <div style={{ flex: '1 1 auto', minWidth: 0 }}>
              <DateFilterBar filterState={tabFilterState} setFilterState={setTabFilterState} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                backgroundColor: '#f1f5f9',
                padding: '4px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                flexWrap: 'wrap'
              }}>
                {SUB_MENU_TABS.map((tab) => {
                  const isActive = activeTabSection === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTabSection(tab.key)}
                      style={{
                        padding: '6px 12px',
                        fontSize: '12.5px',
                        fontWeight: isActive ? 700 : 600,
                        borderRadius: '4px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: isActive ? '#15803d' : 'transparent',
                        color: isActive ? '#ffffff' : '#334155',
                        whiteSpace: 'nowrap',
                        transition: 'background-color 0.15s ease, color 0.15s ease'
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              {colsConfig?.hasCustomWidths && (
                <button type="button" className="btn-secondary" style={{ fontSize: '11px', padding: '6px 10px' }} onClick={colsConfig.resetWidths}>
                  ↺ Reset Lebar Kolom
                </button>
              )}
            </div>
          </div>
        );

        return (
          <>
      {activeTabSection === 'rekap_kios' && (
        <div className="table-container">
          {renderFilterAndSubTabs(filterStateRekap, setFilterStateRekap, rekapCols)}
          {renderSearchToolbar(<>Rekap per Kios: <strong>{filteredKiosks.length} Kios</strong></>)}
          <div className="table-scroll-body">
          <table className="data-table" style={{ tableLayout: rekapCols.hasCustomWidths ? 'fixed' : undefined }}>
            <thead>
              <tr>
                <ResizableTh colKey="branch" width={rekapCols.colWidths.branch} onResizeStart={rekapCols.startResize}>Cabang</ResizableTh>
                <ResizableTh colKey="name" width={rekapCols.colWidths.name} onResizeStart={rekapCols.startResize}>Kios</ResizableTh>
                <ResizableTh colKey="owner" width={rekapCols.colWidths.owner} onResizeStart={rekapCols.startResize}>Pemilik</ResizableTh>
                <ResizableTh colKey="tagihan" width={rekapCols.colWidths.tagihan} onResizeStart={rekapCols.startResize}>Total Tagihan</ResizableTh>
                <ResizableTh colKey="terbayar" width={rekapCols.colWidths.terbayar} onResizeStart={rekapCols.startResize}>Terbayar</ResizableTh>
                <ResizableTh colKey="kurang" width={rekapCols.colWidths.kurang} onResizeStart={rekapCols.startResize}>Kurang Bayar</ResizableTh>
                <ResizableTh colKey="deposit" width={rekapCols.colWidths.deposit} onResizeStart={rekapCols.startResize}>Saldo Deposit</ResizableTh>
                <ResizableTh colKey="opsi" width={rekapCols.colWidths.opsi} onResizeStart={rekapCols.startResize} style={{ backgroundColor: '#eff6ff', color: '#1e40af' }}>Opsi Deposit Kios</ResizableTh>
                <ResizableTh colKey="net" width={rekapCols.colWidths.net} onResizeStart={rekapCols.startResize}>Net Kekurangan</ResizableTh>
                <ResizableTh colKey="status" width={rekapCols.colWidths.status} onResizeStart={rekapCols.startResize}>Status</ResizableTh>
                <ResizableTh colKey="aksi" width={rekapCols.colWidths.aksi} onResizeStart={rekapCols.startResize}>Aksi Cepat Per Kios</ResizableTh>
              </tr>
            </thead>
            <tbody>
              {paginatedKios.map(kios => {
                if (!kios) return null;
                const kiosSalur = (penyaluranList || []).filter(p => matchKiosObject(p, kios) && matchesDateFilter(p.date, filterStateRekap));
                const tagihanTotal = kiosSalur.reduce((s, p) => s + Number(p?.totalAmount || 0), 0);
                const terbayarTotal = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).terbayar, 0);
                const kekuranganPembayaran = kiosSalur.reduce((s, p) => s + getPenyaluranPaymentStats(p).sisa, 0);

                const depositTotal = getKiosDepositSum(kios.id);
                const isDeduct = isKiosDeductEnabled(kios.id);
                const netKekurangan = isDeduct ? Math.max(0, kekuranganPembayaran - depositTotal) : kekuranganPembayaran;

                return (
                  <tr 
                    key={kios.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setHistoryKios(kios)}
                    className="table-row-hover"
                  >
                    <td><span className={`badge ${kios.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{kios.branch}</span></td>
                    <td>
                      <span
                        style={{
                          fontWeight: 800,
                          color: '#15803d',
                          textDecoration: 'underline',
                          textUnderlineOffset: '3px'
                        }}
                      >
                        {kios.name}
                      </span>
                    </td>
                    <td>{kios.owner}</td>
                    <td>{formatRp(tagihanTotal)}</td>
                    <td style={{ color: '#15803d', fontWeight: 600 }}>{formatRp(terbayarTotal)}</td>
                    <td style={{ color: kekuranganPembayaran > 0 ? '#dc2626' : '#6b7280', fontWeight: 700 }}>
                      {formatRp(kekuranganPembayaran)}
                    </td>
                    <td style={{ color: depositTotal > 0 ? '#1d4ed8' : '#6b7280', fontWeight: 700 }}>
                      {formatRp(depositTotal)}
                    </td>
                    
                    {/* SAKELAR TOGGLE PER KIOS */}
                    <td style={{ backgroundColor: '#f8fafc' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => toggleKiosDeduct(kios.id)}
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '4px 8px',
                          borderRadius: '4px',
                          border: `1px solid ${isDeduct ? '#bbf7d0' : '#fde68a'}`,
                          backgroundColor: isDeduct ? '#f0fdf4' : '#fffbeb',
                          color: isDeduct ? '#15803d' : '#92400e',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                        title="Klik untuk mengubah setelan potong deposit untuk kios ini"
                      >
                        {isDeduct ? 'Potong Tagihan' : 'Deposit Dipisah'}
                      </button>
                    </td>

                    <td style={{ color: netKekurangan > 0 ? '#ea580c' : '#15803d', fontWeight: 800 }}>
                      {formatRp(netKekurangan)}
                    </td>

                    <td>
                      {kekuranganPembayaran === 0 && depositTotal === 0 && <span className="badge badge-success">Lunas</span>}
                      {kekuranganPembayaran > 0 && !isDeduct && <span className="badge badge-warning">Kekurangan: {formatRp(kekuranganPembayaran)}</span>}
                      {kekuranganPembayaran > 0 && isDeduct && (
                        <span className={`badge ${netKekurangan === 0 ? 'badge-success' : 'badge-warning'}`}>
                          {netKekurangan === 0 ? 'Lunas via Deposit' : `Net: ${formatRp(netKekurangan)}`}
                        </span>
                      )}
                      {depositTotal > 0 && <span className="badge badge-info">Deposit: {formatRp(depositTotal)}</span>}
                    </td>
                    <td className="action-col" onClick={(e) => e.stopPropagation()}>
                      <div className="action-group">
                        <button
                          className="btn-primary action-btn-icon"
                          style={{ backgroundColor: '#15803d' }}
                          onClick={() => handleOpenPayment(kios.id)}
                          title="Terima Pelunasan Tagihan Kios Ini"
                          aria-label="Pelunasan"
                        >
                          <Wallet size={13} />
                        </button>
                        <button
                          className="btn-primary action-btn-icon"
                          style={{ backgroundColor: '#1d4ed8' }}
                          onClick={() => handleOpenDeposit(kios.id)}
                          title="Tambah Deposit Khusus Kios Ini"
                          aria-label="Deposit"
                        >
                          <Coins size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredKiosks.length === 0 && (
                <tr><td colSpan={11} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data kios.</td></tr>
              )}
            </tbody>
            {filteredKiosks.length > 0 && (
              <tfoot>
                <tr style={{ fontWeight: 800, backgroundColor: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                  <td colSpan={3} style={{ textAlign: 'right', padding: '10px 14px' }}>TOTAL REKAP KIOS:</td>
                  <td>{formatRp(totalTagihanSemua)}</td>
                  <td style={{ color: '#15803d' }}>{formatRp(totalTerbayarSemua)}</td>
                  <td style={{ color: '#dc2626' }}>{formatRp(totalPiutangTempoSemua)}</td>
                  <td style={{ color: '#1d4ed8' }}>{formatRp(totalDepositSemua)}</td>
                  <td></td>
                  <td style={{ color: '#ea580c' }}>{formatRp(totalNetKekuranganSemua)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
          </div>
          <TablePagination 
            currentPage={pageKios} totalPages={totalKios} 
            setCurrentPage={setPageKios} totalItems={filteredKiosks.length} 
            itemsPerPage={limitKios} setItemsPerPage={setLimitKios}
          />
        </div>
      )}

      {/* ─── TAB 2: TAGIHAN PER NO DO ─── */}
      {activeTabSection === 'tagihan_do' && (
        <div className="table-container">
          {renderFilterAndSubTabs(filterStateTagihan, setFilterStateTagihan, tagihanCols)}
          {renderSearchToolbar(<>Tagihan per No. DO: <strong>{filteredPenyaluran.length} DO</strong></>)}
          <div className="table-scroll-body">
          <table className="data-table" style={{ tableLayout: tagihanCols.hasCustomWidths ? 'fixed' : undefined }}>
            <thead>
              <tr>
                <ResizableTh colKey="branch" width={tagihanCols.colWidths.branch} onResizeStart={tagihanCols.startResize} {...thTagihan('branch')} className="sortable-th">Cabang <SortIcon colKey="branch" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="doNo" width={tagihanCols.colWidths.doNo} onResizeStart={tagihanCols.startResize} {...thTagihan('doNo')} className="sortable-th" style={{ backgroundColor: '#dcfce7' }}>No DO <SortIcon colKey="doNo" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="penyaluranNo" width={tagihanCols.colWidths.penyaluranNo} onResizeStart={tagihanCols.startResize} {...thTagihan('penyaluranNo')} className="sortable-th" style={{ backgroundColor: '#eff6ff' }}>No. Penyaluran <SortIcon colKey="penyaluranNo" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="date" width={tagihanCols.colWidths.date} onResizeStart={tagihanCols.startResize} {...thTagihan('date')} className="sortable-th">Tanggal <SortIcon colKey="date" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="kiosName" width={tagihanCols.colWidths.kiosName} onResizeStart={tagihanCols.startResize} {...thTagihan('kiosName')} className="sortable-th">Kios <SortIcon colKey="kiosName" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="fertilizerName" width={tagihanCols.colWidths.fertilizerName} onResizeStart={tagihanCols.startResize} {...thTagihan('fertilizerName')} className="sortable-th">Produk <SortIcon colKey="fertilizerName" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="qtyTon" width={tagihanCols.colWidths.qtyTon} onResizeStart={tagihanCols.startResize} {...thTagihan('qtyTon')} className="sortable-th">Qty (Ton) <SortIcon colKey="qtyTon" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="totalAmount" width={tagihanCols.colWidths.totalAmount} onResizeStart={tagihanCols.startResize} {...thTagihan('totalAmount')} className="sortable-th">Total <SortIcon colKey="totalAmount" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="terbayar" width={tagihanCols.colWidths.terbayar} onResizeStart={tagihanCols.startResize} {...thTagihan('terbayar')} className="sortable-th">Terbayar (Rp) <SortIcon colKey="terbayar" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="kurangBayar" width={tagihanCols.colWidths.kurangBayar} onResizeStart={tagihanCols.startResize} {...thTagihan('kurangBayar')} className="sortable-th">Kurang Bayar <SortIcon colKey="kurangBayar" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="paymentStatus" width={tagihanCols.colWidths.paymentStatus} onResizeStart={tagihanCols.startResize} {...thTagihan('paymentStatus')} className="sortable-th">Status <SortIcon colKey="paymentStatus" sortKey={sortKeyTagihan} sortDir={sortDirTagihan} sortConfigs={sortConfigsTagihan} /></ResizableTh>
                <ResizableTh colKey="aksi" width={tagihanCols.colWidths.aksi} onResizeStart={tagihanCols.startResize}>Aksi Per Kios / DO</ResizableTh>
              </tr>
            </thead>
            <tbody>
              {paginatedTagihan.map(item => {
                const stats = getPenyaluranPaymentStats(item);
                const pNo = item.penyaluranNo || item.nomorPenyaluran || (item.doNo ? `${item.doNo}-01` : '-');
                return (
                  <tr 
                    key={item.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedDetailTrx({
                      ...item,
                      calculatedTerbayar: stats.terbayar,
                      kurangBayar: stats.sisa,
                      paymentStatus: stats.statusDisplay,
                      keterangan: stats.sisa > 0 ? 'BELUM LUNAS' : 'LUNAS'
                    })}
                    className="table-row-hover"
                  >
                    <td><span className={`badge ${item.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{item.branch}</span></td>
                    <td style={{ fontWeight: 800, color: '#15803d', fontFamily: 'monospace' }}>{item.doNo}</td>
                    <td style={{ fontWeight: 800, color: '#1d4ed8', fontFamily: 'monospace' }}>{pNo}</td>
                    <td>{formatDateDisplay(item.date)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <span
                        onClick={() => handleOpenKiosHistoryByKiosId(item.kiosId, item.kiosName)}
                        style={{
                          fontWeight: 700,
                          color: '#15803d',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          textUnderlineOffset: '3px'
                        }}
                        title="Klik untuk melihat riwayat transaksi kios ini"
                      >
                        {item.kiosName}
                      </span>
                    </td>
                    <td>{item.fertilizerName}</td>
                    <td style={{ fontWeight: 700 }}>{Number(item.qtyTon || 0).toFixed(1)} Ton</td>
                    <td>{formatRp(stats.totalTagihan)}</td>
                    <td style={{ color: '#15803d', fontWeight: 600 }}>{formatRp(stats.terbayar)}</td>
                    <td style={{ color: stats.sisa > 0 ? '#dc2626' : '#6b7280', fontWeight: 700 }}>{formatRp(stats.sisa)}</td>
                    <td className="text-center">
                      {stats.statusDisplay === 'Lunas' ? (
                        <span
                          title="Lunas"
                          aria-label="Lunas"
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#15803d' }}
                        >
                          <CheckCircle2 size={16} />
                        </span>
                      ) : stats.statusDisplay === 'Dicicil' ? (
                        <span
                          title="Dicicil"
                          aria-label="Dicicil"
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#0369a1' }}
                        >
                          <Clock size={16} />
                        </span>
                      ) : (
                        <span
                          title={stats.statusDisplay || 'Tempo / Belum Lunas'}
                          aria-label={stats.statusDisplay || 'Tempo / Belum Lunas'}
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#d97706' }}
                        >
                          <AlertCircle size={16} />
                        </span>
                      )}
                    </td>
                    <td className="action-col" onClick={(e) => e.stopPropagation()}>
                      <div className="action-group">
                        {stats.sisa > 0 ? (
                          <button
                            className="btn-primary action-btn-icon"
                            style={{ backgroundColor: '#15803d' }}
                            onClick={() => handleOpenPayment(item.kiosId, item)}
                            title="Pelunasan Tagihan DO Ini"
                            aria-label="Pelunasan"
                          >
                            <Wallet size={13} />
                          </button>
                        ) : (
                          <span
                            title="Sudah Lunas"
                            aria-label="Sudah Lunas"
                            style={{ display: 'inline-flex', alignItems: 'center', color: '#15803d', padding: '0 4px' }}
                          >
                            <CheckCircle2 size={15} />
                          </span>
                        )}
                        <button
                          className="btn-secondary action-btn-icon"
                          style={{ color: '#1d4ed8', borderColor: '#93c5fd' }}
                          onClick={() => handleOpenDeposit(item.kiosId, item.doNo)}
                          title="Tambah Deposit Terkait DO Ini"
                          aria-label="Deposit"
                        >
                          <Coins size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredPenyaluran.length === 0 && (
                <tr><td colSpan={12} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada transaksi penyaluran.</td></tr>
              )}
            </tbody>
            {filteredPenyaluran.length > 0 && (
              <tfoot>
                <tr style={{ fontWeight: 800, backgroundColor: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                  <td colSpan={6} style={{ textAlign: 'right', padding: '10px 14px' }}>TOTAL KESELURUHAN:</td>
                  <td style={{ color: '#0369a1' }}>
                    {filteredPenyaluran.reduce((s, p) => s + Number(p.qtyTon || 0), 0).toFixed(1)} Ton
                  </td>
                  <td style={{ color: '#166534' }}>
                    {formatRp(filteredPenyaluran.reduce((s, p) => s + Number(p.totalAmount || 0), 0))}
                  </td>
                  <td style={{ color: '#15803d' }}>
                    {formatRp(filteredPenyaluran.reduce((s, p) => s + getPenyaluranPaymentStats(p).terbayar, 0))}
                  </td>
                  <td style={{ color: '#dc2626' }}>
                    {formatRp(filteredPenyaluran.reduce((s, p) => s + getPenyaluranPaymentStats(p).sisa, 0))}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
          </div>
          <TablePagination 
            currentPage={pageTagihan} totalPages={totalTagihan} 
            setCurrentPage={setPageTagihan} totalItems={filteredPenyaluran.length} 
            itemsPerPage={limitTagihan} setItemsPerPage={setLimitTagihan}
          />
        </div>
      )}

      {/* ─── TAB 3: RIWAYAT PELUNASAN & DEPOSIT ─── */}
      {activeTabSection === 'riwayat' && (
        <div className="table-container">
          {renderFilterAndSubTabs(filterStateRiwayat, setFilterStateRiwayat, riwayatCols)}

          {/* SUMMARY TOTAL PENERIMAAN SESUAI FILTER */}
          {(() => {
            const totalPelunasan = riwayatLogs.filter(l => l.logCategory === 'Pelunasan').reduce((s, l) => s + Number(l.amount || 0), 0);
            const totalDp        = riwayatLogs.filter(l => l.logCategory === 'DP Penyaluran').reduce((s, l) => s + Number(l.amount || 0), 0);
            const totalDeposit   = riwayatLogs.filter(l => l.logCategory === 'Deposit').reduce((s, l) => s + Number(l.amount || 0), 0);
            const totalMasuk     = riwayatLogs.reduce((s, l) => s + Number(l.amount || 0), 0);
            return (
              <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <div className="card" style={{ padding: '10px 16px', borderLeft: '4px solid #15803d', flex: 1, minWidth: '140px' }}>
                  <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>TOTAL PELUNASAN</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#15803d' }}>{formatRp(totalPelunasan)}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>{riwayatLogs.filter(l => l.logCategory === 'Pelunasan').length} transaksi</div>
                </div>
                <div className="card" style={{ padding: '10px 16px', borderLeft: '4px solid #b45309', flex: 1, minWidth: '140px' }}>
                  <div style={{ fontSize: '11px', color: '#b45309', fontWeight: 700 }}>TOTAL DP PENYALURAN</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#b45309' }}>{formatRp(totalDp)}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>{riwayatLogs.filter(l => l.logCategory === 'DP Penyaluran').length} transaksi</div>
                </div>
                <div className="card" style={{ padding: '10px 16px', borderLeft: '4px solid #1d4ed8', flex: 1, minWidth: '140px' }}>
                  <div style={{ fontSize: '11px', color: '#1d4ed8', fontWeight: 700 }}>TOTAL DEPOSIT</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#1d4ed8' }}>{formatRp(totalDeposit)}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>{riwayatLogs.filter(l => l.logCategory === 'Deposit').length} transaksi</div>
                </div>
                <div className="card" style={{ padding: '10px 16px', borderLeft: '4px solid #7c3aed', flex: 1, minWidth: '140px' }}>
                  <div style={{ fontSize: '11px', color: '#7c3aed', fontWeight: 700 }}>TOTAL UANG MASUK</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#7c3aed' }}>{formatRp(totalMasuk)}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>Sesuai filter tanggal aktif</div>
                </div>
              </div>
            );
          })()}

          
          {/* BAR PENGHAPUSAN TERPILIH */}
          {selectedLogIds.length > 0 && (
            <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fca5a5', padding: '10px 14px', borderRadius: '8px', marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 2px 4px rgba(220, 38, 38, 0.1)' }}>
              <span style={{ fontSize: '13px', color: '#991b1b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                 <strong>{selectedLogIds.length}</strong>data riwayat dipilih
              </span>
              <button 
                className="btn-danger" 
                style={{ fontSize: '12px', padding: '5px 12px', fontWeight: 800, cursor: 'pointer' }}
                onClick={() => {
                  if (onDeleteMultiple) {
                    onDeleteMultiple('payment_deposit', selectedLogIds);
                    setSelectedLogIds([]);
                  }
                }}
              >
                 Hapus {selectedLogIds.length} Data Terpilih
              </button>
            </div>
          )}

          {renderSearchToolbar(<>Riwayat Pelunasan &amp; Deposit: <strong>{riwayatLogs.length} Log</strong></>)}
          <div className="table-scroll-body">
          <table className="data-table" style={{ tableLayout: riwayatCols.hasCustomWidths ? 'fixed' : undefined }}>
            <thead>
              <tr>
                <th style={{ width: '40px', textAlign: 'center' }}>
                  <input 
                    type="checkbox" 
                    checked={paginatedRiwayat.filter(l => !l.isDirectTrx).length > 0 && paginatedRiwayat.filter(l => !l.isDirectTrx).every(l => selectedLogIds.includes(l.id))}
                    onChange={() => {
                      const selectable = paginatedRiwayat.filter(l => !l.isDirectTrx);
                      const allSelected = selectable.every(l => selectedLogIds.includes(l.id));
                      if (allSelected) {
                        setSelectedLogIds(prev => prev.filter(id => !selectable.some(l => l.id === id)));
                      } else {
                        const newIds = new Set([...selectedLogIds, ...selectable.map(l => l.id)]);
                        setSelectedLogIds(Array.from(newIds));
                      }
                    }}
                    title="Pilih Semua di Halaman Ini"
                  />
                </th>
                <ResizableTh colKey="id" width={riwayatCols.colWidths.id} onResizeStart={riwayatCols.startResize} {...thRiwayat('id')} className="sortable-th">ID Log <SortIcon colKey="id" sortKey={sortKeyRiwayat} sortDir={sortDirRiwayat} sortConfigs={sortConfigsRiwayat} /></ResizableTh>
                <ResizableTh colKey="logCategory" width={riwayatCols.colWidths.logCategory} onResizeStart={riwayatCols.startResize} {...thRiwayat('logCategory')} className="sortable-th">Tipe <SortIcon colKey="logCategory" sortKey={sortKeyRiwayat} sortDir={sortDirRiwayat} sortConfigs={sortConfigsRiwayat} /></ResizableTh>
                <ResizableTh colKey="sortTimestamp" width={riwayatCols.colWidths.date} onResizeStart={riwayatCols.startResize} {...thRiwayat('sortTimestamp')} className="sortable-th">Tanggal &amp; Jam <SortIcon colKey="sortTimestamp" sortKey={sortKeyRiwayat} sortDir={sortDirRiwayat} sortConfigs={sortConfigsRiwayat} /></ResizableTh>
                <ResizableTh colKey="kiosName" width={riwayatCols.colWidths.kiosName} onResizeStart={riwayatCols.startResize} {...thRiwayat('kiosName')} className="sortable-th">Kios <SortIcon colKey="kiosName" sortKey={sortKeyRiwayat} sortDir={sortDirRiwayat} sortConfigs={sortConfigsRiwayat} /></ResizableTh>
                <ResizableTh colKey="doNo" width={riwayatCols.colWidths.doNo} onResizeStart={riwayatCols.startResize} {...thRiwayat('doNo')} className="sortable-th" style={{ backgroundColor: '#dcfce7' }}>Nomor DO <SortIcon colKey="doNo" sortKey={sortKeyRiwayat} sortDir={sortDirRiwayat} sortConfigs={sortConfigsRiwayat} /></ResizableTh>
                <ResizableTh colKey="amount" width={riwayatCols.colWidths.amount} onResizeStart={riwayatCols.startResize} {...thRiwayat('amount')} className="sortable-th">Nominal (Rp) <SortIcon colKey="amount" sortKey={sortKeyRiwayat} sortDir={sortDirRiwayat} sortConfigs={sortConfigsRiwayat} /></ResizableTh>
                <ResizableTh colKey="notes" width={riwayatCols.colWidths.notes} onResizeStart={riwayatCols.startResize}>Keterangan</ResizableTh>
                <ResizableTh colKey="aksi" width={riwayatCols.colWidths.aksi} onResizeStart={riwayatCols.startResize}>Aksi</ResizableTh>
              </tr>
            </thead>
            <tbody>
              {paginatedRiwayat.map(log => (
                <tr key={log.id} style={{ backgroundColor: selectedLogIds.includes(log.id) ? '#fef2f2' : undefined }}>
                  <td style={{ textAlign: 'center' }}>
                    {!log.isDirectTrx ? (
                      <input 
                        type="checkbox" 
                        checked={selectedLogIds.includes(log.id)}
                        onChange={() => {
                          setSelectedLogIds(prev =>
                            prev.includes(log.id) ? prev.filter(i => i !== log.id) : [...prev, log.id]
                          );
                        }}
                      />
                    ) : null}
                  </td>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{log.id}</td>
                  <td>
                    <span className={`badge ${log.logCategory === 'Pelunasan' ? 'badge-success' : (log.logCategory === 'DP Penyaluran' ? 'badge-warning' : 'badge-info')}`}>
                      {log.logCategory || 'Log'}
                    </span>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {formatDateDisplay(log.date)}{log.inputTime ? `, ${log.inputTime}` : ''}
                  </td>
                  <td>
                    <span
                      onClick={() => handleOpenKiosHistoryByKiosId(log.kiosId, log.kiosName)}
                      style={{
                        fontWeight: 700,
                        color: '#15803d',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        textUnderlineOffset: '3px'
                      }}
                      title="Klik untuk melihat riwayat transaksi kios ini"
                    >
                      {log.kiosName}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800, color: '#15803d', fontFamily: 'monospace' }}>{log.doNo || '-'}</td>
                  <td style={{ fontWeight: 800, color: log.logCategory === 'Pelunasan' ? '#15803d' : (log.logCategory === 'DP Penyaluran' ? '#b45309' : '#1d4ed8') }}>
                    {formatRp(log.amount)}
                  </td>
                  <td style={{ fontSize: '12px' }}>
                    {log.method ? `[${log.method}] ` : ''}{log.notes || '-'}
                  </td>
                  <td className="action-col" onClick={(e) => e.stopPropagation()}>
                    {!log.isDirectTrx && (
                      <div className="action-group">
                        <button
                          className="btn-secondary action-btn-icon"
                          style={{ backgroundColor: '#f1f5f9', color: '#0f172a' }}
                          onClick={() => handleOpenEditLog(log)}
                          title="Edit Catatan Pembayaran Ini"
                          aria-label="Edit"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          className="btn-danger action-btn-icon"
                          onClick={() => log.logCategory === 'Pelunasan' ? onDeletePayment(log.id) : onDeleteDeposit(log.id)}
                          title="Hapus"
                          aria-label="Hapus"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                    {log.isDirectTrx && (
                      <span style={{ fontSize: '11px', color: '#6b7280' }}>Terikat SJ</span>
                    )}
                  </td>
                </tr>
              ))}

              {(payments.length === 0 && deposits.length === 0) && (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Belum ada log pelunasan atau deposit.</td></tr>
              )}
            </tbody>
          </table>
          </div>
          <TablePagination 
            currentPage={pageRiwayat} totalPages={totalRiwayat} 
            setCurrentPage={setPageRiwayat} totalItems={riwayatLogs.length} 
            itemsPerPage={limitRiwayat} setItemsPerPage={setLimitRiwayat}
          />
        </div>
      )}
          </>
        );
      })()}

      {/* ══════════════════════════════════════
          MODAL DETAIL TRANSAKSI PENYALURAN DO
         ══════════════════════════════════════ */}
      {selectedDetailTrx && (
        <ModalDetailTransaksi
          isOpen={!!selectedDetailTrx}
          onClose={() => setSelectedDetailTrx(null)}
          data={selectedDetailTrx}
          type="penyaluran"
        />
      )}

      {/* ══════════════════════════════════════
          MODAL RIWAYAT TRANSAKSI KIOS
         ══════════════════════════════════════ */}
      {historyKios && (
        <ModalKiosHistory
          kios={historyKios}
          penyaluranList={penyaluranList}
          payments={payments}
          deposits={deposits}
          onClose={() => setHistoryKios(null)}
          onOpenPayment={handleOpenPayment}
          onOpenDeposit={handleOpenDeposit}
        />
      )}

      {/* ══════════════════════════════════════
          MODAL 1: FORM TERIMA PELUNASAN
         ══════════════════════════════════════ */}
      {isPaymentModalOpen && (
        <div className="modal-overlay" onClick={() => setIsPaymentModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>Catat Pelunasan / Kekurangan Pembayaran Kios</div>
              <button className="btn-secondary" onClick={() => setIsPaymentModalOpen(false)}>Tutup</button>
            </div>
            <form onSubmit={handleSubmitPayment}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Pilih Kios Pengecer:</label>
                  <SearchableSelect
                    value={payKiosId}
                    onChange={(e) => {
                      const newKId = e.target.value;
                      setPayKiosId(newKId);
                      setPayPenyaluranId('');
                      setUseDepositForPayment(isKiosDeductEnabled(newKId));
                    }}
                    placeholder="-- Ketik atau Pilih Kios --"
                    required
                    options={filteredKiosks.map(k => ({
                      value: k.id,
                      label: `${k.name} (${k.owner || '-'})`,
                      sublabel: `Kec: ${k.district || '-'}, Kab: ${k.regency || k.branch || '-'}`
                    }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Pilih Tagihan / Nomor DO (Tempo):</label>
                  <SearchableSelect
                    value={payPenyaluranId}
                    onChange={(e) => {
                      setPayPenyaluranId(e.target.value);
                      const p = (penyaluranList || []).find(x => x && x.id === e.target.value);
                      if (p) {
                        const stats = getPenyaluranPaymentStats(p);
                        setPayAmount(stats.sisa > 0 ? stats.sisa : stats.totalTagihan);
                      }
                    }}
                    placeholder="-- Bebas / Pelunasan Umum --"
                    allowEmpty
                    emptyLabel="-- Bebas / Pelunasan Umum --"
                    emptyValue=""
                    options={(() => {
                      const selectedPayKiosObj = (kiosks || []).find(k => k && k.id === payKiosId);
                      return (penyaluranList || [])
                        .filter(p => p && payKiosId && (p.kiosId === payKiosId || (selectedPayKiosObj && matchKiosObject(p, selectedPayKiosObj))))
                        .map(p => ({ p, stats: getPenyaluranPaymentStats(p) }))
                        .filter(({ p, stats }) => stats.sisa > 0 || p.id === payPenyaluranId)
                        .sort((a, b) => String(b.p.date || '').localeCompare(String(a.p.date || '')))
                        .map(({ p, stats }) => ({
                          value: p.id,
                          label: `${p.doNo || p.penyaluranNo || p.id} — ${p.fertilizerName} (${p.qtyTon} Ton)`,
                          sublabel: `Kekurangan: ${formatRp(stats.sisa)} | Total Tagihan: ${formatRp(stats.totalTagihan)}`
                        }));
                    })()}
                  />
                </div>

                {/* Info Saldo Deposit Kios */}
                {availablePayKiosDeposit > 0 && (
                  <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 12px', borderRadius: '6px', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: '#1e40af', fontWeight: 700 }}>
                        Saldo Deposit Tersedia Kios Ini:
                      </span>
                      <strong style={{ color: '#1d4ed8', fontSize: '14px' }}>{formatRp(availablePayKiosDeposit)}</strong>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: 700, color: '#1e3a8a' }}>
                      <input 
                        type="checkbox" 
                        checked={useDepositForPayment} 
                        onChange={(e) => setUseDepositForPayment(e.target.checked)} 
                        style={{ width: '16px', height: '16px', accentColor: '#1d4ed8' }}
                      />
                      Gunakan Saldo Deposit Kios Ini untuk Mengurangi Tagihan
                    </label>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Tanggal Bayar (DD/MM/YYYY):</label>
                    <DateInputDdmmyyyy
                      value={payDate}
                      onChange={setPayDate}
                      required
                      rightAction={(() => {
                        const selPen = (penyaluranList || []).find(
                          (p) => p && (p.id === payPenyaluranId || p.penyaluranNo === payPenyaluranId)
                        );
                        const salurDmy = isoToDdmmyyyy(selPen?.date);
                        if (!salurDmy) return null;
                        return (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => setPayDate(salurDmy)}
                            style={{
                              fontSize: '11px',
                              padding: '3px 8px',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                              borderColor: '#bfdbfe',
                              fontWeight: 700,
                            }}
                            title={`Sesuaikan tanggal bayar ke tanggal penyaluran (${salurDmy})`}
                          >
                             Ikuti Tgl Penyaluran ({salurDmy})
                          </button>
                        );
                      })()}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Metode Pembayaran:</label>
                    <SearchableSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                      <option value="Tunai">Tunai / Cash</option>
                      <option value="Transfer Bank">Transfer Bank</option>
                      <option value="Cek / Bilyet Giro">Cek / Giro</option>
                    </SearchableSelect>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Total Nominal Pelunasan (Rp):</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="misal: 5.000.000" 
                    value={payAmount ? formatCurrencyInput(payAmount) : ''} 
                    onChange={(e) => setPayAmount(parseCurrencyInput(e.target.value))} 
                    required 
                  />
                </div>

                {/* Preview Potongan Deposit jika dicentang */}
                {useDepositForPayment && availablePayKiosDeposit > 0 && Number(payAmount || 0) > 0 && (
                  <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 12px', borderRadius: '6px', marginBottom: '12px', fontSize: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span>Dipotong dari Deposit:</span>
                      <strong style={{ color: '#1d4ed8' }}>- {formatRp(Math.min(availablePayKiosDeposit, Number(payAmount)))}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '4px', fontWeight: 800 }}>
                      <span>Sisa Kekurangan Dibayar Cash/TF:</span>
                      <strong style={{ color: '#15803d' }}>{formatRp(Math.max(0, Number(payAmount) - availablePayKiosDeposit))}</strong>
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Catatan / No. Bukti Transfer:</label>
                  <input type="text" className="form-input" placeholder="misal: TF Bank Mandiri an. Sugeng" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsPaymentModalOpen(false)}>Batal</button>
                <button type="submit" className="btn-primary" style={{ backgroundColor: '#15803d' }}>Simpan Pelunasan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════
          MODAL 2: FORM CATAT DEPOSIT KIOS
         ══════════════════════════════════════ */}
      {isDepositModalOpen && (
        <div className="modal-overlay" onClick={() => setIsDepositModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>Catat Deposit Kios Baru</div>
              <button className="btn-secondary" onClick={() => setIsDepositModalOpen(false)}>Tutup</button>
            </div>
            <form onSubmit={handleSubmitDeposit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Pilih Kios Pengecer:</label>
                  <SearchableSelect
                    value={depKiosId}
                    onChange={(e) => setDepKiosId(e.target.value)}
                    placeholder="-- Ketik atau Pilih Kios --"
                    required
                    options={filteredKiosks.map(k => ({
                      value: k.id,
                      label: `${k.name} (${k.owner || '-'})`,
                      sublabel: `Kec: ${k.district || '-'}, Kab: ${k.regency || k.branch || '-'}`
                    }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Terkait Nomor DO (Opsional):</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="misal: DO/TMB-MGT/2607/001 (Opsional)"
                    value={depDoNo}
                    onChange={(e) => setDepDoNo(e.target.value)}
                  />
                  <small style={{ color: '#6b7280' }}>Jika deposit ini diniatkan untuk penebusan DO tertentu.</small>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Tanggal Deposit:</label>
                    <input type="date" className="form-input" value={depDate} onChange={(e) => setDepDate(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nominal Deposit (Rp):</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="misal: 10.000.000" 
                      value={depAmount ? formatCurrencyInput(depAmount) : ''} 
                      onChange={(e) => setDepAmount(parseCurrencyInput(e.target.value))} 
                      required 
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Keterangan Deposit:</label>
                  <input type="text" className="form-input" placeholder="misal: Uang muka Penebusan Phonska Agustus" value={depNotes} onChange={(e) => setDepNotes(e.target.value)} />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsDepositModalOpen(false)}>Batal</button>
                <button type="submit" className="btn-primary" style={{ backgroundColor: '#1d4ed8' }}>Simpan Deposit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT PEMBAYARAN / DEPOSIT */}
      {editingLog && (
        <div className="modal-overlay" style={{ zIndex: 9999 }} onClick={() => setEditingLog(null)}>
          <div className="modal-content" style={{ maxWidth: '520px', borderRadius: '14px', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>Edit {editingLog.logCategory || 'Pembayaran'}: {editingLog.kiosName}</div>
              <button className="btn-secondary" onClick={() => setEditingLog(null)}>Tutup</button>
            </div>
            <form onSubmit={handleSaveEditLog}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Nama Kios:</label>
                  <input type="text" className="form-input" value={editingLog.kiosName || '-'} disabled />
                </div>
                {editingLog.doNo && (
                  <div className="form-group">
                    <label className="form-label">Terkait Nomor DO:</label>
                    <input type="text" className="form-input" value={editingLog.doNo} disabled />
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Tanggal:</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      value={editLogDate} 
                      onChange={(e) => setEditLogDate(e.target.value)} 
                      required 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nominal Pembayaran (Rp):</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={editLogAmount ? formatCurrencyInput(editLogAmount) : ''} 
                      onChange={(e) => setEditLogAmount(parseCurrencyInput(e.target.value))} 
                      required 
                    />
                  </div>
                </div>
                {editingLog.logCategory !== 'Deposit' && (
                  <div className="form-group">
                    <label className="form-label">Metode Pembayaran:</label>
                    <SearchableSelect value={editLogMethod} onChange={(e) => setEditLogMethod(e.target.value)}>
                      <option value="Transfer Bank">Transfer Bank</option>
                      <option value="Tunai">Tunai</option>
                      <option value="Potong Deposit">Potong Deposit</option>
                      <option value="Giro / Cek">Giro / Cek</option>
                    </SearchableSelect>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Catatan / Keterangan:</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Catatan pelunasan..." 
                    value={editLogNotes} 
                    onChange={(e) => setEditLogNotes(e.target.value)} 
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setEditingLog(null)}>Batal</button>
                <button type="submit" className="btn-primary" style={{ backgroundColor: '#15803d' }}>Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isDepositSettingsModalOpen && (
        <div className="modal-overlay" onClick={() => setIsDepositSettingsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <span>Pengaturan Perhitungan Deposit Kios</span>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setIsDepositSettingsModalOpen(false)}
              >
                Tutup
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.55 }}>
                Pengaturan perhitungan deposit dapat diatur secara independen per kios di menu <strong>Rekap per Kios</strong>, atau diterapkan sekaligus untuk semua kios di bawah ini.
              </div>

              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px', fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Kekurangan Murni Semua Kios:</span>
                  <strong>{formatRp(totalPiutangTempoSemua)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total Saldo Deposit:</span>
                  <strong style={{ color: '#1d4ed8' }}>{formatRp(totalDepositSemua)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '6px' }}>
                  <span style={{ fontWeight: 700 }}>Net Sisa Kekurangan Gabungan:</span>
                  <strong style={{ color: '#ea580c' }}>{formatRp(totalNetKekuranganSemua)}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setAllKiosDeduct(true);
                    setIsDepositSettingsModalOpen(false);
                  }}
                  style={{ flex: 1, fontSize: '12.5px', padding: '8px 12px', backgroundColor: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0', fontWeight: 700 }}
                >
                  Potong Deposit Semua Kios
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setAllKiosDeduct(false);
                    setIsDepositSettingsModalOpen(false);
                  }}
                  style={{ flex: 1, fontSize: '12.5px', padding: '8px 12px', backgroundColor: '#fffbeb', color: '#92400e', borderColor: '#fde68a', fontWeight: 700 }}
                >
                  Pisah Deposit Semua Kios
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-primary" onClick={() => setIsDepositSettingsModalOpen(false)}>
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalPembayaranPdfPreview reportData={pdfPreviewData} onClose={() => setPdfPreviewData(null)} />
    </div>
  );
}


