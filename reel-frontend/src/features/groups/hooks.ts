import { useQuery, useMutation } from '@tanstack/react-query';
import {
  groupsService,
  groupMembersService,
  groupPostsService,
  groupCommentsService,
  reactionsService,
} from '@/api/services';
import { queryClient } from '@/lib/queryClient';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type {
  CreateGroupDto,
  UpdateGroupDto,
  CreateGroupPostDto,
  UpdateGroupPostDto,
  CreateGroupCommentDto,
  UpdateGroupMemberRoleDto,
  AddReactionDto,
  Guid,
} from '@/types/api';

/* --------------------------------- Groups --------------------------------- */
export function useGroups(page: number, pageSize = 12) {
  return useQuery({
    queryKey: ['groups', { page, pageSize }],
    queryFn: () => groupsService.list({ page, pageSize }),
    placeholderData: (prev) => prev, // keep previous page visible while the next loads
    staleTime: 30_000,
  });
}

export function useGroup(id?: Guid) {
  return useQuery({
    queryKey: ['group', id],
    queryFn: () => groupsService.get(id!),
    enabled: !!id,
    staleTime: 30_000,
  });
}

/** Create a group. The backend still wants `createdByUserId` in the body — we
 *  inject it from the JWT so callers never pass a userId (see IDOR notes). */
export function useCreateGroup() {
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (dto: Omit<CreateGroupDto, 'createdByUserId'>) =>
      groupsService.create({ ...dto, createdByUserId: userId! }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });
}

export function useUpdateGroup(id: Guid) {
  return useMutation({
    mutationFn: (dto: UpdateGroupDto) => groupsService.update(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', id] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useDeleteGroup() {
  return useMutation({
    mutationFn: (id: Guid) => groupsService.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });
}

/* ------------------------------- Membership ------------------------------- */
export function useGroupMembers(groupId?: Guid) {
  return useQuery({
    queryKey: ['group-members', groupId],
    queryFn: () => groupMembersService.list(groupId!),
    enabled: !!groupId,
    staleTime: 30_000,
  });
}

function invalidateGroup(groupId: Guid) {
  queryClient.invalidateQueries({ queryKey: ['group', groupId] });
  queryClient.invalidateQueries({ queryKey: ['group-members', groupId] });
}

export function useJoinGroup() {
  return useMutation({
    mutationFn: (groupId: Guid) => groupMembersService.join(groupId),
    onSuccess: (_d, groupId) => invalidateGroup(groupId),
  });
}

export function useLeaveGroup() {
  return useMutation({
    mutationFn: (groupId: Guid) => groupMembersService.leave(groupId),
    onSuccess: (_d, groupId) => invalidateGroup(groupId),
  });
}

export function useChangeMemberRole(groupId: Guid) {
  return useMutation({
    mutationFn: (v: { targetUserId: Guid; dto: UpdateGroupMemberRoleDto }) =>
      groupMembersService.updateRole(groupId, v.targetUserId, v.dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group-members', groupId] }),
  });
}

/* ---------------------------------- Posts --------------------------------- */
export function useGroupPosts(groupId?: Guid) {
  return useQuery({
    queryKey: ['group-posts', groupId],
    queryFn: () => groupPostsService.list(groupId!),
    enabled: !!groupId,
    staleTime: 15_000,
  });
}

export function useCreatePost(groupId: Guid) {
  return useMutation({
    mutationFn: (dto: CreateGroupPostDto) => groupPostsService.create(groupId, dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group-posts', groupId] }),
  });
}

export function useUpdatePost(groupId: Guid) {
  return useMutation({
    mutationFn: (v: { postId: Guid; dto: UpdateGroupPostDto }) =>
      groupPostsService.update(groupId, v.postId, v.dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group-posts', groupId] }),
  });
}

export function useDeletePost(groupId: Guid) {
  return useMutation({
    mutationFn: (postId: Guid) => groupPostsService.remove(groupId, postId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group-posts', groupId] }),
  });
}

/* -------------------------------- Comments -------------------------------- */
export function useComments(postId?: Guid, enabled = true) {
  return useQuery({
    queryKey: ['post-comments', postId],
    queryFn: () => groupCommentsService.list(postId!),
    enabled: !!postId && enabled,
    staleTime: 15_000,
  });
}

/** Creating/deleting a comment also shifts the post's commentCount, so the owning
 *  group's post list is invalidated too (passed in by the caller). */
export function useCreateComment(postId: Guid, groupId: Guid) {
  return useMutation({
    mutationFn: (dto: CreateGroupCommentDto) => groupCommentsService.create(postId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
      queryClient.invalidateQueries({ queryKey: ['group-posts', groupId] });
    },
  });
}

export function useDeleteComment(postId: Guid, groupId: Guid) {
  return useMutation({
    mutationFn: (commentId: Guid) => groupCommentsService.remove(postId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
      queryClient.invalidateQueries({ queryKey: ['group-posts', groupId] });
    },
  });
}

/* ------------------------------- Reactions -------------------------------- */
export function usePostReactions(postId: Guid) {
  return useQuery({
    queryKey: ['reactions', 'post', postId],
    queryFn: () => reactionsService.forPost(postId),
    staleTime: 30_000,
  });
}

export function useCommentReactions(commentId: Guid) {
  return useQuery({
    queryKey: ['reactions', 'comment', commentId],
    queryFn: () => reactionsService.forComment(commentId),
    staleTime: 30_000,
  });
}

/** Toggle/switch reaction on a post. `null` type means remove the existing one. */
export function useReactToPost(postId: Guid, groupId: Guid) {
  return useMutation({
    mutationFn: (dto: AddReactionDto | null) =>
      dto ? reactionsService.reactToPost(postId, dto) : reactionsService.removePostReaction(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reactions', 'post', postId] });
      queryClient.invalidateQueries({ queryKey: ['group-posts', groupId] });
    },
  });
}

export function useReactToComment(commentId: Guid, postId: Guid) {
  return useMutation({
    mutationFn: (dto: AddReactionDto | null) =>
      dto
        ? reactionsService.reactToComment(commentId, dto)
        : reactionsService.removeCommentReaction(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reactions', 'comment', commentId] });
      queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
    },
  });
}
