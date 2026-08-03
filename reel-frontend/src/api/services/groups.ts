import api from '../axiosConfig';
import type {
  PagedResult,
  GetGroupDto,
  CreateGroupDto,
  UpdateGroupDto,
  GetGroupMemberDto,
  UpdateGroupMemberRoleDto,
  GroupInviteDto,
  GetGroupMessageDto,
  CreateGroupReportDto,
  GetGroupReportDto,
  IssueWarningDto,
  GetGroupWarningDto,
  IssueBanDto,
  GetGroupBanDto,
  Guid,
} from '@/types/api';

export const groupsService = {
  list: (params: { search?: string; page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<GetGroupDto>>('/Groups', { params }).then((r) => r.data),
  get: (id: Guid) => api.get<GetGroupDto>(`/Groups/${id}`).then((r) => r.data),
  // IDOR-safe: owner is the JWT user (no id in the body).
  create: (dto: CreateGroupDto) => api.post<GetGroupDto>('/Groups', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateGroupDto) => api.put<GetGroupDto>(`/Groups/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Groups/${id}`).then((r) => r.data),
  join: (id: Guid) => api.post(`/Groups/${id}/join`).then((r) => r.data),
  joinByInvite: (code: string) => api.post<GetGroupDto>(`/Groups/invite/${code}`).then((r) => r.data),
  getInvite: (id: Guid) => api.get<GroupInviteDto>(`/Groups/${id}/invite`).then((r) => r.data),
  regenerateInvite: (id: Guid) => api.post<GroupInviteDto>(`/Groups/${id}/invite/regenerate`).then((r) => r.data),
};

export const groupMembersService = {
  list: (groupId: Guid) => api.get<GetGroupMemberDto[]>(`/Groups/${groupId}/members`).then((r) => r.data),
  leave: (groupId: Guid) => api.delete(`/Groups/${groupId}/members/me`).then((r) => r.data),
  updateRole: (groupId: Guid, targetUserId: Guid, dto: UpdateGroupMemberRoleDto) =>
    api.put(`/Groups/${groupId}/members/${targetUserId}/role`, dto).then((r) => r.data),
  remove: (groupId: Guid, targetUserId: Guid) =>
    api.delete(`/Groups/${groupId}/members/${targetUserId}`).then((r) => r.data),
};

export const groupMessagesService = {
  // Paginated history, newest first (sending/deleting go through the SignalR hub).
  history: (groupId: Guid, params: { page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<GetGroupMessageDto>>(`/Groups/${groupId}/messages`, { params }).then((r) => r.data),
};

export const groupModerationService = {
  // Reporting (any member).
  report: (groupId: Guid, dto: CreateGroupReportDto) =>
    api.post<GetGroupReportDto>(`/Groups/${groupId}/reports`, dto).then((r) => r.data),

  // Review + actions (Owner/Moderator).
  reports: (groupId: Guid) =>
    api.get<GetGroupReportDto[]>(`/Groups/${groupId}/reports`).then((r) => r.data),
  dismissReport: (groupId: Guid, reportId: Guid) =>
    api.post(`/Groups/${groupId}/reports/${reportId}/dismiss`).then((r) => r.data),

  warnings: (groupId: Guid) =>
    api.get<GetGroupWarningDto[]>(`/Groups/${groupId}/warnings`).then((r) => r.data),
  warn: (groupId: Guid, dto: IssueWarningDto) =>
    api.post(`/Groups/${groupId}/warnings`, dto).then((r) => r.data),

  bans: (groupId: Guid) =>
    api.get<GetGroupBanDto[]>(`/Groups/${groupId}/bans`).then((r) => r.data),
  ban: (groupId: Guid, dto: IssueBanDto) =>
    api.post(`/Groups/${groupId}/bans`, dto).then((r) => r.data),
  liftBan: (groupId: Guid, banId: Guid) =>
    api.delete(`/Groups/${groupId}/bans/${banId}`).then((r) => r.data),
};
