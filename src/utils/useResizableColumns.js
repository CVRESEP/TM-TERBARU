import { useState, useCallback, useEffect } from 'react';

export function useResizableColumns(storageKey, defaultWidths = {}) {
  const [colWidths, setColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...defaultWidths, ...parsed };
        }
      }
    } catch {
      // Ignore invalid localStorage
    }
    return defaultWidths;
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(colWidths));
    } catch {
      // Ignore storage quota error
    }
  }, [storageKey, colWidths]);

  const startResize = useCallback((colKey, e) => {
    const thEl = e.currentTarget?.parentElement;
    const startX = e.clientX;
    const startWidth = thEl ? thEl.getBoundingClientRect().width : (colWidths[colKey] || 120);

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleMouseMove = (moveEvent) => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.max(55, Math.min(700, Math.round(startWidth + delta)));
      setColWidths((prev) => ({ ...prev, [colKey]: nextWidth }));
    };

    const handleMouseUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [colWidths]);

  const resetWidths = useCallback(() => {
    setColWidths(defaultWidths);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
  }, [storageKey, defaultWidths]);

  return {
    colWidths,
    startResize,
    resetWidths,
    hasCustomWidths: Object.keys(colWidths).length > 0,
  };
}

