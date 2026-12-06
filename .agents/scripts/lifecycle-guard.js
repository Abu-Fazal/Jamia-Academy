#!/usr/bin/env node
/**
 * Shared Antigravity PostToolUse and Stop lifecycle hook.
 * - Tracks consecutive failing tool calls for anti-loop protection.
 * - Tracks backend edits vs state.md updates and reminds at Stop if state.md is stale.
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.resolve(REPO_ROOT, 'backend');
const STATE_FILE = path.resolve(REPO_ROOT, 'state.md');

function parseEvent(argv) {
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--event' && argv[i + 1]) {
      return argv[i + 1].toLowerCase();
    }
  }
  return 'post';
}

function getTrackerPath(convId) {
  const safeId = (convId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(os.tmpdir(), `jamia-academy-guard-${safeId}.json`);
}

function readTracker(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (_) {
    // Reset corrupt tracker.
  }
  return {
    lastFailureSig: '',
    consecutiveFailures: 0,
    backendModified: false,
    stateUpdated: false,
  };
}

function writeTracker(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
  } catch (_) {
    // Non-fatal if tmp write fails.
  }
}

function isSubPath(targetPath, parentDir) {
  const target = path.resolve(targetPath).toLowerCase();
  const parent = path.resolve(parentDir).toLowerCase();
  return target === parent || target.startsWith(parent + path.sep);
}

function handlePostToolUse(payload) {
  const trackerPath = getTrackerPath(payload.conversationId);
  const tracker = readTracker(trackerPath);

  const toolCall = payload.toolCall || {};
  const toolName = (toolCall.name || '').toLowerCase();
  const args = toolCall.args || {};
  const cwd = args.Cwd || args.cwd || payload.cwd || REPO_ROOT;

  if (payload.error) {
    const sig = crypto
      .createHash('sha256')
      .update(`${toolName}:${JSON.stringify(args)}`)
      .digest('hex');
    if (tracker.lastFailureSig === sig) {
      tracker.consecutiveFailures += 1;
    } else {
      tracker.lastFailureSig = sig;
      tracker.consecutiveFailures = 1;
    }
  } else {
    tracker.lastFailureSig = '';
    tracker.consecutiveFailures = 0;

    if (toolName === 'write_file' || toolName === 'edit_file') {
      const targetRaw = args.Path || args.path || args.file_path || '';
      if (targetRaw) {
        const resolved = path.resolve(cwd, targetRaw);
        if (isSubPath(resolved, BACKEND_DIR)) {
          tracker.backendModified = true;
        }
        if (resolved.toLowerCase() === STATE_FILE.toLowerCase()) {
          tracker.stateUpdated = true;
        }
      }
    }
  }

  writeTracker(trackerPath, tracker);
  process.stdout.write('{}');
}

function handleStop(payload) {
  if (payload.terminationReason !== 'NO_TOOL_CALL' || payload.continuationActive) {
    process.stdout.write(JSON.stringify({ decision: 'stop' }));
    return;
  }

  const trackerPath = getTrackerPath(payload.conversationId);
  const tracker = readTracker(trackerPath);

  if (tracker.backendModified && !tracker.stateUpdated) {
    process.stdout.write(
      JSON.stringify({
        decision: 'continue',
        reason:
          'Guardrail check: files in backend/ were modified during this turn, but state.md was not updated. ' +
          'Update state.md with what was completed, verification status, and the next chunk before finishing.',
      })
    );
    return;
  }

  if (tracker.backendModified && tracker.stateUpdated) {
    tracker.backendModified = false;
    tracker.stateUpdated = false;
    writeTracker(trackerPath, tracker);
  }

  process.stdout.write(JSON.stringify({ decision: 'stop' }));
}

function main() {
  const event = parseEvent(process.argv);
  let rawInput = '';

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    rawInput += chunk;
  });

  process.stdin.on('end', () => {
    let payload = {};
    try {
      payload = rawInput.trim() ? JSON.parse(rawInput) : {};
    } catch (_) {
      process.stdout.write(event === 'stop' ? JSON.stringify({ decision: 'stop' }) : '{}');
      return;
    }

    if (event === 'stop') {
      handleStop(payload);
    } else {
      handlePostToolUse(payload);
    }
  });
}

main();
