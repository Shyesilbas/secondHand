import axios from 'axios';
import { API_BASE_URL } from '../../constants/apiEndpoints.js';
import { SECOND_MS } from '../../constants/time.js';

export const REQUEST_TIMEOUT_MS = 10 * SECOND_MS;
export const UPLOAD_TIMEOUT_MS = 30 * SECOND_MS;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: REQUEST_TIMEOUT_MS,
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

export default apiClient;
