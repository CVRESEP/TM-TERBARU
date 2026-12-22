import React, { useState, useMemo } from 'react';
import { formatDateDisplay } from '../utils/currency';
import { normalizeProductName } from '../utils/dataNormalizer';
import { getPenyaluranPaymentStats } from '../utils/paymentStats';
import { resolveBranchCompanyName } from '../utils/companySettings';
import ExportMenuButton from './ExportMenuButton';
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from '../utils/exportHelper';
import DateFilterBar, { matchesDateFilter } from './DateFilterBar';

const REPORT_LABELS = {
  harian: 'Laporan Harian (Tabel 1 & 2)',
  penyaluran: 'Rekap Penyaluran Kios',
  penebusan: 'Rekap Penebusan',
  do: 'Rekap Pengeluaran DO',
  piutang: 'Piutang & Deposit Kios',
  kas_laba: 'Kas & Laba Kotor',
  laba_rugi: 'Laporan Laba Rugi',
  produk_kios: 'Rekap Per Produk',
  sopir: 'Performa Sopir',
};

export default function LaporanView({ 
  selectedBranch, 
  activeReport = 'harian',
  penebusanList = [], 
  doList = [], 
  penyaluranList = [], 
  fertilizers = [],
  payments = [],
  kasAngkutanList = [],
  kasUmumList = [],
  kiosks = [],
  deposits = [],
  settings = {}
}) {
  const today = new Date().toISOString().split('T')[0];
  const firstOfMonth = today.slice(0, 7) + '-01';

  const [filterState, setFilterState] = useState({
    mode: 'all',
    dailyDate: today,
    startDate: firstOfMonth,
    endDate: today,
    month: String(new Date().getMonth() + 1).padStart(2, '0'),
    year: String(new Date().getFullYear()),
  });
  const [selectedDailyDate, setSelectedDailyDate] = useState(today);

  const formatRp = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);
  const getTon = (item) => Number(item.qtyTon || item.qtyBags * 0.05 || 0);
  const matchBranch = (item) => {
    if (!item) return false;
    if (selectedBranch === 'ALL') return true;
    const itemBranch = item.branch || (item.kabupaten ? (item.kabupaten.toUpperCase() === 'SRAGEN' ? 'Sragen' : 'Magetan') : '');
    return !itemBranch || itemBranch === 'ALL' || itemBranch === selectedBranch;
  };

  // ═════════════════════════════════════════════════════════════════
  // PRODUCT MATCHING — normalize raw fertilizerName to master name
  // ═════════════════════════════════════════════════════════════════
  const getNormName = (item) => {
    const raw = item.fertilizerName || item.namaProduk || item.pupuk || '';
    const branch = item.branch || item.kabupaten || '';
    return normalizeProductName(raw, branch);
  };

  // For a master fertilizer, return its canonical normalized name
  const getMasterNormName = (fert) => {
    return normalizeProductName(fert.name || '', fert.branch || fert.kabupaten || '');
  };

  // Match a transaction to a master fertilizer using normalized names
  const isFertilizerMatch = (item, fert) => {
    if (!item || !fert) return false;
    const itemNorm = getNormName(item);
    const fertNorm = getMasterNormName(fert);
    if (itemNorm && fertNorm && itemNorm === fertNorm) return true;
    // Fallback: exact name match
    const itemName = String(item.fertilizerName || '').trim().toLowerCase();
    const fertName = String(fert.name || '').trim().toLowerCase();
    return itemName && fertName && itemName === fertName;
  };

  // ═════════════════════════════════════════════════════════════════
  // CALCULATIONS FOR LAPORAN HARIAN (TABEL 1 & TABEL 2)
  // ═════════════════════════════════════════════════════════════════
  const dailyDate = selectedDailyDate;

  // TABEL 1: Per-product stock & movement calculation
  const tabel1Data = fertilizers.filter(matchBranch).map(fert => {
    const buyPrice  = Number(fert.buyPrice || fert.priceBuy || 0);
    const sellPrice = Number(fert.sellPrice || fert.priceSell || 0);

    // Sisa Lalu: penebusan s.d. sebelum dailyDate − penyaluran s.d. sebelum dailyDate
    const penebusanLaluTon = penebusanList
      .filter(p => matchBranch(p) && isFertilizerMatch(p, fert) && p.date < dailyDate)
      .reduce((s, i) => s + getTon(i), 0);

    const penyaluranLaluTon = penyaluranList
      .filter(s => matchBranch(s) && isFertilizerMatch(s, fert) && s.date < dailyDate)
      .reduce((s, i) => s + getTon(i), 0);

    const sisaLaluTon = Math.max(0, penebusanLaluTon - penyaluranLaluTon);

    // Penyaluran & Penebusan hari ini
    const penyaluranHariIniList = penyaluranList
      .filter(s => matchBranch(s) && isFertilizerMatch(s, fert) && s.date === dailyDate);
    const penyaluranHariIniTon = penyaluranHariIniList.reduce((s, i) => s + getTon(i), 0);
    const jualKeKios = penyaluranHariIniList.reduce((s, i) => s + Number(i.totalAmount || (getTon(i) * sellPrice) || 0), 0);

    const penebusanHariIniList = penebusanList
      .filter(p => matchBranch(p) && isFertilizerMatch(p, fert) && p.date === dailyDate);
    const penebusanHariIniTon = penebusanHariIniList.reduce((s, i) => s + getTon(i), 0);
    const penebusanNominal = penebusanHariIniList.reduce((s, i) => s + Number(i.totalAmount || (getTon(i) * buyPrice) || 0), 0);

    // Stok Akhir = sisa lalu + penebusan hari ini − penyaluran hari ini
    const stokAkhirTon    = sisaLaluTon + penebusanHariIniTon - penyaluranHariIniTon;
    const totalHargaStok  = stokAkhirTon * buyPrice;

    return {
      id: fert.id,
      name: fert.name,
      sisaLaluTon,
      penyaluranHariIniTon,
      penebusanHariIniTon,
      stokAkhirTon,
      hargaTebus: buyPrice,
      totalHargaStok,
      hargaJual: sellPrice,
      jualKeKios,
      penebusanNominal
    };
  });

  // Totals for Tabel 1
  const t1Totals = tabel1Data.reduce((acc, row) => ({
    sisaLaluTon:           acc.sisaLaluTon + row.sisaLaluTon,
    penyaluranHariIniTon:  acc.penyaluranHariIniTon + row.penyaluranHariIniTon,
    penebusanHariIniTon:   acc.penebusanHariIniTon + row.penebusanHariIniTon,
    stokAkhirTon:          acc.stokAkhirTon + row.stokAkhirTon,
    totalHargaStok:        acc.totalHargaStok + row.totalHargaStok,
    jualKeKios:            acc.jualKeKios + row.jualKeKios,
    penebusanNominal:      acc.penebusanNominal + row.penebusanNominal
  }), { sisaLaluTon: 0, penyaluranHariIniTon: 0, penebusanHariIniTon: 0, stokAkhirTon: 0, totalHargaStok: 0, jualKeKios: 0, penebusanNominal: 0 });

  // ═════════════════════════════════════════════════════════════════
  // TABEL 2: Ringkasan Keuangan & Piutang (dari data real)
  // ═════════════════════════════════════════════════════════════════

  // Helper statistik pembayaran — terpusat dari paymentStats.js
  const getPenyaluranStats = (item) => getPenyaluranPaymentStats(item, payments);

  // ═════════════════════════════════════════════════════════════════
  // TABEL 2: Ringkasan Keuangan & Piutang
  // ─────────────────────────────────────────────────────────────────
  // Baca data apa adanya dari database:
  //   Sisa Tagihan Lalu = Σ(penjualan sebelum D) − Σ(pembayaran masuk sebelum D)
  //   Penjualan         = Σ(penyaluran.totalAmount hari ini)
  //   Pembayaran        = Σ(payments.amount masuk hari ini)
  //   Sisa Hari Ini     = (Sisa Lalu + Penjualan) − Pembayaran
  // ═════════════════════════════════════════════════════════════════

  // 1. Sisa Tagihan Lalu = Total Sisa Piutang Kios sebelum tanggal laporan (date < dailyDate)
  const sisaTagihanLalu = penyaluranList
    .filter(s => matchBranch(s) && s.date < dailyDate)
    .reduce((sum, s) => sum + getPenyaluranStats(s).sisa, 0);

  // 2. Penjualan hari ini
  const penjualanHariIni = penyaluranList
    .filter(s => matchBranch(s) && s.date === dailyDate)
    .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);

  // 3. Total = sisa lalu + penjualan hari ini
  const totalSebelumBayar = sisaTagihanLalu + penjualanHariIni;

  // 4. Pembayaran masuk hari ini
  const pembayaranHariIni = (payments || [])
    .filter(p => matchBranch(p) && p.date === dailyDate)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // 5. Sisa tagihan hari ini
  const sisaTagihanHariIni = Math.max(0, totalSebelumBayar - pembayaranHariIni);

  // 6. Sisa pupuk (nilai stok akhir dari Tabel 1)
  const sisaPupukVal = t1Totals.totalHargaStok;

  // 7. Total tagihan + pupuk
  const totalTagihanDanPupuk = sisaTagihanHariIni + sisaPupukVal;

  // ═════════════════════════════════════════════════════════════════
  // CALCULATIONS FOR PERIODE REPORTS (PENYALURAN, PENEBUSAN, DO)
  // ═════════════════════════════════════════════════════════════════
  const filterByDateAndBranch = (list) => list.filter(item => {
    const mBranch = matchBranch(item);
    const mDate   = matchesDateFilter(item.date, filterState);
    return mBranch && mDate;
  });

  const filteredPenebusan  = filterByDateAndBranch(penebusanList);
  const filteredDO         = filterByDateAndBranch(doList);
  const filteredPenyaluran = filterByDateAndBranch(penyaluranList);

  const totalPenebusanTon = filteredPenebusan.reduce((s, i) => s + getTon(i), 0);
  const totalPenebusanVal = filteredPenebusan.reduce((s, i) => s + Number(i.totalAmount || 0), 0);
  const totalDOTon        = filteredDO.reduce((s, i) => s + getTon(i), 0);
  const totalSalurTon     = filteredPenyaluran.reduce((s, i) => s + getTon(i), 0);
  const totalSalurVal     = filteredPenyaluran.reduce((s, i) => s + Number(i.totalAmount || 0), 0);

  const totalLunas = filteredPenyaluran
    .filter(i => getPenyaluranStats(i).isLunas)
    .reduce((s, i) => s + Number(i.totalAmount || 0), 0);
  const totalTempo = filteredPenyaluran
    .filter(i => !getPenyaluranStats(i).isLunas)
    .reduce((s, i) => s + getPenyaluranStats(i).sisa, 0);

  const filteredKasAngkutan = filterByDateAndBranch(kasAngkutanList);
  const filteredKasUmum = filterByDateAndBranch(kasUmumList);
  const companyTitle = resolveBranchCompanyName(settings, selectedBranch, 'UD TANI MAKMUR BARU');

  // ── 5. REKAP PIUTANG & DEPOSIT KIOS ─────────────────────────────
  const piutangPerKios = useMemo(() => {
    const branchKiosks = kiosks.filter(matchBranch);
    const map = new Map();

    const ensureEntry = (key, name, branch) => {
      if (!map.has(key)) {
        map.set(key, {
          key,
          kiosName: name || key,
          branch: branch || '-',
          trxCount: 0,
          totalTon: 0,
          totalTagihan: 0,
          totalTerbayar: 0,
          totalSisa: 0,
          totalDeposit: 0,
        });
      }
      return map.get(key);
    };

    branchKiosks.forEach((k) => {
      const kName = k.name || k.namaKios || k.id;
      const entry = ensureEntry(k.id || kName, kName, k.branch);
      const kDeposits = (deposits || []).filter(
        (d) => matchBranch(d) && (d.kiosId === k.id || String(d.kiosName || '').trim().toLowerCase() === String(kName).trim().toLowerCase())
      );
      entry.totalDeposit = kDeposits.reduce((s, d) => s + Number(d.amount || 0), 0);
    });

    filteredPenyaluran.forEach((item) => {
      const matchedKios = branchKiosks.find((k) => {
        if (item.kiosId && k.id && item.kiosId === k.id) return true;
        const iName = String(item.kiosName || '').trim().toLowerCase();
        const kName = String(k.name || k.namaKios || '').trim().toLowerCase();
        return iName && kName && iName === kName;
      });
      const key = matchedKios ? (matchedKios.id || matchedKios.name) : (item.kiosId || item.kiosName || 'Lainnya');
      const name = matchedKios ? (matchedKios.name || matchedKios.namaKios) : (item.kiosName || 'Lainnya');
      const entry = ensureEntry(key, name, item.branch);
      const st = getPenyaluranStats(item);
      entry.trxCount += 1;
      entry.totalTon += getTon(item);
      entry.totalTagihan += Number(item.totalAmount || 0);
      entry.totalTerbayar += st.terbayar;
      entry.totalSisa += st.sisa;
    });

    return Array.from(map.values())
      .filter((r) => r.trxCount > 0 || r.totalDeposit > 0)
      .map((r) => ({
        ...r,
        nettoKurang: Math.max(0, r.totalSisa - r.totalDeposit),
      }))
      .sort((a, b) => b.totalSisa - a.totalSisa || b.totalTagihan - a.totalTagihan);
  }, [kiosks, deposits, filteredPenyaluran, payments, selectedBranch]);

  // ── 6. REKAP KAS & LABA KOTOR ───────────────────────────────────
  const kasLabaSummary = useMemo(() => {
    const isKaMasuk = (k) => {
      const raw = String(k.type || k.transactionType || 'PENGELUARAN').toUpperCase();
      return raw.includes('PEMASUKAN') || raw.includes('MASUK') || raw.includes('REIMBURSE');
    };
    const getKaAmount = (k, masuk) => {
      let val = Number(k.nominal !== undefined ? k.nominal : (k.amount !== undefined ? k.amount : (k.totalNominal || 0)));
      if ((Number.isNaN(val) || val === 0) && !masuk) {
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

    const kaMasukItems = filteredKasAngkutan.filter(isKaMasuk);
    const kaKeluarItems = filteredKasAngkutan.filter((k) => !isKaMasuk(k));
    const kaMasuk = kaMasukItems.reduce((s, k) => s + getKaAmount(k, true), 0);
    const kaKeluar = kaKeluarItems.reduce((s, k) => s + getKaAmount(k, false), 0);

    const kaBreakdown = {
      adminFee: kaKeluarItems.reduce((s, k) => s + Number(k.adminFee || 0), 0),
      mealFee: kaKeluarItems.reduce((s, k) => s + Number(k.mealFee || 0), 0),
      palangFee: kaKeluarItems.reduce((s, k) => s + Number(k.palangFee || 0), 0),
      solarFee: kaKeluarItems.reduce((s, k) => s + Number(k.solarFee || 0), 0),
      driverWage: kaKeluarItems.reduce((s, k) => s + Number(k.driverWage || 0), 0),
      overtimeFee: kaKeluarItems.reduce((s, k) => s + Number(k.overtimeFee || 0), 0),
      helperFee: kaKeluarItems.reduce((s, k) => s + Number(k.helperFee || 0), 0),
      otherFee: kaKeluarItems.reduce((s, k) => s + Number(k.otherFee || 0), 0),
    };

    const isKuMasuk = (k) => {
      const t = String(k.type || k.tipe || '').toLowerCase();
      return t === 'pemasukan' || t.includes('masuk') || t.includes('in');
    };
    const getKuAmount = (k) => Number(k.amount !== undefined ? k.amount : (k.nominal || 0)) || 0;

    const kuMasuk = filteredKasUmum.filter(isKuMasuk).reduce((s, k) => s + getKuAmount(k), 0);
    const kuKeluarItems = filteredKasUmum.filter((k) => !isKuMasuk(k));
    const kuKeluar = kuKeluarItems.reduce((s, k) => s + getKuAmount(k), 0);

    const kuByCategoryMap = new Map();
    kuKeluarItems.forEach((k) => {
      const cat = String(k.category || 'Operasional Lainnya').trim() || 'Operasional Lainnya';
      kuByCategoryMap.set(cat, (kuByCategoryMap.get(cat) || 0) + getKuAmount(k));
    });
    const kuKeluarByCategory = Array.from(kuByCategoryMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const marginPupuk = totalSalurVal - totalPenebusanVal;
    const saldoKasAngkutan = kaMasuk - kaKeluar;
    const saldoKasUmum = kuMasuk - kuKeluar;
    const estimasiBersih = marginPupuk + saldoKasAngkutan + saldoKasUmum;
    const totalPendapatan = totalSalurVal;
    const totalBebanOperasional = kaKeluar + kuKeluar;
    const labaRugiBersih = totalPendapatan - totalPenebusanVal - totalBebanOperasional;

    // Hitung HPP Produk Terjual berdasarkan penyaluran periode aktif
    let hppTebusTerjual = 0;
    let plafonAngkutanHpp = 0;
    filteredPenyaluran.forEach((salur) => {
      const qty = getTon(salur);
      if (qty <= 0) return;
      const matchedFert =
        fertilizers.find((f) => matchBranch(f) && isFertilizerMatch(salur, f)) ||
        fertilizers.find((f) => isFertilizerMatch(salur, f));
      const buyPerTon = Number(matchedFert?.buyPrice || matchedFert?.priceBuy || 0);
      const angkutPerTon = Number(matchedFert?.hppAngkut || 0);
      hppTebusTerjual += qty * buyPerTon;
      plafonAngkutanHpp += qty * angkutPerTon;
    });
    const totalHppProduk = hppTebusTerjual + plafonAngkutanHpp;
    const selisihAngkutan = plafonAngkutanHpp - kaKeluar;

    return {
      kaMasuk,
      kaKeluar,
      kaBreakdown,
      kuMasuk,
      kuKeluar,
      kuKeluarByCategory,
      marginPupuk,
      saldoKasAngkutan,
      saldoKasUmum,
      estimasiBersih,
      totalPendapatan,
      totalBebanOperasional,
      labaRugiBersih,
      hppTebusTerjual,
      plafonAngkutanHpp,
      totalHppProduk,
      selisihAngkutan,
    };
  }, [filteredKasAngkutan, filteredKasUmum, filteredPenyaluran, fertilizers, totalSalurVal, totalPenebusanVal, selectedBranch]);

  // ── 7. REKAP PER PRODUK & KIOS ──────────────────────────────────
  const produkSummary = useMemo(() => {
    const map = new Map();
    const ensure = (name) => {
      const key = String(name || 'Lainnya').trim();
      if (!map.has(key)) {
        map.set(key, { name: key, tebusTon: 0, tebusVal: 0, doTon: 0, salurTon: 0, salurVal: 0 });
      }
      return map.get(key);
    };
    filteredPenebusan.forEach((p) => {
      const row = ensure(getNormName(p) || p.fertilizerName);
      row.tebusTon += getTon(p);
      row.tebusVal += Number(p.totalAmount || 0);
    });
    filteredDO.forEach((d) => {
      const row = ensure(getNormName(d) || d.fertilizerName);
      row.doTon += getTon(d);
    });
    filteredPenyaluran.forEach((s) => {
      const row = ensure(getNormName(s) || s.fertilizerName);
      row.salurTon += getTon(s);
      row.salurVal += Number(s.totalAmount || 0);
    });
    return Array.from(map.values()).sort((a, b) => b.salurTon - a.salurTon);
  }, [filteredPenebusan, filteredDO, filteredPenyaluran]);

  // ── 8. REKAP PERFORMA SOPIR / ARMADA ────────────────────────────
  const sopirSummary = useMemo(() => {
    const map = new Map();
    const ensure = (driver, plate) => {
      const cleanDriver = String(driver || 'Tanpa Sopir').trim();
      const key = cleanDriver.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          driverName: cleanDriver,
          plate: plate || '-',
          doCount: 0,
          salurCount: 0,
          totalTon: 0,
          totalTagihan: 0,
          totalBiayaAngkut: 0,
        });
      }
      const row = map.get(key);
      if (row.plate === '-' && plate) row.plate = plate;
      return row;
    };

    filteredDO.forEach((d) => {
      const row = ensure(d.driverName, d.vehiclePlate);
      row.doCount += 1;
    });
    filteredPenyaluran.forEach((s) => {
      const row = ensure(s.driverName, s.vehiclePlate);
      row.salurCount += 1;
      row.totalTon += getTon(s);
      row.totalTagihan += Number(s.totalAmount || 0);
    });
    filteredKasAngkutan.forEach((k) => {
      if (k.driverName && String(k.transactionType || k.type || 'keluar').toLowerCase() !== 'masuk') {
        const row = ensure(k.driverName, '');
        row.totalBiayaAngkut += Number(k.amount || 0);
      }
    });

    return Array.from(map.values()).sort((a, b) => b.totalTon - a.totalTon || b.salurCount - a.salurCount);
  }, [filteredDO, filteredPenyaluran, filteredKasAngkutan]);

  const buildReportExportPayload = () => {
    let rows = [];
    let sheetName = 'Laporan';
    let fileSuffix = activeReport;

    if (activeReport === 'harian') {
      sheetName = 'Laporan_Harian';
      fileSuffix = `harian_${selectedDailyDate}`;
      rows = tabel1Data.map((r) => ({
        Produk: r.name,
        'Sisa Lalu (Ton)': Number(r.sisaLaluTon.toFixed(2)),
        'Penyaluran (Ton)': Number(r.penyaluranHariIniTon.toFixed(2)),
        'Penebusan (Ton)': Number(r.penebusanHariIniTon.toFixed(2)),
        'Stok Akhir (Ton)': Number(r.stokAkhirTon.toFixed(2)),
        'Harga Tebus': r.hargaTebus,
        'Nilai Stok': r.totalHargaStok,
        'Harga Jual': r.hargaJual,
        'Jual Ke Kios': r.jualKeKios,
        'Nominal Penebusan': r.penebusanNominal,
      }));
    } else if (activeReport === 'penyaluran') {
      sheetName = 'Rekap_Penyaluran';
      rows = filteredPenyaluran.map((i) => ({
        Cabang: i.branch,
        Tanggal: i.date,
        'No. SJ': i.sjNo,
        'Kios Tujuan': i.kiosName,
        Pupuk: i.fertilizerName,
        'Qty (Ton)': getTon(i),
        'Total Tagihan': Number(i.totalAmount || 0),
        Status: getPenyaluranStats(i).statusDisplay,
      }));
    } else if (activeReport === 'penebusan') {
      sheetName = 'Rekap_Penebusan';
      rows = filteredPenebusan.map((i) => ({
        Cabang: i.branch,
        Tanggal: i.date,
        'No. SPJB': i.spjbNo,
        'No. DO': i.doNo,
        Supplier: i.supplierName,
        Pupuk: i.fertilizerName,
        'Qty (Ton)': getTon(i),
        'Total Biaya': Number(i.totalAmount || 0),
      }));
    } else if (activeReport === 'do') {
      sheetName = 'Rekap_DO';
      rows = filteredDO.map((i) => ({
        Cabang: i.branch,
        Tanggal: i.date,
        'No. DO': i.doNo,
        Pupuk: i.fertilizerName,
        'Qty (Ton)': getTon(i),
        Sopir: i.driverName,
        Armada: i.vehiclePlate,
        'Gudang Tujuan': i.targetWarehouse,
      }));
    } else if (activeReport === 'piutang') {
      sheetName = 'Rekap_Piutang_Kios';
      rows = piutangPerKios.map((r) => ({
        Cabang: r.branch,
        'Nama Kios': r.kiosName,
        'Jml Kirim': r.trxCount,
        'Total Ton': Number(r.totalTon.toFixed(2)),
        'Total Tagihan': r.totalTagihan,
        'Sudah Dibayar': r.totalTerbayar,
        'Sisa Piutang': r.totalSisa,
        'Deposit Kios': r.totalDeposit,
        'Netto Kekurangan': r.nettoKurang,
      }));
    } else if (activeReport === 'kas_laba') {
      sheetName = 'Rekap_Kas_Laba';
      rows = [
        { Pos: 'Omzet Penyaluran Pupuk', Nilai: totalSalurVal },
        { Pos: 'Biaya Penebusan Pupuk', Nilai: totalPenebusanVal },
        { Pos: 'Margin Kotor Pupuk', Nilai: kasLabaSummary.marginPupuk },
        { Pos: 'Kas Angkutan Masuk', Nilai: kasLabaSummary.kaMasuk },
        { Pos: 'Kas Angkutan Keluar', Nilai: kasLabaSummary.kaKeluar },
        { Pos: 'Saldo Kas Angkutan', Nilai: kasLabaSummary.saldoKasAngkutan },
        { Pos: 'Kas Umum Masuk', Nilai: kasLabaSummary.kuMasuk },
        { Pos: 'Kas Umum Keluar', Nilai: kasLabaSummary.kuKeluar },
        { Pos: 'Saldo Kas Umum', Nilai: kasLabaSummary.saldoKasUmum },
        { Pos: 'Estimasi Saldo Gabungan', Nilai: kasLabaSummary.estimasiBersih },
      ];
    } else if (activeReport === 'laba_rugi') {
      sheetName = 'Laporan_Laba_Rugi';
      rows = [
        { Bagian: 'PENDAPATAN', Pos: 'Penjualan Pupuk (Penyaluran Kios)', Nominal: totalSalurVal },
        { Bagian: 'PENDAPATAN', Pos: 'Total Pendapatan', Nominal: kasLabaSummary.totalPendapatan },
        { Bagian: 'HPP / PENEBUSAN', Pos: 'Biaya Penebusan Pupuk Supplier', Nominal: totalPenebusanVal },
        { Bagian: 'LABA KOTOR', Pos: 'Laba Kotor Penjualan Pupuk', Nominal: kasLabaSummary.marginPupuk },
        { Bagian: 'BEBAN OPERASIONAL', Pos: 'Pengeluaran Kas Angkutan', Nominal: kasLabaSummary.kaKeluar },
        ...kasLabaSummary.kuKeluarByCategory.map((c) => ({
          Bagian: 'BEBAN OPERASIONAL',
          Pos: `Kas Umum - ${c.category}`,
          Nominal: c.amount,
        })),
        { Bagian: 'BEBAN OPERASIONAL', Pos: 'Total Beban Operasional', Nominal: kasLabaSummary.totalBebanOperasional },
        {
          Bagian: 'HASIL BERSIH',
          Pos: kasLabaSummary.labaRugiBersih >= 0 ? 'LABA BERSIH' : 'RUGI BERSIH',
          Nominal: kasLabaSummary.labaRugiBersih,
        },
        {
          Bagian: 'ANALISA HPP ANGKUTAN',
          Pos: 'Jatah HPP Angkutan (Ton Terjual x Tarif HPP Angkut Produk)',
          Nominal: kasLabaSummary.plafonAngkutanHpp,
        },
        {
          Bagian: 'ANALISA HPP ANGKUTAN',
          Pos: 'Realisasi Pengeluaran Kas Angkutan',
          Nominal: kasLabaSummary.kaKeluar,
        },
        {
          Bagian: 'ANALISA HPP ANGKUTAN',
          Pos: kasLabaSummary.selisihAngkutan >= 0 ? 'LABA / HEMAT ANGKUTAN' : 'RUGI / OVER-BUDGET ANGKUTAN',
          Nominal: kasLabaSummary.selisihAngkutan,
        },
      ];
    } else if (activeReport === 'produk_kios') {
      sheetName = 'Rekap_Per_Produk';
      rows = produkSummary.map((r) => ({
        'Jenis Pupuk': r.name,
        'Penebusan (Ton)': Number(r.tebusTon.toFixed(2)),
        'Pengeluaran DO (Ton)': Number(r.doTon.toFixed(2)),
        'Penyaluran (Ton)': Number(r.salurTon.toFixed(2)),
        'Omzet Penyaluran': r.salurVal,
      }));
    } else if (activeReport === 'sopir') {
      sheetName = 'Rekap_Sopir';
      rows = sopirSummary.map((r) => ({
        Sopir: r.driverName,
        Armada: r.plate,
        'Pengambilan DO': r.doCount,
        'Pengiriman Kios': r.salurCount,
        'Total Tonase': Number(r.totalTon.toFixed(2)),
        'Nilai Terkirim': r.totalTagihan,
        'Biaya Kas Angkutan': r.totalBiayaAngkut,
      }));
    }

    const fileName = `Laporan_${fileSuffix}_${selectedBranch}_${today}`;
    return { rows, sheetName, fileName };
  };

  const handleExportCsv = () => {
    const { rows, fileName } = buildReportExportPayload();
    exportRowsToCsv(rows, fileName);
  };

  const handleExportExcel = () => {
    const { rows, sheetName, fileName } = buildReportExportPayload();
    exportRowsToExcel(rows, sheetName, fileName);
  };

  const handleExportPdf = () => {
    const { rows, fileName } = buildReportExportPayload();
    exportRowsToPdf({
      rows,
      title: `Laporan ${REPORT_LABELS[activeReport] || 'Rekapitulasi'}`,
      subtitle: `Cabang: ${selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch} | Tanggal Cetak: ${today}`,
      fileName,
      orientation: 'landscape',
    });
  };

  return (
    <div>
      <div className="page-header-box btn-print-hide">
        <div>
          <h2 className="page-title">Laporan — {REPORT_LABELS[activeReport] || 'Rekapitulasi'}</h2>
          <p className="page-desc">Filter periode, cetak, dan export laporan.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <ExportMenuButton
            label="Export Data"
            onExportCsv={handleExportCsv}
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
          />
          <button type="button" className="btn-primary" onClick={() => window.print()}>Cetak Laporan</button>
        </div>
      </div>

      {/* ─── TAMPILAN LAPORAN HARIAN ─── */}
      {activeReport === 'harian' && (
        <div>
          {/* FILTER TANGGAL HARIAN */}
          <div className="card btn-print-hide" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div>
                <label className="form-label" style={{ marginBottom: '6px', fontWeight: 700 }}>
                  Pilih Tanggal Laporan Harian:
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input 
                    type="date" 
                    className="form-input" 
                    style={{ width: 'auto', fontWeight: 700 }} 
                    value={selectedDailyDate} 
                    onChange={(e) => setSelectedDailyDate(e.target.value)} 
                  />
                  <span style={{ fontSize: '13px', color: '#4b5563', marginLeft: '10px' }}>
                    Cabang: <strong>{selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch}</strong>
                  </span>
                </div>
                
                {/* TOMBOL LOMPAT TANGGAL SEBELUMNYA & SELANJUTNYA */}
                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '12px', padding: '6px 12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => {
                      const d = new Date(selectedDailyDate);
                      d.setDate(d.getDate() - 1);
                      setSelectedDailyDate(d.toISOString().split('T')[0]);
                    }}
                    title="Lompat ke 1 hari sebelumnya"
                  >
                    ◄ Tanggal Sebelumnya
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '12px', padding: '6px 12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => {
                      const d = new Date(selectedDailyDate);
                      d.setDate(d.getDate() + 1);
                      setSelectedDailyDate(d.toISOString().split('T')[0]);
                    }}
                    title="Lompat ke 1 hari selanjutnya"
                  >
                    Tanggal Selanjutnya ►
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* HEADER DOKUMEN CETAK HARIAN */}
          <div className="printable-document">
            <div style={{ marginBottom: '20px', borderBottom: '2px solid #000', paddingBottom: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 800, margin: 0, color: '#111827' }}>{companyTitle}</h2>
                <p style={{ fontSize: '12px', color: '#4b5563', margin: '2px 0 0 0' }}>
                  LAPORAN HARIAN POSISI STOK & REKAPITULASI PIUTANG KIOS
                </p>
              </div>
              <div style={{ textAlign: 'right', fontSize: '13px' }}>
                <div>Tanggal: <strong>{formatDateDisplay(selectedDailyDate)}</strong></div>
                <div>Cabang: <strong>{selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch}</strong></div>
              </div>
            </div>
          </div>

          {/* A. TABEL 1: STOK & PERGERAKAN HARIAN PER PRODUK */}
          <div className="card" style={{ marginBottom: '20px' }}>
            <div className="card-title" style={{ fontSize: '15px', color: '#1f2937' }}>
              Rekap Mutasi Stok & Penjualan Produk Harian
            </div>

            <div className="table-container">
              <table className="data-table" style={{ fontSize: '12px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc', textTransform: 'uppercase' }}>
                    <th>PRODUK</th>
                    <th style={{ textAlign: 'center' }}>SISA LALU</th>
                    <th style={{ textAlign: 'center' }}>PENYALURAN</th>
                    <th style={{ textAlign: 'center' }}>PENEBUSAN TUNAI</th>
                    <th style={{ textAlign: 'center' }}>STOK AKHIR</th>
                    <th style={{ textAlign: 'right' }}>HARGA TEBUS</th>
                    <th style={{ textAlign: 'right' }}>HARGA STOK</th>
                    <th style={{ textAlign: 'right' }}>HARGA JUAL</th>
                    <th style={{ textAlign: 'right' }}>JUAL KE KIOS</th>
                    <th style={{ textAlign: 'right' }}>PENEBUSAN</th>
                  </tr>
                </thead>
                <tbody>
                  {tabel1Data.map(row => (
                    <tr key={row.id}>
                      <td style={{ fontWeight: 700 }}>{row.name}</td>
                      <td style={{ textAlign: 'center' }}>{row.sisaLaluTon.toFixed(2)}</td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{row.penyaluranHariIniTon.toFixed(2)}</td>
                      <td style={{ textAlign: 'center' }}>{row.penebusanHariIniTon.toFixed(2)}</td>
                      <td style={{ textAlign: 'center', fontWeight: 800 }}>{row.stokAkhirTon.toFixed(2)}</td>
                      <td style={{ textAlign: 'right' }}>{formatRp(row.hargaTebus)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatRp(row.totalHargaStok)}</td>
                      <td style={{ textAlign: 'right' }}>{formatRp(row.hargaJual)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatRp(row.jualKeKios)}</td>
                      <td style={{ textAlign: 'right' }}>{formatRp(row.penebusanNominal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ fontWeight: 800, backgroundColor: '#f8fafc', textTransform: 'uppercase' }}>
                    <td>TOTAL</td>
                    <td style={{ textAlign: 'center' }}>{t1Totals.sisaLaluTon.toFixed(2)}</td>
                    <td style={{ textAlign: 'center' }}>{t1Totals.penyaluranHariIniTon.toFixed(2)}</td>
                    <td style={{ textAlign: 'center' }}>{t1Totals.penebusanHariIniTon.toFixed(2)}</td>
                    <td style={{ textAlign: 'center' }}>{t1Totals.stokAkhirTon.toFixed(2)}</td>
                    <td></td>
                    <td style={{ textAlign: 'right' }}>{formatRp(t1Totals.totalHargaStok)}</td>
                    <td></td>
                    <td style={{ textAlign: 'right' }}>{formatRp(t1Totals.jualKeKios)}</td>
                    <td style={{ textAlign: 'right' }}>{formatRp(t1Totals.penebusanNominal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* B. TABEL 2: RINGKASAN KEUANGAN & PIUTANG HARIAN (TATA LETAK KANAN SESUAI CONTOH) */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
            <div style={{ width: '100%', maxWidth: '480px' }}>
              <table className="data-table" style={{ fontSize: '13px', border: '1px solid #e5e7eb' }}>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '10px 14px', textTransform: 'uppercase' }}>SISA TAGIHAN LALU</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '10px 14px', color: '#1f2937' }}>
                      {formatRp(sisaTagihanLalu)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '10px 14px', textTransform: 'uppercase' }}>PENJUALAN</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '10px 14px', color: '#1f2937' }}>
                      {formatRp(penjualanHariIni)}
                    </td>
                  </tr>
                  <tr style={{ borderTop: '1px solid #d1d5db' }}>
                    <td style={{ fontWeight: 800, padding: '10px 14px', textTransform: 'uppercase' }}>TOTAL</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '10px 14px', color: '#1f2937' }}>
                      {formatRp(totalSebelumBayar)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '10px 14px', textTransform: 'uppercase' }}>PEMBAYARAN</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '10px 14px', color: '#1f2937' }}>
                      {formatRp(pembayaranHariIni)}
                    </td>
                  </tr>
                  <tr style={{ borderTop: '1px solid #d1d5db' }}>
                    <td style={{ fontWeight: 800, padding: '10px 14px', textTransform: 'uppercase' }}>SISA TAGIHAN HARI INI</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '10px 14px', color: '#1f2937' }}>
                      {formatRp(sisaTagihanHariIni)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, padding: '10px 14px', textTransform: 'uppercase' }}>SISA PUPUK</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '10px 14px', color: '#1f2937' }}>
                      {formatRp(sisaPupukVal)}
                    </td>
                  </tr>
                  <tr style={{ backgroundColor: '#eff6ff', borderTop: '2px solid #3b82f6' }}>
                    <td style={{ fontWeight: 800, padding: '12px 14px', textTransform: 'uppercase', color: '#1d4ed8' }}>
                      TOTAL TAGIHAN DAN PUPUK
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 800, padding: '12px 14px', color: '#1d4ed8', fontSize: '15px' }}>
                      {formatRp(totalTagihanDanPupuk)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ─── TAMPILAN LAPORAN PERIODE (PENYALURAN / PENEBUSAN / DO / DLL) ─── */}
      {activeReport !== 'harian' && (
        <div>
          {/* FILTER TANGGAL (SAMA SEPERTI PENEBUSAN) */}
          <div className="btn-print-hide" style={{ marginBottom: '12px' }}>
            <DateFilterBar filterState={filterState} setFilterState={setFilterState} />
          </div>

          {/* SUMMARY CARDS PERIODE */}
          <div className="grid-3 btn-print-hide" style={{ marginBottom: '12px' }}>
            <div className="card">
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>PENEBUSAN PERIODE INI</div>
              <div style={{ fontSize: '20px', fontWeight: 800 }}>{totalPenebusanTon.toFixed(1)} Ton</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>Nilai: {formatRp(totalPenebusanVal)}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#b45309' }}>PENGELUARAN DO PERIODE INI</div>
              <div style={{ fontSize: '20px', fontWeight: 800 }}>{totalDOTon.toFixed(1)} Ton</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>{filteredDO.length} kali DO</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#15803d' }}>PENYALURAN KIOS PERIODE INI</div>
              <div style={{ fontSize: '20px', fontWeight: 800 }}>{totalSalurTon.toFixed(1)} Ton</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>
                Lunas: {formatRp(totalLunas)} | Tempo: {formatRp(totalTempo)}
              </div>
            </div>
          </div>

          {/* DETAIL TABLE PERIODE (PENEBUSAN / DO / PENYALURAN) */}
          {(activeReport === 'penebusan' || activeReport === 'do' || activeReport === 'penyaluran') && (
          <div className="table-container printable-document">
            <table className="data-table">
              <thead>
                {activeReport === 'penebusan' && (
                  <tr>
                    <th>Cabang</th><th>Tanggal</th><th>No. SPJB</th><th>Supplier</th><th>Pupuk</th><th>Qty (Ton)</th><th>Total Biaya</th>
                  </tr>
                )}
                {activeReport === 'do' && (
                  <tr>
                    <th>Cabang</th><th>Tanggal</th><th>No. DO</th><th>Pupuk</th><th>Qty (Ton)</th><th>Supir</th><th>Gudang Tujuan</th>
                  </tr>
                )}
                {activeReport === 'penyaluran' && (
                  <tr>
                    <th>Cabang</th><th>Tanggal</th><th>No. SJ</th><th>Kios Tujuan</th><th>Pupuk</th><th>Qty (Ton)</th><th>Total Tagihan</th><th>Pembayaran</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {activeReport === 'penebusan' && filteredPenebusan.map(item => (
                  <tr key={item.id}>
                    <td><span className={`badge ${item.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{item.branch}</span></td>
                    <td>{formatDateDisplay(item.date)}</td>
                    <td style={{ fontWeight: 700 }}>{item.spjbNo}</td>
                    <td>{item.supplierName}</td>
                    <td>{item.fertilizerName}</td>
                    <td style={{ fontWeight: 700 }}>{getTon(item).toFixed(1)} Ton</td>
                    <td>{formatRp(item.totalAmount)}</td>
                  </tr>
                ))}
                {activeReport === 'do' && filteredDO.map(item => (
                  <tr key={item.id}>
                    <td><span className={`badge ${item.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{item.branch}</span></td>
                    <td>{formatDateDisplay(item.date)}</td>
                    <td style={{ fontWeight: 700 }}>{item.doNo}</td>
                    <td>{item.fertilizerName}</td>
                    <td style={{ fontWeight: 700 }}>{getTon(item).toFixed(1)} Ton</td>
                    <td>{item.driverName} ({item.vehiclePlate})</td>
                    <td>{item.targetWarehouse}</td>
                  </tr>
                ))}
                {activeReport === 'penyaluran' && filteredPenyaluran.map(item => (
                  <tr key={item.id}>
                    <td><span className={`badge ${item.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{item.branch}</span></td>
                    <td>{formatDateDisplay(item.date)}</td>
                    <td style={{ fontWeight: 700 }}>{item.sjNo}</td>
                    <td>{item.kiosName}</td>
                    <td>{item.fertilizerName}</td>
                    <td style={{ fontWeight: 700 }}>{getTon(item).toFixed(1)} Ton</td>
                    <td>{formatRp(item.totalAmount)}</td>
                    <td>
                      <span className={`badge ${item.paymentStatus === 'Lunas' ? 'badge-success' : 'badge-warning'}`}>
                        {item.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
                {activeReport === 'penebusan' && filteredPenebusan.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data penebusan pada periode ini.</td></tr>
                )}
                {activeReport === 'do' && filteredDO.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data DO pada periode ini.</td></tr>
                )}
                {activeReport === 'penyaluran' && filteredPenyaluran.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data penyaluran pada periode ini.</td></tr>
                )}
              </tbody>
              {activeReport === 'penyaluran' && filteredPenyaluran.length > 0 && (
                <tfoot>
                  <tr style={{ fontWeight: 800, backgroundColor: '#f3f4f6' }}>
                    <td colSpan={5} style={{ padding: '8px 10px', textAlign: 'right' }}>TOTAL PERIODE:</td>
                    <td style={{ padding: '8px 10px' }}>{totalSalurTon.toFixed(1)} Ton</td>
                    <td style={{ padding: '8px 10px' }}>{formatRp(totalSalurVal)}</td>
                    <td style={{ padding: '8px 10px' }}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          )}

          {/* ─── TAB 5: REKAP PIUTANG & DEPOSIT KIOS ─── */}
          {activeReport === 'piutang' && (
            <div className="table-container printable-document">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cabang</th>
                    <th>Nama Kios</th>
                    <th className="text-center">Jml Kirim</th>
                    <th className="text-right">Total Ton</th>
                    <th className="text-right">Total Tagihan</th>
                    <th className="text-right">Sudah Dibayar</th>
                    <th className="text-right">Sisa Piutang</th>
                    <th className="text-right">Deposit Kios</th>
                    <th className="text-right">Netto Kurang</th>
                    <th className="text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {piutangPerKios.map((r) => (
                    <tr key={r.key}>
                      <td><span className={`badge ${r.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>{r.branch}</span></td>
                      <td style={{ fontWeight: 700 }}>{r.kiosName}</td>
                      <td className="text-center">{r.trxCount}x</td>
                      <td className="text-right">{r.totalTon.toFixed(2)} Ton</td>
                      <td className="text-right">{formatRp(r.totalTagihan)}</td>
                      <td className="text-right" style={{ color: '#15803d', fontWeight: 600 }}>{formatRp(r.totalTerbayar)}</td>
                      <td className="text-right" style={{ color: r.totalSisa > 0 ? '#dc2626' : '#15803d', fontWeight: 700 }}>{formatRp(r.totalSisa)}</td>
                      <td className="text-right" style={{ color: '#1d4ed8' }}>{formatRp(r.totalDeposit)}</td>
                      <td className="text-right" style={{ fontWeight: 800 }}>{formatRp(r.nettoKurang)}</td>
                      <td className="text-center">
                        <span className={`badge ${r.nettoKurang === 0 ? 'badge-success' : 'badge-warning'}`}>
                          {r.nettoKurang === 0 ? 'Lunas' : 'Tempo'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {piutangPerKios.length === 0 && (
                    <tr><td colSpan={10} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data piutang kios pada periode ini.</td></tr>
                  )}
                </tbody>
                {piutangPerKios.length > 0 && (
                  <tfoot>
                    <tr style={{ fontWeight: 800, backgroundColor: '#f3f4f6' }}>
                      <td colSpan={4} style={{ textAlign: 'right' }}>TOTAL PIUTANG PERIODE:</td>
                      <td className="text-right">{formatRp(piutangPerKios.reduce((s, r) => s + r.totalTagihan, 0))}</td>
                      <td className="text-right">{formatRp(piutangPerKios.reduce((s, r) => s + r.totalTerbayar, 0))}</td>
                      <td className="text-right" style={{ color: '#dc2626' }}>{formatRp(piutangPerKios.reduce((s, r) => s + r.totalSisa, 0))}</td>
                      <td className="text-right">{formatRp(piutangPerKios.reduce((s, r) => s + r.totalDeposit, 0))}</td>
                      <td className="text-right">{formatRp(piutangPerKios.reduce((s, r) => s + r.nettoKurang, 0))}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}

          {/* ─── TAB 6: REKAP KAS & LABA KOTOR ─── */}
          {activeReport === 'kas_laba' && (
            <div className="printable-document">
              <div className="grid-2" style={{ marginBottom: '12px' }}>
                <div className="card">
                  <div className="card-title">Ringkasan Penjualan, Penebusan & Margin Pupuk</div>
                  <table className="data-table">
                    <tbody>
                      <tr><td>Omzet Penjualan Kios</td><td className="text-right" style={{ fontWeight: 700 }}>{formatRp(totalSalurVal)}</td></tr>
                      <tr><td>Biaya Penebusan Supplier</td><td className="text-right" style={{ color: '#b45309', fontWeight: 700 }}>{formatRp(totalPenebusanVal)}</td></tr>
                      <tr style={{ backgroundColor: '#f0fdf4' }}>
                        <td style={{ fontWeight: 800 }}>Margin Kotor Pupuk</td>
                        <td className="text-right" style={{ fontWeight: 800, color: kasLabaSummary.marginPupuk >= 0 ? '#15803d' : '#dc2626' }}>
                          {formatRp(kasLabaSummary.marginPupuk)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="card">
                  <div className="card-title">Ringkasan Kas Angkutan & Kas Umum</div>
                  <table className="data-table">
                    <tbody>
                      <tr><td>Kas Angkutan (Masuk / Keluar)</td><td className="text-right">{formatRp(kasLabaSummary.kaMasuk)} / <span style={{ color: '#dc2626' }}>{formatRp(kasLabaSummary.kaKeluar)}</span></td></tr>
                      <tr><td>Saldo Kas Angkutan</td><td className="text-right" style={{ fontWeight: 700 }}>{formatRp(kasLabaSummary.saldoKasAngkutan)}</td></tr>
                      <tr><td>Kas Umum (Masuk / Keluar)</td><td className="text-right">{formatRp(kasLabaSummary.kuMasuk)} / <span style={{ color: '#dc2626' }}>{formatRp(kasLabaSummary.kuKeluar)}</span></td></tr>
                      <tr><td>Saldo Kas Umum</td><td className="text-right" style={{ fontWeight: 700 }}>{formatRp(kasLabaSummary.saldoKasUmum)}</td></tr>
                      <tr style={{ backgroundColor: '#eff6ff' }}>
                        <td style={{ fontWeight: 800 }}>Estimasi Total Saldo & Margin</td>
                        <td className="text-right" style={{ fontWeight: 800, color: '#1d4ed8' }}>{formatRp(kasLabaSummary.estimasiBersih)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-title">Rincian Pengeluaran Kas Angkutan Per Komponen Biaya</div>
                <div className="table-container" style={{ marginBottom: 0 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Uang Makan</th>
                        <th>Solar</th>
                        <th>Palang</th>
                        <th>Upah Sopir</th>
                        <th>Lembur</th>
                        <th>Kernet</th>
                        <th>Admin</th>
                        <th>Lain-lain</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.mealFee)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.solarFee)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.palangFee)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.driverWage)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.overtimeFee)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.helperFee)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.adminFee)}</td>
                        <td>{formatRp(kasLabaSummary.kaBreakdown.otherFee)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ─── TAB 6B: LAPORAN LABA RUGI ─── */}
          {activeReport === 'laba_rugi' && (
            <div className="printable-document">
              <div className="card" style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: '10px', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{companyTitle}</h3>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>LAPORAN LABA RUGI (PROFIT &amp; LOSS)</div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '12.5px', color: '#334155' }}>
                    <div>Cabang: <strong>{selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch}</strong></div>
                    <div>Tanggal Cetak: <strong>{formatDateDisplay(today)}</strong></div>
                  </div>
                </div>

                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9' }}>
                      <th>Uraian Akun / Pos</th>
                      <th className="text-right" style={{ width: '220px' }}>Nominal (Rp)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ backgroundColor: '#f8fafc', fontWeight: 800 }}>
                      <td colSpan={2}>A. PENDAPATAN</td>
                    </tr>
                    <tr>
                      <td style={{ paddingLeft: '24px' }}>Penjualan Pupuk ke Kios ({filteredPenyaluran.length} Transaksi)</td>
                      <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(totalSalurVal)}</td>
                    </tr>
                    <tr style={{ backgroundColor: '#eff6ff', fontWeight: 800 }}>
                      <td>Total Pendapatan</td>
                      <td className="text-right" style={{ color: '#1d4ed8', fontVariantNumeric: 'tabular-nums' }}>{formatRp(kasLabaSummary.totalPendapatan)}</td>
                    </tr>

                    <tr style={{ backgroundColor: '#f8fafc', fontWeight: 800 }}>
                      <td colSpan={2}>B. HARGA POKOK PENJUALAN (HPP / PENEBUSAN)</td>
                    </tr>
                    <tr>
                      <td style={{ paddingLeft: '24px' }}>Biaya Penebusan Pupuk Supplier ({filteredPenebusan.length} DO)</td>
                      <td className="text-right" style={{ color: '#b45309', fontVariantNumeric: 'tabular-nums' }}>({formatRp(totalPenebusanVal)})</td>
                    </tr>
                    <tr style={{ backgroundColor: '#f0fdf4', fontWeight: 800 }}>
                      <td>Laba Kotor Penjualan Pupuk</td>
                      <td className="text-right" style={{ color: kasLabaSummary.marginPupuk >= 0 ? '#15803d' : '#dc2626', fontVariantNumeric: 'tabular-nums' }}>
                        {formatRp(kasLabaSummary.marginPupuk)}
                      </td>
                    </tr>

                    <tr style={{ backgroundColor: '#f8fafc', fontWeight: 800 }}>
                      <td colSpan={2}>C. BEBAN OPERASIONAL</td>
                    </tr>
                    <tr>
                      <td style={{ paddingLeft: '24px' }}>Beban Operasional Kas Angkutan (Solar, Upah Sopir, Uang Makan, dll)</td>
                      <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(kasLabaSummary.kaKeluar)})</td>
                    </tr>
                    {kasLabaSummary.kuKeluarByCategory.map((catRow) => (
                      <tr key={catRow.category}>
                        <td style={{ paddingLeft: '24px' }}>Beban Kas Umum — {catRow.category}</td>
                        <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(catRow.amount)})</td>
                      </tr>
                    ))}
                    {kasLabaSummary.kuKeluarByCategory.length === 0 && (
                      <tr>
                        <td style={{ paddingLeft: '24px' }}>Beban Kas Umum</td>
                        <td className="text-right" style={{ color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>({formatRp(kasLabaSummary.kuKeluar)})</td>
                      </tr>
                    )}
                    <tr style={{ backgroundColor: '#fef2f2', fontWeight: 800 }}>
                      <td>Total Beban Operasional</td>
                      <td className="text-right" style={{ color: '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>({formatRp(kasLabaSummary.totalBebanOperasional)})</td>
                    </tr>

                    <tr style={{ backgroundColor: kasLabaSummary.labaRugiBersih >= 0 ? '#dcfce7' : '#fee2e2', fontWeight: 800, fontSize: '14px' }}>
                      <td>
                        D. {kasLabaSummary.labaRugiBersih >= 0 ? 'LABA BERSIH PERIODE' : 'RUGI BERSIH PERIODE'}
                        {kasLabaSummary.totalPendapatan > 0 && (
                          <span style={{ marginLeft: '8px', fontSize: '12px', fontWeight: 700, color: '#475569' }}>
                            (Margin: {((kasLabaSummary.labaRugiBersih / kasLabaSummary.totalPendapatan) * 100).toFixed(2)}%)
                          </span>
                        )}
                      </td>
                      <td
                        className="text-right"
                        style={{
                          color: kasLabaSummary.labaRugiBersih >= 0 ? '#166534' : '#b91c1c',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatRp(kasLabaSummary.labaRugiBersih)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* ANALISA HPP PRODUK & LABA / RUGI ANGKUTAN */}
              <div className="card">
                <div className="card-title">Analisa HPP Produk &amp; Kontrol Laba / Rugi Angkutan</div>
                <p style={{ fontSize: '12px', color: '#475569', margin: '0 0 10px 0' }}>
                  Membandingkan jatah biaya angkutan dari <strong>HPP Angkut / Ton</strong> di Daftar Produk (dikalikan {totalSalurTon.toLocaleString('id-ID', { maximumFractionDigits: 2 })} Ton terjual) dengan realisasi pengeluaran <strong>Kas Angkutan</strong>.
                </p>
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <tbody>
                    <tr>
                      <td>HPP Tebus Produk Terjual (Qty Terjual × Harga Beli)</td>
                      <td className="text-right" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatRp(kasLabaSummary.hppTebusTerjual)}</td>
                    </tr>
                    <tr>
                      <td>Plafon / Jatah Angkutan dari HPP Produk (Qty Terjual × HPP Angkut/Ton)</td>
                      <td className="text-right" style={{ fontWeight: 700, color: '#1d4ed8', fontVariantNumeric: 'tabular-nums' }}>{formatRp(kasLabaSummary.plafonAngkutanHpp)}</td>
                    </tr>
                    <tr style={{ backgroundColor: '#f8fafc', fontWeight: 800 }}>
                      <td>Total HPP Produk Terjual (Tebus + Jatah Angkutan)</td>
                      <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRp(kasLabaSummary.totalHppProduk)}</td>
                    </tr>
                    <tr>
                      <td>Realisasi Pengeluaran Kas Angkutan</td>
                      <td className="text-right" style={{ color: '#dc2626', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>({formatRp(kasLabaSummary.kaKeluar)})</td>
                    </tr>
                    <tr>
                      <td>Rata-rata Biaya Angkut Aktual / Ton vs Jatah HPP / Ton</td>
                      <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                        {formatRp(totalSalurTon > 0 ? kasLabaSummary.kaKeluar / totalSalurTon : 0)} / Ton vs {formatRp(totalSalurTon > 0 ? kasLabaSummary.plafonAngkutanHpp / totalSalurTon : 0)} / Ton
                      </td>
                    </tr>
                    <tr style={{ backgroundColor: kasLabaSummary.selisihAngkutan >= 0 ? '#dcfce7' : '#fee2e2', fontWeight: 800 }}>
                      <td>{kasLabaSummary.selisihAngkutan >= 0 ? 'LABA / HEMAT BIAYA ANGKUTAN' : 'RUGI / OVER-BUDGET BIAYA ANGKUTAN'}</td>
                      <td className="text-right" style={{ color: kasLabaSummary.selisihAngkutan >= 0 ? '#166534' : '#b91c1c', fontVariantNumeric: 'tabular-nums' }}>
                        {formatRp(kasLabaSummary.selisihAngkutan)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─── TAB 7: REKAP PER PRODUK ─── */}
          {activeReport === 'produk_kios' && (
            <div className="table-container printable-document">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Jenis Pupuk</th>
                    <th className="text-right">Penebusan (Ton)</th>
                    <th className="text-right">Nilai Penebusan</th>
                    <th className="text-right">Pengeluaran DO (Ton)</th>
                    <th className="text-right">Penyaluran Kios (Ton)</th>
                    <th className="text-right">Omzet Penyaluran</th>
                  </tr>
                </thead>
                <tbody>
                  {produkSummary.map((r) => (
                    <tr key={r.name}>
                      <td style={{ fontWeight: 700 }}>{r.name}</td>
                      <td className="text-right">{r.tebusTon.toFixed(2)} Ton</td>
                      <td className="text-right">{formatRp(r.tebusVal)}</td>
                      <td className="text-right">{r.doTon.toFixed(2)} Ton</td>
                      <td className="text-right" style={{ fontWeight: 700, color: '#15803d' }}>{r.salurTon.toFixed(2)} Ton</td>
                      <td className="text-right" style={{ fontWeight: 700 }}>{formatRp(r.salurVal)}</td>
                    </tr>
                  ))}
                  {produkSummary.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data produk pada periode ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ─── TAB 8: REKAP PERFORMA SOPIR / ARMADA ─── */}
          {activeReport === 'sopir' && (
            <div className="table-container printable-document">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nama Sopir</th>
                    <th>Armada / Nopol</th>
                    <th className="text-center">Pengambilan DO</th>
                    <th className="text-center">Pengiriman Kios</th>
                    <th className="text-right">Total Tonase Terkirim</th>
                    <th className="text-right">Nilai Barang Terkirim</th>
                    <th className="text-right">Total Biaya Kas Angkutan</th>
                  </tr>
                </thead>
                <tbody>
                  {sopirSummary.map((r) => (
                    <tr key={r.driverName}>
                      <td style={{ fontWeight: 700 }}>{r.driverName}</td>
                      <td>{r.plate}</td>
                      <td className="text-center">{r.doCount}x</td>
                      <td className="text-center">{r.salurCount}x</td>
                      <td className="text-right" style={{ fontWeight: 700, color: '#15803d' }}>{r.totalTon.toFixed(2)} Ton</td>
                      <td className="text-right">{formatRp(r.totalTagihan)}</td>
                      <td className="text-right" style={{ color: '#b45309', fontWeight: 600 }}>{formatRp(r.totalBiayaAngkut)}</td>
                    </tr>
                  ))}
                  {sopirSummary.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Tidak ada data aktivitas sopir pada periode ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
