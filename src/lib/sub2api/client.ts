import type { RawSub2ApiUsage } from "@/lib/usage/types";

export type Sub2ApiClientResult = {
  ok: true;
  data: RawSub2ApiUsage;
} | {
  ok: false;
  message: string;
};

type SessionState = {
  cookie: string | null;
  expiresAt: number;
};

const session: SessionState = {
  cookie: null,
  expiresAt: 0,
};

export async function fetchSub2ApiUsage(): Promise<Sub2ApiClientResult> {
  const baseUrl = process.env.SUB2API_BASE_URL;
  const email = process.env.SUB2API_ADMIN_EMAIL;
  const password = process.env.SUB2API_ADMIN_PASSWORD;

  if (!baseUrl || !email || !password) {
    return {
      ok: false,
      message: "缺少 SUB2API_BASE_URL、SUB2API_ADMIN_EMAIL 或 SUB2API_ADMIN_PASSWORD 环境变量。",
    };
  }

  const cookie = await getSessionCookie(baseUrl, email, password);

  if (!cookie) {
    return {
      ok: false,
      message: "无法登录 sub2api 后台，请检查管理员账号或登录接口。",
    };
  }

  const usagePaths = getCandidateUsagePaths();
  const errors: string[] = [];

  for (const path of usagePaths) {
    const response = await fetch(joinUrl(baseUrl, path), {
      headers: {
        accept: "application/json",
        cookie,
      },
      cache: "no-store",
    });

    if (response.ok) {
      const data = (await response.json()) as RawSub2ApiUsage;
      return { ok: true, data };
    }

    errors.push(`${path}: ${response.status}`);
  }

  return {
    ok: false,
    message: `未找到可用的 sub2api 用量接口：${errors.join(", ")}`,
  };
}

async function getSessionCookie(baseUrl: string, email: string, password: string): Promise<string | null> {
  const now = Date.now();

  if (session.cookie && session.expiresAt > now) {
    return session.cookie;
  }

  const loginPayloads = [
    { email, password },
    { username: email, password },
    { account: email, password },
  ];
  const loginPaths = ["/api/auth/login", "/api/login", "/login"];

  for (const path of loginPaths) {
    for (const payload of loginPayloads) {
      const response = await fetch(joinUrl(baseUrl, path), {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
      },
        body: JSON.stringify(payload),
      cache: "no-store",
    });

      const setCookie = response.headers.get("set-cookie");

    if (response.ok && setCookie) {
        session.cookie = parseCookieHeader(setCookie);
        session.expiresAt = now + 20 * 60 * 1000;
        return session.cookie;
      }
    }
  }

  return null;
}

function getCandidateUsagePaths(): string[] {
  const configured = process.env.SUB2API_USAGE_PATHS;

  if (configured) {
    return configured.split(",").map((path) => path.trim()).filter(Boolean);
  }

  return [
    "/api/usage",
    "/api/admin/usage",
    "/api/dashboard/usage",
    "/api/user/usage",
    "/usage/api",
  ];
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

function parseCookieHeader(setCookie: string): string {
  return setCookie
    .split(/,(?=\s*[^;=]+=[^;]+)/)
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}
