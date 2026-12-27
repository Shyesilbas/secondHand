import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthState } from '../../../auth/AuthContext.jsx';
import { parsePrice } from '../../formatters.js';
import { FieldError, FieldLabel, FormSection, QuantityStepper, SwitchRow } from './FormPrimitives.jsx';
import PriceField from './PriceField.jsx';
import { inputError, inputLead, inputNormal } from './inputStyles.js';

const TITLE_MAX = 100;
const DESCRIPTION_MAX = 5000;

const ListingBasics = ({ formData, errors = {}, onInputChange, enums, showQuantity = true }) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const defaultCanSendMessage = user?.canSendMessage ?? true;
  const setChecked = (name, checked) => onInputChange({ target: { name, checked, type: 'checkbox' } });

  // A new listing starts from the seller's global messaging setting; an edited one keeps its own value.
  useEffect(() => {
    if (formData.canSendMessage === undefined) {
      onInputChange({ target: { name: 'canSendMessage', checked: defaultCanSendMessage, type: 'checkbox' } });
    }
  }, [formData.canSendMessage, defaultCanSendMessage, onInputChange]);

  return (
    <>
      <FormSection id="listing-form-basics" title={t('title_and_description', 'Başlık ve açıklama')}>
        <div>
          <FieldLabel htmlFor="listing-title" counter={`${formData.title?.length || 0}/${TITLE_MAX}`}>
            {t('listing_title', 'İlan Başlığı')}
          </FieldLabel>
          <input
            id="listing-title"
            type="text"
            name="title"
            value={formData.title || ''}
            onChange={onInputChange}
            className={`${errors.title ? inputError : inputNormal} ${inputLead} placeholder:font-normal`}
            placeholder={t('e_g_iphone_13_pro_excellent_condition')}
            maxLength={TITLE_MAX}
          />
          <FieldError error={errors.title} />
        </div>
        <div>
          <FieldLabel htmlFor="listing-description" counter={`${formData.description?.length || 0}/${DESCRIPTION_MAX}`}>
            {t('description', 'Açıklama')}
          </FieldLabel>
          <textarea
            id="listing-description"
            name="description"
            value={formData.description || ''}
            onChange={onInputChange}
            rows={6}
            maxLength={DESCRIPTION_MAX}
            className={`${errors.description ? inputError : inputNormal} resize-none`}
            placeholder={t('describe_your_item_in_detail_condition_f')}
          />
          <FieldError error={errors.description} />
        </div>
      </FormSection>

      <FormSection title={showQuantity ? t('price_and_stock', 'Fiyat ve stok') : t('price', 'Fiyat')}>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="sm:col-span-2" data-field="price">
            <FieldLabel htmlFor="listing-price">{t('price', 'Fiyat')}</FieldLabel>
            <PriceField
              id="listing-price"
              value={formData.price ? parsePrice(formData.price) : null}
              onChange={(n) => onInputChange({ target: { name: 'price', value: n != null ? String(n) : '' } })}
              currency={formData.currency || 'TRY'}
              currencies={enums.currencies}
              onCurrencyChange={onInputChange}
              hasError={Boolean(errors.price)}
            />
            <FieldError error={errors.price || errors.currency} />
          </div>
          {showQuantity && (
            <div>
              <FieldLabel htmlFor="listing-quantity">{t('quantity', 'Miktar')}</FieldLabel>
              <QuantityStepper
                id="listing-quantity"
                name="quantity"
                value={formData.quantity ?? ''}
                onChange={(value) => onInputChange({ target: { name: 'quantity', value } })}
                hasError={Boolean(errors.quantity)}
              />
              <FieldError error={errors.quantity} />
            </div>
          )}
        </div>
      </FormSection>

      <FormSection id="listing-form-sale" title={t('message_and_delivery', 'Mesaj ve teslimat')}>
        <div className="divide-y divide-border-light">
          <SwitchRow
            name="canSendMessage"
            checked={Boolean(formData.canSendMessage ?? defaultCanSendMessage)}
            onChange={(checked) => setChecked('canSendMessage', checked)}
            label={t('allow_buyers_to_message', 'Alıcılar bu ilan için mesaj gönderebilsin')}
            description={t(
              'allow_buyers_to_message_hint',
              'Kapatırsan bu ilandaki yeni ve mevcut tüm sohbetler kilitlenir.',
            )}
          />
          <div data-field="allowMeetup">
            <SwitchRow
              name="allowMeetup"
              checked={Boolean(formData.allowMeetup)}
              onChange={(checked) => setChecked('allowMeetup', checked)}
              label={t('allow_meetup', 'Kendi şehrimde elden teslim ederim')}
              description={t(
                'allow_meetup_hint',
                'Alıcıyla güvenli bir noktada buluşursun. Sipariş gelince iki taraf birbirinin telefon numarasını görür.',
              )}
            />
            <FieldError error={errors.allowMeetup} />
          </div>
        </div>
      </FormSection>
    </>
  );
};

export default ListingBasics;
