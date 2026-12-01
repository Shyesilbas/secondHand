import { useTranslation } from 'react-i18next';
import { enumLabel, enumTone } from '../constants/adminLabels.js';

const TONE_DOT = {
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  error: 'bg-status-error',
  info: 'bg-accent-teal',
  muted: 'bg-text-tertiary',
};

// Status in rows and headers: a small colored dot with quiet text (restrained UI standard).
const AdminStatusDot = ({ group, value, label, tone, className = '' }) => {
  const { t } = useTranslation();
  const resolvedTone = tone || enumTone(group, value);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-text-tertiary ${className}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[resolvedTone] || TONE_DOT.muted}`} aria-hidden />
      {label ?? enumLabel(t, group, value)}
    </span>
  );
};

export default AdminStatusDot;
