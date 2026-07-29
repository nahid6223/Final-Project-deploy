import { useState } from 'react';
import Avatar from '@/components/common/Avatar';
import { ShinyButton } from '@/components/ui';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { MediaType } from '@/types/enums';
import { useCreatePost } from './hooks';
import type { Guid } from '@/types/api';

/** Compose a new post in a group (text + optional image/video URL). */
export default function PostComposer({ groupId }: { groupId: Guid }) {
  const { user } = useAuth();
  const create = useCreatePost(groupId);
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [showMedia, setShowMedia] = useState(false);

  const submit = () => {
    const body = content.trim();
    const media = mediaUrl.trim();
    if (!body && !media) return;
    // crude type sniff: obvious video extensions → Video, else Image
    const isVideo = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(media);
    create.mutate(
      {
        content: body || null,
        mediaUrl: media || null,
        mediaType: media ? (isVideo ? MediaType.Video : MediaType.Image) : undefined,
      },
      {
        onSuccess: () => {
          setContent('');
          setMediaUrl('');
          setShowMedia(false);
        },
        onError: (e) => toast.error(extractApiError(e).message ?? 'Could not create the post.'),
      },
    );
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-noir-100/60 p-4">
      <div className="flex gap-3">
        <Avatar name={user?.username} size="md" />
        <div className="min-w-0 flex-1">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share something with the group…"
            rows={2}
            maxLength={2000}
            className="w-full resize-none bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
          />
          {showMedia && (
            <input
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Image or video URL…"
              className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-noir-200/60 px-3.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:outline-none"
            />
          )}
          <div className="mt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowMedia((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
                showMedia ? 'text-reel-red' : 'text-white/50 hover:text-white'
              }`}
            >
              <ImageIcon /> Media
            </button>
            <ShinyButton
              variant="solid"
              size="sm"
              onClick={submit}
              disabled={create.isPending || (!content.trim() && !mediaUrl.trim())}
            >
              {create.isPending ? 'Posting…' : 'Post'}
            </ShinyButton>
          </div>
        </div>
      </div>
    </div>
  );
}

const ImageIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="M21 15l-5-5L5 21" />
  </svg>
);
