import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userListsService, invalidateQuests } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { CreateUserListDto, Guid } from '@/types/api';

/** The signed-in user's own lists (summaries, incl. contentIds for checkmarks). */
export function useMyLists() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['my-lists', userId],
    queryFn: () => userListsService.mine(),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

/** A single list's full detail — public-by-link, so no auth gating on the query. */
export function useListDetail(id?: Guid) {
  return useQuery({
    queryKey: ['list', id],
    queryFn: () => userListsService.get(id!),
    enabled: !!id,
  });
}

export function useCreateList() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (dto: CreateUserListDto) => userListsService.create(dto),
    // Creating a list completes the one-time "Curator" quest.
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-lists', userId] }); invalidateQuests(qc); },
  });
}

export function useDeleteList() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (id: Guid) => userListsService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-lists', userId] }),
  });
}

export function useAddListItem() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ listId, filmId, seriesId }: { listId: Guid; filmId?: Guid; seriesId?: Guid }) =>
      userListsService.addItem(listId, { filmId: filmId ?? null, seriesId: seriesId ?? null }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['my-lists', userId] });
      qc.invalidateQueries({ queryKey: ['list', vars.listId] });
    },
  });
}

export function useRemoveListItem() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ listId, itemId }: { listId: Guid; itemId: Guid }) =>
      userListsService.removeItem(listId, itemId),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['my-lists', userId] });
      qc.invalidateQueries({ queryKey: ['list', vars.listId] });
    },
  });
}

export function useReorderList() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, itemIds }: { listId: Guid; itemIds: Guid[] }) =>
      userListsService.reorder(listId, itemIds),
    onSuccess: (_data, vars) => qc.invalidateQueries({ queryKey: ['list', vars.listId] }),
  });
}
