import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';

function extractOptionsFromChildren(children) {
  const list = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === 'option') {
      const val = child.props.value !== undefined ? child.props.value : child.props.children;
      const lbl = Array.isArray(child.props.children)
        ? child.props.children.join('')
        : String(child.props.children ?? val ?? '');
      list.push({
        value: val,
        label: lbl,
        disabled: Boolean(child.props.disabled),
      });
    } else if (child.type === 'optgroup' && child.props.children) {
      const groupLabel = child.props.label || '';
      React.Children.forEach(child.props.children, (sub) => {
        if (!React.isValidElement(sub) || sub.type !== 'option') return;
        const val = sub.props.value !== undefined ? sub.props.value : sub.props.children;
        const lbl = Array.isArray(sub.props.children)
          ? sub.props.children.join('')
          : String(sub.props.children ?? val ?? '');
        list.push({
          value: val,
          label: lbl,
          sublabel: groupLabel,
          disabled: Boolean(sub.props.disabled),
        });
      });
    }
  });
  return list;
}

export default function SearchableSelect({
  options = [],
  children = null,
  value = '',
  onChange,
  placeholder = '-- Pilih --',
  searchPlaceholder = 'Ketik untuk mencari...',
  required = false,
  disabled = false,
  className = '',
  style = {},
  triggerStyle = {},
  allowEmpty = false,
  emptyLabel = '-- Kosongkan / Bebas --',
  emptyValue = '',
  showClear = false,
  alignRight = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 215, openUp: false });
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const portalRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const minW = Math.max(rect.width, 215);
    const maxW = Math.min(380, window.innerWidth - 16);
    const width = Math.min(minW, maxW);
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    let left = alignRight ? rect.right - width : rect.left;
    if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8;
    if (left < 8) left = 8;
    setMenuPos({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left,
      width,
      openUp,
    });
  }, [alignRight]);

  const resolvedOptions = useMemo(() => {
    if (Array.isArray(options) && options.length > 0) return options;
    return extractOptionsFromChildren(children);
  }, [options, children]);

  const selectedOption = resolvedOptions.find((opt) => String(opt.value) === String(value));

  const filteredOptions = useMemo(() => {
    const query = searchText.toLowerCase().trim();
    if (!query) return resolvedOptions;
    return resolvedOptions.filter((opt) => {
      const labelMatch = String(opt.label || '').toLowerCase().includes(query);
      const subMatch = String(opt.sublabel || '').toLowerCase().includes(query);
      const valMatch = String(opt.value || '').toLowerCase().includes(query);
      return labelMatch || subMatch || valMatch;
    });
  }, [resolvedOptions, searchText]);

  useEffect(() => {
    if (!isOpen) return undefined;
    updateMenuPosition();
    const handleClickOutside = (e) => {
      const inTrigger = containerRef.current && containerRef.current.contains(e.target);
      const inPortal = portalRef.current && portalRef.current.contains(e.target);
      if (!inTrigger && !inPortal) {
        setIsOpen(false);
        setSearchText('');
        setHighlightedIndex(-1);
      }
    };
    const handleReposition = () => updateMenuPosition();
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      const t = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 10);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [isOpen]);

  const handleSelect = (optValue) => {
    if (onChange) {
      onChange({ target: { value: optValue } });
    }
    setIsOpen(false);
    setSearchText('');
    setHighlightedIndex(-1);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setSearchText('');
    if (onChange) {
      onChange({ target: { value: emptyValue } });
    }
  };

  const scrollItemIntoView = (index) => {
    if (listRef.current) {
      const items = listRef.current.querySelectorAll('.searchable-option-item');
      if (items[index]) {
        items[index].scrollIntoView({ block: 'nearest' });
      }
    }
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = highlightedIndex < filteredOptions.length - 1 ? highlightedIndex + 1 : 0;
      setHighlightedIndex(nextIndex);
      scrollItemIntoView(nextIndex);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = highlightedIndex > 0 ? highlightedIndex - 1 : filteredOptions.length - 1;
      setHighlightedIndex(prevIndex);
      scrollItemIntoView(prevIndex);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length && !filteredOptions[highlightedIndex].disabled) {
        handleSelect(filteredOptions[highlightedIndex].value);
      } else if (filteredOptions.length === 1 && !filteredOptions[0].disabled) {
        handleSelect(filteredOptions[0].value);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setSearchText('');
      setHighlightedIndex(-1);
    }
  };

  const canShowClear = (showClear || allowEmpty) && Boolean(value) && !disabled;

  return (
    <div
      ref={containerRef}
      className={`searchable-select-container ${className}`}
      style={{ position: 'relative', width: '100%', ...style }}
    >
      {required && (
        <input
          type="text"
          tabIndex={-1}
          value={value ?? ''}
          required
          onChange={() => {}}
          aria-hidden="true"
          style={{
            position: 'absolute',
            opacity: 0,
            width: '1px',
            height: '1px',
            bottom: 0,
            left: '50%',
            pointerEvents: 'none',
          }}
        />
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!isOpen) updateMenuPosition();
          setIsOpen((prev) => !prev);
          setSearchText('');
          setHighlightedIndex(-1);
        }}
        className="form-select"
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          textAlign: 'left',
          backgroundColor: disabled ? '#f3f4f6' : '#ffffff',
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontWeight: selectedOption ? 600 : 400,
          fontSize: '13px',
          color: selectedOption ? '#1e293b' : '#64748b',
          backgroundImage: 'none',
          paddingRight: '8px',
          ...triggerStyle,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {canShowClear && (
            <span
              role="button"
              tabIndex={-1}
              onClick={handleClear}
              title="Hapus Pilihan"
              style={{
                color: '#9ca3af',
                cursor: 'pointer',
                padding: '0 3px',
                fontSize: '12px',
                lineHeight: 1,
              }}
            >
              ✕
            </span>
          )}
          <span style={{ color: '#6b7280', fontSize: '10px', lineHeight: 1 }}>
            {isOpen ? '▲' : '▼'}
          </span>
        </span>
      </button>

      {isOpen && !disabled && createPortal(
        <div
          ref={portalRef}
          className="searchable-dropdown-list"
          style={{
            position: 'fixed',
            top: menuPos.top,
            left: menuPos.left,
            width: menuPos.width,
            transform: menuPos.openUp ? 'translateY(-100%)' : 'none',
            zIndex: 99999,
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxShadow: '0 10px 26px rgba(15, 23, 42, 0.22)',
            overflow: 'hidden',
          }}
        >
          {/* KOTAK PENCARIAN DI DALAM DROPDOWN */}
          <div style={{ padding: '6px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              placeholder={searchPlaceholder}
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              style={{ width: '100%', padding: '5px 8px', fontSize: '12px', backgroundColor: '#ffffff' }}
            />
          </div>

          <div ref={listRef} style={{ maxHeight: '220px', overflowY: 'auto', padding: '4px 0' }}>
            {allowEmpty && (
              <div
                className={`searchable-option-item ${!value ? 'selected' : ''}`}
                onClick={() => handleSelect(emptyValue)}
                style={{
                  padding: '7px 12px',
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  color: '#6b7280',
                  fontStyle: 'italic',
                  backgroundColor: !value ? '#eff6ff' : 'transparent',
                  borderBottom: '1px solid #f1f5f9',
                }}
              >
                {emptyLabel}
              </div>
            )}

            {filteredOptions.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: '12px', color: '#9ca3af', textAlign: 'center' }}>
                Tidak ditemukan: "<strong>{searchText}</strong>"
              </div>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = String(opt.value) === String(value);
                const isHighlighted = index === highlightedIndex;

                return (
                  <div
                    key={`${opt.value}_${index}`}
                    className={`searchable-option-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      if (!opt.disabled) handleSelect(opt.value);
                    }}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    style={{
                      padding: '7px 12px',
                      cursor: opt.disabled ? 'not-allowed' : 'pointer',
                      opacity: opt.disabled ? 0.5 : 1,
                      backgroundColor: isHighlighted ? '#f0fdf4' : isSelected ? '#eff6ff' : 'transparent',
                      borderLeft: isSelected ? '3px solid #15803d' : '3px solid transparent',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      transition: 'background-color 0.1s',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: isSelected ? 800 : 600, color: isSelected ? '#15803d' : '#1e293b', fontSize: '12.5px' }}>
                        {opt.label}
                      </span>
                      {opt.badge && (
                        <span className="badge badge-info" style={{ fontSize: '10px', padding: '1px 5px' }}>
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    {opt.sublabel && (
                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
