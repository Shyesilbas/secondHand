import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import CartFavoritesSection from './CartFavoritesSection.jsx';
import { Card, EmptyState } from '../../common/components/ui/index.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { ROUTES } from '../../common/constants/routes.js';

const EmptyCartView = ({
  isAuthenticated,
  favoritesLoading,
  favoritesError,
  onRetryFavorites,
  favoriteListings,
  userId,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="space-y-14">
      <EmptyState
        icon={ShoppingBag}
        titleAs="h2"
        title={t('empty_cart_title', 'Sepetiniz boş')}
        description={t('empty_cart_description', 'Beğendiğiniz ürünleri sepete ekleyerek başlayabilirsiniz.')}
        primaryAction={{
          label: t('browse_listings', 'İlanlara Gözat'),
          onClick: () => navigate(ROUTES.LISTINGS),
        }}
      />
      {isAuthenticated ? (
        <CartFavoritesSection
          listings={favoriteListings}
          isLoading={favoritesLoading}
          error={favoritesError}
          onRetry={onRetryFavorites}
          userId={userId}
        />
      ) : (
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-secondary">
            {t('empty_cart_guest_favorites', 'Kaydettiğiniz favori ilanları görmek için giriş yapın.')}
          </p>
          <Link to={ROUTES.LOGIN} className={`${buttonClasses()} shrink-0`}>
            {t('empty_cart_sign_in', 'Giriş yap')}
          </Link>
        </Card>
      )}
    </div>
  );
};

export default EmptyCartView;
