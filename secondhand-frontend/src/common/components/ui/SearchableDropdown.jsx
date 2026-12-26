import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
const SearchableDropdown = ({
  options = [],
  selectedValues = [],
  onSelectionChange,
  placeholder,
  label,
  multiple = true,
  searchPlaceholder,
  className = '',
  maxDisplayItems = 3,
  disabled = false,
  usePortal = false,
}) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [portalStyle, setPortalStyle] = useState({});
  const [portalReady, setPortalReady] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  const portalRef = useRef(null);
  const searchInputRef = useRef(null);
  const getOptionValue = (o) => o?.id ?? o?.value ?? o?.name;
  const getOptionLabel = (o) => o?.label ?? o?.name ?? String(getOptionValue(o) ?? '');
  const filteredOptions = options.filter((o) => {
    const term = searchTerm.toLowerCase();
    if (getOptionLabel(o).toLowerCase().includes(term)) return true;
    if (Array.isArray(o?.aliases) && o.aliases.some((a) => String(a).toLowerCase().includes(term))) return true;
    return false;
  });
  const toggleDropdown = (e) => {
    if (disabled) return;
    if (e && e.stopPropagation) e.stopPropagation();
    setIsOpen((prev) => {
      const next = !prev;
      if (next) setPortalReady(false);
      return next;
    });
  };
  const handleClickOutside = useCallback(
    (e) => {
      const inTrigger = buttonRef.current?.contains(e.target) || dropdownRef.current?.contains(e.target);
      const inPortal = usePortal && portalRef.current?.contains(e.target);
      if (!inTrigger && !inPortal) {
        setIsOpen(false);
        setSearchTerm('');
      }
    },
    [usePortal],
  );
  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [handleClickOutside]);
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);
  useEffect(() => {
    if (isOpen && !disabled && (portalReady || !usePortal)) searchInputRef.current?.focus();
  }, [isOpen, disabled, portalReady, usePortal]);
  useLayoutEffect(() => {
    if (isOpen && usePortal && buttonRef.current) {
      let rAF = null;
      const updatePosition = () => {
        if (!buttonRef.current) return;
        const rect = buttonRef.current.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
          rAF = requestAnimationFrame(updatePosition);
          return;
        }
        setPortalStyle({
          position: 'fixed',
          top: rect.bottom + 8,
          left: rect.left,
          width: rect.width,
          zIndex: 99999,
          opacity: 1,
          pointerEvents: 'auto',
          isolation: 'isolate',
        });
        setPortalReady(true);
      };
      updatePosition();
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
      return () => {
        if (rAF) cancelAnimationFrame(rAF);
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [isOpen, usePortal]);
  const handleOptionClick = (value) => {
    if (multiple) {
      const newSelection = selectedValues.includes(value)
        ? selectedValues.filter((v) => v !== value)
        : [...selectedValues, value];
      onSelectionChange(newSelection);
    } else {
      onSelectionChange([value]);
      setIsOpen(false);
      setSearchTerm('');
    }
  };
  const handleClearAll = () => onSelectionChange([]);
  const getDisplayText = () => {
    if (!selectedValues.length) return placeholder || t('dropdown_select', 'Seçin');
    if (selectedValues.length <= maxDisplayItems) {
      return selectedValues
        .map((v) => options.find((o) => getOptionValue(o) === v))
        .map((o, idx) => (o ? getOptionLabel(o) : selectedValues[idx]))
        .join(', ');
    }
    return t('dropdown_selected_count', { count: selectedValues.length, defaultValue: '{{count}} seçim' });
  };
  const dropdownContent = (
    <div
      ref={usePortal ? portalRef : undefined}
      className="bg-background-primary rounded-md border border-border shadow-md overflow-hidden"
      style={usePortal ? portalStyle : {}}
    >
      <div className="relative border-b border-border-light">
        <Search
          className="absolute left-4 top-1/2 transform -translate-y-1/2 text-text-muted w-4 h-4"
          strokeWidth={1.5}
        />
        <input
          ref={searchInputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={searchPlaceholder || t('dropdown_search', 'Ara...')}
          className="w-full bg-transparent py-3 pl-10 pr-4 text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
        />
      </div>

      <div className="max-h-60 overflow-y-auto p-1.5 overscroll-contain">
        {filteredOptions.length === 0 ? (
          <div className="px-4 py-6 text-sm text-text-tertiary text-center flex flex-col items-center gap-2 tracking-tight">
            <Search className="w-8 h-8 text-secondary-300" strokeWidth={1.5} />
            {t('no_options_found')}
          </div>
        ) : (
          filteredOptions.map((o) => {
            const optionValue = getOptionValue(o);
            const isSelected = selectedValues.includes(optionValue);
            return (
              <button
                key={optionValue}
                type="button"
                onClick={() => handleOptionClick(optionValue)}
                className={`w-full px-4 py-2.5 text-left text-sm rounded flex items-center justify-between transition-colors duration-150 mb-0.5 tracking-tight ${isSelected ? 'bg-background-tertiary text-text-primary font-medium' : 'text-text-secondary hover:bg-background-secondary'}`}
              >
                <span>{getOptionLabel(o)}</span>
                {isSelected && <Check className="w-4 h-4 text-text-primary" strokeWidth={1.5} />}
              </button>
            );
          })
        )}
      </div>

      {multiple && selectedValues.length > 0 && (
        <div className="px-4 py-3 border-t border-border-light text-sm text-text-tertiary flex items-center justify-between font-medium tracking-tight">
          <span>{t('dropdown_selected_count', { count: selectedValues.length, defaultValue: '{{count}} seçim' })}</span>
          <button
            type="button"
            onClick={handleClearAll}
            className="text-text-secondary hover:text-text-primary hover:underline transition-colors"
          >
            {t('clear_all')}
          </button>
        </div>
      )}
    </div>
  );
  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {label && <label className="mb-1.5 block text-sm font-medium text-text-primary">{label}</label>}

      {/* The clear button sits beside the trigger, not inside it: a button cannot contain a button. */}
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          onClick={toggleDropdown}
          disabled={disabled}
          aria-expanded={isOpen}
          className={`flex w-full items-center justify-between gap-2 rounded border bg-background-primary px-3 py-2 text-left transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${disabled ? 'cursor-not-allowed border-border bg-background-secondary' : isOpen ? 'border-border-focus ring-2 ring-border-focus' : 'border-border hover:border-card-border-hover'}`}
        >
          <span
            className={`truncate text-sm ${selectedValues.length ? 'text-text-primary font-medium' : 'text-text-muted'} ${multiple && selectedValues.length ? 'pr-8' : ''}`}
          >
            {getDisplayText()}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-text-muted transition-transform duration-200 ${!disabled && isOpen ? 'rotate-180 text-text-secondary' : ''}`}
            strokeWidth={1.5}
          />
        </button>
        {multiple && selectedValues.length > 0 && !disabled && (
          <button
            type="button"
            onClick={handleClearAll}
            aria-label={t('clear_all')}
            className="absolute right-8 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-text-muted transition-colors hover:text-status-error-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {isOpen &&
        !disabled &&
        (usePortal ? (
          portalReady && createPortal(dropdownContent, document.body)
        ) : (
          <div className="absolute top-full left-0 right-0 mt-2 z-50">{dropdownContent}</div>
        ))}
    </div>
  );
};
export default SearchableDropdown;
