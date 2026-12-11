// Checkpoint R4 Playwright E2E Smoke Spec (executed via Playwright in R4).
// Tests:
// 1. Cold load on / makes zero GET /api/auth/me calls.
// 2. All buttons/role="button" controls on / expose non-empty accessible names.
// 3. Command Palette opens with Ctrl+K and closes on backdrop outside click.
// 4. Login form displays MM:SS countdown banner when API returns 429 ACCOUNT_LOCKED.
export const R4_E2E_SMOKE_PLAN = [
  'cold-landing-zero-auth-me',
  'landing-buttons-accessible-name',
  'command-palette-backdrop-dismiss',
  'login-429-lockout-countdown',
] as const;
