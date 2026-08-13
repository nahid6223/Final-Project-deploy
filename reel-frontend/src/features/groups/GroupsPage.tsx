import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import PaginationBar from '@/components/common/PaginationBar';
import { TextField } from '@/components/ui';
import { useGroups } from './hooks';
import GroupCard from './GroupCard';
import CreateGroupModal from './CreateGroupModal';

/** Browse public groups (server-paginated, searchable) with a create-group entry point. */
export default function GroupsPage() {
  const [page, setPage] = useState(1);
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const q = useGroups(search, page);
  const groups = q.data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl px-6 pb-10">
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-8 flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <p className="eyebrow mb-2">Community</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl md:text-6xl">Groups</h1>
          <p className="mt-3 max-w-xl text-white/50">
            Find your people. Public groups are open to join; private ones are invite-only.
          </p>
        </div>
        <ShinyButton variant="solid" onClick={() => setCreating(true)} leftIcon={<PlusIcon />}>
          Create Group
        </ShinyButton>
      </motion.header>

      <form
        onSubmit={(e) => { e.preventDefault(); setSearch(term.trim()); setPage(1); }}
        className="mb-6 max-w-sm"
      >
        <TextField placeholder="Search public groups…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search groups" />
      </form>

      {q.isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : q.isError ? (
        <EmptyState title="Couldn’t load groups" description="Please try again in a moment." />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No groups yet"
          description="Be the first to start one."
          action={
            <ShinyButton variant="solid" size="sm" onClick={() => setCreating(true)}>
              Create Group
            </ShinyButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <GroupCard key={g.id} group={g} />
          ))}
        </div>
      )}

      <PaginationBar page={page} totalPages={q.data?.totalPages ?? 1} onPage={setPage} className="mt-8" />

      <CreateGroupModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

const PlusIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current">
    <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />
  </svg>
);
