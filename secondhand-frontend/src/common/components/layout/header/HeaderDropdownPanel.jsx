const HeaderDropdownPanel = ({ children, width = 'w-60', className = '' }) => (
  <div
    className={`absolute right-0 top-full z-tooltip mt-2 ${width} rounded-lg border border-border-light bg-background-primary p-2 shadow-md ${className}`.trim()}
  >
    {children}
  </div>
);

export default HeaderDropdownPanel;
