import api from '../axiosConfig';
import type {
  AuthResponse,
  RegisterDto,
  LoginDto,
  ConfirmEmailDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  ChangeEmailRequestDto,
  ChangeEmailConfirmDto,
  DeactivateAccountDto,
  MessageResponse,
} from '@/types/api';

export const authService = {
  register: (dto: RegisterDto) => api.post<MessageResponse>('/Auth/register', dto).then((r) => r.data),
  confirmEmail: (dto: ConfirmEmailDto) => api.post<MessageResponse>('/Auth/confirm-email', dto).then((r) => r.data),
  login: (dto: LoginDto) => api.post<AuthResponse>('/Auth/login', dto).then((r) => r.data),
  refresh: () => api.post<AuthResponse>('/Auth/refresh').then((r) => r.data),
  logout: () => api.post<MessageResponse>('/Auth/logout').then((r) => r.data),
  changePassword: (dto: ChangePasswordDto) => api.put<MessageResponse>('/Auth/change-password', dto).then((r) => r.data),
  forgotPassword: (dto: ForgotPasswordDto) => api.post<MessageResponse>('/Auth/forgot-password', dto).then((r) => r.data),
  resetPassword: (dto: ResetPasswordDto) => api.post<MessageResponse>('/Auth/reset-password', dto).then((r) => r.data),
  changeEmailRequest: (dto: ChangeEmailRequestDto) =>
    api.put<MessageResponse>('/Auth/change-email/request', dto).then((r) => r.data),
  changeEmailConfirm: (dto: ChangeEmailConfirmDto) =>
    api.put<MessageResponse>('/Auth/change-email/confirm', dto).then((r) => r.data),
  deactivate: (dto: DeactivateAccountDto) => api.post<MessageResponse>('/Auth/deactivate', dto).then((r) => r.data),
};
