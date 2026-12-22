import { createClient } from '@libsql/client/web';

export function formatTursoUrl(url) {
  if (!url) return '';
  let formatted = String(url).trim();
  if (formatted.startsWith('libsql://')) {
    formatted = formatted.replace('libsql://', 'https://');
  }
  return formatted;
}

export function getTursoClient(env) {
  const dbUrl = formatTursoUrl(env.TURSO_DATABASE_URL);
  const dbToken = env.TURSO_AUTH_TOKEN;

  if (!dbUrl) {
    throw new Error('TURSO_DATABASE_URL belum dikonfigurasi di Environment Variables Cloudflare.');
  }

  return createClient({
    url: dbUrl,
    authToken: dbToken || undefined,
  });
}

export async function ensureTables(client) {
  const ddl = [
    `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);`,
    `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password TEXT, name TEXT, role TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS fertilizers (id TEXT PRIMARY KEY, name TEXT, priceBuy REAL, priceSell REAL, stock REAL, supplier TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT, phone TEXT, address TEXT);`,
    `CREATE TABLE IF NOT EXISTS drivers (id TEXT PRIMARY KEY, name TEXT, phone TEXT, truckNumber TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS kiosks (id TEXT PRIMARY KEY, code TEXT, name TEXT, owner TEXT, address TEXT, district TEXT, village TEXT, phone TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS penebusan (id TEXT PRIMARY KEY, doNo TEXT, spjbNo TEXT, date TEXT, supplierId TEXT, supplierName TEXT, fertilizerId TEXT, fertilizerName TEXT, qtyTon REAL, pricePerTon REAL, totalAmount REAL, status TEXT, notes TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS do_expenses (id TEXT PRIMARY KEY, doNo TEXT, penebusanId TEXT, date TEXT, fertilizerId TEXT, fertilizerName TEXT, qtyTon REAL, driverName TEXT, vehiclePlate TEXT, targetWarehouse TEXT, status TEXT, notes TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS penyaluran (id TEXT PRIMARY KEY, penyaluranNo TEXT, nomorPenyaluran TEXT, sjNo TEXT, doRefId TEXT, doNo TEXT, date TEXT, kiosId TEXT, kiosName TEXT, fertilizerId TEXT, fertilizerName TEXT, qtyTon REAL, pricePerTon REAL, totalAmount REAL, dpAmount REAL, paymentStatus TEXT, driverName TEXT, vehiclePlate TEXT, deliveryStatus TEXT, notes TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS payments (id TEXT PRIMARY KEY, penyaluranId TEXT, doRefId TEXT, doNo TEXT, kiosName TEXT, date TEXT, inputTime TEXT, amount REAL, paymentMethod TEXT, notes TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS deposits (id TEXT PRIMARY KEY, kiosId TEXT, kiosName TEXT, date TEXT, inputTime TEXT, amount REAL, notes TEXT, branch TEXT);`,
    `CREATE TABLE IF NOT EXISTS kas_angkutan (id TEXT PRIMARY KEY, branch TEXT, date TEXT, inputTime TEXT, doNo TEXT, penyaluranNo TEXT, kiosName TEXT, driverName TEXT, transactionType TEXT, description TEXT, amount REAL, adminFee REAL, mealFee REAL, palangFee REAL, solarFee REAL, driverWage REAL, overtimeFee REAL, helperFee REAL, otherFee REAL, notes TEXT);`,
    `CREATE TABLE IF NOT EXISTS kas_umum (id TEXT PRIMARY KEY, branch TEXT, date TEXT, inputTime TEXT, type TEXT, category TEXT, description TEXT, amount REAL, notes TEXT);`,
    `CREATE TABLE IF NOT EXISTS activity_logs (id TEXT PRIMARY KEY, timestamp TEXT, user TEXT, role TEXT, action TEXT, details TEXT);`,
  ];
  if (client.batch) {
    await client.batch(ddl, 'write');
  } else {
    for (const sql of ddl) {
      await client.execute(sql);
    }
  }
  await client.execute(`ALTER TABLE fertilizers ADD COLUMN hppAngkut REAL`).catch(() => {});
  await client.execute(`ALTER TABLE kiosks ADD COLUMN district TEXT`).catch(() => {});
  await client.execute(`ALTER TABLE kiosks ADD COLUMN village TEXT`).catch(() => {});
  await client.execute(`ALTER TABLE payments ADD COLUMN inputTime TEXT`).catch(() => {});
  await client.execute(`ALTER TABLE deposits ADD COLUMN inputTime TEXT`).catch(() => {});
  await client.execute(`ALTER TABLE kas_angkutan ADD COLUMN inputTime TEXT`).catch(() => {});
  await client.execute(`ALTER TABLE kas_umum ADD COLUMN inputTime TEXT`).catch(() => {});
}

export const TABLE_COLUMNS = {
  users: ['id', 'username', 'password', 'name', 'role', 'branch'],
  fertilizers: ['id', 'name', 'priceBuy', 'priceSell', 'hppAngkut', 'stock', 'supplier', 'branch'],
  suppliers: ['id', 'name', 'phone', 'address'],
  drivers: ['id', 'name', 'phone', 'truckNumber', 'branch'],
  kiosks: ['id', 'code', 'name', 'owner', 'address', 'district', 'village', 'phone', 'branch'],
  penebusan: ['id', 'doNo', 'spjbNo', 'date', 'supplierId', 'supplierName', 'fertilizerId', 'fertilizerName', 'qtyTon', 'pricePerTon', 'totalAmount', 'status', 'notes', 'branch'],
  do_expenses: ['id', 'doNo', 'penebusanId', 'date', 'fertilizerId', 'fertilizerName', 'qtyTon', 'driverName', 'vehiclePlate', 'targetWarehouse', 'status', 'notes', 'branch'],
  penyaluran: ['id', 'penyaluranNo', 'nomorPenyaluran', 'sjNo', 'doRefId', 'doNo', 'date', 'kiosId', 'kiosName', 'fertilizerId', 'fertilizerName', 'qtyTon', 'pricePerTon', 'totalAmount', 'dpAmount', 'paymentStatus', 'driverName', 'vehiclePlate', 'deliveryStatus', 'notes', 'branch'],
  payments: ['id', 'penyaluranId', 'doRefId', 'doNo', 'kiosName', 'date', 'inputTime', 'amount', 'paymentMethod', 'notes', 'branch'],
  deposits: ['id', 'kiosId', 'kiosName', 'date', 'inputTime', 'amount', 'notes', 'branch'],
  kas_angkutan: ['id', 'branch', 'date', 'inputTime', 'doNo', 'penyaluranNo', 'kiosName', 'driverName', 'transactionType', 'description', 'amount', 'adminFee', 'mealFee', 'palangFee', 'solarFee', 'driverWage', 'overtimeFee', 'helperFee', 'otherFee', 'notes'],
  kas_umum: ['id', 'branch', 'date', 'inputTime', 'type', 'category', 'description', 'amount', 'notes'],
  activity_logs: ['id', 'timestamp', 'user', 'role', 'action', 'details'],
};

const CLEANUP_TABLES = new Set([
  'fertilizers',
  'suppliers',
  'drivers',
  'kiosks',
  'penebusan',
  'do_expenses',
  'penyaluran',
  'payments',
  'deposits',
  'kas_angkutan',
  'kas_umum',
]);

async function executeChunk(client, statements) {
  for (let j = 0; j < statements.length; j += 250) {
    const chunk = statements.slice(j, j + 250);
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
        await client.execute(stmt).catch(() => {});
      }
    }
  }
}

async function upsertBatch(client, tableName, items, columns) {
  if (!Array.isArray(items) || items.length === 0) return;

  const placeholders = columns.map(() => '?').join(', ');
  const setClause = columns
    .filter((c) => c !== 'id')
    .map((c) => {
      // Preserve existing password if frontend sends empty/omitted password
      if (tableName === 'users' && c === 'password') {
        return `password=COALESCE(NULLIF(excluded.password, ''), users.password)`;
      }
      return `${c}=excluded.${c}`;
    })
    .join(', ');

  const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${setClause}`;
  const statements = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || typeof item !== 'object') continue;
    const itemId = String(
      item.id ||
        item.doNo ||
        item.penyaluranNo ||
        item.nomorPenyaluran ||
        item.kiosId ||
        item.code ||
        item.username ||
        `${tableName.toUpperCase()}-${Date.now()}-${i}`
    );
    const normalizedItem = { ...item, id: itemId };
    const args = columns.map((col) => {
      const val = normalizedItem[col];
      if (val === undefined || val === null) return col === 'id' ? itemId : null;
      if (typeof val === 'object') return JSON.stringify(val);
      return val;
    });
    statements.push({ sql, args });
  }

  await executeChunk(client, statements);
}

export async function syncData(env, fullData = {}, changedTables = null, canManageAdmin = false) {
  const client = getTursoClient(env);
  await ensureTables(client);

  const syncAll = !Array.isArray(changedTables) || changedTables.length === 0;

  if ((syncAll || changedTables.includes('settings')) && fullData.settings && typeof fullData.settings === 'object') {
    const settingStatements = [];
    for (const [key, value] of Object.entries(fullData.settings)) {
      const isAllocationKey = key === 'allocationSheets' || key === 'allocationHistory';
      if (!canManageAdmin && !isAllocationKey) continue;
      const valStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
      settingStatements.push({
        sql: `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
        args: [key, valStr],
      });
    }
    if (settingStatements.length > 0) {
      await executeChunk(client, settingStatements);
    }
  }

  const syncTable = async (tableName, items) => {
    if (!Array.isArray(items)) return;
    const columns = TABLE_COLUMNS[tableName];
    if (!columns) return;

    await upsertBatch(client, tableName, items, columns);

    if (CLEANUP_TABLES.has(tableName)) {
      try {
        const res = await client.execute(`SELECT id FROM ${tableName}`);
        if (res && Array.isArray(res.rows)) {
          const dbIds = res.rows.map((r) => String(r.id || ''));
          const activeSet = new Set(
            items
              .map((item) =>
                String(
                  item.id ||
                    item.doNo ||
                    item.penyaluranNo ||
                    item.nomorPenyaluran ||
                    item.kiosId ||
                    item.code ||
                    item.username ||
                    ''
                )
              )
              .filter(Boolean)
          );
          const idsToDelete = dbIds.filter((id) => id && !activeSet.has(id));
          for (let k = 0; k < idsToDelete.length; k += 50) {
            const chunk = idsToDelete.slice(k, k + 50);
            const placeholders = chunk.map(() => '?').join(', ');
            await client
              .execute({
                sql: `DELETE FROM ${tableName} WHERE id IN (${placeholders})`,
                args: chunk,
              })
              .catch(() => {});
          }
        }
      } catch {
        // Ignore cleanup failure
      }
    }
  };

  if (canManageAdmin && (syncAll || changedTables.includes('users'))) {
    await syncTable('users', fullData.usersList);
  }
  if (syncAll || changedTables.includes('fertilizers')) await syncTable('fertilizers', fullData.fertilizers);
  if (syncAll || changedTables.includes('suppliers')) await syncTable('suppliers', fullData.suppliers);
  if (syncAll || changedTables.includes('drivers')) await syncTable('drivers', fullData.drivers);
  if (syncAll || changedTables.includes('kiosks')) await syncTable('kiosks', fullData.kiosks);
  if (syncAll || changedTables.includes('penebusan')) await syncTable('penebusan', fullData.penebusanList);
  if (syncAll || changedTables.includes('do_expenses')) await syncTable('do_expenses', fullData.doList);
  if (syncAll || changedTables.includes('penyaluran')) await syncTable('penyaluran', fullData.penyaluranList);
  if (syncAll || changedTables.includes('payments')) await syncTable('payments', fullData.payments);
  if (syncAll || changedTables.includes('deposits')) await syncTable('deposits', fullData.deposits);
  if (syncAll || changedTables.includes('kas_angkutan')) await syncTable('kas_angkutan', fullData.kasAngkutanList);
  if (syncAll || changedTables.includes('kas_umum')) await syncTable('kas_umum', fullData.kasUmumList);
  if (syncAll || changedTables.includes('activity_logs')) await syncTable('activity_logs', fullData.activityLogs);

  return { success: true, mode: 'worker', message: 'Data berhasil disinkronkan via Cloudflare Worker ke Turso!' };
}

export async function syncPartial(env, tableName, items, mode = 'append') {
  const columns = TABLE_COLUMNS[tableName];
  if (!columns || tableName === 'users' || tableName === 'activity_logs') {
    throw new Error(`Table ${tableName} tidak didukung untuk partial sync.`);
  }

  const client = getTursoClient(env);
  await ensureTables(client);

  if (mode === 'replace') {
    await client.execute(`DELETE FROM ${tableName}`);
  }

  if (!Array.isArray(items) || items.length === 0) {
    return { success: true, mode: 'worker', message: 'Tidak ada data untuk diimport.' };
  }

  const normalizedItems = items
    .filter((item) => item && typeof item === 'object')
    .map((item, i) => {
      const itemId = String(
        item.id ||
          item.doNo ||
          item.penyaluranNo ||
          item.nomorPenyaluran ||
          item.kiosId ||
          item.code ||
          item.username ||
          `${tableName.toUpperCase()}-${Date.now()}-${i}`
      ).trim();
      const copy = { ...item, id: itemId };
      if (!copy.doNo) copy.doNo = itemId;
      if (!copy.spjbNo) copy.spjbNo = copy.doNo || itemId;
      if (!copy.branch) copy.branch = 'Magetan';
      return copy;
    });

  await upsertBatch(client, tableName, normalizedItems, columns);

  return {
    success: true,
    mode: 'worker',
    message: `Berhasil import ${normalizedItems.length} baris data ke tabel ${tableName} Turso.`,
  };
}

export async function fetchDataGroup(env, group, offset = 0, limit = 600) {
  const client = getTursoClient(env);
  const safeOffset = Math.max(0, Number.parseInt(offset, 10) || 0);
  const safeLimit = Math.min(1000, Math.max(1, Number.parseInt(limit, 10) || 600));

  if (group === 'master') {
    const queries = [
      'SELECT * FROM settings',
      // Never send password column to browser
      'SELECT id, username, name, role, branch FROM users',
      'SELECT * FROM fertilizers',
      'SELECT * FROM suppliers',
      'SELECT * FROM drivers',
      'SELECT * FROM kiosks',
      'SELECT * FROM deposits',
    ];
    let results;
    try {
      results = await client.batch(queries, 'read');
    } catch {
      await ensureTables(client);
      results = await Promise.all(queries.map((sql) => client.execute(sql).catch(() => ({ rows: [] }))));
    }
    const [setRes, usrRes, fertRes, supRes, drvRes, kiosRes, depRes] = results;
    const settings = {};
    for (const row of setRes.rows || []) {
      try {
        settings[row.key] = JSON.parse(row.value);
      } catch {
        settings[row.key] = row.value;
      }
    }
    return {
      success: true,
      mode: 'worker',
      group: 'master',
      data: {
        settings,
        usersList: usrRes.rows || [],
        fertilizers: fertRes.rows || [],
        suppliers: supRes.rows || [],
        drivers: drvRes.rows || [],
        kiosks: kiosRes.rows || [],
        deposits: depRes.rows || [],
      },
    };
  }

  if (group === 'logs') {
    const res = await client
      .execute('SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 200')
      .catch(() => ({ rows: [] }));
    return {
      success: true,
      mode: 'worker',
      group: 'logs',
      data: { activityLogs: res.rows || [] },
    };
  }

  const groupTableMap = {
    penebusan: { table: 'penebusan', key: 'penebusanList' },
    do: { table: 'do_expenses', key: 'doList' },
    penyaluran: { table: 'penyaluran', key: 'penyaluranList' },
    payments: { table: 'payments', key: 'payments' },
    kas_angkutan: { table: 'kas_angkutan', key: 'kasAngkutanList' },
    kas_umum: { table: 'kas_umum', key: 'kasUmumList' },
  };

  const target = groupTableMap[group];
  if (!target) {
    throw new Error(`Group data '${group}' tidak dikenal.`);
  }

  let res;
  try {
    res = await client.execute({
      sql: `SELECT * FROM ${target.table} LIMIT ? OFFSET ?`,
      args: [safeLimit, safeOffset],
    });
  } catch {
    await ensureTables(client);
    res = await client
      .execute({
        sql: `SELECT * FROM ${target.table} LIMIT ? OFFSET ?`,
        args: [safeLimit, safeOffset],
      })
      .catch(() => ({ rows: [] }));
  }

  const rows = res?.rows || [];
  return {
    success: true,
    mode: 'worker',
    group,
    hasMore: rows.length === safeLimit,
    nextOffset: safeOffset + rows.length,
    data: {
      [target.key]: rows,
    },
  };
}

export async function fetchAllData(env) {
  const client = getTursoClient(env);

  const queries = [
    'SELECT * FROM settings',
    // Never send password column to browser
    'SELECT id, username, name, role, branch FROM users',
    'SELECT * FROM fertilizers',
    'SELECT * FROM suppliers',
    'SELECT * FROM drivers',
    'SELECT * FROM kiosks',
    'SELECT * FROM penebusan',
    'SELECT * FROM do_expenses',
    'SELECT * FROM penyaluran',
    'SELECT * FROM payments',
    'SELECT * FROM deposits',
    'SELECT * FROM kas_angkutan',
    'SELECT * FROM kas_umum',
    'SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 500',
  ];

  let results;
  try {
    results = await client.batch(queries, 'read');
  } catch {
    await ensureTables(client);
    results = await Promise.all(
      queries.map((sql) => client.execute(sql).catch(() => ({ rows: [] })))
    );
  }

  const [
    setRes,
    usrRes,
    fertRes,
    supRes,
    drvRes,
    kiosRes,
    penRes,
    doRes,
    salRes,
    payRes,
    depRes,
    kaRes,
    kuRes,
    logRes,
  ] = results;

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
    mode: 'worker',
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

export async function deleteRecords(env, deletions = [], canManageAdmin = false) {
  const client = getTursoClient(env);
  const statements = [];

  for (const entry of deletions) {
    const tableName = String(entry?.tableName || '').trim();
    if (!TABLE_COLUMNS[tableName]) continue;
    if (tableName === 'users' && !canManageAdmin) continue;
    if (tableName === 'activity_logs' && !canManageAdmin) continue;

    const ids = Array.isArray(entry?.ids)
      ? entry.ids.map((id) => String(id || '').trim()).filter(Boolean)
      : [];
    if (ids.length === 0) continue;

    for (let i = 0; i < ids.length; i += 80) {
      const chunk = ids.slice(i, i + 80);
      const placeholders = chunk.map(() => '?').join(', ');
      statements.push({
        sql: `DELETE FROM ${tableName} WHERE id IN (${placeholders})`,
        args: chunk,
      });
    }
  }

  if (statements.length === 0) {
    return { success: true, deletedBatches: 0, message: 'Tidak ada data untuk dihapus.' };
  }

  if (client.batch) {
    await client.batch(statements, 'write');
  } else {
    for (const stmt of statements) {
      await client.execute(stmt);
    }
  }

  return { success: true, mode: 'worker', message: 'Data berhasil dihapus dari Turso Cloud.' };
}

