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

  return Array.from({ length: count }).map(() => {
    // Required pattern: R123456789@gmail.com (R + up to 9 random digits)
    const digits = String(Math.floor(Math.random() * 1_000_000_000)).padStart(9, '0');
    return {
      email: `R${digits}@${cfg.emailDomain}`,
      password: cfg.password,
    };
  });
}
