import { useCallback, useMemo, useState } from 'react';
import i18n from '../i18n.js';
import NotificationModal from './NotificationModal.jsx';
import Toast from './components/Toast.jsx';
import { NotificationContext } from './NotificationContext.jsx';

export const NotificationProvider = ({ children }) => {
 const [notifications, setNotifications] = useState([]);
 const [toasts, setToasts] = useState([]);

 const addNotification = useCallback((notification) => {
 const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substr(2, 9);
 if (notification.toast) {
 const toast = { id, ...notification };
 setToasts(prev => [...prev, toast]);
 return id;
 }
 const newNotification = {
 id,
 isOpen: true,
 autoClose: true,
 autoCloseDelay: 9000,
 showCloseButton: true,
 size: 'md',
 ...notification
 };
 setNotifications(prev => [...prev, newNotification]);
 return id;
 }, []);

 const removeNotification = useCallback((id) => {
 setNotifications(prev => prev.filter(notification => notification.id !== id));
 setToasts(prev => prev.filter(t => t.id !== id));
 }, []);

 const removeAllNotifications = useCallback(() => {
 setNotifications([]);
 }, []);

 const showSuccess = useCallback((title, message, options = {}) => {
 return addNotification({ type: 'success', title: title || i18n.t('success', 'Başarılı'), message, autoCloseDelay: 2000, ...options });
 }, [addNotification]);

 const showError = useCallback((title, message, options = {}) => {
 const { errorCode, validationErrors, details, ...restOptions } = options;
 
 let fullMessage = message;
 if (validationErrors && Object.keys(validationErrors).length > 0) {
 const validationText = Object.entries(validationErrors)
 .map(([field, msg]) => `• ${field}: ${msg}`)
 .join('\n');
 fullMessage = `${message}\n\n${validationText}`;
 }
 
 const baseTitle = title || i18n.t('error', 'Hata');
 const fullTitle = errorCode ? `${baseTitle} (${errorCode})` : baseTitle;
 
 return addNotification({ 
 type: 'error', 
 title: fullTitle, 
 message: fullMessage, 
 autoClose: false,
 showDetails: !!details,
 errorDetails: details,
 ...restOptions 
 });
 }, [addNotification]);

 const showWarning = useCallback((title, message, options = {}) => {
 return addNotification({ type: 'warning', title: title || i18n.t('warning', 'Uyarı'), message, autoCloseDelay: 2000, ...options });
 }, [addNotification]);

 const showInfo = useCallback((title, message, options = {}) => {
 return addNotification({ type: 'info', title: title || i18n.t('information', 'Bilgi'), message, autoCloseDelay: 2000, ...options });
 }, [addNotification]);

 const showNotification = useCallback((notification) => {
 const type = notification.type || 'info';
 switch(type) {
 case 'success':
 return showSuccess(notification.title, notification.message, notification);
 case 'error':
 return showError(notification.title, notification.message, notification);
 case 'warning':
 return showWarning(notification.title, notification.message, notification);
 case 'info':
 default:
 return showInfo(notification.title, notification.message, notification);
 }
 }, [showSuccess, showError, showWarning, showInfo]);

 const showConfirmation = useCallback((title, message, onConfirm, options = {}) => {
 const { confirmLabel = i18n.t('confirm', 'Onayla'), cancelLabel = i18n.t('cancel', 'İptal') } = options;
 const id = addNotification({
 type: 'info',
 title,
 message,
 autoClose: false,
 actions: [
 {
 label: cancelLabel,
 primary: false,
 },
 {
 label: confirmLabel,
 primary: true,
 onClick: () => {
 void Promise.resolve(onConfirm?.()).finally(() => {
 removeNotification(id);
 });
 },
 },
 ],
 });
 return id;
 }, [addNotification, removeNotification]);


 const showDetailedError = useCallback((parsedError, options = {}) => {
 return showError(
 options.customTitle,
 parsedError.message,
 {
 errorCode: parsedError.errorCode,
 validationErrors: parsedError.validationErrors,
 details: options.showDetails ? {
 status: parsedError.statusCode,
 timestamp: parsedError.timestamp,
 path: parsedError.path
 } : null,
 ...options
 }
 );
 }, [showError]);

 const value = useMemo(() => ({
 notifications,
 addNotification,
 removeNotification,
 removeAllNotifications,
 showSuccess,
 showError,
 showWarning,
 showInfo,
 showNotification,
 showConfirmation,
 showDetailedError
 }), [
 notifications,
 addNotification,
 removeNotification,
 removeAllNotifications,
 showSuccess,
 showError,
 showWarning,
 showInfo,
 showNotification,
 showConfirmation,
 showDetailedError
 ]);

 return (
 <NotificationContext.Provider value={value}>
 {children}
 {notifications.map(notification => (
 <NotificationModal
 key={notification.id}
 {...notification}
 onClose={() => removeNotification(notification.id)}
 />
 ))}
 <div className="fixed bottom-4 right-4 z-tooltip flex flex-col gap-2">
 {toasts.map(toast => (
 <Toast
 key={toast.id}
 title={toast.title}
 message={toast.message}
 autoClose={toast.autoClose ?? true}
 autoCloseDelay={toast.autoCloseDelay ?? 2500}
 onClose={() => removeNotification(toast.id)}
 />
 ))}
 </div>
 </NotificationContext.Provider>
 );
};
