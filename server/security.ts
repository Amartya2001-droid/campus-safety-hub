export function isStaff(role: string): boolean {
  return role === "admin" || role === "safety_official";
}

export function requireSessionSecret(value: string | undefined, production: boolean, generate: () => string): string {
  if (!production && !value) return generate();
  if (!value || value.trim() !== value || value.length < 32 || new Set(value).size < 8 ||
      value === "acadia-safe-dev-secret-change-in-prod") {
    throw new Error("SESSION_SECRET must be privately generated and at least 32 characters");
  }
  return value;
}

// Pilot deployment: single server instance. Distributed deployment needs shared Redis or SQL limits.
export class LoginThrottle {
  private entries = new Map<string, { count: number; expires: number }>();
  allow(ip: string, email: string, now = Date.now()): boolean {
    for (const [key, entry] of this.entries) if (entry.expires <= now) this.entries.delete(key);
    const keys = ["ip:" + ip, "email:" + email.trim().toLowerCase()];
    if (keys.some(key => (this.entries.get(key)?.count ?? 0) >= 10)) return false;
    if (this.entries.size >= 10000) return false;
    for (const key of keys) {
      const entry = this.entries.get(key) ?? { count: 0, expires: now + 15 * 60 * 1000 };
      entry.count++;
      this.entries.set(key, entry);
    }
    return true;
  }
}
