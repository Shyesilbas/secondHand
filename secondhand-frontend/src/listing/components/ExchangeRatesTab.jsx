import { useTranslation } from "react-i18next";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency } from '../../common/formatters.js';
import { fetchExchangeRate } from '../services/listingAddonService.js';
import { Button, Skeleton } from '../../common/components/ui/index.js';
import { Chip } from '../../common/components/forms/FormPrimitives.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { DAY_MS } from '../../common/constants/time.js';


const ExchangeRatesTab = ({
    price,
    currency
}) => {
    const {
        t
    } = useTranslation();
    const [selected, setSelected] = useState(currency === 'USD' ? 'EUR' : 'USD');
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: QUERY_KEYS.exchangeRate(currency, selected),
        queryFn: () => fetchExchangeRate(currency, selected),
        enabled: currency !== selected,
        staleTime: DAY_MS
    });
    const rate = data?.rate;
    const convertedValue = rate != null ? price * rate : null;
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-text-secondary">{t("select_target_currency")}</span>
                <div className="flex gap-2" role="group" aria-label={t("select_target_currency")}>
                    {['USD', 'EUR', 'TRY'].filter(c => c !== currency).map(curr => (
                        <Chip key={curr} selected={selected === curr} onClick={() => setSelected(curr)}>{curr}</Chip>
                    ))}
                </div>
            </div>

            <div className="grid min-h-24 gap-6 sm:grid-cols-2">
                <div>
                    <p className="text-sm text-text-secondary">{t("original_price")}</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">{formatCurrency(price, currency)}</p>
                </div>

                <div>
                    {isLoading ? (
                        <div className="space-y-2" aria-busy="true" aria-label={t("updating_rates")}>
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-6 w-32" />
                        </div>
                    ) : isError ? (
                        <div role="alert" className="flex items-center justify-between gap-3">
                            <p className="text-sm text-status-error-text">{t("unable_to_fetch_live_rates", "Canlı döviz kurları alınamadı")}</p>
                            <Button variant="secondary" size="sm" onClick={() => refetch()}>{t("try_again")}</Button>
                        </div>
                    ) : (
                        <div>
                            <p className="text-sm text-text-secondary">{t("converted_equivalent")}</p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">{formatCurrency(convertedValue, selected)}</p>
                            <p className="mt-1 text-xs tabular-nums text-text-tertiary">
                                1 {currency} = {(rate || 0).toFixed(4)} {selected}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <p className="text-xs text-text-tertiary">{t("exchange_rates_are_updated_daily_and_may")}</p>
        </div>
    );
};
export default ExchangeRatesTab;
