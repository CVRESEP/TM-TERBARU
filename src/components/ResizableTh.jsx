import React, { useState } from 'react';

export default function ResizableTh({
  colKey,
  width,
  onResizeStart,
  style = {},
  children,
  ...rest
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <th
      {...rest}
      style={{
        ...style,
        position: 'relative',
        width: width ? `${width}px` : style?.width,
        minWidth: width ? `${width}px` : style?.minWidth,
        maxWidth: width ? `${width}px` : style?.maxWidth,
        boxSizing: 'border-box',
      }}
    >
      {children}
      <span
        role="separator"
        aria-orientation="vertical"
        title="Geser untuk ubah lebar kolom"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onResizeStart(colKey, e);
        }}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: '7px',
          height: '100%',
          cursor: 'col-resize',
          userSelect: 'none',
          backgroundColor: hovered ? 'rgba(21, 128, 61, 0.35)' : 'transparent',
          borderRight: hovered ? '2px solid #15803d' : '2px solid transparent',
          transition: 'background-color 0.15s ease',
        }}
      />
    </th>
  );
}

