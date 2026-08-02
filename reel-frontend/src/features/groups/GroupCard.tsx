import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import { paths } from '@/routes/paths';
import type { GetGroupDto } from '@/types/api';

/** A single group tile in the browse grid. */
export default function GroupCard({ group }: { group: GetGroupDto }) {
  return (
    <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
      <Link
        to={paths.group(group.id)}
        className="group flex h-full flex-col rounded-2xl border border-white/10 bg-noir-100/60 p-5 transition-colors hover:border-reel-red/50 hover:shadow-glow-sm"
      >
        <div className="flex items-center gap-3">
          <Avatar name={group.name} src={group.avatarUrl} size="md" />
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-bold text-white group-hover:text-white">
              {group.name}
            </h3>
            <p className="text-xs text-white/40">
              {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
            </p>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-white/55">
          {group.description || 'No description yet.'}
        </p>
        <p className="mt-4 flex items-center gap-1.5 text-xs text-white/35">
          <span className="text-white/50">By</span>
          <span className="font-medium text-white/70">{group.ownerUsername}</span>
          {group.isMember && <span className="ml-auto rounded-full bg-reel-red/15 px-2 py-0.5 text-[10px] font-semibold text-reel-red-soft">Joined</span>}
        </p>
      </Link>
    </motion.div>
  );
}
