import { useEffect, useMemo, useRef, useState } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import Avatar from '@/components/common/Avatar';
import { buildGroupChatConnection } from '@/api/groupChatHub';
import { groupMessagesService } from '@/api/services';
import { Modal, ShinyButton } from '@/components/ui';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { timeAgo, humanizeDuration } from '@/utils/time';
import { cn } from '@/utils/cn';
import type { GetGroupMessageDto, Guid } from '@/types/api';
import { useCreateReport, useGroupMembers } from './hooks';

const PAGE = 30;

// A mention is "@" + username characters — kept in sync with the backend's parser.
const MENTION_RE = /@(\w+)/g;
// Detects a mention token currently being typed at the caret (start or after whitespace).
const MENTION_TYPING_RE = /(?:^|\s)@(\w*)$/;

export default function GroupChat({
  groupId,
  myUserId,
  canModerate,
  bannedAt,
  bannedUntil,
}: {
  groupId: Guid;
  myUserId: string | null;
  canModerate: boolean;
  /** Start of the viewer's active ban (for total-duration display). */
  bannedAt?: string | null;
  /** When set to a future instant, the viewer is banned: read-only (can't send). */
  bannedUntil?: string | null;
}) {
  const isBanned = !!bannedUntil && new Date(bannedUntil).getTime() > Date.now();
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
  const [reportMsg, setReportMsg] = useState<GetGroupMessageDto | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [replyTo, setReplyTo] = useState<GetGroupMessageDto | null>(null);
  const [highlightId, setHighlightId] = useState<Guid | null>(null);
  const [mention, setMention] = useState<{ query: string; active: number } | null>(null);
  const createReport = useCreateReport(groupId);
  const membersQuery = useGroupMembers(groupId);
  const members = membersQuery.data ?? [];

  const connRef = useRef<HubConnection | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const msgRefs = useRef<Map<Guid, HTMLDivElement>>(new Map());
  const lastTypingSent = useRef(0);
  const typingTimeout = useRef<ReturnType<typeof setTimeout>>();
  const highlightTimeout = useRef<ReturnType<typeof setTimeout>>();

  // Lowercased member usernames — used to decide which "@name" tokens get highlighted.
  const memberNames = useMemo(
    () => new Set(members.map((m) => m.username.toLowerCase())),
    [members],
  );

  // Members matching the in-progress mention query (client-side filter).
  // Excludes the current user — you can't mention yourself.
  const mentionMatches = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return members
      .filter((m) => m.userId !== myUserId && m.username.toLowerCase().startsWith(q))
      .slice(0, 6);
  }, [mention, members, myUserId]);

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
      clearTimeout(highlightTimeout.current);
      conn.invoke('LeaveGroup', groupId).catch(() => {});
      conn.stop().catch(() => {});
      connRef.current = null;
    };
  }, [groupId]);

  // Auto-scroll to newest — drive the list's own scrollTop (not scrollIntoView,
  // which bubbles up and nudges the whole page/sidebar on mount).
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typingUser]);

  const loadEarlier = async () => {
    const next = page + 1;
    const res = await groupMessagesService.history(groupId, { page: next, pageSize: PAGE });
    setMessages((prev) => [...[...res.items].reverse(), ...prev]);
    setPage(next);
    setHasMore(res.page < res.totalPages);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value;
    setText(v);

    const conn = connRef.current;
    const now = Date.now();
    // Throttle typing events to at most one every 2s (avoid per-keystroke spam).
    if (conn && conn.state === 'Connected' && now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now;
      conn.invoke('Typing', groupId).catch(() => {});
    }

    // Open/refresh the @mention autocomplete when the caret sits in a mention token.
    const caret = e.target.selectionStart ?? v.length;
    const match = MENTION_TYPING_RE.exec(v.slice(0, caret));
    setMention(match ? { query: match[1], active: 0 } : null);
  };

  // Replace the @token at the caret with "@Username " and dismiss the dropdown.
  const insertMention = (username: string) => {
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@(\w*)$/, `@${username} `);
    const after = text.slice(caret);
    setText(before + after);
    setMention(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const send = async () => {
    const conn = connRef.current;
    if (!conn || conn.state !== 'Connected') return;
    const content = text.trim();
    const img = imageUrl.trim();
    const vid = videoUrl.trim();
    if (!content && !img && !vid) return;
    try {
      await conn.invoke('SendMessage', groupId, {
        content: content || null,
        imageUrl: img || null,
        videoUrl: vid || null,
        replyToMessageId: replyTo?.id ?? null,
      });
      setText('');
      setImageUrl('');
      setVideoUrl('');
      setShowAttach(false);
      setReplyTo(null);
      setMention(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send message.');
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // While the mention dropdown is open, arrows/enter/tab drive it instead of the composer.
    if (mention && mentionMatches.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMention((m) => m && { ...m, active: (m.active + 1) % mentionMatches.length }); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMention((m) => m && { ...m, active: (m.active - 1 + mentionMatches.length) % mentionMatches.length }); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insertMention(mentionMatches[mention.active].username); return; }
      if (e.key === 'Escape') { e.preventDefault(); setMention(null); return; }
    }
    if (e.key === 'Escape' && replyTo) { e.preventDefault(); setReplyTo(null); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  // Scroll a quoted original into view within the list container (never the page) and flash it.
  const scrollToMessage = (id: Guid) => {
    const container = listRef.current;
    const el = msgRefs.current.get(id);
    if (!container || !el) return;
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    container.scrollTop += eRect.top - cRect.top - 12;
    setHighlightId(id);
    clearTimeout(highlightTimeout.current);
    highlightTimeout.current = setTimeout(() => setHighlightId(null), 1500);
  };

  const del = (id: Guid) => {
    connRef.current?.invoke('DeleteMessage', id).catch((e) => toast.error(e?.message ?? 'Could not delete.'));
    setConfirmDeleteId(null);
  };

  const submitReport = () => {
    if (!reportMsg || !reportReason.trim()) return;
    createReport.mutate(
      { targetUserId: reportMsg.senderId, targetMessageId: reportMsg.id, reason: reportReason.trim() },
      {
        onSuccess: () => {
          toast.success('Report sent to the group’s moderators.');
          setReportMsg(null);
          setReportReason('');
        },
        onError: (e) => toast.error(extractApiError(e).message ?? 'Could not send report.'),
      },
    );
  };

  // Render message text with current-member @mentions styled in the crimson accent.
  const renderMessageText = (body: string) => {
    const nodes: (string | JSX.Element)[] = [];
    let last = 0;
    let key = 0;
    MENTION_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = MENTION_RE.exec(body)) !== null) {
      if (m.index > last) nodes.push(body.slice(last, m.index));
      const name = m[1];
      if (memberNames.has(name.toLowerCase())) {
        nodes.push(
          <span key={key++} className="rounded bg-reel-red/15 px-1 font-medium text-reel-red-soft">
            @{name}
          </span>,
        );
      } else {
        nodes.push(m[0]);
      }
      last = m.index + m[0].length;
    }
    if (last < body.length) nodes.push(body.slice(last));
    return nodes;
  };

  const replyPreviewText = (m: GetGroupMessageDto) =>
    m.content ?? (m.imageUrl ? '📷 Photo' : m.videoUrl ? '🎬 Video' : '');

  return (
    <div className="flex h-[60vh] flex-col rounded-2xl border border-white/10 bg-noir-100/50">
      {/* Messages */}
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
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
          const canReport = !m.isDeleted && m.senderId !== myUserId;
          return (
            <div
              key={m.id}
              ref={(el) => { if (el) msgRefs.current.set(m.id, el); else msgRefs.current.delete(m.id); }}
              className={cn(
                'group -mx-2 flex gap-3 rounded-lg px-2 py-1 transition-colors duration-500',
                highlightId === m.id && 'bg-reel-red/10 ring-1 ring-reel-red/30',
              )}
            >
              <Avatar name={m.senderUsername} src={m.senderAvatarUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-white/90">{m.senderUsername}</span>
                  <span className="text-[11px] text-white/30">{timeAgo(m.createdAt)}</span>
                  {(canReport || canDelete || !m.isDeleted) && (
                    <div className="ml-auto flex items-center gap-2">
                      {!m.isDeleted && (
                        <button
                          onClick={() => { setReplyTo(m); textareaRef.current?.focus(); }}
                          className="text-[11px] text-white/30 opacity-0 transition-opacity hover:text-white/80 group-hover:opacity-100"
                        >
                          Reply
                        </button>
                      )}
                      {canReport && (
                        <button
                          onClick={() => { setReportMsg(m); setReportReason(''); }}
                          className="text-[11px] text-white/30 opacity-0 transition-opacity hover:text-amber-300 group-hover:opacity-100"
                        >
                          Report
                        </button>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => setConfirmDeleteId(m.id)}
                          className="text-[11px] text-white/30 opacity-0 transition-opacity hover:text-reel-red-soft group-hover:opacity-100"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Quoted reply block — click scrolls the original into view within the list. */}
                {m.replyToMessageId && (
                  <button
                    type="button"
                    onClick={() => scrollToMessage(m.replyToMessageId!)}
                    className="mb-1 mt-0.5 flex w-full items-center gap-1.5 overflow-hidden rounded-md border-l-2 border-reel-red/50 bg-white/[0.03] px-2 py-1 text-left text-xs transition-colors hover:bg-white/[0.07]"
                  >
                    {m.replyToIsDeleted ? (
                      <span className="italic text-white/30">Original message deleted</span>
                    ) : (
                      <>
                        <span className="shrink-0 font-semibold text-reel-red-soft">{m.replyToSenderUsername}</span>
                        <span className="truncate text-white/45">{m.replyToExcerpt}</span>
                      </>
                    )}
                  </button>
                )}

                {m.isDeleted ? (
                  <p className="text-sm italic text-white/30">
                    {m.deletedByUsername ? `Deleted by ${m.deletedByUsername}` : 'message deleted'}
                  </p>
                ) : (
                  <>
                    {m.content && (
                      <p className="whitespace-pre-wrap break-words text-sm text-white/80">{renderMessageText(m.content)}</p>
                    )}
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
      </div>

      {/* Typing indicator */}
      <div className="h-5 px-4 text-xs text-white/40">
        {typingUser && <span>{typingUser} is typing…</span>}
      </div>

      {/* Composer — replaced by a read-only notice while the viewer is banned */}
      {isBanned ? (
        <div className="border-t border-reel-red/20 bg-reel-red/[0.06] p-3 text-center">
          <p className="text-xs font-medium text-white/75">
            {bannedAt
              ? `${humanizeDuration(new Date(bannedUntil!).getTime() - new Date(bannedAt).getTime())} ban — ${humanizeDuration(new Date(bannedUntil!).getTime() - Date.now())} remaining`
              : `${humanizeDuration(new Date(bannedUntil!).getTime() - Date.now())} remaining on your ban`}
          </p>
          <p className="mt-0.5 text-[11px] text-white/40">
            You can read messages but can’t send · Ends {new Date(bannedUntil!).toLocaleString()}
          </p>
        </div>
      ) : (
      <div className="relative border-t border-white/10 p-3">
        {/* Reply preview: sender + truncated original, with a dismiss button. */}
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border-l-2 border-reel-red/60 bg-white/[0.03] px-3 py-1.5">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-reel-red-soft">Replying to {replyTo.senderUsername}</p>
              <p className="truncate text-xs text-white/50">{replyPreviewText(replyTo)}</p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              aria-label="Cancel reply"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" className="fill-current"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>
            </button>
          </div>
        )}

        {/* @mention autocomplete */}
        {mention && mentionMatches.length > 0 && (
          <div className="absolute bottom-full left-3 right-3 mb-1 max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-noir-100/95 p-1 shadow-xl backdrop-blur">
            {mentionMatches.map((mem, idx) => (
              <button
                key={mem.userId}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); insertMention(mem.username); }}
                onMouseEnter={() => setMention((mn) => mn && { ...mn, active: idx })}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors',
                  idx === mention.active ? 'bg-white/10' : 'hover:bg-white/5',
                )}
              >
                <Avatar name={mem.username} src={mem.profilePictureUrl} size="sm" />
                <span className="text-sm text-white/85">{mem.username}</span>
              </button>
            ))}
          </div>
        )}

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
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={onKeyDown}
            onBlur={() => setMention(null)}
            rows={1}
            placeholder="Message…  (@ to mention)"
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
      )}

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

      {/* Report a message */}
      <Modal
        open={!!reportMsg}
        onClose={() => { setReportMsg(null); setReportReason(''); }}
        title="Report message"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => { setReportMsg(null); setReportReason(''); }}>Cancel</ShinyButton>
            <ShinyButton variant="solid" size="sm" disabled={createReport.isPending || !reportReason.trim()} onClick={submitReport}>
              {createReport.isPending ? 'Sending…' : 'Send report'}
            </ShinyButton>
          </>
        }
      >
        <div className="space-y-3">
          {reportMsg?.content && (
            <p className="line-clamp-3 whitespace-pre-wrap rounded-lg border border-white/10 bg-black/30 p-2.5 text-xs text-white/55">
              {reportMsg.content}
            </p>
          )}
          <p className="text-sm text-white/70">Tell the group’s moderators what’s wrong with this message from <span className="font-medium text-white/90">{reportMsg?.senderUsername}</span>.</p>
          <textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            rows={3}
            placeholder="Reason…"
            className="w-full resize-y rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
          />
        </div>
      </Modal>
    </div>
  );
}
