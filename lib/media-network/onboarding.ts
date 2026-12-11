import { signToken, verifyToken, sha256 } from './security.ts';
import type { WorkspaceScope } from './workspace-access.ts';

export const ONBOARDING_COOKIE = 'mn_onboarding';
export const ONBOARDING_TTL = 8 * 3600;
export type OnboardingIntent = 'advertise' | 'partners';
export const onboardingSubject = (email: string, intent: OnboardingIntent) => 'signup_' + sha256(intent + '|' + email.trim().toLowerCase());
export function onboardingToken(email: string, intent: OnboardingIntent) {
  const subject = Buffer.from(JSON.stringify({email: email.toLowerCase(), intent})).toString('base64url');
  return subject + '.' + signToken('onboarding', subject, Date.now() + ONBOARDING_TTL * 1000);
}
export function readOnboarding(token: string | undefined, scope: WorkspaceScope): string | undefined {
  if (!token) return;
  const [subject, ...signature] = token.split('.');
  if (!verifyToken('onboarding', subject, signature.join('.'))) return;
  try {
    const data = JSON.parse(Buffer.from(subject, 'base64url').toString('utf8'));
    if (typeof data.email === 'string' && ['advertise', 'partners'].includes(data.intent) &&
        (scope === data.intent || scope === 'directory')) return data.email;
  } catch { /* Invalid signed payload. */ }
}

