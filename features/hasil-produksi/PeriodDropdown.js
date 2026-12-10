import { useEffect, useRef, useState } from 'react';

export default function PeriodDropdown({ id, label, ariaLabel, options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const fieldRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!fieldRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    const active = menuRef.current?.querySelector('[aria-selected="true"]') || menuRef.current?.firstElementChild;
    active?.focus({ preventScroll: true });
    active?.scrollIntoView({ block: 'nearest' });
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    const items = [...menuRef.current.children];
    const index = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: Math.min(index + 1, items.length - 1),
      ArrowUp: Math.max(index - 1, 0),
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  };

  return (
    <div className="hp-date-picker-field" id={`${id}-field`} ref={fieldRef} onKeyDown={handleKeyDown}>
      <span>{label}</span>
      <button
        id={`${id}-trigger`}
        ref={triggerRef}
        type="button"
        className="hp-dropdown-trigger"
        aria-label={`${ariaLabel}: ${selected?.label || ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        {selected?.label}
        <span className="material-symbols-outlined" aria-hidden="true">expand_more</span>
      </button>
      {open && (
        <div className="hp-dropdown-menu custom-scrollbar" id={`${id}-menu`} ref={menuRef} role="listbox" aria-label={ariaLabel}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={option.value === value}
              className="hp-dropdown-option"
              onClick={() => {
                onChange(option.value);
                close();
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
