import { createClient } from '@libsql/client/web';

/**
 * Service untuk autentikasi & sinkronisasi data dengan Turso Edge Database.
 * Secara default menggunakan Cloudflare Pages Functions (/api/*) sehingga token
 * Turso tidak pernah terekspos ke browser.
 */

function formatTursoUrl(url) {
  if (!url) return '';
  let formatted = String(url).trim();
  if (formatted.startsWith('libsql://')) {
    formatted = formatted.replace('libsql://', 'https://');
  }
  return formatted;
}

function isValidTursoUrl(url) {
  return /^https?:\/\/|^libsql:\/\//i.test(String(url || '').trim());
}

function getDirectConfig(config = {}) {
  const rawUrl = String(config.tursoUrl || '').trim();
  const dbUrl = isValidTursoUrl(rawUrl) ? formatTursoUrl(rawUrl) : '';
  const dbToken = String(config.tursoToken || '').trim();
  return { dbUrl, dbToken };
}

async function fetchApiJson(url, options = {}) {
  const res = await fetch(url, { credentials: 'include', ...options });
  const data = await parseJsonSafe(res);
  if (!data) {
    const err = new Error(
      res.status >= 500
        ? `Server Cloudflare (${url}) mengalami error (HTTP ${res.status}). Silakan coba lagi.`
        : `Endpoint Cloudflare (${url}) tidak mengembalikan JSON (HTTP ${res.status}).`
    );
    err.status = res.status;
    throw err;
  }
  if (!res.ok || !data.success) {
    const err = new Error(data.message || `Gagal memproses ${url} (HTTP ${res.status}).`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function parseJsonSafe(res) {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function loginViaApi(username, password) {
  const res = await fetch('/api/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const data = await parseJsonSafe(res);
  if (!data) {
    // Endpoint /api/login tidak tersedia (misal saat menjalankan `vite dev` tanpa Cloudflare)
    return { unavailable: true };
  }

  if (!res.ok || !data.success) {
    const err = new Error(data.message || 'Username atau password salah.');
    err.status = res.status;
    throw err;
  }

  return data;
}

export async function logoutViaApi() {
  try {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // Abaikan jika offline / local dev
  }
}

export async function checkSessionViaApi() {
  try {
    const res = await fetch('/api/session', { method: 'GET', credentials: 'include' });
    const data = await parseJsonSafe(res);
    if (!data) return { unavailable: true };
    return { authenticated: Boolean(res.ok && data.authenticated), user: data.user || null };
  } catch {
    return { unavailable: true };
  }
}

const TABLE_TO_PAYLOAD_KEY = {
  settings: 'settings',
  users: 'usersList',
  fertilizers: 'fertilizers',
  suppliers: 'suppliers',
  drivers: 'drivers',
  kiosks: 'kiosks',
  penebusan: 'penebusanList',
  do_expenses: 'doList',
  penyaluran: 'penyaluranList',
  payments: 'payments',
  deposits: 'deposits',
  kas_angkutan: 'kasAngkutanList',
  kas_umum: 'kasUmumList',
  activity_logs: 'activityLogs',
};

export async function deleteFromTurso(deletions = [], config = {}) {
  const validDeletions = (Array.isArray(deletions) ? deletions : []).filter(
    (d) => d?.tableName && Array.isArray(d?.ids) && d.ids.length > 0
  );
  if (validDeletions.length === 0) return { success: true };

  let { dbUrl, dbToken } = getDirectConfig(config);
  if (!config.tursoUrl && !dbUrl) {
    return fetchApiJson('/api/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deletions: validDeletions }),
    });
  }

  const client = createClient({ url: dbUrl, authToken: dbToken || undefined });
  for (const entry of validDeletions) {
    const ids = entry.ids.map((id) => String(id || '').trim()).filter(Boolean);
    for (let i = 0; i < ids.length; i += 80) {
      const chunk = ids.slice(i, i + 80);
      const placeholders = chunk.map(() => '?').join(', ');
      await client.execute({
        sql: `DELETE FROM ${entry.tableName} WHERE id IN (${placeholders})`,
        args: chunk,
      });
    }
  }
  return { success: true, mode: 'direct' };
}

export async function syncDataToTurso(fullData, config = {}, changedTables = null) {
  let { dbUrl, dbToken } = getDirectConfig(config);

  // Full Cloudflare Worker (/api/sync & /api/sync-partial)
  if (!config.tursoUrl && !dbUrl) {
    const targetTables =
      Array.isArray(changedTables) && changedTables.length > 0
        ? changedTables
        : Object.keys(TABLE_TO_PAYLOAD_KEY);

    const smallTables = [];
    const smallPayload = {};
    const largeTables = [];

    for (const tbl of targetTables) {
      const key = TABLE_TO_PAYLOAD_KEY[tbl];
      if (!key || fullData?.[key] === undefined) continue;
      const val = fullData[key];
      const canPartial =
        Array.isArray(val) &&
        val.length > 300 &&
        tbl !== 'users' &&
        tbl !== 'activity_logs' &&
        tbl !== 'settings';
      if (canPartial) {
        largeTables.push({ tableName: tbl, items: val });
      } else {
        smallTables.push(tbl);
        smallPayload[key] = val;
      }
    }

    if (smallTables.length > 0) {
      await fetchApiJson('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullData: smallPayload,
          changedTables: smallTables,
        }),
      });
    }

    for (const entry of largeTables) {
      for (let i = 0; i < entry.items.length; i += 250) {
        const chunk = entry.items.slice(i, i + 250);
        await fetchApiJson('/api/sync-partial', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tableName: entry.tableName,
            items: chunk,
            mode: 'append',
          }),
        });
      }
    }

    return { success: true, mode: 'worker', message: 'Data berhasil disinkronkan via Cloudflare ke Turso!' };
  }

  if (!dbUrl) {
    throw new Error('TURSO_DATABASE_URL belum dikonfigurasi.');
  }

  const client = createClient({
    url: dbUrl,
    authToken: dbToken || undefined,
  });

  await client.execute(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password TEXT, name TEXT, role TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS fertilizers (id TEXT PRIMARY KEY, name TEXT, priceBuy REAL, priceSell REAL, stock REAL, supplier TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT, phone TEXT, address TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS drivers (id TEXT PRIMARY KEY, name TEXT, phone TEXT, truckNumber TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS kiosks (id TEXT PRIMARY KEY, code TEXT, name TEXT, owner TEXT, address TEXT, phone TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS penebusan (id TEXT PRIMARY KEY, doNo TEXT, spjbNo TEXT, date TEXT, supplierId TEXT, supplierName TEXT, fertilizerId TEXT, fertilizerName TEXT, qtyTon REAL, pricePerTon REAL, totalAmount REAL, status TEXT, notes TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS do_expenses (id TEXT PRIMARY KEY, doNo TEXT, penebusanId TEXT, date TEXT, fertilizerId TEXT, fertilizerName TEXT, qtyTon REAL, driverName TEXT, vehiclePlate TEXT, targetWarehouse TEXT, status TEXT, notes TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS penyaluran (id TEXT PRIMARY KEY, penyaluranNo TEXT, nomorPenyaluran TEXT, sjNo TEXT, doRefId TEXT, doNo TEXT, date TEXT, kiosId TEXT, kiosName TEXT, fertilizerId TEXT, fertilizerName TEXT, qtyTon REAL, pricePerTon REAL, totalAmount REAL, dpAmount REAL, paymentStatus TEXT, driverName TEXT, vehiclePlate TEXT, deliveryStatus TEXT, notes TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS payments (id TEXT PRIMARY KEY, penyaluranId TEXT, doRefId TEXT, doNo TEXT, kiosName TEXT, date TEXT, amount REAL, paymentMethod TEXT, notes TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS deposits (id TEXT PRIMARY KEY, kiosId TEXT, kiosName TEXT, date TEXT, amount REAL, notes TEXT, branch TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS kas_angkutan (id TEXT PRIMARY KEY, branch TEXT, date TEXT, doNo TEXT, penyaluranNo TEXT, kiosName TEXT, driverName TEXT, transactionType TEXT, description TEXT, amount REAL, adminFee REAL, mealFee REAL, palangFee REAL, solarFee REAL, driverWage REAL, overtimeFee REAL, helperFee REAL, otherFee REAL, notes TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS kas_umum (id TEXT PRIMARY KEY, branch TEXT, date TEXT, type TEXT, category TEXT, description TEXT, amount REAL, notes TEXT);`);
  await client.execute(`CREATE TABLE IF NOT EXISTS activity_logs (id TEXT PRIMARY KEY, timestamp TEXT, user TEXT, role TEXT, action TEXT, details TEXT);`);

  const upsertBatch = async (tableName, items, columns) => {
    if (!Array.isArray(items) || items.length === 0) return;
    const placeholders = columns.map(() => '?').join(', ');
    const setClause = columns.filter(c => c !== 'id').map(c => `${c}=excluded.${c}`).join(', ');
    const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${setClause}`;

    const statements = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || typeof item !== 'object') continue;
      const itemId = String(item.id || item.doNo || item.penyaluranNo || item.nomorPenyaluran || item.kiosId || item.code || item.username || `${tableName.toUpperCase()}-${Date.now()}-${i}`);
      const normalizedItem = { ...item, id: itemId };
      const args = columns.map(col => {
        const val = normalizedItem[col];
        if (val === undefined || val === null) return (col === 'id' ? itemId : null);
        if (typeof val === 'object') return JSON.stringify(val);
        return val;
      });
      statements.push({ sql, args });
    }

    for (let j = 0; j < statements.length; j += 40) {
      const chunk = statements.slice(j, j + 40);
      try {
        if (client.batch) {
          await client.batch(chunk, 'write');
        } else {
          for (const stmt of chunk) {
            await client.execute(stmt);
          }
        }
      } catch {
        for (const stmt of chunk) {
          await client.execute(stmt).catch(() => { });
        }
      }
    }
  };

  const syncAll = !changedTables || changedTables.length === 0;

  if ((syncAll || changedTables.includes('settings')) && fullData.settings && typeof fullData.settings === 'object') {
    const settingStatements = [];
    for (const [key, value] of Object.entries(fullData.settings)) {
      const valStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
      settingStatements.push({
        sql: `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
        args: [key, valStr],
      });
    }
    for (let j = 0; j < settingStatements.length; j += 40) {
      const chunk = settingStatements.slice(j, j + 40);
      try {
        if (client.batch) await client.batch(chunk, 'write');
        else for (const stmt of chunk) await client.execute(stmt);
      } catch {
        for (const stmt of chunk) await client.execute(stmt).catch(() => { });
      }
    }
  }

  const syncTableBatch = async (tableName, items, columns) => {
    if (!Array.isArray(items)) return;
    await upsertBatch(tableName, items, columns);

    if (['penebusan', 'do_expenses', 'penyaluran', 'payments', 'deposits', 'kas_angkutan', 'kas_umum'].includes(tableName)) {
      try {
        const res = await client.execute(`SELECT id FROM ${tableName}`);
        if (res && Array.isArray(res.rows)) {
          const dbIds = res.rows.map(r => String(r.id || ''));
          const activeSet = new Set(
            items
              .map(item => String(item.id || item.doNo || item.penyaluranNo || item.nomorPenyaluran || item.kiosId || item.code || item.username || ''))
              .filter(Boolean)
          );
          const idsToDelete = dbIds.filter(id => id && !activeSet.has(id));

          if (idsToDelete.length > 0) {
            for (let k = 0; k < idsToDelete.length; k += 50) {
              const chunk = idsToDelete.slice(k, k + 50);
              const placeholders = chunk.map(() => '?').join(', ');
              await client.execute({
                sql: `DELETE FROM ${tableName} WHERE id IN (${placeholders})`,
                args: chunk,
              }).catch(() => { });
            }
          }
        }
      } catch {
        // Ignore cleanup failure
      }
    }
  };

  if (syncAll || changedTables.includes('users')) await syncTableBatch('users', fullData.usersList, ['id', 'username', 'password', 'name', 'role', 'branch']);
  if (syncAll || changedTables.includes('fertilizers')) await syncTableBatch('fertilizers', fullData.fertilizers, ['id', 'name', 'priceBuy', 'priceSell', 'stock', 'supplier', 'branch']);
  if (syncAll || changedTables.includes('suppliers')) await syncTableBatch('suppliers', fullData.suppliers, ['id', 'name', 'phone', 'address']);
  if (syncAll || changedTables.includes('drivers')) await syncTableBatch('drivers', fullData.drivers, ['id', 'name', 'phone', 'truckNumber', 'branch']);
  if (syncAll || changedTables.includes('kiosks')) await syncTableBatch('kiosks', fullData.kiosks, ['id', 'code', 'name', 'owner', 'address', 'phone', 'branch']);
  if (syncAll || changedTables.includes('penebusan')) await syncTableBatch('penebusan', fullData.penebusanList, ['id', 'doNo', 'spjbNo', 'date', 'supplierId', 'supplierName', 'fertilizerId', 'fertilizerName', 'qtyTon', 'pricePerTon', 'totalAmount', 'status', 'notes', 'branch']);
  if (syncAll || changedTables.includes('do_expenses')) await syncTableBatch('do_expenses', fullData.doList, ['id', 'doNo', 'penebusanId', 'date', 'fertilizerId', 'fertilizerName', 'qtyTon', 'driverName', 'vehiclePlate', 'targetWarehouse', 'status', 'notes', 'branch']);
  if (syncAll || changedTables.includes('penyaluran')) await syncTableBatch('penyaluran', fullData.penyaluranList, ['id', 'penyaluranNo', 'nomorPenyaluran', 'sjNo', 'doRefId', 'doNo', 'date', 'kiosId', 'kiosName', 'fertilizerId', 'fertilizerName', 'qtyTon', 'pricePerTon', 'totalAmount', 'dpAmount', 'paymentStatus', 'driverName', 'vehiclePlate', 'deliveryStatus', 'notes', 'branch']);
  if (syncAll || changedTables.includes('payments')) await syncTableBatch('payments', fullData.payments, ['id', 'penyaluranId', 'doRefId', 'doNo', 'kiosName', 'date', 'amount', 'paymentMethod', 'notes', 'branch']);
  if (syncAll || changedTables.includes('deposits')) await syncTableBatch('deposits', fullData.deposits, ['id', 'kiosId', 'kiosName', 'date', 'amount', 'notes', 'branch']);
  if (syncAll || changedTables.includes('kas_angkutan')) await syncTableBatch('kas_angkutan', fullData.kasAngkutanList, ['id', 'branch', 'date', 'doNo', 'penyaluranNo', 'kiosName', 'driverName', 'transactionType', 'description', 'amount', 'adminFee', 'mealFee', 'palangFee', 'solarFee', 'driverWage', 'overtimeFee', 'helperFee', 'otherFee', 'notes']);
  if (syncAll || changedTables.includes('kas_umum')) await syncTableBatch('kas_umum', fullData.kasUmumList, ['id', 'branch', 'date', 'type', 'category', 'description', 'amount', 'notes']);
  if (syncAll || changedTables.includes('activity_logs')) await syncTableBatch('activity_logs', fullData.activityLogs, ['id', 'timestamp', 'user', 'role', 'action', 'details']);

  return { success: true, mode: 'direct', message: 'Data berhasil disinkronkan langsung ke Turso Cloud Database!' };
}

export async function syncPartialDataToTurso(tableName, items, mode = 'append', config = {}, onProgress = null) {
  let { dbUrl, dbToken } = getDirectConfig(config);

  // Gunakan Cloudflare Worker (/api/sync-partial) jika tidak ada override lokal
  if (!config.tursoUrl && !dbUrl) {
    if (onProgress) {
      onProgress({
        stage: 'prepare',
        percent: 20,
        message: `Mengirim data ${tableName} ke server...`,
        batchInfo: `0 / ${items.length} baris`,
      });
    }

    // Full Cloudflare Worker (/api/sync-partial) dalam potongan kecil agar aman dari batas CPU Cloudflare
    const CHUNK_SIZE = 250;
    const total = items.length;
    if (total === 0 && mode === 'replace') {
      return fetchApiJson('/api/sync-partial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tableName, items: [], mode: 'replace' }),
      });
    }
    for (let i = 0; i < total; i += CHUNK_SIZE) {
      const chunk = items.slice(i, i + CHUNK_SIZE);
      const chunkMode = i === 0 ? mode : 'append';
      if (onProgress) {
        const pct = Math.min(92, Math.round(15 + ((i + chunk.length) / Math.max(1, total)) * 75));
        onProgress({
          stage: 'inserting',
          percent: pct,
          message: `Mengirim data ${tableName} ke Cloudflare & Turso...`,
          batchInfo: `${Math.min(i + chunk.length, total)} / ${total} baris`,
        });
      }
      await fetchApiJson('/api/sync-partial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tableName, items: chunk, mode: chunkMode }),
      });
    }
    if (onProgress) {
      onProgress({
        stage: 'syncing',
        percent: 98,
        message: 'Menyinkronkan data ke tampilan realtime aplikasi...',
        batchInfo: `Menyelesaikan ${total} baris`,
      });
    }
    return { success: true, mode: 'worker', message: `Berhasil import ${total} baris data ke tabel ${tableName} Turso.` };
  }

  if (!dbUrl) throw new Error('TURSO_DATABASE_URL belum dikonfigurasi.');

  const client = createClient({
    url: dbUrl,
    authToken: dbToken || undefined,
  });

  const tableColumnsMap = {
    'penebusan': ['id', 'doNo', 'spjbNo', 'date', 'supplierId', 'supplierName', 'fertilizerId', 'fertilizerName', 'qtyTon', 'pricePerTon', 'totalAmount', 'status', 'notes', 'branch'],
    'do_expenses': ['id', 'doNo', 'penebusanId', 'date', 'fertilizerId', 'fertilizerName', 'qtyTon', 'driverName', 'vehiclePlate', 'targetWarehouse', 'status', 'notes', 'branch'],
    'penyaluran': ['id', 'penyaluranNo', 'nomorPenyaluran', 'sjNo', 'doRefId', 'doNo', 'date', 'kiosId', 'kiosName', 'fertilizerId', 'fertilizerName', 'qtyTon', 'pricePerTon', 'totalAmount', 'dpAmount', 'paymentStatus', 'driverName', 'vehiclePlate', 'deliveryStatus', 'notes', 'branch'],
    'payments': ['id', 'penyaluranId', 'doRefId', 'doNo', 'kiosName', 'date', 'amount', 'paymentMethod', 'notes', 'branch'],
    'deposits': ['id', 'kiosId', 'kiosName', 'date', 'amount', 'notes', 'branch'],
    'kas_angkutan': ['id', 'branch', 'date', 'doNo', 'penyaluranNo', 'kiosName', 'driverName', 'transactionType', 'description', 'amount', 'adminFee', 'mealFee', 'palangFee', 'solarFee', 'driverWage', 'overtimeFee', 'helperFee', 'otherFee', 'notes'],
    'kas_umum': ['id', 'branch', 'date', 'type', 'category', 'description', 'amount', 'notes'],
    'kiosks': ['id', 'code', 'name', 'owner', 'address', 'phone', 'branch'],
    'fertilizers': ['id', 'name', 'priceBuy', 'priceSell', 'stock', 'supplier', 'branch'],
    'suppliers': ['id', 'name', 'phone', 'address'],
    'drivers': ['id', 'name', 'phone', 'truckNumber', 'branch'],
  };

  const columns = tableColumnsMap[tableName];
  if (!columns) throw new Error(`Table ${tableName} tidak didukung untuk partial sync.`);

  if (onProgress) {
    onProgress({
      stage: 'prepare',
      percent: 15,
      message: `Mempersiapkan struktur data tabel ${tableName}...`,
      batchInfo: `0 / ${items.length} baris`,
    });
  }

  if (mode === 'replace') {
    if (onProgress) {
      onProgress({
        stage: 'clearing',
        percent: 25,
        message: `Mengosongkan data lama di tabel ${tableName} (Mode Replace)...`,
        batchInfo: `Membersihkan tabel...`,
      });
    }
    await client.execute(`DELETE FROM ${tableName}`);
  }

  if (!Array.isArray(items) || items.length === 0) return { success: true, message: 'Tidak ada data untuk diimport.' };

  const placeholders = columns.map(() => '?').join(', ');
  const setClause = columns.filter(c => c !== 'id').map(c => `${c}=excluded.${c}`).join(', ');
  const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${setClause}`;

  const statements = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || typeof item !== 'object') continue;
    const itemId = String(item.id || item.doNo || item.penyaluranNo || item.nomorPenyaluran || item.kiosId || item.code || item.username || `${tableName.toUpperCase()}-${Date.now()}-${i}`).trim();
    const normalizedItem = { ...item, id: itemId };

    if (!normalizedItem.doNo) normalizedItem.doNo = itemId;
    if (!normalizedItem.spjbNo) normalizedItem.spjbNo = normalizedItem.doNo || itemId;
    if (!normalizedItem.branch) normalizedItem.branch = 'Magetan';

    const args = columns.map(col => {
      const val = normalizedItem[col];
      if (val === undefined || val === null) return (col === 'id' ? itemId : null);
      if (typeof val === 'object') return JSON.stringify(val);
      return val;
    });
    statements.push({ sql, args });
  }

  const totalBatches = Math.ceil(statements.length / 40);

  for (let j = 0; j < statements.length; j += 40) {
    const chunk = statements.slice(j, j + 40);
    const batchNum = Math.floor(j / 40) + 1;
    const processedCount = Math.min(j + chunk.length, statements.length);
    const percentVal = Math.round(30 + (processedCount / statements.length) * 60);

    if (onProgress) {
      onProgress({
        stage: 'uploading',
        percent: percentVal,
        currentBatch: batchNum,
        totalBatches,
        processedItems: processedCount,
        totalItems: statements.length,
        message: `Mengunggah batch ${batchNum} dari ${totalBatches} (${processedCount}/${statements.length} baris)...`,
        batchInfo: `Batch ${batchNum}/${totalBatches} • ${processedCount} / ${statements.length} baris terkirim`,
      });
    }

    try {
      if (client.batch) {
        await client.batch(chunk, 'write');
      } else {
        for (const stmt of chunk) {
          await client.execute(stmt);
        }
      }
    } catch (err) {
      console.warn('Batch chunk failed, trying sequentially:', err.message);
      let firstErr = null;
      let failCount = 0;
      for (const stmt of chunk) {
        try {
          await client.execute(stmt);
        } catch (e) {
          if (!firstErr) firstErr = e;
          failCount++;
        }
      }
      if (failCount === chunk.length && firstErr) {
        throw new Error(`Gagal import ke tabel ${tableName}: ${firstErr.message}`);
      }
    }
  }

  if (onProgress) {
    onProgress({
      stage: 'syncing',
      percent: 95,
      message: 'Menyinkronkan data ke tampilan realtime aplikasi...',
      batchInfo: `Menyelesaikan ${statements.length} baris`,
    });
  }

  return { success: true, message: `Berhasil import ${items.length} baris data ke tabel ${tableName} Turso.` };
}

export async function fetchDataFromTurso(config = {}) {
  let { dbUrl, dbToken } = getDirectConfig(config);

  // Full Cloudflare Worker (/api/data?group=...) terpecah per grup & halaman (maks 500 baris/request)
  // agar setiap eksekusi Cloudflare Pages Function tetap jauh di bawah batas CPU (anti HTTP 503)
  if (!config.tursoUrl && !dbUrl) {
    const fetchPaginatedGroup = async (group, dataKey, pageSize = 500) => {
      const allRows = [];
      let offset = 0;
      let hasMore = true;
      let guard = 0;
      while (hasMore && guard < 40) {
        guard += 1;
        const page = await fetchApiJson(`/api/data?group=${encodeURIComponent(group)}&offset=${offset}&limit=${pageSize}`, {
          method: 'GET',
        });
        const rows = Array.isArray(page?.data?.[dataKey]) ? page.data[dataKey] : [];
        allRows.push(...rows);
        hasMore = Boolean(page?.hasMore) && rows.length > 0;
        offset = Number(page?.nextOffset ?? offset + rows.length);
      }
      return allRows;
    };

    const [
      masterRes,
      logsRes,
      penebusanList,
      doList,
      penyaluranList,
      payments,
      kasAngkutanList,
      kasUmumList,
    ] = await Promise.all([
      fetchApiJson('/api/data?group=master', { method: 'GET' }),
      fetchApiJson('/api/data?group=logs', { method: 'GET' }),
      fetchPaginatedGroup('penebusan', 'penebusanList', 500),
      fetchPaginatedGroup('do', 'doList', 500),
      fetchPaginatedGroup('penyaluran', 'penyaluranList', 500),
      fetchPaginatedGroup('payments', 'payments', 500),
      fetchPaginatedGroup('kas_angkutan', 'kasAngkutanList', 500),
      fetchPaginatedGroup('kas_umum', 'kasUmumList', 500),
    ]);

    return {
      success: true,
      mode: 'worker',
      data: {
        settings: masterRes?.data?.settings || {},
        usersList: masterRes?.data?.usersList || [],
        fertilizers: masterRes?.data?.fertilizers || [],
        suppliers: masterRes?.data?.suppliers || [],
        drivers: masterRes?.data?.drivers || [],
        kiosks: masterRes?.data?.kiosks || [],
        deposits: masterRes?.data?.deposits || [],
        penebusanList,
        doList,
        penyaluranList,
        payments,
        kasAngkutanList,
        kasUmumList,
        activityLogs: logsRes?.data?.activityLogs || [],
      },
    };
  }

  if (!dbUrl) {
    throw new Error('TURSO_DATABASE_URL belum dikonfigurasi.');
  }

  const client = createClient({
    url: dbUrl,
    authToken: dbToken || undefined,
  });

  const [
    setRes, usrRes, fertRes, supRes, drvRes, kiosRes, penRes, doRes, salRes, payRes, depRes, kaRes, kuRes, logRes
  ] = await Promise.all([
    client.execute('SELECT * FROM settings').catch(() => ({ rows: [] })),
    client.execute('SELECT id, username, name, role, branch FROM users').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM fertilizers').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM suppliers').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM drivers').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM kiosks').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM penebusan').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM do_expenses').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM penyaluran').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM payments').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM deposits').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM kas_angkutan').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM kas_umum').catch(() => ({ rows: [] })),
    client.execute('SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 500').catch(() => ({ rows: [] })),
  ]);

  const settings = {};
  for (const row of setRes.rows) {
    try {
      settings[row.key] = JSON.parse(row.value);
    } catch {
      settings[row.key] = row.value;
    }
  }

  return {
    success: true,
    mode: 'direct',
    data: {
      settings,
      usersList: usrRes.rows,
      fertilizers: fertRes.rows,
      suppliers: supRes.rows,
      drivers: drvRes.rows,
      kiosks: kiosRes.rows,
      penebusanList: penRes.rows,
      doList: doRes.rows,
      penyaluranList: salRes.rows,
      payments: payRes.rows,
      deposits: depRes.rows,
      kasAngkutanList: kaRes.rows,
      kasUmumList: kuRes.rows,
      activityLogs: logRes.rows,
    },
  };
}
