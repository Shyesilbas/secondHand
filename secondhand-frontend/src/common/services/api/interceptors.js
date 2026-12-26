import apiClient, { REQUEST_TIMEOUT_MS } from './config.js';
import { clearUser } from '../storage/tokenStorage.js';
import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../../constants/apiEndpoints.js';
import logger from '../../utils/logger.js';
import i18n from '../../../i18n.js';

const ADMIN_URL_PREFIX = '/v1/admin/';
const CSRF_COOKIE_PREFIX = 'XSRF-TOKEN=';

/** Runs `refresh` once at a time: every request that hits a 401 meanwhile waits for the same attempt. */
const singleFlight = (refresh) => {
  let inFlight = null;
  return () => {
    inFlight ??= refresh().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
};

// Plain axios on purpose: a refresh that fails with 401 must not come back through these interceptors.
const postRefresh = (path) =>
  axios.post(
    `${API_BASE_URL}${path}`,
    {},
    {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      withCredentials: true,
      timeout: REQUEST_TIMEOUT_MS,
    },
  );

const showTokenExpiredMessage = () => {
  logger.error('Session Expired. Please Login again.');
};

let authContextRef = null;
export const setAuthContextRef = (authContext) => {
  authContextRef = authContext;
};

const refreshAdminSession = singleFlight(() => postRefresh(API_ENDPOINTS.ADMIN_AUTH.REFRESH));

const refreshUserSession = singleFlight(async () => {
  try {
    const response = await postRefresh(API_ENDPOINTS.AUTH.REFRESH);
    const refreshData = response.data?.data;
    if (refreshData) authContextRef?.handleTokenRefreshSuccess?.(refreshData);
  } catch (refreshError) {
    if (authContextRef?.handleTokenRefreshFailure) {
      authContextRef.handleTokenRefreshFailure();
    } else {
      showTokenExpiredMessage();
      clearUser();
    }
    throw refreshError;
  }
});

apiClient.interceptors.request.use(
  (config) => {
    if (i18n.language) {
      config.headers['Accept-Language'] = i18n.language;
    }
    config.withCredentials = true;

    // Manually add CSRF token from cookie if not already present
    if (!config.headers['X-XSRF-TOKEN']) {
      const csrfToken = document.cookie
        .split('; ')
        .find((row) => row.startsWith(CSRF_COOKIE_PREFIX))
        ?.slice(CSRF_COOKIE_PREFIX.length);

      if (csrfToken) {
        config.headers['X-XSRF-TOKEN'] = csrfToken;
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const errorData = error.response?.data;

    // Enrich error object - extract messages from backend
    if (errorData) {
      if (!errorData.message && errorData.detail) {
        errorData.message = errorData.detail;
      }
      if (!errorData.error && errorData.title) {
        errorData.error = errorData.title;
      }
      error.userMessage = errorData.detail || errorData.message || null;
      error.errorCode = errorData.errorCode || errorData.title || errorData.error || errorData.code;
      error.validationErrors = errorData.validationErrors ?? errorData.errors;
      error.errorDetails = {
        status: status,
        statusText: error.response?.statusText,
        timestamp: errorData.timestamp,
        path: errorData.path || errorData.instance,
        title: errorData.title,
      };
    } else if (!error.response) {
      // Network error
      error.userMessage = i18n.t('network_error', 'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edin.');
      error.errorCode = 'NETWORK_ERROR';
    }

    const AUTH = API_ENDPOINTS.AUTH;
    const ADMIN_AUTH = API_ENDPOINTS.ADMIN_AUTH;
    // OAUTH_COMPLETE answers 401 for an expired registration token; that is not a session to refresh.
    const isAuthEndpoint = [
      AUTH.LOGIN,
      AUTH.REGISTER,
      AUTH.OAUTH_COMPLETE,
      AUTH.FORGOT_PASSWORD,
      AUTH.RESET_PASSWORD,
      AUTH.REFRESH,
      ADMIN_AUTH.LOGIN,
      ADMIN_AUTH.REFRESH,
      ADMIN_AUTH.LOGOUT,
    ].some((path) => originalRequest.url?.includes(path));

    if (isAuthEndpoint) {
      // Keep backend message for auth endpoints
      return Promise.reject(error);
    }

    // 403: Permission/CSRF error - special handling
    if (status === 403) {
      if (errorData?.message?.toLowerCase().includes('csrf')) {
        error.errorCode = 'CSRF_ERROR';
      }
      return Promise.reject(error);
    }

    // Only retry on 401 (unauthorized). 403 can be CSRF or permission error, not a token expiry.
    if (status === 401 && !originalRequest._retry) {
      const isAdminRequest = originalRequest.url?.includes(ADMIN_URL_PREFIX);
      // Both answer 401 to a guest as a normal result; there is no session to refresh behind them.
      if (
        !isAdminRequest &&
        (originalRequest.url?.includes('/validate') || originalRequest.url?.includes('/showcases/active'))
      ) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      await (isAdminRequest ? refreshAdminSession() : refreshUserSession());
      return apiClient(originalRequest);
    }

    return Promise.reject(error);
  },
);

export default apiClient;
