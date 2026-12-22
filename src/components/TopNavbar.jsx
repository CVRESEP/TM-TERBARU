import React, { useState, useEffect } from 'react';
import { User, LogOut, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { resolveBranchCompanyName } from '../utils/companySettings';

const ROLE_LABELS = {
  developer: { label: 'Developer', color: '#0369a1', bg: '#e0f2fe' },
  owner:   { label: 'Owner',   color: '#7c3aed', bg: '#ede9fe' },
  manajer: { label: 'Manajer', color: '#1d4ed8', bg: '#dbeafe' },
  admin:   { label: 'Admin',   color: '#15803d', bg: '#dcfce7' },
};

export default function TopNavbar({ 
  activeTab, 
  setActiveTab, 
  activeReportTab = 'harian',
  setActiveReportTab,
  activePembayaranTab = 'tagihan_do',
  setActivePembayaranTab,
  activeMasterTab = 'kios',
  setActiveMasterTab,
  activeAlokasiTab = 'alokasi',
  setActiveAlokasiTab,
  selectedBranch, 
  setSelectedBranch, 
  onOpenNewTransaction,
  counts,
  settings,
  currentUser,
  onLogout,
  tursoSyncState,
  onManualSync,
  onOpenProfile,
}) {

  const branch1 = settings.branch1Name || 'Magetan';
  const branch2 = settings.branch2Name || 'Sragen';

  // Admin terkunci pada cabangnya sendiri — branch switcher dinonaktifkan
  const isAdminLocked = currentUser?.role === 'admin';
  const canSeeSettings = currentUser?.role === 'owner' || currentUser?.role === 'developer';

  const handleBranchChange = (branch) => {
    if (!isAdminLocked) setSelectedBranch(branch);
  };

  const [now, setNow] = useState(() => Date.now());
  const [openMenu, setOpenMenu] = useState(null);
  const [openSubMenu, setOpenSubMenu] = useState(null);
  const [openProfileMenu, setOpenProfileMenu] = useState(false);
  const loginAtRef = React.useRef(Date.now());
  const navRef = React.useRef(null);
  const profileRef = React.useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
        setOpenSubMenu(null);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setOpenProfileMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setOpenSubMenu(null);
        setOpenProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleSelectTab = (tabId, reportKey = null, pembayaranKey = null, masterKey = null, alokasiKey = null) => {
    setActiveTab(tabId);
    if (reportKey && setActiveReportTab) {
      setActiveReportTab(reportKey);
    }
    if (pembayaranKey && setActivePembayaranTab) {
      setActivePembayaranTab(pembayaranKey);
    }
    if (masterKey && setActiveMasterTab) {
      setActiveMasterTab(masterKey);
    }
    if (alokasiKey && setActiveAlokasiTab) {
      setActiveAlokasiTab(alokasiKey);
    }
    setOpenMenu(null);
    setOpenSubMenu(null);
  };

  const menuGroups = [
    {
      id: 'distribusi',
      label: 'Distribusi',
      items: [
        { id: 'penebusan', label: settings.stage1Name || '1. Penebusan', badge: counts.penebusan },
        { id: 'pengeluaran_do', label: settings.stage2Name || '2. Pengeluaran DO', badge: counts.do },
        { id: 'penyaluran_kios', label: settings.stage3Name || '3. Penyaluran Kios', badge: counts.penyaluran },
        { id: 'stok_mutasi', label: 'Stok & Mutasi' },
        {
          id: 'alokasi',
          label: 'Alokasi Tahunan',
          badge: counts.alokasi,
          subItems: [
            { id: 'alokasi', alokasiKey: 'alokasi', label: 'Alokasi Tahunan' },
            { id: 'alokasi', alokasiKey: 'realisasi', label: 'Realisasi' },
          ],
        },
      ],
    },
    {
      id: 'keuangan',
      label: 'Keuangan',
      items: [
        {
          id: 'pembayaran_kios',
          label: 'Pembayaran Kios',
          subItems: [
            { id: 'pembayaran_kios', pembayaranKey: 'tagihan_do', label: 'Tagihan per No. DO' },
            { id: 'pembayaran_kios', pembayaranKey: 'rekap_kios', label: 'Rekap per Kios' },
            { id: 'pembayaran_kios', pembayaranKey: 'riwayat', label: 'Riwayat Pelunasan & Deposit' },
          ],
        },
        { id: 'kas_angkutan', label: 'Kas Angkutan' },
        { id: 'kas_umum', label: 'Kas Umum' },
        { id: 'estimasi', label: 'Estimasi Budget' },
      ],
    },
    {
      id: 'master',
      label: 'Master Data',
      items: [
        { id: 'produk', label: 'Daftar Produk', badge: counts.fertilizers },
        {
          id: 'master_data',
          label: 'Data Kios & Supplier',
          badge: counts.kios,
          defaultSubKey: 'kios',
          subItems: [
            { id: 'master_data', masterKey: 'kios', label: 'Daftar Kios Pengecer' },
            { id: 'master_data', masterKey: 'driver', label: 'Data Supir & Armada' },
            { id: 'master_data', masterKey: 'supplier', label: 'Daftar Supplier / Produsen' },
          ],
        },
      ],
    },
    {
      id: 'laporan',
      label: 'Laporan & Cetak',
      items: [
        { id: 'laporan', reportKey: 'harian', label: 'Laporan Harian (Tabel 1 & 2)' },
        { id: 'laporan', reportKey: 'penyaluran', label: 'Rekap Penyaluran Kios' },
        { id: 'laporan', reportKey: 'penebusan', label: 'Rekap Penebusan' },
        { id: 'laporan', reportKey: 'do', label: 'Rekap Pengeluaran DO' },
        { id: 'laporan', reportKey: 'piutang', label: 'Piutang & Deposit Kios' },
        { id: 'laporan', reportKey: 'kas_laba', label: 'Kas & Laba Kotor' },
        { id: 'laporan', reportKey: 'laba_rugi', label: 'Laporan Laba Rugi' },
        { id: 'laporan', reportKey: 'produk_kios', label: 'Rekap Per Produk' },
        { id: 'laporan', reportKey: 'sopir', label: 'Performa Sopir' },
      ],
    },
  ];

  useEffect(() => {
    const savedLoginAt = Number(sessionStorage.getItem('tani_makmur_login_at') || 0);
    if (savedLoginAt > 0) {
      loginAtRef.current = savedLoginAt;
    } else {
      const initNow = Date.now();
      loginAtRef.current = initNow;
      try {
        sessionStorage.setItem('tani_makmur_login_at', String(initNow));
      } catch {
        // ignore
      }
    }

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [currentUser]);

  const roleInfo = currentUser ? ROLE_LABELS[currentUser.role] : null;
  const rawIdleMin = Number(settings?.sessionIdleMinutes ?? 30);
  const idleMinutes = Number.isFinite(rawIdleMin) && rawIdleMin > 0 ? rawIdleMin : 30;
  const elapsedSec = Math.max(0, Math.floor((now - loginAtRef.current) / 1000));
  const elHours = Math.floor(elapsedSec / 3600);
  const elMins = Math.floor((elapsedSec % 3600) / 60);
  const elSecs = elapsedSec % 60;
  const timerStr = `${String(elHours).padStart(2, '0')}:${String(elMins).padStart(2, '0')}:${String(elSecs).padStart(2, '0')}`;

  const profileDisplayName = settings?.userProfiles?.[currentUser?.id || currentUser?.username]?.name || currentUser?.name || '';
  const profileJabatan = settings?.userProfiles?.[currentUser?.id || currentUser?.username]?.jabatan || '';

  return (
    <header className="app-header">
      {/* Top Bar: Single-row Brand + Controls + Nav + Profile */}
      <div className="top-bar" style={{ gap: '12px', flexWrap: 'wrap', padding: '8px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flex: '1 1 100%', minWidth: 0, flexWrap: 'wrap' }}>
          <div className="brand-area" style={{ flexShrink: 0 }}>
            <h1 style={{ fontSize: '16px', lineHeight: 1.2 }}>{resolveBranchCompanyName(settings, selectedBranch, 'UD TANI MAKMUR BARU')}</h1>
            <p style={{ fontSize: '11px' }}>{settings.appSubtitle || 'Sistem Informasi Distribusi Pupuk Bersubsidi'}</p>
          </div>

          {/* Turso Icon + Timer + Cabang + Menu Bar + Profil sejajar di kanan */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {/* Realtime Turso Cloud Icon Only */}
            {tursoSyncState && (
              <button
                type="button"
                onClick={onManualSync}
                aria-label={
                  tursoSyncState?.status === 'syncing'
                    ? 'Turso Cloud: Sedang sinkronisasi'
                    : tursoSyncState?.status === 'error'
                    ? 'Turso Cloud: Offline / Bermasalah'
                    : 'Turso Cloud: Terhubung Realtime'
                }
                title={
                  tursoSyncState?.status === 'syncing'
                    ? 'Sedang sinkronisasi data dengan Turso Cloud...'
                    : tursoSyncState?.status === 'error'
                    ? `Koneksi Turso bermasalah: ${tursoSyncState.errorMessage || 'Klik untuk coba lagi'}`
                    : `Terhubung realtime ke Turso Cloud. Terakhir sinkron: ${tursoSyncState?.lastSyncedAt ? new Date(tursoSyncState.lastSyncedAt).toLocaleTimeString('id-ID') : 'Baru saja'}. Klik untuk sinkron manual.`
                }
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  boxSizing: 'border-box',
                  backgroundColor:
                    tursoSyncState?.status === 'error'
                      ? 'rgba(239, 68, 68, 0.2)'
                      : tursoSyncState?.status === 'syncing'
                      ? 'rgba(234, 179, 8, 0.16)'
                      : 'rgba(34, 197, 94, 0.15)',
                  border: `1px solid ${
                    tursoSyncState?.status === 'error'
                      ? '#ef4444'
                      : tursoSyncState?.status === 'syncing'
                      ? '#eab308'
                      : '#22c55e'
                  }`,
                  borderRadius: '50%',
                  cursor: 'pointer',
                  color:
                    tursoSyncState?.status === 'error'
                      ? '#fca5a5'
                      : tursoSyncState?.status === 'syncing'
                      ? '#fde047'
                      : '#4ade80',
                  outline: 'none',
                  transition: 'all 0.2s ease',
                  boxShadow:
                    tursoSyncState?.status === 'connected'
                      ? '0 0 8px rgba(34, 197, 94, 0.35)'
                      : 'none',
                }}
              >
                {tursoSyncState?.status === 'error' ? (
                  <CloudOff size={16} />
                ) : tursoSyncState?.status === 'syncing' ? (
                  <RefreshCw size={16} />
                ) : (
                  <Cloud size={16} />
                )}
              </button>
            )}

            {/* Login Duration Timer (di sebelah kiri cabang) */}
            <div
              title={`Sudah login selama ${timerStr}. Auto-logout setelah ${idleMinutes} menit tidak digunakan (batas server 8 jam).`}
              style={{
                height: '36px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                borderRadius: '6px',
                padding: '0 10px',
                textAlign: 'right',
                lineHeight: 1.15,
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#ffffff', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.4px' }}>
                {timerStr}
              </div>
              <div style={{ fontSize: '9.5px', color: '#bbf7d0', fontWeight: 600 }}>
                Idle {idleMinutes}m
              </div>
            </div>

            {/* Branch Switcher — disabled for admin */}
            <div className="branch-selector" style={{ opacity: isAdminLocked ? 0.6 : 1, height: '36px', boxSizing: 'border-box', borderRadius: '6px', padding: '0 6px' }}>
              <span className="branch-label">Cabang:</span>
              <button 
                className={`branch-btn ${selectedBranch === 'ALL' ? 'active' : ''}`}
                onClick={() => handleBranchChange('ALL')}
                disabled={isAdminLocked}
                title={isAdminLocked ? 'Admin hanya bisa akses cabang sendiri' : ''}
              >
                Semua
              </button>
              <button 
                className={`branch-btn ${selectedBranch === branch1 ? 'active' : ''}`}
                onClick={() => handleBranchChange(branch1)}
                disabled={isAdminLocked && currentUser?.branch !== branch1}
              >
                {branch1}
              </button>
              <button 
                className={`branch-btn ${selectedBranch === branch2 ? 'active' : ''}`}
                onClick={() => handleBranchChange(branch2)}
                disabled={isAdminLocked && currentUser?.branch !== branch2}
              >
                {branch2}
              </button>
            </div>

            {/* TOP MENU BAR SEJAJAR DENGAN BRAND */}
            <nav className="top-menu-bar" ref={navRef}>
              <button
                type="button"
                className={`menu-item ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => handleSelectTab('dashboard')}
              >
                Dashboard
              </button>

              {menuGroups.map((group) => {
                const isGroupActive = group.items.some((it) => it.id === activeTab);
                const isOpen = openMenu === group.id;
                return (
                  <div
                    key={group.id}
                    className="nav-dropdown"
                    onMouseEnter={() => {
                      setOpenMenu(group.id);
                      setOpenSubMenu(null);
                    }}
                    onMouseLeave={() => {
                      setOpenMenu(null);
                      setOpenSubMenu(null);
                    }}
                  >
                    <button
                      type="button"
                      className={`menu-item ${isGroupActive ? 'active' : ''}`}
                      onClick={() => {
                        setOpenMenu((prev) => (prev === group.id ? null : group.id));
                        setOpenSubMenu(null);
                      }}
                      aria-expanded={isOpen}
                    >
                      {group.label} {isOpen ? '▴' : '▾'}
                    </button>
                  {isOpen && (
                    <div className="dropdown-menu">
                      {group.items.map((item) => {
                        if (Array.isArray(item.subItems) && item.subItems.length > 0) {
                          const isParentActive = activeTab === item.id;
                          const isSubOpen = openSubMenu === item.id;
                          return (
                            <div
                              key={item.id}
                              style={{ position: 'relative' }}
                              onMouseEnter={() => setOpenSubMenu(item.id)}
                              onMouseLeave={() => setOpenSubMenu(null)}
                            >
                              <button
                                type="button"
                                className={`dropdown-item ${isParentActive ? 'active' : ''}`}
                                onClick={() =>
                                  handleSelectTab(
                                    item.id,
                                    null,
                                    item.id === 'pembayaran_kios' ? 'tagihan_do' : null,
                                    item.id === 'master_data' ? 'kios' : null,
                                    item.id === 'alokasi' ? 'alokasi' : null
                                  )
                                }
                                aria-expanded={isSubOpen}
                              >
                                <span>{item.label}</span>
                                <span style={{ fontSize: '11px', marginLeft: '10px', opacity: 0.85 }}>
                                  {isSubOpen ? '▾' : '▸'}
                                </span>
                              </button>
                              {isSubOpen && (
                                <div
                                  className="dropdown-menu"
                                  style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: '100%',
                                    marginLeft: '2px',
                                    minWidth: '220px',
                                    zIndex: 1400,
                                  }}
                                >
                                  {item.subItems.map((sub) => {
                                    const subKey = sub.pembayaranKey || sub.masterKey || sub.alokasiKey;
                                    const isSubActive =
                                      activeTab === sub.id &&
                                      (sub.pembayaranKey
                                        ? activePembayaranTab === sub.pembayaranKey
                                        : sub.masterKey
                                        ? activeMasterTab === sub.masterKey
                                        : activeAlokasiTab === sub.alokasiKey);
                                    return (
                                      <button
                                        key={subKey}
                                        type="button"
                                        className={`dropdown-item ${isSubActive ? 'active' : ''}`}
                                        onClick={() =>
                                          handleSelectTab(
                                            sub.id,
                                            null,
                                            sub.pembayaranKey || null,
                                            sub.masterKey || null,
                                            sub.alokasiKey || null
                                          )
                                        }
                                      >
                                        <span>{sub.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        }

                        const isItemActive = item.reportKey
                          ? activeTab === 'laporan' && activeReportTab === item.reportKey
                          : activeTab === item.id;
                        return (
                          <button
                            key={item.reportKey || item.id}
                            type="button"
                            className={`dropdown-item ${isItemActive ? 'active' : ''}`}
                            onClick={() => handleSelectTab(item.id, item.reportKey || null)}
                          >
                            <span>{item.label}</span>
                            {item.badge !== undefined && (
                              <span className="dropdown-item-badge">{item.badge}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

              {canSeeSettings && (
                <button
                  type="button"
                  className={`menu-item ${activeTab === 'settings' ? 'active' : ''}`}
                  onClick={() => handleSelectTab('settings')}
                >
                  Pengaturan
                </button>
              )}
            </nav>

            {/* User Profile Icon Dropdown (di sebelah kanan Pengaturan) */}
            {currentUser && (
              <div ref={profileRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setOpenProfileMenu((prev) => !prev)}
                  aria-label="Menu Profil Pengguna"
                  aria-expanded={openProfileMenu}
                  title={`${profileDisplayName}${profileJabatan ? ` • ${profileJabatan}` : ''}`}
                  style={{
                    width: '36px',
                    height: '36px',
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: openProfileMenu ? '#166534' : '#1a4d2e',
                    border: '1px solid #22c55e',
                    borderRadius: '50%',
                    color: '#ffffff',
                    cursor: 'pointer',
                    transition: 'background-color 0.16s ease, transform 0.14s ease',
                  }}
                >
                  <User size={17} />
                </button>

                {openProfileMenu && (
                  <div
                    className="dropdown-menu"
                    style={{
                      right: 0,
                      left: 'auto',
                      minWidth: '210px',
                      marginTop: '6px',
                    }}
                  >
                    <div style={{ padding: '8px 14px', borderBottom: '1px solid #e5e7eb' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#111827' }}>
                        {profileDisplayName}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '3px', flexWrap: 'wrap' }}>
                        {profileJabatan && (
                          <span style={{ fontSize: '11px', color: '#4b5563', fontWeight: 500 }}>
                            {profileJabatan}
                          </span>
                        )}
                        {roleInfo && (
                          <span
                            style={{
                              backgroundColor: roleInfo.bg,
                              color: roleInfo.color,
                              padding: '1px 6px',
                              borderRadius: '3px',
                              fontWeight: 700,
                              fontSize: '10px',
                            }}
                          >
                            {roleInfo.label}
                          </span>
                        )}
                        {isAdminLocked && (
                          <span style={{ fontSize: '10px', color: '#15803d', fontWeight: 600 }}>
                            ({currentUser.branch})
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="dropdown-item"
                      onClick={() => {
                        setOpenProfileMenu(false);
                        if (onOpenProfile) onOpenProfile();
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <User size={14} />
                        Profil Akun
                      </span>
                    </button>

                    <button
                      type="button"
                      className="dropdown-item"
                      style={{ color: '#dc2626' }}
                      onClick={() => {
                        setOpenProfileMenu(false);
                        onLogout();
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <LogOut size={14} />
                        Keluar
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

