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
// Reserve attempts before asynchronous password checks to bound concurrent failures.
// Confirmed successes release only their own reservation, never earlier failures.
export class LoginThrottle {
  private entries = new Map<string, { count: number; expires: number }>();

  reserve(ip: string, email: string, now = Date.now()): (() => void) | null {
    for (const [key, entry] of this.entries) if (entry.expires <= now) this.entries.delete(key);
    const keys = ["ip:" + ip, "email:" + email.trim().toLowerCase()];
    if (keys.some(key => (this.entries.get(key)?.count ?? 0) >= 10)) return null;
    if (this.entries.size + keys.filter(key => !this.entries.has(key)).length > 10000) return null;
    const reservations = keys.map(key => {
      const entry = this.entries.get(key) ?? { count: 0, expires: now + 15 * 60 * 1000 };
      entry.count++;
      this.entries.set(key, entry);
      return { key, entry };
    });
    let released = false;
    return () => {
      if (released) return;
      released = true;
      for (const { key, entry } of reservations) {
        // An old request must never reduce the count in a newer time window.
        if (this.entries.get(key) !== entry) continue;
        entry.count--;
        if (entry.count === 0) this.entries.delete(key);
      }
    };
  }

  // Compatibility helper for callers that count every attempt as a failure.
  allow(ip: string, email: string, now = Date.now()): boolean {
    return this.reserve(ip, email, now) !== null;
  }
}
