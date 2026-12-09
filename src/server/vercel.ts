/**
 * Vercel domains API client (plan v0.3.0, optional feature).
 *
 * The token and project id are the operator's own env vars - they are
 * never committed to the repo. When they are absent the feature is off:
 * every call returns "not_configured" and no network request is made.
 * Tests inject a stub client instead of touching the real API.
 */

export type VercelResult =
  | { ok: true; verified?: boolean }
  | { ok: false; error: "not_configured" | "api_error"; detail?: string };

export type VercelClient = {
  addDomain(host: string): Promise<VercelResult>;
  verifyDomain(host: string): Promise<VercelResult>;
  removeDomain(host: string): Promise<VercelResult>;
};

const disabledClient: VercelClient = {
  async addDomain() {
    return { ok: false, error: "not_configured" };
  },
  async verifyDomain() {
    return { ok: false, error: "not_configured" };
  },
  async removeDomain() {
    return { ok: false, error: "not_configured" };
  },
};

function realClient(token: string, projectId: string, teamId?: string): VercelClient {
  const base = "https://api.vercel.com";
  const team = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
  async function call(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<VercelResult> {
    try {
      const res = await fetch(`${base}${path}${team}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        return { ok: false, error: "api_error", detail: json.error?.message };
      }
      return { ok: true, verified: json.verified };
    } catch (err) {
      return {
        ok: false,
        error: "api_error",
        detail: err instanceof Error ? err.message : "network error",
      };
    }
  }
  return {
    addDomain: (host) =>
      call("POST", `/v10/projects/${encodeURIComponent(projectId)}/domains`, {
        name: host,
      }),
    verifyDomain: (host) =>
      call(
        "POST",
        `/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(host)}/verify`,
      ),
    removeDomain: (host) =>
      call(
        "DELETE",
        `/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(host)}`,
      ),
  };
}

export function isVercelConfigured(): boolean {
  return Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_PROJECT_ID);
}

/** The client for the current environment; disabled when unconfigured. */
export function getVercelClient(): VercelClient {
  const token = process.env.VERCEL_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if (!token || !projectId) return disabledClient;
  return realClient(token, projectId, process.env.VERCEL_TEAM_ID || undefined);
}
