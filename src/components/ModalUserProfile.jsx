import React, { useState, useEffect, useRef } from 'react';

export default function ModalUserProfile({
  isOpen,
  onClose,
  currentUser,
  userProfile,
  onSaveProfile,
}) {
  const [name, setName] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current && currentUser) {
      setName(userProfile?.name || currentUser.name || '');
      setJabatan(userProfile?.jabatan || currentUser.jabatan || '');
      setPhone(userProfile?.phone || currentUser.phone || '');
      setEmail(userProfile?.email || currentUser.email || '');
      setAddress(userProfile?.address || currentUser.address || '');
      setNotes(userProfile?.notes || currentUser.notes || '');
      setNewPassword('');
      setError('');
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, currentUser, userProfile]);

  if (!isOpen || !currentUser) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Nama lengkap tidak boleh kosong.');
      return;
    }

    onSaveProfile({
      name: cleanName,
      jabatan: jabatan.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      notes: notes.trim(),
      newPassword: newPassword.trim(),
    });
    onClose();
  };

  return (
    <div className="modal-overlay btn-print-hide" style={{ zIndex: 1200 }} onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '540px', padding: 0, borderRadius: '8px', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{
            backgroundColor: '#14532d',
            color: '#ffffff',
            borderBottom: 'none',
            padding: '14px 18px',
          }}
        >
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800 }}>Profil &amp; Informasi Akun</div>
            <div style={{ fontSize: '11.5px', color: '#bbf7d0', fontWeight: 500, marginTop: '2px' }}>
              Username: <strong>{currentUser.username}</strong> | Role: <strong>{String(currentUser.role || '').toUpperCase()}</strong> | Cabang: <strong>{currentUser.branch || 'ALL'}</strong>
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 10px', fontSize: '12px' }}
            onClick={onClose}
          >
            Tutup
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ padding: '18px' }}>
            {error && (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '8px 12px', borderRadius: '4px', marginBottom: '12px', fontSize: '12.5px' }}>
                {error}
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nama Lengkap / Tampilan *</label>
                <input
                  type="text"
                  className="form-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap pengguna..."
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Jabatan / Posisi</label>
                <input
                  type="text"
                  className="form-input"
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  placeholder="cth: Admin Keuangan / Staff"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">No. HP / WhatsApp</label>
                <input
                  type="text"
                  className="form-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="cth: 0812-3456-7890"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cth: nama@perusahaan.com"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Alamat</label>
              <input
                type="text"
                className="form-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Alamat lengkap..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Catatan / Informasi Tambahan</label>
              <textarea
                className="form-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan tambahan akun..."
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Ganti Password (Opsional)</label>
              <input
                type="password"
                className="form-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kosongkan jika tidak ingin mengubah password"
              />
            </div>
          </div>

          <div className="modal-footer" style={{ padding: '12px 18px' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn-primary">
              Simpan Informasi Akun
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

