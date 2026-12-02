/**
 * DokanPro Enterprise ERP - Standalone Node.js & Express Localhost / Hosting Server
 * Developed By: Md. Tarikul Islam
 * Phone: 01312305225
 * Address: Sherpur, Sadar, Sherpur
 */

import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  generateFullSqlDump,
  generateFreshCleanSqlDump,
  generateAdminDeletedSqlDump,
  parseAdminDeletedSqlDump,
  AdminDeletedRecord,
} from './src/utils/sqlExporter';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static assets from dist in production only (dev uses Vite middlewares)
const distPath = path.join(__dirname, 'dist');
if (isProduction && fs.existsSync(distPath)) {
  app.use(express.static(distPath));
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface WsClientMeta {
  clientId: string;
  userId?: string;
  deviceLabel?: string;
  isAlive: boolean;
  connectedAt: number;
}

const wsClients = new Map<WebSocket, WsClientMeta>();
let latestSnapshotCache: any = null;

function readLatestServerSnapshot(): any | null {
  if (latestSnapshotCache) return latestSnapshotCache;
  const snapshotFile = path.join(__dirname, 'erp_data_snapshot.json');
  const backupFile = path.join(__dirname, 'erp_local_backup.json');
  const fileToRead = fs.existsSync(snapshotFile) ? snapshotFile : (fs.existsSync(backupFile) ? backupFile : null);
  if (!fileToRead) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(fileToRead, 'utf-8'));
    const data = parsed?.data || parsed;
    if (data && typeof data === 'object') {
      latestSnapshotCache = data;
      return data;
    }
  } catch {}
  return null;
}

function broadcastSyncUpdate(mergedData: any, sourceClientId?: string): void {
  const payload = JSON.stringify({
    type: 'erp:sync',
    sourceClientId: sourceClientId || '',
    lastUpdatedEpoch: mergedData.lastUpdatedEpoch || Date.now(),
    serverTime: Date.now(),
    data: mergedData,
  });

  for (const [client, meta] of wsClients.entries()) {
    if (client.readyState !== WebSocket.OPEN) continue;
    if (sourceClientId && meta.clientId && meta.clientId === sourceClientId) continue;
    try {
      client.send(payload);
    } catch {}
  }
}

function countBusinessRecords(state: any): number {
  if (!state || typeof state !== 'object') return 0;
  const data = state.data && typeof state.data === 'object' && !state.products ? state.data : state;
  const keys = [
    'products',
    'saleInvoices',
    'purchaseInvoices',
    'parties',
    'expenseVouchers',
    'salesOrders',
    'dayBookEntries',
    'cashAdjustments',
    'installmentSchemes',
    'employees',
    'employeeAttendances',
    'advanceSalaries',
    'payrollHistory',
    'categories',
    'quotations',
    'purchaseOrders',
    'saleReturns',
    'purchaseReturns',
  ];
  let count = 0;
  for (const k of keys) {
    if (Array.isArray(data[k])) count += data[k].length;
  }
  if (Array.isArray(data.wallets)) {
    for (const w of data.wallets) {
      if (w && Number(w.balance || 0) !== 0) count += 1;
    }
  }
  return count;
}

function writeDatabaseSqlEverywhere(sqlDump: string): { written: boolean; size: number; updatedAt: string } {
  const rootSqlFile = path.join(__dirname, 'database.sql');
  const publicDir = path.join(__dirname, 'public');
  const publicSqlFile = path.join(publicDir, 'database.sql');
  const storageDir = path.join(__dirname, 'erp_storage');
  const storageSqlFile = path.join(storageDir, 'database.sql');
  let written = false;

  try {
    fs.writeFileSync(rootSqlFile, sqlDump, 'utf-8');
    written = true;
  } catch (err) {
    console.warn('Failed to write root database.sql:', err);
  }
  try {
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
    fs.writeFileSync(publicSqlFile, sqlDump, 'utf-8');
    written = true;
  } catch {}
  try {
    if (!fs.existsSync(storageDir)) fs.mkdirSync(storageDir, { recursive: true });
    fs.writeFileSync(storageSqlFile, sqlDump, 'utf-8');
    written = true;
  } catch {}

  let size = Buffer.byteLength(sqlDump, 'utf-8');
  let updatedAt = new Date().toISOString();
  try {
    if (fs.existsSync(rootSqlFile)) {
      const st = fs.statSync(rootSqlFile);
      size = st.size;
      updatedAt = st.mtime.toISOString();
    }
  } catch {}

  return { written, size, updatedAt };
}

function getSqlFileHealthInfo() {
  const candidates = [
    path.join(__dirname, 'database.sql'),
    path.join(__dirname, 'erp_storage', 'database.sql'),
    path.join(__dirname, 'public', 'database.sql'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      try {
        const st = fs.statSync(filePath);
        return {
          exists: true,
          connected: true,
          size: st.size,
          updatedAt: st.mtime.toISOString(),
        };
      } catch {}
    }
  }
  return {
    exists: false,
    connected: true,
    size: 0,
    updatedAt: null as string | null,
  };
}

// API Health Check
app.get('/api/health', (_req: Request, res: Response) => {
  const snap = readLatestServerSnapshot();
  const sqlInfo = getSqlFileHealthInfo();
  res.json({
    status: 'online',
    app: 'DokanPro Enterprise ERP Localhost/Hosting Server',
    version: '5.2.0',
    db_connected: true,
    sql_file_connected: sqlInfo.connected,
    sql_file_exists: sqlInfo.exists,
    sql_file_size: sqlInfo.size,
    sql_file_updated_at: sqlInfo.updatedAt,
    storage_protected: true,
    active_snapshot_source: snap ? 'server_snapshot_and_sql' : null,
    has_snapshot: Boolean(snap),
    last_updated_epoch: Number(snap?.lastUpdatedEpoch || 0),
    record_count: countBusinessRecords(snap),
    realtimeWs: true,
    connectedClients: wsClients.size,
    developer: 'Md. Tarikul Islam (Phone: 01312305225, Sherpur, Sadar, Sherpur)',
    timestamp: new Date().toISOString(),
    server_time: new Date().toISOString(),
  });
});

// Helper to merge two lists by entity id, preserving all existing and new records
function mergeCollection(existingList: any, incomingList: any, deletedIds?: Set<string>): any[] {
  if (!Array.isArray(existingList) && !Array.isArray(incomingList)) return [];
  if (!Array.isArray(existingList)) return (Array.isArray(incomingList) ? incomingList : []).filter(item => !deletedIds?.has(String(item?.id)));
  if (!Array.isArray(incomingList)) return existingList.filter(item => !deletedIds?.has(String(item?.id)));
  if (incomingList.length === 0) return existingList.filter(item => !deletedIds?.has(String(item?.id)));

  const map = new Map<string, any>();
  for (const item of existingList) {
    if (item && item.id !== undefined && item.id !== null) {
      if (!deletedIds?.has(String(item.id))) {
        map.set(String(item.id), item);
      }
    }
  }
  for (const item of incomingList) {
    if (item && item.id !== undefined && item.id !== null) {
      if (!deletedIds?.has(String(item.id))) {
        const existing = map.get(String(item.id));
        if (existing) {
          map.set(String(item.id), { ...existing, ...item });
        } else {
          map.set(String(item.id), item);
        }
      }
    }
  }
  return Array.from(map.values());
}

// Deeply merge incoming ERP payload with existing server state
function mergeErpData(existing: any, incoming: any): any {
  if (!existing || typeof existing !== 'object' || Object.keys(existing).length === 0) {
    const cleanIncoming = { ...(incoming?.data || incoming || {}) };
    delete cleanIncoming.sourceClientId;
    delete cleanIncoming.changedKeys;
    delete cleanIncoming.baseServerEpoch;
    cleanIncoming.lastUpdatedEpoch = Math.max(Date.now(), Number(cleanIncoming.lastUpdatedEpoch) || 0);
    return cleanIncoming;
  }
  if (!incoming || typeof incoming !== 'object') return existing;

  const resolvedExisting = existing.data || existing;
  const resolvedIncoming = { ...(incoming.data || incoming) };
  const changedKeysList: string[] | null = Array.isArray(resolvedIncoming.changedKeys) && resolvedIncoming.changedKeys.length > 0
    ? resolvedIncoming.changedKeys.map(String)
    : null;
  const changedSet = changedKeysList ? new Set<string>(changedKeysList) : null;

  // Strip transient sync transport metadata before persisting
  delete resolvedIncoming.sourceClientId;
  delete resolvedIncoming.changedKeys;
  delete resolvedIncoming.baseServerEpoch;

  // If this is a full system wipe/reset, bypass merging and overwrite server state cleanly
  if (resolvedIncoming.is_reset_wipe || incoming.is_reset_wipe) {
    return {
      ...resolvedIncoming,
      is_reset_wipe: false,
      products: Array.isArray(resolvedIncoming.products) ? resolvedIncoming.products : [],
      saleInvoices: Array.isArray(resolvedIncoming.saleInvoices) ? resolvedIncoming.saleInvoices : [],
      purchaseInvoices: Array.isArray(resolvedIncoming.purchaseInvoices) ? resolvedIncoming.purchaseInvoices : [],
      parties: Array.isArray(resolvedIncoming.parties) ? resolvedIncoming.parties : [],
      deletedProductIds: [],
      deletedSaleInvoices: [],
      deletedPurchaseInvoices: [],
      deletedEntityIds: {},
      lastUpdatedEpoch: Math.max(Date.now(), Number(resolvedIncoming.lastUpdatedEpoch) || 0),
    };
  }

  // Merge Company Settings carefully (only apply incoming settings if full push or companySettings changed)
  const existingSettings = resolvedExisting.companySettings || {};
  const incomingSettings = (!changedSet || changedSet.has('companySettings')) ? (resolvedIncoming.companySettings || {}) : {};
  const mergedSettings = {
    ...existingSettings,
    ...incomingSettings,
  };

  const resolvedName = incomingSettings.name || incomingSettings.companyName || existingSettings.name || existingSettings.companyName;
  if (resolvedName) {
    mergedSettings.name = resolvedName;
  }
  if (!mergedSettings.phone && existingSettings.phone) mergedSettings.phone = existingSettings.phone;
  if (!mergedSettings.address && existingSettings.address) mergedSettings.address = existingSettings.address;
  if (!mergedSettings.email && existingSettings.email) mergedSettings.email = existingSettings.email;

  // Merge per-collection tombstone IDs so Admin-deleted records never resurrect on sync
  const existingTombstones = (resolvedExisting.deletedEntityIds && typeof resolvedExisting.deletedEntityIds === 'object') ? resolvedExisting.deletedEntityIds : {};
  const incomingTombstones = (resolvedIncoming.deletedEntityIds && typeof resolvedIncoming.deletedEntityIds === 'object') ? resolvedIncoming.deletedEntityIds : {};
  const mergedTombstones: Record<string, string[]> = {};
  const allTombstoneKeys = new Set<string>([
    ...Object.keys(existingTombstones),
    ...Object.keys(incomingTombstones),
  ]);
  for (const key of allTombstoneKeys) {
    const combined = new Set<string>([
      ...(Array.isArray(existingTombstones[key]) ? existingTombstones[key].map(String) : []),
      ...(Array.isArray(incomingTombstones[key]) ? incomingTombstones[key].map(String) : []),
    ].filter(Boolean));
    if (combined.size > 0) {
      mergedTombstones[key] = Array.from(combined);
    }
  }
  const getTombstoneSet = (key: string, extra?: string[]): Set<string> => {
    const s = new Set<string>(mergedTombstones[key] || []);
    if (extra) extra.filter(Boolean).forEach(id => s.add(String(id)));
    return s;
  };

  const deletedSaleIds = getTombstoneSet('saleInvoices', [
    ...((resolvedExisting.deletedSaleInvoices || []).map((d: any) => String(d?.originalInvoiceId || d?.id || d?.invoiceId || ''))),
    ...((resolvedIncoming.deletedSaleInvoices || []).map((d: any) => String(d?.originalInvoiceId || d?.id || d?.invoiceId || ''))),
  ]);

  const deletedPurchaseIds = getTombstoneSet('purchaseInvoices', [
    ...((resolvedExisting.deletedPurchaseInvoices || []).map((d: any) => String(d?.originalPurchaseId || d?.id || d?.billNumber || ''))),
    ...((resolvedIncoming.deletedPurchaseInvoices || []).map((d: any) => String(d?.originalPurchaseId || d?.id || d?.billNumber || ''))),
  ]);

  const deletedProductIds = getTombstoneSet('products', [
    ...((resolvedExisting.deletedProductIds || []).map((d: any) => String(d))),
    ...((resolvedIncoming.deletedProductIds || []).map((d: any) => String(d))),
  ]);

  // Helper: only merge incoming collection if it was actually modified (when changedKeys is provided)
  // This prevents an un-updated client from overwriting newer server items in unrelated collections!
  const pickAndMergeCollection = (key: string, tombstoneSet?: Set<string>): any[] => {
    const existingArr = Array.isArray(resolvedExisting[key]) ? resolvedExisting[key] : [];
    const incomingArr = Array.isArray(resolvedIncoming[key]) ? resolvedIncoming[key] : undefined;
    if (changedSet && !changedSet.has(key)) {
      return existingArr.filter((item: any) => !tombstoneSet?.has(String(item?.id)));
    }
    return mergeCollection(existingArr, incomingArr, tombstoneSet);
  };

  const merged: any = {
    ...resolvedExisting,
    ...(changedSet ? {} : resolvedIncoming),
    companySettings: mergedSettings,
    deletedEntityIds: mergedTombstones,
    products: pickAndMergeCollection('products', deletedProductIds),
    deletedProductIds: Array.from(deletedProductIds),
    categories: pickAndMergeCollection('categories', getTombstoneSet('categories')),
    parties: pickAndMergeCollection('parties', getTombstoneSet('parties')),
    wallets: pickAndMergeCollection('wallets', getTombstoneSet('wallets')),
    saleInvoices: pickAndMergeCollection('saleInvoices', deletedSaleIds),
    deletedSaleInvoices: pickAndMergeCollection('deletedSaleInvoices', getTombstoneSet('deletedSaleInvoices')),
    saleReturns: pickAndMergeCollection('saleReturns', getTombstoneSet('saleReturns')),
    purchaseInvoices: pickAndMergeCollection('purchaseInvoices', deletedPurchaseIds),
    deletedPurchaseInvoices: pickAndMergeCollection('deletedPurchaseInvoices', getTombstoneSet('deletedPurchaseInvoices')),
    purchaseReturns: pickAndMergeCollection('purchaseReturns', getTombstoneSet('purchaseReturns')),
    purchaseOrders: pickAndMergeCollection('purchaseOrders', getTombstoneSet('purchaseOrders')),
    quotations: pickAndMergeCollection('quotations', getTombstoneSet('quotations')),
    salesOrders: pickAndMergeCollection('salesOrders', getTombstoneSet('salesOrders')),
    expiredReturnLogs: pickAndMergeCollection('expiredReturnLogs', getTombstoneSet('expiredReturnLogs')),
    installmentSchemes: pickAndMergeCollection('installmentSchemes', getTombstoneSet('installmentSchemes')),
    employees: pickAndMergeCollection('employees', getTombstoneSet('employees')),
    employeeAttendances: pickAndMergeCollection('employeeAttendances', getTombstoneSet('employeeAttendances')),
    advanceSalaries: pickAndMergeCollection('advanceSalaries', getTombstoneSet('advanceSalaries')),
    payrollHistory: pickAndMergeCollection('payrollHistory', getTombstoneSet('payrollHistory')),
    expenseCategories: pickAndMergeCollection('expenseCategories', getTombstoneSet('expenseCategories')),
    expenseVouchers: pickAndMergeCollection('expenseVouchers', getTombstoneSet('expenseVouchers')),
    dayBookEntries: pickAndMergeCollection('dayBookEntries', getTombstoneSet('dayBookEntries')),
    cashAdjustments: pickAndMergeCollection('cashAdjustments', getTombstoneSet('cashAdjustments')),
    activityLogs: pickAndMergeCollection('activityLogs', getTombstoneSet('activityLogs')),
    users: pickAndMergeCollection('users', getTombstoneSet('users')),
    warrantyPolicies: pickAndMergeCollection('warrantyPolicies', getTombstoneSet('warrantyPolicies')),
    warrantyRecords: pickAndMergeCollection('warrantyRecords', getTombstoneSet('warrantyRecords')),
    warrantyClaims: pickAndMergeCollection('warrantyClaims', getTombstoneSet('warrantyClaims')),
    smsLogs: pickAndMergeCollection('smsLogs', getTombstoneSet('smsLogs')),
    diseaseMaster: pickAndMergeCollection('diseaseMaster'),
    diseaseCategories: pickAndMergeCollection('diseaseCategories'),
    smsConfig: (!changedSet || changedSet.has('smsConfig'))
      ? { ...(resolvedExisting.smsConfig || {}), ...(resolvedIncoming.smsConfig || {}) }
      : (resolvedExisting.smsConfig || {}),
    language: (!changedSet || changedSet.has('language')) ? (resolvedIncoming.language || resolvedExisting.language) : resolvedExisting.language,
    theme: (!changedSet || changedSet.has('theme')) ? (resolvedIncoming.theme || resolvedExisting.theme) : resolvedExisting.theme,
    lastUpdatedEpoch: Math.max(
      Date.now(),
      Number(resolvedIncoming.lastUpdatedEpoch) || 0,
      Number(resolvedExisting.lastUpdatedEpoch) || 0
    ),
  };

  return merged;
}

function persistMergedSync(incomingData: any, sourceClientId?: string): any {
  const backupFile = path.join(__dirname, 'erp_local_backup.json');
  const snapshotFile = path.join(__dirname, 'erp_data_snapshot.json');
  const publicSnapshotFile = path.join(__dirname, 'public', 'erp_data_snapshot.json');
  const storageDir = path.join(__dirname, 'erp_storage');

  let existingData: any = readLatestServerSnapshot() || {};
  if (!existingData || Object.keys(existingData).length === 0) {
    const fileToRead = fs.existsSync(snapshotFile) ? snapshotFile : (fs.existsSync(backupFile) ? backupFile : null);
    if (fileToRead) {
      try {
        existingData = JSON.parse(fs.readFileSync(fileToRead, 'utf-8'));
      } catch {}
    }
  }

  const mergedData = mergeErpData(existingData, incomingData);
  latestSnapshotCache = mergedData;
  const jsonStr = JSON.stringify(mergedData, null, 2);

  fs.writeFileSync(backupFile, jsonStr, 'utf-8');
  fs.writeFileSync(snapshotFile, jsonStr, 'utf-8');
  try {
    if (!fs.existsSync(storageDir)) {
      fs.mkdirSync(storageDir, { recursive: true });
    }
    fs.writeFileSync(path.join(storageDir, 'erp_data_snapshot.json'), jsonStr, 'utf-8');
  } catch {}
  try {
    if (!fs.existsSync(path.join(__dirname, 'public'))) {
      fs.mkdirSync(path.join(__dirname, 'public'), { recursive: true });
    }
    fs.writeFileSync(publicSnapshotFile, jsonStr, 'utf-8');
  } catch {}

  try {
    const sqlDump = generateFullSqlDump(mergedData);
    writeDatabaseSqlEverywhere(sqlDump);
  } catch (sqlErr) {
    console.warn('Failed to write database.sql:', sqlErr);
  }

  broadcastSyncUpdate(mergedData, sourceClientId);
  return mergedData;
}

// Database Sync Route (/api/sync and /api.php)
const handleSyncPost = (req: Request, res: Response) => {
  try {
    const incomingData = req.body;
    if (!incomingData || typeof incomingData !== 'object' || Array.isArray(incomingData)) {
      return res.status(400).json({ success: false, message: 'Invalid sync payload.' });
    }

    const sourceClientId = String(req.headers['x-client-id'] || incomingData.sourceClientId || '');
    const mergedData = persistMergedSync(incomingData, sourceClientId);
    const sqlInfo = getSqlFileHealthInfo();

    res.json({
      success: true,
      db_synced: sqlInfo.exists,
      sql_file_synced: sqlInfo.exists,
      sql_file_size: sqlInfo.size,
      message: 'Data merged, snapshot saved, database.sql updated, and live devices notified.',
      timestamp: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      lastUpdatedEpoch: mergedData.lastUpdatedEpoch,
      ...mergedData,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Sync error' });
  }
};

// Lightweight activity-only append endpoint (used on login/logout so stale devices never overwrite shop data)
const handleSyncActivityPost = (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ success: false, message: 'Invalid activity payload.' });
    }
    const log = body.activityLog;
    if (!log || typeof log !== 'object' || !log.id || !log.actionType) {
      return res.status(400).json({ success: false, message: 'Missing activityLog details.' });
    }

    const sourceClientId = String(req.headers['x-client-id'] || body.sourceClientId || '');
    const existingData = readLatestServerSnapshot() || {};
    const existingLogs = Array.isArray(existingData.activityLogs) ? existingData.activityLogs : [];
    const mergedLogs = [log, ...existingLogs.filter((item: any) => String(item?.id) !== String(log.id))].slice(0, 1000);

    const mergedData = persistMergedSync(
      {
        activityLogs: mergedLogs,
        changedKeys: ['activityLogs'],
        lastUpdatedEpoch: Date.now(),
      },
      sourceClientId
    );
    const sqlInfo = getSqlFileHealthInfo();

    return res.json({
      success: true,
      db_synced: sqlInfo.exists,
      sql_file_synced: sqlInfo.exists,
      lastUpdatedEpoch: mergedData.lastUpdatedEpoch,
      ...mergedData,
      data: mergedData,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Activity sync failed' });
  }
};

const handleSyncGet = (_req: Request, res: Response) => {
  try {
    const resolved = readLatestServerSnapshot();
    if (resolved) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({
        success: true,
        ...resolved,
        data: resolved,
        timestamp: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        lastUpdatedEpoch: resolved.lastUpdatedEpoch || Date.now(),
      });
    } else {
      res.json({ success: true, data: null, empty: true });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Sync read failed' });
  }
};

// Separate Admin Deleted Records SQL Archive helpers
function loadAdminDeletedArchiveRecords(): AdminDeletedRecord[] {
  const storageArchive = path.join(__dirname, 'erp_storage', 'admin_deleted_archive.json');
  const rootArchive = path.join(__dirname, 'admin_deleted_archive.json');
  const fileToRead = fs.existsSync(storageArchive) ? storageArchive : (fs.existsSync(rootArchive) ? rootArchive : null);
  if (fileToRead) {
    try {
      const parsed = JSON.parse(fs.readFileSync(fileToRead, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
  }

  // Fallback: parse directly from admin_deleted_records.sql if present
  const storageSql = path.join(__dirname, 'erp_storage', 'admin_deleted_records.sql');
  const rootSql = path.join(__dirname, 'admin_deleted_records.sql');
  const sqlToRead = fs.existsSync(storageSql) ? storageSql : (fs.existsSync(rootSql) ? rootSql : null);
  if (sqlToRead) {
    try {
      const sqlText = fs.readFileSync(sqlToRead, 'utf-8');
      const parsedFromSql = parseAdminDeletedSqlDump(sqlText);
      if (parsedFromSql.length > 0) return parsedFromSql;
    } catch {}
  }
  return [];
}

function saveAdminDeletedArchiveRecords(records: AdminDeletedRecord[], shopName?: string): void {
  const storageDir = path.join(__dirname, 'erp_storage');
  if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
  }
  const archiveJsonStr = JSON.stringify(records, null, 2);
  fs.writeFileSync(path.join(storageDir, 'admin_deleted_archive.json'), archiveJsonStr, 'utf-8');
  const resolvedShop = shopName || records[0]?.shopName || getCurrentShopName();
  const sqlContent = generateAdminDeletedSqlDump(records, resolvedShop);
  fs.writeFileSync(path.join(storageDir, 'admin_deleted_records.sql'), sqlContent, 'utf-8');
  fs.writeFileSync(path.join(__dirname, 'admin_deleted_records.sql'), sqlContent, 'utf-8');
}

function getKnownAdminUsers(): Array<{ id?: string; username?: string; role?: string }> {
  const snapshotFile = path.join(__dirname, 'erp_data_snapshot.json');
  const backupFile = path.join(__dirname, 'erp_local_backup.json');
  const fileToRead = fs.existsSync(snapshotFile) ? snapshotFile : (fs.existsSync(backupFile) ? backupFile : null);
  if (!fileToRead) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(fileToRead, 'utf-8'));
    const data = parsed.data || parsed;
    if (Array.isArray(data?.users)) {
      return data.users.filter((u: any) => String(u?.role || '').toUpperCase() === 'ADMIN');
    }
  } catch {}
  return [];
}

function verifyAdminRequest(req: Request): boolean {
  const roleHeader = String(req.headers['x-admin-role'] || '').toUpperCase();
  if (roleHeader !== 'ADMIN') return false;
  const knownAdmins = getKnownAdminUsers();
  if (knownAdmins.length === 0) return true;
  const headerId = String(req.headers['x-admin-id'] || '');
  const headerUser = String(req.headers['x-admin-username'] || '').toLowerCase();
  return knownAdmins.some(
    a => (headerId && String(a.id || '') === headerId) || (headerUser && String(a.username || '').toLowerCase() === headerUser)
  );
}

function getCurrentShopName(): string {
  const snapshotFile = path.join(__dirname, 'erp_data_snapshot.json');
  const backupFile = path.join(__dirname, 'erp_local_backup.json');
  const fileToRead = fs.existsSync(snapshotFile) ? snapshotFile : (fs.existsSync(backupFile) ? backupFile : null);
  if (!fileToRead) return 'DokanPro ERP';
  try {
    const parsed = JSON.parse(fs.readFileSync(fileToRead, 'utf-8'));
    const data = parsed.data || parsed;
    return data?.companySettings?.name || 'DokanPro ERP';
  } catch {
    return 'DokanPro ERP';
  }
}

const handleAdminDeletedArchiveGet = (req: Request, res: Response) => {
  try {
    if (!verifyAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        message: 'Admin authorization required to access separate SQL archive.',
      });
    }
    const records = loadAdminDeletedArchiveRecords();
    return res.json({
      success: true,
      records,
      totalCount: records.length,
      fileName: 'admin_deleted_records.sql',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const handleAdminDeletedArchivePost = (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const incomingRaw: any[] = Array.isArray(body.records)
      ? body.records
      : (body.record && typeof body.record === 'object' ? [body.record] : []);

    const knownAdmins = getKnownAdminUsers();
    const validRecords: AdminDeletedRecord[] = incomingRaw.filter((rec: any) => {
      if (!rec || typeof rec !== 'object') return false;
      if (!rec.archiveId || !rec.entityType || !rec.recordId) return false;
      if (String(rec.deletedByRole || '').toUpperCase() !== 'ADMIN') return false;
      if (knownAdmins.length > 0) {
        const recId = String(rec.deletedById || '');
        const recUser = String(rec.deletedByUsername || '').toLowerCase();
        const matchesAdmin = knownAdmins.some(
          a => (recId && String(a.id || '') === recId) || (recUser && String(a.username || '').toLowerCase() === recUser)
        );
        if (!matchesAdmin) return false;
      }
      return true;
    });

    if (validRecords.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Admin authorization required for separate SQL archive.',
      });
    }

    const existing = loadAdminDeletedArchiveRecords();
    const byId = new Map<string, AdminDeletedRecord>();
    for (const item of existing) {
      if (item?.archiveId) byId.set(String(item.archiveId), item);
    }
    for (const item of validRecords) {
      byId.set(String(item.archiveId), item);
    }
    const merged = Array.from(byId.values());
    saveAdminDeletedArchiveRecords(merged, validRecords[0]?.shopName);

    return res.json({
      success: true,
      archivedCount: merged.length,
      addedCount: validRecords.length,
      fileName: 'admin_deleted_records.sql',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const handleAdminDeletedArchiveRemove = (req: Request, res: Response) => {
  try {
    if (!verifyAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        message: 'Admin authorization required to modify separate SQL archive.',
      });
    }
    const body = req.body || {};
    const idsToRemove = new Set<string>(
      Array.isArray(body.archiveIds)
        ? body.archiveIds.map(String)
        : body.archiveId
          ? [String(body.archiveId)]
          : []
    );

    if (idsToRemove.size === 0) {
      return res.status(400).json({ success: false, message: 'No archiveId provided.' });
    }

    const existing = loadAdminDeletedArchiveRecords();
    const remaining = existing.filter(item => item?.archiveId && !idsToRemove.has(String(item.archiveId)));
    saveAdminDeletedArchiveRecords(remaining);

    return res.json({
      success: true,
      remainingCount: remaining.length,
      records: remaining,
      fileName: 'admin_deleted_records.sql',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const handleAdminDeletedSqlDownload = (req: Request, res: Response) => {
  try {
    if (!verifyAdminRequest(req)) {
      return res.status(403).send('-- Error: Admin authorization required to download admin_deleted_records.sql');
    }
    const records = loadAdminDeletedArchiveRecords();
    const shopName = getCurrentShopName();
    const sqlContent = generateAdminDeletedSqlDump(records, shopName);
    const storageDir = path.join(__dirname, 'erp_storage');
    try {
      if (!fs.existsSync(storageDir)) {
        fs.mkdirSync(storageDir, { recursive: true });
      }
      fs.writeFileSync(path.join(storageDir, 'admin_deleted_records.sql'), sqlContent, 'utf-8');
      fs.writeFileSync(path.join(__dirname, 'admin_deleted_records.sql'), sqlContent, 'utf-8');
    } catch {}

    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="admin_deleted_records.sql"');
    return res.send(sqlContent);
  } catch (err: any) {
    return res.status(500).send(`-- Error generating admin_deleted_records.sql: ${err.message}`);
  }
};

app.get('/api/admin-deleted-archive', handleAdminDeletedArchiveGet);
app.post('/api/admin-deleted-archive', handleAdminDeletedArchivePost);
app.post('/api/admin-deleted-archive/remove', handleAdminDeletedArchiveRemove);
app.get('/api/download-admin-deleted-sql', handleAdminDeletedSqlDownload);
app.get('/download-admin-deleted-sql', handleAdminDeletedSqlDownload);
app.get('/admin_deleted_records.sql', handleAdminDeletedSqlDownload);

app.post('/api/sync', handleSyncPost);
app.post('/api/sync-activity', handleSyncActivityPost);
app.post('/api.php', (req: Request, res: Response) => {
  if (req.query.action === 'archive_admin_deleted') {
    return handleAdminDeletedArchivePost(req, res);
  }
  if (req.query.action === 'remove_admin_deleted_archive') {
    return handleAdminDeletedArchiveRemove(req, res);
  }
  if (req.query.action === 'sync_activity') {
    return handleSyncActivityPost(req, res);
  }
  return handleSyncPost(req, res);
});
app.get('/api/sync', handleSyncGet);
app.get('/api.php', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  if (req.query.action === 'health') {
    const snap = readLatestServerSnapshot();
    const sqlInfo = getSqlFileHealthInfo();
    return res.json({
      status: 'online',
      app: 'DokanPro Enterprise ERP API',
      version: '5.2.0',
      db_connected: true,
      sql_file_connected: sqlInfo.connected,
      sql_file_exists: sqlInfo.exists,
      sql_file_size: sqlInfo.size,
      sql_file_updated_at: sqlInfo.updatedAt,
      storage_protected: true,
      active_snapshot_source: snap ? 'server_snapshot_and_sql' : null,
      has_snapshot: Boolean(snap),
      last_updated_epoch: Number(snap?.lastUpdatedEpoch || 0),
      record_count: countBusinessRecords(snap),
      realtimeWs: true,
      connectedClients: wsClients.size,
      developer: 'Md. Tarikul Islam (Phone: 01312305225, Sherpur, Sadar, Sherpur)',
      server_time: new Date().toISOString(),
    });
  }
  if (req.query.action === 'get_admin_deleted_archive') {
    return handleAdminDeletedArchiveGet(req, res);
  }
  if (req.query.action === 'download_admin_deleted_sql') {
    return handleAdminDeletedSqlDownload(req, res);
  }
  if (req.query.action === 'download_sql') {
    return handleSqlDownload(req, res);
  }
  if (req.query.action === 'download_fresh_sql') {
    return handleFreshSqlDownload(req, res);
  }
  return handleSyncGet(req, res);
});

// Outbound IP Detection Route for SMS IP Whitelisting
app.get('/api/get-ip', async (req: Request, res: Response) => {
  try {
    let publicIp = '';
    try {
      const ipRes = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(4000) });
      if (ipRes.ok) {
        const ipData = (await ipRes.json()) as any;
        publicIp = ipData.ip || '';
      }
    } catch {
      // Fallback if ipify fails
    }

    const clientIp =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      '127.0.0.1';

    res.json({
      success: true,
      serverIp: publicIp || clientIp,
      clientIp,
      ip: publicIp || clientIp,
      message: 'Server outbound IP fetched successfully.',
    });
  } catch (err: any) {
    res.json({ success: false, error: err.message, ip: '127.0.0.1' });
  }
});

// Production SMS Proxy Route
app.post('/api/send-sms', async (req: Request, res: Response) => {
  try {
    const { url, method = 'POST', format = 'form', payload = {}, headers = {} } = req.body || {};

    if (!url || typeof url !== 'string') {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }

    let parsedGatewayUrl: URL;
    try {
      parsedGatewayUrl = new URL(url.trim());
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid SMS gateway URL.' });
    }
    if (parsedGatewayUrl.protocol !== 'http:' && parsedGatewayUrl.protocol !== 'https:') {
      return res.status(400).json({ success: false, message: 'Only HTTP/HTTPS SMS gateway URLs are supported.' });
    }
    const blockedHosts = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0', '169.254.169.254', 'metadata.google.internal']);
    if (blockedHosts.has(parsedGatewayUrl.hostname.toLowerCase()) || parsedGatewayUrl.hostname.startsWith('169.254.')) {
      return res.status(400).json({ success: false, message: 'Internal/metadata addresses are not allowed.' });
    }

    let targetUrl = parsedGatewayUrl.toString();
    const requestHeaders: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) DokanPro ERP SMS Client',
      'Accept': '*/*',
      ...headers,
    };

    let requestInit: RequestInit = {
      method: method.toUpperCase(),
      headers: requestHeaders,
    };

    if (method.toUpperCase() === 'GET') {
      const urlObj = new URL(targetUrl);
      for (const [k, v] of Object.entries(payload)) {
        if (v !== undefined && v !== null && String(v).length > 0) {
          urlObj.searchParams.set(k, String(v));
        }
      }
      targetUrl = urlObj.toString();
    } else {
      if (format === 'json') {
        requestHeaders['Content-Type'] = 'application/json';
        requestInit.body = JSON.stringify(payload);
      } else {
        requestHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
        const formParams = new URLSearchParams();
        for (const [k, v] of Object.entries(payload)) {
          if (v !== undefined && v !== null) {
            formParams.append(k, String(v));
          }
        }
        requestInit.body = formParams.toString();
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    requestInit.signal = controller.signal;

    const fetchResponse = await fetch(targetUrl, requestInit);
    clearTimeout(timeoutId);

    const responseText = await fetchResponse.text();
    const isHttpOk = fetchResponse.ok;

    let isSuccess = isHttpOk;
    const lowerText = responseText.toLowerCase();

    if (
      lowerText.includes('invalid') ||
      lowerText.includes('fail') ||
      lowerText.includes('error') ||
      lowerText.includes('missing') ||
      lowerText.includes('incorrect') ||
      lowerText.includes('insufficient') ||
      lowerText.includes('denied') ||
      lowerText.includes('unauthorized') ||
      lowerText.includes('not whitelisted')
    ) {
      isSuccess = false;
    } else if (isHttpOk) {
      isSuccess = true;
    }

    if (
      lowerText.includes('status":"sent"') ||
      lowerText.includes('status": "sent"') ||
      lowerText.includes('status":"success"') ||
      lowerText.includes('response_code":202') ||
      lowerText.includes('response_code": 202') ||
      lowerText.includes('sms submitted successfully') ||
      lowerText.includes('status:sent') ||
      lowerText.includes('1900') ||
      lowerText.includes('success') ||
      lowerText.includes('sent')
    ) {
      isSuccess = true;
    }

    res.json({
      success: isSuccess,
      httpStatus: fetchResponse.status,
      responseText,
      targetUrl,
    });
  } catch (err: any) {
    console.error('[Production Express SMS Proxy Error]:', err);
    res.json({
      success: false,
      error: err?.message || 'Failed to connect to SMS Gateway',
      responseText: `Gateway Connection Error: ${err?.message || 'Timeout/Network issue'}`,
    });
  }
});

// Download SQL dump route
const handleSqlDownload = (req: Request, res: Response) => {
  const snapshotFile = path.join(__dirname, 'erp_data_snapshot.json');
  const backupFile = path.join(__dirname, 'erp_local_backup.json');
  const rootSqlFile = path.join(__dirname, 'database.sql');
  const fileToRead = fs.existsSync(snapshotFile) ? snapshotFile : (fs.existsSync(backupFile) ? backupFile : null);

  if (fileToRead) {
    try {
      const content = fs.readFileSync(fileToRead, 'utf-8');
      const data = JSON.parse(content);
      const state = data.data || data;
      const sqlDump = generateFullSqlDump(state);
      writeDatabaseSqlEverywhere(sqlDump);
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="dokanpro_database.sql"');
      return res.send(sqlDump);
    } catch {}
  }

  if (fs.existsSync(rootSqlFile)) {
    return res.download(rootSqlFile, 'dokanpro_database.sql');
  }
  res.status(404).send('database.sql not found');
};

app.get('/api/download-sql', handleSqlDownload);
app.get('/download-database-sql', handleSqlDownload);
app.get('/database.sql', handleSqlDownload);

// Download Fresh Clean SQL (Zero Transactions) route
const handleFreshSqlDownload = (req: Request, res: Response) => {
  const freshSqlPath = path.join(__dirname, 'fresh_database.sql');
  const publicFreshSqlPath = path.join(__dirname, 'public', 'fresh_database.sql');
  
  const freshSqlDump = generateFreshCleanSqlDump();
  try {
    fs.writeFileSync(freshSqlPath, freshSqlDump, 'utf-8');
    if (!fs.existsSync(path.join(__dirname, 'public'))) {
      fs.mkdirSync(path.join(__dirname, 'public'), { recursive: true });
    }
    fs.writeFileSync(publicFreshSqlPath, freshSqlDump, 'utf-8');
  } catch {}

  res.setHeader('Content-Type', 'application/sql; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="dokanpro_fresh_clean_database.sql"');
  return res.send(freshSqlDump);
};

app.get('/api/download-fresh-sql', handleFreshSqlDownload);
app.get('/download-fresh-sql', handleFreshSqlDownload);
app.get('/fresh_database.sql', handleFreshSqlDownload);

function injectDynamicStoreTitle(html: string): string {
  const data = readLatestServerSnapshot();
  const rawStoreName = data?.companySettings?.name?.trim();
  if (!rawStoreName) return html;
  const storeName = escapeHtml(rawStoreName);
  const pageTitle = `${storeName} | DokanPro ERP`;
  let out = html;
  out = out.replace(/<title>.*?<\/title>/gi, `<title>${pageTitle}</title>`);
  out = out.replace(/<meta property="og:title" content=".*?" \/>/gi, `<meta property="og:title" content="${pageTitle}" />`);
  out = out.replace(/<meta property="og:site_name" content=".*?" \/>/gi, `<meta property="og:site_name" content="${storeName}" />`);
  out = out.replace(/<meta name="twitter:title" content=".*?" \/>/gi, `<meta name="twitter:title" content="${pageTitle}" />`);
  out = out.replace(/<meta name="title" content=".*?" \/>/gi, `<meta name="title" content="${pageTitle}" />`);
  return out;
}

async function startServer() {
  // Keep database.sql synchronized with the latest snapshot on server boot
  try {
    const bootSnapshot = readLatestServerSnapshot();
    if (bootSnapshot) {
      const sqlDump = generateFullSqlDump(bootSnapshot);
      writeDatabaseSqlEverywhere(sqlDump);
    }
  } catch (bootSqlErr) {
    console.warn('Boot SQL sync check skipped:', bootSqlErr);
  }
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next) => {
      try {
        const rootIndex = path.join(__dirname, 'index.html');
        if (!fs.existsSync(rootIndex)) return next();
        const rawHtml = fs.readFileSync(rootIndex, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const finalHtml = injectDynamicStoreTitle(transformed);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(finalHtml);
      } catch (err) {
        next(err);
      }
    });
  } else {
    // Production Catch-all route for SPA
    app.get('*', (_req: Request, res: Response) => {
      const distIndex = path.join(distPath, 'index.html');
      const rootIndex = path.join(__dirname, 'index.html');
      const indexPath = fs.existsSync(distIndex) ? distIndex : (fs.existsSync(rootIndex) ? rootIndex : null);

      if (indexPath) {
        try {
          const html = injectDynamicStoreTitle(fs.readFileSync(indexPath, 'utf-8'));
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.send(html);
          return;
        } catch {
          res.sendFile(indexPath);
          return;
        }
      } else {
        res.send(`
          <!DOCTYPE html>
          <html>
            <head><title>DokanPro ERP Server</title></head>
            <body style="font-family: sans-serif; padding: 40px; text-align: center;">
              <h2>DokanPro ERP Server Running on Port ${PORT}</h2>
              <p>Please run <code>npm run build</code> to compile the frontend files into <code>dist/</code>.</p>
              <p><strong>Developed by:</strong> Md. Tarikul Islam (01312305225, Sherpur, Sadar, Sherpur)</p>
            </body>
          </html>
        `);
      }
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 25 * 1024 * 1024,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (parsed.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    let initialClientId = '';
    try {
      const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      initialClientId = String(parsed.searchParams.get('clientId') || '').slice(0, 80);
    } catch {}

    wsClients.set(ws, {
      clientId: initialClientId,
      isAlive: true,
      connectedAt: Date.now(),
    });

    // Immediately push current authoritative snapshot to the newly connected device
    try {
      const currentSnapshot = readLatestServerSnapshot();
      if (currentSnapshot) {
        ws.send(JSON.stringify({
          type: 'erp:init',
          empty: false,
          lastUpdatedEpoch: currentSnapshot.lastUpdatedEpoch || Date.now(),
          serverTime: Date.now(),
          data: currentSnapshot,
        }));
      } else {
        ws.send(JSON.stringify({
          type: 'erp:init',
          empty: true,
          serverTime: Date.now(),
          data: null,
        }));
      }
    } catch {}

    ws.on('pong', () => {
      const meta = wsClients.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf-8');
        if (!text || text.length > 25 * 1024 * 1024) return;
        const msg = JSON.parse(text);
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

        const meta = wsClients.get(ws);
        if (msg.type === 'erp:hello' && meta) {
          if (typeof msg.clientId === 'string') meta.clientId = msg.clientId.slice(0, 80);
          if (typeof msg.userId === 'string') meta.userId = msg.userId.slice(0, 80);
          if (typeof msg.deviceLabel === 'string') meta.deviceLabel = msg.deviceLabel.slice(0, 120);
          return;
        }

        if (msg.type === 'erp:ping') {
          ws.send(JSON.stringify({ type: 'erp:pong', serverTime: Date.now() }));
          return;
        }

        if (msg.type === 'erp:request_sync') {
          const snap = readLatestServerSnapshot();
          ws.send(JSON.stringify({
            type: 'erp:init',
            empty: !snap,
            lastUpdatedEpoch: snap?.lastUpdatedEpoch || Date.now(),
            serverTime: Date.now(),
            data: snap,
          }));
          return;
        }

        if (msg.type === 'erp:push' && msg.data && typeof msg.data === 'object' && !Array.isArray(msg.data)) {
          const senderId = String(msg.sourceClientId || meta?.clientId || '');
          const mergedData = persistMergedSync(msg.data, senderId);
          ws.send(JSON.stringify({
            type: 'erp:ack',
            lastUpdatedEpoch: mergedData.lastUpdatedEpoch,
            serverTime: Date.now(),
          }));
        }
      } catch {}
    });

    ws.on('close', () => {
      wsClients.delete(ws);
    });

    ws.on('error', () => {
      wsClients.delete(ws);
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const [ws, meta] of wsClients.entries()) {
      if (!meta.isAlive) {
        wsClients.delete(ws);
        try { ws.terminate(); } catch {}
        continue;
      }
      meta.isAlive = false;
      try { ws.ping(); } catch {}
    }
  }, 25000);

  httpServer.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`=================================================`);
    console.log(` DokanPro ERP Server running on http://localhost:${PORT}`);
    console.log(` Live WebSocket Sync active on /ws`);
    console.log(` Developer : Md. Tarikul Islam (01312305225)`);
    console.log(` Address   : Sherpur, Sadar, Sherpur`);
    console.log(`=================================================`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DokanPro ERP server:', err);
  process.exit(1);
});
