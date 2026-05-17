#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { exitWithAuthError, isAuthError } from './auth-error.js';

const DEFAULT_URL = 'https://mcp.formswrite.com/mcp';
const PACKAGE_VERSION = '0.1.0';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

const log = (msg) => process.stderr.write(`[formswrite-mcp] ${msg}\n`);
const safeUrl = (u) => `${u.origin}${u.pathname}`;

function readConfig() {
  const token = process.env.FORMSWRITE_API_TOKEN;
  const urlString = process.env.FORMSWRITE_MCP_URL || DEFAULT_URL;

  if (!token) {
    exitWithAuthError({ kind: 'missing_token' });
  }

  let url;
  try {
    url = new URL(urlString);
  } catch {
    process.stderr.write(
      `[formswrite-mcp] Invalid FORMSWRITE_MCP_URL: not a valid URL\n`
    );
    process.exit(1);
  }

  const isHttps = url.protocol === 'https:';
  const isLocalHttp = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
  if (!isHttps && !isLocalHttp) {
    process.stderr.write(
      `[formswrite-mcp] Refusing to connect: FORMSWRITE_MCP_URL must use https:// (or http:// for localhost). Got protocol "${url.protocol}".\n`
    );
    process.exit(1);
  }

  return { token, url };
}

async function main() {
  const { token, url } = readConfig();

  const remote = new StreamableHTTPClientTransport(url, {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
        'User-Agent': `formswrite-mcp/${PACKAGE_VERSION}`,
      },
    },
  });

  const local = new StdioServerTransport();

  local.onmessage = (msg) => {
    remote.send(msg).catch((err) => {
      log(`forward → remote failed: ${err.message}`);
    });
  };

  remote.onmessage = (msg) => {
    local.send(msg).catch((err) => {
      log(`forward → local failed: ${err.message}`);
    });
  };

  remote.onerror = (err) => {
    if (isAuthError(err)) {
      exitWithAuthError({ kind: 'invalid_token', cause: err });
    }
    log(`remote error: ${err.message}`);
  };

  local.onerror = (err) => {
    log(`local error: ${err.message}`);
  };

  const shutdown = async (reason) => {
    log(`shutting down (${reason})`);
    try {
      await remote.close();
    } catch (e) {
      log(`remote close failed: ${e.message}`);
    }
    try {
      await local.close();
    } catch (e) {
      log(`local close failed: ${e.message}`);
    }
    process.exit(0);
  };

  remote.onclose = () => shutdown('remote closed');
  local.onclose = () => shutdown('local closed');
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  try {
    await remote.start();
  } catch (err) {
    if (isAuthError(err)) {
      exitWithAuthError({ kind: 'invalid_token', cause: err });
    }
    log(`failed to connect to ${safeUrl(url)}: ${err.message}`);
    process.exit(1);
  }

  await local.start();
  log(`connected to ${safeUrl(url)}`);
}

main().catch((err) => {
  process.stderr.write(`[formswrite-mcp] fatal: ${err.stack || err.message}\n`);
  process.exit(1);
});
