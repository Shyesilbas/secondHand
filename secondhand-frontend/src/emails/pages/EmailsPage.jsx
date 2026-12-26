import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { emailService } from '../services/emailService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { handleError } from '../../common/errorHandler.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { extractSuccessMessage } from '../../common/successHandler.js';
import logger from '../../common/utils/logger.js';
import { Button } from '../../common/components/ui/index.js';
import EmailListItem from '../components/EmailListItem.jsx';
import EmailListToolbar from '../components/EmailListToolbar.jsx';
import { EmailListSkeleton, EmailsPageFeedback } from '../components/EmailListFeedback.jsx';
import EmailReadingPane from '../components/EmailReadingPane.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { extractEmailPreview } from '../emails.js';
import { EMAIL_DEFAULTS, EMAIL_FILTERS, EMAIL_QUERY_STALE_MS } from '../emailConstants.js';
import { useBadgeCounts } from '../../common/hooks/useBadgeCounts.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

const EmailsPage = ({ embedded = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notification = useNotification();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuthState();

  const [selectedEmail, setSelectedEmail] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(EMAIL_DEFAULTS.PAGE);
  const pageSize = EMAIL_DEFAULTS.PAGE_SIZE;

  const { emailCount: globalUnreadCount } = useBadgeCounts({ userId: user?.id });

  useEffect(() => {
    setSelectedEmail(null);
    setSearchTerm('');
    setPage(EMAIL_DEFAULTS.PAGE);
  }, [user?.id]);

  const {
    data: emailPage,
    isLoading,
    isFetching,
    error,
    refetch
  } = useQuery({
    queryKey: QUERY_KEYS.emails.minePage(user?.id, page, EMAIL_FILTERS.ALL),
    queryFn: async () => emailService.getMyEmails(page, pageSize),
    enabled: !!(isAuthenticated && user?.id),
    placeholderData: (previousData) => previousData,
    staleTime: EMAIL_QUERY_STALE_MS,
    refetchOnMount: 'always',
  });

  const emails = useMemo(() => emailPage?.content ?? [], [emailPage?.content]);
  const pageInfo = {
    page: emailPage?.number ?? page,
    size: emailPage?.size ?? pageSize,
    totalPages: emailPage?.totalPages ?? 0,
    totalElements: emailPage?.totalElements ?? emails.length
  };

  const filteredEmails = useMemo(() => {
    if (!searchTerm || !searchTerm.trim()) return emails;
    const q = searchTerm.toLowerCase().trim();
    return emails.filter((e) => {
      const preview = extractEmailPreview(e.content, e.subject).toLowerCase();
      return (
        e.subject?.toLowerCase().includes(q) ||
        e.senderEmail?.toLowerCase().includes(q) ||
        e.recipientEmail?.toLowerCase().includes(q) ||
        preview.includes(q)
      );
    });
  }, [emails, searchTerm]);

  const handleDelete = useCallback(
    ({ title, message, deleteFunc, onSuccess }) => {
      notification.showConfirmation(
        title,
        message,
        async () => {
          try {
            setIsDeleting(true);
            const res = await deleteFunc();
            const msg = typeof res === 'string' ? res : extractSuccessMessage(res);
            if (msg) {
              notification.showSuccess(null, msg);
            }
            onSuccess?.();
          } catch (err) {
            handleError(err, notification.showError);
          } finally {
            setIsDeleting(false);
          }
        },
        { confirmLabel: t('delete', 'Sil'), danger: true }
      );
    },
    [notification, t]
  );

  const handleDeleteEmail = useCallback(
    (emailId, subject) => {
      if (!emailId) return;
      handleDelete({
        title: t('email_delete_title', 'E-posta silinsin mi?'),
        message: subject
          ? t('email_delete_body', { defaultValue: '"{{subject}}" kalıcı olarak silinecek.', subject })
          : t('email_delete_body_untitled', 'Bu e-posta kalıcı olarak silinecek.'),
        deleteFunc: () => emailService.deleteEmail(emailId),
        onSuccess: () => {
          setSelectedEmail((prev) => (prev?.id === emailId ? null : prev));
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.emails.mine(user?.id) });
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.badgeCounts(user?.id) });
        }
      });
    },
    [handleDelete, queryClient, user?.id, t]
  );

  const handleDeleteAllEmails = () =>
    handleDelete({
      title: t('email_delete_all_title', 'Tüm e-postalar silinsin mi?'),
      message: t('email_delete_all_body', 'Posta kutundaki bütün e-postalar kalıcı olarak silinecek.'),
      deleteFunc: () => emailService.deleteAll(),
      onSuccess: () => {
        setSelectedEmail(null);
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.emails.mine(user?.id) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.badgeCounts(user?.id) });
      }
    });

  const handleMarkAllAsRead = useCallback(async () => {
    const hasUnread = globalUnreadCount > 0 || filteredEmails.some((e) => !e.read && !e.isRead);
    if (!hasUnread) return;

    try {
      setIsMarkingAllRead(true);
      queryClient.setQueryData(QUERY_KEYS.emails.minePage(user?.id, page, EMAIL_FILTERS.ALL), (oldData) => {
        if (!oldData || !oldData.content) return oldData;
        return {
          ...oldData,
          content: oldData.content.map((e) => ({ ...e, isRead: true, read: true }))
        };
      });
      setSelectedEmail((prev) => (prev ? { ...prev, isRead: true, read: true } : prev));
      queryClient.setQueryData(QUERY_KEYS.badgeCounts(user?.id), (old) =>
        old ? { ...old, emailCount: 0 } : old
      );
      await emailService.markAllAsRead();
    } catch (err) {
      handleError(err, notification.showError);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.emails.mine(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.badgeCounts(user?.id) });
    } finally {
      setIsMarkingAllRead(false);
    }
  }, [globalUnreadCount, filteredEmails, queryClient, user?.id, page, notification]);

  const onSelectEmail = useCallback(
    async (email) => {
      if (!email) return;
      setSelectedEmail(email);

      if (!email.read && !email.isRead) {
        queryClient.setQueryData(QUERY_KEYS.emails.minePage(user?.id, page, EMAIL_FILTERS.ALL), (oldData) => {
          if (!oldData || !oldData.content) return oldData;
          return {
            ...oldData,
            content: oldData.content.map((e) =>
              e.id === email.id ? { ...e, isRead: true, read: true } : e
            )
          };
        });

        try {
          await emailService.markAsRead(email.id);
          queryClient.setQueryData(QUERY_KEYS.badgeCounts(user?.id), (old) =>
            old ? { ...old, emailCount: Math.max(0, (old.emailCount || 1) - 1) } : old
          );
        } catch (err) {
          logger.error('Error marking email as read', err);
        }
      }
    },
    [queryClient, user?.id, page]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    if (filteredEmails.length > 0) {
      const stillInList = selectedEmail && filteredEmails.some((e) => e.id === selectedEmail.id);
      if (!stillInList) {
        onSelectEmail(filteredEmails[0]);
      }
    } else if (selectedEmail) {
      setSelectedEmail(null);
    }
  }, [filteredEmails, selectedEmail, onSelectEmail]);

  const selectedIndex = useMemo(
    () => (selectedEmail ? filteredEmails.findIndex((e) => e.id === selectedEmail.id) : -1),
    [filteredEmails, selectedEmail]
  );

  const handleSelectPrev = useCallback(() => {
    if (selectedIndex > 0) {
      onSelectEmail(filteredEmails[selectedIndex - 1]);
    }
  }, [selectedIndex, filteredEmails, onSelectEmail]);

  const handleSelectNext = useCallback(() => {
    if (selectedIndex >= 0 && selectedIndex < filteredEmails.length - 1) {
      onSelectEmail(filteredEmails[selectedIndex + 1]);
    }
  }, [selectedIndex, filteredEmails, onSelectEmail]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        if (selectedIndex >= 0 && selectedIndex < filteredEmails.length - 1) {
          e.preventDefault();
          handleSelectNext();
        }
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        if (selectedIndex > 0) {
          e.preventDefault();
          handleSelectPrev();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, filteredEmails.length, handleSelectNext, handleSelectPrev]);

  const loadErrorMessage = error ? getErrorMessage(error, t('email_msg_load_error_title', 'E-postalar yüklenemedi')) : null;

  return (
    <div
      className={
        embedded
          ? 'flex h-full min-h-0 w-full flex-col overflow-hidden'
          : 'flex h-dvh min-h-0 flex-col overflow-hidden bg-background-page px-4 pb-4 sm:px-6'
      }
    >
      <EmailListToolbar
        embedded={embedded}
        onBack={() => navigate(-1)}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onClearSearch={() => setSearchTerm('')}
        onRefresh={() => refetch()}
        isFetching={isFetching}
        onMarkAllRead={handleMarkAllAsRead}
        disableMarkAllRead={
          isMarkingAllRead || (globalUnreadCount === 0 && !filteredEmails.some((e) => !e.read && !e.isRead))
        }
        isMarkingAllRead={isMarkingAllRead}
        onDeleteAll={handleDeleteAllEmails}
        disableDeleteAll={isDeleting || filteredEmails.length === 0}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-12 lg:grid-rows-1 lg:gap-6">
        <section
          aria-label={t('mailbox', 'Posta Kutusu')}
          className={`h-full min-h-0 w-full min-w-0 flex-col overflow-hidden lg:col-span-5 xl:col-span-4 ${
            selectedEmail ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {isLoading && !emails.length ? (
              <EmailListSkeleton />
            ) : (
              <>
                <EmailsPageFeedback
                  error={loadErrorMessage}
                  emails={filteredEmails}
                  filterType={EMAIL_FILTERS.ALL}
                  searchTerm={searchTerm}
                  onRetry={() => refetch()}
                  onClearSearch={() => setSearchTerm('')}
                />
                {filteredEmails.length > 0 && (
                  <ul className="space-y-1">
                    {filteredEmails.map((email) => (
                      <EmailListItem
                        key={email.id}
                        email={email}
                        isSelected={selectedEmail?.id === email.id}
                        onSelect={onSelectEmail}
                        onDelete={handleDeleteEmail}
                        isDeleting={isDeleting}
                      />
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {pageInfo.totalElements > 0 && (
            <footer className="flex shrink-0 items-center justify-between pl-4 pt-3">
              <span className="text-sm tabular-nums text-text-tertiary">
                {pageInfo.totalElements}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="soft"
                  size="icon"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={pageInfo.page === 0}
                  aria-label={t('previous_page', 'Önceki Sayfa')}
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                </Button>
                <span className="px-1 text-sm font-semibold tabular-nums text-text-primary">
                  {pageInfo.page + 1} / {Math.max(pageInfo.totalPages, 1)}
                </span>
                <Button
                  variant="soft"
                  size="icon"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={pageInfo.page + 1 >= pageInfo.totalPages}
                  aria-label={t('next_page', 'Sonraki sayfa')}
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                </Button>
              </div>
            </footer>
          )}
        </section>

        <EmailReadingPane
          selectedEmail={selectedEmail}
          onClearSelection={() => setSelectedEmail(null)}
          onDelete={handleDeleteEmail}
          isDeleting={isDeleting}
          onSelectPrev={handleSelectPrev}
          onSelectNext={handleSelectNext}
          hasPrev={selectedIndex > 0}
          hasNext={selectedIndex >= 0 && selectedIndex < filteredEmails.length - 1}
        />
      </div>
    </div>
  );
};

export default EmailsPage;
