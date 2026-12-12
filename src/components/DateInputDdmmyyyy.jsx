import React, { useRef } from 'react';

export const getTodayDdmmyyyy = () => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  return `${dd}/${mm}/${yyyy}`;
};

export const formatDdmmyyyySlash = (val) => {
  const digits = String(val || '').replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

export const isoToDdmmyyyy = (str) => {
  const clean = String(str || '').trim();
  const iso = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  }
  const dmy = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  }
  return '';
};

export const parseDdmmyyyyToIso = (val) => {
  const digits = String(val || '').replace(/\D/g, '');
  if (digits.length !== 8) return null;
  const dd = Number(digits.slice(0, 2));
  const mm = Number(digits.slice(2, 4));
  const yyyy = Number(digits.slice(4, 8));
  if (yyyy < 1900 || yyyy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const d = new Date(yyyy, mm - 1, dd);
  if (d.getFullYear() !== yyyy || d.getMonth() !== mm - 1 || d.getDate() !== dd) return null;
  return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
};

export default function DateInputDdmmyyyy({ value, onChange, required = true, rightAction = null }) {
  const pickerRef = useRef(null);
  const isoValue = parseDdmmyyyyToIso(value) || '';
  const todayStr = getTodayDdmmyyyy();

  const openCalendar = () => {
    const el = pickerRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') {
        el.showPicker();
      } else {
        el.focus();
        el.click();
      }
    } catch {
      try {
        el.focus();
        el.click();
      } catch {
        // Ignore if browser blocks programmatic picker
      }
    }
  };

  return (
    <>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          type="text"
          inputMode="numeric"
          maxLength={10}
          className="form-input"
          style={{ width: '100%' }}
          placeholder={`DD/MM/YYYY (cth: ${todayStr})`}
          value={value}
          onChange={(e) => onChange(formatDdmmyyyySlash(e.target.value))}
          onClick={openCalendar}
          required={required}
        />
        <input
          ref={pickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={isoValue}
          onChange={(e) => {
            if (e.target.value) {
              onChange(isoToDdmmyyyy(e.target.value));
            }
          }}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0,
            pointerEvents: 'none',
            width: '100%',
            height: '100%',
          }}
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '11px', color: isoValue ? '#475569' : '#dc2626', fontWeight: 600 }}>
          {isoValue ? `Hari ini tanggal : ${todayStr}` : `Format: DD/MM/YYYY (cth: ${todayStr})`}
        </div>
        {rightAction}
      </div>
    </>
  );
}

