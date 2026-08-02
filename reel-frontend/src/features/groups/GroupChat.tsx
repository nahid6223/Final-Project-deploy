import { useEffect, useRef, useState } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import Avatar from '@/components/common/Avatar';
import { buildGroupChatConnection } from '@/api/groupChatHub';
import { groupMessagesService } from '@/api/services';
import { Modal, ShinyButton } from '@/components/ui';
import { toast } from '@/store/uiStore';
import { timeAgo } from '@/utils/time';
import { cn } from '@/utils/cn';
import type { GetGroupMessageDto, Guid } from '@/types/api';

const PAGE = 30;

export default function GroupChat({
  groupId,
  myUserId,
  canModerate,
}: {
  groupId: Guid;
  myUserId: string | null;
  canModerate: boolean;
}) {
  const [messages, setMessages] = useState<GetGroupMessageDto[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<Guid | null>(null);

  const connRef = useRef<HubConnection | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastTypingSent = useRef(0);
  const typingTimeout = useRef<ReturnType<typeof setTimeout>>();

  // Load the most recent page of history (newest-first → reverse for display).
  useEffect(() => {
    let active = true;
    groupMessagesService
      .history(groupId, { page: 1, pageSize: PAGE })
      .then((res) => {
        if (!active) return;
        setMessages([...res.items].reverse());
        setPage(1);
        setHasMore(res.page < res.totalPages);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [groupId]);

  // SignalR: join the group, receive live message / deletion / typing events.
  useEffect(() => {
    const conn = buildGroupChatConnection();
    connRef.current = conn;
    let active = true;

    conn.on('ReceiveMessage', (m: GetGroupMessageDto) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    });
    conn.on('MessageDeleted', ({ messageId, deletedByUsername }: { messageId: Guid; deletedByUsername?: string | null }) => {
      setMessages((prev) =>
        prev.map((x) =>
          x.id === messageId ? { ...x, isDeleted: true, content: null, imageUrl: null, videoUrl: null, deletedByUsername } : x,
        ),
      );
    });
    conn.on('UserTyping', ({ username }: { username: string }) => {
      setTypingUser(username);
      clearTimeout(typingTimeout.current);
      typingTimeout.current = setTimeout(() => setTypingUser(null), 3000);
    });

    conn
      .start()
      .then(() => (active ? conn.invoke('JoinGroup', groupId) : undefined))
      .then(() => active && setReady(true))
      .catch(() => {});

    return () => {
      active = false;
      clearTimeout(typingTimeout.current);
      conn.invoke('LeaveGroup', groupId).catch(() => {});
      conn.stop().catch(() => {});
      connRef.current = null;
    };
  }, [groupId]);

  // Auto-scroll to newest.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUser]);

  const loadEarlier = async () => {
    const next = page + 1;
    const res = await groupMessagesService.history(groupId, { page: next, pageSize: PAGE });
    setMessages((prev) => [...[...res.items].reverse(), ...prev]);
    setPage(next);
    setHasMore(res.page < res.totalPages);
  };

  const onInput = (v: string) => {
    setText(v);
    const conn = connRef.current;
    const now = Date.now();
    // Throttle typing events to at most one every 2s (avoid per-keystroke spam).
    if (conn && conn.state === 'Connected' && now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now;
      conn.invoke('Typing', groupId).catch(() => {});
    }
  };

  const send = async () => {
    const conn = connRef.current;
    if (!conn || conn.state !== 'Connected') return;
    const content = text.trim();
    const img = imageUrl.trim();
    const vid = videoUrl.trim();
    if (!content && !img && !vid) return;
    try {
      await conn.invoke('SendMessage', groupId, { content: content || null, imageUrl: img || null, videoUrl: vid || null });
      setText('');
      setImageUrl('');
      setVideoUrl('');
      setShowAttach(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send message.');
    }
  };

  const del = (id: Guid) => {
    connRef.current?.invoke('DeleteMessage', id).catch((e) => toast.error(e?.message ?? 'Could not delete.'));
    setConfirmDeleteId(null);
  };

  return (
    <div className="flex h-[60vh] flex-col rounded-2xl border border-white/10 bg-noir-100/50">
      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {hasMore && (
          <div className="text-center">
            <button onClick={loadEarlier} className="text-xs text-white/45 transition-colors hover:text-white/70">
              Load earlier messages
            </button>
          </div>
        )}
        {messages.length === 0 && ready && (
          <p className="py-10 text-center text-sm text-white/35">No messages yet — say hi.</p>
        )}
        {messages.map((m) => {
          const canDelete = !m.isDeleted && (m.senderId === myUserId || canModerate);
          return (
            <div key={m.id} className="group flex gap-3">
              <Avatar name={m.senderUsername} src={m.senderAvatarUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-white/90">{m.senderUsername}</span>
                  <span className="text-[11px] text-white/30">{timeAgo(m.createdAt)}</span>
                  {canDelete && (
                    <button
                      onClick={() => setConfirmDeleteId(m.id)}
                      className="ml-auto text-[11px] text-white/30 opacity-0 transition-opacity hover:text-reel-red-soft group-hover:opacity-100"
                    >
                      Delete
                    </button>
                  )}
                </div>
                {m.isDeleted ? (
                  <p className="text-sm italic text-white/30">
                    {m.deletedByUsername ? `Deleted by ${m.deletedByUsername}` : 'message deleted'}
                  </p>
                ) : (
                  <>
                    {m.content && <p className="whitespace-pre-wrap break-words text-sm text-white/80">{m.content}</p>}
                    {m.imageUrl && (
                      <img src={m.imageUrl} alt="" className="mt-1 max-h-64 rounded-lg" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    )}
                    {m.videoUrl && (
                      <video src={m.videoUrl} controls className="mt-1 max-h-64 rounded-lg" />
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Typing indicator */}
      <div className="h-5 px-4 text-xs text-white/40">
        {typingUser && <span>{typingUser} is typing…</span>}
      </div>

      {/* Composer */}
      <div className="border-t border-white/10 p-3">
        {showAttach && (
          <div className="mb-2 space-y-2">
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image URL"
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none" />
            <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="Video URL"
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none" />
          </div>
        )}
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setShowAttach((s) => !s)}
            aria-label="Attach media"
            className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors', showAttach ? 'border-reel-red/50 text-reel-red-soft' : 'border-white/15 text-white/60 hover:text-white')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.4 11.05l-8.5 8.5a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.9-7.9" /></svg>
          </button>
          <textarea
            value={text}
            onChange={(e) => onInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            placeholder="Message…"
            className="max-h-32 min-h-[2.25rem] flex-1 resize-none rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none"
          />
          <button
            onClick={send}
            className="flex h-9 shrink-0 items-center rounded-full bg-reel-red px-4 text-sm font-semibold text-white transition-colors hover:bg-reel-red/90"
          >
            Send
          </button>
        </div>
      </div>

      {/* Confirm message deletion */}
      <Modal
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete message"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>Cancel</ShinyButton>
            <ShinyButton variant="solid" size="sm" onClick={() => confirmDeleteId && del(confirmDeleteId)}>Delete</ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">Delete this message? This can’t be undone.</p>
      </Modal>
    </div>
  );
}
