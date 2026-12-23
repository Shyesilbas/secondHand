import { API_ENDPOINTS } from '../constants/apiEndpoints.js';
import { UPLOAD_TIMEOUT_MS } from './api/config.js';
import { post } from './api/request.js';
import { compressImage } from '../utils/imageOptimizer.js';

/** Size limit of an uploaded image, before compression. */
export const MAX_IMAGE_MB = 10;

/** Problem with the picked file (`type` or `size`), or null when it can be uploaded. */
export const getImageFileProblem = (file) => {
  if (!file.type?.startsWith('image/')) return 'type';
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return 'size';
  return null;
};

/** Compresses one image, uploads it through the platform image service and returns its URL. */
export const uploadImage = async (file, { maxSide = 1200, quality = 0.8 } = {}) => {
  const formData = new FormData();
  formData.append('image', await compressImage(file, { maxWidth: maxSide, maxHeight: maxSide, quality }));
  const response = await post(API_ENDPOINTS.IMAGES.UPLOAD, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
  });
  if (!response?.imageUrl) throw new Error('Upload returned no image URL');
  return response.imageUrl;
};
