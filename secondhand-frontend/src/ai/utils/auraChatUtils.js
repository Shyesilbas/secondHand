import { cacheService } from '../../common/services/cacheService.js';
import { AI_AGENT_MODE_ENABLED } from '../config/agentConfig.js';
import { aiChatService } from '../services/aiChatService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';

const clearAuraPersistedMessages = (userId, surface) => {
  try {
    cacheService.remove(STORAGE_KEYS.auraMessages(surface, userId));
  } catch {
    /* ignore */
  }
};

export const clearAllAuraPersistedMessages = (userId) => {
  clearAuraPersistedMessages(userId, 'page');
  clearAuraPersistedMessages(userId, 'widget');
};

export const createAuraChatId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const getApiErrorMessage = (error, fallback) => getErrorMessage(error, fallback);

export const createChatMessage = ({ role, content, typing = false, meta = undefined }) => ({
  id: createAuraChatId(role === 'user' ? 'user' : 'aura'),
  role,
  content,
  typing,
  meta,
  createdAt: Date.now(),
});

// No agent -> chat fallback: a timed-out agent call may still be answered (and counted) by the server,
// so retrying on /chats would spend a second daily Aura slot for one question.
export const sendAuraRequest = async ({ payload, agentMode, onLimitExceeded }) => {
  const message = typeof payload === 'object' && payload != null ? payload.message : payload;
  const context = typeof payload === 'object' && payload != null ? payload.context : undefined;
  const uiContext = typeof payload === 'object' && payload != null ? payload.uiContext : undefined;

  try {
    if (AI_AGENT_MODE_ENABLED && agentMode) {
      return await aiChatService.agentQuery({ message, context, uiContext, agentMode: true });
    }
    return await aiChatService.chat({ message, context });
  } catch (error) {
    if (error.errorCode === 'AURA_LIMIT_EXCEEDED' || error.response?.data?.error === 'AURA_LIMIT_EXCEEDED') {
      onLimitExceeded?.();
    }
    throw error;
  }
};
