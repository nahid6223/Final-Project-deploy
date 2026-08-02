import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { groupsService, groupMembersService } from '@/api/services';
import type { CreateGroupDto, UpdateGroupMemberRoleDto, Guid } from '@/types/api';

export function useGroups(search: string, page: number, pageSize = 12) {
  return useQuery({
    queryKey: ['groups', { search, page, pageSize }],
    queryFn: () => groupsService.list({ search: search || undefined, page, pageSize }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  });
}

export function useGroup(id?: Guid) {
  return useQuery({
    queryKey: ['group', id],
    queryFn: () => groupsService.get(id!),
    enabled: !!id,
  });
}

export function useGroupMembers(id?: Guid) {
  return useQuery({
    queryKey: ['group-members', id],
    queryFn: () => groupMembersService.list(id!),
    enabled: !!id,
  });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateGroupDto) => groupsService.create(dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['groups'] }),
  });
}

/** Invalidate everything about one group after a membership/role change. */
function useGroupInvalidator(groupId?: Guid) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['group', groupId] });
    qc.invalidateQueries({ queryKey: ['group-members', groupId] });
    qc.invalidateQueries({ queryKey: ['groups'] });
  };
}

export function useJoinGroup(groupId?: Guid) {
  const invalidate = useGroupInvalidator(groupId);
  return useMutation({ mutationFn: () => groupsService.join(groupId!), onSuccess: invalidate });
}

export function useLeaveGroup(groupId?: Guid) {
  const invalidate = useGroupInvalidator(groupId);
  return useMutation({ mutationFn: () => groupMembersService.leave(groupId!), onSuccess: invalidate });
}

export function useChangeRole(groupId?: Guid) {
  const invalidate = useGroupInvalidator(groupId);
  return useMutation({
    mutationFn: ({ userId, dto }: { userId: Guid; dto: UpdateGroupMemberRoleDto }) =>
      groupMembersService.updateRole(groupId!, userId, dto),
    onSuccess: invalidate,
  });
}

export function useRemoveMember(groupId?: Guid) {
  const invalidate = useGroupInvalidator(groupId);
  return useMutation({
    mutationFn: (userId: Guid) => groupMembersService.remove(groupId!, userId),
    onSuccess: invalidate,
  });
}
