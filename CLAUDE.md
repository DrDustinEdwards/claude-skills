# CLAUDE.md - claude-skills

The Claude Code steering layer for Dustin's machine: candidate skills and the ops-guards plugin. Every file under `skills/`, `commands/` and `plugins/` is loaded and acted on, so a change here is a behavior change (README.md). Public repo.

## Rules

- Never commit a key or `.mcp.json`. Personal skills live on the Claude account, not here.
- Work in a worktree or a branch, never in the live clone that `~/.claude/skills` points at. Every change goes through a pull request.

## Commands

- `npm run validate` and `npm test`: what CI runs, with `claude plugin test` in `plugins/ops-guards`.
