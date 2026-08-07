import api from '../axiosConfig';
import type { FileUploadResult, Guid } from '@/types/api';

/** POST a single file as multipart/form-data (field name "file") to an upload endpoint,
 *  reporting 0–100 progress. Returns the stored object's public URL + kind. */
function postFile(url: string, file: File, onProgress?: (percent: number) => void) {
  const form = new FormData();
  form.append('file', file);
  return api
    .post<FileUploadResult>(url, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    })
    .then((r) => r.data);
}

/** Media upload endpoints (S3-backed). Each returns the public URL to store in the
 *  matching URL field via the normal create/update flow. */
export const uploadsService = {
  avatar: (file: File, onProgress?: (p: number) => void) =>
    postFile('/Users/me/avatar', file, onProgress),
  groupAttachment: (groupId: Guid, file: File, onProgress?: (p: number) => void) =>
    postFile(`/Groups/${groupId}/messages/upload`, file, onProgress),
  channelImage: (channelId: Guid, file: File, onProgress?: (p: number) => void) =>
    postFile(`/Channels/${channelId}/posts/upload`, file, onProgress),
};
