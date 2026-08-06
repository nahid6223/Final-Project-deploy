import api from '../axiosConfig';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const chatService = {
  /** Stateless: send the recent conversation (last ~10, newest last); returns the assistant reply. */
  send: (messages: ChatMessage[]) =>
    api.post<{ reply: string }>('/Chat/message', { messages }).then((r) => r.data.reply),
};
