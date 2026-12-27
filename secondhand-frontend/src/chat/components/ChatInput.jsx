import { useTranslation } from 'react-i18next';
import { SendHorizontal } from 'lucide-react';
import { IconButton } from '../../common/components/ui/index.js';

const ChatInput = ({
  messageText,
  setMessageText,
  handleKeyPress,
  handleSendMessage,
  inputRef,
  disabledReason = null,
}) => {
  const { t } = useTranslation();

  if (disabledReason) {
    return (
      <p className="shrink-0 border-t border-border-light px-6 py-5 text-center text-sm text-text-secondary">
        {disabledReason}
      </p>
    );
  }

  return (
    <div className="shrink-0 px-4 pb-4 pt-2 sm:px-6">
      <div className="flex items-end gap-2 rounded-xl bg-background-tertiary p-1.5 pl-4 focus-within:ring-2 focus-within:ring-border-focus">
        <textarea
          ref={inputRef}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          onKeyDown={handleKeyPress}
          aria-label={t('type_your_message', 'Mesajını yaz...')}
          placeholder={t('type_your_message', 'Mesajını yaz...')}
          rows={1}
          className="max-h-32 min-h-10 flex-1 resize-none border-0 bg-transparent py-2 text-sm text-text-primary outline-none placeholder:text-text-tertiary [field-sizing:content]"
        />
        <IconButton
          icon={SendHorizontal}
          variant="primary"
          label={t('send', 'Gönder')}
          onClick={handleSendMessage}
          disabled={!messageText.trim()}
        />
      </div>
    </div>
  );
};

export default ChatInput;
