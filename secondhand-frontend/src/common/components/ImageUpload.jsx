import { useTranslation } from 'react-i18next';
import { useRef, useState } from 'react';
import { Check, Image as ImageIcon, Loader2, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import logger from '../utils/logger.js';
import { getErrorMessage } from '../utils/errorUtils.js';
import { MAX_IMAGE_MB, getImageFileProblem, uploadImage } from '../services/imageUploadService.js';
const ImageUpload = ({ onImageUpload, onImageRemove, imageUrl, disabled = false }) => {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);
  const { isAuthenticated } = useAuthState();
  const handleFileSelect = async (file) => {
    setError(null);
    if (!file) return;
    const problem = getImageFileProblem(file);
    if (problem) {
      setError(
        problem === 'type'
          ? t('image_upload_not_image', 'Lütfen bir görsel dosyası seçin.')
          : t('image_upload_too_large', { defaultValue: 'Görsel en fazla {{max}} MB olabilir.', max: MAX_IMAGE_MB }),
      );
      return;
    }
    if (!isAuthenticated) {
      setError(t('image_upload_login', 'Görsel yüklemek için giriş yapın.'));
      return;
    }
    setIsUploading(true);
    try {
      onImageUpload(await uploadImage(file));
    } catch (uploadError) {
      logger.error('Image upload error:', uploadError);
      setError(
        uploadError.code === 'ECONNABORTED'
          ? t('image_upload_timeout', 'Yükleme zaman aşımına uğradı. Lütfen tekrar deneyin.')
          : getErrorMessage(uploadError, t('image_upload_failed', 'Görsel yüklenemedi.')),
      );
    } finally {
      setIsUploading(false);
    }
  };
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    // Lets the same file be picked again after it was removed or refused.
    e.target.value = '';
    if (file) {
      handleFileSelect(file);
    }
  };
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setDragActive(true);
    }
  };
  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };
  const handleRemoveImage = () => {
    if (onImageRemove) {
      onImageRemove();
    }
    setError(null);
  };
  const openPicker = () => fileInputRef.current?.click();

  return (
    <div className="w-full">
      {imageUrl ? (
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
          <div className="aspect-square w-full max-w-md overflow-hidden rounded-xl bg-background-tertiary sm:w-3/5">
            <img
              src={imageUrl}
              alt={t('uploaded_image_alt', 'Yüklenen görsel')}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex flex-col items-start gap-2">
            <span
              className="inline-flex items-center gap-2 text-sm font-semibold text-status-success-text"
              role="status"
            >
              {isUploading ? (
                t('uploading', 'Yükleniyor…')
              ) : (
                <>
                  <Check className="h-4 w-4" strokeWidth={2} aria-hidden />
                  {t('uploaded', 'Yüklendi')}
                </>
              )}
            </span>
            {!disabled && (
              <>
                <Button variant="soft" onClick={openPicker} disabled={isUploading}>
                  {t('change_photo', 'Fotoğrafı değiştir')}
                </Button>
                <Button variant="danger" onClick={handleRemoveImage} disabled={isUploading}>
                  {t('remove', 'Kaldır')}
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || isUploading}
          className={`flex min-h-72 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed bg-background-tertiary p-6 text-center transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed ${
            dragActive ? 'border-accent-teal' : error ? 'border-status-error' : 'border-border'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={openPicker}
        >
          <span
            className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-background-primary text-text-primary"
            aria-hidden
          >
            {isUploading ? (
              <Loader2 className="h-7 w-7 animate-spin motion-reduce:animate-none" strokeWidth={1.5} />
            ) : (
              <ImageIcon className="h-7 w-7" strokeWidth={1.5} />
            )}
          </span>
          <span className="text-lg font-semibold tracking-tight text-text-primary">
            {isUploading
              ? t('uploading', 'Yükleniyor…')
              : dragActive
                ? t('drop_to_upload', 'Yüklemek için bırakın')
                : t('drag_drop_click', 'Fotoğraf seç ya da buraya bırak')}
          </span>
          <span className="mt-1 text-sm text-text-tertiary">
            {t('image_upload_limits', { defaultValue: 'PNG, JPG veya GIF, en fazla {{max}} MB', max: MAX_IMAGE_MB })}
          </span>
        </button>
      )}

      {error && (
        <div role="alert" className="mt-3 flex items-start gap-2 text-sm font-semibold text-status-error-text">
          <X className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled || isUploading}
      />
    </div>
  );
};
export default ImageUpload;
