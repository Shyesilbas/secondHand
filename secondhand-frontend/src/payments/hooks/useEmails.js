import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { emailService } from '../../emails/services/emailService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { EMAIL_QUERY_STALE_MS } from '../../emails/emailConstants.js';
import { parseCustomDate } from '../utils/otp.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

export const useEmails = () => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const queryClient = useQueryClient();
  const notification = useNotification();

  const queryFn = useCallback(async () => {
    const emailData = await emailService.getMyEmails();
    const list = Array.isArray(emailData) ? emailData : (emailData?.content ?? []);
    return Array.isArray(list) ? list : [];
  }, []);

  const { data, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEYS.emails.otpInbox(user?.id),
    queryFn,
    enabled: false,
    staleTime: EMAIL_QUERY_STALE_MS,
    gcTime: 5 * MINUTE_MS,
    retry: 0,
  });

  const emails = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const fetchEmails = useCallback(
    async (minTimestamp = 0) => {
      let attempts = 0;
      const maxAttempts = 3;

      while (attempts < maxAttempts) {
        const res = await refetch();
        if (res.isError) {
          const msg = getErrorMessage(res.error, t('emails_load_failed', 'E-postalar yüklenemedi.'));
          notification.showError(null, msg);
          return [];
        }

        const list = Array.isArray(res.data) ? res.data : [];
        if (minTimestamp > 0 && list.length > 0) {
          // Find the newest email's timestamp
          const newestEmail = [...list].sort((a, b) => {
            return parseCustomDate(b.sentAt || b.createdAt) - parseCustomDate(a.sentAt || a.createdAt);
          })[0];

          const newestTime = parseCustomDate(newestEmail?.sentAt || newestEmail?.createdAt);
          if (newestTime >= minTimestamp) {
            return list; // Found the new email!
          }

          // If the newest email is older than minTimestamp, wait 500ms and try again
          attempts++;
          if (attempts < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        } else {
          return list;
        }
      }

      const finalRes = await refetch();
      return Array.isArray(finalRes.data) ? finalRes.data : [];
    },
    [notification, refetch, t],
  );

  const markAsRead = useCallback(
    async (emailId) => {
      try {
        await emailService.markAsRead(emailId);
        queryClient.setQueryData(QUERY_KEYS.emails.otpInbox(user?.id), (oldData) => {
          if (!Array.isArray(oldData)) return oldData;
          return oldData.map((email) => (email.id === emailId ? { ...email, isRead: true, read: true } : email));
        });
      } catch {
        notification.showError(null, t('email_mark_read_failed', 'E-posta okundu olarak işaretlenemedi.'));
      }
    },
    [queryClient, user?.id, notification, t],
  );

  const clearEmails = useCallback(() => {
    queryClient.setQueryData(QUERY_KEYS.emails.otpInbox(user?.id), []);
  }, [queryClient, user?.id]);

  return {
    emails,
    isLoading,
    fetchEmails,
    markAsRead,
    clearEmails,
  };
};
