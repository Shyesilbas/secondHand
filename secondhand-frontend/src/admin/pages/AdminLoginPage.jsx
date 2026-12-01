import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import BrandMark from '../../common/components/layout/BrandMark.jsx';
import Alert from '../../common/components/ui/Alert.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

const AdminLoginPage = () => {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isLoading && isAuthenticated) {
    const target = location.state?.from?.pathname || ROUTES.ADMIN;
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMessage(t('admin_login_missing_fields', 'Lütfen e-posta/Admin No ve şifrenizi girin.'));
      return;
    }
    setSubmitting(true);
    setErrorMessage('');
    try {
      await login({ identifier: identifier.trim(), password });
      const target = location.state?.from?.pathname || ROUTES.ADMIN;
      navigate(target, { replace: true });
    } catch (err) {
      setErrorMessage(
        getErrorMessage(err, t('admin_login_failed', 'Yönetici girişi başarısız. Bilgilerinizi kontrol edin.'))
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background-page flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-background-primary border border-border-light rounded p-6 shadow-sm sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <BrandMark />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-sm bg-background-secondary text-text-secondary">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            {t('admin_login_badge', 'Yönetim paneli')}
          </span>
        </div>

        {errorMessage && (
          <Alert message={errorMessage} />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-identifier" className="block text-sm font-medium text-text-primary">
              {t('admin_login_identifier_label', 'E-posta veya yönetici no')}
            </label>
            <input
              id="admin-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={inputNormal}
              disabled={submitting}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-sm font-medium text-text-primary">
              {t('admin_login_password_label', 'Şifre')}
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputNormal}
              disabled={submitting}
              required
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full">
            <Lock className="w-4 h-4" strokeWidth={1.5} />
            <span>
              {submitting
                ? t('admin_login_submitting', 'Oturum açılıyor...')
                : t('admin_login_submit', 'Giriş yap')}
            </span>
          </Button>
        </form>

        <div className="pt-4 border-t border-border-light flex items-center justify-end text-xs">
          <Link
            to={ROUTES.HOME}
            className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{t('admin_back_to_store', 'Mağazaya Dön')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminLoginPage;
