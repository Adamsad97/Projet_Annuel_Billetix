import { apiRequest } from "@/api/client";

export interface AuthUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
}

export type LoginResult = AuthSession | { requires_2fa: true } | { password_expired: true };

export function login(email: string, password: string): Promise<LoginResult> {
  return apiRequest<LoginResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
}

/** Nouvelle paire de jetons ; l'ancien refresh token est révoqué (rotation). */
export function refreshTokens(refreshToken: string): Promise<TokenPair> {
  return apiRequest<TokenPair>("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
}

export function isSession(result: LoginResult): result is AuthSession {
  return "access_token" in result;
}
