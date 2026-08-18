import { useEffect, useRef, useState } from 'react';
import Avatar from '@/components/common/Avatar';
import { timeAgo } from '@/utils/time';
import type { ChatEntry } from './store';

const MAX_MESSAGE = 500;

/**
 * Docked chat panel for a watch room. Ephemeral (messages live only in the store for this
 * session). Auto-scrolls to the newest line; Enter sends.
 */
export default function WatchRoomChat({
  messages,
  onSend,
  disabled,
}: {
  messages: ChatEntry[];
  onSend: (message: string) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = () => {
    const content = text.trim();
    if (!content || disabled) return;
    onSend(content.slice(0, MAX_MESSAGE));
    setText('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col rounded-2xl border border-white/10 bg-noir-100/50">
      <div className="border-b border-white/10 px-4 py-2.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/45">Chat</p>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-white/30">No messages yet — say hi.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="flex gap-2.5">
              <Avatar name={m.username} src={m.avatarUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium text-white/90">{m.username}</span>
                  <span className="shrink-0 text-[11px] text-white/30">{timeAgo(m.sentAt)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-white/80">{m.message}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={MAX_MESSAGE}
            disabled={disabled}
            placeholder={disabled ? 'Reconnecting…' : 'Message…'}
            className="max-h-28 min-h-[2.25rem] flex-1 resize-none rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none disabled:opacity-50"
          />
          <button
            type="button"
            onClick={send}
            disabled={disabled || !text.trim()}
            className="flex h-9 shrink-0 items-center rounded-full bg-reel-red px-4 text-sm font-semibold text-white transition-colors hover:bg-reel-red/90 disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
