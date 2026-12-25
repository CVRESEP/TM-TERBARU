import React from 'react';
import { X } from 'lucide-react';

/**
 * Reusable search input with an inline clear (X) button when value is non-empty.
 */
const SearchInput = React.forwardRef(function SearchInput({
  value = '',
  onChange,
  onClear,
  placeholder = 'Cari...',
  className = 'search-input',
  style = {},
  ...rest
}, ref) {
  const hasValue = String(value ?? '').length > 0;

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else if (onChange) {
      onChange({ target: { value: '' } });
    }
  };

  return (
    <div
      className="search-input-wrap"
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        width: style?.width,
        maxWidth: '100%',
      }}
    >
      <input
        ref={ref}
        type="text"
        className={className}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        style={{
          ...style,
          paddingRight: hasValue ? '32px' : style?.paddingRight,
        }}
        {...rest}
      />
      {hasValue && (
        <button
          type="button"
          className="search-clear-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleClear}
          aria-label="Hapus pencarian"
          title="Hapus pencarian"
          style={{
            position: 'absolute',
            right: '6px',
            top: 0,
            bottom: 0,
            margin: 'auto 0',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '20px',
            height: '20px',
            padding: 0,
            border: 'none',
            borderRadius: '50%',
            backgroundColor: '#e2e8f0',
            color: '#334155',
            cursor: 'pointer',
          }}
        >
          <X size={13} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
});

export default SearchInput;
