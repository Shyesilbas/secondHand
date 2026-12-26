import i18n from '../i18n.js';
import logger from './utils/logger.js';

/**
 * Error types derived from backend HTTP status codes.
 * Frontend does NOT invent business messages — the backend ProblemDetail (detail, title, errors) comes first.
 */
export const ERROR_TYPES = Object.freeze({
  VALIDATION: 'validation',
  AUTHENTICATION: 'authentication',
  AUTHORIZATION: 'authorization',
  NETWORK: 'network',
  SERVER: 'server',
  UNKNOWN: 'unknown',
});

/**
 * Maps HTTP status code → error type.
 * The actual error MESSAGE always comes from backend.
 */
const STATUS_TO_TYPE = {
  400: ERROR_TYPES.VALIDATION,
  401: ERROR_TYPES.AUTHENTICATION,
  403: ERROR_TYPES.AUTHORIZATION,
  404: ERROR_TYPES.VALIDATION,
  409: ERROR_TYPES.VALIDATION,
  422: ERROR_TYPES.VALIDATION,
  429: ERROR_TYPES.VALIDATION,
};

// Read when an error is shown, so a language switch applies to the next message.
const errorTitle = (type) =>
  ({
    [ERROR_TYPES.AUTHENTICATION]: i18n.t('error_title_authentication', 'Oturum hatası'),
    [ERROR_TYPES.AUTHORIZATION]: i18n.t('error_title_authorization', 'Yetki hatası'),
    [ERROR_TYPES.VALIDATION]: i18n.t('error_title_validation', 'Bilgileri kontrol edin'),
    [ERROR_TYPES.NETWORK]: i18n.t('error_title_network', 'Bağlantı hatası'),
    [ERROR_TYPES.SERVER]: i18n.t('error_title_server', 'Sunucu hatası'),
  })[type] || i18n.t('error', 'Hata');

// Used only when the response carries no message of its own.
const networkFallback = () => i18n.t('network_error', 'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edin.');
const genericFallback = () => i18n.t('unexpected_error', 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.');

/**
 * Parses any error into a consistent shape.
 * Message priority: ProblemDetail.detail | legacy message | interceptor userMessage | fallback
 */
export const parseError = (error) => {
  if (!error) {
    return buildParsedError({ type: ERROR_TYPES.UNKNOWN, message: genericFallback() });
  }

  // Network error (no response from server at all)
  if (error.code === 'NETWORK_ERROR' || error.code === 'ERR_NETWORK' || !error.response) {
    return buildParsedError({
      type: ERROR_TYPES.NETWORK,
      message: error.userMessage || networkFallback(),
      originalError: error,
    });
  }

  const { response } = error;
  const status = response?.status;
  const data = response?.data;

  // RFC 7807 ProblemDetail + legacy ErrorResponse
  const backendMessage = data?.detail ?? data?.message;
  const errorCode = data?.errorCode ?? data?.title ?? data?.error;
  const validationErrors = data?.validationErrors ?? data?.errors ?? null;

  // Determine type from status
  let type = ERROR_TYPES.UNKNOWN;
  if (status >= 400 && status < 500) {
    type = STATUS_TO_TYPE[status] || ERROR_TYPES.VALIDATION;
  } else if (status >= 500) {
    type = ERROR_TYPES.SERVER;
  }

  // Message priority: backend message → enriched userMessage → generic fallback
  const message = backendMessage || error.userMessage || genericFallback();

  return buildParsedError({
    type,
    message,
    statusCode: status,
    errorCode,
    validationErrors,
    path: data?.path ?? data?.instance ?? null,
    timestamp: data?.timestamp,
    originalError: error,
  });
};

function buildParsedError({
  type = ERROR_TYPES.UNKNOWN,
  message = genericFallback(),
  statusCode = null,
  errorCode = null,
  validationErrors = null,
  path = null,
  timestamp = null,
  originalError = null,
}) {
  return Object.freeze({
    type,
    message,
    statusCode,
    errorCode,
    validationErrors,
    path,
    timestamp: timestamp || new Date().toISOString(),
    title: errorTitle(type),
    originalError,
  });
}

/**
 * Handle error and show notification.
 * Uses backend-provided message by default.
 */
export const handleError = (error, showError, options = {}) => {
  const parsedError = parseError(error);

  const { customTitle = null, customMessage = null, useModal = false } = options;

  const messageToShow = customMessage || parsedError.message;
  const titleToShow = customTitle || parsedError.title;

  logger.error('Error:', parsedError);

  if (useModal && typeof showError === 'function') {
    try {
      if (showError.showDetailedError) {
        showError.showDetailedError(parsedError, {
          customTitle: titleToShow,
          customMessage: messageToShow,
        });
      } else {
        showError(titleToShow, messageToShow);
      }
    } catch (e) {
      logger.error('Error notification failed:', e);
    }
  } else if (typeof showError === 'function') {
    showError(titleToShow, messageToShow);
  }

  return parsedError;
};
