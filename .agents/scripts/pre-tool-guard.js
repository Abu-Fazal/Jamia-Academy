#!/usr/bin/env node
/**
 * Unified PreToolUse / BeforeTool entry point running both frontend-guard and command-guard
 * in a single process across Antigravity, Claude Code, Qoder, Gemini CLI, and Cline.
 */

'use strict';

const frontendGuard = require('./frontend-guard');
const commandGuard = require('./command-guard');

function main() {
  const { agent: explicitAgent } = commandGuard.parseArgs(process.argv);
  let rawInput = '';

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    rawInput += chunk;
  });

  process.stdin.on('end', () => {
    let payload = {};
    try {
      payload = rawInput.trim() ? JSON.parse(rawInput) : {};
    } catch (err) {
      process.stderr.write(`pre-tool-guard: invalid JSON input (${err.message})\n`);
      commandGuard.respond(explicitAgent || 'antigravity', { decision: 'allow', reason: '' });
      return;
    }

    const agent = commandGuard.detectAgent(payload, explicitAgent);
    const feResult = frontendGuard.evaluate(payload);
    if (feResult.decision !== 'allow') {
      commandGuard.respond(agent, feResult);
      return;
    }

    commandGuard.respond(agent, commandGuard.evaluate(payload));
  });
}

main();
