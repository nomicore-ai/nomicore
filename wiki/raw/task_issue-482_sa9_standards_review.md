# SA9 Standards Review — issue #482 (delivery gate)

- Dispatch: `sa-c51996f1-6f8b-406d-adcd-0cc094470c3b`, role `mabf-sa9`, phase `standards-review`, iteration 1.
- Reviewed range: `6517fa4aa803d90badcf457b74caba719dc15689..4f903ed617e051e1248609bc21e3fb56d627714e` (`139e006` implementation/tests/design write-back, `0cdebe5` dispatch evidence, `4f903ed` delivery-gate evidence closure).
- Method: static standards review of the committed diff, prior SA9/SA10 artifacts, SA3/SA4/SA8 records, root and module AGENTS contracts, and the referenced out-of-repo evidence. Read-only checks independently hashed and parsed the raw logs and compared the appendices with them. Per dispatch, no tests or services were run and no reviewed implementation/design/test file was changed.

## 1. Verdict

**approve** — 0 BLOCKER / 0 MAJOR / 4 MINOR.

`git diff --stat 0cdebe5..4f903ed -- packages docs CONTEXT.md pnpm-lock.yaml` is empty (also confirmed with `git diff --quiet`), so all iteration-0 production, test, public-surface, lifecycle, versioning and normative approvals carry forward unchanged. The new commit touches only five `wiki/raw` evidence files. Its gate-3/gate-4 evidence is internally consistent and independently auditable; the pinned-pnpm wrapper is outside the repository and is not a hidden delivered shim. The report and design-record edits preserve the historical red run and reject verdict while making the requested, explicitly labelled text corrections.

S9-1 is closed. I accept the existing non-blocking dispositions for S9-2, S9-3 and S9-4. One new MINOR evidence-wording item, S9-5, concerns the literal wrapper excerpt only; it does not affect the validity of the run or block approval.

## 2. Findings by severity

### S9-2 — MINOR, carried and accepted non-blocking — R16 retains a superseded outcome

`wiki/raw/task_issue-482_relevant_decisions.md:135` still says that T1(C)'s subsequent nested write is E204. The current authoritative design correctly specifies post-#482 S7 R-7 domain rejection 400 and HEAD-only E204 (`task_issue-482_design.md:635-642`), and the same SA8 artifact's implementation table and RA11 record the correction (`:161,174`). SA3's registered T1 text also uses the corrected result.

I accept the Controller disposition at `task_issue-482_dispatch.md:70`: this is SA8-owned historical binding/evidence text in non-normative `wiki/raw`, with the current correction present in the same artifact and in the authoritative design. It remains a documentation-precision MINOR, not a delivered behavior or normative-source conflict. A future authorized SA8 touch should add the proposed corrigendum; no cross-role historical rewrite is required for this delivery.

### S9-3 — MINOR, carried and deferred as previously ruled — three source comments

The three comment issues remain unchanged:

1. `packages/doc-runtime/src/mutation.ts:555-558,627` says inner `probeUnion` “恒不抛出” / “永不抛出”, although non-sentinel `resolve`/`walk` errors propagate.
2. `packages/doc-runtime/src/extract.ts:204,211-212` states the public E100 route without qualifying the internal S5/`matchesView` E205 and post-write E201-D routes.
3. `packages/doc-runtime/src/extract.ts:300-305` retains the stale `read.ts` consumer statement for the local `makeRefResolver`.

The final commit has zero production diff, and SA3 §12.3 accurately records that these were outside its zero-production-change authorization. This matches SA4 O-2/O-3 and SA8 RA12. I accept deferral to the next authorized touch of those files; none changes runtime behavior, exports or test oracles, so re-raising as MAJOR would be disproportionate.

### S9-4 — MINOR, recorded harness exception — sibling worktree provisioning

Root `AGENTS.md:45-47` and `.agents/WORKTREES.md:3-15` require routine worktrees under repository-local `.worktrees/`. The assigned checkout remains `/home/wangjian/nomicore-fix-issue-482`, a sibling of `/home/wangjian/nomicore`; `git worktree list` shows those two checkouts only.

This is Host provisioning, not content introduced by any reviewed commit. The Controller now explicitly records the fixed Host-provided path as a harness exception (`task_issue-482_dispatch.md:70`), and SA3 §12.3 records that no relocation was performed. I accept that disposition and do not require moving the checkout during review. Future routine provisioning should follow `.worktrees/`.

### S9-5 — MINOR, new — “exact” wrapper excerpt omits non-executable comments

SA3 §7 (`task_issue-482_sa3_impl.md:157-162`) says the wrapper's content “恰为” a two-line shebang/exec block. The referenced current file `/tmp/sa3-pnpm-10.28.2/bin/pnpm` has those same executable lines plus three explanatory comment lines (its lines 2–4). Thus the executable payload is accurate, but the literal claim of byte-complete content is not.

This is non-blocking evidence precision: the wrapper's mode is executable, its exec target is the recorded pnpm 10.28.2 entry, its mtime precedes the run, and the extra comments have no behavior or scope effect. On the next authorized report touch, either include the comments or change the wording to “可执行内容（省略注释）”. No rerun or commit rewrite is needed.

## 3. S9-1 closure — closed

The required backfill is now real and complete at SA3 §9.4 (`task_issue-482_sa3_impl.md:817-822`):

- T1 is **`#483`**, with the canonical `https://github.com/nomicore-ai/nomicore/issues/483` link.
- The registration comment is **`7308451966`**, with canonical `#482#issuecomment-7308451966` link and the previously verified `updated_at` value.
- Both `<待回填>` placeholders are gone; §9.1–§9.3 remain historical registration text.
- The report distinguishes implementation commit `139e006` from iteration-0 reviewed HEAD `0cdebe5` and explicitly names the then-reviewed range `6517fa4..0cdebe5`.

The dispatch log retains the original planned-review row naming `139e006`, but appends the actual SA9 result, dispatch id and dispositions rather than falsifying that historical plan (`task_issue-482_dispatch.md:65,68-77`). Together with the committed iteration-0 SA9 artifact, whose header names `6517fa4..0cdebe5`, the evidence is recoverable and self-consistent. S9-1 is therefore closed, not merely deferred.

## 4. Added gate evidence audit

| Check | Independent result | Judgment |
|---|---|---|
| Gate 3 command/environment/exit | SA3 `:128-133` gives the exact inline-`PATH` command. `/tmp/sa3-gate3-final-pnpm10282.log` records HEAD `0cdebe5`, node `v24.13.0`, `pnpm@10.28.2`, all 15 `tsc -p` invocations, timestamps `19:00:23`→`19:00:49`, and `EXIT:0`. The 15-line log's independently computed sha256 is `2a81bdd18799ae2ddcbdc8a393f0e8e58d24970e5f840fbab23dcd31c89f2d15`. | Pass |
| Gate 4 exact command and run identity | SA3 `:153-213` records `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH node "$HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs" test`; raw-log lines 2,4,14-15 confirm that command, HEAD `0cdebe5`, and the unfiltered root script `NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck`. | Pass |
| Gate 4 environment | Raw-log lines 6-11 record node v24.13.0, repo `pnpm@10.28.2`, wrapper-resolved pnpm 10.28.2 and shadowed system pnpm 11.28.5. The pinned cache package's own `package.json` independently says version 10.28.2. `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH command -v pnpm` resolves to the documented wrapper. | Pass |
| Gate 4 result and raw-log integrity | Raw-log lines 794-803 say `495 passed (495)`, `6084 passed (6084)`, `Type Errors no errors`, and `EXIT:0`. It has exactly 803 lines and sha256 `3dd51d79dbb84fba5dd6a999f1895b234acbedeb5958e38647f47099c1701880`, matching SA3 `:185-196,212`. Uppercase `FAIL` occurs only inside a passing test title's `NAMESPACE_CREATE_FAILED` text. | Pass |
| Per-file appendix | A read-only parser found exactly 495 file-level result lines in the raw log. All 495 lines in Appendix B, including durations, are verbatim and in the same order. There are 441 runtime files / 5809 tests plus 54 typecheck files / 275 tests, with no duplicate paths. | Pass |
| Per-package appendix | Independent aggregation of those raw-log rows exactly reproduces every Appendix A package row and the totals 441/5809 + 54/275 = 495/6084. The eight previously red CLI files are present as 76 passing tests, matching SA3 `:197-209` and the focused log. | Pass |
| Wrapper scope | `/tmp/sa3-pnpm-10.28.2/bin/pnpm` is a regular executable file outside the worktree and repository. Git correctly rejects it as an outside-repository path; it is absent from all five committed paths. No repository shim, package script, dependency, lockfile or test change was introduced. | Pass |
| Tested HEAD versus delivered HEAD | The raw runs honestly name `0cdebe5`, not the later evidence commit. `0cdebe5..4f903ed` has no `packages`, `docs`, `CONTEXT.md` or lockfile difference, so the production/test tree to which those results apply is identical at final HEAD `4f903ed`. | Pass |

The raw log's informational “PATH (first 2 entries)” line shows the parent shell PATH rather than the inline command environment; it does not contradict the separately recorded exact command. The successful resolution check and the 28 former pnpm-version-gate failures turning green corroborate that the wrapper reached the test child processes.

## 5. Text corrections and historical evidence

- **SA10-m-01 correction:** SA3 `:149` now distinguishes proven facts from the explicitly labelled “高置信度假设（未被单变量实验钉死）”. The former exit-1 table and all counts remain. Although the introductory phrase “原文保留” is broad, the edited attribution is visibly marked “按 SA10-m-01 收窄”; this is an honest requested correction, not concealment.
- **SA10-m-03 correction:** the extract design record now says “本提取设计记录的投影机制变更点” and expressly names the same ticket's `mutation.ts`/`mutation-local.ts` navigation work. This narrows scope without inventing behavior or touching an ADR.
- **Historical verdicts:** the original SA10 artifact remains **reject** with its 1 MAJOR / 3 MINOR analysis and original red-run evidence. The original SA9 artifact remains **approve** with S9-1–S9-4. Neither was rewritten to pretend prior approval of the new evidence.
- **Iteration-0 artifacts as commit evidence:** adding both fixed-path review artifacts at `4f903ed` is appropriate. Their dispatch ids, reviewed range, verdicts and findings agree with the appended Controller record. They are historical evidence under `docs/AGENTS.md:5`, not normative contracts and not parallel implementation specifications.

## 6. Commit, scope and repository hygiene

- Parentage is exact: `139e006^ = 6517fa4`, `0cdebe5^ = 139e006`, `4f903ed^ = 0cdebe5`; the branch is three commits ahead of the declared authoritative base.
- `4f903ed` is a coherent docs/evidence-only closure commit: two text corrections/evidence reports, the dispatch log, and the two iteration-0 review artifacts. Its message accurately names the pinned-pnpm evidence and SA10/SA9 closures; inclusion of the historical reviews is suitable process evidence.
- `git diff --check 6517fa4..4f903ed` and `git diff --check 0cdebe5..4f903ed` both exit 0 with no output.
- Before this SA9 rewrite, `git status --porcelain=v1 --untracked-files=all` was empty. No probe, temporary wrapper, raw log, `.worktrees` residue or unrelated production/test/normative file was committed.
- `wiki/raw` remains non-normative. No new domain term or durable architectural decision is introduced, so no `CONTEXT.md` or ADR amendment is required.

## 7. Review output scope

This review rewrote only `wiki/raw/task_issue-482_sa9_standards_review.md`. It did not modify code, tests, designs, normative documents, commits, worktree configuration, issues or external artifacts, and did not run tests or start services.
