import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { chatService, type ChatMessage } from '@/api/services';
import { cn } from '@/utils/cn';

// The 3D robot pulls in R3F/three (~heavy). Lazy-load it so it never touches the
// initial bundle — the chunk is fetched only once ChatWidget mounts.
const RobotToggle = lazy(() => import('./RobotToggle'));

const GREETING: ChatMessage = {
  role: 'assistant',
  content: "Hi! I'm REEL's movie assistant 🎬 Ask me for a recommendation, about a film or series, or to manage your lists.",
};

/**
 * Floating AI assistant. Bottom-right on every authenticated page. Conversation lives in local
 * state only (no persistence) — it survives route changes while this stays mounted (it's rendered
 * in ClientLayout) and resets on a full page reload. Sends the last ~10 messages as context.
 */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user', content: text } as ChatMessage];
    setMessages(next);
    setInput('');
    setLoading(true);
    try {
      // Send only the last ~10 turns for context (no server-side history).
      const reply = await chatService.send(next.slice(-10));
      setMessages((m) => [...m, { role: 'assistant', content: reply }]);
    } catch {
      setMessages((m) => [...m, { role: 'assistant', content: 'Sorry — I had trouble responding. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating toggle. Closed → the 3D robot (opens chat). Open → a light X
          button (closes). Only the "open" trigger visual changed; the chat panel
          below is untouched. */}
      {open ? (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close assistant"
          className="fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-red-sheen text-white shadow-[0_10px_40px_-8px_rgba(229,9,20,0.7)] ring-1 ring-white/15 transition-transform hover:scale-105 active:scale-95"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      ) : (
        <Suspense
          fallback={
            // Shown while the 3D chunk/model loads. Still fully functional as a
            // button so the assistant is reachable even before the robot renders.
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open REEL assistant"
              className="fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-red-sheen text-white shadow-[0_10px_40px_-8px_rgba(229,9,20,0.7)] ring-1 ring-white/15 transition-transform hover:scale-105 active:scale-95"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7A8.5 8.5 0 0 1 12.5 3 8.38 8.38 0 0 1 21 11.5z" />
              </svg>
            </button>
          }
        >
          <RobotToggle onClick={() => setOpen(true)} label="Open REEL assistant" />
        </Suspense>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="glass fixed bottom-24 right-5 z-[60] flex h-[32rem] max-h-[calc(100vh-8rem)] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-white/10 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-white/10 bg-noir-200/70 px-4 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-sheen text-sm">🎬</span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white">REEL Assistant</p>
                <p className="text-[11px] text-white/40">Films, series & your lists</p>
              </div>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.map((m, i) => (
                <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm leading-relaxed',
                      m.role === 'user'
                        ? 'rounded-br-md bg-reel-red/20 text-white ring-1 ring-reel-red/40'
                        : 'rounded-bl-md bg-white/[0.06] text-white/85 ring-1 ring-white/10',
                    )}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="flex gap-1 rounded-2xl rounded-bl-md bg-white/[0.06] px-3.5 py-3 ring-1 ring-white/10">
                    {[0, 1, 2].map((d) => (
                      <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/50" style={{ animationDelay: `${d * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="border-t border-white/10 bg-noir-200/70 p-2.5">
              <div className="flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Ask for a recommendation…"
                  rows={1}
                  className="no-scrollbar max-h-24 min-h-[2.5rem] flex-1 resize-none rounded-xl border border-white/10 bg-noir-100/60 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-reel-red/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={send}
                  disabled={loading || !input.trim()}
                  aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-reel-red/80 text-white transition-colors hover:bg-reel-red disabled:opacity-40"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                  </svg>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
