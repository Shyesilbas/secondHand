import { createContext, use, useRef } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';

const DialogFlagContext = createContext(null);

/**
 * Dropdown menu: arrow keys, Escape, click outside and focus come with it. `trigger` is one button element.
 * An item that opens a dialog sets `opensDialog`.
 */
export const Menu = ({ trigger, children, align = 'end', className = '' }) => {
  const opensDialog = useRef(false);
  // The menu gives focus back to its trigger when it closes, which would take it out of the dialog that just opened.
  const keepFocusInDialog = (event) => {
    if (opensDialog.current) event.preventDefault();
    opensDialog.current = false;
  };
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          onCloseAutoFocus={keepFocusInDialog}
          className={`z-tooltip min-w-44 rounded-md border border-border bg-background-primary p-1.5 shadow-md ${className}`}
        >
          <DialogFlagContext value={opensDialog}>{children}</DialogFlagContext>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};

/** One entry; `icon` is a lucide component, `trailing` sits at the far end (a check, a count). */
export const MenuItem = ({
  icon: Icon,
  iconClassName = '',
  trailing,
  danger = false,
  opensDialog = false,
  onSelect,
  children,
  ...props
}) => {
  const dialogFlag = use(DialogFlagContext);
  const handleSelect = (event) => {
    dialogFlag.current = opensDialog;
    onSelect?.(event);
  };
  return (
    <DropdownMenu.Item
      onSelect={handleSelect}
      className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-sm font-medium outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-background-tertiary data-[disabled]:text-text-tertiary ${danger ? 'text-status-error-text' : 'text-text-primary'}`}
      {...props}
    >
      {Icon && (
        <Icon
          className={`h-4 w-4 shrink-0 ${danger ? '' : 'text-text-tertiary'} ${iconClassName}`}
          strokeWidth={1.5}
          aria-hidden
        />
      )}
      <span className="flex-1">{children}</span>
      {trailing}
    </DropdownMenu.Item>
  );
};

export const MenuSeparator = () => <DropdownMenu.Separator className="mx-3 my-1.5 h-px bg-border-light" />;
