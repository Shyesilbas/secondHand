import { useTranslation } from 'react-i18next';
import { SUPPORT_STATUS } from '../supportConstants.js';

const SupportStatusDot = ({ status }) => {
  const { t } = useTranslation();
  const [key, fallback, dot] = SUPPORT_STATUS[status] || SUPPORT_STATUS.OPEN;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-text-tertiary">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
      {t(key, fallback)}
    </span>
  );
};

export default SupportStatusDot;
