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
  const salt = Date.now();

  return Array.from({ length: count }).map((_, i) => {
    const n = Math.floor(Math.random() * 90000) + 10000;
    return {
      email: `${cfg.emailPrefix}${salt}${i}${n}@${cfg.emailDomain}`,
      password: cfg.password,
    };
  });
}
