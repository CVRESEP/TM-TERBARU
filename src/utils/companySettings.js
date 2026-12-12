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

