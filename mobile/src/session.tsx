import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { refreshTokens, type AuthUser } from "@/api/auth";
import { ApiError, setAccessTokenRefresher } from "@/api/client";

const ACCESS = "billetix_access_token";
const REFRESH = "billetix_refresh_token";
const USER = "billetix_user";

interface Session {
  token: string | null;
  user: AuthUser | null;
  ready: boolean;
  signIn: (token: string, refreshToken: string, user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([SecureStore.getItemAsync(ACCESS), SecureStore.getItemAsync(USER)])
      .then(([storedToken, storedUser]) => {
        if (!active) return;
        setToken(storedToken);
        setUser(storedUser ? (JSON.parse(storedUser) as AuthUser) : null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (nextToken: string, refreshToken: string, nextUser: AuthUser) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS, nextToken),
      SecureStore.setItemAsync(REFRESH, refreshToken),
      SecureStore.setItemAsync(USER, JSON.stringify(nextUser)),
    ]);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const signOut = useCallback(async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS),
      SecureStore.deleteItemAsync(REFRESH),
      SecureStore.deleteItemAsync(USER),
    ]);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setAccessTokenRefresher(async () => {
      // Toujours le dernier refresh token enregistré : chaque renouvellement le remplace.
      const storedRefreshToken = await SecureStore.getItemAsync(REFRESH).catch(() => null);
      if (!storedRefreshToken) return null;
      try {
        const pair = await refreshTokens(storedRefreshToken);
        await Promise.all([
          SecureStore.setItemAsync(ACCESS, pair.access_token),
          SecureStore.setItemAsync(REFRESH, pair.refresh_token),
        ]);
        setToken(pair.access_token);
        return pair.access_token;
      } catch (err) {
        // Refus réel du serveur (inactivité, durée maximale, révocation) : retour à la connexion.
        // Serveur injoignable : la session est gardée, seule la requête échoue.
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) await signOut();
        return null;
      }
    });
    return () => setAccessTokenRefresher(null);
  }, [signOut]);

  const value = useMemo(() => ({ token, user, ready, signIn, signOut }), [token, user, ready, signIn, signOut]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession doit être utilisé dans SessionProvider");
  return session;
}
