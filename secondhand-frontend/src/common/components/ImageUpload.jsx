import { useTranslation } from "react-i18next";
import { useRef, useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import logger from '../utils/logger.js';
import { getErrorMessage } from '../utils/errorUtils.js';
import { MAX_IMAGE_MB, getImageFileProblem, uploadImage } from '../services/imageUploadService.js';
const ImageUpload = ({
  onImageUpload,
  onImageRemove,
  imageUrl,
  disabled = false
}) => {
  const {
    t
  } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);
  const {
    isAuthenticated
  } = useAuthState();
  const handleFileSelect = async file => {
    setError(null);
    if (!file) return;
    const problem = getImageFileProblem(file);
    if (problem) {
      setError(problem === 'type'
        ? t('image_upload_not_image', 'Lütfen bir görsel dosyası seçin.')
        : t('image_upload_too_large', { defaultValue: 'Görsel en fazla {{max}} MB olabilir.', max: MAX_IMAGE_MB }));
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
      setError(uploadError.code === 'ECONNABORTED'
        ? t('image_upload_timeout', 'Yükleme zaman aşımına uğradı. Lütfen tekrar deneyin.')
        : getErrorMessage(uploadError, t('image_upload_failed', 'Görsel yüklenemedi.')));
    } finally {
      setIsUploading(false);
    }
  };
  const handleFileChange = e => {
    const file = e.target.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };
  const handleDrop = e => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };
  const handleDragOver = e => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setDragActive(true);
    }
  };
  const handleDragLeave = e => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };
  const handleClick = () => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };
  const handleRemoveImage = () => {
    if (onImageRemove) {
      onImageRemove();
    }
    setError(null);
  };
  return (
    <div className="w-full">
        {imageUrl ? (
          <div key="preview" className="relative overflow-hidden rounded border border-border-light bg-background-secondary">
            <div className="flex h-56 w-full items-center justify-center p-3">
              <img
                src={imageUrl}
                alt={t("uploaded_image_alt", "Yüklenen görsel")}
                className="h-full w-full object-contain"
              />
            </div>
            {!disabled && (
              <div className="flex items-center justify-between border-t border-border-light bg-background-primary px-3.5 py-2">
                <div className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
                  <span>{t("uploaded", "Yüklendi")}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="inline-flex items-center gap-1 rounded border border-border-light bg-background-primary px-2.5 py-1 text-xs font-semibold text-status-error transition-colors hover:bg-background-secondary"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{t("remove", "Kaldır")}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            key="dropzone"
            className={`relative flex h-44 w-full cursor-pointer flex-col items-center justify-center rounded border border-dashed transition-colors ${dragActive
                ? 'border-primary bg-background-secondary'
                : error
                  ? 'border-status-error bg-background-secondary'
                  : 'border-border bg-background-secondary hover:border-card-border-hover hover:bg-background-tertiary'
              } ${disabled ? 'cursor-not-allowed opacity-50' : ''} ${isUploading ? 'pointer-events-none' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={handleClick}
          >
            {isUploading ? (
              <div className="flex flex-col items-center text-center">
                <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
                <p className="text-sm font-semibold text-text-primary">{t("uploading", "Yükleniyor…")}</p>
                <p className="mt-0.5 text-xs text-text-tertiary">{t("compressing_and_uploading_your_image", "Resminiz sıkıştırılıyor ve yükleniyor")}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center p-4 text-center">
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded bg-background-tertiary text-text-secondary">
                  {dragActive ? <Upload className="h-4 w-4" strokeWidth={1.5} /> : <ImageIcon className="h-4 w-4" strokeWidth={1.5} />}
                </div>
                <p className="text-sm font-semibold text-text-primary">
                  {dragActive ? t("drop_to_upload", "Yüklemek için bırakın") : t("drag_drop_click", "Görsel yüklemek için sürükleyin veya seçin")}
                </p>
                <p className="mt-0.5 text-xs text-text-tertiary">{t("png_jpg_or_gif_max_10mb", "PNG, JPG veya GIF (maks 10MB)")}</p>
              </div>
            )}
          </div>
        )}

      {error && (
        <div className="mt-2.5 flex items-start gap-2 rounded border border-border-light bg-background-secondary px-3 py-2 text-sm text-status-error">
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