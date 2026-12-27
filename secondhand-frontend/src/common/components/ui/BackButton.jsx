import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';

const BackButton = ({ onClick, className = '', children }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-text-secondary transition-colors duration-150 hover:text-text-primary focus-ring ${className}`}
    >
      <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      {children ?? t('back', 'Geri')}
    </button>
  );
};

export default BackButton;
