import type { Page, Route } from "@playwright/test";

export const API = "http://localhost:4000/api/v1";

export interface TestUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: null;
  role: "BUYER" | "ORGANIZER" | "AGENT" | "ADMIN";
  is_email_verified: boolean;
  two_factor_enabled: boolean;
}

export const buyer: TestUser = {
  id: "user-buyer",
  email: "camille@example.com",
  first_name: "Camille",
  last_name: "Martin",
  phone: null,
  role: "BUYER",
  is_email_verified: true,
  two_factor_enabled: false,
};

export const agent: TestUser = { ...buyer, id: "user-agent", email: "agent@example.com", role: "AGENT" };
export const admin: TestUser = { ...buyer, id: "user-admin", email: "admin@example.com", role: "ADMIN" };

function jwt(payload: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(payload)}.sig`;
}

/** Session déjà ouverte, sans passer par le formulaire. */
export async function signIn(page: Page, user: TestUser) {
  const now = Math.floor(Date.now() / 1000);
  await page.addInitScript(
    ({ access, refresh, stored }) => {
      localStorage.setItem("billetix_access_token", access);
      localStorage.setItem("billetix_refresh_token", refresh);
      localStorage.setItem("billetix_user", JSON.stringify(stored));
      localStorage.setItem("billetix_last_activity", String(Date.now()));
    },
    {
      access: jwt({ sub: user.id, iat: now, exp: now + 3600 }),
      refresh: jwt({ sub: user.id, iat: now, auth_time: now, exp: now + 86_400 }),
      stored: user,
    },
  );
}

type Handler = (route: Route) => Promise<void>;

const DEFAULTS: Record<string, Handler> = {
  "GET /auth/session-policy": async (route) => {
    await route.fulfill(json({ idle_timeout_minutes: 30, max_duration_hours: 12, magic_link_enabled: false }));
  },
  "POST /auth/refresh": async (route) => {
    await route.fulfill(json({ access_token: "access-refreshed", refresh_token: "refresh-refreshed" }));
  },
};

/** Répond aux appels API du navigateur. Tout le reste renvoie 404, sans backend. */
export async function mockApi(page: Page, handlers: Record<string, Handler>) {
  await page.route(`${API}/**`, async (route) => {
    const url = new URL(route.request().url());
    const key = `${route.request().method()} ${url.pathname.replace(/^\/api\/v1/, "")}`;
    const handler = handlers[key] ?? DEFAULTS[key];
    if (!handler) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ message: "not found" }),
      });
      return;
    }
    await handler(route);
  });
}

export function json(body: unknown, status = 200) {
  return {
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  };
}
