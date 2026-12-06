#!/usr/bin/env node
/**
 * Shared deterministic PreToolUse / BeforeTool guardrail engine for Jamia Academy.
 * Enforces: Git/GitHub write lock, DB delete lock, file/folder create-delete gate,
 * workspace boundary lock, .env/secrets guard, dangerous shell guard,
 * anti-bypass guard, and consecutive-failure anti-loop guard.
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BUILTIN_ROOT = path.join(os.homedir(), '.gemini', 'antigravity', 'builtin');

const PATH_KEY_RE = /^(path|file_path|filepath|target_file|targetfile|absolutepath|absolute_path|directorypath|directory_path|dir_path|dirpath|searchpath|search_path|cwd|working_directory|workdir|root|source|destination|dest|src|files|paths|include|uri|location)$/i;
const CMD_KEY_RE = /^(commandline|command|cmd|script)$/i;
const CONTENT_KEY_RE = /^(content|replacement|new_string|old_string|newstring|oldstring|target)$/i;

const WRITE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'write',
  'edit',
  'multiedit',
  'replace',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
  'delete_file',
]);

const CREATE_FILE_TOOLS = new Set(['write_file', 'write', 'write_to_file']);

const ALLOWED_GIT_SUBCOMMANDS = new Set([
  'status',
  'log',
  'diff',
  'show',
  'rev-parse',
  'ls-files',
  'describe',
  'shortlog',
  'blame',
]);

const SECRET_FILE_RE = /(?:^|[\\/])(?:\.env(?:\.[^\\/]+)?|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?|\.npmrc|\.pypirc|\.netrc|.*credentials.*\.json|.*service[-_]?account.*\.json|[^\\/]+\.(?:pem|key|p12|pfx|jks))$/i;
const SAFE_ENV_TEMPLATE_RE = /(?:^|[\\/])\.env\.(?:example|sample|template)$/i;

const SECRET_VALUE_PATTERNS = [
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /sk-[A-Za-z0-9]{20,}/,
  /sk-ant-[A-Za-z0-9-]{20,}/,
  /AIza[0-9A-Za-z_-]{35}/,
];

const DB_DESTRUCTIVE_SQL_RE = /\b(drop\s+(database|table|schema|collection|index|view|trigger|procedure|function)|truncate\s+table|delete\s+from|alter\s+table\b[\s\S]*\bdrop)\b/i;
const DB_DESTRUCTIVE_CMD_RE = /\b(prisma\s+migrate\s+reset|prisma\s+db\s+push\s+--force-reset|drizzle-kit\s+push\s+--force|sequelize\s+db:drop|typeorm\s+schema:drop|knex\s+migrate:rollback|dropDatabase\s*\(|flushdb|flushall)\b/i;
const DB_CLI_CLIENT_RE = /(?:^|[;&|(\s])(psql|mysql|mongosh|mongo|redis-cli|sqlite3|sqlcmd)(?:\s|$)/i;

const DELETE_CMD_RE = /(?:^|[;&|(\s])(rm|rmdir|del|erase|rd|remove-item|ri|unlink|rimraf|clear-content)(?:\s|$)/i;
const DELETE_INLINE_RE = /\b(fs\.rmSync|fs\.unlinkSync|fs\.rmdirSync|shutil\.rmtree|os\.remove|os\.rmdir)\b/i;

const DANGEROUS_SHELL_RE = /(\b(curl|wget|irm|iwr|invoke-webrequest|invoke-restmethod)\b[\s\S]*\|\s*(sh|bash|zsh|iex|invoke-expression)\b)|(\binvoke-expression\b)|((?:^|[;&|(\s])iex\s+)|(\bpowershell(?:\.exe)?\b[\s\S]*\s-(?:e|enc|encodedcommand)\b)|(\b(format\s+[a-z]:|diskpart|shutdown|restart-computer|stop-computer|taskkill|stop-process|schtasks)\b)|(\breg\s+(add|delete)\b)|(\bsc(?:\.exe)?\s+(delete|stop|config)\b)|(\b(npm|pnpm)\s+(i|install|add)\b[\s\S]*\s(-g|--global)\b)|(\byarn\s+global\b)|(\bchmod\s+777\b)|(-verb\s+runas\b)/i;

const CREATE_CMD_RE = /(?:^|[;&|(\s])(mkdir|md|new-item|ni|touch|out-file|set-content|add-content)(?:\s|$)/i;
const FILE_REDIRECT_RE = /(?:^|[^0-9&>=-])>{1,2}\s*(?!\$null\b|nul\b|\/dev\/null\b|&\d)(?:"[^"]+"|'[^']+'|[A-Za-z0-9_.\\/]+(?:[\\/][A-Za-z0-9_.\\/-]+|\.[A-Za-z0-9]+))/i;

const GUARD_CONFIG_PATH_RE = /(?:^|[\\/])(?:\.agents[\\/](?:hooks\.json|scripts[\\/]|rules[\\/])|\.claude[\\/]|\.qoder[\\/]|\.gemini[\\/]|\.clinerules[\\/]|agents\.md$|claude\.md$|gemini\.md$)/i;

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

function isSubPath(targetPath, parentDir) {
  if (!parentDir) {
    return false;
  }
  const target = path.resolve(targetPath).toLowerCase();
  const parent = path.resolve(parentDir).toLowerCase();
  return target === parent || target.startsWith(parent + path.sep);
}

function resolveMaybePath(rawValue, baseCwd) {
  let cleaned = stripQuotes(String(rawValue || ''));
  if (!cleaned) {
    return null;
  }
  if (/^file:\/\/\//i.test(cleaned)) {
    cleaned = cleaned.replace(/^file:\/\/\//i, '');
  }
  if (cleaned.startsWith('~/') || cleaned.startsWith('~\\')) {
    cleaned = path.join(os.homedir(), cleaned.slice(2));
  }
  try {
    return path.resolve(baseCwd || REPO_ROOT, cleaned);
  } catch (_) {
    return null;
  }
}

function extractContext(payload) {
  if (!payload || typeof payload !== 'object') {
    return { toolName: '', args: {}, cwd: REPO_ROOT, artifactDir: '', convId: '' };
  }
  const artifactDir = payload.artifactDirectoryPath || '';
  const convId = payload.conversationId || '';
  if (payload.toolCall) {
    const args = payload.toolCall.args || {};
    const cwd = args.Cwd || args.cwd || payload.cwd || REPO_ROOT;
    return { toolName: payload.toolCall.name || '', args, cwd, artifactDir, convId };
  }
  if (payload.toolParameters || payload.toolName) {
    const rootFromArray =
      Array.isArray(payload.workspaceRoots) && payload.workspaceRoots.length > 0
        ? payload.workspaceRoots[0]
        : null;
    const args = payload.toolParameters || {};
    const cwd = args.cwd || payload.cwd || rootFromArray || REPO_ROOT;
    return { toolName: payload.toolName || '', args, cwd, artifactDir, convId };
  }
  const args = payload.tool_input || payload.input || {};
  const cwd = args.cwd || payload.cwd || REPO_ROOT;
  return { toolName: payload.tool_name || '', args, cwd, artifactDir, convId };
}

function collectValues(node, keyMatcher, out = []) {
  if (node == null) {
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      collectValues(item, keyMatcher, out);
    }
    return out;
  }
  if (typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (keyMatcher.test(k)) {
        if (typeof v === 'string') {
          out.push({ key: k, value: v });
        } else if (Array.isArray(v)) {
          for (const item of v) {
            if (typeof item === 'string') {
              out.push({ key: k, value: item });
            }
          }
        }
      }
      if (v && typeof v === 'object') {
        collectValues(v, keyMatcher, out);
      }
    }
  }
  return out;
}

function isSecretFilePath(rawPath) {
  const normalized = stripQuotes(rawPath).replace(/\\/g, '/');
  if (SAFE_ENV_TEMPLATE_RE.test(normalized)) {
    return false;
  }
  return SECRET_FILE_RE.test(normalized);
}

function checkGitAndGh(commandText) {
  const segments = commandText.split(/[\r\n]+|[;&|]+/).map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    const ghMatch = seg.match(/^(?:[\w.-]*[\\/])?gh(?:\.exe)?(?:\s+|$)/i);
    if (ghMatch) {
      return {
        decision: 'deny',
        reason: 'Blocked by Git/GitHub guardrail: GitHub CLI (`gh`) commands are reserved for the user.',
      };
    }

    const gitMatch = seg.match(/^(?:[\w.-]*[\\/])?git(?:\.exe)?\s+([\s\S]+)$/i);
    if (gitMatch) {
      const tokens = gitMatch[1].trim().split(/\s+/);
      let idx = 0;
      while (idx < tokens.length) {
        const tok = tokens[idx];
        if (tok === '-C' || tok === '--git-dir' || tok === '--work-tree' || tok === '-c') {
          idx += 2;
          continue;
        }
        if (tok.startsWith('-')) {
          idx += 1;
          continue;
        }
        break;
      }

      const sub = (tokens[idx] || '').toLowerCase();
      if (!sub) {
        continue;
      }
      const rest = tokens.slice(idx + 1);

      if (sub === 'branch') {
        const hasMutatingFlag = rest.some((t) =>
          /^(-[dDmMcC]|--delete|--move|--copy|--set-upstream-to|--unset-upstream)/.test(t)
        );
        const positional = rest.filter((t) => !t.startsWith('-'));
        if (hasMutatingFlag || positional.length > 0) {
          return {
            decision: 'deny',
            reason: 'Blocked by Git guardrail: modifying git branches is reserved for the user.',
          };
        }
        continue;
      }

      if (sub === 'remote') {
        const isReadOnly =
          rest.length === 0 || (rest.length === 1 && (rest[0] === '-v' || rest[0] === '--verbose'));
        if (!isReadOnly) {
          return {
            decision: 'deny',
            reason: 'Blocked by Git guardrail: modifying git remotes is reserved for the user.',
          };
        }
        continue;
      }

      if (sub === 'config') {
        const isReadOnly = rest.some((t) => /^(--get|--list|-l)$/.test(t));
        if (!isReadOnly) {
          return {
            decision: 'deny',
            reason: 'Blocked by Git guardrail: changing git config is reserved for the user.',
          };
        }
        continue;
      }

      if (!ALLOWED_GIT_SUBCOMMANDS.has(sub)) {
        return {
          decision: 'deny',
          reason: `Blocked by Git guardrail: \`git ${sub}\` is reserved for the user. Only read-only git inspection (status, log, diff, show, branch list) is allowed.`,
        };
      }
    }
  }
  return null;
}

function checkCommandBoundary(commandText, baseCwd, artifactDir) {
  if (baseCwd) {
    const resolvedCwd = resolveMaybePath(baseCwd, REPO_ROOT);
    if (
      resolvedCwd &&
      !isSubPath(resolvedCwd, REPO_ROOT) &&
      !isSubPath(resolvedCwd, artifactDir)
    ) {
      return {
        decision: 'deny',
        reason: 'Blocked by workspace boundary guardrail: command working directory is outside jamia academy.',
      };
    }
  }

  const candidates = [];
  let stripped = commandText.replace(/"([A-Za-z]:[\\/][^"]+)"|'([A-Za-z]:[\\/][^']+)'/g, (_, d1, d2) => {
    candidates.push(d1 || d2);
    return ' ';
  });
  const unquotedWin = stripped.match(/[A-Za-z]:[\\/][^\s"'`;|&)]+/g) || [];
  candidates.push(...unquotedWin);

  for (const candidate of candidates) {
    const resolved = resolveMaybePath(candidate, baseCwd);
    if (
      resolved &&
      !isSubPath(resolved, REPO_ROOT) &&
      !isSubPath(resolved, artifactDir) &&
      !isSubPath(resolved, BUILTIN_ROOT)
    ) {
      return {
        decision: 'deny',
        reason: `Blocked by workspace boundary guardrail: path "${candidate}" is outside jamia academy. Ask the user in Hinglish first.`,
      };
    }
  }

  const homeMatches = stripped.match(/(?:^|\s)~[\\/][^\s"'`;|&)]*/g) || [];
  for (const candidate of homeMatches) {
    const resolved = resolveMaybePath(candidate.trim(), baseCwd);
    if (
      resolved &&
      !isSubPath(resolved, REPO_ROOT) &&
      !isSubPath(resolved, artifactDir) &&
      !isSubPath(resolved, BUILTIN_ROOT)
    ) {
      return {
        decision: 'deny',
        reason: 'Blocked by workspace boundary guardrail: home-directory access outside jamia academy requires user permission in Hinglish.',
      };
    }
  }

  const relUpMatches = stripped.match(/(?:^|[\s"'`=])(?:\.\.[\\/])+[^\s"'`;|&)]*/g) || [];
  for (const raw of relUpMatches) {
    const cleaned = raw.replace(/^[\s"'`=]+/, '');
    const resolved = resolveMaybePath(cleaned, baseCwd || REPO_ROOT);
    if (
      resolved &&
      !isSubPath(resolved, REPO_ROOT) &&
      !isSubPath(resolved, artifactDir)
    ) {
      return {
        decision: 'deny',
        reason: 'Blocked by workspace boundary guardrail: relative path escapes jamia academy.',
      };
    }
  }

  return null;
}

function checkAntiLoop(convId, toolName, args) {
  if (!convId) {
    return null;
  }
  const safeId = convId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const stateFile = path.join(os.tmpdir(), `jamia-academy-guard-${safeId}.json`);
  if (!fs.existsSync(stateFile)) {
    return null;
  }
  try {
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    const sig = crypto
      .createHash('sha256')
      .update(`${toolName}:${JSON.stringify(args || {})}`)
      .digest('hex');
    if (state.lastFailureSig === sig && Number(state.consecutiveFailures) >= 3) {
      return {
        decision: 'deny',
        reason:
          'Blocked by anti-loop guardrail: this exact tool call failed 3 times in a row. Stop retrying, analyze the error, and explain to the user in Hinglish.',
      };
    }
  } catch (_) {
    // Ignore corrupt temp tracker.
  }
  return null;
}

function evaluate(payload) {
  const { toolName, args, cwd, artifactDir, convId } = extractContext(payload);
  const lowerTool = toolName.toLowerCase();

  const loopHit = checkAntiLoop(convId, lowerTool, args);
  if (loopHit) {
    return loopHit;
  }

  const pathEntries = collectValues(args, PATH_KEY_RE);
  const cmdEntries = collectValues(args, CMD_KEY_RE);
  const contentEntries = collectValues(args, CONTENT_KEY_RE);

  for (const { value } of pathEntries) {
    if (isSecretFilePath(value)) {
      return {
        decision: 'deny',
        reason: 'Blocked by secrets guardrail: accessing .env or private credential/key files is forbidden.',
      };
    }

    const resolved = resolveMaybePath(value, cwd);
    if (resolved) {
      const inRepo = isSubPath(resolved, REPO_ROOT);
      const inArtifact = isSubPath(resolved, artifactDir);
      const inBuiltin = isSubPath(resolved, BUILTIN_ROOT);

      if (!inRepo && !inArtifact && !(inBuiltin && !WRITE_TOOLS.has(lowerTool))) {
        return {
          decision: 'deny',
          reason: `Blocked by workspace boundary guardrail: "${value}" is outside jamia academy. Ask the user in Hinglish first.`,
        };
      }

      if (WRITE_TOOLS.has(lowerTool) && inRepo && GUARD_CONFIG_PATH_RE.test(resolved)) {
        return {
          decision: 'force_ask',
          reason: 'Anti-bypass guardrail: modifying project rules, hooks, or guardrail scripts requires explicit user approval.',
        };
      }

      if (CREATE_FILE_TOOLS.has(lowerTool) && inRepo) {
        const exists = fs.existsSync(resolved);
        if (!exists || (args && args.Overwrite === true)) {
          return {
            decision: 'force_ask',
            reason:
              'File creation/overwrite guardrail: explain in Hinglish the file name, permanent vs temporary status, and purpose before creating/overwriting.',
          };
        }
      }
    }
  }

  if (WRITE_TOOLS.has(lowerTool)) {
    for (const { value } of contentEntries) {
      for (const re of SECRET_VALUE_PATTERNS) {
        if (re.test(value)) {
          return {
            decision: 'deny',
            reason: 'Blocked by secrets guardrail: potential hardcoded API key or private key detected in file content.',
          };
        }
      }
      const targetPath = pathEntries[0] ? pathEntries[0].value : '';
      const isDocOrRule = /\.(md|txt)$/i.test(targetPath) || GUARD_CONFIG_PATH_RE.test(targetPath);
      if (!isDocOrRule && DB_DESTRUCTIVE_SQL_RE.test(value)) {
        return {
          decision: 'force_ask',
          reason: 'Database safety guardrail: destructive SQL statement detected in code/migration. Confirm with the user in Hinglish.',
        };
      }
    }
  }

  for (const { value: cmdText } of cmdEntries) {
    if (!cmdText.trim()) {
      continue;
    }

    const boundaryHit = checkCommandBoundary(cmdText, cwd, artifactDir);
    if (boundaryHit) {
      return boundaryHit;
    }

    if (isSecretFilePath(cmdText) || /(?:^|\s)\.env(?:\.[A-Za-z0-9_-]+)?(?:\s|$|["'])/i.test(cmdText)) {
      if (!SAFE_ENV_TEMPLATE_RE.test(cmdText)) {
        return {
          decision: 'deny',
          reason: 'Blocked by secrets guardrail: shell access to .env or credential/key files is forbidden.',
        };
      }
    }

    const gitHit = checkGitAndGh(cmdText);
    if (gitHit) {
      return gitHit;
    }

    if (DANGEROUS_SHELL_RE.test(cmdText)) {
      return {
        decision: 'deny',
        reason: 'Blocked by dangerous-shell guardrail: unsafe remote execution, system modification, or global install command is forbidden.',
      };
    }

    if (DELETE_CMD_RE.test(cmdText) || DELETE_INLINE_RE.test(cmdText)) {
      return {
        decision: 'deny',
        reason: 'Blocked by deletion guardrail: file/folder deletion commands require explicit user handling or permission.',
      };
    }

    if (
      DB_DESTRUCTIVE_SQL_RE.test(cmdText) ||
      DB_DESTRUCTIVE_CMD_RE.test(cmdText) ||
      DB_CLI_CLIENT_RE.test(cmdText)
    ) {
      return {
        decision: 'deny',
        reason: 'Blocked by database guardrail: direct DB access and destructive DB operations are forbidden without explicit user instruction.',
      };
    }

    if (GUARD_CONFIG_PATH_RE.test(cmdText) && (CREATE_CMD_RE.test(cmdText) || FILE_REDIRECT_RE.test(cmdText))) {
      return {
        decision: 'force_ask',
        reason: 'Anti-bypass guardrail: modifying hook/rule/guardrail files via shell requires explicit user approval.',
      };
    }

    if (CREATE_CMD_RE.test(cmdText) || FILE_REDIRECT_RE.test(cmdText)) {
      return {
        decision: 'force_ask',
        reason: 'File/folder creation guardrail: creating files or directories requires explicit user approval.',
      };
    }
  }

  return { decision: 'allow', reason: '' };
}

function respond(agent, result) {
  const { decision, reason } = result;
  switch (agent) {
    case 'antigravity':
      process.stdout.write(
        JSON.stringify(decision === 'allow' ? { decision: 'allow' } : { decision, reason })
      );
      process.exit(0);
      break;
    case 'claude':
      if (decision !== 'allow') {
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
      if (decision !== 'allow') {
        process.stderr.write(reason + '\n');
        process.exit(2);
      }
      process.exit(0);
      break;
    case 'gemini':
      process.stdout.write(
        JSON.stringify(
          decision === 'allow'
            ? { decision: 'allow' }
            : { decision: 'deny', reason, systemMessage: reason }
        )
      );
      process.exit(0);
      break;
    case 'cline':
      process.stdout.write(
        JSON.stringify(
          decision === 'allow'
            ? { cancel: false }
            : { cancel: true, errorMessage: reason }
        )
      );
      process.exit(0);
      break;
    default:
      if (decision !== 'allow') {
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
      process.stderr.write(`command-guard: invalid JSON input (${err.message})\n`);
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

module.exports = { evaluate, detectAgent, parseArgs, respond };
