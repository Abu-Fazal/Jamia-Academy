#!/usr/bin/env node
/**
 * Shared deterministic guardrail blocking unauthorized access to `frontend/`.
 * Default: denies all `frontend/` access. Writes/creates/deletes are permanently denied.
 * Supports Antigravity, Claude Code, Qoder, Gemini CLI, and Cline hook formats.
 */

'use strict';

const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const FRONTEND_DIR = path.resolve(REPO_ROOT, 'frontend');
const READ_BLOCK_REASON =
  'Blocked by frontend guardrail: frontend/ is locked by default. ' +
  'Ask the user in Hinglish for explicit read-only permission before inspecting frontend/.';
const WRITE_BLOCK_REASON =
  'Blocked by frontend guardrail: writing, editing, creating, or deleting inside frontend/ is permanently forbidden for all AI agents and subagents.';

const PATH_KEY_RE = /(path|file|dir|cwd|folder|root|glob|pattern|include|exclude|src|dest|uri|location|workspace)/i;
const CMD_KEY_RE = /(commandline|command|cmd|script)/i;
const FRONTEND_CMD_RE =
  /(?:^|[\s"'`=;(&|,\\/])(?:\.{1,2}[\\/]+)*frontend(?=$|[\\/]|[\s"'`;)&|,])/i;
const WRITE_TOOL_RE = /^(write_file|edit_file|write|edit|multiedit|replace|replace_file_content|multi_replace_file_content|write_to_file|delete_file)$/i;
const READ_ONLY_TOOL_RE = /^(read_file|view_file|list_dir|grep_search|find_by_name|read|grep|glob)$/i;

function parseArgs(argv) {
  let agent = '';
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--agent' && argv[i + 1]) {
      agent = argv[i + 1].toLowerCase();
      i += 1;
    }
  }
  return { agent };
}

function detectAgent(payload, explicitAgent) {
  if (explicitAgent) {
    return explicitAgent;
  }
  if (payload && payload.toolCall) {
    return 'antigravity';
  }
  if (payload && (payload.toolName || payload.toolParameters)) {
    return 'cline';
  }
  if (payload && payload.hook_event_name === 'BeforeTool') {
    return 'gemini';
  }
  return 'claude';
}

function stripQuotes(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isInsideFrontendDir(resolvedPath) {
  const target = resolvedPath.toLowerCase();
  const locked = FRONTEND_DIR.toLowerCase();
  return target === locked || target.startsWith(locked + path.sep);
}

function isFrontendPath(rawValue, baseCwd) {
  if (typeof rawValue !== 'string') {
    return false;
  }
  let cleaned = stripQuotes(rawValue);
  if (!cleaned) {
    return false;
  }
  if (/^file:\/\/\//i.test(cleaned)) {
    cleaned = cleaned.replace(/^file:\/\/\//i, '');
  }

  const normalized = cleaned.replace(/\\/g, '/');
  const segments = normalized.toLowerCase().split('/').filter(Boolean);
  if (segments.includes('frontend')) {
    return true;
  }

  try {
    const resolved = path.resolve(baseCwd || REPO_ROOT, cleaned);
    if (isInsideFrontendDir(resolved)) {
      return true;
    }
  } catch (_) {
    // Rely on segment match above.
  }

  return false;
}

function isFrontendCommand(commandText, baseCwd) {
  if (baseCwd && isFrontendPath(baseCwd, REPO_ROOT)) {
    return true;
  }
  if (typeof commandText !== 'string' || !commandText.trim()) {
    return false;
  }
  return FRONTEND_CMD_RE.test(commandText);
}

function inspectArgs(node, baseCwd, parentKey) {
  if (node == null) {
    return false;
  }
  if (typeof node === 'string') {
    if (CMD_KEY_RE.test(parentKey || '')) {
      return isFrontendCommand(node, baseCwd);
    }
    if (PATH_KEY_RE.test(parentKey || '')) {
      return isFrontendPath(node, baseCwd);
    }
    return false;
  }
  if (Array.isArray(node)) {
    return node.some((item) => inspectArgs(item, baseCwd, parentKey));
  }
  if (typeof node === 'object') {
    if (parentKey && parentKey.toLowerCase() === 'edits') {
      return false;
    }
    for (const [key, val] of Object.entries(node)) {
      if (key.toLowerCase() === 'target' && Object.prototype.hasOwnProperty.call(node, 'Replacement')) {
        continue;
      }
      if (inspectArgs(val, baseCwd, key)) {
        return true;
      }
    }
  }
  return false;
}

function extractContext(payload) {
  if (!payload || typeof payload !== 'object') {
    return { toolName: '', args: null, cwd: REPO_ROOT };
  }
  if (payload.toolCall) {
    const args = payload.toolCall.args || {};
    const cwd = args.Cwd || args.cwd || payload.cwd || REPO_ROOT;
    return { toolName: payload.toolCall.name || '', args, cwd };
  }
  if (payload.toolParameters || payload.toolName) {
    const rootFromArray =
      Array.isArray(payload.workspaceRoots) && payload.workspaceRoots.length > 0
        ? payload.workspaceRoots[0]
        : null;
    const args = payload.toolParameters || {};
    const cwd = args.cwd || payload.cwd || rootFromArray || REPO_ROOT;
    return { toolName: payload.toolName || '', args, cwd };
  }
  const args = payload.tool_input || payload.input || {};
  const cwd = args.cwd || payload.cwd || REPO_ROOT;
  return { toolName: payload.tool_name || '', args, cwd };
}

function evaluate(payload) {
  const { toolName, args, cwd } = extractContext(payload);
  const hitsFrontend = isFrontendPath(cwd, REPO_ROOT) || inspectArgs(args, cwd, '');
  if (!hitsFrontend) {
    return { decision: 'allow', reason: '' };
  }
  if (READ_ONLY_TOOL_RE.test(toolName)) {
    return { decision: 'force_ask', reason: READ_BLOCK_REASON };
  }
  const reason = WRITE_TOOL_RE.test(toolName)
    ? WRITE_BLOCK_REASON
    : `${READ_BLOCK_REASON} Terminal commands targeting frontend/ remain hard-blocked.`;
  return { decision: 'deny', reason };
}

function respond(agent, result) {
  const decision = result.decision || 'allow';
  const blocked = decision !== 'allow';
  const reason = result.reason || '';
  switch (agent) {
    case 'antigravity':
      process.stdout.write(
        JSON.stringify(blocked ? { decision, reason } : { decision: 'allow' })
      );
      process.exit(0);
      break;
    case 'claude':
      if (blocked) {
        const mapped = decision === 'force_ask' ? 'ask' : 'deny';
        process.stdout.write(
          JSON.stringify({
            hookSpecificOutput: {
              hookEventName: 'PreToolUse',
              permissionDecision: mapped,
              permissionDecisionReason: reason,
            },
          })
        );
      }
      process.exit(0);
      break;
    case 'qoder':
      if (blocked) {
        process.stderr.write(reason + '\n');
        process.exit(2);
      }
      process.exit(0);
      break;
    case 'gemini':
      process.stdout.write(
        JSON.stringify(
          blocked
            ? { decision: 'deny', reason, systemMessage: reason }
            : { decision: 'allow' }
        )
      );
      process.exit(0);
      break;
    case 'cline':
      process.stdout.write(
        JSON.stringify(blocked ? { cancel: true, errorMessage: reason } : { cancel: false })
      );
      process.exit(0);
      break;
    default:
      if (blocked) {
        process.stderr.write(reason + '\n');
        process.exit(2);
      }
      process.exit(0);
  }
}

function main() {
  const { agent: explicitAgent } = parseArgs(process.argv);
  let rawInput = '';

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    rawInput += chunk;
  });

  process.stdin.on('end', () => {
    let payload = null;
    try {
      payload = rawInput.trim() ? JSON.parse(rawInput) : {};
    } catch (err) {
      process.stderr.write(`frontend-guard: invalid JSON input (${err.message})\n`);
      respond(explicitAgent || 'antigravity', { decision: 'allow', reason: '' });
      return;
    }

    const agent = detectAgent(payload, explicitAgent);
    respond(agent, evaluate(payload));
  });
}

if (require.main === module) {
  main();
}

module.exports = { evaluate, detectAgent, parseArgs };
