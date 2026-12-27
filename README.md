# Alis Build opencode Plugin

**Security changes in 0.23.0.** Review the new defaults below when upgrading.
The sample pins this version. Remove any previous broad CLI permissions from
your host configuration if you want the plugin defaults to apply.

**Connect [opencode](https://opencode.ai) to Alis Build.**

Use this plugin to let opencode work with build environments, products, services,
builds, and deploys through the `alis` CLI — the opencode counterpart of the
[Alis Build Claude Code plugin](https://github.com/alis-build/claude-plugin).

## What You Get

- A standing Define → Build → Deploy primer injected by the plugin into the first
  message of every session, so the agent always knows the workflow, the skills
  contract (quiet, local-first discovery through `/discover` and ambient per-prompt
  suggestions; direct DBD commands run the CLI with no skill), and how to run the
  `alis` CLI. The primer is workspace-gated: sessions whose working directory sits
  inside an alis.build workspace get the full primer; outside a workspace, a machine
  with the `alis` CLI installed gets a compressed digest so wake-word skill routing
  keeps minimal context; a machine with neither gets nothing — zero tokens for
  unrelated projects. `ALIS_PRIMER=full|digest|off` overrides the gate
- Workspace service context: inside `~/alis.build/<org>/{build,define}/…` the plugin
  injects the package id and a pointer to the definitions ⇄ implementation counterpart
- `/discover` and `/capture` workflow commands: `/discover` probes the local catalogue
  first (`alis skills suggest --json`, ~40ms, no network), loads a registry skill only
  on a distinctive match, and stays silent otherwise (registry `search` is reserved for
  explicit "find me a skill" asks); `/capture` saves work just completed in the session
  as a reusable team skill
- Local wake phrases for “alis, …” and “capture this as a skill”. No prompt is
  sent to the CLI for suggestions by default. Set `ALIS_SUGGEST_ALWAYS=0` or
  `off` to disable these hints too. With `ALIS_SUGGEST_ALWAYS=1`, the plugin
  sends prompts, the session ID, permission mode and working directory to the
  CLI. Eligible prompt text goes to the Skill store, including in plan mode.
  Set this only in workspaces where that sharing is appropriate.
- Catalogue metadata refreshed quietly at plugin startup with `alis skills sync --cache-only`;
  the plugin never installs or prunes native user skills
- Automatic approval for help, version and documentation requests only.
  All other commands keep the normal host checks unless explicitly configured.
- An approval bridge for the alis CLI's own gates: auto-allowed `alis` commands are
  recorded at `~/.alis/agent-approval.json` (`permission_mode: "auto-allow"`) and the
  plugin exports `ALIS_OPENCODE=1` into every shell command, so the CLI can treat a
  plugin-approved command as a standing grant for non-production approvals. Production
  deploys are unaffected — the CLI always requires `--confirm-production` from a human

## How this maps from the Claude Code plugin

Shared Alis workflows use agent-specific mechanisms. Native session transfer is currently Claude-only.

| Claude Code plugin | opencode equivalent | Lives in |
| --- | --- | --- |
| `skills/discover` + `skills/capture` (description-triggered router skills) | `/discover` + `/capture` + `/handoff` commands (`command/*.md` or `command` config key) | this repo / config |
| `hooks/suggest-skills.sh` (`UserPromptSubmit` hook → `alis skills suggest`) | `chat.message` plugin hook appending an `<alis-skill-hint>` block | `src/index.ts` |
| `hooks/sync-skills.sh` (`SessionStart`, catalogue only) | detached plugin-startup refresh using `--cache-only` | `src/index.ts` |
| `context/dbd-primer.md` + `context/dbd-digest.md` via workspace-gated `load-primer.sh` (`SessionStart`) | gated `chat.message` plugin hook (primer and digest ship in the npm package) | `src/index.ts` |
| `allow-alis-cli.sh` (`PreToolUse` Bash hook) | `permission.ask` plugin hook (+ `"alis *": "ask"` config so it fires) | `src/index.ts` |
| `~/.alis/agent-approval.json` bridge | `tool.execute.before` (bash) + `shell.env` plugin hooks | `src/index.ts` |
| `inject-service-context.sh` (`SessionStart` hook) | `chat.message` plugin hook | `src/index.ts` |
| `.claude-plugin/marketplace.json` | npm package + config snippet | `package.json` |

> The commands ship as config plus markdown files rather than being registered by
> the plugin: opencode does have a `config` hook, but keeping the command text in
> your config (and in `command/*.md`) keeps it visible and editable, and this repo's
> contract is that the inline copies stay word-for-word identical to the files. The
> primer and the alis approval logic live entirely in the plugin — no manual file
> installs.

## Before You Start

You need:

- opencode installed
- The `alis` CLI installed, on your `PATH`, and signed in (`alis login`)
- An Alis Build account with access to the build environments and products you want to use

## Install

### 1. Add the config

Merge the contents of [`opencode.example.json`](./opencode.example.json) into your
opencode config — `~/.config/opencode/opencode.json` for a global install, or
`.opencode/opencode.json` (or `opencode.json` at the repo root) for a project install.

It wires up three things: the `@alis-build/opencode-plugin` npm plugin, the
`/discover` + `/capture` + `/handoff` commands, and the `"alis *": "ask"` bash permission that
routes `alis` commands through the plugin's strict approval hook. opencode installs
the npm plugin automatically with Bun on next start.

The primer ships inside the npm package and is injected by the plugin — there is no
separate primer install step, and primer updates arrive with plugin upgrades.

### 2. (Optional) Install the commands as files

The `command` block in the config defines `/discover`, `/capture`, and `/handoff` inline, so this
step is optional. If you prefer file-based commands, copy `command/discover.md` and
`command/capture.md` and `command/handoff.md` into `~/.config/opencode/command/` (global) or `.opencode/command/`
(project) and drop the `command` block from your config. The file and inline versions
must stay word-for-word identical — sync both when updating either.

### 3. Start opencode

```sh
opencode
```

## Use It

Ask opencode to use Alis Build:

```text
/discover
```

```text
alis, add tracing to my service
```

```text
capture this as a skill
```

```text
Use Alis Build to list the build environments I can access.
```

```text
Show recent builds for product os in build environment alis.
```

`/discover` runs the skill-discovery router explicitly; the per-prompt suggestions route
wake phrases like "alis, …" and "capture this as a skill" (the `/capture` flow)
automatically, from any directory.

### `alis` CLI auto-approval

Keep `"alis *": "ask"` in the host policy. The default allows only
`alis docs [topic ...]`, `alis help [topic ...]`, `alis version`, `alis --version`
and `alis --help`. A space-separated `ALIS_ALLOWED_SUBCMDS` list replaces those
defaults. Review all operations under each chosen subcommand before enabling it.
Production approvals, secret reveals and destructive block removal stay subject
to host checks. The plugin respects host denials.

### Development dependencies

OpenCode supplies the host. This package imports only the TypeScript type from
`@opencode-ai/plugin`. The peer is optional for consumers. CI uses the locked
development dependency and root-only npm overrides for patched versions of
cross-spawn, Effect, toml and Zod. These overrides do not update a separately
installed host. Check that SDK separately, especially on Windows. Remove the
overrides when upstream pins include the fixes. Run `npm ci --ignore-scripts`,
`npm audit`, `npm run typecheck` and `npm test` before releasing.

## Repository layout

```
opencode-plugin/
├── README.md
├── LICENSE
├── package.json            # @alis-build/opencode-plugin (npm)
├── tsconfig.json
├── opencode.example.json   # config snippet to merge into opencode.json
├── src/
│   └── index.ts            # plugin: primer + service context, per-prompt skill
│                           #   suggestions, alis approval hook, agent-approval
│                           #   bridge, shell env
├── instructions/
│   ├── dbd-primer.md       # DBD primer (workspace-gated injection; synced from claude-plugin)
│   └── dbd-digest.md       # compressed digest for CLI-only sessions outside a workspace
└── command/
    ├── discover.md
    └── capture.md
```

## Conversation reading and package setup

Read referenced conversations before proposing changes: use
`alis specialist get tickets/ID --json`, or find the title with
`alis specialist tickets --state all --json`. Use `alis packages install`
for private package setup during Build. Read command results and help in full.

If this guidance is absent after updating, confirm the Alis plugin is enabled
and restart the agent. The CLI alone does not activate the agent plugin.
For immediate guidance, read `alis docs specialist` and
`alis packages install --help`.

## Primer sync

`instructions/dbd-primer.md` and `instructions/dbd-digest.md` are synced from the
canonical primer and digest in the Alis Build Claude Code plugin
(`claude-plugin/plugins/alis-build/context/dbd-primer.md` and `dbd-digest.md`) —
baseline v0.23.0, with conversation and package guidance from v0.25.1. The local differences are coding agent adaptations
only: the Skills sections name this plugin's `/discover` / `/capture` commands, the
ambient per-prompt suggestions, and the `<alis-skill-hint>` block instead of Claude's
`alis:*` skills. Sync both bodies on each claude-plugin primer release.

## License

MIT © Alis Build

## Workstation handoff and Claude parity

Shared CLI guidance is synced with [Claude plugin v0.23.0](https://github.com/alis-build/claude-plugin/commit/2cb12b52d2d74c642f58ccd5bee58cd12b9dacfe):
standalone commands, environment discovery without variable values, asynchronous
operations, complete JSON results, logs/cancellation and pinned production approval.
Native hook payloads and permission mechanisms remain specific to this agent.

Handoff opens the continuation in herdr, grouped by dotted dimensions: space
`alis.os`, tab `cli.v1`, with a separate pane and paired build/Define worktrees
for each session. The independent progress window must report `safe_to_close`
before the laptop closes; a terminal being open is not agent acceptance.

OpenCode exports and imports native session history through its supported CLI
into a dedicated destination database. The default prompt is “Continue where
you left off.” The source plugin fences only the selected session, retaining
other sessions hosted by the same process.

Requires the matching CLI, workstation runtime and agent integration on both
machines, enrolled SSH and independent destination authentication. Use
`alis workstation handoff status <id> --watch --json`, `open <id>`, or `cancel <id>`.
Preserve exact Alis operation IDs and continue monitoring them rather than
restarting a Define, Build or Deploy. Original local files and history remain.
