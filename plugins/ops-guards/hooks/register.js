// ops-guards: two guards for sessions on this machine (job_1e4b82452fe0).
//
//   1. key redaction  secrets never reach the model, and key files are never read
//   2. command guard  no force push, no git clean -x, no recursive delete of a tree
//                     holding a node_modules junction
//
// No model calls. Each guard has a switch in the plugin's options (userConfig), default
// on. Turning one off, or all, is explained in README.md next to this plugin.
//
// A hooks module has to keep every `$` call visible to `claude plugin validate`, so each
// call is written in full and `$` is passed only to functions declared in this file. The
// decisions live in ./lib, which takes plain data and is tested with `node --test`.
import { analyzeCommand, JUNCTION_DENY } from './lib/guard.mjs'
import { isSecretPath, readsSecretFile, redactResult, SECRET_READ_DENY } from './lib/redact.mjs'

// The first node_modules link under a delete target, or null. The walk is junctions.mjs,
// so the target is an argument to node and never reparsed by a shell. A probe that
// fails throws, and the catch below refuses the delete.
async function findJunction($, target) {
  const run = await $.process.run(['node', $.plugin.root + '/hooks/junctions.mjs', target], { timeoutMs: 120_000 })
  if (run.exitCode !== 0) throw new Error('junctions.mjs failed: ' + (run.stderr || run.stdout))
  return JSON.parse(run.stdout.trim().split(/\r?\n/).pop()).link
}

const SHELL_TOOLS = ['Bash', 'PowerShell']

export function register(on, options) {
  const wants = (name) => !options || options[name] !== false

  on('tool.call', async ($, e, next) => {
    const isShell = SHELL_TOOLS.includes(e.tool)

    // 2. destructive commands
    if (wants('destructiveGuard') && isShell) {
      const cwd = await $.session.cwd()
      const verdict = analyzeCommand(e.command, cwd)
      if (verdict.deny) return { deny: verdict.deny }
      for (const target of verdict.probe ?? []) {
        const found = await findJunction($, target)
        if (found) return { deny: JUNCTION_DENY(target, found) }
      }
    }

    // 1a. key files are never read
    if (wants('redaction')) {
      const touchesKey =
        (isShell && readsSecretFile(e.command)) ||
        (e.tool === 'Read' && isSecretPath(e.file_path)) ||
        ((e.tool === 'Grep' || e.tool === 'Glob') && (isSecretPath(e.path) || isSecretPath(e.pattern)))
      if (touchesKey) return { deny: SECRET_READ_DENY }
    }

    const result = await next(e)

    // 1b. nothing secret in what Claude reads
    return wants('redaction') ? redactResult(result) : result
  }).catch(async ($, e, next) => {
    // Fail closed: a guard that broke must not let the call through unchecked.
    return { deny: 'ops-guards could not check this call (' + next.error.kind + '), so it was not run. Retry; if it persists, the human can disable the plugin in /plugin.' }
  })
}
