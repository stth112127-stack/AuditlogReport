import { httpClient } from "./api";
import type { APIResponse, AuthResponseDto, LoginRequestDto, Role } from "../types/auth";

export interface RegisterRequestDto {
  username: string;
  email: string;
  password: string;
  role: Role;
}

export const AuthService = {
  async login(payload: LoginRequestDto) {
    const res = await httpClient.post<APIResponse<AuthResponseDto>>(
      "/api/auth/login",
      payload
    );
    return res.data;
  },

  async verifyTwoFactor(challengeToken: string, otp: string) {
    const res = await httpClient.post<APIResponse<AuthResponseDto>>(
      "/api/auth/verify-2fa",
      { challengeToken, otp }
    );
    return res.data;
  },

  async register(payload: RegisterRequestDto) {
    const res = await httpClient.post<APIResponse<AuthResponseDto>>(
      "/api/auth/register",
      payload
    );
    return res.data;
  },

  async forgotPassword(email: string) {
    const res = await httpClient.post<
      APIResponse<{ resetToken: string; expiresInMinutes: string }>
    >("/api/auth/forgot-password", { email });
    return res.data;
  },

  async resetPassword(token: string, newPassword: string) {
    const res = await httpClient.post<APIResponse<Record<string, string>>>(
      "/api/auth/reset-password",
      { token, newPassword }
    );
    return res.data;
  },
};
