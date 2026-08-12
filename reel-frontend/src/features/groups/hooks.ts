import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { groupsService, groupMembersService, groupModerationService, invalidateQuests } from '@/api/services';
import type {
  CreateGroupDto,
  UpdateGroupMemberRoleDto,
  CreateGroupReportDto,
  IssueWarningDto,
  IssueBanDto,
  Guid,
} from '@/types/api';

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
    // Creating a group completes the one-time "Founder" quest.
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['groups'] }); invalidateQuests(qc); },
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

/* ------------------------------ Moderation ------------------------------ */

export function useGroupReports(groupId?: Guid, enabled = true) {
  return useQuery({
    queryKey: ['group-reports', groupId],
    queryFn: () => groupModerationService.reports(groupId!),
    enabled: !!groupId && enabled,
  });
}

export function useGroupWarnings(groupId?: Guid, enabled = true) {
  return useQuery({
    queryKey: ['group-warnings', groupId],
    queryFn: () => groupModerationService.warnings(groupId!),
    enabled: !!groupId && enabled,
  });
}

export function useGroupBans(groupId?: Guid, enabled = true) {
  return useQuery({
    queryKey: ['group-bans', groupId],
    queryFn: () => groupModerationService.bans(groupId!),
    enabled: !!groupId && enabled,
  });
}

/** After a moderation action, refresh reports/warnings/bans plus the group (ban banner). */
function useModerationInvalidator(groupId?: Guid) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['group-reports', groupId] });
    qc.invalidateQueries({ queryKey: ['group-warnings', groupId] });
    qc.invalidateQueries({ queryKey: ['group-bans', groupId] });
    qc.invalidateQueries({ queryKey: ['group', groupId] });
  };
}

export function useCreateReport(groupId?: Guid) {
  const invalidate = useModerationInvalidator(groupId);
  return useMutation({
    mutationFn: (dto: CreateGroupReportDto) => groupModerationService.report(groupId!, dto),
    onSuccess: invalidate,
  });
}

export function useDismissReport(groupId?: Guid) {
  const invalidate = useModerationInvalidator(groupId);
  return useMutation({
    mutationFn: (reportId: Guid) => groupModerationService.dismissReport(groupId!, reportId),
    onSuccess: invalidate,
  });
}

export function useWarnMember(groupId?: Guid) {
  const invalidate = useModerationInvalidator(groupId);
  return useMutation({
    mutationFn: (dto: IssueWarningDto) => groupModerationService.warn(groupId!, dto),
    onSuccess: invalidate,
  });
}

export function useBanMember(groupId?: Guid) {
  const invalidate = useModerationInvalidator(groupId);
  return useMutation({
    mutationFn: (dto: IssueBanDto) => groupModerationService.ban(groupId!, dto),
    onSuccess: invalidate,
  });
}

export function useLiftBan(groupId?: Guid) {
  const invalidate = useModerationInvalidator(groupId);
  return useMutation({
    mutationFn: (banId: Guid) => groupModerationService.liftBan(groupId!, banId),
    onSuccess: invalidate,
  });
}
