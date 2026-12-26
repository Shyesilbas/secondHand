import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { orderService } from '../../order/services/orderService.js';
import { SECOND_MS } from '../../common/constants/time.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { parseError } from '../../common/errorHandler.js';
import logger from '../../common/utils/logger.js';

const INSUFFICIENT_STOCK = 'INVENTORY_INSUFFICIENT_STOCK';

// Shows the running countdown at once after a refresh, before the backend answers.
const readStoredExpiry = () => {
  try {
    const expiry = Number(sessionStorage.getItem(STORAGE_KEYS.CHECKOUT_EXPIRY));
    return expiry > Date.now() ? expiry : null;
  } catch (err) {
    logger.debug('SessionStorage read skipped', err);
    return null;
  }
};

const storeExpiry = (expiry) => {
  try {
    if (expiry) sessionStorage.setItem(STORAGE_KEYS.CHECKOUT_EXPIRY, String(expiry));
    else sessionStorage.removeItem(STORAGE_KEYS.CHECKOUT_EXPIRY);
  } catch (err) {
    logger.debug('SessionStorage write skipped', err);
  }
};

/**
 * Holds the cart's stock for the buyer while they check out. `secondsLeft` is null while nothing is held (the
 * request is running, or the checkout has only an accepted offer, whose stock the offer itself holds) and 0 once
 * the hold has ended. That does not block paying: checkout reserves the stock itself and refuses the order when it
 * cannot. `error` means the backend refused the hold, e.g. because the stock ran out.
 */
export const useCheckoutReservation = () => {
  const { t } = useTranslation();
  const [expiresAt, setExpiresAt] = useState(readStoredExpiry);
  // Compared with the clock instead of counted down: background tabs throttle intervals.
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState(null);
  const [isReserving, setIsReserving] = useState(false);

  const reserve = useCallback(async () => {
    setError(null);
    setIsReserving(true);
    try {
      const { reserved, remainingTtlSeconds } = await orderService.initiateCheckoutReservation();
      const holdsStock = Object.keys(reserved || {}).length > 0 && remainingTtlSeconds > 0;
      const expiry = holdsStock ? Date.now() + remainingTtlSeconds * SECOND_MS : null;
      setExpiresAt(expiry);
      setNow(Date.now());
      storeExpiry(expiry);
    } catch (err) {
      logger.warn('Could not initiate stock reservation:', err);
      setError(
        parseError(err).errorCode === INSUFFICIENT_STOCK
          ? t(
              'checkout_reservation_no_stock',
              'Ürünler şu an ayrılamadı: stok bitmiş ya da başka bir alıcı için ayrılmış olabilir. Biraz sonra tekrar dene.',
            )
          : getErrorMessage(
              err,
              t(
                'checkout_reservation_failed',
                'Sepetinizdeki ürünler rezerve edilemedi. Bazı ürünlerin stoğu tükenmiş olabilir.',
              ),
            ),
      );
    } finally {
      setIsReserving(false);
    }
  }, [t]);

  useEffect(() => {
    reserve();
  }, [reserve]);

  const isRunning = expiresAt !== null && now < expiresAt;
  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  const secondsLeft = expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - now) / SECOND_MS));
  return { secondsLeft, error, isReserving, reserve };
};
