import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useNotification } from '../../../notification/NotificationContext.jsx';
import { ROUTES } from '../../constants/routes.js';
import { getErrorMessage } from '../../utils/errorUtils.js';

export const useFormSubmission = (config) => {
 const { t } = useTranslation();
 const {
 submitFunction,
 validateAll,
 formState,
 successMessage,
 errorMessage,
 redirectRoute = ROUTES.MY_LISTINGS,
 onSuccess,
 onError
 } = config;

 const navigate = useNavigate();
 const notification = useNotification();
 const { formData, errors, goToStep, validateAllSteps, setErrors: setFormErrors } = formState;

 const handleSubmit = useCallback(async (e) => {
 e.preventDefault();

 let isValid = true;
 let newErrors = {};

 if (typeof validateAll === 'function') {
 const res = validateAll(formData);
 if (typeof res === 'boolean') {
 isValid = res;
 newErrors = errors || {};
 } else {
 newErrors = res || {};
 isValid = Object.keys(newErrors).length === 0;
 }
 setFormErrors?.(newErrors);
 } else {
 isValid = validateAllSteps?.() ?? true;
 newErrors = formState?.errors || {};
 }

 if (!isValid) {
 notification.showError(t('form_missing_title', 'Eksik bilgi'), t('form_missing_body', 'Zorunlu alanları doldurun; konum bilgisi de gereklidir.'));

 const errorFields = Object.keys(newErrors || {});
 if (errorFields.some(field => ['title', 'description', 'price'].includes(field))) {
 goToStep(1);
 } else if (errorFields.some(field => ['brand', 'model', 'year', 'fuelType', 'adType', 'realEstateType', 'heatingType', 'ownerType', 'grossAreaM2', 'roomConfigKey'].includes(field))) {
 goToStep(2);
 } else if (errorFields.some(field => ['city', 'district'].includes(field))) {
 goToStep(3);
 }
 return;
 }

 try {
 const response = await submitFunction(formData);
 notification.showSuccess(null, typeof successMessage === 'function' ? successMessage() : successMessage ?? t('listing_created', 'İlanınız oluşturuldu.'));
 
 if (onSuccess) {
 onSuccess(response, formData);
 } else {
 navigate(redirectRoute);
 }
 } catch (error) {
 notification.showError(null, getErrorMessage(error, errorMessage ?? t('listing_create_failed', 'İlan oluşturulamadı.')));
 
 if (onError) {
 onError(error);
 }
 }
 }, [submitFunction, validateAll, formData, errors, goToStep, notification, successMessage, errorMessage, redirectRoute, navigate, onSuccess, onError, validateAllSteps, setFormErrors, formState, t]);

 return {
 handleSubmit
 };
};
