import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LifeBuoy } from 'lucide-react';
import { Button } from '../../common/components/ui/index.js';
import SupportRequestModal from './SupportRequestModal.jsx';

/** "Yardım iste" entry on an order or payment record; see SupportRequestModal for `subject`. */
const SupportRequestButton = ({ subject, variant = 'ghost', size = 'sm', onOpen }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!subject || !(subject.orderId || subject.paymentId)) return null;
  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={() => {
          onOpen?.();
          setOpen(true);
        }}
      >
        <LifeBuoy className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t('support_button', 'Yardım iste')}
      </Button>
      <SupportRequestModal isOpen={open} onClose={() => setOpen(false)} subject={subject} />
    </>
  );
};

export default SupportRequestButton;
