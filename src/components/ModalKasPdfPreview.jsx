import React, { useMemo } from 'react';
import { buildKasReportHtml, downloadKasPdf } from '../utils/exportKasPdf';

export default function ModalKasPdfPreview({ reportData, onClose }) {
  const previewHtml = useMemo(
    () => (reportData ? buildKasReportHtml(reportData) : ''),
    [reportData]
  );

  if (!reportData) return null;

  const handleDownload = () => {
    downloadKasPdf(reportData);
    onClose();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }} onClick={onClose}>
      <div
        className="modal-content"
        style={{
          maxWidth: '920px',
          width: '95vw',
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
              Pratinjau Laporan Keuangan PDF
            </div>
            <div style={{ fontSize: '11.5px', color: '#dcfce7', marginTop: '2px', fontFamily: 'monospace' }}>
              File: {reportData.fileName}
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
              onClick={onClose}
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
            title="Pratinjau Laporan Keuangan"
            srcDoc={previewHtml}
            style={{
              width: '100%',
              maxWidth: '820px',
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

