export const APP_FONT_OPTIONS = [
  {
    key: 'system',
    label: 'Default Sistem (Segoe UI / Roboto)',
    css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  {
    key: 'arial_narrow',
    label: 'Arial Narrow (Ramping — otomatis Archivo Narrow di HP/Tablet)',
    css: '"Arial Narrow", "Archivo Narrow", "Roboto Condensed", Arial, sans-serif',
  },
  {
    key: 'archivo_narrow',
    label: 'Archivo Narrow (Ramping & Modern)',
    css: '"Archivo Narrow", "Arial Narrow", Arial, sans-serif',
  },
  {
    key: 'roboto_condensed',
    label: 'Roboto Condensed (Ramping & Tegas)',
    css: '"Roboto Condensed", "Arial Narrow", Arial, sans-serif',
  },
  {
    key: 'inter',
    label: 'Inter (Modern & Rapi untuk Tabel)',
    css: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'plus_jakarta',
    label: 'Plus Jakarta Sans (Modern & Hangat)',
    css: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'poppins',
    label: 'Poppins (Bulat & Tegas)',
    css: '"Poppins", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'nunito',
    label: 'Nunito (Lembut & Membulat)',
    css: '"Nunito", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'roboto',
    label: 'Roboto (Kompak & Netral)',
    css: '"Roboto", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'ibm_plex',
    label: 'IBM Plex Sans (Korporat & Laporan)',
    css: '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'barlow_condensed',
    label: 'Barlow Condensed (Ramping & Modern untuk Angka)',
    css: '"Barlow Condensed", "Arial Narrow", Arial, sans-serif',
  },
  {
    key: 'oswald',
    label: 'Oswald (Ramping, Tebal & Berkarakter)',
    css: '"Oswald", "Arial Narrow", Arial, sans-serif',
  },
  {
    key: 'dm_sans',
    label: 'DM Sans (Minimalis & Bersih)',
    css: '"DM Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'outfit',
    label: 'Outfit (Geometris Modern & Halus)',
    css: '"Outfit", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'manrope',
    label: 'Manrope (Profesional & Angka Rapi)',
    css: '"Manrope", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'work_sans',
    label: 'Work Sans (Seimbang & Nyaman di Layar)',
    css: '"Work Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'montserrat',
    label: 'Montserrat (Lebar, Tegas & Elegan)',
    css: '"Montserrat", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'lato',
    label: 'Lato (Klasik, Hangat & Mudah Dibaca)',
    css: '"Lato", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'source_sans',
    label: 'Source Sans 3 (Standar ERP & Dokumentasi)',
    css: '"Source Sans 3", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  {
    key: 'jetbrains_mono',
    label: 'JetBrains Mono (Monospace Presisi untuk Kode & Angka)',
    css: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  },
];

export const GOOGLE_FONTS_LINK_URL =
  'https://fonts.googleapis.com/css2?family=Archivo+Narrow:wght@400;600;700&family=Barlow+Condensed:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Lato:wght@400;700;900&family=Manrope:wght@400;500;600;700;800&family=Montserrat:wght@400;500;600;700;800&family=Nunito:wght@400;600;700;800&family=Oswald:wght@400;500;600;700&family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Poppins:wght@400;500;600;700;800&family=Roboto+Condensed:wght@400;600;700&family=Roboto:wght@400;500;700&family=Source+Sans+3:wght@400;500;600;700&family=Work+Sans:wght@400;500;600;700&display=swap';

export function getActiveAppFontCss() {
  if (typeof document !== 'undefined') {
    const varVal = document.documentElement.style.getPropertyValue('--app-font-family')?.trim();
    if (varVal) return varVal;
    const bodyVal = document.body?.style?.fontFamily?.trim();
    if (bodyVal) return bodyVal;
  }
  return APP_FONT_OPTIONS[0].css;
}

export function applyAppFont(fontKey = 'system') {
  if (typeof document === 'undefined') return;
  const matched = APP_FONT_OPTIONS.find((f) => f.key === fontKey) || APP_FONT_OPTIONS[0];
  document.documentElement.style.setProperty('--app-font-family', matched.css);
  if (document.body) {
    document.body.style.fontFamily = matched.css;
  }
}

export function resolveBranchCompanyName(settings, selectedBranch, fallback = 'PT TANI MAKMUR TUNAS MUDA') {
  const b1Name = String(settings?.branch1Name || 'Magetan').trim().toLowerCase();
  const b2Name = String(settings?.branch2Name || 'Sragen').trim().toLowerCase();
  const c1 = String(settings?.companyNameBranch1 || '').trim();
  const c2 = String(settings?.companyNameBranch2 || '').trim();
  const sel = String(selectedBranch || '').trim().toLowerCase();

  if (sel && sel !== 'all') {
    if ((sel === b1Name || sel.includes(b1Name)) && c1) return c1;
    if ((sel === b2Name || sel.includes(b2Name)) && c2) return c2;
  }
  return String(settings?.companyName || '').trim() || fallback;
}

export function resolveBranchDirectorName(settings, selectedBranch) {
  const b1Name = String(settings?.branch1Name || 'Magetan').trim().toLowerCase();
  const b2Name = String(settings?.branch2Name || 'Sragen').trim().toLowerCase();
  const d1 = String(settings?.directorBranch1 || '').trim();
  const d2 = String(settings?.directorBranch2 || '').trim();
  const sel = String(selectedBranch || '').trim().toLowerCase();

  if (sel && sel !== 'all') {
    if (sel === b1Name || sel.includes(b1Name)) return d1;
    if (sel === b2Name || sel.includes(b2Name)) return d2;
  }
  if (d1 && d2 && d1 !== d2) return `${d1} / ${d2}`;
  return d1 || d2 || '';
}

