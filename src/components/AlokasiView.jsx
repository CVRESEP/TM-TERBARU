import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import DateInputDdmmyyyy, { getTodayDdmmyyyy, isoToDdmmyyyy, parseDdmmyyyyToIso } from './DateInputDdmmyyyy';
import ExportMenuButton from './ExportMenuButton';
import SearchInput from './SearchInput';
import SearchableSelect from './SearchableSelect';
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from '../utils/exportHelper';
import { normalizeProductName } from '../utils/dataNormalizer';

const MAGETAN_KECAMATAN = ['Maospati', 'Barat', 'Karangrejo'];

function YearSearchSelect({ value, onChange, nearYears, allYearsRange, style }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 190 });
  const wrapperRef = useRef(null);
  const panelRef = useRef(null);

  const updatePos = () => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const width = Math.max(190, rect.width);
    const left = Math.min(rect.left, Math.max(8, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 240 && rect.top > 240;
    setMenuPos({
      top: openUpward ? Math.max(8, rect.top - 236) : rect.bottom + 4,
      left,
      width,
    });
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    updatePos();
    const handleOutside = (e) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target) &&
        (!panelRef.current || !panelRef.current.contains(e.target))
      ) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleReposition = () => updatePos();
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isOpen]);

  const cleanQ = query.trim();
  const options = cleanQ
    ? allYearsRange.filter((yr) => String(yr).includes(cleanQ))
    : nearYears;

  return (
    <div ref={wrapperRef} style={{ position: 'relative', minWidth: '120px', ...style }}>
      <button
        type="button"
        className="form-select"
        onClick={() => {
          setQuery('');
          if (!isOpen) updatePos();
          setIsOpen((prev) => !prev);
        }}
        style={{
          textAlign: 'left',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          backgroundColor: '#ffffff',
        }}
      >
        <span>{value}</span>
        <span style={{ fontSize: '10px', color: '#64748b' }}>{isOpen ? '▴' : '▾'}</span>
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.16)',
              zIndex: 99999,
              padding: '6px',
            }}
          >
            <input
              type="text"
              inputMode="numeric"
              className="form-input"
              placeholder="Ketik tahun (2010-2050)..."
              value={query}
              onChange={(e) => setQuery(e.target.value.replace(/\D/g, '').slice(0, 4))}
              autoFocus
              style={{ marginBottom: '6px', fontSize: '12.5px', padding: '5px 8px' }}
            />
            <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
              {options.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    onChange(yr);
                    setIsOpen(false);
                    setQuery('');
                  }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '6px 10px',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: Number(value) === yr ? 800 : 500,
                    backgroundColor: Number(value) === yr ? '#dcfce7' : 'transparent',
                    color: Number(value) === yr ? '#166534' : '#1f2937',
                  }}
                >
                  {yr}
                </button>
              ))}
              {options.length === 0 && (
                <div style={{ padding: '8px', fontSize: '12px', color: '#6b7280', textAlign: 'center' }}>
                  Tahun tidak ditemukan (2010–2050)
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function AlokasiView({
  selectedBranch,
  activeSubTab = 'alokasi',
  settings = {},
  fertilizers = [],
  kiosks = [],
  penyaluranList = [],
  currentUser = null,
  onSaveAllocations,
}) {
  const todayIso = new Date().toISOString().split('T')[0];
  const currentYear = new Date().getFullYear();
  const branch1 = settings.branch1Name || 'Magetan';
  const branch2 = settings.branch2Name || 'Sragen';
  const canDeleteHistory = ['owner', 'developer'].includes(
    String(currentUser?.role || '').trim().toLowerCase()
  );

  const allocationSheets = useMemo(() => {
    const raw = settings?.allocationSheets;
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }, [settings?.allocationSheets]);

  const allocationHistory = useMemo(
    () => (Array.isArray(settings?.allocationHistory) ? settings.allocationHistory : []),
    [settings?.allocationHistory]
  );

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
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [realisasiSearch, setRealisasiSearch] = useState('');
  const [collapsedKecamatans, setCollapsedKecamatans] = useState({});
  const [showRealisasiChart, setShowRealisasiChart] = useState(true);
  const [hoveredChartBar, setHoveredChartBar] = useState(null);
  const [isInputModalOpen, setIsInputModalOpen] = useState(false);
  const [isMarginModalOpen, setIsMarginModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyDeleteConfirm, setHistoryDeleteConfirm] = useState(null);
  const [editingRow, setEditingRow] = useState(null);

  // State Modal Input Alokasi / Realokasi (format matriks seperti spreadsheet)
  const [formYear, setFormYear] = useState(currentYear);
  const [formDate, setFormDate] = useState(() => getTodayDdmmyyyy('-'));
  const [formContractNo, setFormContractNo] = useState('');
  const [formBranch, setFormBranch] = useState(selectedBranch !== 'ALL' ? selectedBranch : branch1);
  const [formJenis, setFormJenis] = useState('Alokasi');
  const [modalRows, setModalRows] = useState([]);

  // State Modal Margin
  const [marginBranch, setMarginBranch] = useState(selectedBranch !== 'ALL' ? selectedBranch : branch1);
  const [marginDraft, setMarginDraft] = useState({});

  const visibleBranches = useMemo(
    () => (selectedBranch === 'ALL' ? [branch1, branch2] : [selectedBranch]),
    [selectedBranch, branch1, branch2]
  );

  const getFertilizerSortRank = (name) => {
    const n = String(name || '').trim().toLowerCase();
    if (n.includes('urea')) return 1;
    if (n.includes('phonska') || n.includes('npk')) return 2;
    if (n.includes('organik') || n.includes('pganik') || n.includes('petroganik')) return 3;
    if (/\bza\b/i.test(n) || n === 'za' || n.startsWith('za ') || n.endsWith(' za')) return 4;
    return 5;
  };

  const sortFertilizerNames = (names) =>
    [...names].sort((a, b) => {
      const rankDiff = getFertilizerSortRank(a) - getFertilizerSortRank(b);
      if (rankDiff !== 0) return rankDiff;
      return String(a).localeCompare(String(b), 'id');
    });

  const getProductsForBranch = (targetBr) => {
    const cleanTarget = String(targetBr || '').trim().toLowerCase();
    const otherBranch = cleanTarget === branch1.toLowerCase() ? branch2.toLowerCase() : branch1.toLowerCase();

    let list;
    if (!cleanTarget || cleanTarget === 'all') {
      list = fertilizers.filter((f) => f?.name);
    } else {
      const exactMatches = fertilizers.filter(
        (f) => f?.name && String(f.branch || '').trim().toLowerCase() === cleanTarget
      );
      if (exactMatches.length > 0) {
        list = exactMatches;
      } else {
        list = fertilizers.filter((f) => {
          if (!f?.name) return false;
          const fb = String(f.branch || '').trim().toLowerCase();
          if (fb && fb !== 'all' && fb !== cleanTarget) return false;
          return !String(f.name).toLowerCase().includes(otherBranch);
        });
      }
    }

    const unique = Array.from(new Set(list.map((f) => String(f.name).trim()).filter(Boolean)));
    return sortFertilizerNames(unique.length > 0 ? unique : ['UREA', 'PHONSKA', 'PGANIK', 'ZA']);
  };

  // Daftar kolom produk untuk cabang yang sedang aktif
  const productColumns = useMemo(() => {
    const unique = getProductsForBranch(selectedBranch);

    visibleBranches.forEach((br) => {
      const savedSheet = allocationSheets[`${selectedYear}_${br}`];
      if (savedSheet && Array.isArray(savedSheet.rows)) {
        savedSheet.rows.forEach((r) => {
          Object.keys(r.quantities || {}).forEach((pName) => {
            if (pName && !unique.includes(pName)) unique.push(pName);
          });
        });
      }
    });

    return sortFertilizerNames(unique);
  }, [fertilizers, selectedBranch, visibleBranches, allocationSheets, selectedYear, branch1, branch2]);

  const modalProductColumns = useMemo(
    () => getProductsForBranch(formBranch),
    [fertilizers, formBranch, branch1, branch2]
  );

  // Helper hitung margin otomatis dari master produk (Harga Jual - Harga Beli)
  const getAutoMargin = (pName) => {
    const cleanTarget = String(pName || '').trim().toLowerCase();
    const matched =
      fertilizers.find(
        (f) =>
          String(f.name || '').trim().toLowerCase() === cleanTarget &&
          (selectedBranch === 'ALL' || !f.branch || f.branch === 'ALL' || f.branch.toLowerCase() === selectedBranch.toLowerCase())
      ) ||
      fertilizers.find((f) => String(f.name || '').trim().toLowerCase() === cleanTarget);
    if (!matched) return 0;
    const sell = Number(matched.sellPrice ?? matched.priceSell ?? 0);
    const buy = Number(matched.buyPrice ?? matched.priceBuy ?? 0);
    return Math.max(0, sell - buy);
  };

  // Daftar baris & margin (read-only) untuk tabel utama
  const { rows, margins } = useMemo(() => {
    const list = [];
    const customMargins = {};

    visibleBranches.forEach((br) => {
      const saved = allocationSheets[`${selectedYear}_${br}`];
      if (saved && Array.isArray(saved.rows)) {
        saved.rows.forEach((r, idx) => {
          const jenis = r.jenis || 'Alokasi';
          if (filterJenis !== 'ALL' && jenis !== filterJenis) return;
          list.push({
            id: r.id || `ROW-${br}-${idx}`,
            year: Number(r.year || saved.year || selectedYear),
            date: r.date || '',
            contractNo: r.contractNo || '',
            branch: br,
            kecamatan: r.kecamatan || '-',
            jenis,
            quantities: { ...(r.quantities || {}) },
          });
        });
        Object.entries(saved.margins || {}).forEach(([pName, val]) => {
          const num = Number(val);
          if (customMargins[pName] === undefined && Number.isFinite(num) && num > 0) {
            customMargins[pName] = num;
          }
        });
      }
    });

    const mergedMargins = {};
    productColumns.forEach((pName) => {
      const autoVal = getAutoMargin(pName);
      mergedMargins[pName] = customMargins[pName] !== undefined ? customMargins[pName] : autoVal;
    });

    return { rows: list, margins: mergedMargins };
  }, [visibleBranches, allocationSheets, selectedYear, filterJenis, productColumns, fertilizers, selectedBranch]);

  const filteredHistory = useMemo(() => {
    return allocationHistory.filter((h) => {
      const matchYear = !h.year || Number(h.year) === Number(selectedYear);
      const matchBr =
        selectedBranch === 'ALL' ||
        !h.branch ||
        h.branch === 'Semua Cabang' ||
        String(h.branch).toLowerCase() === selectedBranch.toLowerCase();
      return matchYear && matchBr;
    });
  }, [allocationHistory, selectedYear, selectedBranch]);

  const computed = useMemo(() => {
    const rowTotals = rows.map((r) =>
      productColumns.reduce((sum, p) => sum + (Number(r.quantities?.[p]) || 0), 0)
    );

    const colTotals = {};
    const colGrandTotals = {};
    let totalAlokasiAll = 0;
    let grandTotalMarginAll = 0;

    productColumns.forEach((p) => {
      const colSum = rows.reduce((sum, r) => sum + (Number(r.quantities?.[p]) || 0), 0);
      const marginVal = Number(margins?.[p]) || 0;
      const grandVal = colSum * marginVal;
      colTotals[p] = colSum;
      colGrandTotals[p] = grandVal;
      totalAlokasiAll += colSum;
      grandTotalMarginAll += grandVal;
    });

    const totalByBranch = {};
    visibleBranches.forEach((br) => {
      totalByBranch[br] = rows
        .filter((r) => String(r.branch || '').toLowerCase() === br.toLowerCase())
        .reduce(
          (sum, r) => sum + productColumns.reduce((s, p) => s + (Number(r.quantities?.[p]) || 0), 0),
          0
        );
    });

    return { rowTotals, colTotals, colGrandTotals, totalAlokasiAll, grandTotalMarginAll, totalByBranch };
  }, [rows, margins, productColumns, visibleBranches]);

  const realisasiPenyaluran = useMemo(() => {
    const yrStr = String(selectedYear);
    return penyaluranList
      .filter((s) => {
        if (!s?.date || !String(s.date).startsWith(yrStr)) return false;
        if (selectedBranch === 'ALL') return true;
        const sb = String(s.branch || '').trim().toLowerCase();
        return !sb || sb === selectedBranch.toLowerCase();
      })
      .reduce((sum, s) => sum + Number(s.qtyTon || s.qty || 0), 0);
  }, [penyaluranList, selectedYear, selectedBranch]);

  const realisasiMatrix = useMemo(() => {
    const yrStr = String(selectedYear);
    const qSearch = realisasiSearch.trim().toLowerCase();

    const makeMatchColForCols = (targetCols) => (rawFertName) => {
      const cleanRaw = String(rawFertName || '').trim().toLowerCase();
      const exact = targetCols.find((c) => String(c).trim().toLowerCase() === cleanRaw);
      if (exact) return exact;
      const normRaw = String(normalizeProductName(rawFertName || '', '') || '').trim().toLowerCase();
      const normMatch = targetCols.find(
        (c) => String(normalizeProductName(c, '') || '').trim().toLowerCase() === normRaw
      );
      if (normMatch) return normMatch;
      const itemRank = getFertilizerSortRank(rawFertName);
      if (itemRank <= 4) {
        const rankMatch = targetCols.find((c) => getFertilizerSortRank(c) === itemRank);
        if (rankMatch) return rankMatch;
      }
      return targetCols[0];
    };

    const buildBranchMatrix = (branchName) => {
      const brLower = String(branchName || '').trim().toLowerCase();
      const brCols = getProductsForBranch(branchName);
      const savedSheet = allocationSheets[`${selectedYear}_${branchName}`];
      if (savedSheet && Array.isArray(savedSheet.rows)) {
        savedSheet.rows.forEach((r) => {
          Object.keys(r.quantities || {}).forEach((pName) => {
            if (pName && !brCols.includes(pName)) brCols.push(pName);
          });
        });
      }
      const cols = sortFertilizerNames(brCols.length > 0 ? brCols : ['UREA', 'PHONSKA', 'PGANIK', 'ZA']);
      const matchCol = makeMatchColForCols(cols);

      const makeEmptyCols = () => {
        const obj = {};
        cols.forEach((c) => { obj[c] = 0; });
        return obj;
      };

      const kecGroupMap = new Map();
      const ensureGroup = (kecName) => {
        const cleanKec = kecName && kecName !== '-' ? String(kecName).trim() : 'Belum Terpetakan';
        const gKey = `${brLower}__${cleanKec.toLowerCase()}`;
        if (!kecGroupMap.has(gKey)) {
          kecGroupMap.set(gKey, {
            key: gKey,
            branch: branchName,
            kecamatan: cleanKec,
            kiosRows: [],
            colTotals: makeEmptyCols(),
            total: 0,
            alokasiColTotals: makeEmptyCols(),
            alokasiTotal: 0,
          });
        }
        return kecGroupMap.get(gKey);
      };

      // 1. Seed dari Alokasi cabang ini
      rows
        .filter((r) => String(r.branch || '').trim().toLowerCase() === brLower)
        .forEach((r) => {
          const grp = ensureGroup(r.kecamatan);
          Object.entries(r.quantities || {}).forEach(([pName, val]) => {
            const qty = Number(val) || 0;
            if (qty === 0) return;
            const targetCol = matchCol(pName);
            if (targetCol) {
              grp.alokasiColTotals[targetCol] = (grp.alokasiColTotals[targetCol] || 0) + qty;
            }
            grp.alokasiTotal += qty;
          });
        });

      // 2. Agregasi Realisasi per Kios pada cabang ini
      const kiosMap = new Map();
      penyaluranList
        .filter((s) => {
          if (!s?.date || !String(s.date).startsWith(yrStr)) return false;
          const sb = String(s.branch || '').trim().toLowerCase();
          return sb === brLower;
        })
        .forEach((s) => {
          const qty = Number(s.qtyTon || s.qty || 0);
          if (qty <= 0) return;
          const matchedKios = (kiosks || []).find(
            (k) =>
              (s.kiosId && k.id === s.kiosId) ||
              (s.kiosName && String(k.name || '').trim().toLowerCase() === String(s.kiosName).trim().toLowerCase())
          );
          const kName = matchedKios?.name || s.kiosName || 'Kios Lainnya';
          const kKey = `${brLower}__${matchedKios?.id || kName.toLowerCase()}`;
          if (!kiosMap.has(kKey)) {
            kiosMap.set(kKey, {
              key: kKey,
              kiosName: kName,
              branch: branchName,
              kecamatan: matchedKios?.district || '-',
              quantities: makeEmptyCols(),
              total: 0,
            });
          }
          const entry = kiosMap.get(kKey);
          const targetCol = matchCol(s.fertilizerName || s.namaProduk || '');
          if (targetCol) {
            entry.quantities[targetCol] = (entry.quantities[targetCol] || 0) + qty;
          }
          entry.total += qty;
        });

      Array.from(kiosMap.values())
        .sort((a, b) => String(a.kiosName).localeCompare(String(b.kiosName), 'id'))
        .forEach((r) => {
          const grp = ensureGroup(r.kecamatan);
          grp.kiosRows.push(r);
        });

      const groups = [];
      const filteredKiosRows = [];
      const colTotals = makeEmptyCols();
      const alokasiColTotals = makeEmptyCols();
      let grandTotal = 0;
      let grandAlokasiTotal = 0;

      Array.from(kecGroupMap.values())
        .sort((a, b) => String(a.kecamatan).localeCompare(String(b.kecamatan), 'id'))
        .forEach((grp) => {
          const kecMatches =
            !qSearch ||
            grp.kecamatan.toLowerCase().includes(qSearch) ||
            branchName.toLowerCase().includes(qSearch);
          const visibleKios = kecMatches
            ? grp.kiosRows
            : grp.kiosRows.filter((r) => r.kiosName.toLowerCase().includes(qSearch));

          if (qSearch && !kecMatches && visibleKios.length === 0) return;

          const grpColTotals = makeEmptyCols();
          let grpTotal = 0;
          visibleKios.forEach((r) => {
            cols.forEach((c) => {
              const v = Number(r.quantities[c]) || 0;
              grpColTotals[c] += v;
              colTotals[c] += v;
            });
            grpTotal += r.total;
            grandTotal += r.total;
            filteredKiosRows.push(r);
          });

          cols.forEach((c) => {
            alokasiColTotals[c] += Number(grp.alokasiColTotals[c]) || 0;
          });
          grandAlokasiTotal += grp.alokasiTotal;

          groups.push({
            ...grp,
            kiosRows: visibleKios,
            colTotals: grpColTotals,
            total: grpTotal,
          });
        });

      return {
        branch: branchName,
        cols,
        rows: filteredKiosRows,
        groups,
        colTotals,
        grandTotal,
        alokasiColTotals,
        grandAlokasiTotal,
      };
    };

    const branchMatrices = visibleBranches.map((br) => buildBranchMatrix(br));

    // Gabungan untuk grafik & ekspor
    const cols = productColumns.length > 0 ? productColumns : ['UREA', 'PHONSKA', 'PGANIK', 'ZA'];
    const matchGlobalCol = makeMatchColForCols(cols);
    const colTotals = {};
    const alokasiColTotals = {};
    cols.forEach((c) => {
      colTotals[c] = 0;
      alokasiColTotals[c] = 0;
    });
    const allRows = [];
    const allGroups = [];
    let grandTotal = 0;
    let grandAlokasiTotal = 0;

    branchMatrices.forEach((bm) => {
      bm.cols.forEach((c) => {
        const target = matchGlobalCol(c);
        if (target) {
          colTotals[target] = (colTotals[target] || 0) + (bm.colTotals[c] || 0);
          alokasiColTotals[target] = (alokasiColTotals[target] || 0) + (bm.alokasiColTotals[c] || 0);
        }
      });
      allRows.push(...bm.rows);
      allGroups.push(...bm.groups);
      grandTotal += bm.grandTotal;
      grandAlokasiTotal += bm.grandAlokasiTotal;
    });

    return {
      branchMatrices,
      cols,
      rows: allRows,
      groups: allGroups,
      colTotals,
      grandTotal,
      alokasiColTotals,
      grandAlokasiTotal,
    };
  }, [penyaluranList, kiosks, rows, productColumns, visibleBranches, allocationSheets, fertilizers, selectedYear, realisasiSearch]);

  const createHistoryEntry = ({ action, year, branch, date, contractNo, kecamatan, jenis, details }) => ({
    id: `ALOKLOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    user: currentUser?.name || currentUser?.username || 'Sistem',
    action,
    year,
    branch,
    date: date || '',
    contractNo: contractNo || '-',
    kecamatan: kecamatan || '-',
    jenis: jenis || 'Alokasi',
    details,
  });

  const buildDefaultModalRows = (br) => {
    const isMagetan = String(br || '').trim().toLowerCase() === 'magetan' || String(br || '').trim().toLowerCase() === String(branch1 || '').trim().toLowerCase();
    if (isMagetan) {
      return MAGETAN_KECAMATAN.map((kec, idx) => ({
        id: `MROW-${Date.now()}-${idx}`,
        kecamatan: kec,
        quantities: {},
      }));
    }
    return [{ id: `MROW-${Date.now()}-0`, kecamatan: '', quantities: {} }];
  };

  const openAddModal = () => {
    const initBr = selectedBranch !== 'ALL' ? selectedBranch : branch1;
    setEditingRow(null);
    setFormYear(selectedYear);
    setFormDate(getTodayDdmmyyyy('-'));
    setFormContractNo('');
    setFormBranch(initBr);
    setFormJenis(filterJenis !== 'ALL' ? filterJenis : 'Alokasi');
    setModalRows(buildDefaultModalRows(initBr));
    setIsInputModalOpen(true);
  };

  const openEditModal = (row) => {
    setEditingRow(row);
    setFormYear(Number(row.year) || selectedYear);
    setFormDate(row.date ? isoToDdmmyyyy(row.date, '-') : getTodayDdmmyyyy('-'));
    setFormContractNo(row.contractNo || '');
    setFormBranch(row.branch || branch1);
    setFormJenis(row.jenis || 'Alokasi');
    const qObj = {};
    productColumns.forEach((p) => {
      if (row.quantities?.[p] !== undefined && row.quantities?.[p] !== '') {
        qObj[p] = String(row.quantities[p]);
      }
    });
    setModalRows([
      {
        id: row.id || `MROW-${Date.now()}`,
        kecamatan: row.kecamatan === '-' ? '' : row.kecamatan || '',
        quantities: qObj,
      },
    ]);
    setIsInputModalOpen(true);
  };

  const handleSaveRowModal = (e) => {
    e.preventDefault();
    const targetYr = Number(formYear) || selectedYear;
    const isoDate = parseDdmmyyyyToIso(formDate) || todayIso;
    const cleanContract = formContractNo.trim();

    const preparedRows = modalRows
      .filter((mr) => String(mr.kecamatan || '').trim() !== '')
      .map((mr, idx) => {
        const cleanQty = {};
        let rowSum = 0;
        modalProductColumns.forEach((p) => {
          const n = Number(mr.quantities?.[p]);
          if (Number.isFinite(n) && n > 0) {
            cleanQty[p] = n;
            rowSum += n;
          }
        });
        return {
          record: {
            id: editingRow?.id || `ROW-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            year: targetYr,
            date: isoDate,
            contractNo: cleanContract,
            kecamatan: String(mr.kecamatan || '').trim(),
            jenis: formJenis,
            quantities: cleanQty,
          },
          rowSum,
        };
      })
      .filter((entry) => editingRow || entry.rowSum > 0);

    if (preparedRows.length === 0) return;

    const nextSheets = { ...allocationSheets };
    const nowIso = new Date().toISOString();

    if (editingRow) {
      const oldYr = Number(editingRow.year || selectedYear);
      const oldBr = editingRow.branch || formBranch;
      if (oldYr !== targetYr || oldBr !== formBranch) {
        const oldKey = `${oldYr}_${oldBr}`;
        const oldSheet = nextSheets[oldKey];
        if (oldSheet && Array.isArray(oldSheet.rows)) {
          nextSheets[oldKey] = {
            ...oldSheet,
            rows: oldSheet.rows.filter((r) => r.id !== editingRow.id),
            updatedAt: nowIso,
          };
        }
      }
    }

    const targetKey = `${targetYr}_${formBranch}`;
    const targetSheet = nextSheets[targetKey] || {
      year: targetYr,
      branch: formBranch,
      rows: [],
      margins: {},
    };
    let updatedRows = Array.isArray(targetSheet.rows) ? [...targetSheet.rows] : [];

    let totalSavedTon = 0;
    const summaryParts = [];

    preparedRows.forEach(({ record, rowSum }) => {
      totalSavedTon += rowSum;
      summaryParts.push(`${record.kecamatan}: ${rowSum.toLocaleString('id-ID')} Ton`);
      const existIdx = editingRow ? updatedRows.findIndex((r) => r.id === editingRow.id) : -1;
      if (existIdx >= 0) {
        updatedRows[existIdx] = record;
      } else {
        updatedRows.push(record);
      }
    });

    nextSheets[targetKey] = {
      ...targetSheet,
      year: targetYr,
      branch: formBranch,
      rows: updatedRows,
      updatedAt: nowIso,
    };

    const actionLabel = editingRow ? `Ubah ${formJenis}` : `Tambah ${formJenis}`;
    const historyEntry = createHistoryEntry({
      action: actionLabel,
      year: targetYr,
      branch: formBranch,
      date: isoDate,
      contractNo: cleanContract,
      kecamatan: preparedRows.map((p) => p.record.kecamatan).join(', '),
      jenis: formJenis,
      details: `${summaryParts.join(' | ')} (Total: ${totalSavedTon.toLocaleString('id-ID')} Ton)`,
    });
    const nextHistory = [historyEntry, ...allocationHistory].slice(0, 300);

    setSelectedYear(targetYr);
    onSaveAllocations(
      nextSheets,
      `${actionLabel} ${formBranch} (${targetYr})`,
      { year: targetYr, branch: formBranch, totalTon: totalSavedTon },
      nextHistory
    );
    setIsInputModalOpen(false);
  };

  const handleDeleteRow = (row) => {
    const targetYr = Number(row.year || selectedYear);
    const key = `${targetYr}_${row.branch}`;
    const sheet = allocationSheets[key];
    if (!sheet || !Array.isArray(sheet.rows)) return;

    const deletedTotal = productColumns.reduce((s, p) => s + (Number(row.quantities?.[p]) || 0), 0);
    const nextSheets = {
      ...allocationSheets,
      [key]: {
        ...sheet,
        rows: sheet.rows.filter((r) => r.id !== row.id),
        updatedAt: new Date().toISOString(),
      },
    };

    const historyEntry = createHistoryEntry({
      action: `Hapus ${row.jenis || 'Alokasi'}`,
      year: targetYr,
      branch: row.branch,
      date: row.date,
      contractNo: row.contractNo,
      kecamatan: row.kecamatan,
      jenis: row.jenis || 'Alokasi',
      details: `Dihapus (Total sebelumnya: ${deletedTotal.toLocaleString('id-ID')} Ton)`,
    });
    const nextHistory = [historyEntry, ...allocationHistory].slice(0, 300);

    onSaveAllocations(
      nextSheets,
      `Hapus ${row.jenis || 'Alokasi'} ${row.kecamatan} (${row.branch})`,
      { year: targetYr, branch: row.branch, totalTon: 0 },
      nextHistory
    );
  };

  const handleDeleteHistoryItem = (historyItem) => {
    if (!canDeleteHistory || !historyItem?.id) return;
    setHistoryDeleteConfirm({
      mode: 'single',
      item: historyItem,
      title: 'Konfirmasi Hapus Riwayat',
      message: `Yakin ingin menghapus riwayat "${historyItem.action}" (${historyItem.branch} - Tahun ${historyItem.year})?`,
    });
  };

  const handleClearFilteredHistory = () => {
    if (!canDeleteHistory || filteredHistory.length === 0) return;
    setHistoryDeleteConfirm({
      mode: 'all',
      count: filteredHistory.length,
      title: 'Konfirmasi Hapus Semua Riwayat',
      message: `Yakin ingin menghapus ${filteredHistory.length} riwayat perubahan alokasi untuk ${activeBranchTitle} (Tahun ${selectedYear})?`,
    });
  };

  const confirmDeleteHistory = () => {
    if (!canDeleteHistory || !historyDeleteConfirm) return;
    if (historyDeleteConfirm.mode === 'single' && historyDeleteConfirm.item?.id) {
      const target = historyDeleteConfirm.item;
      const nextHistory = allocationHistory.filter((h) => h.id !== target.id);
      onSaveAllocations(
        allocationSheets,
        `Hapus Riwayat Alokasi (${target.branch} ${target.year})`,
        null,
        nextHistory
      );
    } else if (historyDeleteConfirm.mode === 'all') {
      const filteredIds = new Set(filteredHistory.map((h) => h.id));
      const nextHistory = allocationHistory.filter((h) => !filteredIds.has(h.id));
      onSaveAllocations(
        allocationSheets,
        `Hapus Semua Riwayat Alokasi (${activeBranchTitle} ${selectedYear})`,
        null,
        nextHistory
      );
    }
    setHistoryDeleteConfirm(null);
  };

  const openMarginModal = () => {
    const targetBr = selectedBranch !== 'ALL' ? selectedBranch : branch1;
    setMarginBranch(targetBr);
    const draft = {};
    productColumns.forEach((p) => {
      draft[p] = String(margins[p] ?? 0);
    });
    setMarginDraft(draft);
    setIsMarginModalOpen(true);
  };

  const handleSaveMargins = (e) => {
    e.preventDefault();
    const cleanMargins = {};
    const detailParts = [];
    productColumns.forEach((p) => {
      const m = Number(marginDraft[p]);
      if (Number.isFinite(m) && m >= 0) {
        cleanMargins[p] = m;
        detailParts.push(`${p}: Rp ${m.toLocaleString('id-ID')}`);
      }
    });

    const nextSheets = { ...allocationSheets };
    const nowIso = new Date().toISOString();
    const branchesToUpdate = selectedBranch === 'ALL' ? [branch1, branch2] : [marginBranch];

    branchesToUpdate.forEach((br) => {
      const key = `${selectedYear}_${br}`;
      const existing = nextSheets[key] || { year: Number(selectedYear), branch: br, rows: [], margins: {} };
      nextSheets[key] = {
        ...existing,
        year: Number(selectedYear),
        branch: br,
        margins: { ...(existing.margins || {}), ...cleanMargins },
        updatedAt: nowIso,
      };
    });

    const branchLabel = selectedBranch === 'ALL' ? 'Semua Cabang' : marginBranch;
    const historyEntry = createHistoryEntry({
      action: 'Update Margin',
      year: selectedYear,
      branch: branchLabel,
      date: todayIso,
      contractNo: '-',
      kecamatan: '-',
      jenis: 'Margin',
      details: detailParts.join(', '),
    });
    const nextHistory = [historyEntry, ...allocationHistory].slice(0, 300);

    onSaveAllocations(
      nextSheets,
      `Update Margin Alokasi Tahun ${selectedYear}`,
      { year: selectedYear, branch: branchLabel, totalTon: computed.totalAlokasiAll },
      nextHistory
    );
    setIsMarginModalOpen(false);
  };

  const buildExportRows = () => {
    const exportRows = rows.map((r, idx) => {
      const obj = {
        TAHUN: r.year,
        TANGGAL: r.date ? isoToDdmmyyyy(r.date, '-') : '-',
        'NO. KONTRAK': r.contractNo || '-',
        JENIS: r.jenis || 'Alokasi',
        KABUPATEN: r.branch || '-',
        KECAMATAN: r.kecamatan || '-',
      };
      productColumns.forEach((p) => {
        obj[p] = Number(r.quantities?.[p]) || 0;
      });
      obj.TOTAL = computed.rowTotals[idx] || 0;
      return obj;
    });

    const totalRow = { TAHUN: '', TANGGAL: '', 'NO. KONTRAK': '', JENIS: '', KABUPATEN: '', KECAMATAN: 'Total (Ton)' };
    productColumns.forEach((p) => {
      totalRow[p] = computed.colTotals[p] || 0;
    });
    totalRow.TOTAL = computed.totalAlokasiAll;

    const marginRow = { TAHUN: 'Margin / Ton', TANGGAL: '', 'NO. KONTRAK': '', JENIS: '', KABUPATEN: '', KECAMATAN: '' };
    productColumns.forEach((p) => {
      marginRow[p] = margins[p] || 0;
    });
    marginRow.TOTAL = '';

    const grandRow = { TAHUN: 'Grand Total', TANGGAL: '', 'NO. KONTRAK': '', JENIS: '', KABUPATEN: '', KECAMATAN: '' };
    productColumns.forEach((p) => {
      grandRow[p] = computed.colGrandTotals[p] || 0;
    });
    grandRow.TOTAL = computed.grandTotalMarginAll;

    exportRows.push(totalRow);
    exportRows.push(marginRow);
    exportRows.push(grandRow);
    return exportRows;
  };

  const alokasiFileName = `Alokasi_${selectedBranch}_${selectedYear}`;
  const handleExportCsv = () => exportRowsToCsv(buildExportRows(), alokasiFileName);
  const handleExportExcel = () => exportRowsToExcel(buildExportRows(), alokasiFileName, alokasiFileName);
  const handleExportPdf = () =>
    exportRowsToPdf({
      rows: buildExportRows(),
      title: `Data Alokasi Pupuk — ${selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch} (${selectedYear})`,
      subtitle: `Total Alokasi: ${formatNum(computed.totalAlokasiAll)} Ton | Grand Total Margin: Rp ${formatNum(computed.grandTotalMarginAll)}`,
      fileName: alokasiFileName,
      orientation: 'landscape',
    });

  const formatNum = (val) => Number(val || 0).toLocaleString('id-ID', { maximumFractionDigits: 4 });
  const serapanPct = computed.totalAlokasiAll > 0 ? (realisasiPenyaluran / computed.totalAlokasiAll) * 100 : 0;
  const activeBranchTitle = selectedBranch === 'ALL' ? 'Semua Cabang' : selectedBranch;

  return (
    <div>
      {/* HEADER RINGKAS */}
      <div className="page-header-box" style={{ gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 420px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', minWidth: 0 }}>
          <div className="summary-stat-item" style={{ borderLeft: '3px solid #1d4ed8', paddingLeft: '10px' }}>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Total Alokasi {activeBranchTitle} ({selectedYear})</div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: '#1d4ed8' }}>{formatNum(computed.totalAlokasiAll)} Ton</div>
            <div style={{ fontSize: '10.5px', color: '#64748b' }}>
              {selectedBranch === 'ALL'
                ? `${branch1}: ${formatNum(computed.totalByBranch[branch1])} | ${branch2}: ${formatNum(computed.totalByBranch[branch2])}`
                : `${rows.length} Baris Kecamatan`}
            </div>
          </div>
          <div className="summary-stat-item" style={{ borderLeft: '3px solid #15803d', paddingLeft: '10px' }}>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Realisasi Penyaluran ({selectedYear})</div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: '#15803d' }}>{formatNum(realisasiPenyaluran)} Ton</div>
            <div style={{ fontSize: '10.5px', color: '#64748b' }}>Serapan: {serapanPct.toFixed(1)}%</div>
          </div>
          <div className="summary-stat-item" style={{ borderLeft: '3px solid #b45309', paddingLeft: '10px' }}>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Sisa Kuota Alokasi ({selectedYear})</div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: computed.totalAlokasiAll - realisasiPenyaluran < 0 ? '#dc2626' : '#b45309' }}>
              {formatNum(computed.totalAlokasiAll - realisasiPenyaluran)} Ton
            </div>
            <div style={{ fontSize: '10.5px', color: '#64748b' }}>Alokasi - Penyaluran</div>
          </div>
        </div>

        <div style={{ flex: '1 1 320px', textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
          <div>
            <h2 className="page-title" style={{ margin: 0 }}>
              {activeSubTab === 'realisasi' ? `Realisasi Alokasi (${activeBranchTitle})` : `Alokasi Pupuk (${activeBranchTitle})`}
            </h2>
            <p className="page-desc" style={{ margin: '2px 0 0 0' }}>
              {activeSubTab === 'realisasi'
                ? 'Perbandingan kuota alokasi dengan realisasi penyaluran.'
                : 'Data alokasi & realokasi pupuk tahunan per kecamatan.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {activeSubTab === 'alokasi' ? (
              <>
                <button type="button" className="btn-secondary" onClick={() => setIsHistoryModalOpen(true)}>
                  Riwayat ({filteredHistory.length})
                </button>
                <ExportMenuButton
                  label="Eksport"
                  onExportCsv={handleExportCsv}
                  onExportExcel={handleExportExcel}
                  onExportPdf={handleExportPdf}
                />
                <button type="button" className="btn-primary" onClick={openAddModal}>+ Tambah Data</button>
              </>
            ) : (
              <ExportMenuButton
                label="Export Realisasi"
                onExportCsv={() => {
                  const fmtExp = (real, alok) => {
                    if (alok > 0) {
                      const diffPct = ((real - alok) / alok) * 100;
                      const sign = diffPct > 0 ? '+' : '';
                      return `${Number(real.toFixed(4))}/${Number(alok.toFixed(4))} (${sign}${Number(diffPct.toFixed(1))}%)`;
                    }
                    return `${Number(real.toFixed(4))}/0 (-)`;
                  };
                  const exp = [];
                  realisasiMatrix.groups.forEach((grp) => {
                    const gObj = { KECAMATAN: `${grp.kecamatan} (${grp.branch})`, KIOS: `SUBTOTAL (${grp.kiosRows.length} Kios)` };
                    realisasiMatrix.cols.forEach((c) => {
                      gObj[c] = fmtExp(grp.colTotals[c] || 0, grp.alokasiColTotals[c] || 0);
                    });
                    gObj.TOTAL = fmtExp(grp.total, grp.alokasiTotal);
                    exp.push(gObj);
                    grp.kiosRows.forEach((r) => {
                      const obj = { KECAMATAN: grp.kecamatan, KIOS: r.kiosName };
                      realisasiMatrix.cols.forEach((c) => {
                        obj[c] = Number((r.quantities[c] || 0).toFixed(4));
                      });
                      obj.TOTAL = Number(r.total.toFixed(4));
                      exp.push(obj);
                    });
                  });
                  const totObj = { KECAMATAN: '', KIOS: 'TOTAL KESELURUHAN' };
                  realisasiMatrix.cols.forEach((c) => {
                    totObj[c] = fmtExp(realisasiMatrix.colTotals[c] || 0, realisasiMatrix.alokasiColTotals[c] || 0);
                  });
                  totObj.TOTAL = fmtExp(realisasiMatrix.grandTotal, realisasiMatrix.grandAlokasiTotal);
                  exp.push(totObj);
                  exportRowsToCsv(exp, `Realisasi_Kios_${selectedBranch}_${selectedYear}`);
                }}
                onExportExcel={() => {
                  const fmtExp = (real, alok) => {
                    if (alok > 0) {
                      const diffPct = ((real - alok) / alok) * 100;
                      const sign = diffPct > 0 ? '+' : '';
                      return `${Number(real.toFixed(4))}/${Number(alok.toFixed(4))} (${sign}${Number(diffPct.toFixed(1))}%)`;
                    }
                    return `${Number(real.toFixed(4))}/0 (-)`;
                  };
                  const exp = [];
                  realisasiMatrix.groups.forEach((grp) => {
                    const gObj = { KECAMATAN: `${grp.kecamatan} (${grp.branch})`, KIOS: `SUBTOTAL (${grp.kiosRows.length} Kios)` };
                    realisasiMatrix.cols.forEach((c) => {
                      gObj[c] = fmtExp(grp.colTotals[c] || 0, grp.alokasiColTotals[c] || 0);
                    });
                    gObj.TOTAL = fmtExp(grp.total, grp.alokasiTotal);
                    exp.push(gObj);
                    grp.kiosRows.forEach((r) => {
                      const obj = { KECAMATAN: grp.kecamatan, KIOS: r.kiosName };
                      realisasiMatrix.cols.forEach((c) => {
                        obj[c] = Number((r.quantities[c] || 0).toFixed(4));
                      });
                      obj.TOTAL = Number(r.total.toFixed(4));
                      exp.push(obj);
                    });
                  });
                  const totObj = { KECAMATAN: '', KIOS: 'TOTAL KESELURUHAN' };
                  realisasiMatrix.cols.forEach((c) => {
                    totObj[c] = fmtExp(realisasiMatrix.colTotals[c] || 0, realisasiMatrix.alokasiColTotals[c] || 0);
                  });
                  totObj.TOTAL = fmtExp(realisasiMatrix.grandTotal, realisasiMatrix.grandAlokasiTotal);
                  exp.push(totObj);
                  exportRowsToExcel(exp, `Realisasi_${selectedYear}`, `Realisasi_Kios_${selectedBranch}_${selectedYear}`);
                }}
                onExportPdf={() => {
                  const fmtExp = (real, alok) => {
                    if (alok > 0) {
                      const diffPct = ((real - alok) / alok) * 100;
                      const sign = diffPct > 0 ? '+' : '';
                      return `${Number(real.toFixed(4))}/${Number(alok.toFixed(4))} (${sign}${Number(diffPct.toFixed(1))}%)`;
                    }
                    return `${Number(real.toFixed(4))}/0 (-)`;
                  };
                  const exp = [];
                  realisasiMatrix.groups.forEach((grp) => {
                    const gObj = { KECAMATAN: `${grp.kecamatan} (${grp.branch})`, KIOS: `SUBTOTAL (${grp.kiosRows.length} Kios)` };
                    realisasiMatrix.cols.forEach((c) => {
                      gObj[c] = fmtExp(grp.colTotals[c] || 0, grp.alokasiColTotals[c] || 0);
                    });
                    gObj.TOTAL = fmtExp(grp.total, grp.alokasiTotal);
                    exp.push(gObj);
                    grp.kiosRows.forEach((r) => {
                      const obj = { KECAMATAN: grp.kecamatan, KIOS: r.kiosName };
                      realisasiMatrix.cols.forEach((c) => {
                        obj[c] = Number((r.quantities[c] || 0).toFixed(4));
                      });
                      obj.TOTAL = Number(r.total.toFixed(4));
                      exp.push(obj);
                    });
                  });
                  const totObj = { KECAMATAN: '', KIOS: 'TOTAL KESELURUHAN' };
                  realisasiMatrix.cols.forEach((c) => {
                    totObj[c] = fmtExp(realisasiMatrix.colTotals[c] || 0, realisasiMatrix.alokasiColTotals[c] || 0);
                  });
                  totObj.TOTAL = fmtExp(realisasiMatrix.grandTotal, realisasiMatrix.grandAlokasiTotal);
                  exp.push(totObj);
                  exportRowsToPdf({
                    rows: exp,
                    title: `Realisasi Penyaluran Kios — ${activeBranchTitle} (${selectedYear})`,
                    subtitle: `Total Realisasi: ${formatNum(realisasiMatrix.grandTotal)} Ton | Total Alokasi: ${formatNum(realisasiMatrix.grandAlokasiTotal)} Ton`,
                    fileName: `Realisasi_Kios_${selectedBranch}_${selectedYear}`,
                    orientation: 'landscape',
                  });
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* ═══ SUB-TAB: REALISASI ALOKASI (GRAFIK + 1 TABEL MATRIKS KIOS × PUPUK DIKELOMPOKKAN PER KECAMATAN) ═══ */}
      {activeSubTab === 'realisasi' && (
        <>
          {realisasiMatrix.groups.length > 0 && (() => {
            const grandDiffPct =
              realisasiMatrix.grandAlokasiTotal > 0
                ? ((realisasiMatrix.grandTotal - realisasiMatrix.grandAlokasiTotal) / realisasiMatrix.grandAlokasiTotal) * 100
                : 0;
            const grandSign = grandDiffPct > 0 ? '+' : '';
            const grandDiffLabel =
              realisasiMatrix.grandAlokasiTotal > 0
                ? `${grandSign}${Number(grandDiffPct.toFixed(1)).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
                : 'Alokasi 0';

            return (
              <div
                className="card"
                style={{
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '10px',
                    marginBottom: showRealisasiChart ? '12px' : 0,
                  }}
                >
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                      Grafik Realisasi / Alokasi ({selectedYear})
                    </h3>
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      Total Tersalur: <strong>{formatNum(realisasiMatrix.grandTotal)}/{formatNum(realisasiMatrix.grandAlokasiTotal)} Ton</strong>{' '}
                      <span style={{ fontWeight: 700, color: grandDiffPct >= 0 ? '#15803d' : '#b45309' }}>
                        ({grandDiffLabel})
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                      onClick={() => setShowRealisasiChart((prev) => !prev)}
                    >
                      {showRealisasiChart ? 'Sembunyikan' : 'Tampilkan Grafik'}
                    </button>
                  </div>
                </div>

                {showRealisasiChart && (
                  <div
                    style={
                      realisasiMatrix.branchMatrices.length > 1
                        ? {
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
                            gap: '14px',
                            alignItems: 'start',
                          }
                        : undefined
                    }
                  >
                    {realisasiMatrix.branchMatrices.map((bm, bmIdx) => {
                      const bmDiffPct =
                        bm.grandAlokasiTotal > 0
                          ? ((bm.grandTotal - bm.grandAlokasiTotal) / bm.grandAlokasiTotal) * 100
                          : 0;
                      const bmSign = bmDiffPct > 0 ? '+' : '';
                      const bmDiffLabel =
                        bm.grandAlokasiTotal > 0
                          ? `${bmSign}${Number(bmDiffPct.toFixed(1)).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
                          : bm.grandTotal > 0
                            ? 'Alokasi 0'
                            : '0%';

                      const bars = bm.cols.map((c) => {
                        const real = Number(bm.colTotals[c] || 0);
                        const alok = Number(bm.alokasiColTotals[c] || 0);
                        const dPct = alok > 0 ? ((real - alok) / alok) * 100 : 0;
                        const dSign = dPct > 0 ? '+' : '';
                        const dStr =
                          alok > 0
                            ? `${dSign}${Number(dPct.toFixed(1)).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
                            : 'Alokasi 0';
                        return {
                          key: `${bm.branch}-prod-${c}`,
                          label: c,
                          val: real,
                          title: `${c} — ${formatNum(real)}/${formatNum(alok)} Ton (${dStr})`,
                        };
                      });

                      const maxBarVal = Math.max(1, ...bars.map((b) => b.val));
                      const bmMaxKecVal = Math.max(
                        1,
                        ...bm.groups.map((g) => Math.max(g.total || 0, g.alokasiTotal || 0))
                      );

                      return (
                        <div
                          key={bm.branch}
                          style={
                            bmIdx > 0
                              ? {
                                  borderLeft: '2px dashed #cbd5e1',
                                  paddingLeft: '14px',
                                  minWidth: 0,
                                }
                              : { minWidth: 0 }
                          }
                        >
                          {realisasiMatrix.branchMatrices.length > 1 && (
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '8px',
                                padding: '4px 8px',
                                backgroundColor: '#f1f5f9',
                                borderRadius: '6px',
                                borderLeft: `4px solid ${bmIdx === 0 ? '#16a34a' : '#0284c7'}`,
                                flexWrap: 'wrap',
                                gap: '6px',
                              }}
                            >
                              <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>
                                Cabang {bm.branch}
                              </span>
                              <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                                {formatNum(bm.grandTotal)}/{formatNum(bm.grandAlokasiTotal)} ({bmDiffLabel})
                              </span>
                            </div>
                          )}

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                              gap: '10px',
                              alignItems: 'stretch',
                            }}
                          >
                            {/* KIRI: GRAFIK BATANG VERTIKAL */}
                            <div
                              style={{
                                border: '1px solid #f1f5f9',
                                backgroundColor: '#f8fafc',
                                borderRadius: '8px',
                                padding: '10px',
                                minWidth: 0,
                              }}
                            >
                              <div style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                                Realisasi Per Produk (Ton)
                              </div>
                              {bars.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '24px 8px', color: '#64748b', fontSize: '11.5px' }}>
                                  Belum ada data realisasi.
                                </div>
                              ) : (
                                <div style={{ overflowX: 'auto', paddingBottom: '2px', maxWidth: '100%' }}>
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'flex-end',
                                      gap: '5px',
                                      height: '135px',
                                      padding: '18px 2px 0 2px',
                                      borderBottom: '2px solid #cbd5e1',
                                      minWidth: bars.length > 6 ? `${bars.length * 36}px` : '100%',
                                    }}
                                  >
                                    {bars.map((item) => {
                                      const heightPct = item.val > 0 ? Math.max(5, Math.round((item.val / maxBarVal) * 100)) : 0;
                                      const isHovered = hoveredChartBar === item.key;
                                      return (
                                        <div
                                          key={item.key}
                                          title={item.title}
                                          onMouseEnter={() => setHoveredChartBar(item.key)}
                                          onMouseLeave={() => setHoveredChartBar(null)}
                                          style={{
                                            flex: '1 1 0',
                                            minWidth: '26px',
                                            height: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'flex-end',
                                            alignItems: 'center',
                                            cursor: 'default',
                                          }}
                                        >
                                          <span style={{ fontSize: '9px', fontWeight: 700, color: '#15803d', marginBottom: '2px', whiteSpace: 'nowrap' }}>
                                            {item.val.toFixed(1)}T
                                          </span>
                                          <div
                                            style={{
                                              width: '68%',
                                              maxWidth: '24px',
                                              height: `${heightPct}%`,
                                              borderRadius: '3px 3px 0 0',
                                              background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                                              transform: isHovered ? 'scaleY(1.03)' : 'none',
                                              transformOrigin: 'bottom',
                                              filter: isHovered ? 'brightness(1.12)' : 'none',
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
                                      gap: '5px',
                                      padding: '4px 2px 0 2px',
                                      minWidth: bars.length > 6 ? `${bars.length * 36}px` : '100%',
                                    }}
                                  >
                                    {bars.map((item) => (
                                      <div
                                        key={`${item.key}-lbl`}
                                        title={item.title}
                                        style={{
                                          flex: '1 1 0',
                                          minWidth: '26px',
                                          textAlign: 'center',
                                          fontSize: '8.5px',
                                          fontWeight: 700,
                                          color: '#334155',
                                          lineHeight: 1.15,
                                          wordBreak: 'break-word',
                                          display: '-webkit-box',
                                          WebkitLineClamp: 2,
                                          WebkitBoxOrient: 'vertical',
                                          overflow: 'hidden',
                                        }}
                                      >
                                        {item.label}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* KANAN: GRAFIK BAR HORIZONTAL PER KECAMATAN */}
                            <div
                              style={{
                                border: '1px solid #f1f5f9',
                                backgroundColor: '#f8fafc',
                                borderRadius: '8px',
                                padding: '10px',
                                display: 'flex',
                                flexDirection: 'column',
                                minWidth: 0,
                              }}
                            >
                              <div style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                                Realisasi / Alokasi Kecamatan
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '158px', overflowY: 'auto', paddingRight: '2px' }}>
                                {bm.groups.map((grp) => {
                                  const real = grp.total || 0;
                                  const alok = grp.alokasiTotal || 0;
                                  const diffPct = alok > 0 ? ((real - alok) / alok) * 100 : 0;
                                  const sign = diffPct > 0 ? '+' : '';
                                  const diffLabel =
                                    alok > 0
                                      ? `${sign}${Number(diffPct.toFixed(1)).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
                                      : real > 0
                                        ? 'Alokasi 0'
                                        : '0%';
                                  const alokWidthPct = Math.min(100, (alok / bmMaxKecVal) * 100);
                                  const realWidthPct = Math.min(100, (real / bmMaxKecVal) * 100);
                                  const realColor = alok > 0 && real >= alok ? '#16a34a' : '#0284c7';
                                  const pctColor =
                                    alok <= 0 ? '#64748b' : diffPct >= 0 ? '#15803d' : real / alok >= 0.75 ? '#b45309' : '#dc2626';

                                  return (
                                    <div
                                      key={grp.key}
                                      title={`Kec. ${grp.kecamatan} — Realisasi: ${formatNum(real)} Ton | Alokasi: ${formatNum(alok)} Ton (${diffLabel})`}
                                    >
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '10.5px', marginBottom: '3px', gap: '6px' }}>
                                        <span style={{ fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                          Kec. {grp.kecamatan}
                                        </span>
                                        <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                                          <strong style={{ color: '#0f172a' }}>{formatNum(real)}</strong>
                                          <span style={{ color: '#64748b' }}>/{formatNum(alok)}</span>
                                          <span style={{ marginLeft: '4px', fontWeight: 700, color: pctColor }}>
                                            ({diffLabel})
                                          </span>
                                        </span>
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                        <div style={{ height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                          <div
                                            style={{
                                              width: `${alokWidthPct}%`,
                                              height: '100%',
                                              backgroundColor: '#94a3b8',
                                              borderRadius: '999px',
                                              transition: 'width 0.25s ease',
                                            }}
                                          />
                                        </div>
                                        <div style={{ height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                          <div
                                            style={{
                                              width: `${realWidthPct}%`,
                                              height: '100%',
                                              backgroundColor: realColor,
                                              borderRadius: '999px',
                                              transition: 'width 0.25s ease',
                                            }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="table-container" style={{ marginBottom: '14px' }}>
            <div className="table-toolbar" style={{ borderBottom: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <SearchInput
                  placeholder="Cari Nama Kios / Kecamatan..."
                  value={realisasiSearch}
                  onChange={(e) => setRealisasiSearch(e.target.value)}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#374151' }}>Tahun:</label>
                  <YearSearchSelect
                    value={selectedYear}
                    onChange={setSelectedYear}
                    nearYears={nearYears}
                    allYearsRange={allYearsRange}
                  />
                </div>
                {realisasiMatrix.groups.length > 0 && (
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '11.5px', padding: '4px 9px' }}
                      onClick={() => setCollapsedKecamatans({})}
                    >
                      Buka Semua
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '11.5px', padding: '4px 9px' }}
                      onClick={() => {
                        const next = {};
                        realisasiMatrix.groups.forEach((g) => { next[g.key] = true; });
                        setCollapsedKecamatans(next);
                      }}
                    >
                      Tutup Semua
                    </button>
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#15803d' }}>
                  {realisasiMatrix.groups.length} Kecamatan • {realisasiMatrix.rows.length} Kios ({selectedYear})
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  Format Kecamatan/Total: Realisasi/Alokasi (+/-%)
                </div>
              </div>
            </div>
          </div>

          {(() => {
            const renderRealVsAlok = (real, alok, isGrand = false) => {
              const selisih = real - alok;
              const diffPct = alok > 0 ? (selisih / alok) * 100 : 0;
              const capaianPct = alok > 0 ? (real / alok) * 100 : 0;
              const sign = diffPct > 0 ? '+' : '';
              const roundedPct = Number(diffPct.toFixed(1));
              const diffStr = `${sign}${roundedPct.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
              const pctColor =
                alok <= 0
                  ? '#64748b'
                  : diffPct >= 0
                    ? '#15803d'
                    : capaianPct >= 75
                      ? '#b45309'
                      : '#dc2626';

              return (
                <span
                  title={`Realisasi: ${formatNum(real)} Ton | Alokasi: ${formatNum(alok)} Ton | Selisih: ${selisih >= 0 ? '+' : ''}${formatNum(selisih)} Ton`}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <span style={{ fontWeight: 800, color: isGrand ? '#0f172a' : '#166534' }}>
                    {formatNum(real)}
                  </span>
                  <span style={{ color: '#475569', fontWeight: 700 }}>
                    /{formatNum(alok)}
                  </span>
                  <span style={{ marginLeft: '5px', fontWeight: 700, color: pctColor }}>
                    {alok > 0 ? `(${diffStr})` : real > 0 ? '(Alokasi 0)' : '(0%)'}
                  </span>
                </span>
              );
            };

            return (
              <>
                {realisasiMatrix.branchMatrices.map((bm) => (
                  <div key={bm.branch} className="table-container" style={{ marginBottom: '14px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        backgroundColor: '#f8fafc',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                        Cabang {bm.branch}
                        <span style={{ marginLeft: '8px', fontSize: '12px', fontWeight: 600, color: '#15803d' }}>
                          ({bm.groups.length} Kecamatan • {bm.rows.length} Kios)
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: 700 }}>
                        Total: {renderRealVsAlok(bm.grandTotal, bm.grandAlokasiTotal, true)}
                      </div>
                    </div>

                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>KECAMATAN / NAMA KIOS</th>
                          {bm.cols.map((col) => (
                            <th key={col} className="text-right">{col}</th>
                          ))}
                          <th className="text-right" style={{ backgroundColor: '#e2e8f0' }}>TOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bm.groups.map((grp) => {
                          const isCollapsed = Boolean(collapsedKecamatans[grp.key]);
                          return (
                            <React.Fragment key={grp.key}>
                              <tr
                                onClick={() =>
                                  setCollapsedKecamatans((prev) => ({
                                    ...prev,
                                    [grp.key]: !prev[grp.key],
                                  }))
                                }
                                style={{
                                  backgroundColor: '#f0fdf4',
                                  cursor: 'pointer',
                                  fontWeight: 800,
                                }}
                                title="Klik untuk buka/tutup daftar kios pada kecamatan ini"
                              >
                                <td style={{ color: '#166534' }}>
                                  <span style={{ display: 'inline-block', width: '16px', fontSize: '12px' }}>
                                    {isCollapsed ? '▸' : '▾'}
                                  </span>
                                  Kec. {grp.kecamatan}
                                  <span style={{ marginLeft: '8px', fontSize: '11px', color: '#15803d', fontWeight: 700 }}>
                                    • {grp.kiosRows.length} Kios
                                  </span>
                                </td>
                                {bm.cols.map((col) => (
                                  <td key={col} className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                    {renderRealVsAlok(grp.colTotals[col] || 0, grp.alokasiColTotals[col] || 0)}
                                  </td>
                                ))}
                                <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', backgroundColor: '#dcfce7' }}>
                                  {renderRealVsAlok(grp.total, grp.alokasiTotal)}
                                </td>
                              </tr>

                              {!isCollapsed &&
                                grp.kiosRows.map((r) => (
                                  <tr key={r.key}>
                                    <td style={{ paddingLeft: '28px', fontWeight: 600, color: '#1e293b' }}>
                                      {r.kiosName}
                                    </td>
                                    {bm.cols.map((col) => {
                                      const q = Number(r.quantities[col] || 0);
                                      const alokKec = Number(grp.alokasiColTotals[col] || 0);
                                      const sharePct = alokKec > 0 && q > 0 ? (q / alokKec) * 100 : 0;
                                      return (
                                        <td key={col} className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                          <div>{formatNum(q)}</div>
                                          {sharePct > 0 && (
                                            <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                                              {sharePct.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% alok.
                                            </div>
                                          )}
                                        </td>
                                      );
                                    })}
                                    <td className="text-right" style={{ fontWeight: 800, backgroundColor: '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>
                                      <div>{formatNum(r.total)}</div>
                                      {grp.alokasiTotal > 0 && r.total > 0 && (
                                        <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748b' }}>
                                          {((r.total / grp.alokasiTotal) * 100).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% alok.
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                            </React.Fragment>
                          );
                        })}
                        {bm.groups.length === 0 && (
                          <tr>
                            <td colSpan={bm.cols.length + 2} style={{ textAlign: 'center', padding: '22px', color: '#6b7280' }}>
                              Belum ada realisasi atau alokasi untuk Cabang {bm.branch} tahun {selectedYear}.
                            </td>
                          </tr>
                        )}
                        {bm.groups.length > 0 && (
                          <tr style={{ backgroundColor: '#e2e8f0', fontWeight: 800 }}>
                            <td>TOTAL CABANG {bm.branch.toUpperCase()}</td>
                            {bm.cols.map((col) => (
                              <td key={col} className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {renderRealVsAlok(
                                  bm.colTotals[col] || 0,
                                  bm.alokasiColTotals[col] || 0,
                                  true
                                )}
                              </td>
                            ))}
                            <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {renderRealVsAlok(bm.grandTotal, bm.grandAlokasiTotal, true)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* RINGKASAN TOTAL KESELURUHAN REALISASI / ALOKASI */}
                <div className="card" style={{ maxWidth: '540px' }}>
                  <table className="data-table" style={{ marginBottom: 0 }}>
                    <tbody>
                      {selectedBranch === 'ALL' &&
                        realisasiMatrix.branchMatrices.map((bm) => (
                          <tr key={bm.branch}>
                            <td style={{ fontWeight: 600 }}>
                              Total Realisasi / Alokasi Kabupaten {bm.branch}
                            </td>
                            <td className="text-right" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                              {renderRealVsAlok(bm.grandTotal, bm.grandAlokasiTotal, true)}
                            </td>
                          </tr>
                        ))}
                      <tr style={{ backgroundColor: '#eff6ff' }}>
                        <td style={{ fontWeight: 800 }}>
                          {selectedBranch === 'ALL'
                            ? 'Total Realisasi / Alokasi Semua Kabupaten'
                            : `Total Realisasi / Alokasi Kabupaten ${selectedBranch}`}
                        </td>
                        <td className="text-right" style={{ fontWeight: 800, color: '#1d4ed8', fontVariantNumeric: 'tabular-nums' }}>
                          {renderRealVsAlok(realisasiMatrix.grandTotal, realisasiMatrix.grandAlokasiTotal, true)}
                        </td>
                      </tr>
                      {(() => {
                        const selisihTon = realisasiMatrix.grandTotal - realisasiMatrix.grandAlokasiTotal;
                        const isPositive = selisihTon >= 0;
                        return (
                          <tr style={{ backgroundColor: '#f0fdf4' }}>
                            <td style={{ fontWeight: 800, color: '#166534' }}>
                              Selisih Total Realisasi vs Alokasi
                            </td>
                            <td
                              className="text-right"
                              style={{
                                fontWeight: 800,
                                color: isPositive ? '#166534' : '#dc2626',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {selisihTon > 0 ? '+' : ''}
                              {formatNum(selisihTon)} Ton
                            </td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </>
      )}

      {/* FILTER & TABEL BIASA SEPERTI SPREADSHEET */}
      {activeSubTab === 'alokasi' && (
      <>
      <div className="table-container">
        <div className="table-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#374151' }}>Tahun:</label>
              <YearSearchSelect
                value={selectedYear}
                onChange={setSelectedYear}
                nearYears={nearYears}
                allYearsRange={allYearsRange}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#374151' }}>Jenis:</label>
              <SearchableSelect
                style={{ width: '215px' }}
                value={filterJenis}
                onChange={(e) => setFilterJenis(e.target.value)}
              >
                <option value="ALL">Semua (Alokasi &amp; Realokasi)</option>
                <option value="Alokasi">Alokasi</option>
                <option value="Realokasi">Realokasi</option>
              </SearchableSelect>
            </div>
          </div>

          <div style={{ fontSize: '12px', color: '#4b5563', fontWeight: 600 }}>
            Alokasi {activeBranchTitle} — Tahun {selectedYear}
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th>TAHUN</th>
              <th>TANGGAL</th>
              <th>NO. KONTRAK</th>
              <th>KABUPATEN</th>
              <th>KECAMATAN</th>
              {productColumns.map((prod) => (
                <th key={prod} className="text-right">{prod}</th>
              ))}
              <th className="text-right" style={{ backgroundColor: '#e2e8f0' }}>TOTAL</th>
              <th className="text-center" style={{ width: '120px' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row.id}>
                <td style={{ fontWeight: 700 }}>{row.year}</td>
                <td>{row.date ? isoToDdmmyyyy(row.date, '-') : '-'}</td>
                <td style={{ fontWeight: 600 }}>{row.contractNo || '-'}</td>
                <td>
                  {row.branch}
                  {row.jenis === 'Realokasi' && (
                    <span className="badge badge-warning" style={{ marginLeft: '6px' }}>Realokasi</span>
                  )}
                </td>
                <td style={{ fontWeight: 600 }}>{row.kecamatan}</td>
                {productColumns.map((prod) => (
                  <td key={prod} className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNum(row.quantities?.[prod] || 0)}
                  </td>
                ))}
                <td className="text-right" style={{ fontWeight: 800, backgroundColor: '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNum(computed.rowTotals[idx])}
                </td>
                <td className="text-center">
                  <div style={{ display: 'inline-flex', gap: '4px' }}>
                    <button type="button" className="btn-secondary" style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center' }} onClick={() => openEditModal(row)} title="Edit" aria-label="Edit"><Pencil size={13} /></button>
                    <button type="button" className="btn-danger" style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center' }} onClick={() => handleDeleteRow(row)} title="Hapus" aria-label="Hapus"><Trash2 size={13} /></button>
                  </div>
                </td>
              </tr>
            ))}

            {rows.length === 0 && (
              <tr>
                <td colSpan={productColumns.length + 7} style={{ textAlign: 'center', padding: '22px', color: '#6b7280' }}>
                  Belum ada data alokasi untuk {activeBranchTitle} tahun {selectedYear}. Klik <strong>+ Input Data Alokasi</strong> untuk menambahkan.
                </td>
              </tr>
            )}

            {/* BARIS TOTAL */}
            <tr style={{ backgroundColor: '#f3f4f6', fontWeight: 800 }}>
              <td></td>
              <td></td>
              <td></td>
              <td></td>
              <td>Total (Ton)</td>
              {productColumns.map((prod) => (
                <td key={prod} className="text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNum(computed.colTotals[prod])}
                </td>
              ))}
              <td className="text-right" style={{ color: '#1d4ed8', fontVariantNumeric: 'tabular-nums' }}>
                {formatNum(computed.totalAlokasiAll)}
              </td>
              <td></td>
            </tr>

            {/* BARIS MARGIN (OTOMATIS: HARGA JUAL - HARGA BELI) */}
            <tr style={{ backgroundColor: '#fafafa', fontWeight: 700 }}>
              <td>Margin / Ton</td>
              <td></td>
              <td></td>
              <td></td>
              <td></td>
              {productColumns.map((prod) => (
                <td key={prod} className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#374151' }}>
                  Rp {formatNum(margins[prod] || 0)}
                </td>
              ))}
              <td></td>
              <td></td>
            </tr>

            {/* BARIS GRAND TOTAL MARGIN */}
            <tr style={{ backgroundColor: '#f0fdf4', fontWeight: 800 }}>
              <td style={{ color: '#166534' }}>Grand Total</td>
              <td></td>
              <td></td>
              <td></td>
              <td></td>
              {productColumns.map((prod) => (
                <td key={prod} className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#166534' }}>
                  Rp {formatNum(computed.colGrandTotals[prod] || 0)}
                </td>
              ))}
              <td className="text-right" style={{ fontVariantNumeric: 'tabular-nums', color: '#166534' }}>
                Rp {formatNum(computed.grandTotalMarginAll)}
              </td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* RINGKASAN BAWAH */}
      <div className="card" style={{ maxWidth: '480px' }}>
        <table className="data-table" style={{ marginBottom: 0 }}>
          <tbody>
            {selectedBranch === 'ALL' && (
              <>
                <tr>
                  <td style={{ fontWeight: 600 }}>Total Alokasi Kabupaten {branch1}</td>
                  <td className="text-right" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatNum(computed.totalByBranch[branch1])} Ton
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 600 }}>Total Alokasi Kabupaten {branch2}</td>
                  <td className="text-right" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatNum(computed.totalByBranch[branch2])} Ton
                  </td>
                </tr>
              </>
            )}
            <tr style={{ backgroundColor: '#eff6ff' }}>
              <td style={{ fontWeight: 800 }}>
                {selectedBranch === 'ALL' ? 'Total Alokasi Semua Kabupaten' : `Total Alokasi Kabupaten ${selectedBranch}`}
              </td>
              <td className="text-right" style={{ fontWeight: 800, color: '#1d4ed8', fontVariantNumeric: 'tabular-nums' }}>
                {formatNum(computed.totalAlokasiAll)} Ton
              </td>
            </tr>
            <tr style={{ backgroundColor: '#f0fdf4' }}>
              <td style={{ fontWeight: 800, color: '#166534' }}>Grand Total Margin</td>
              <td className="text-right" style={{ fontWeight: 800, color: '#166534', fontVariantNumeric: 'tabular-nums' }}>
                Rp {formatNum(computed.grandTotalMarginAll)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      </>
      )}

      {/* POP-UP INPUT ALOKASI / REALOKASI (FORMAT SPREADSHEET) */}
      {isInputModalOpen && (() => {
        const modalRowTotals = modalRows.map((mr) =>
          modalProductColumns.reduce((sum, p) => sum + (Number(mr.quantities?.[p]) || 0), 0)
        );
        const modalColTotals = {};
        let modalTotalAll = 0;
        modalProductColumns.forEach((p) => {
          const sumCol = modalRows.reduce((s, mr) => s + (Number(mr.quantities?.[p]) || 0), 0);
          modalColTotals[p] = sumCol;
          modalTotalAll += sumCol;
        });

        return (
        <div className="modal-overlay" onClick={() => setIsInputModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '960px' }}>
            <div className="modal-header">
              <span>{editingRow ? `Edit Data ${formJenis}` : 'Input Data Alokasi / Realokasi'}</span>
              <button
                type="button"
                onClick={() => setIsInputModalOpen(false)}
                style={{ background: 'transparent', border: 'none', fontSize: '18px', fontWeight: 700, cursor: 'pointer', color: '#6b7280' }}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSaveRowModal}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Tahun</label>
                    <YearSearchSelect
                      value={formYear}
                      onChange={setFormYear}
                      nearYears={nearYears}
                      allYearsRange={allYearsRange}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tanggal (DD-MM-YYYY)</label>
                    <DateInputDdmmyyyy
                      value={formDate}
                      onChange={setFormDate}
                      separator="-"
                      required
                    />
                  </div>
                </div>

                <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                  <div className="form-group">
                    <label className="form-label">Nomor Kontrak</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="cth: KTR-2026/001"
                      value={formContractNo}
                      onChange={(e) => setFormContractNo(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Jenis Data</label>
                    <SearchableSelect
                      value={formJenis}
                      onChange={(e) => setFormJenis(e.target.value)}
                      required
                    >
                      <option value="Alokasi">Alokasi</option>
                      <option value="Realokasi">Realokasi</option>
                    </SearchableSelect>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kabupaten / Cabang</label>
                    <SearchableSelect
                      value={formBranch}
                      disabled={selectedBranch !== 'ALL'}
                      onChange={(e) => {
                        const nextBr = e.target.value;
                        setFormBranch(nextBr);
                        if (!editingRow) setModalRows(buildDefaultModalRows(nextBr));
                      }}
                      required
                    >
                      <option value={branch1}>{branch1}</option>
                      <option value={branch2}>{branch2}</option>
                    </SearchableSelect>
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      Tabel Input Alokasi {formBranch} (Ton)
                    </label>
                    {!editingRow && (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: '11px', padding: '3px 8px' }}
                        onClick={() =>
                          setModalRows((prev) => [
                            ...prev,
                            { id: `MROW-${Date.now()}-${prev.length}`, kecamatan: '', quantities: {} },
                          ])
                        }
                      >
                        + Tambah Baris Kecamatan
                      </button>
                    )}
                  </div>

                  <div className="table-container" style={{ maxHeight: '300px', overflow: 'auto', marginBottom: 0 }}>
                    <table className="data-table" style={{ fontSize: '12px' }}>
                      <thead>
                        <tr>
                          <th style={{ minWidth: '95px' }}>KABUPATEN</th>
                          <th style={{ minWidth: '140px' }}>KECAMATAN</th>
                          {modalProductColumns.map((prod) => (
                            <th key={prod} className="text-right" style={{ minWidth: '105px' }}>{prod}</th>
                          ))}
                          <th className="text-right" style={{ minWidth: '90px', backgroundColor: '#e2e8f0' }}>TOTAL</th>
                          {!editingRow && <th className="text-center" style={{ width: '55px' }}>Aksi</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {modalRows.map((mr, idx) => (
                          <tr key={mr.id}>
                            <td style={{ fontWeight: 600 }}>{formBranch}</td>
                            <td>
                              {String(formBranch || '').trim().toLowerCase() === 'magetan' ||
                              String(formBranch || '').trim().toLowerCase() === String(branch1 || '').trim().toLowerCase() ? (
                                <SearchableSelect
                                  value={mr.kecamatan}
                                  placeholder="-- Pilih --"
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setModalRows((prev) =>
                                      prev.map((r) => (r.id === mr.id ? { ...r, kecamatan: val } : r))
                                    );
                                  }}
                                  required
                                >
                                  {MAGETAN_KECAMATAN.map((k) => (
                                    <option key={k} value={k}>{k}</option>
                                  ))}
                                </SearchableSelect>
                              ) : (
                                <input
                                  type="text"
                                  className="form-input"
                                  placeholder="Nama Kecamatan"
                                  value={mr.kecamatan}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setModalRows((prev) =>
                                      prev.map((r) => (r.id === mr.id ? { ...r, kecamatan: val } : r))
                                    );
                                  }}
                                  required
                                />
                              )}
                            </td>
                            {modalProductColumns.map((prod) => (
                              <td key={prod}>
                                <input
                                  type="number"
                                  step="0.0001"
                                  min="0"
                                  className="form-input"
                                  style={{ textAlign: 'right', fontWeight: 600 }}
                                  placeholder="0"
                                  value={mr.quantities?.[prod] ?? ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setModalRows((prev) =>
                                      prev.map((r) =>
                                        r.id === mr.id
                                          ? { ...r, quantities: { ...r.quantities, [prod]: val } }
                                          : r
                                      )
                                    );
                                  }}
                                />
                              </td>
                            ))}
                            <td className="text-right" style={{ fontWeight: 800, backgroundColor: '#f8fafc' }}>
                              {formatNum(modalRowTotals[idx])}
                            </td>
                            {!editingRow && (
                              <td className="text-center">
                                <button
                                  type="button"
                                  className="btn-danger"
                                  onClick={() =>
                                    setModalRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== mr.id) : prev))
                                  }
                                >
                                  ×
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}

                        {/* TOTAL */}
                        <tr style={{ backgroundColor: '#f3f4f6', fontWeight: 800 }}>
                          <td></td>
                          <td>Total (Ton)</td>
                          {modalProductColumns.map((prod) => (
                            <td key={prod} className="text-right">{formatNum(modalColTotals[prod])}</td>
                          ))}
                          <td className="text-right" style={{ color: '#1d4ed8' }}>{formatNum(modalTotalAll)}</td>
                          {!editingRow && <td></td>}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '18px', fontSize: '12.5px', fontWeight: 700, backgroundColor: '#f8fafc', padding: '8px 12px', borderRadius: '4px', border: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
                  <span>Total Alokasi Kabupaten {formBranch}: <strong style={{ color: '#1d4ed8' }}>{formatNum(modalTotalAll)} Ton</strong></span>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsInputModalOpen(false)}>Batal</button>
                <button type="submit" className="btn-primary">
                  {editingRow ? 'Simpan Perubahan' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}

      {/* POP-UP RIWAYAT PERUBAHAN ALOKASI */}
      {isHistoryModalOpen && (
        <div className="modal-overlay" onClick={() => setIsHistoryModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '860px' }}>
            <div className="modal-header">
              <span>Riwayat Perubahan Alokasi ({activeBranchTitle} — Tahun {selectedYear})</span>
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                style={{ background: 'transparent', border: 'none', fontSize: '18px', fontWeight: 700, cursor: 'pointer', color: '#6b7280' }}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="table-container" style={{ maxHeight: '60vh', overflowY: 'auto', marginBottom: 0 }}>
                <table className="data-table" style={{ fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Pengguna</th>
                      <th>Aksi</th>
                      <th>Cabang</th>
                      <th>Kecamatan / Kontrak</th>
                      <th>Rincian Perubahan</th>
                      {canDeleteHistory && <th className="text-center">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((h) => (
                      <tr key={h.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {h.timestamp ? new Date(h.timestamp).toLocaleString('id-ID') : '-'}
                        </td>
                        <td style={{ fontWeight: 700 }}>{h.user || 'Sistem'}</td>
                        <td>
                          <span className={`badge ${String(h.action || '').includes('Hapus') ? 'badge-warning' : 'badge-success'}`}>
                            {h.action}
                          </span>
                        </td>
                        <td>{h.branch} ({h.year})</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{h.kecamatan}</div>
                          {h.contractNo && h.contractNo !== '-' && (
                            <div style={{ fontSize: '11px', color: '#6b7280' }}>
                              Kontrak: {h.contractNo}{h.date ? ` (${isoToDdmmyyyy(h.date, '-')})` : ''}
                            </div>
                          )}
                        </td>
                        <td>{h.details}</td>
                        {canDeleteHistory && (
                          <td className="text-center">
                            <button
                              type="button"
                              className="btn-danger"
                              style={{ padding: '3px 8px', fontSize: '11px' }}
                              onClick={() => handleDeleteHistoryItem(h)}
                            >
                              Hapus
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                    {filteredHistory.length === 0 && (
                      <tr>
                        <td colSpan={canDeleteHistory ? 7 : 6} style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                          Belum ada riwayat perubahan alokasi tercatat untuk filter ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: canDeleteHistory && filteredHistory.length > 0 ? 'space-between' : 'flex-end' }}>
              {canDeleteHistory && filteredHistory.length > 0 && (
                <button type="button" className="btn-danger" onClick={handleClearFilteredHistory}>
                  Hapus Semua Riwayat ({filteredHistory.length})
                </button>
              )}
              <button type="button" className="btn-primary" onClick={() => setIsHistoryModalOpen(false)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP KONFIRMASI HAPUS RIWAYAT (KUSTOM) */}
      {historyDeleteConfirm && (
        <div
          className="modal-overlay"
          style={{ zIndex: 10050 }}
          onClick={() => setHistoryDeleteConfirm(null)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '420px' }}
          >
            <div className="modal-header" style={{ backgroundColor: '#991b1b', color: '#ffffff' }}>
              <span>{historyDeleteConfirm.title}</span>
              <button
                type="button"
                onClick={() => setHistoryDeleteConfirm(null)}
                style={{ background: 'transparent', border: 'none', fontSize: '18px', fontWeight: 700, cursor: 'pointer', color: '#ffffff' }}
              >
                ×
              </button>
            </div>
            <div className="modal-body" style={{ fontSize: '13.5px', color: '#1f2937', lineHeight: 1.55 }}>
              <p style={{ margin: 0 }}>{historyDeleteConfirm.message}</p>
              <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#6b7280' }}>
                Riwayat yang dihapus akan langsung disinkronkan ke Turso Cloud dan tidak dapat dikembalikan.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setHistoryDeleteConfirm(null)}>
                Batal
              </button>
              <button type="button" className="btn-danger" onClick={confirmDeleteHistory}>
                Ya, Hapus Riwayat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
