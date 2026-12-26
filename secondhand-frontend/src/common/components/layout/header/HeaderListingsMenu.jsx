import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import HeaderDropdownPanel from './HeaderDropdownPanel.jsx';
import { HEADER_ATTENTION_DOT_CLASS, headerIconTriggerClass } from './HeaderIconButton.jsx';
import ListingsMenuItems from './ListingsMenuItems.jsx';

const HeaderListingsMenu = ({ isOpen, onToggle, onClose, attention }) => {
  const { t } = useTranslation();

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        title={t('orders', 'Siparişler')}
        aria-label={attention.toShipLabel || t('orders_menu', 'Siparişler ve ilanlar menüsü')}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={headerIconTriggerClass(isOpen)}
      >
        <Package className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        {attention.needsAttention && <span className={HEADER_ATTENTION_DOT_CLASS} aria-hidden />}
      </button>
      {isOpen && (
        <HeaderDropdownPanel>
          <ListingsMenuItems statuses={attention.statuses} onClose={onClose} />
        </HeaderDropdownPanel>
      )}
    </>
  );
};

export default HeaderListingsMenu;
