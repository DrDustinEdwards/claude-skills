# claude-skills

Version control for the Claude Code steering layer: candidate skills, commands and
the ops-guards plugin.

## These files are executed, not documented

Every file under `skills/` and `commands/` is loaded by Claude Code and acted on.
**A change here is a behavior change.** It is not a docs edit, it does not wait
for a deploy, and it takes effect in the next session that loads it. Review a
diff here the way you would review a diff to a hook or a CI config, because that
is the category it is in.

That is the whole reason the repo exists. Before it, these files lived only in
`~/.claude/` on one machine, with no history, no diff, and no way to tell when a
rule changed or who changed it.

## Layout

```
skills/<name>/SKILL.md        one skill per directory, loaded by name
skills/_candidates/<name>/    proposed skills, not loaded (see below)
commands/<name>.md            slash commands, invoked as /<name>
plugins/ops-guards/           the key redaction and command guard hooks
test/                         node --test, no network, no secrets
```

`~/.claude/skills` and `~/.claude/commands` are directory junctions onto this
repo, so Claude Code keeps finding them at the paths it expects while git holds
the history. Junctions are directory-only on Windows, which is why the whole
directory is linked rather than each file.

## The skill package format

A skill is a directory, and its `SKILL.md` frontmatter is the part a machine
reads. Three levels, and only the first is metadata:

**L1, the frontmatter.** Required on every skill and on every command:

| field | what it carries |
| --- | --- |
| `name` | the directory name, which is how the skill is loaded |
| `description` | what Claude Code matches when it decides to load the skill |
| `trigger` | a short condition a full-text match can hit |
| `namespaces` | the Capsid namespaces it applies to, or `["*"]` |
| `version` | semver |
| `status` | `candidate`, `live`, or `retired` |
| `source` | the attempt id or job id it came out of, or `human` |
| `termination` | how a run knows the skill finished |
| `interface` | `inputs` and `outputs`, so one skill can compose onto another |

`description` and `trigger` are not duplicates and neither one replaces the
other. `description` is prose aimed at the loader's judgement; `trigger` is a
condition aimed at an index. A skill with a good description and no trigger is
findable only by the model that already has it in context.

`termination` is the field that is easy to leave vague and worth not leaving
vague. A skill with no stated end condition is one a run finishes by running out
of things to try, which is not the same as finishing.

**L2, the body.** The instructions themselves, below the frontmatter.

**L3, `checks/` and `scripts/`.** Optional. A skill that needs to execute
something to prove it worked puts it here rather than in the prose.

### The validator

`scripts/validate-skills.mjs` refuses any skill missing an L1 field, and it runs
in CI, so a skill that does not carry its metadata cannot merge. It applies to
`skills/_candidates/` on exactly the same terms: a candidate that skips the
format is not a candidate, it is a file.

## Candidate skills, and how status changes

`skills/_candidates/<name>/` holds skills a driver proposed from one run's
evidence. Nothing there is loaded: Claude Code registers `SKILL.md` one level
below `skills/`, and a candidate sits two levels below, so the loader walks past
it. That is the safety property the directory exists for, and
`skills/_candidates/README.md` has the full contract.

**Status changes only by pull request, and only on evidence recorded in Capsid.**
Promotion moves the directory to `skills/<name>/` and sets `status: live` in the
same commit. Retirement sets `status: retired` in place and deletes nothing.
Neither one is something a session does to its own working copy on the strength
of the skill having worked once: the evidence is recorded in Capsid, a pull
request cites it, a human merges it.

## Where the other skills are

Skills are uploaded to the Claude account, which syncs them to every machine and
every cloud session. The review that chose the vendor skills is in the Capsid
project files (skills/skills-full-review-2026-10-18.md). Copies here loaded beside
the account versions under the same names and went stale first.

## Running it

```
npm test              the full suite, no network
npm run validate      refuse any skill missing an L1 field
```
