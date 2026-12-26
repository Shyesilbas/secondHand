import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { ImagePlus, X } from 'lucide-react';
import { uploadEvidenceImage } from '../services/complaintService.js';
import { COMPLAINT_DEFAULTS } from '../complaintConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { getImageFileProblem } from '../../common/services/imageUploadService.js';

/** Up to MAX_EVIDENCE_IMAGES screenshots, uploaded right away; the parent keeps the URL list. */
const EvidenceImagePicker = ({ urls, onChange, disabled }) => {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const [error, setError] = useState(null);
  const upload = useMutation({ mutationFn: uploadEvidenceImage });
  const remaining = COMPLAINT_DEFAULTS.MAX_EVIDENCE_IMAGES - urls.length;

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    const problem = getImageFileProblem(file);
    if (problem === 'type') {
      setError(t('complaint_upload_not_image', 'Lütfen bir görsel dosyası seçin.'));
      return;
    }
    if (problem === 'size') {
      setError(t('complaint_upload_too_large', "Her görsel 10MB'dan küçük olmalıdır."));
      return;
    }
    try {
      const url = await upload.mutateAsync(file);
      onChange([...urls, url]);
    } catch (err) {
      setError(getErrorMessage(err, t('complaint_upload_failed', 'Görsel yüklenemedi.')));
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-text-primary">
          {t('complaint_evidence_images', 'Kanıt görselleri (isteğe bağlı)')}
        </span>
        <span className="text-xs tabular-nums text-text-tertiary">
          {urls.length}/{COMPLAINT_DEFAULTS.MAX_EVIDENCE_IMAGES}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {urls.map((url) => (
          <div key={url} className="relative h-20 w-20 overflow-hidden rounded-md">
            <img
              src={url}
              alt={t('complaint_evidence_image', 'Kanıt görseli')}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onChange(urls.filter((u) => u !== url))}
              disabled={disabled}
              className="absolute right-1 top-1 rounded-full bg-background-primary p-1 text-text-secondary transition-colors duration-150 hover:text-text-primary"
              aria-label={t('remove_image', 'Görseli kaldır')}
            >
              <X className="h-3 w-3" strokeWidth={1.5} aria-hidden />
            </button>
          </div>
        ))}
        {remaining > 0 && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || upload.isPending}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-md bg-background-tertiary text-xs font-semibold text-text-secondary transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-50"
          >
            <ImagePlus className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            {upload.isPending ? t('uploading', 'Yükleniyor…') : t('add', 'Ekle')}
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      {error ? (
        <p className="mt-1 text-xs text-status-error-text">{error}</p>
      ) : (
        <p className="mt-1 text-xs text-text-tertiary">
          {t('complaint_evidence_hint', "Ekran görüntüleri Aura'nın şikayetinizi incelemesine yardımcı olur.")}
        </p>
      )}
    </div>
  );
};

export default EvidenceImagePicker;
