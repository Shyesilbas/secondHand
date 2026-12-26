import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UpdatePhoneRequestDTO } from '../users.js';
import { formatPhoneForDisplay } from '../../common/utils/phoneFormatter.js';
import { formatDate } from '../../common/formatters.js';
import PhoneUpdateModal from '../../common/components/modals/PhoneUpdateModal.jsx';
import Button from '../../common/components/ui/Button.jsx';

const ProfilePersonalInfo = ({ user, onPhoneUpdate, isUpdatingPhone }) => {
  const { t } = useTranslation();
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [phoneFormData, setPhoneFormData] = useState({ ...UpdatePhoneRequestDTO });

  const handlePhoneUpdate = async () => {
    const success = await onPhoneUpdate(phoneFormData);
    if (success) {
      setShowPhoneModal(false);
      setPhoneFormData({ ...UpdatePhoneRequestDTO });
    }
  };

  const notSpecifiedLabel = t('not_specified', 'Belirtilmemiş');

  const getGenderLabel = (g) => {
    if (!g) return null;
    const lower = String(g).toLowerCase();
    if (lower === 'male' || lower === 'erkek') return t('male', 'Erkek');
    if (lower === 'female' || lower === 'kadın') return t('female', 'Kadın');
    if (lower === 'other' || lower === 'diğer') return t('other', 'Diğer');
    return g;
  };

  const fullName = `${user?.name || ''} ${user?.surname || ''}`.trim();
  const formattedPhone = user?.phoneNumber ? formatPhoneForDisplay(user.phoneNumber) : null;
  const formattedBirthDate = formatDate(user?.birthdate);
  const formattedMemberSince = formatDate(user?.accountCreationDate);

  const fields = [
    {
      key: 'fullName',
      label: t('full_name', 'Ad Soyad'),
      value: fullName,
    },
    {
      key: 'email',
      label: t('email_address', 'E-posta Adresi'),
      value: user?.email || null,
    },
    {
      key: 'phone',
      label: t('phone_number', 'Telefon Numarası'),
      value: formattedPhone,
      tabular: true,
      action: {
        label: formattedPhone ? t('edit', 'Düzenle') : t('add', 'Ekle'),
        onClick: () => {
          setPhoneFormData({ ...UpdatePhoneRequestDTO, newPhone: user?.phoneNumber || '' });
          setShowPhoneModal(true);
        },
        title: t('update_phone_number', 'Telefon Numarasını Güncelle'),
      },
    },
    {
      key: 'gender',
      label: t('gender', 'Cinsiyet'),
      value: getGenderLabel(user?.gender),
    },
    {
      key: 'birthDate',
      label: t('birth_date', 'Doğum Tarihi'),
      value: formattedBirthDate,
      tabular: true,
    },
    {
      key: 'memberSince',
      label: t('member_since_label', 'Üyelik'),
      value: formattedMemberSince,
      tabular: true,
    },
  ];

  return (
    <div>
      <dl className="divide-y divide-border-light">
        {fields.map((field) => {
          const hasValue = Boolean(field.value);

          return (
            <div
              key={field.key}
              className="flex min-h-14 flex-col justify-center py-3 sm:flex-row sm:items-center sm:justify-start sm:gap-6"
            >
              <dt className="shrink-0 text-sm text-text-tertiary sm:w-44">{field.label}</dt>
              <dd className="flex min-w-0 flex-1 items-center justify-between gap-4">
                <span
                  className={`min-w-0 break-words text-base ${
                    hasValue
                      ? `font-medium text-text-primary ${field.tabular ? 'tabular-nums' : ''}`
                      : 'text-text-tertiary'
                  }`}
                >
                  {hasValue ? field.value : notSpecifiedLabel}
                </span>
                {field.action && (
                  <Button
                    variant="soft"
                    onClick={field.action.onClick}
                    aria-label={field.action.title}
                    className="shrink-0"
                  >
                    {field.action.label}
                  </Button>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <p className="mt-5 max-w-prose text-sm text-text-tertiary">
        {t(
          'profile_public_hint',
          'Herkese açık profilinde adın, üyelik tarihin, ilanların, değerlendirmelerin ve herkese açık listelerin görünür.',
        )}
      </p>

      {showPhoneModal && (
        <PhoneUpdateModal
          isOpen={showPhoneModal}
          formData={phoneFormData}
          handleChange={(field, value) => setPhoneFormData((prev) => ({ ...prev, [field]: value }))}
          submit={handlePhoneUpdate}
          closeModal={() => setShowPhoneModal(false)}
          isUpdating={isUpdatingPhone}
        />
      )}
    </div>
  );
};

export default ProfilePersonalInfo;
