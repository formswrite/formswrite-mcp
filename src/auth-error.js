const DASHBOARD_TOKENS_URL = 'https://app.formswrite.com/settings/api-tokens';

export function isAuthError(err) {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('unauthorized') ||
    msg.includes('invalid token') ||
    msg.includes('missing token') ||
    msg.includes('forbidden') ||
    msg.includes('403')
  );
}

export function exitWithAuthError({ kind, cause }) {
  const lines = buildAuthErrorMessage({ kind, cause, dashboardUrl: DASHBOARD_TOKENS_URL });
  for (const line of lines) {
    process.stderr.write(`${line}\n`);
  }
  process.exit(1);
}

export function buildAuthErrorMessage({ kind, cause, dashboardUrl }) {
  throw new Error(
    'buildAuthErrorMessage is not implemented. See src/auth-error.js — fill in the user-facing messages for each kind.'
  );
}
