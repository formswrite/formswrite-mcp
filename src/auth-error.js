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
  const header = '[formswrite-mcp] Authentication failed.';
  const footer = [
    '',
    `Generate or rotate a token: ${dashboardUrl}`,
    'Then set FORMSWRITE_API_TOKEN in your MCP client config and restart it.',
  ];

  if (kind === 'missing_token') {
    return [
      header,
      '',
      'FORMSWRITE_API_TOKEN is not set.',
      'Add it to the "env" block of your MCP client config:',
      '',
      '  "env": { "FORMSWRITE_API_TOKEN": "fw_..." }',
      ...footer,
    ];
  }

  if (kind === 'invalid_token') {
    return [
      header,
      '',
      'The server rejected your token (401/403). It may be invalid, expired,',
      'or for a different environment.',
      ...footer,
    ];
  }

  return [
    header,
    '',
    `Unexpected auth error${cause ? `: ${cause.message}` : ''}.`,
    ...footer,
  ];
}
