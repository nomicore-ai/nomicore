# SA9 Standards Review — issue #482 (delivery gate)

- Dispatch: `sa-73c71631-a7e5-4ae9-81c7-390935f86024`, role `mabf-sa9`, phase `standards-review`, iteration 0.
- Reviewed range: `6517fa4aa803d90badcf457b74caba719dc15689..0cdebe5de2cae2eb7b90e1229c914403e4c277b4`.
- Commit shape: `139e006164f84724b1bd93c60ec676185b4c001c` (implementation, tests, R2.4 write-back and fixed wiki/raw artifacts), followed by `0cdebe5de2cae2eb7b90e1229c914403e4c277b4` (Controller dispatch-log evidence only).
- Method: static review of the committed diff, source/tests, root and module AGENTS contracts, relevant ADRs, SA6/SA1/SA2/SA8/SA3/SA4 artifacts and Controller log; read-only git checks. Per dispatch, no tests or services were run and no reviewed file was changed.

## 1. Verdict

**approve** — 0 BLOCKER / 0 MAJOR / 4 MINOR.

The implementation stays within doc-runtime's ownership and the approved ALLOW scope; the public package surface and normative documents are unchanged; the patch version and lockfile treatment are correct; the tests use the real runner/public seam with falsifiable behavioral assertions; the R2.4 record is materially synchronized without rewriting historical review sections; and both commits are whitespace-clean and single-purpose. The second, dispatch-log-only commit is acceptable Controller process evidence, not an implementation change.

The MINOR items below are documentation/evidence precision and Host worktree-layout cleanup. None reveals a production-code, public-contract, test-oracle, or committed-scope defect requiring delivery rejection.

## 2. Findings

### S9-1 — MINOR — Gate-8 backfill and final reviewed-HEAD evidence remain unfinished

**Evidence**

- `wiki/raw/task_issue-482_design.md:781` requires the Controller to backfill the follow-up ticket number and issue-comment link into the implementation report.
- `wiki/raw/task_issue-482_sa3_impl.md:224-227` still contains `<待回填>` for both values, even though `wiki/raw/task_issue-482_dispatch.md:56-59` records completion as T1 `#483` and comment `7308451966`.
- `wiki/raw/task_issue-482_dispatch.md:65` describes the final SA9 subject as committed HEAD `139e006`; the actual committed review HEAD is `0cdebe5`, whose only change is the dispatch-log evidence itself.

The authoritative registration facts are therefore recoverable, but the committed evidence set is not fully closed or self-consistent at its designated backfill/final-review locations.

**Remediation**

Fill SA3 §9.4 with follow-up `#483` and the canonical `#482#issuecomment-7308451966` link (or add an explicit superseded-by-dispatch note at that backfill block), and append a Controller terminal entry naming the actual reviewed range `6517fa4..0cdebe5` and this SA9 dispatch id. Preserve historical review verdicts; do not silently rewrite their original findings.

### S9-2 — MINOR — The current R16 binding text retains the superseded E204 outcome

**Evidence**

- `wiki/raw/task_issue-482_relevant_decisions.md:135` says T1(C)'s subsequent nested write is `E204`.
- The final design correctly records `#482` behavior as S7 R-7 domain rejection 400, with E204 only for HEAD (`wiki/raw/task_issue-482_design.md:635-642`).
- The implementation-round conflict analysis agrees with that correction (`wiki/raw/task_issue-482_conflict_report.md:38,87`), and `_relevant_decisions.md:174` itself records RA11's stage-label correction.

Because `_relevant_decisions.md` presents §四/§六 as current implementation bindings, leaving the old outcome in R16 contradicts the final design and the same artifact's later correction.

**Remediation**

Add a current §六 corrigendum to R16 (or correct the current binding line) stating: subsequent nested write after #482 = S7 R-7 `ok:false`/400/zero writes; HEAD = E204. Keep the explicitly historical design-round sections unchanged.

### S9-3 — MINOR — Three source comments overstate or misstate behavior

**Evidence and required precision**

1. `packages/doc-runtime/src/mutation.ts:555-558,627` says inner `probeUnion` “恒不抛出” / “永不抛出”. It does not throw the no-match sentinel, but `resolve`/`walk` non-sentinel exceptions still propagate, as the final design correctly states.
2. `packages/doc-runtime/src/extract.ts:204,211-212` maps `mergeUnionViews` throws directly to E100 without qualification. E100 is correct at the public `extractYjsSnapshot` boundary; internal S5/`matchesView` calls route unexpected errors to E205, and post-write verification routes them to E201-D.
3. `packages/doc-runtime/src/extract.ts:300-305` still says `read.ts` consumes the local `makeRefResolver`; current consumers use `./resolve.js`, and this local resolver is used by `extract.ts` itself. This is pre-existing drift, not a new public export.

These were also identified non-blockingly by SA4/SA8 (O-2/O-3/RA12); they do not describe the actual guard behavior safely enough to be left indefinitely.

**Remediation**

On the next authorized touch of these files, change (1) to “does not throw the no-match sentinel; non-sentinel `resolve`/`walk` errors propagate”, qualify (2) with the public/internal/verify routes, and replace (3) with the actual local use plus the shared `./resolve.js` implementation. No runtime or export change is needed.

### S9-4 — MINOR — The assigned checkout is a sibling worktree, contrary to the repository-local convention

**Evidence**

- Root `AGENTS.md:45-47` and `.agents/WORKTREES.md:3-15` require routine worktrees under repository-local `.worktrees/` and forbid sibling worktrees.
- `git rev-parse` identifies the common repository as `/home/wangjian/nomicore/.git`, while this checkout is `/home/wangjian/nomicore-fix-issue-482`, a sibling of `/home/wangjian/nomicore`.
- The temporary base comparison did use `.worktrees/base-6517fa4` and was removed; `.gitignore` contains `.worktrees/`; `git worktree list` shows only the main checkout and this assigned checkout.

This is Host provisioning rather than content introduced by either reviewed commit, so it is recorded as a non-blocking process deviation rather than a defect in the delivery diff.

**Remediation**

For future routine task provisioning, place the checkout at a path such as `/home/wangjian/nomicore/.worktrees/issue-482`. If this fixed Host-provided location is an intentional harness exception, record that exception explicitly in Controller evidence. Do not relocate the checkout as part of this review.

## 3. Standards checks that pass

| Area | Evidence | Result |
|---|---|---|
| Reviewed ancestry and scope | Both parent links verified: `139e006^ = 6517fa4`, `0cdebe5^ = 139e006`; exactly 18 files in the delivery diff; branch is two commits ahead of the declared base. | Pass |
| Module responsibility | Union extraction/deep merge is private to `extract.ts`; navigation selection remains in `mutation.ts`; pipeline-position domain conversion is in `mutation-local.ts`; VFSL value semantics and namespace-runtime write-slot mapping are untouched. | Pass |
| Public surface | `packages/doc-runtime/src/index.ts` has zero diff. `UnionViewMismatchError` is only a module-internal cross-file export and is not re-exported publicly; no public signature/result shape/stable code was added. | Pass |
| Lifecycle/failure discipline | The sentinel is thrown only at the two outer `resolveNode` exits and caught narrowly by `navOrReject`; other exceptions propagate. New domain rejection occurs before S8/live writes. Existing post-write fatal behavior and `fatal.ts` are unchanged. | Pass |
| Single source / duplication | Consumers continue to reuse the same `walk`; navigation replaces rather than parallels the old selector. The additional private `renderPath` copy is the explicitly accepted existing precedent. No new dead mechanism was found. | Pass |
| Runner and public seam | Root `package.json:11` invokes Vitest with source conditions; `vitest.config.ts:15-21` discovers both new test files and type tests. Both new files import doc-runtime only through `../src/index.js`. | Pass |
| Test prohibitions | Repository-wide doc-runtime test search found no `it`/`describe`/`test` `.fails`, `.skip`, `.only`, or `.todo` calls. New-file scans found no source-file reads, source-text assertions, or snapshot assertions. | Pass |
| Assertion integrity | The SA6 contract implements all recorded groups and 32 executions; the audit anchor file implements 14 executions; A-6 adds the recorded 12 #482 cases without changing its oracle loop. The sole old expectation reversal in `extract-union-trial.test.ts` is the explicitly owner-authorized Record/closed-union projection change, not a weakened illegal-data assertion. | Pass |
| Falsifiability | Tests assert returned values, final live state, update counts and zero-write state bytes; `applyMutationOrFail` prevents fatal exceptions from masquerading as domain results. AH-5(b) uses equal member views and a deep path, so it distinguishes full-remaining-path admission from a one-segment fix. | Pass |
| Verification honesty | SA3/SA4 do not falsely claim a green root `pnpm test`: they record exit 1, the 28 environment failures and the base comparison for the four test-d errors. SA9 did not rerun them; this review validates evidence quality, not dynamic acceptance. | Pass |
| Versioning | `packages/doc-runtime/package.json` changes only `0.3.0` → `0.3.1`; all three in-repo consumers use `workspace:*`; `pnpm-lock.yaml` has zero diff and no re-pin. | Pass |
| Normative freeze | Zero diff under `docs/adr`, `docs/vfsl`, `docs/protocols`, `docs/integration`, `CONTEXT.md`, `packages/vfsl`, downstream runtime/registry/apps, `src/index.ts`, and `src/fatal.ts`; status search also found no untracked files in those paths. | Pass |
| R2.4 documentation | D5/D11/D13, §4.3, §4.5.1–4.5.4, §4.9/4.10, §5, B11/B19–B21, INV-4/INV-8, §10/§11 and the appended R2.4 record are present and agree with the implementation, including the non-Plan-C clarification and #237 cross-reference. Historical review-response sections were not rewritten. `wiki/raw` remains non-normative evidence under `docs/AGENTS.md`. | Pass |
| File hygiene | Before this SA9 artifact, `git status --porcelain --untracked-files=all` was empty. No probe, tmp, `REPORT.md`, `.mabf-done`, nested `.worktrees` residue, or other stray delivery file appears in the commits. | Pass |
| Whitespace | `git diff --check` is clean for the full range and for each commit individually. | Pass |

## 4. Two-commit and commit-message judgment

- `139e006` is a single issue-scoped implementation commit. Its message accurately names the deep-merge extraction, navigation hardening, test additions, R2.4 documentation and 0.3.1 patch, and it discloses rather than hides the root-test environmental failures.
- `0cdebe5` changes only `wiki/raw/task_issue-482_dispatch.md` (+16 lines). It records the implementation commit id, unchanged base, gate-8 registration (`#483` / comment `7308451966`) and the final review group. This is coherent, separately auditable Controller process evidence and does not need to be folded into the implementation commit.
- The stale planned-review HEAD and unfinished backfill are covered by S9-1; they do not turn the dispatch-log-only commit into a hidden code or scope change.

## 5. Review output scope

This review wrote only `wiki/raw/task_issue-482_sa9_standards_review.md`. No code, test, design, normative document, commit, worktree configuration, issue, or external artifact was modified.
