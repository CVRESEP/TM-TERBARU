import { useState, useMemo } from 'react';

/**
 * Mendapatkan nilai atribut dari object dengan dukungan alias field (misal qty vs qtyTon).
 */
function getFieldValue(item, key) {
  if (!item) return '';
  if (item[key] !== undefined && item[key] !== null && item[key] !== '') return item[key];

  const aliases = {
    qtyTon: ['qty', 'jumlah', 'qty_ton'],
    totalAmount: ['totalCost', 'totalBiaya', 'total', 'grandTotal', 'amount'],
    supplierName: ['supplier', 'supplier_name', 'namaSupplier'],
    fertilizerName: ['fertilizer', 'produk', 'pupuk', 'namaPupuk'],
    kiosName: ['kios', 'namaKios', 'kioskName'],
    driverName: ['driver', 'supir', 'namaSupir'],
    pricePerTon: ['price', 'harga', 'hargaSatuan'],
    paymentStatus: ['status', 'statusPembayaran'],
    branch: ['kabupaten', 'cabang'],
    kabupaten: ['branch', 'cabang'],
    kurangBayar: ['remainingAmount', 'sisa'],
    nominal: ['amount', 'total'],
    amount: ['nominal', 'total'],
    uraian: ['description', 'notes', 'keterangan'],
  };

  if (aliases[key]) {
    for (const alias of aliases[key]) {
      if (item[alias] !== undefined && item[alias] !== null && item[alias] !== '') {
        return item[alias];
      }
    }
  }
  return '';
}

/**
 * Parsing tanggal dari berbagai format string (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, ISO).
 */
function parseDateValue(val) {
  if (!val) return NaN;
  if (val instanceof Date) return val.getTime();
  const str = String(val).trim();

  if (/^\d{4}[-/]\d{2}[-/]\d{2}/.test(str)) {
    const t = Date.parse(str);
    if (!isNaN(t)) return t;
  }
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return new Date(Number(year), Number(month) - 1, Number(day)).getTime();
  }
  const fallback = Date.parse(str);
  return isNaN(fallback) ? NaN : fallback;
}

function compareByKey(a, b, key, dir) {
  const valA = getFieldValue(a, key);
  const valB = getFieldValue(b, key);

  const emptyA = valA === undefined || valA === null || valA === '';
  const emptyB = valB === undefined || valB === null || valB === '';
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;

  // 1. Sorting Tanggal
  if (key.toLowerCase().includes('date') || key.toLowerCase().includes('tanggal')) {
    const dateA = parseDateValue(valA);
    const dateB = parseDateValue(valB);
    if (!isNaN(dateA) && !isNaN(dateB)) {
      return dir === 'asc' ? dateA - dateB : dateB - dateA;
    }
  }

  // 2. Sorting Angka / Numeric fields
  const isNumericField = /qty|amount|cost|price|total|biaya|sisa|terbayar|kurang|nominal/i.test(key);
  if (isNumericField || (typeof valA === 'number' && typeof valB === 'number')) {
    const numA = Number(valA) || 0;
    const numB = Number(valB) || 0;
    return dir === 'asc' ? numA - numB : numB - numA;
  }

  // 3. String / Natural Sorting (DO No, Nama, Status)
  const strA = String(valA);
  const strB = String(valB);
  const res = strA.localeCompare(strB, 'id-ID', { numeric: true, sensitivity: 'base' });
  return dir === 'asc' ? res : -res;
}

// ─── Komponen mandiri (bukan di dalam hook) ───────────────────────────
export function SortIcon({ colKey, sortKey, sortDir, sortConfigs }) {
  if (Array.isArray(sortConfigs)) {
    const idx = sortConfigs.findIndex((c) => c.key === colKey);
    if (idx === -1) {
      return <span className="sort-icon sort-icon--idle">⇅</span>;
    }
    const dir = sortConfigs[idx].dir;
    return (
      <span className="sort-icon sort-icon--active" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
        {sortConfigs.length > 1 && (
          <span
            style={{
              backgroundColor: '#15803d',
              color: '#ffffff',
              borderRadius: '999px',
              fontSize: '9px',
              lineHeight: '13px',
              minWidth: '13px',
              height: '13px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              padding: '0 3px',
            }}
          >
            {idx + 1}
          </span>
        )}
        <span>{dir === 'asc' ? '▲' : '▼'}</span>
      </span>
    );
  }

  if (sortKey !== colKey) {
    return <span className="sort-icon sort-icon--idle">⇅</span>;
  }
  return (
    <span className="sort-icon sort-icon--active">
      {sortDir === 'asc' ? '▲' : '▼'}
    </span>
  );
}

// ─── Hook utama (Multi-column sorting) ─────────────────────────────────
export function useSortableTable(data, defaultKey = '', defaultDir = 'asc') {
  const [sortState, setSortState] = useState(() => ({
    configs: defaultKey ? [{ key: defaultKey, dir: defaultDir }] : [],
    isDefault: Boolean(defaultKey),
  }));

  const sortConfigs = sortState.configs;

  const handleSort = (key) => {
    setSortState((prev) => {
      // Jika masih memakai sortir bawaan (belum diklik user) dan user klik kolom lain,
      // jadikan kolom yang baru diklik sebagai sortir #1 agar langsung terlihat efeknya.
      if (prev.isDefault && prev.configs.length === 1 && prev.configs[0].key !== key) {
        return {
          configs: [{ key, dir: 'asc' }],
          isDefault: false,
        };
      }

      const idx = prev.configs.findIndex((c) => c.key === key);
      if (idx === -1) {
        return {
          configs: [...prev.configs, { key, dir: 'asc' }],
          isDefault: false,
        };
      }
      const current = prev.configs[idx];
      if (current.dir === 'asc') {
        return {
          configs: prev.configs.map((c, i) => (i === idx ? { ...c, dir: 'desc' } : c)),
          isDefault: false,
        };
      }
      // Klik ke-3 (dari desc) -> hapus kolom ini dari daftar sortir
      return {
        configs: prev.configs.filter((_, i) => i !== idx),
        isDefault: false,
      };
    });
  };

  const clearSorts = () => setSortState({ configs: [], isDefault: false });

  const sorted = useMemo(() => {
    if (!Array.isArray(data) || sortConfigs.length === 0) return data;

    return [...data].sort((a, b) => {
      for (const { key, dir } of sortConfigs) {
        const cmp = compareByKey(a, b, key, dir);
        if (cmp !== 0) return cmp;
      }
      return 0;
    });
  }, [data, sortConfigs]);

  const sortKey = sortConfigs[0]?.key || '';
  const sortDir = sortConfigs[0]?.dir || 'asc';

  const thProps = (colKey) => {
    const idx = sortConfigs.findIndex((c) => c.key === colKey);
    const active = idx !== -1;
    const dirLabel = active ? (sortConfigs[idx].dir === 'asc' ? 'A→Z / Kecil→Besar' : 'Z→A / Besar→Kecil') : '';
    return {
      className: 'sortable-th',
      onClick: () => handleSort(colKey),
      'data-active': active ? 'true' : undefined,
      title: active
        ? `Sortir #${idx + 1} (${dirLabel}) — klik untuk ubah arah / lepas sortir`
        : 'Klik untuk menambah sortir kolom ini',
    };
  };

  return { sorted, sortKey, sortDir, sortConfigs, handleSort, clearSorts, thProps };
}
