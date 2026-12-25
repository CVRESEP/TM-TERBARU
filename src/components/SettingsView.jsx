import React, { useState, useEffect } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { DEFAULT_SETTINGS, DEFAULT_USERS } from '../data/initialData';
import ModalNotification from './ModalNotification';
import ModalUser from './ModalUser';
import { APP_FONT_OPTIONS, applyAppFont } from '../utils/companySettings';
import SearchableSelect from './SearchableSelect';
import { syncDataToTurso, fetchDataFromTurso } from '../services/tursoService';

const SECTIONS = ['profil', 'menu', 'headers', 'akun', 'migrasi', 'backup', 'turso'];

const sectionLabels = {
  profil:  '1. Profil Usaha & Cabang',
  menu:    '2. Judul Menu Navigasi',
  headers: '3. Header Tabel Transaksi',
  akun:    '4. Pengelolaan Akun Pengguna',
  migrasi: '5. Mode Migrasi Data',
  backup:  '6. Backup & Mutasi Data',
  turso:   '7. Turso DB & Cloud',
};

// Reusable field row
function FieldRow({ label, settingKey, formData, onChange, required = true, placeholder = '' }) {
  return (
    <div className="form-group">
      <label className="form-label">{label}:</label>
      <input
        type="text"
        className="form-input"
        placeholder={placeholder}
        value={formData[settingKey] || ''}
        onChange={(e) => onChange(settingKey, e.target.value)}
        required={required}
      />
    </div>
  );
}

export default function SettingsView({ 
  settings, 
  onSaveSettings, 
  usersList = DEFAULT_USERS, 
  onSaveUsers, 
  currentUser,
  allAppData = {},
  onImportData,
}) {
  const [activeSection, setActiveSection] = useState('profil');
  const [activeHeaderTab, setActiveHeaderTab] = useState('penebusan');
  const [formData, setFormData] = useState({ ...DEFAULT_SETTINGS, ...settings });
  const [isDirty, setIsDirty] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isDirty) {
      setFormData({ ...DEFAULT_SETTINGS, ...settings });
    }
  }, [settings, isDirty]);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [importStatus, setImportStatus] = useState('');

  // Turso Database states (opsional untuk override lokal; di Cloudflare Pages dikelola via Environment Variables server)
  const [tursoDbUrl, setTursoDbUrl] = useState(() => {
    const saved = localStorage.getItem('TURSO_DATABASE_URL') || '';
    if (saved && !/^https?:\/\/|^libsql:\/\//i.test(saved)) {
      localStorage.removeItem('TURSO_DATABASE_URL');
      return '';
    }
    return saved;
  });
  const [tursoDbToken, setTursoDbToken] = useState(() => localStorage.getItem('TURSO_AUTH_TOKEN') || '');
  const [tursoSyncStatus, setTursoSyncStatus] = useState('');

  // User management states
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);

  const handleChange = (key, value) => {
    setSaved(false);
    setIsDirty(true);
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    onSaveSettings(formData);
    setIsDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = () => {
    setShowResetConfirm(true);
  };

  const executeReset = () => {
    setFormData(DEFAULT_SETTINGS);
    setIsDirty(false);
    onSaveSettings(DEFAULT_SETTINGS);
    setShowResetConfirm(false);
  };

  const handleOpenAddUser = () => {
    setEditingUser(null);
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (user) => {
    setEditingUser(user);
    setIsUserModalOpen(true);
  };

  const handleSaveUser = (userData) => {
    let updated;
    const exists = usersList.some(u => u.id === userData.id);
    if (exists) {
      updated = usersList.map(u => u.id === userData.id ? userData : u);
    } else {
      updated = [...usersList, userData];
    }
    if (onSaveUsers) onSaveUsers(updated);
  };

  const handleDeleteUserConfirm = (user) => {
    setDeletingUser(user);
  };

  const executeDeleteUser = () => {
    if (!deletingUser) return;
    const updated = usersList.filter(u => u.id !== deletingUser.id);
    if (onSaveUsers) onSaveUsers(updated);
    setDeletingUser(null);
  };

  const ROLE_LABELS = {
    developer: { label: 'Developer', color: '#0369a1', bg: '#e0f2fe' },
    owner:   { label: 'Owner',   color: '#7c3aed', bg: '#ede9fe' },
    manajer: { label: 'Manajer', color: '#1d4ed8', bg: '#dbeafe' },
    admin:   { label: 'Admin',   color: '#15803d', bg: '#dcfce7' },
  };

  return (
    <div>
      {/* Header */}
      <div className="page-header-box">
        <div>
          <h2 className="page-title">Pengaturan</h2>
          <p className="page-desc">Konfigurasi usaha, cabang, menu, dan akun.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {saved && (
            <span style={{ fontSize: '13px', color: '#15803d', fontWeight: 700 }}>
              Tersimpan!
            </span>
          )}
          <button type="button" className="btn-secondary" onClick={handleReset}>Reset Default</button>
          <button type="button" className="btn-primary" onClick={handleSave}>Simpan Pengaturan</button>
        </div>
      </div>

      {/* Layout Side Menu Bar + Konten Pengaturan */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* Side Menu Bar */}
        <aside
          className="card"
          style={{
            flex: '0 0 240px',
            padding: '8px',
            marginBottom: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            position: 'sticky',
            top: '70px',
          }}
        >
          {SECTIONS.map((sec) => {
            const isActive = activeSection === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveSection(sec)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 12px',
                  fontSize: '12.5px',
                  fontWeight: isActive ? 700 : 600,
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: isActive ? '#15803d' : 'transparent',
                  color: isActive ? '#ffffff' : '#334155',
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                }}
              >
                {sectionLabels[sec]}
              </button>
            );
          })}
        </aside>

        {/* Konten Section Aktif */}
        <div style={{ flex: '1 1 560px', minWidth: 0 }}>

      {/* ─── SECTION 1: PROFIL USAHA ─── */}
      {activeSection === 'profil' && (
        <div className="card">
          <div className="card-title">Informasi Usaha & Nama Cabang</div>
          <div className="form-row">
            <FieldRow label="Nama Perusahaan / Usaha" settingKey="companyName" formData={formData} onChange={handleChange} />
            <FieldRow label="Subtitle / Deskripsi Header Atas" settingKey="appSubtitle" formData={formData} onChange={handleChange} />
          </div>
          <div className="form-row">
            <FieldRow label="Nama Cabang 1 (cth: Magetan)" settingKey="branch1Name" formData={formData} onChange={handleChange} />
            <FieldRow label="Nama Cabang 2 (cth: Sragen)" settingKey="branch2Name" formData={formData} onChange={handleChange} />
          </div>
          <div className="form-row">
            <FieldRow
              label={`Nama Perusahaan Cabang ${formData.branch1Name || 'Magetan'}`}
              settingKey="companyNameBranch1"
              formData={formData}
              onChange={handleChange}
              required={false}
              placeholder={formData.companyName || 'cth: PT TANI MAKMUR TUNAS MUDA'}
            />
            <FieldRow
              label={`Nama Perusahaan Cabang ${formData.branch2Name || 'Sragen'}`}
              settingKey="companyNameBranch2"
              formData={formData}
              onChange={handleChange}
              required={false}
              placeholder={formData.companyName || 'cth: UD TANI MAKMUR SRAGEN'}
            />
          </div>
          <div className="form-row">
            <FieldRow
              label={`Nama Direktur Cabang ${formData.branch1Name || 'Magetan'}`}
              settingKey="directorBranch1"
              formData={formData}
              onChange={handleChange}
              required={false}
              placeholder="cth: Bpk. Ahmad / Direktur Cabang 1"
            />
            <FieldRow
              label={`Nama Direktur Cabang ${formData.branch2Name || 'Sragen'}`}
              settingKey="directorBranch2"
              formData={formData}
              onChange={handleChange}
              required={false}
              placeholder="cth: Bpk. Budi / Direktur Cabang 2"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Font Tampilan Website (Preview Langsung)</label>
            <SearchableSelect
              value={formData.fontFamily || 'system'}
              onChange={(e) => {
                const nextFont = e.target.value;
                handleChange('fontFamily', nextFont);
                applyAppFont(nextFont);
              }}
              options={APP_FONT_OPTIONS.map((f) => ({
                value: f.key,
                label: f.label,
              }))}
            />
            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
              Pilih font untuk langsung melihat bentuknya di seluruh halaman, lalu klik <strong>Simpan Pengaturan</strong> untuk menyimpan permanen.
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Batas Waktu Login Otomatis (Auto-Logout Saat Tidak Aktif)</label>
            <SearchableSelect
              value={formData.sessionIdleMinutes !== undefined ? Number(formData.sessionIdleMinutes) : 30}
              onChange={(e) => handleChange('sessionIdleMinutes', Number(e.target.value))}
            >
              <option value={15}>15 Menit tanpa aktivitas</option>
              <option value={30}>30 Menit tanpa aktivitas (Default)</option>
              <option value={60}>1 Jam tanpa aktivitas</option>
              <option value={120}>2 Jam tanpa aktivitas</option>
              <option value={240}>4 Jam tanpa aktivitas</option>
              <option value={480}>8 Jam (mengikuti batas maksimal sesi server)</option>
            </SearchableSelect>
            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
              Jika tidak ada aktivitas klik/ketik/gulir melebihi batas waktu ini (atau maksimal 8 jam sesi server), akun akan otomatis keluar demi keamanan.
            </div>
          </div>
          <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '4px', padding: '10px 14px', marginTop: '4px', fontSize: '12px' }}>
            <strong>Preview Header Aplikasi:</strong>
            <div style={{ marginTop: '6px', backgroundColor: '#0f3d21', color: '#fff', padding: '8px 12px', borderRadius: '3px' }}>
              <div style={{ fontWeight: 800, fontSize: '14px' }}>{formData.companyName}</div>
              <div style={{ fontSize: '11px', color: '#bbf7d0' }}>{formData.appSubtitle}</div>
            </div>
          </div>
        </div>
      )}

      {/* ─── SECTION 2: JUDUL MENU ─── */}
      {activeSection === 'menu' && (
        <div className="card">
          <div className="card-title">Judul Menu Navigasi 3 Tahap Alur</div>
          <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '4px', padding: '8px 12px', marginBottom: '14px', fontSize: '12px', color: '#92400e' }}>
            Perubahan nama menu akan langsung muncul di Navigasi Atas dan judul halaman.
          </div>
          <div className="form-row">
            <FieldRow label="Judul Menu Tahap 1 (Penebusan Supplier)" settingKey="stage1Name" formData={formData} onChange={handleChange} />
            <FieldRow label="Judul Menu Tahap 2 (Pengeluaran DO)" settingKey="stage2Name" formData={formData} onChange={handleChange} />
          </div>
          <FieldRow label="Judul Menu Tahap 3 (Penyaluran Kios)" settingKey="stage3Name" formData={formData} onChange={handleChange} />

          <div className="card-title" style={{ marginTop: '16px' }}>Preview Navigasi:</div>
          <div style={{ display: 'flex', gap: '4px', backgroundColor: '#14532d', padding: '8px', borderRadius: '3px', overflowX: 'auto' }}>
            {['Dashboard', formData.stage1Name, formData.stage2Name, formData.stage3Name, 'Stok & Mutasi', 'Daftar Produk', 'Data Kios & Supplier', 'Laporan & Cetak', 'Pengaturan'].map(label => (
              <span key={label} style={{ color: '#dcfce7', fontSize: '12px', padding: '4px 10px', whiteSpace: 'nowrap', borderBottom: '2px solid transparent', fontWeight: 600 }}>{label}</span>
            ))}
          </div>
        </div>
      )}

      {/* ─── SECTION 3: HEADER TABEL TRANSAKSI (DIKELOMPOKKAN) ─── */}
      {activeSection === 'headers' && (
        <div className="card">
          <div className="card-title">Pengaturan Header Kolom Tabel Transaksi</div>
          <div style={{ display: 'flex', gap: '6px', marginBottom: '14px', flexWrap: 'wrap' }}>
            {[
              { id: 'penebusan', label: formData.stage1Name || 'Penebusan' },
              { id: 'do', label: formData.stage2Name || 'Pengeluaran DO' },
              { id: 'penyaluran', label: formData.stage3Name || 'Penyaluran Kios' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activeHeaderTab === tab.id ? 'btn-primary' : 'btn-secondary'}
                style={{ fontSize: '12px', padding: '5px 12px' }}
                onClick={() => setActiveHeaderTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeHeaderTab === 'penebusan' && (
            <>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '12px' }}>
                Kolom <strong>Nomor DO</strong> adalah kolom tetap (tidak dapat diubah namanya) karena berfungsi sebagai kunci seluruh transaksi.
              </div>
              <div className="form-row">
                <FieldRow label="Header: Cabang" settingKey="thPenebusanBranch" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Tanggal" settingKey="thPenebusanDate" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Supplier" settingKey="thPenebusanSupplier" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Jenis Pupuk" settingKey="thPenebusanFertilizer" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Qty Penebusan (Ton)" settingKey="thPenebusanQty" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Sudah Di-DO (Ton)" settingKey="thPenebusanTaken" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Sisa Kuota (Ton)" settingKey="thPenebusanRemaining" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Total Biaya" settingKey="thPenebusanAmount" formData={formData} onChange={handleChange} />
              </div>
            </>
          )}

          {activeHeaderTab === 'do' && (
            <>
              <div className="form-row">
                <FieldRow label="Header: Cabang" settingKey="thDoBranch" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Tanggal" settingKey="thDoDate" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Jenis Pupuk" settingKey="thDoFertilizer" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Qty Diambil (Ton)" settingKey="thDoQty" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Supir & Truk" settingKey="thDoDriver" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Gudang Tujuan" settingKey="thDoWarehouse" formData={formData} onChange={handleChange} />
              </div>
            </>
          )}

          {activeHeaderTab === 'penyaluran' && (
            <>
              <div className="form-row">
                <FieldRow label="Header: Cabang" settingKey="thSalurBranch" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Tanggal" settingKey="thSalurDate" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Kios Tujuan" settingKey="thSalurKios" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Jenis Pupuk" settingKey="thSalurFertilizer" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Qty Tersalur (Ton)" settingKey="thSalurQty" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Harga / Ton" settingKey="thSalurPrice" formData={formData} onChange={handleChange} />
              </div>
              <div className="form-row">
                <FieldRow label="Header: Total Tagihan" settingKey="thSalurAmount" formData={formData} onChange={handleChange} />
                <FieldRow label="Header: Status Pembayaran" settingKey="thSalurPayment" formData={formData} onChange={handleChange} />
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── SECTION 6: MODE MIGRASI ─── */}
      {activeSection === 'migrasi' && (
        <div className="card">
          <div className="card-title">Mode Migrasi Data (Import Per Modul)</div>
          <div style={{ fontSize: '13px', color: '#4b5563', marginBottom: '16px', lineHeight: '1.5' }}>
            Aktifkan mode ini jika Anda sedang dalam proses memigrasi/memasukkan data lama ke dalam sistem. 
            Saat aktif, akan muncul tombol <strong>Import Excel</strong> di setiap halaman tabel utama (seperti Penebusan, Pengeluaran DO, Penyaluran).
            Anda juga dapat melonggarkan validasi relasi tabel.
          </div>
          
          <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input 
              type="checkbox" 
              id="migrationModeToggle"
              style={{ width: '18px', height: '18px' }}
              checked={formData.migrationMode || false}
              onChange={(e) => handleChange('migrationMode', e.target.checked)}
            />
            <label htmlFor="migrationModeToggle" style={{ fontSize: '14px', fontWeight: 600, color: '#111827', cursor: 'pointer' }}>
              Aktifkan Mode Migrasi Data
            </label>
          </div>
          
          {formData.migrationMode && (
            <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '4px', padding: '12px', marginTop: '12px', fontSize: '12px', color: '#92400e' }}>
              <strong>Peringatan:</strong>Selama Mode Migrasi aktif, penginputan/import data tidak akan divalidasi dengan ketat terhadap ketersediaan data di tabel lain. Pastikan Anda menonaktifkan mode ini kembali setelah selesai melakukan migrasi.
            </div>
          )}
        </div>
      )}



      {/* ─── SECTION 6: PENGELOLAAN AKUN ─── */}
      {activeSection === 'akun' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div className="card-title" style={{ margin: 0 }}>Pengelolaan Akun Pengguna & Hak Akses</div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>
                Tambah, ubah, atau hapus akun pengguna sistem aplikasi.
              </div>
            </div>
            <button className="btn-primary" onClick={handleOpenAddUser}>
              + Tambah Akun Pengguna Baru
            </button>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>Nama Pengguna</th>
                <th>Username</th>
                <th>Password</th>
                <th>Role</th>
                <th>Akses Cabang</th>
                <th>Hak Akses</th>
                <th style={{ width: '120px', textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {usersList.map(user => {
                const r = ROLE_LABELS[user.role] || { label: user.role, color: '#374151', bg: '#f3f4f6' };
                const isSelf = currentUser && currentUser.username === user.username;
                return (
                  <tr key={user.id}>
                    <td style={{ fontWeight: 700 }}>
                      {user.name} {isSelf && <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>(Anda)</span>}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{user.username}</td>
                    <td style={{ fontFamily: 'monospace', color: '#6b7280' }}>{user.password}</td>
                    <td>
                      <span style={{ backgroundColor: r.bg, color: r.color, padding: '2px 8px', borderRadius: '3px', fontWeight: 700, fontSize: '12px' }}>
                        {r.label}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${user.branch === 'ALL' ? 'badge-info' : user.branch === 'Magetan' ? 'badge-branch-magetan' : 'badge-branch-sragen'}`}>
                        {user.branch === 'ALL' ? 'Semua Cabang' : user.branch}
                      </span>
                    </td>
                    <td style={{ fontSize: '12px', color: '#4b5563' }}>
                      {user.role === 'developer' && 'Akses penuh sistem pengembang + Pengaturan'}
                      {user.role === 'owner' && 'Akses penuh + Pengaturan'}
                      {user.role === 'manajer' && 'Akses semua, tanpa Pengaturan'}
                      {user.role === 'admin' && `Hanya data Cabang ${user.branch} (terkunci)`}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                        <button
                          className="btn-secondary"
                          style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center' }}
                          onClick={() => handleOpenEditUser(user)}
                          title="Edit"
                          aria-label="Edit"
                        >
                          <Pencil size={13} />
                        </button>
                        {!isSelf && (
                          <button
                            className="btn-danger"
                            style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center' }}
                            onClick={() => handleDeleteUserConfirm(user)}
                            title="Hapus"
                            aria-label="Hapus"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div style={{ marginTop: '16px' }}>
            <div className="card-title">Keterangan Role:</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '8px' }}>
              {[
                { role: 'developer', desc: 'Hak akses tingkat pengembang sistem (Developer Mode), akses penuh ke seluruh cabang dan sistem.' },
                { role: 'owner', desc: 'Akses penuh ke semua cabang dan semua fitur termasuk halaman Pengaturan ini.' },
                { role: 'manajer', desc: 'Dapat melihat dan mengelola data semua cabang, namun tidak dapat mengubah Pengaturan aplikasi.' },
                { role: 'admin', desc: 'Branch switcher terkunci — hanya dapat mengakses dan menginput data sesuai cabang yang ditugaskan.' },
              ].map(({ role, desc }) => {
                const r = ROLE_LABELS[role];
                return (
                  <div key={role} style={{ border: '1px solid #e5e7eb', borderRadius: '4px', padding: '10px', backgroundColor: r.bg }}>
                    <div style={{ fontWeight: 700, color: r.color, marginBottom: '4px' }}>{r.label}</div>
                    <div style={{ fontSize: '12px', color: '#374151' }}>{desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ─── SECTION 7: BACKUP & MUTASI DATA ─── */}
      {activeSection === 'backup' && (
        <div className="card">
          <div className="card-title">Backup, Restore & Mutasi Data Aplikasi</div>
          <p style={{ fontSize: '13px', color: '#4b5563', marginBottom: '16px' }}>
            Gunakan fitur ini untuk membuat salinan cadangan (backup) seluruh data sistem, atau melakukan <strong>Mutasi Data</strong> dari web lama/database sebelumnya ke aplikasi baru ini.
          </p>

          {importStatus && (
            <div style={{ padding: '10px 14px', borderRadius: '4px', marginBottom: '14px', fontSize: '13px', fontWeight: 600, backgroundColor: importStatus.includes('berhasil') ? '#dcfce7' : '#fef2f2', color: importStatus.includes('berhasil') ? '#15803d' : '#991b1b', border: importStatus.includes('berhasil') ? '1px solid #bbf7d0' : '1px solid #fecaca' }}>
              {importStatus}
            </div>
          )}

          <div className="grid-2" style={{ gap: '16px' }}>
            {/* EXPORT DATA */}
            <div style={{ border: '1px solid #e5e7eb', borderRadius: '6px', padding: '16px', backgroundColor: '#f9fafb' }}>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 700, color: '#111827' }}>1. Export Data Database (Backup)</h4>
              <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 14px 0' }}>
                Unduh seluruh data master, transaksi Penebusan, Pengeluaran DO, Penyaluran Kios, Pembayaran, Deposit, Kas, serta Pengaturan ke dalam 1 file <strong>Excel (.xlsx)</strong> (banyak sheet) atau <strong>JSON</strong>.
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ backgroundColor: '#15803d', borderColor: '#15803d' }}
                  onClick={async () => {
                    try {
                      const XLSX = await import('xlsx');
                      const wb = XLSX.utils.book_new();
                      const sheets = [
                        { name: 'Penebusan', rows: allAppData.penebusanList || [] },
                        { name: 'Pengeluaran DO', rows: allAppData.doList || [] },
                        { name: 'Penyaluran Kios', rows: allAppData.penyaluranList || [] },
                        { name: 'Pembayaran Kios', rows: allAppData.payments || [] },
                        { name: 'Deposit Kios', rows: allAppData.deposits || [] },
                        { name: 'Kas Angkutan', rows: allAppData.kasAngkutanList || [] },
                        { name: 'Kas Umum', rows: allAppData.kasUmumList || [] },
                        { name: 'Kios', rows: allAppData.kiosks || [] },
                        { name: 'Pupuk (Fertilizers)', rows: allAppData.fertilizers || [] },
                        { name: 'Suppliers', rows: allAppData.suppliers || [] },
                        { name: 'Drivers', rows: allAppData.drivers || [] },
                        {
                          name: 'Settings',
                          rows: Object.entries(settings || {}).map(([key, value]) => ({
                            key,
                            value: typeof value === 'object' ? JSON.stringify(value) : value,
                          })),
                        },
                      ];

                      for (const s of sheets) {
                        const ws = XLSX.utils.json_to_sheet(Array.isArray(s.rows) ? s.rows : []);
                        XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
                      }

                      XLSX.writeFile(wb, `Backup_Semua_Data_TaniMakmur_${new Date().toISOString().slice(0, 10)}.xlsx`);
                    } catch (err) {
                      setImportStatus(`Gagal mengekspor Excel: ${err.message}`);
                    }
                  }}
                >
                   Unduh Semua Data (.XLSX Excel)
                </button>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => {
                    const fullBackup = {
                      settings,
                      usersList,
                      fertilizers: allAppData.fertilizers || [],
                      suppliers: allAppData.suppliers || [],
                      drivers: allAppData.drivers || [],
                      kiosks: allAppData.kiosks || [],
                      penebusanList: allAppData.penebusanList || [],
                      doList: allAppData.doList || [],
                      penyaluranList: allAppData.penyaluranList || [],
                      payments: allAppData.payments || [],
                      deposits: allAppData.deposits || [],
                      kasAngkutanList: allAppData.kasAngkutanList || [],
                      kasUmumList: allAppData.kasUmumList || [],
                      exportedAt: new Date().toISOString()
                    };
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullBackup, null, 2));
                    const downloadAnchor = document.createElement('a');
                    downloadAnchor.setAttribute("href", dataStr);
                    downloadAnchor.setAttribute("download", `Backup_TaniMakmurBaru_${new Date().toISOString().slice(0, 10)}.json`);
                    document.body.appendChild(downloadAnchor);
                    downloadAnchor.click();
                    downloadAnchor.remove();
                  }}
                >
                  Unduh Backup (.JSON)
                </button>
              </div>
            </div>

            {/* IMPORT / MUTASI DATA (JSON & EXCEL) */}
            <div style={{ border: '1px solid #e5e7eb', borderRadius: '6px', padding: '16px', backgroundColor: '#f9fafb' }}>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 700, color: '#111827' }}>2. Import / Mutasi Data (.JSON, .XLSX Excel, .CSV)</h4>
              <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 14px 0' }}>
                Pilih file <strong>JSON</strong>, <strong>Excel (.xlsx / .xls)</strong>, atau <strong>CSV (.csv)</strong> hasil backup / olahan data Anda untuk mengimpor seluruh sheet data secara otomatis ke sistem baru.
              </p>
              <input 
                type="file" 
                accept=".json, .xlsx, .xls, .csv" 
                className="form-input" 
                style={{ marginBottom: '10px' }}
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (!file) return;

                  const isExcelOrCSV = file.name.endsWith('.xlsx') || file.name.endsWith('.xls') || file.name.endsWith('.csv');
                  const reader = new FileReader();

                  if (isExcelOrCSV) {
                    setImportStatus('Membaca file Excel/CSV...');
                    reader.onload = async (event) => {
                      try {
                        const XLSX = await import('xlsx');
                        const data = new Uint8Array(event.target.result);
                        const workbook = XLSX.read(data, { type: 'array' });

                        const importedData = {};
                        const sheetMapping = {
                          'Penebusan': 'penebusanList',
                          'Pengeluaran DO': 'doList',
                          'Penyaluran Kios': 'penyaluranList',
                          'Pembayaran Kios': 'payments',
                          'Deposit Kios': 'deposits',
                          'Kas Angkutan': 'kasAngkutanList',
                          'Kas Umum': 'kasUmumList',
                          'Kios': 'kiosks',
                          'Pupuk (Fertilizers)': 'fertilizers',
                          'Products': 'fertilizers',
                          'Suppliers': 'suppliers',
                          'Drivers': 'drivers',
                          'Users': 'usersList',
                          'Settings': 'settings'
                        };

                        workbook.SheetNames.forEach(sheetName => {
                          const targetKey = sheetMapping[sheetName] || sheetName;
                          const jsonSheet = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
                          if (targetKey === 'settings') {
                            const setObj = {};
                            jsonSheet.forEach(row => { if (row.key) setObj[row.key] = row.value; });
                            importedData.settings = setObj;
                          } else {
                            importedData[targetKey] = jsonSheet;
                          }
                        });

                        setImportStatus('Mengolah data Excel & menyinkronkan ke Turso Database Cloud...');
                        if (onImportData) {
                          const success = onImportData(importedData);
                          if (success) {
                            try {
                              const res = await syncDataToTurso(importedData, { tursoUrl: tursoDbUrl, tursoToken: tursoDbToken });
                              setImportStatus(`✅ Import data Excel/CSV berhasil! ${res.message || 'Seluruh data sheet telah disimpan di browser & Turso Cloud Database.'}`);
                            } catch (tursoErr) {
                              setImportStatus(`Data tersimpan lokal, namun Sync Turso: ${tursoErr.message}`);
                            }
                          } else {
                            setImportStatus('Gagal mengimpor data. Format sheet tidak cocok.');
                          }
                        }
                      } catch (err) {
                        console.error('Import Error:', err);
                        setImportStatus(`Gagal membaca file Excel/CSV: ${err.message}`);
                      }
                    };
                    reader.readAsArrayBuffer(file);
                  } else {
                    setImportStatus('Membaca file JSON & mengunggah ke Turso Database Cloud...');
                    reader.onload = async (event) => {
                      try {
                        const parsed = JSON.parse(event.target.result);
                        if (onImportData) {
                          const success = onImportData(parsed);
                          if (success) {
                            try {
                              const res = await syncDataToTurso(parsed, { tursoUrl: tursoDbUrl, tursoToken: tursoDbToken });
                              setImportStatus(`✅ Mutasi & Impor data berhasil! ${res.message || 'Seluruh data telah tersimpan di browser & Turso Cloud Database.'}`);
                            } catch (tursoErr) {
                              setImportStatus(`Data tersimpan lokal, namun Sync Turso: ${tursoErr.message}`);
                            }
                          } else {
                            setImportStatus('Gagal mengimpor data. Format file JSON tidak valid.');
                          }
                        }
                      } catch {
                        setImportStatus('Gagal membaca file JSON. Pastikan format file benar.');
                      }
                    };
                    reader.readAsText(file);
                  }
                }}
              />
            </div>
          </div>

          {/* TARIK DATA LANGSUNG DARI FIREBASE FIRESTORE */}
          <div style={{ border: '1px solid #bae6fd', borderRadius: '6px', padding: '16px', backgroundColor: '#f0f9ff', marginTop: '16px' }}>
            <h4 style={{ margin: '0 0 6px 0', fontSize: '14px', fontWeight: 700, color: '#0369a1' }}>
              3. Tarik Data Langsung dari Firebase Firestore
            </h4>
            <p style={{ fontSize: '12px', color: '#0284c7', margin: '0 0 12px 0' }}>
              Jika database web lama Anda menggunakan Firebase Firestore, masukkan <strong>Firebase Project ID</strong> Anda di bawah ini untuk menarik data koleksi secara otomatis melalui REST API.
            </p>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                id="firestoreProjectIdInput"
                className="form-input"
                placeholder="Contoh: tani-makmur-baru-12345"
                style={{ maxWidth: '320px' }}
              />
              <button
                type="button"
                className="btn-primary"
                onClick={async () => {
                  const input = document.getElementById('firestoreProjectIdInput');
                  const projId = input ? input.value.trim() : '';
                  if (!projId) {
                    alert('Mohon masukkan Firebase Project ID Anda terlebih dahulu.');
                    return;
                  }

                  setImportStatus(`Sedang memproses seluruh halaman data dari Firestore "${projId}"...`);

                  function parseFirestoreValue(val) {
                    if (!val) return null;
                    if (val.stringValue !== undefined) return val.stringValue;
                    if (val.integerValue !== undefined) return Number(val.integerValue);
                    if (val.doubleValue !== undefined) return Number(val.doubleValue);
                    if (val.booleanValue !== undefined) return val.booleanValue;
                    if (val.timestampValue !== undefined) return val.timestampValue;
                    if (val.arrayValue !== undefined) return (val.arrayValue.values || []).map(v => parseFirestoreValue(v));
                    if (val.mapValue !== undefined) {
                      const res = {};
                      for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
                        res[k] = parseFirestoreValue(v);
                      }
                      return res;
                    }
                    return null;
                  }

                  let quotaExceededError = false;
                  let authError = false;

                  async function fetchWithTimeout(url, timeoutMs = 6000) {
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), timeoutMs);
                    try {
                      const res = await fetch(url, { signal: controller.signal });
                      clearTimeout(timer);
                      if (res.status === 429) quotaExceededError = true;
                      if (res.status === 403 || res.status === 401) authError = true;
                      return res;
                    } catch {
                      clearTimeout(timer);
                      return null;
                    }
                  }

                  async function fetchSingleCollection(colName) {
                    let allDocs = [];
                    let pageToken = '';
                    let hasMore = true;
                    let attempts = 0;

                    while (hasMore && attempts < 15) {
                      attempts++;
                      let url = `https://firestore.googleapis.com/v1/projects/${projId}/databases/(default)/documents/${colName}?pageSize=300`;
                      if (pageToken) url += `&pageToken=${pageToken}`;
                      
                      const res = await fetchWithTimeout(url, 6000);
                      if (!res || !res.ok) break;
                      
                      try {
                        const json = await res.json();
                        if (json.documents && json.documents.length > 0) {
                          const pageItems = json.documents.map(doc => {
                            const item = { id: doc.name.split('/').pop() };
                            for (const [k, v] of Object.entries(doc.fields || {})) {
                              item[k] = parseFirestoreValue(v);
                            }
                            return item;
                          });
                          allDocs = [...allDocs, ...pageItems];
                        }

                        if (json.nextPageToken) {
                          pageToken = json.nextPageToken;
                        } else {
                          hasMore = false;
                        }
                      } catch {
                        break;
                      }
                    }
                    return allDocs;
                  }

                  async function fetchColWithCandidates(colCandidates) {
                    for (const colName of colCandidates) {
                      const docs = await fetchSingleCollection(colName);
                      if (docs && docs.length > 0) return docs;
                    }
                    return [];
                  }

                  setImportStatus(`Sedang menghubungi Firestore "${projId}" dan menarik 12 kelompok data secara paralel...`);

                  const [
                    penebusanList,
                    doList,
                    penyaluranList,
                    kiosks,
                    suppliers,
                    drivers,
                    fertilizers,
                    payments,
                    deposits,
                    kasAngkutanList,
                    kasUmumList,
                    usersList
                  ] = await Promise.all([
                    fetchColWithCandidates(['penebusan', 'penebusanList', 'penebusan_pupuk', 'penebusanData', 'tebus']),
                    fetchColWithCandidates(['pengeluaranDo', 'doList', 'do_expenses', 'pengeluaran_do', 'doExpenses', 'doData', 'do']),
                    fetchColWithCandidates(['penyaluranKios', 'penyaluranList', 'penyaluran_kios', 'penyaluran', 'sales', 'salur']),
                    fetchColWithCandidates(['kiosks', 'kios', 'daftar_kios', 'kiosList', 'master_kios']),
                    fetchColWithCandidates(['suppliers', 'supplier', 'distributor']),
                    fetchColWithCandidates(['drivers', 'driver', 'supir']),
                    fetchColWithCandidates(['products', 'fertilizers', 'pupuk', 'produk']),
                    fetchColWithCandidates(['pembayaran', 'payments', 'pembayaran_kios', 'pembayaranKios']),
                    fetchColWithCandidates(['deposits', 'deposit', 'tabungan']),
                    fetchColWithCandidates(['kas_angkutan', 'kasAngkutan', 'kasAngkutanList', 'beban_angkutan', 'kas_sopir', 'pengeluaran_angkutan']),
                    fetchColWithCandidates(['kas_umum', 'kasUmum', 'kasUmumList', 'kas_kantor', 'pengeluaran_kas', 'operasional', 'pengeluaran_umum']),
                    fetchColWithCandidates(['usersList', 'users', 'users_app', 'accounts'])
                  ]);

                  const fetchedData = {
                    penebusanList, doList, penyaluranList, kiosks, suppliers, drivers, fertilizers, payments, deposits, kasAngkutanList, kasUmumList
                  };

                  if (usersList && usersList.length > 0) {
                    fetchedData.usersList = usersList;
                  }

                  const totalItems = Object.values(fetchedData).reduce((a, b) => a + (Array.isArray(b) ? b.length : 0), 0);

                  if (totalItems > 0 && onImportData) {
                    onImportData(fetchedData);
                    setImportStatus(`Berhasil menarik TOTAL ${totalItems} data dari Firestore! (Penebusan: ${penebusanList.length}, DO: ${doList.length}, Penyaluran Kios: ${penyaluranList.length}, Kios: ${kiosks.length}, Pembayaran: ${payments.length}, Kas Angkutan: ${kasAngkutanList.length}, Kas Umum: ${kasUmumList.length}, Supplier: ${suppliers.length}, Driver: ${drivers.length}).`);
                  } else if (quotaExceededError) {
                    setImportStatus(`Gagal Impor: Kuota gratis pembacaan Firebase Firestore untuk Project "${projId}"telah habis (Error 429: Quota Exceeded / Resource Exhausted). Silakan gunakan file Import Backup JSON atau tunggu reset kuota harian dari Firebase.`);
                  } else if (authError) {
                    setImportStatus(`Gagal Impor: Firestore pada Project "${projId}"memerlukan otentikasi login / API Rules terkunci (Error 403 Forbidden). Silakan gunakan file Import Backup JSON.`);
                  } else {
                    setImportStatus(`Proses selesai. Tidak ada data yang ditemukan pada Project ID "${projId}".`);
                  }
                }}
              >
                Tarik & Impor Seluruh Data Firestore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── SECTION 8: TURSO DATABASE & CLOUDFLARE ─── */}
      {activeSection === 'turso' && (
        <div className="card">
          <div className="card-title">Pengaturan Turso Database (SQLite Edge) & Cloudflare Pages</div>
          <p style={{ fontSize: '13px', color: '#4b5563', marginBottom: '16px' }}>
            Aplikasi ini mendukung penyimpanan database cloud modern menggunakan <strong>Turso Database</strong> (SQLite at the Edge) dan terintegrasi dengan <strong>Cloudflare Pages</strong> melalui GitHub repository.
          </p>

          <div className="card" style={{ backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
               Konfigurasi Kredensial Turso Database
            </h4>
            <div className="form-group" style={{ marginBottom: '10px' }}>
              <label className="form-label">TURSO DATABASE URL:</label>
              <input
                type="text"
                name="turso_db_url_override"
                autoComplete="off"
                className="form-input"
                placeholder="Kosongkan jika memakai Cloudflare Environment Variables"
                value={tursoDbUrl}
                onChange={(e) => {
                  setTursoDbUrl(e.target.value);
                  localStorage.setItem('TURSO_DATABASE_URL', e.target.value.trim());
                }}
              />
            </div>
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">TURSO AUTH TOKEN:</label>
              <input
                type="password"
                name="turso_auth_token_override"
                autoComplete="new-password"
                className="form-input"
                placeholder="Kosongkan jika memakai Cloudflare Environment Variables"
                value={tursoDbToken}
                onChange={(e) => {
                  setTursoDbToken(e.target.value);
                  localStorage.setItem('TURSO_AUTH_TOKEN', e.target.value.trim());
                }}
              />
            </div>

            {tursoSyncStatus && (
              <div style={{ padding: '10px 14px', borderRadius: '4px', marginBottom: '14px', fontSize: '13px', fontWeight: 600, backgroundColor: tursoSyncStatus.includes('Gagal') || tursoSyncStatus.includes('') ? '#fef2f2' : '#dcfce7', color: tursoSyncStatus.includes('Gagal') || tursoSyncStatus.includes('') ? '#991b1b' : '#15803d', border: tursoSyncStatus.includes('Gagal') || tursoSyncStatus.includes('') ? '1px solid #fecaca' : '1px solid #bbf7d0' }}>
                {tursoSyncStatus}
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={async () => {
                  setTursoSyncStatus('Sedang mengunggah & menyinkronkan seluruh data ke Turso Database Cloud...');
                  try {
                    const fullData = {
                      settings: formData,
                      usersList,
                      fertilizers: allAppData.fertilizers || [],
                      suppliers: allAppData.suppliers || [],
                      drivers: allAppData.drivers || [],
                      kiosks: allAppData.kiosks || [],
                      penebusanList: allAppData.penebusanList || [],
                      doList: allAppData.doList || [],
                      penyaluranList: allAppData.penyaluranList || [],
                      payments: allAppData.payments || [],
                      deposits: allAppData.deposits || [],
                      kasAngkutanList: allAppData.kasAngkutanList || [],
                      kasUmumList: allAppData.kasUmumList || [],
                      activityLogs: allAppData.activityLogs || []
                    };
                    const res = await syncDataToTurso(fullData, { tursoUrl: tursoDbUrl, tursoToken: tursoDbToken });
                    setTursoSyncStatus(`✅ ${res.message || 'Sinkronisasi ke Turso Cloud Berhasil!'}`);
                  } catch (err) {
                    setTursoSyncStatus(`Gagal Sync ke Turso: ${err.message}`);
                  }
                }}
              >
                 Push / Upload Data Ke Turso Cloud
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={async () => {
                  setTursoSyncStatus('Sedang menarik seluruh data dari Turso Database Cloud...');
                  try {
                    const res = await fetchDataFromTurso({ tursoUrl: tursoDbUrl, tursoToken: tursoDbToken });
                    if (res && res.data && onImportData) {
                      onImportData(res.data);
                      setTursoSyncStatus('✅ Berhasil menarik & memperbarui seluruh data dari Turso Cloud!');
                    }
                  } catch (err) {
                    setTursoSyncStatus(`Gagal Tarik Data dari Turso: ${err.message}`);
                  }
                }}
              >
                 Pull / Tarik Data Dari Turso Cloud
              </button>
            </div>
          </div>

          <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '16px', backgroundColor: '#ffffff' }}>
            <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
               Panduan Hosting di Cloudflare Pages + GitHub:
            </h4>
            <ol style={{ fontSize: '13px', color: '#334155', paddingLeft: '20px', lineHeight: '1.6' }}>
              <li><strong>Push Code ke GitHub:</strong> Upload repository project ini ke GitHub Anda.</li>
              <li><strong>Hubungkan Cloudflare Pages:</strong> Buka dashboard Cloudflare $\rightarrow$ Workers & Pages $\rightarrow$ Create Pages $\rightarrow$ Connect to GitHub.</li>
              <li><strong>Pengaturan Build Cloudflare:</strong>
                <ul>
                  <li>Build Command: <code>npm run build</code></li>
                  <li>Build Output Directory: <code>dist</code></li>
                </ul>
              </li>
              <li><strong>Environment Variables di Cloudflare:</strong> Masukkan variable berikut di Settings Cloudflare Pages:
                <ul>
                  <li><code>TURSO_DATABASE_URL</code> = URL Database Turso Anda</li>
                  <li><code>TURSO_AUTH_TOKEN</code> = Auth Token Turso Anda</li>
                </ul>
              </li>
            </ol>
          </div>
        </div>
      )}
        </div>
      </div>

      <ModalUser
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        onSave={handleSaveUser}
        editUser={editingUser}
        existingUsers={usersList}
      />

      <ModalNotification
        isOpen={showResetConfirm}
        type="confirm"
        variant="warning"
        title="Reset Pengaturan"
        message="Apakah Anda yakin ingin mengembalikan seluruh pengaturan ke nilai default awal?"
        confirmText="Ya, Reset Default"
        cancelText="Batal"
        onConfirm={executeReset}
        onCancel={() => setShowResetConfirm(false)}
        onClose={() => setShowResetConfirm(false)}
      />

      <ModalNotification
        isOpen={Boolean(deletingUser)}
        type="confirm"
        variant="danger"
        title="Hapus Akun Pengguna"
        message={`Apakah Anda yakin ingin menghapus akun "${deletingUser?.name}" (@${deletingUser?.username})?`}
        confirmText="Ya, Hapus Akun"
        cancelText="Batal"
        onConfirm={executeDeleteUser}
        onCancel={() => setDeletingUser(null)}
        onClose={() => setDeletingUser(null)}
      />
    </div>
  );
}
