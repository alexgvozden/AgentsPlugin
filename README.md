# AgentsPlugin

## Why

I built this for four reasons:

- **See clearly what will be built from the plan.** The plan is the only list.
  Each step's status is marked in the plan itself, so there is no second list
  to drift from it.
- **Design steps that use the best image models for UI.** `/ag:design` plans
  the pages and makes mockups with Gemini or OpenAI, so you review a design
  before any screen is built.
- **See progress during the build.** The progress band above the prompt and the
  Goal tasks pane show what is running, what is done and what is next.
- **Use fewer tokens without losing quality.** Function steps run on cheaper
  builders on Fireworks or OpenRouter, with light checks (the step's own tests, lint,
  screenshots). Planning, UI, copy and reviews stay on Opus.

## What this is

A private Claude Code plugin marketplace that packages the goal tooling so every
machine and project gets the same skills, launcher, progress bar and global rules.

Marketplace name: `agents-plugin`. It holds one plugin, **ag**, with ten
commands:

- `/ag:goal-prompt` — turns a plan into one `/goal`.
- `/ag:goal-prompt-haiku` — the same, with the clear coding steps built by Haiku
  on Claude.
- `/ag:goal-prompt-sonnet` — the same, with the clear coding steps built by
  Sonnet on Claude.
- `/ag:goal-prompt-3rdparty` — the same, with the function builders on a
  Fireworks or OpenRouter model. The plugin also holds the `ext-build` launcher and its
  default `ext-build.json`.
- `/ag:design` — plans a UI design and makes its images with Gemini or OpenAI.
- `/ag:reddit-product-ideas` — finds what a site's audience asks on Reddit and
  elsewhere and proposes improvements in an HTML report; config in the
  project's `.claude/product-ideas/`.
- `/ag:plan` — makes a new plan or updates one, on Fable 5.2 high when fable
  planning is on, else Opus 5.5 high; an update keeps the plan's goal setup.
  Each plan has its own folder, `plans/<yyyymmdd>-<slug>/`, with `plan.md` and the
  `plan.html` page you read, with comment boxes and Copy answer.
  Long jobs follow a batch and crawl checklist: raw data kept, resumable, early results.
- `/ag:fable-planning on|off` — per project, puts the planning in goal runs,
  `/ag:design` and `/ag:plan` on Fable 5.2 high instead of Opus 5.5 high. Off by default.
- `/ag:3rdparty-provider fireworks | openrouter [<provider,...>|cheapest|fastest|quickest-start|auto] | status`
  — picks the provider the `goal-prompt-3rdparty` builders run on, or shows it with
  its default model, routing and whether its key is set. On OpenRouter the second
  word pins which upstream provider serves the model (`openrouter deepinfra/fp8,deepseek`,
  `openrouter cheapest`, `openrouter auto`; see
  [choosing the upstream provider](#openrouter-choosing-the-upstream-provider)).
  Stored in `~/.claude/ext-build.json`.
- `/ag:refresh-tasks` — brings the plan's status marks and the progress file up to
  date when the tasks pane looks wrong, flat or behind.
- `/goal-progress` — the goal progress bar and the tasks pane.

## What you get

**Four goal skills.** `/ag:goal-prompt` turns a plan file into one ready-to-paste
`/goal` that carries out that plan, with light checks and printed evidence. You paste it
once: at a sign-off it asks you in the chat and goes on after your answer.
`/ag:goal-prompt-haiku` does the same, but well-described, clear coding steps are
built by Haiku subagents. `/ag:goal-prompt-sonnet` does the same with Sonnet
subagents. `/ag:goal-prompt-3rdparty` does the same, but the function builders
run on a Fireworks or OpenRouter model through `ext-build.ps1`. All four take
`[plan file or step range]`. [Which one to pick](#which-goal-skill-to-pick).
A Claude Code session opened before the install needs a restart to see them; type
`/ag:` to find them.

**The design skill.** `/ag:design` takes a plan path (with a line range or a
step, if you like) or a short description, and optionally `provider=gemini|openai`,
`count=<n>` (images per prompt, default 1) and `dry-run`. It writes one folder in
the project, `design/<yyyymmdd>-<slug>/`, meant to be committed so you can review it:

- `brief.md` — the input as given, and the plan lines it used;
- `design-plan.md` — pages, states, components, copy word for word, one image
  prompt per page or state, and the image commands it ran;
- `prompts/` — one prompt file per page or state;
- `images/` — the mockups, one folder per prompt;
- `review.md` — a short checklist for your notes;
- `review.html` — every image on one page, with the checklist as numbered
  questions. It opens in your browser; answer in the chat by number.

Images come from `plugins/ag/scripts/design-image.ps1`. With `dry-run`, or if you
choose to go on without a key, it writes the plan and records the commands instead
of making images. You can run `/ag:design` any time. A goal runs it first for a step that
adds a new page or screen, and skips it for a minor change to an existing one.

**The product-ideas skill.** `/ag:reddit-product-ideas` reads the project's
`.claude/product-ideas/` (`sources.json`, `codebook.json`, `project.md`; with none,
it drafts them from its templates and waits for your approval), fetches the posts
politely, tags them with the codebook, counts them, runs a click test on the site,
and writes `report.json` and `report.html` with a pick button on every proposal.
It proposes only; it changes nothing on the site.

**The ideas skills.** Ideas belong to the project, like its plans. `/ag:idea <your
words>` turns a rough idea into an entry in the `ideas/` folder at the project's root:
an id that carries a 4- or 5-letter project code (`AGPL-IDEA-003`), a title, a description, a first-look
SWOT and RAID, and a few questions. It opens `ideas/ideas.html#AGPL-IDEA-003` at that idea
and asks the main questions in the chat. `/ag:ideas` opens the whole list, filtered
by status and searchable; each idea links to its research page. `/ag:idea-research
AGPL-IDEA-003` does the deep research. It answers "should we do it?": how the idea brings
value, and what discovery finds. How to build it is left to `/ag:plan` after a go.
For an idea that builds on the project it covers the current state from the code,
the target and the gap between them; for something new it does full market research. Both include search demand and traffic
from DataForSEO (at most 8 calls, cost noted), what people say on Reddit and the web,
competitors with prices, and a sourced SWOT and RAID. The result is a fact-checked
page (`ideas/AGPL-IDEA-003-<slug>/research.html`) with a verdict and a Decide bar. On both
pages **Copy answer** gives lines such as `AGPL-IDEA-003 Q1 B` or `AGPL-IDEA-003 decision park:
why`; paste them in the chat to record them. The script is
`plugins/ag/scripts/ideas.mjs`; raw research data stays out of git.

**Missing keys are told to you.** Before it makes images, `/ag:design` checks the
image key (no API call; the key is never shown). If it is not set, you get the
`ag-key.ps1 set <provider>` line for your own terminal (see [Keys](#keys)) and choose:
set it and go on, or go on without images. The goal skills check the keys a goal
will use while they make it: the image key if the plan has a design step, and in
`/ag:goal-prompt-3rdparty` the key of the builder provider (Fireworks or OpenRouter). Without an image key you choose the
other image provider (if its key is set), the design plan without images, or no
design step; without the builder key, builders on Claude at Opus medium. The goal
carries your choice, so the run does not ask again.

**The ext-build launcher.** `plugins/ag/scripts/ext-build.ps1` runs one
headless builder on a Fireworks or OpenRouter model (`-Brief`, `-Cwd`, `-Step`, `-LogDir`). It
reads the user config `~/.claude/ext-build.json` first, then the plugin's
`ext-build.default.json`. `-SetKey` stores the API key (see [Keys](#keys)), `-Check` tests it,
`-DryRun` shows the command without calling. Exit 0 ok, 3 HANDOFF, 1 failed,
2 setup error.

**The progress band and the tasks pane.** The goal-progress mod shows one line per
running job above the prompt — a bar, the current step, and the jobs running now.
It reads the marks in the plan, the session's subagents, the launcher's own job,
and `.claude/goal-progress.json` in the project for the goal's status, notes, log
and other jobs (a deploy, a test suite). It moves within a second when the plan's
text changes, a subagent or a launcher run starts or ends, or the file is written.
`/goal-progress open` (or the `[ Tasks ▸ ]` button) opens the Goal tasks pane: the
goal, a line of counts by status (done, deployed, in progress, needs you, to
approve, waiting, not started), a "Needs you" card with what waits on you, a
"Running now" card, and the plan in three levels in plan order: phases (epics),
their steps (stories or tasks) and a step's parts (subtasks, `4.1a`, `4.1-ui`, or
headings one level deeper with their own `Status:` line). It reads `Status:` lines
in any common form (`Status: done`, `- **Status:** done`), ids such as `1.1`,
`fix 1`, `UXB1` or `5A.3` with a dot, colon or space after them, and tracker
tables; `running`, `built` or `released` read as in progress, done and deployed.

**Refresh tasks.** `/ag:refresh-tasks` shows the tree and what is out of date
(steps whose work is on main but still `todo`, phases finished but not closed,
flat or unknown entries in the progress file, stale running jobs), sets the
plan's status marks from git (status marks only, in one `plan: refresh status
marks` commit), and rewrites `.claude/goal-progress.json` in the nested form,
keeping a `.bak` copy. `/ag:refresh-tasks check` only reports.

**Fable planning.** `/ag:fable-planning on` writes `"fablePlanning": true` into
the project's `.claude/ag.json` (personal, not committed). Only the goal skills,
`/ag:design` and `/ag:plan` read it: a goal made while it is on sends its planning work (design
plans, splitting or re-planning a large step, a builder's design question, each
phase's plan) to the plugin's `ag:fable-planner` agent, pinned to Fable 5.2
(`claude-fable-5-2`) at high effort; with it off, `/ag:design` and `/ag:plan` use
`ag:opus-planner` (`claude-opus-5-5`, high). Callers pass no `model` parameter, so
the `fable` alias never picks another version. Ordinary chats, the goal's coordinating
session, building, UI parts, reviews and failed steps stay as they are. `off`
removes the key; `status` shows the state. A goal made before the change keeps what
its plan says; make the goal again to switch it. To run the coordinating session on
Fable too, type `/model claude-fable-5-2` before pasting the goal.

**Plans.** `/ag:plan <what the plan is for>` writes a new plan (phases, gates,
steps with files, acceptance and tests, each marked `todo`), ready for a goal
skill; it proposes `/ag:goal-prompt-3rdparty` first, with the other goal skills
as alternatives. Long jobs (crawling, API fetches, imports, backfills, model or LLM runs over many
items) follow one checklist, `plugins/ag/skills/plan/long-jobs.md`, used by
`/ag:plan`, the goal skills and both planner agents: fetching apart from
processing, with the raw data kept so a fix or a new algorithm reruns over it
without fetching again; a per-item work list, so a rerun resumes and redoes only
failed or outdated items; a 20 to 50 item sample checked before the full run,
then batches of 5 to 15 minutes that each print a line of results; retries, an
error budget that stops the job, polite rate-limited crawling, and the full run in
the background. No job runs over about 20 minutes without printed results. `/ag:plan <plan path> <what to add or change>` updates a plan in its own
format and tracking place, and never touches finished steps. In a plan set up by
a goal skill it keeps that skill's way of running: new steps get `todo` marks
where status already lives and the builder its rule 4 gives them (Opus, Haiku,
Sonnet or Fireworks, by the same tests), and rule 8 follows the current fable
planning setting. The planning runs on Fable 5.2 high with fable planning on,
else Opus 5.5 high, in a subagent if the session is on another model. Then paste
the same goal again, or run the goal skill again if its runner must change.

**Plan pages.** Each new plan gets a folder of its own, `plans/<yyyymmdd>-<slug>/`,
holding `plan.md` (the source the goal runs read and mark) and `plan.html`, the
page you read and answer in the browser. See [Plan pages](#plan-pages) for a guide.

**Global rules.** `rules/CLAUDE.global.md` holds the shared rules;
`~/.claude/CLAUDE.md` imports it from this checkout, so a plugin update cannot
change it.

## Which model does what

The global rules apply in every project. The goal skills follow them and add the
rows marked with the skill's name. Opus and Sonnet mean Opus 5.5 and Sonnet 5.5.

| Who or what | Model and effort | When |
| --- | --- | --- |
| Main thread: planning, architecture, product and design decisions, safety and money rules, briefs | Opus, high | Always (global rules) |
| Planning in a goal run, `/ag:design` or `/ag:plan` (design plans, splitting or re-planning a large step, a builder's design question, each phase's plan), with `/ag:fable-planning on` in the project | Fable 5.2, high | Only goals made in that project while it is on; ordinary chats and everything else in this table stay as they are |
| Development: a subagent that writes code by an agreed plan | Opus, medium | Global rules; `goal-prompt` function parts; `goal-prompt-haiku` steps not on Haiku; `goal-prompt-sonnet` steps not on Sonnet |
| Haiku builders (`goal-prompt-haiku`) | Haiku 5.5 | Well-described, clear coding steps: the plan names the files, the functions or behaviour and the checks; no open design question, UI design, security, money, personal data or shared-database migration. A handoff goes to a fresh Haiku builder; a failure goes to Opus high, never another Haiku try. Never copy |
| Sonnet builders (`goal-prompt-sonnet`) | Sonnet 5.5 | The same clear coding steps as the Haiku builders. A handoff goes to a fresh Sonnet builder; a failure goes to Opus high, never another Sonnet try. Never copy |
| UI part of a screen step: design, components, layout, screenshots | Opus, high | All four goal skills. The UI is built first; the function is wired in after, without changing the design |
| Design plan (`/ag:design`): pages, states, components, copy, image prompts | Opus, high | Every `/ag:design` run, and a goal's design step for a new page |
| Design images (`/ag:design`) | Gemini `gemini-3.1-flash-image` (default) or OpenAI `gpt-image-2` | Through `design-image.ps1`. Change either model in `~/.claude/design.json` |
| Function builders (`goal-prompt-3rdparty`) | Fireworks, default `accounts/fireworks/models/deepseek-v4p1-flash-1017`; or OpenRouter, default `deepseek/deepseek-v4.1-flash-1017` | Each function step, through `ext-build.ps1` as a background job. `/ag:3rdparty-provider` picks the provider; `model=<id>` or the provider's `defaultModel` in `~/.claude/ext-build.json` picks another model |
| Steps kept on Claude (`goal-prompt-3rdparty`) | Opus, medium | Steps that touch security, money, personal data or a shared-database migration, unless you move them |
| End-user copy (`goal-prompt-3rdparty`): UI text, emails, marketing pages, README and help | Opus, high | Never on Fireworks or OpenRouter |
| Technical copy (`goal-prompt-3rdparty`): developer docs, code comments, API docs, plan and brief text | Opus, medium | Never on Fireworks or OpenRouter |
| A failed step | Opus, high | A builder fails, cannot fix its tests in one more try, or raises a design question. A fresh subagent continues the same step from the first one's report; it is never restarted |
| Third-party builder that hands off (exit 3) | Fireworks or OpenRouter | A fresh builder on the same provider takes over from the handoff note |
| Third-party builder that fails (exit 1) | Opus, high | Never another third-party try |
| Reviews of a phase, branch or many files, or of security, money or personal data | Opus, high | At each phase close. A review of one small change may run at medium |
| Browser testing through Claude in Chrome | Sonnet | It reports what it saw; Opus judges and fixes. After two or three failed tries, the step moves to Opus |
| Mechanical work: running a test suite, merging lists | Sonnet | Where a project or skill allows it. When in doubt, take the higher level |

The skill writes these rules into each plan's "How this plan is run", so a run
keeps to them after the chat is gone.

## Benchmark

One real `/ag:goal-prompt-3rdparty` run on a web app in active development:
118 tasks, $319 so far. DeepSeek V4.1 Flash on Fireworks did a quarter of the
tasks for about 2% of the bill.

![26 finished coding tasks: DeepSeek's bill vs. Claude's](docs/benchmark/builder-cost.png)

DeepSeek's 26 coding tasks cost $5.10. The same tasks on Opus 5.5 medium would
have cost about $64.56, 13x more. Two DeepSeek steps then failed hand checks
and Opus redid them for $40.40, so the saving with fixes is about 30%.

![Who did the work, and who got paid](docs/benchmark/share.png)

Each bar is 100%: tasks, model calls, tokens and cost, split by who did them.

The full page has the token ratios, the real cost per million tokens, where the
money went, and the caveats: [docs/benchmark.md](docs/benchmark.md).

## How a goal works

### Which goal skill to pick

The four skills make the same kind of goal from the same plan. They differ only
in who builds the code:

- **`/ag:goal-prompt`** — everything on Claude; the builders run at Opus medium.
- **`/ag:goal-prompt-haiku`** — Haiku builders: Haiku builds the clear,
  well-described coding steps, Opus the rest. No extra key and no launcher.
- **`/ag:goal-prompt-sonnet`** — Sonnet builders: the same as the Haiku skill,
  with Sonnet in Haiku's place. No extra key and no launcher.
- **`/ag:goal-prompt-3rdparty`** — builders on Fireworks or OpenRouter
  (`/ag:3rdparty-provider`). Needs that provider's key and the `ext-build` launcher.

Planning, design, UI parts, copy, reviews and failed steps stay on Opus in all
four.

### The goal, made and run

**Made from a plan.** `/ag:goal-prompt PLAN.md` (or `/ag:goal-prompt-haiku`,
`/ag:goal-prompt-sonnet` or `/ag:goal-prompt-3rdparty`) reads the plan and asks
you one round of questions: how much to test during the build (light by default:
lint, typecheck, each step's own tests, screenshots), which screens to screenshot,
which outward actions it may take (paid APIs, production deploys, shared-database
migrations; the ones you leave out become "stop and tell me"), and git, if the
project rules don't say. The haiku skill shows which steps go to Haiku, the sonnet
skill which go to Sonnet, and you can move any of them. If the plan has steps that
touch security, money, personal data or a shared-database migration, the 3rdparty
skill also asks whether they stay on Claude. In the same round it checks the keys
the goal will use, as described under "Missing keys are told to you" above. Then
it writes into the plan, in one setup commit: a `Status:` line on each step (or
the plan's own tracker column), a mark on each phase, an empty "Where the run
stands" paragraph, and the section "How this plan is run" with the run's rules.
Last, it prints the runner: one `/goal` of at most 3,800 characters for you to
paste.

**Run step by step from the plan's marks.** The run starts from "Where the run
stands" and the first step whose mark is not `done`. For each step:

1. The main thread writes a brief of pointers: the step's line range in the plan,
   the range of "How this plan is run", and `path:lines` of the code to build on.
   It copies no text.
2. A fresh builder builds the step, in its own worktree when steps run side by
   side. It reads by range, writes only the tests the plan names, and runs lint,
   typecheck and those tests once.
3. The builder sets the step's `Status: done <date>` and commits, so the mark
   lands with the code.
4. The main thread lands it on `main`: rebase, lint, typecheck, the step's own
   tests, merge. Then it rewrites "Where the run stands".

Steps run side by side only when they touch different files. A large step is
split into two or three parts before it starts. A step that adds a screen is
built in two parts, the UI first and then the function; a new page first gets
`/ag:design`.

**Handoff and failure.** At about 100 tool calls (35 on a 200k context window) a
builder stops at a safe point, everything committed, and returns `HANDOFF` with a
note of at most 15 lines. A fresh builder of the same kind continues from that
note. A builder that cannot fix its tests in one more try, or hits a problem it
cannot solve, stops with the same note, and a fresh Opus high subagent continues
the same step in the same worktree. The step is never restarted, and no other
step starts in its place. If the Opus high subagent fails too, the step is marked
`blocked: <reason>`, and the run stops and tells you why.

**Phase close and the gate.** When every step of a phase is marked, the run runs
the whole test suite once (never as a gate), has the phase's diff reviewed at
Opus high, fixes the findings or defers them with a reason, and makes the release
if the plan has one. A phase without a sign-off is marked `done` and the run goes
on. A phase with one is marked `shown`; the run asks you to sign off in the chat,
waits for your answer and goes on. What it asks you to look at (screenshots,
design images, HTML pages, pages of the running app) opens in your browser on one
review page, numbered as the questions (see [Review pages](#review-pages)). It ends only when all is done, you answer
"pause" or decline the question, or a step is blocked; then paste the same
`/goal` again to go on. A declined question is a pause: the run does not ask it
again. So is a message asking it to wait in your own words ("I am adding a tag,
then I will ask you to continue"): the run writes your words into "Where the run
stands" and stops. After a compaction the run prints the plan's marks, "Where the
run stands" and the git log again, and its end condition counts only what was
printed after the summary, so it can still end.

**The band follows it all.** The goal writes `.claude/goal-progress.json` with its
status, note and log. The band reads the steps and their marks from the plan
itself, and adds the subagents and Fireworks or OpenRouter runs while they run, so a step shows
as done as soon as the plan's text says so.

### How the effort is chosen

The effort comes from written rules, in three layers:

- `rules/CLAUDE.global.md` sets them for every project: planning and decisions at
  Opus high, code written by an agreed plan at Opus medium, a step that fails or
  raises a design question raised to Opus high, reviews of a larger scope at high,
  browser testing at Sonnet. A project may add cheaper choices for mechanical
  work. When in doubt, the higher level. The file says these rules count as your
  instruction to set the model and effort on each subagent.
- The goal skills write the same rules into rule 8, "Model and effort", of each
  plan's "How this plan is run", with the skill's own rows added. A run reads them
  there, also after a compaction.
- The main thread starts each subagent with the model and effort the rule gives
  its kind of work. The table above is the result.

In `/ag:goal-prompt-haiku` the clear coding steps that would go to Opus medium go
to Haiku subagents instead; the main thread starts them like any subagent, with
`model: "haiku"`. A Haiku builder that hands off is followed by a fresh Haiku
builder; one that fails is followed by Opus high, never by another Haiku try.

`/ag:goal-prompt-sonnet` does the same with Sonnet subagents, started with
`model: "sonnet"`. A Sonnet builder that hands off is followed by a fresh Sonnet
builder; one that fails is followed by Opus high, never by another Sonnet try.

In `/ag:goal-prompt-3rdparty` the function work that would go to Opus medium goes
to Fireworks or OpenRouter instead, except the steps kept on Claude and all copy.
Such a builder is a separate Claude Code process, not a subagent: the launcher gives it
a model and no effort setting. A builder that hands off (exit 3) is followed by
a fresh builder on the same provider; one that fails (exit 1) is followed by
Opus high, never by another third-party try.

### How the cheaper Fireworks and OpenRouter models are called

```text
main thread (Opus)
  writes <run folder>/briefs/S3.md            (pointers only)
  starts ext-build.ps1 -Brief <brief> -Cwd <worktree> -Step S3 -LogDir <run folder>/logs
  │        as a background job
  │  reads ~/.claude/ext-build.json, else the plugin's ext-build.default.json
  │  reads the provider's key from the key store (Fireworks shown)
  ▼
claude -p   in the worktree, brief on stdin
  │  env of this process only:
  │    ANTHROPIC_BASE_URL = https://api.fireworks.ai/inference
  │    every model alias  = accounts/fireworks/models/deepseek-v4p1-flash-1017
  │  builds, tests, commits ("Built-by: fireworks/deepseek-v4p1-flash-1017")
  ▼
summary line, report (at most 20 lines), log path
logs/S3-<yyyyMMdd-HHmmss>.json, one line in logs/ext-runs.jsonl
exit 0 ok · 3 HANDOFF · 1 failed · 2 setup error
```

`ext-build.ps1` starts a headless Claude Code, `claude -p`, in the step's
worktree and sends it the brief on stdin. Claude Code does the work with its own
tools; only the model behind it changes. The launcher sets `ANTHROPIC_BASE_URL`
to the provider's Anthropic-compatible endpoint (`baseUrl`:
`https://api.fireworks.ai/inference` or `https://openrouter.ai/api`) and points `ANTHROPIC_MODEL`, the Opus,
Sonnet, Haiku and Fable aliases and the subagent model at the chosen model. It
removes inherited variables that would send the run elsewhere: a Claude login
token and the Bedrock, Vertex and Foundry switches.

**Fireworks or OpenRouter.** The builders run on one provider at a time:
Fireworks (the default) or OpenRouter. Pick it with `/ag:3rdparty-provider
fireworks` or `/ag:3rdparty-provider openrouter`; `/ag:3rdparty-provider` alone
(or `status`) shows the provider, its default model, the config file and whether
its key is set. The launcher reads the config on every run, so the choice applies
to the next builder, also in a goal that is already running, unless that goal
pins a model id of the other provider with `model=`. `ext-build.ps1 -Provider
openrouter` overrides the choice for one run. To use OpenRouter:

1. Set its key in your own terminal (never in the chat):
   `powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 set openrouter`
   (macOS and Linux: `pwsh -File ~/.claude/ag/ag-key.ps1 set openrouter`).
2. Run `/ag:3rdparty-provider openrouter`.

On OpenRouter the launcher sets `ANTHROPIC_BASE_URL` to
`https://openrouter.ai/api` and passes the key the same way. Its default model is
`deepseek/deepseek-v4.1-flash-1017` (DeepSeek V4.1 Flash, $0.02 in and $0.108 out
per 1M tokens on OpenRouter). Its commits end with `Built-by: openrouter/<model>`,
and the progress band labels its runs `or:<model>` (Fireworks runs `fw:<model>`). To pin which
upstream provider serves the model, see
[OpenRouter: choosing the upstream provider](#openrouter-choosing-the-upstream-provider).

**Another model.** Add `model=<id>` to the skill (the goal passes it as `-Model`),
or set the provider's `defaultModel` in `~/.claude/ext-build.json`. On Fireworks
the default is `deepseek-v4p1-flash-1017` (DeepSeek V4.1 Flash 1017); a bare name
gets `accounts/fireworks/models/` in front (`modelPrefix`) and a name with a `/` is
used as is. On OpenRouter the id is used as is, for example
`model=deepseek/deepseek-v4-flash`. `ext-build.ps1 -Check <provider> -Model <id>`
tests the model with one short call.

**The config file.** `~/.claude/ext-build.json` is laid over the plugin's
`ext-build.default.json` key by key, so it only needs what you change:

```json
{
  "provider": "openrouter",
  "providers": {
    "fireworks":  { "defaultModel": "deepseek-v4p1-flash-1017" },
    "openrouter": {
      "defaultModel": "deepseek/deepseek-v4.1-flash-1017",
      "routing": { "only": ["wafer/mxfp4"] }
    }
  },
  "maxBudgetUsd": 25
}
```

Each provider entry may set `baseUrl`, `keyFile`, `defaultModel` and
`modelPrefix`, and the `openrouter` entry also `routing`; `permissionMode`, `maxBudgetUsd` and `claudePath` stay at the top.
An older flat file, with `baseUrl`, `keyFile`, `defaultModel` and `modelPrefix` at
the top, still works: those keys belong to the provider it names, else Fireworks.
`/ag:3rdparty-provider` moves them under `providers` the first time it changes
the file and keeps every other key.

**The key.** The launcher reads the provider's key from the key store (see
[Keys](#keys)) into the environment of the child process only. It is not passed as
an argument, written to a file or logged; `-DryRun` shows it as `***`. The
child's `ANTHROPIC_API_KEY` is empty.

**No subagents.** The builder runs with `--disallowedTools Agent`, so it cannot
start subagents, and with `--strict-mcp-config`, so it loads no MCP servers. It
runs with `--permission-mode bypassPermissions` (`permissionMode`). Its system
prompt gets the builder rules: do the step itself, read by range, hand off at
about 100 tool calls, report in at most 20 lines, and end each commit with
`Built-by: <provider>/<model>` (`fireworks` or `openrouter`) and no Co-Authored-By
line. `git log --grep "Built-by: fireworks"` (or `openrouter`) lists its work.

**The budget cap.** `--max-budget-usd` comes from `-MaxBudgetUsd`, else
`maxBudgetUsd` in the config: 25 in the default file, 3 if the config has none.
Claude Code prices the tokens at Anthropic's rates, far above the provider's bill,
so the cap only stops a runaway. The real cost is on the Fireworks or OpenRouter dashboard.

**The run log.** The full JSON output goes to `<LogDir>/<step>-<yyyyMMdd-HHmmss>.json`
(stderr beside it as `.err.txt`). Each run adds one line to
`<LogDir>/ext-runs.jsonl`: step, model, start and end, duration, exit code,
handoff, turns, token use, session id, log file and the cost Claude Code
reported. The session id lets `-Resume` continue that builder. The launcher's
stdout is the summary line (see [Examples](#examples)), the report and the log
path.

**Exit codes.**

- `0` ok.
- `3` HANDOFF: the report starts with `HANDOFF`; a fresh builder on the same provider continues.
- `1` failed: Claude Code exited with an error, reported one, or printed output
  that is not JSON; the step goes to Opus high.
- `2` setup error: a missing argument, config, key or `claude` executable; the
  run stops, sets its progress to `blocked` and tells you.

#### OpenRouter: choosing the upstream provider

OpenRouter passes each request to one of several upstream providers of the model.
They differ in price, speed and quantization (some serve fp4, a lossy 4-bit form),
and by default OpenRouter picks for you, request by request. A second word after
`openrouter` pins the choice for the builders:

| Command | What it does | Stored under `providers.openrouter` |
|---|---|---|
| `/ag:3rdparty-provider openrouter wafer/mxfp4` | Only that endpoint; no other provider, even when it is down | `"routing": { "only": ["wafer/mxfp4"] }` |
| `/ag:3rdparty-provider openrouter deepinfra/fp8,deepseek` | Only these; OpenRouter picks between them and moves to the other when one fails | `"routing": { "only": ["deepinfra/fp8", "deepseek"] }` |
| `/ag:3rdparty-provider openrouter cheapest` | Every provider, cheapest first | `"routing": { "sort": "price" }` |
| `/ag:3rdparty-provider openrouter fastest` | Every provider, highest throughput first | `"routing": { "sort": "throughput" }` |
| `/ag:3rdparty-provider openrouter quickest-start` | Every provider, lowest latency first | `"routing": { "sort": "latency" }` |
| `/ag:3rdparty-provider openrouter auto` | Removes the pin; OpenRouter picks again | no `routing` |
| `/ag:3rdparty-provider openrouter` | Switches to OpenRouter and keeps the pin as it is | unchanged |

`only` alone already rules out every other provider (checked live: an unknown slug
fails the request). The pin leaves out `allow_fallbacks: false` on purpose: without
`order` it keeps a request on the top-ranked provider only, so the second one in
your list could not take over.

In `~/.claude/ext-build.json` it looks like this:

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "routing": { "only": ["deepinfra/fp8", "deepseek"] }
    }
  }
}
```

A route goes only with `openrouter`; with `fireworks` or `status` the script stops
with exit 2. Switching to Fireworks keeps the OpenRouter pin for later, and status
names it. A slug is lower-case letters, digits, `-`, `_`, `.` and `/`: a provider
(`deepseek`, all its endpoints) or one endpoint of it (`deepinfra/fp8`).

**How it works.** `routing` is OpenRouter's `provider` routing object. On an
OpenRouter run `ext-build.ps1` sets `CLAUDE_CODE_EXTRA_BODY={"provider":<routing>}`
in the builder's environment only, and Claude Code merges it into every request
body. Your own Claude Code sessions are not touched, and a `CLAUDE_CODE_EXTRA_BODY`
in your shell is never passed on to a builder. Don't set
`CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` for builders: Claude Code then drops the
extra body, so the pin would be ignored. With a pin the launcher removes an
inherited one from the builder's environment. `-DryRun` shows the variable and
`-Check` prints a `routing:` line; each run's line in `logs/ext-runs.jsonl` has a
`routing` field.

**Where to find the slugs.**

- `/ag:3rdparty-provider openrouter <slug>` checks each slug against the model's
  endpoints. An unknown one is still saved, with a warning that lists the valid tags
  for the model. If the list cannot be read (offline), it says the check was skipped.
- The public list, no key needed:
  `https://openrouter.ai/api/v1/models/<model id>/endpoints`, for example
  `https://openrouter.ai/api/v1/models/deepseek/deepseek-v4.1-flash-1017/endpoints`.
  The `tag` of each endpoint is its slug, and the list also shows its
  `quantization` and price.
- The model's page on openrouter.ai, on its "Providers" tab.

With an `only` pin, `/ag:3rdparty-provider` (status) prints each pinned endpoint's
price per 1M tokens in and out and its quantization.

**What to pick.** For code, two fp8 providers such as `deepinfra/fp8,deepseek` are
a good default: no lossy 4-bit weights, and the second takes over when the first is
down. Avoid fp4 endpoints for coding unless cost matters most. A pin has no
fallback beyond the providers you list, so a single pinned provider that is down or
rate-limited makes the build fail instead of moving to another provider. List two,
or use `cheapest` or `auto`, if that matters more to you than control.

**Checking it.** `powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 check openrouter`
(macOS and Linux: `pwsh -File ~/.claude/ag/ag-key.ps1 check openrouter`) makes one
short call through the route, at a tiny cost. OpenRouter's Activity page shows
which provider served each request.

## Examples

**Make a goal from a plan.** In Claude Code, in the project:

```text
/ag:goal-prompt-3rdparty PLAN.md
```

The skill reads the plan, adds a `Status:` line to each step and prints one
`/goal`. Paste that `/goal` to start the run. At a sign-off it asks
you in the chat and goes on; after a pause, paste the same `/goal` again. Add `model=<id>` to use another
model of the chosen provider for this plan.

**Design a new page.** In Claude Code, in the project:

```text
/ag:design PLAN.md S4 provider=openai
```

The skill plans the pages and states of step S4, writes one image prompt per page
or state, and makes the images with OpenAI. It prints the folder, for example
`design/20261106-billing-settings-page/`, and its files, and opens `review.html`
in your browser. Answer in the chat by number, or fill in `review.md`. Without an OpenAI key it gives you the `ag-key.ps1 set openai`
line to run in your own terminal; if you go on without the key, it makes no
images and records the commands. A short
description works too: `/ag:design a settings page with a plan picker and invoices`.

**The progress file.** The goal writes `.claude/goal-progress.json` when it starts
and keeps its status, notes and log up to date, in chat as in a `/goal` run. The
steps and their marks come from the plan, so nobody keeps them by hand; the file
holds only what the plan has no place for (a note, tokens, an engine), keyed by
the plan's ids and nested as the plan nests them.
[`docs/examples/goal-progress.json`](docs/examples/goal-progress.json) is a
made-up run: two phases, steps with `engine` labels, a build and a test job
running, and a short log. Copy it to `.claude/goal-progress.json` in any project
to see the band and the pane.

**A builder's report.** Each Fireworks or OpenRouter builder prints a summary line first, then
its report (at most 20 lines) and the path of its full log:

```text
ext-build: S1 · accounts/fireworks/models/deepseek-v4p1-flash-1017 · 15 turns · 412.3k in (380.1k cached) / 9.8k out · 6m10s · ok
```

## Plan pages

A plan is written in Markdown, because the goal runs read it and mark each step's
status in it. You read it as a web page: `/ag:plan` makes `plan.html` from
`plan.md` after every change and opens it in your browser. You never edit the page;
change the plan by answering on it, or by asking `/ag:plan` for a change.

![A plan page: contents list, folding parts, phases and steps](docs/images/plan-page.png)

### Where plans live

```text
plans/
  20261115-saved-searches/
    plan.md        the plan: goal, design, phases, steps, questions, feedback
    plan.html      made from plan.md; open it in the browser
    ...            files that belong to this plan alone (notes, data, images)
```

A project that already keeps plans in `.planning/` or `docs/plans/` gets the
folders there. A plan written before 1.12.0 as a loose file moves into a folder
of its own the next time `/ag:plan` updates it.
[`plugins/ag/skills/plan/plan.example.md`](plugins/ag/skills/plan/plan.example.md)
is a short, complete example.

### Reading a plan

- **Contents.** On a wide screen the list stays at the side and marks where you
  are; on a phone it sits closed at the top. The dots show each phase's and
  step's status.
- **Open and close.** Every part folds. **Open all** and **Close all** sit at the
  top, and the page remembers what you opened. Done parts start closed, and so do
  the steps of a plan with more than 15 of them, so a long plan opens as an outline.
- **Search.** "Find in the plan" dims what does not match and opens what does.
- **Links.** `plan.html#r-1.2` opens straight at step 1.2 (`#r-P1` a phase,
  `#r-Q1` a question); `plan-page.mjs open <plan.md> --id 1.2` does the same.

### The solution design

A feature plan carries a **Solution design** before its phases, with the parts
it needs: **Architecture** (the pieces and how they talk), **High-level design**
(data, API, the main flows), **Screens (UX and UI)** (with the `/ag:design`
images) and **Technical implementation** (approach, risks, limits). Each step
names the parts it builds on, in a `Design:` line.

![Solution design: an architecture flowchart and a sequence diagram](docs/images/plan-design.png)

Diagrams are written as ` ```mermaid ` blocks in `plan.md` and drawn on the page
as pictures, with no outside script, so the page works offline:

- **Flowcharts** (`flowchart` or `graph`, any direction): shapes such as
  `[box]`, `(round)`, `{choice}` and `[(database)]`, labelled arrows
  (`-->|GET /api|`), and `subgraph` groups shown in a tint.
- **Sequence diagrams**: participants and actors, messages and replies, notes,
  and `loop`, `alt`/`else`, `opt` and `par` blocks.
- **Anything else** (pie, gantt, class diagrams…) shows its source as text.
  Every diagram has a **Diagram source** fold under it.

An image on a line of its own, `![Search page, desktop](../../design/…/search.png)`,
shows as a picture with its caption. On a phone, a wide diagram scrolls sideways.

<img src="docs/images/plan-phone.png" alt="A plan page on a phone, at the architecture diagram" width="300">

Write the design headings in words: a heading made only of capitals and digits
("UX", "API") is read as a step id.

### Answering on the page

- Each question has its options as buttons; the recommended option is what the
  plan does if you say nothing. There is a box for a note or your own answer.
- Each section, phase and step has a **Comment on …** box.
- In **Your call on this plan**, the whole plan gets **Looks good** or **Needs
  changes**, with a note.

The bar at the bottom collects your answers as lines; **Copy answer** puts them on
the clipboard:

![Answers collected in the bar at the bottom of a plan page](docs/images/plan-answered.png)

```text
Plan: plans/20261115-saved-searches/plan.md
PLAN ok
Q1 A
1.2: Also return 404 for another user's id
```

Paste them into the chat (on their own, or after `/ag:plan`). They are recorded
in `plan.md`: an answer goes under its question, and everything else becomes a
dated line in the plan's **Feedback** section marked `— open`. Then the plan is
changed to match, each line is closed with `— done` or `— no change` and a word on
why, and the page is made again. The Feedback list starts open while any line is
still open. What you typed stays in the browser, so a reload keeps it; **Clear**
empties it.

The planner asks the questions that have options in the chat too, in rounds of
up to four, so a plan can ask as many as it needs.

### The script

`/ag:plan` runs [`plugins/ag/scripts/plan-page.mjs`](plugins/ag/scripts/plan-page.mjs)
for you; you can also run it yourself:

```sh
node plugins/ag/scripts/plan-page.mjs folder saved searches          # prints plans/<today>-saved-searches/plan.md
node plugins/ag/scripts/plan-page.mjs render plans/…/plan.md --strict  # checks the plan and writes plan.html
node plugins/ag/scripts/plan-page.mjs open plans/…/plan.md --id Q1     # opens the page at a step, phase or question
node plugins/ag/scripts/plan-page.mjs record plans/…/plan.md --from answers.txt  # records pasted answer lines
node plugins/ag/scripts/plan-page.mjs refs plans/…/plan.md             # lists the refs the page uses
```

`render --strict` exits 1 when the plan has something to fix: a step with no
status mark, a question with no id or no default, or two headings with the same
name. Without it, it warns and writes the page anyway.

## Review pages

Claude Code shows an image or an HTML file in the chat as a path or an `[image]`
line you cannot click open. So whatever you are asked to look at goes on one
page in your browser: the goal runs do it at a gate, after a fix and when a
UI part has built or changed a screen, `/ag:design` does it for its images,
and the global rules (`rules/CLAUDE.global.md`, "Previews and reviews") ask
every chat to do it, frontend work included: screenshots of the built page
plus the running app's URL, before you are asked to review it.

![A review page: desktop and phone side by side](docs/review-samples/screens/responsive.png)

Every page is built from one template,
[`plugins/ag/templates/review/review.html`](plugins/ag/templates/review/review.html):

- items stacked full width, with no scroll boxes inside the cards;
- a full-screen image viewer with Fit, Width and 100%, drag to move, and ← → between images;
- desktop and phone screenshots side by side, the phone in a phone frame, with an All, Desktop and Phone filter;
- before and after, as a slider or side by side;
- pick-one options with pros, cons and a Recommended badge;
- wording tables (where, was, now);
- links, and an "Open the app" button;
- light and dark mode, following your system.

You answer on the page. Click **✓ Looks good** or **✎ Change** on each item, pick
an option, and add a note where you want one. The bar at the bottom collects your
answers as numbered lines. **Copy answer** puts them on the clipboard; paste them
in the chat:

![Answers picked on a review page](docs/review-samples/screens/choice-answered.png)

![Copy answer: the lines go to the clipboard](docs/review-samples/screens/copied.png)

```text
1 A: a bit more contrast on the button
2 Yes
3: the warm orange for the "Review" button
```

Each line reads `n ok`, `n: note`, or `n B` (an option or a yes/no), with an
optional `: note` after it. You can still just type "1 ok, 2: the heading is too
long" in the chat. Answers stay in the browser (localStorage), so a reload keeps
them.

You can also speak your notes. Click into a text field and press the microphone in
it, or Alt+M; the words show as you speak, and it goes on while you scroll or look
at a picture. Press it again to stop. It uses the browser's own speech recognition,
so it works in Chrome, Edge and Safari and may send the sound to the browser
maker's speech service. It asks for the microphone once: pages open at a lasting
address on your computer (`http://localhost:47610/...`, from
`plugins/ag/scripts/open-page.mjs`), because a browser forgets a permission given
to a file. Plan, ideas and research pages and
every page with the comment kit have it too. For any other page:
`node plugins/ag/scripts/dictation.mjs <page.html>`.

| Before and after | The image viewer |
| --- | --- |
| ![Before and after slider](docs/review-samples/screens/compare.png) | ![Full-screen image viewer](docs/review-samples/screens/viewer.png) |

On a phone:

<img src="docs/review-samples/screens/on-phone.png" alt="The review page at 390 wide" width="300">

The samples in [`docs/review-samples/`](docs/review-samples/) are working pages,
built from a made-up app with `node docs/review-samples/build-samples.mjs`:

- `desktop.html`: desktop only, with a wide and a very tall screenshot;
- `responsive.html`: desktop and phone;
- `compare.html`: before and after, plus a wording table;
- `choice.html`: pick one of three directions;
- `index.html`: links to the four samples above.

Serve the folder (`python -m http.server` inside it) or open the files directly.

### Making a page

```sh
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME/.claude/ag/review-page.ps1 -Title "Fix 14" "docs/review/fix14-hub-1440.png|Jobs hub, 1440" "docs/review/fix14-company-390.png|Company page, 390"
```

(macOS and Linux: `pwsh -File ~/.claude/ag/review-page.ps1 ...`.) Each item is an
image, an HTML file or a URL, with an optional `|caption`. An image under 600
pixels wide goes in a phone frame. `-Spec <file.json>` gives the rest:

- a summary, notes and the app's URL;
- for each item: what to look at, desktop and phone shots, before and after, options, a wording table and links;
- numbered questions, free text or with options and a recommended one.

```json
{ "title": "Fix 14: jobs hub", "project": "Shop",
  "summary": "What changed, in two lines.", "notes": ["Desktop 1440", "Phone 390"],
  "app": "http://localhost:3000/jobs",
  "items": [
    { "title": "Jobs hub", "tags": ["Step 3.2"], "look": ["The H1", "The filter row"],
      "shots": [ { "src": "docs/review/hub-1440.png", "device": "desktop", "label": "1440x900" },
                 { "src": "docs/review/hub-390.png",  "device": "phone",   "label": "390x844" } ] },
    { "title": "Error box", "compare": { "before": { "src": "old.png", "label": "today" },
                                         "after":  { "src": "new.png", "label": "Fix 14" } } },
    { "title": "New wording", "copy": [ { "where": "Error title", "before": "ERR 12", "after": "Could not import" } ] } ],
  "questions": [ { "q": "Keep the banner?", "options": ["Yes", "No"], "recommended": "Yes" },
                 "Anything else?" ] }
```

The header of `plugins/ag/scripts/review-page.ps1` lists every field. The older
simple specs (`path`, `url`, `caption`, `look`, `intro`) still work.

- **Where the page goes.** It is written to the system temp folder (`ag-review/`),
  so `git status` stays clean. `-Out` puts it elsewhere.
- **Images.** They are embedded, so the page stands alone and opens on a phone.
  `-Link` links them by a relative path instead.
- **Opening.** HTML files and URLs given as items also open in their own tabs.
  `-NoOpen` writes the page without opening anything.

`~/.claude/ag/review-page.ps1` is a small entry point that `scripts/install.ps1`
writes next to `ag-key.ps1`. It runs the newest installed `ag` that has the
script, or this checkout. Run `scripts/install.ps1` once after updating so that
the entry point exists.

## Screenshots

These are drawn from the example file by the mod's own code: its band, its pane
and its `/goal-progress` command, run under `claude plugin test` and laid out as
a terminal would. To draw them again, run `node docs/render-screenshots.mjs`.

## Tests

Run both before a release:

```sh
claude plugin test plugins/ag          # the band and pane model (hooks/*.test.ts)
node --test plugins/ag/tests/skills.test.mjs   # the goal skills' runner text
node --test plugins/ag/tests/ideas.test.mjs    # the ideas script and skills
node --test plugins/ag/tests/comment-kit.test.mjs   # one copy bar per page, and dictation (headless Chrome or Edge; skipped without)
node --test plugins/ag/tests/open-page.test.mjs     # pages at an address on this computer, and nothing else given out
```

Each script under `plugins/ag/scripts/` with a `.test.ps1` beside it has its own
self-test, for example:

```sh
powershell -NoProfile -ExecutionPolicy Bypass -File plugins/ag/scripts/review-page.test.ps1
```

`claude plugin test` loads only code, with no file system, so the checks on the
goal skills' text run under Node. They check that each runner fits 3,800
characters, that its "met when" names every way a run can end (all done, a pause
answered, a question declined with no text, a pause in your own words, blocked),
that no item needs evidence printed before a compaction's summary, that a declined
question is never asked again, and that no runner ends the turn to wait.

![The progress band](docs/images/goal-progress-band.svg)

The band above the prompt: the bar, the job running now with its model, and the
Tasks button.

![The Goal tasks pane](docs/images/goal-tasks-pane.svg)

The Goal tasks pane: what is running, the latest updates, and each phase with its
steps, models and tokens.

![The /goal-progress output](docs/images/goal-progress-command.svg)

The `/goal-progress` output: every task and step as a plain list.

## Install

```sh
claude plugin marketplace add alexgvozden/AgentsPlugin
claude plugin install ag@agents-plugin
```

Or run `scripts/install.ps1` from this checkout. It installs `ag`, or updates it
when it is already installed. It also removes the older separate plugins
(`goal-prompt`, `goal-prompt-3rdparty`, `goal-progress`), so the progress bar
never loads twice.

A Claude Code session opened before the install needs a restart to see the
commands.

Update later with:

```sh
claude plugin update ag@agents-plugin
```

Auto-update is off until it is turned on in `/plugin` → Marketplaces.

What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## Keys

Four providers need an API key:

- **Fireworks** or **OpenRouter** — for the builders of `/ag:goal-prompt-3rdparty`
  (`ext-build.ps1`). You need only the one `/ag:3rdparty-provider` picks;
  Fireworks is the default.
- **Gemini** and **OpenAI** — for the images of `/ag:design` (`design-image.ps1`).
  You need only the one you use; Gemini is the default.

Set each key once per machine, in your own terminal. The script asks for the
key; type or paste it there. **Never paste a key into a Claude chat.**

`-Check` works differently in each script:

- `design-image.ps1 -Check gemini` or `-Check openai` makes one small, paid image call.
- `ext-build.ps1 -Check fireworks` or `-Check openrouter` makes one call to that
  provider, about $0.01 or less. `-Check` alone checks the configured provider.
- `ext-build.ps1 -Check gemini` or `-Check openai` only checks that the key is set.

The key commands go through one small script, `~/.claude/ag/ag-key.ps1`.
`scripts/install.ps1` writes it. Once it has run, the commands below work from
any folder. The script runs the newest installed `ag`, or this checkout if `ag`
is not installed.

It takes `set`, `check` or `where`, then `fireworks`, `openrouter`, `gemini` or `openai`:

- `set` asks for the key and stores it.
- `check fireworks` and `check openrouter` run `ext-build.ps1 -Check <provider>`. `check gemini` and
  `check openai` run `design-image.ps1 -Check`. The costs above apply.
- `where` shows where the key is kept and whether it is set. It never shows the key.

**Windows** (PowerShell, nothing extra to install):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 set fireworks
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 check fireworks
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 where fireworks
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 set openrouter
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 check openrouter
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 where openrouter
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 set gemini
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 check gemini
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 where gemini
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 set openai
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 check openai
powershell -NoProfile -ExecutionPolicy Bypass -File $HOME\.claude\ag\ag-key.ps1 where openai
```

**macOS and Linux.** The scripts need PowerShell 7 (`pwsh`). Install it once,
using Microsoft's guide for
[macOS](https://learn.microsoft.com/powershell/scripting/install/install-powershell-on-macos)
or [Linux](https://learn.microsoft.com/powershell/scripting/install/linux-overview).

```sh
pwsh -File ~/.claude/ag/ag-key.ps1 set fireworks
pwsh -File ~/.claude/ag/ag-key.ps1 check fireworks
pwsh -File ~/.claude/ag/ag-key.ps1 where fireworks
pwsh -File ~/.claude/ag/ag-key.ps1 set openrouter
pwsh -File ~/.claude/ag/ag-key.ps1 check openrouter
pwsh -File ~/.claude/ag/ag-key.ps1 where openrouter
pwsh -File ~/.claude/ag/ag-key.ps1 set gemini
pwsh -File ~/.claude/ag/ag-key.ps1 check gemini
pwsh -File ~/.claude/ag/ag-key.ps1 where gemini
pwsh -File ~/.claude/ag/ag-key.ps1 set openai
pwsh -File ~/.claude/ag/ag-key.ps1 check openai
pwsh -File ~/.claude/ag/ag-key.ps1 where openai
```

Where each OS keeps the key:

| OS | Store |
| --- | --- |
| Windows | `~/.claude/secrets/<provider>.key`, encrypted by DPAPI for your Windows user |
| macOS | The Keychain, service `ag-<provider>`, account your user name |
| Linux with `secret-tool` | The keyring, through `secret-tool`, service `ag-<provider>` |
| Linux without `secret-tool` | `~/.claude/secrets/<provider>.key`, readable only by you (mode 600), **not encrypted**. `-SetKey` warns you. Install `libsecret-tools` and run `-SetKey` again to use the keyring |

`<provider>` is `fireworks`, `openrouter`, `gemini` or `openai`. Keys are never printed, logged
or committed to this repo. The `.gitignore` keeps secrets, keys, logs and local
run state out.
