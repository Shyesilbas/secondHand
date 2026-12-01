import apiClient from './config.js';
import { clearUser } from '../storage/tokenStorage.js';
import axios from "axios";
import { API_BASE_URL, API_ENDPOINTS } from '../../constants/apiEndpoints.js';
import logger from '../../utils/logger.js';

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
 failedQueue.forEach(prom => {
 if (error) {
 prom.reject(error);
 } else {
 prom.resolve(token);
 }
 });
 failedQueue = [];
};

let isAdminRefreshing = false;
let adminFailedQueue = [];

const processAdminQueue = (error) => {
 adminFailedQueue.forEach(prom => {
 if (error) {
 prom.reject(error);
 } else {
 prom.resolve();
 }
 });
 adminFailedQueue = [];
};

const showTokenExpiredMessage = () => {
 logger.error('Session Expired. Please Login again.');
};

let authContextRef = null;
export const setAuthContextRef = (authContext) => {
 authContextRef = authContext;
};

import i18n from '../../../i18n.js';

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
 .find(row => row.startsWith('XSRF-TOKEN='))
 ?.split('=')[1];

 if (csrfToken) {
 config.headers['X-XSRF-TOKEN'] = csrfToken;
 }
 }

 return config;
 },
 (error) => Promise.reject(error)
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
 error.userMessage = 'Network error. Please check your connection';
 error.errorCode = 'NETWORK_ERROR';
 }

 const AUTH = API_ENDPOINTS.AUTH;
 const ADMIN_AUTH = API_ENDPOINTS.ADMIN_AUTH;
 // OAUTH_COMPLETE answers 401 for an expired registration token; that is not a session to refresh.
 const isAuthEndpoint = [
   AUTH.LOGIN, AUTH.REGISTER, AUTH.OAUTH_COMPLETE, AUTH.FORGOT_PASSWORD, AUTH.RESET_PASSWORD, AUTH.REFRESH,
   ADMIN_AUTH.LOGIN, ADMIN_AUTH.REFRESH, ADMIN_AUTH.LOGOUT,
 ].some(path => originalRequest.url?.includes(path));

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
 const isAdminRequest = originalRequest.url?.includes('/v1/admin/');
 if (isAdminRequest) {
   if (isAdminRefreshing) {
     return new Promise((resolve, reject) => {
       adminFailedQueue.push({ resolve, reject });
     }).then(() => apiClient(originalRequest))
       .catch((err) => Promise.reject(err));
   }

   originalRequest._retry = true;
   isAdminRefreshing = true;
   try {
     await axios.post(
       `${API_BASE_URL}${API_ENDPOINTS.ADMIN_AUTH.REFRESH}`,
       {},
       {
         headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
         withCredentials: true,
         timeout: 10000,
       }
     );
     processAdminQueue(null);
     return apiClient(originalRequest);
   } catch (adminRefreshError) {
     processAdminQueue(adminRefreshError);
     return Promise.reject(adminRefreshError);
   } finally {
     isAdminRefreshing = false;
   }
 }

 if (originalRequest.url?.includes('/validate') || originalRequest.url?.includes('/showcases/active')) {
 return Promise.reject(error);
 }

 if (isRefreshing) {
 return new Promise((resolve, reject) => {
 failedQueue.push({ resolve, reject });
 }).then(token => {
 if (token !== 'cookie-based') {
 originalRequest.headers.Authorization = `Bearer ${token}`;
 }
 return apiClient(originalRequest);
 }).catch(err => {
 return Promise.reject(err);
 });
 }

 originalRequest._retry = true;
 isRefreshing = true;

 try {
 const response = await axios.post(`${API_BASE_URL}${API_ENDPOINTS.AUTH.REFRESH}`,
 {}, {
 headers: {
 'Content-Type': 'application/json',
 'Accept': 'application/json'
 },
 withCredentials: true, timeout: 10000
 }
 );

 const refreshData = response.data?.data;
 if (refreshData && authContextRef?.handleTokenRefreshSuccess) {
 authContextRef.handleTokenRefreshSuccess(refreshData);
 }

 processQueue(null, 'cookie-based');
 delete originalRequest.headers.Authorization;

 return apiClient(originalRequest);

 } catch (refreshError) {
 processQueue(refreshError, null);

 if (authContextRef?.handleTokenRefreshFailure) {
 authContextRef.handleTokenRefreshFailure();
 } else {
 showTokenExpiredMessage();
 clearUser();
 }

 return Promise.reject(refreshError);
 } finally {
 isRefreshing = false;
 }
 }

 return Promise.reject(error);
 }
);

export default apiClient;