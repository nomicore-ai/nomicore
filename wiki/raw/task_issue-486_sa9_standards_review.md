# Issue #486 — SA9 final standards review

> Dispatch: `sa-bdc06010-8703-467b-ba72-bd0ad4107d81`; role `mabf-sa9`; phase `standards-review`; iteration 0.
>
> Reviewed subject: **committed delivery diff** `c3ea4977ab5e05c7a501d36a794870a6ff7edebd..17b3237846853a965c2f12b04456477eb7dab91a` on `mabf/issue-486` (20 files). Source line references below denote commit `17b3237`, not an uncommitted working-tree variant.
>
> Method: read-only static review. I did **not** run tests, invoke pnpm, start services, modify code/tests/design inputs, dispatch another SA, commit, push, create a PR, or finalize. The only file written by this review is this artifact.

## 1. Verdict

**`reject`** — **0 BLOCKER / 1 MAJOR / 5 MINOR**.

The sole rejection reason is **SA9-M1**: the final production amendment after SA4/SA8 did not receive the unconditional final-diff conflict recheck required by SA8 B14. The substantive delivery otherwise satisfies the checked repository, public-surface, scope, version, and test-discipline rules. The MINORs do not independently block approval.

## 2. What I read and queried

| Input | What was actually read |
|---|---|
| Repository rules | Root `AGENTS.md`; `packages/doc-runtime/AGENTS.md`; the module's public-surface, detached-build/guarded-transaction, zero-write, and verification contracts |
| Upstream task and design | `wiki/raw/task_issue-486.md`; all 790 lines of `wiki/raw/task_issue-486_design.md`; `wiki/raw/task_issue-486_sa6_contract.md:373-552` (helper specification, acceptance mapping, runner and cleanup evidence) |
| Prior reviews / decisions | All of `task_issue-486_sa2_review.md`, `task_issue-486_sa3_impl.md` (including iteration 1), `task_issue-486_sa4_review.md`, `task_issue-486_conflict_report.md`, and `task_issue-486_relevant_decisions.md`; committed `task_issue-486_dispatch.md` |
| Shipped design record | `task_doc-runtime-materialize-root_design.md` decision table (`:38-51`), §4.3 (`:325-443`), §4.4 (`:445-506`), and R2.5 (`:1018-1060`) |
| Production source | Full committed `detached-build.ts`, `mutation-local.ts`, `carrier.ts`, and `materialize.ts`; all changed and dependent navigation/error regions of `mutation.ts`; `extract.ts:410-456`; `index.ts`; `fatal.ts`; committed diffs against `c3ea497` for all six source files |
| Tests and collection | Full new contract test and full new carrier-topology helper; the complete A-6 diff plus its instrumentation and modified success loop; root `vitest.config.ts`; `packages/doc-runtime/tsconfig.json` |
| Commit / release hygiene | Explicit-SHA `name-status`, `numstat`, `raw`, `diff --check`, forbidden-path diff, package-version diff, commit message/parent, branch tracking, remote containment, and `git ls-remote --heads origin mabf/issue-486`; `workspace:*` consumer declarations |
| Issue registration | The committed round-start dispatch record states that REST `gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate` returned **`[]`** before this round. I independently re-read that REST collection during this review and read the single returned comment **id `7314137827`, `updated_at 2026-12-01T14:22:10Z`**, including all five residual registrations, the AC2 limitation, the parent-PR pointer correction, and the D-1 deviation. |

The worktree was initially clean. During the review the Controller added an uncommitted dispatch-log update; that file was not used as delivery source. All committed-code conclusions and line anchors above were checked against the explicit `c3ea497..17b3237` range.

## 3. Findings

### SA9-M1 — MAJOR — the post-gate production amendment lacks the mandatory B14 conflict recheck

**Evidence:**

1. SA8 made final-diff identity and post-gate amendment review binding: `wiki/raw/task_issue-486_conflict_report.md:130` says that the delivered production paths must be byte-identical to the reviewed diff and that **any** post-gate production change, expressly including an SA4-requested revision, requires restarting the implementation conflict review. `wiki/raw/task_issue-486_relevant_decisions.md:171` repeats the same unconditional binding. The conditional restart rule is reiterated at `task_issue-486_conflict_report.md:142`.
2. The recorded order is SA8 implementation review first and SA3 iteration 1 afterwards (`wiki/raw/task_issue-486_dispatch.md:58-59`). No later SA8 entry exists in the committed dispatch table.
3. That later SA3 iteration changed production source, not just prose: `wiki/raw/task_issue-486_sa3_impl.md:214-232` records SA4-m1 changing `navigateLiveForSet` to allocate and return `{ node: step.node }`. The delivered implementation is visible at `packages/doc-runtime/src/mutation.ts:549-558`. SA4 had reviewed the earlier shape (`task_issue-486_sa4_review.md:224`), so the delivered `mutation.ts` is not byte-identical to the diff on which SA8 returned `clear`.
4. `task_issue-486_sa3_impl.md:220-222` calls the amendment zero-decision-surface, but it records no post-amendment SA8 ruling; the existing `requiresConflictRecheck=false` in `task_issue-486_conflict_report.md:6` belongs to the earlier reviewed diff.

**Why this is MAJOR:** this is not an allegation that the small return-shape fix creates an ADR conflict. It is a missing mandatory gate for the exact production diff being delivered. B14 gives no “mechanical MINOR” exemption. The committed artifacts therefore cannot establish the required final conflict disposition.

**Required resolution:** run and record the implementation conflict review against the final committed production diff (including the final `mutation.ts` blob), then refresh the B14 disposition. A no-conflict result would close this finding without changing code. Producing such a post-iteration-1 SA8 artifact would also falsify the absence finding.

### SA9-m1 — MINOR — the shipped design still shows the superseded `navigateLiveForSet` return contract

`wiki/raw/task_issue-486_design.md:335-341` still says `{ node }` is returned merely to share `navigateSteps`' shape and shows `return navigateSteps(...)`, which returns a `LiveStep`. The delivered source now deliberately returns only `{ node: step.node }` and documents why the parent-position `live` is withheld (`packages/doc-runtime/src/mutation.ts:541-558`; implementation record `task_issue-486_sa3_impl.md:230`).

This is a documentation/source mismatch left by the SA4-m1 closure, not a runtime defect. Update the design pseudocode and docblock to the delivered `{ node: step.node }` contract.

### SA9-m2 — MINOR — `normalizeSite` accepts a kind pair that its docblock and design say it rejects

The allowed-pair list at `packages/doc-runtime/src/detached-build.ts:334-339` permits `(plain,array)` and says all other pairs throw `DerivedInvariantError`; `wiki/raw/task_issue-486_design.md:266-270` has the same closed list. The implementation groups `leaf` and `plain` together and accepts `value.kind === 'union'` for **both** (`detached-build.ts:361-369`), thereby also accepting `(plain,union)`.

SA4 already observed this exact extra acceptance as unreachable under `evaluate` (`task_issue-486_sa4_review.md:249`), so this is non-blocking. Nevertheless, the delivered docblock is falsified by the code. Narrow the union acceptance to `structure.kind === 'leaf'`, or explicitly register and document the additional defensive posture.

### SA9-m3 — MINOR — fallback loops silently skip missing union members instead of using the invariant sentinel

Both fallback loops use `if (member === undefined || memberValue === undefined) continue` (`packages/doc-runtime/src/detached-build.ts:251-255` and `:157-162`). In contrast, the shared `memberSite` helper correctly treats an absent member at a selected index as `DerivedInvariantError` (`:386-394`), and the shipped §4.4 fallback pseudocode calls `memberSite` rather than skipping (`wiki/raw/task_doc-runtime-materialize-root_design.md:462-469`).

A sparse or otherwise hand-built pair of equal-length member arrays passes the length check at `detached-build.ts:372-377`; in the no-legal-member fallback, these `continue` branches can then skip the defect. If every entry is skipped, `firstIssue!.message` (`:259` / `:166`) is a non-sentinel `TypeError`; if another member constructs, the malformed derivation can be accepted. That conflicts with the R2.5 statement that detectable two-tree divergence remains an invariant error (`task_doc-runtime-materialize-root_design.md:1029-1038`) and weakens the ROOT loop's no-skip intent (`detached-build.ts:157-159`).

This is MINOR because it requires malformed hand-built derived state and the fallback domain; no compliant `evaluate` result is implicated. Replace the skips with the same `memberSite`/sentinel path used by the specified algorithm.

### SA9-m4 — MINOR — the detached-builder header says all six caller files have zero diff

`packages/doc-runtime/src/detached-build.ts:109-112` says the unchanged `buildTopEntries` signature implies “六个调用方零 diff”. In the actual committed diff, caller files `materialize.ts` and `mutation.ts` are modified (for allowed comments/navigation work), even though all six **call expressions** remain unchanged.

SA8 already made this distinction explicitly at `wiki/raw/task_issue-486_conflict_report.md:49`, but the delivered header retains the overbroad wording. Change it to “六个调用行逐字不变” (or equivalent); do not claim caller-file zero diff.

### SA9-m5 — MINOR — §4.3's `rootEntries` pseudocode still implements only first-constructible selection

In `wiki/raw/task_doc-runtime-materialize-root_design.md:404-418`, the ROOT-union loop recursively tries members and returns the first `ok`; it contains no value tree, `pickUnionMember`, or value-legality branch. Nevertheless, the newly written line `:413` labels that return “首个按值合法成员胜” and mentions the fallback. The actual two-stage algorithm is correctly recorded in §4.4 and R2.5, but §4.3's local code/comment pair is internally inconsistent.

This was an intentional line-note-only write-back in the design specification and SA4 accepted that scope (`task_issue-486_sa4_review.md:250`), so it is not an acceptance blocker. As a lasting design record, however, mark the block as historical and point to R2.5, or update the pseudocode to show the value-driven branch before the legacy fallback loop.

## 4. Standards checks that passed

### 4.1 Repository and module contract

- **No new public API:** `packages/doc-runtime/src/index.ts` has zero committed diff and its complete export list (`index.ts:13-68`) contains none of `BuildSite`, `rootBuildSite`, `resolveBuildSite`, `childBuildSite`, `elementBuildSite`, or `navigateLiveForSet`. The new exports remain package-internal modules, consistent with the existing `@internal` pattern and `packages/doc-runtime/AGENTS.md:14`.
- **Detached lifecycle / zero-write:** new member selection and site walking occur during preparation (`detached-build.ts:178-260`, `:398-477`; `mutation-local.ts:295-317`, `:567-627`), before `transactGuarded` at `mutation.ts:154-182`. No live writable ROOT/prepared state is exposed.
- **Single source / parallel mechanisms:** production union choice is centralized in `pickUnionMember` (`detached-build.ts:396-404`) and shared by builder, ROOT builder, and walker. Navigation shares `navigateSteps` rather than acquiring a second navigation implementation (`mutation.ts:531-611`). The helper independently implements an acceptance oracle through public data/API, deliberately avoiding production-internal imports.
- **Error-class placement:** the implementation reuses `DerivedInvariantError` from `fatal.ts`; it introduces no new public error class, stable code, or `DOCRT-*` code. The D-1 plain-`Error` pre-check remains at `detached-build.ts:142-151`, before `normalizeSite`, preserving the registered E200/E206 channels.
- **Lifecycle symmetry:** no new listener, registry, background task, persistent resource, or start/stop ownership is introduced. Detached failures remain garbage-collectable and unintegrated.
- **Dead code:** the non-root `prepareCommit` branches remain only as the explicitly registered R-dead surface and receive minimal compilation adaptations (`mutation.ts:432-491`). The parity/walker fallbacks are deliberate registered defenses, not silently introduced replacement lifecycle machinery. SA9-m3 records their guard-quality issue.

### 4.2 D-1 deviation and registered follow-ups

- The delivered source implements exactly the registered order: resolve/unwrap the ROOT structure, reject non-map/non-union with the old plain error, then normalize (`detached-build.ts:142-151`). The same order and rationale appear in design §7.5 (`task_issue-486_design.md:300-308`) and R2.5 (`task_doc-runtime-materialize-root_design.md:1040-1042`). Legal map/union behavior remains value-driven.
- Registration comment `7314137827` states the same D-1 rationale and E200/E206 preservation. The source, design, R2.5 block, SA3 report, and comment are consistent.
- The comment's R-batch text matches design §13.3 (`task_issue-486_design.md:679-687`), including the isolated-proposed versus composed-boundary distinction and the single-operation-chain limitation. R-legacy, R-dead, R-absent-intermediate, and R-ctx likewise match the delivered design/implementation posture. The parent-PR correction correctly identifies materialize-root §4.4 as the content target while leaving the owner baseline unchanged. These are verified registrations, not reopened findings.

### 4.3 Test discipline and helper status

- The new contract asserts public results, extraction/read-back, update counts, bytes, and actual Yjs carrier instances (`issue-486-union-payload-driven-contract.test.ts:113-190` and its cases). It contains no source-file reads, source-grep assertions, `vi` mocks, or active `skip`/`only`/`todo`/`it.fails`.
- The modified A-6 diff is **+74/−0**: fixture/case additions plus the helper call at `issue-237-path-localized-validation-red.test.ts:645-649`. Its pre-existing pass-through instrumentation at `:56-97` is unchanged and does not replace the subject with a fake; the new helper's `applyMutationAtBoundary` call remains the real public VFSL implementation.
- `issue-486-carrier-topology-helper.ts:39-42` imports only `vitest`, `yjs`, and `@nomicore/vfsl`; there is no doc-runtime internal import. Its topology walk is an external behavioral oracle over public derived data and Yjs instances.
- The helper basename does not match root Vitest's collected `packages/*/test/**/*.test.ts` pattern (`vitest.config.ts:14-21`), so it is a helper, not a collected test file. It is still compiled because `packages/doc-runtime/tsconfig.json:3` includes `test/**/*.ts`.
- Active-pattern searches over all three delivered test files returned no `skip`/`only`/`todo`/`it.fails`; the two new files also returned no mock/process/source-read matches.

### 4.4 Commit, release, generated output, and scope hygiene

- The commit has parent exactly `c3ea497` and contains exactly **20 paths**: the 11 ALLOW implementation paths (six source files, package manifest, three test files, and the materialize design record) plus nine #486 pipeline/brief artifacts. No extra path is present.
- Zero committed diff was confirmed for `docs/adr/`, `packages/vfsl/**`, `src/index.ts`, `install-verify.ts`, `replace.ts`, `create-initial-document.ts`, `schema-replace.ts`, `fatal.ts`, `pnpm-lock.yaml`, and root `package.json`.
- `packages/doc-runtime/package.json:3` is exactly `0.3.2`; its committed diff is only `0.3.1 → 0.3.2`. Consumers remain `workspace:*` at `packages/namespace-runtime/package.json:22`, `packages/namespace-registry/package.json:25`, and `apps/yjs-server/package.json:20`.
- `git diff --check c3ea497..17b3237` returned no violations. The commit message uses `Refs #483`, not a closing keyword.
- No generated `dist`/domain output, lockfile regeneration, probe, `.mabf`, or marker file appears in the delivery. Repository glob checks found no `.mabf*` or doc-runtime probe leftover. No untracked delivery leftovers were present at the initial status check.
- No remote ref contained `17b3237`, `git ls-remote --heads origin mabf/issue-486` returned empty, and the local branch merely tracks the parent PR branch while ahead by one. Nothing was pushed by this review.

### 4.5 D6 comment/write-back quality

Apart from SA9-m4/m5:

- `extract.ts:439-444` now correctly distinguishes walk-side absent absorption from the historical terminal-live E205 route and records that route's closure.
- `carrier.ts:17-25` and `:38-40` consistently describe the same closure.
- `materialize.ts:25-27` accurately states first value-legal selection, declaration-order/fallback behavior, no cross-member retry, and first-real-issue retention.
- `detached-build.ts:28-35` accurately summarizes value-driven construction, the public VFSL legality oracle, no discriminator read, no cross-member retry, and invariant-error placement.
- Decision-table D5 (`task_doc-runtime-materialize-root_design.md:46`), §4.4 (`:447-506`), and R2.5 (`:1018-1060`) consistently record value-legality selection, declaration-order tie-break, parity fallback, no retry, lifecycle disposal, and zero ADR revision.

## 5. Final routing

**Reject for SA9-M1 only.** No code rollback is prescribed by that finding; the required closure is the final-diff SA8 conflict recheck mandated by B14. SA9-m1…m5 remain non-blocking cleanup items and do not independently prevent approval after the mandatory gate is satisfied.
