import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";

interface MessageResponse {
  success: true;
  message: string;
}

export const requestVerificationEmail = (email: string) =>
  apiClient.post<MessageResponse>(API_ENDPOINTS.auth.verificationEmail, {
    email,
  });

export const verifyEmail = (token: string) =>
  apiClient.post<MessageResponse>(API_ENDPOINTS.auth.verifyEmail, { token });

export const requestPasswordReset = (email: string) =>
  apiClient.post<MessageResponse>(API_ENDPOINTS.auth.forgotPassword, { email });

export const resetPassword = (token: string, password: string) =>
  apiClient.post<MessageResponse>(API_ENDPOINTS.auth.resetPassword, {
    token,
    password,
  });

/**
 * Reads the single-use token from an emailed link. It follows "#" so that the
 * browser never sends it to a server or in a Referer header.
 */
export const readLinkToken = () =>
  new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
