import fs from 'fs';
import path from 'path';

export type ReferralUser = {
  email: string;
  password: string;
};

type ReferralUsersConfig = {
  count: number;
  emailPrefix: string;
  emailDomain: string;
  password: string;
};

export function loadReferralUsersConfig(): ReferralUsersConfig {
  const p = path.resolve(process.cwd(), 'test-data', 'referral-users.json');
  const raw = fs.readFileSync(p, 'utf-8');
  return JSON.parse(raw) as ReferralUsersConfig;
}

export function buildReferralUsers(countOverride?: number): ReferralUser[] {
  const cfg = loadReferralUsersConfig();
  const count = countOverride ?? cfg.count ?? 3;

  return Array.from({ length: count }).map(() => {
    // Requested: local-part starts with "test" and is shorter than 9 chars
    const digits = String(Math.floor(Math.random() * 10_000)).padStart(4, '0');
    return {
      email: `test${digits}@${cfg.emailDomain}`,
      password: cfg.password,
    };
  });
}
