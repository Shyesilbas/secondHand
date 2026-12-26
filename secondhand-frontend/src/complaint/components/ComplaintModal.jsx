import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { Button, Modal } from '../../common/components/ui/index.js';
import logger from '../../common/utils/logger.js';
import { COMPLAINT_DEFAULTS, COMPLAINT_REASON_LABELS, labelOf } from '../complaintConstants.js';
import EvidenceImagePicker from './EvidenceImagePicker.jsx';
import { inputError, inputNormal } from '../../common/components/forms/inputStyles.js';
const ComplaintModal = ({
  isOpen,
  onClose,
  onSubmit,
  targetUserName,
  targetUserId,
  listingId,
  listingTitle,
  chatRoomId,
  reportedMessage,
  isLoading,
}) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    reason: '',
    description: '',
    evidenceImageUrls: [],
  });
  const [errors, setErrors] = useState({});
  useEffect(() => {
    if (isOpen) {
      setFormData({
        reason: '',
        description: '',
        evidenceImageUrls: [],
      });
      setErrors({});
    }
  }, [isOpen]);
  const validateForm = () => {
    const newErrors = {};
    if (!formData.reason.trim()) {
      newErrors.reason = t('complaint_reason_required', 'Bir neden seçmelisiniz.');
    }
    if (!formData.description.trim()) {
      newErrors.description = t('complaint_description_required', 'Açıklama gereklidir.');
    } else if (formData.description.trim().length < COMPLAINT_DEFAULTS.MIN_DESCRIPTION_LENGTH) {
      newErrors.description = t('complaint_description_too_short', 'Açıklama en az 10 karakter olmalıdır.');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  const { user: currentUser } = useAuthState();
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      logger.error('User must be logged in to submit a complaint.');
      return;
    }
    if (!validateForm()) return;
    const complaintData = {
      complainerId: currentUser.id,
      complainedUserId: targetUserId,
      listingId,
      chatRoomId,
      reportedMessageId: reportedMessage?.id,
      reason: formData.reason,
      description: formData.description.trim(),
      evidenceImageUrls: formData.evidenceImageUrls,
    };
    try {
      await onSubmit(complaintData);
      onClose();
    } catch (error) {
      // useComplaints already shows the error toast; keep the form open so the user can retry.
      logger.error('Complaint submission failed:', error);
    }
  };
  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }
  };
  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onClose}
      title={
        reportedMessage
          ? t('report_message', 'Mesajı şikayet et')
          : listingId
            ? t('report_listing', 'İlanı şikayet et')
            : t('report_user', 'Kullanıcıyı şikayet et')
      }
      size="sm"
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={isLoading}>
            {t('cancel')}
          </Button>
          <Button
            type="submit"
            form="complaint-form"
            disabled={isLoading || !formData.reason || !formData.description.trim()}
          >
            {isLoading ? t('submitting') : t('submit_complaint')}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-text-secondary">
        {t('you_are_reporting')}{' '}
        <span className="font-medium text-text-primary">
          {listingId && listingTitle ? listingTitle : targetUserName}
        </span>
      </p>
      {reportedMessage && (
        <blockquote className="mb-5 rounded-lg bg-background-tertiary px-5 py-4 text-sm text-text-secondary">
          <span className="mb-1 block text-xs text-text-tertiary">{t('reported_message', 'Şikayet edilen mesaj')}</span>
          <span className="break-words">
            {reportedMessage.deletedBySender ? (
              <span className="italic">{t('message_deleted_by_sender', 'Bu mesaj gönderen tarafından silindi.')}</span>
            ) : (
              reportedMessage.content
            )}
          </span>
        </blockquote>
      )}
      <form id="complaint-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor="complaint-reason" className="mb-1.5 block text-sm font-semibold text-text-primary">
            {t('reason')}
          </label>
          <select
            id="complaint-reason"
            value={formData.reason}
            onChange={(e) => handleInputChange('reason', e.target.value)}
            aria-invalid={Boolean(errors.reason)}
            className={errors.reason ? inputError : inputNormal}
            disabled={isLoading}
          >
            <option value="">{t('select_a_reason')}</option>
            {Object.keys(COMPLAINT_REASON_LABELS).map((reason) => (
              <option key={reason} value={reason}>
                {labelOf(COMPLAINT_REASON_LABELS, reason, t)}
              </option>
            ))}
          </select>
          {errors.reason && <p className="mt-1 text-xs text-status-error-text">{errors.reason}</p>}
        </div>

        <div>
          <label htmlFor="complaint-description" className="mb-1.5 block text-sm font-semibold text-text-primary">
            {t('detailed_description')}
          </label>
          <textarea
            id="complaint-description"
            value={formData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            rows={5}
            aria-invalid={Boolean(errors.description)}
            className={`${errors.description ? inputError : inputNormal} resize-none`}
            placeholder={t('please_explain_your_complaint_in_detail')}
            disabled={isLoading}
            maxLength={COMPLAINT_DEFAULTS.MAX_DESCRIPTION_LENGTH}
          />
          <div className="mt-1 flex items-start justify-between gap-3 text-xs">
            {errors.description ? (
              <p className="text-status-error-text">{errors.description}</p>
            ) : (
              <p className="text-text-tertiary">{t('a_detailed_explanation_helps_us_resolve_')}</p>
            )}
            <p className="shrink-0 tabular-nums text-text-tertiary">
              {formData.description.length}/{COMPLAINT_DEFAULTS.MAX_DESCRIPTION_LENGTH}
            </p>
          </div>
        </div>

        <EvidenceImagePicker
          urls={formData.evidenceImageUrls}
          onChange={(urls) => handleInputChange('evidenceImageUrls', urls)}
          disabled={isLoading}
        />

        <div>
          <h4 className="text-sm font-semibold text-text-primary">{t('how_does_the_complaint_process_work')}</h4>
          <p className="mt-1 text-sm text-text-secondary">{t('we_will_review_your_complaint_and_get_ba')}</p>
        </div>
      </form>
    </Modal>
  );
};
export default ComplaintModal;
