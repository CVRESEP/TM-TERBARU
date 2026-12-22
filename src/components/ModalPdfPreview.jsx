import React, { useEffect, useState } from 'react';

/**
 * Global PDF Preview modal triggered by `tani-pdf-preview` events from `exportRowsToPdf`.
 * Styled to match `ModalPembayaranPdfPreview` (clean paper-report layout).
 */
export default function ModalPdfPreview() {
  const [previewState, setPreviewState] = useState(null);

  useEffect(() => {
    const handlePreview = (e) => {
      const detail = e?.detail;
      if (!detail || !detail.html) return;
      setPreviewState(detail);
    };

    window.addEventListener('tani-pdf-preview', handlePreview);
    return () => {
      window.removeEventListener('tani-pdf-preview', handlePreview);
    };
  }, []);

  useEffect(() => {
    if (!previewState) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') setPreviewState(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [previewState]);

  if (!previewState) return null;

  const handleClose = () => setPreviewState(null);

  const handleDownload = () => {
    if (previewState.doc) {
      previewState.doc.save(`${previewState.fileName || 'Export_Data'}.pdf`);
    }
    handleClose();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10050 }} onClick={handleClose}>
      <div
        className="modal-content"
        style={{
          maxWidth: '1040px',
          width: '96vw',
          height: '90vh',
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '10px',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            padding: '12px 18px',
            backgroundColor: '#14532d',
            color: '#ffffff',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800 }}>
              Pratinjau Laporan PDF — {previewState.title || 'Laporan'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#dcfce7', marginTop: '2px', fontFamily: 'monospace' }}>
              File: {previewState.fileName || 'Export_Data'}.pdf
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleDownload}
              style={{
                backgroundColor: '#ffffff',
                color: '#14532d',
                border: 'none',
                borderRadius: '6px',
                padding: '8px 14px',
                fontWeight: 800,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Download PDF Sekarang
            </button>
            <button
              type="button"
              onClick={handleClose}
              style={{
                backgroundColor: 'rgba(255,255,255,0.18)',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.35)',
                borderRadius: '6px',
                padding: '8px 12px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Tutup
            </button>
          </div>
        </div>

        {/* Preview Area */}
        <div
          style={{
            flex: 1,
            backgroundColor: '#e2e8f0',
            padding: '16px',
            overflow: 'hidden',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <iframe
            title="Pratinjau Laporan PDF"
            srcDoc={previewState.html}
            style={{
              width: '100%',
              maxWidth: '980px',
              height: '100%',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              backgroundColor: '#ffffff',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
