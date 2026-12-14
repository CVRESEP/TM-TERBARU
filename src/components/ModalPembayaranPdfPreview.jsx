import React, { useMemo } from 'react';
import { buildPembayaranReportHtml, downloadPembayaranPdf } from '../utils/exportPembayaranPdf';

export default function ModalPembayaranPdfPreview({ reportData, onClose }) {
  const previewHtml = useMemo(
    () => (reportData ? buildPembayaranReportHtml(reportData) : ''),
    [reportData]
  );

  if (!reportData) return null;

  const handleDownload = () => {
    downloadPembayaranPdf(reportData);
    onClose();
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }} onClick={onClose}>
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
              Pratinjau Laporan Pembayaran Kios PDF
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
            title="Pratinjau Laporan Pembayaran Kios"
            srcDoc={previewHtml}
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
