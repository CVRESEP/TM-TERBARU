import { useEffect, useRef, useState } from 'react';

export default function ExportMenuButton({
  label = 'Export',
  title = 'Export ke CSV, Excel, atau PDF',
  onExportCsv,
  onExportExcel,
  onExportPdf,
  buttonClassName = 'btn-secondary',
  buttonStyle = {},
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const runAction = (fn) => {
    setOpen(false);
    if (typeof fn === 'function') fn();
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        className={buttonClassName}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', ...buttonStyle }}
        title={title}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{label}</span>
        <span style={{ fontSize: '10px', lineHeight: 1 }}>▾</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 4px)',
            minWidth: '175px',
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.16)',
            zIndex: 1200,
            padding: '4px',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
        >
          <button
            type="button"
            onClick={() => runAction(onExportCsv)}
            style={{
              textAlign: 'left',
              padding: '7px 10px',
              border: 'none',
              background: 'transparent',
              borderRadius: '4px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#0f172a',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            Export CSV (.csv)
          </button>
          <button
            type="button"
            onClick={() => runAction(onExportExcel)}
            style={{
              textAlign: 'left',
              padding: '7px 10px',
              border: 'none',
              background: 'transparent',
              borderRadius: '4px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#15803d',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f0fdf4'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => runAction(onExportPdf)}
            style={{
              textAlign: 'left',
              padding: '7px 10px',
              border: 'none',
              background: 'transparent',
              borderRadius: '4px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#b91c1c',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fef2f2'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            Export PDF (.pdf)
          </button>
        </div>
      )}
    </div>
  );
}

