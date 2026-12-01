# Issue #486 — SA9 final standards review (iteration 1)

> Dispatch: `sa-5c600e33-4e55-458b-956d-9eff679284ee`; role `mabf-sa9`; phase `standards-review`; iteration 1.
>
> Reviewed subject: **committed delivery diff** `c3ea4977ab5e05c7a501d36a794870a6ff7edebd..c20a36edaa1d762fe364e3a7a044ae68a35a7c42` (two commits, 22 paths) on `mabf/issue-486`. Source line references below denote `c20a36e`, whose delivered package blobs were independently compared with the worktree.
>
> Method: read-only static review plus read-only Git/GitHub queries. I did **not** run tests, invoke pnpm, start services, modify code/tests/design inputs, dispatch another SA, commit, push, create a PR, or finalize. The only file written by this review is this artifact. Per dispatch, the uncommitted SA8 updates in `_conflict_report.md` and `_relevant_decisions.md` were used as review evidence; the other uncommitted review/dispatch updates were not treated as production inputs.

## 1. Verdict

**`approve`** — **0 BLOCKER / 0 MAJOR / 1 MINOR**.

Iteration-0 **SA9-M1 is genuinely closed**. SA8 iteration 1 re-reviewed the complete final two-commit diff, expressly adjudicated the post-review production changes, refreshed B14 to `clear` / `requiresConflictRecheck: false`, and released exact commit `c20a36e`. Every delivered package blob is byte-identical to that commit and no post-`c20a36e` production edit exists.

Iteration-0 **m1–m5 are each closed in the scope in which they were filed**. The fresh production delta introduces no new error class, no legal-baseline fatal reclassification, no new stable code, and no zero-flip-lock edit. The sole current finding is **SA9-m6 (MINOR)**: after fixing the reported `(plain,union)` case, the same guard still accepts other `(plain, scalar-like)` pairs that its supposedly exhaustive docblock says throw. Those pairs are hand-built-derived-only, so this remains a non-blocking docblock/defensive-guard inconsistency, not a legal-write defect.

## 2. Inputs and evidence boundary

| Input | What was independently read or queried |
|---|---|
| Rules and decisions | Root `AGENTS.md`; `packages/doc-runtime/AGENTS.md`; `packages/vfsl/AGENTS.md`; `docs/AGENTS.md`; ADR-0003, ADR-0007, ADR-0033, ADR-0034; `task_237_design.md:224-237`; owner baseline D1–D6 |
| Design and review chain | Host brief; final `task_issue-486_design.md`; SA2, SA3 through iteration 2, SA4, SA6, iteration-0 SA9/SA10; final SA8 conflict report and relevant-decisions artifact; committed dispatch history |
| Production | Full final `detached-build.ts`; changed/dependent navigation, preparation, catch, transaction, and commit regions of `mutation.ts` / `mutation-local.ts`; `materialize.ts`, `replace.ts`, `schema-replace.ts`, `carrier.ts`, `extract.ts`, `fatal.ts`, `index.ts`; vfsl `evaluate.ts` pair-production rules |
| Tests and runner | Full new contract test and helper; complete A-6 diff and changed success loop; root `vitest.config.ts`; doc-runtime `tsconfig.json`; retained iteration-2 logs rather than fresh execution |
| Delivery hygiene | Explicit-SHA name/status/numstat/diffs, `diff --check`, tracked+untracked zero-diff set, exact parent chain, package manifests, added-path list, marker/probe checks, branch containment, remote branch and remote commit queries |
| Issue registration | Fresh REST read of #486 comments: exactly one comment, id `7314137827`, `updated_at 2026-12-01T14:22:10Z`, containing the residual registrations, AC2 limitation, parent-PR pointer correction, and D-1 deviation |

**Owner feedback mapping:** Issue #486 has exactly one comment, and it is the Controller delivery registration identified above. It is not an Owner requirement or override. **No Owner feedback exists to map.** The owner inputs remain the issue body and the D1–D6 baseline.

## 3. SA9-M1 disposition — **CLOSED (former MAJOR)**

### 3.1 SA8 reviewed the actual final range, not the earlier working tree

- `wiki/raw/task_issue-486_conflict_report.md:3-6` names the exact committed range `c3ea497..c20a36e`, both commits, and states that the final diff was fully re-reviewed because post-gate production paths changed.
- Its input inventory explicitly includes the final file contents and the `17b3237..c20a36e` increment (`:20-24`), rather than reusing the old conclusion.
- The post-review surfaces are separately adjudicated: final `navigateLiveForSet` return shape at `:58`; `normalizeSite` narrowing at `:59`; both `memberSite` fallback changes at `:60`; header/test/doc changes at `:61-64`.
- B14 is expressly refreshed at `:143`: the final `mutation.ts` and `detached-build.ts` blobs are included, no later production change exists, and all N-1…N-5 dispositions are recorded. The verdict and delivery release are at `:148-159`, with `requiresConflictRecheck: false` at `:154-156` and exact-SHA release at `:158`.
- The parallel decision artifact repeats the same exact range and final release (`task_issue-486_relevant_decisions.md:1-8`) and gives B14 its final closed disposition (`:184`).

This covers both the amendment named by iteration-0 M1 and the later iteration-2 production amendment. The absence finding in M1 is therefore falsified by the new SA8 artifact.

### 3.2 Delivered production paths are identical to what SA8 released

SA8 recorded HEAD=`c20a36e` and an empty `git diff HEAD -- packages/doc-runtime/src packages/doc-runtime/test packages/doc-runtime/package.json` at review time (`task_issue-486_conflict_report.md:29-35`). I independently repeated the explicit-SHA diff; it was empty. I also compared `git rev-parse c20a36e:<path>` with `git hash-object <worktree path>` for every delivered source file and the manifest:

| Path | Matching Git blob at `c20a36e` and in the delivered tree |
|---|---|
| `packages/doc-runtime/src/carrier.ts` | `8984a257da7ec713ac909a8f418dddae15ff526d` |
| `packages/doc-runtime/src/detached-build.ts` | `67f77fda1dc4bad4ff0b014d6e130ca000090d77` |
| `packages/doc-runtime/src/extract.ts` | `812065c38eea7b7fba64720332a370516c87f6bf` |
| `packages/doc-runtime/src/materialize.ts` | `47e5a37ccdb16be1f3795835533bd41fbb905dff` |
| `packages/doc-runtime/src/mutation-local.ts` | `b0a88ec9dd6d23067836196be7d221bd267b7f0e` |
| `packages/doc-runtime/src/mutation.ts` | `737dcaaf691f4bcad5e70387882736ed85452225` |
| `packages/doc-runtime/package.json` | `1d666e92c6e59b184b6d462bf8db3ce849cd5d38` |

The three delivered test-file blob comparisons also matched (`86d2aa8c8c90c9f86a92030f5025f8fe4b326fac`, `4f3416e301258f8a81afb1d50e01de18125f393d`, and `f731d1b7191c710a880a7c9a9cbcda6c44a102de`). Thus the production content now being delivered is byte-for-byte the content described by SA8's final-diff review. No code rollback or further gate is needed to close M1.

## 4. Explicit disposition of every iteration-0 finding

| Finding | Disposition | Falsifiable delivered evidence |
|---|---|---|
| **SA9-M1** (MAJOR) | **Closed** | Final-range SA8 review, post-gate N-1…N-5 rulings, refreshed B14, and exact blob identity are documented in §3 above. |
| **SA9-m1** (MINOR) | **Closed** | `task_issue-486_design.md:335-345` now constructs `const step = …` and returns `{ node: step.node }`, explains why the unadvanced parent `live` is withheld, and preserves `navigateSteps`' own return shape. Appendix A repeats the delivered contract at `:786-788`. This matches `mutation.ts:541-558`. |
| **SA9-m2** (MINOR) | **Closed as filed; see fresh residual m6** | `detached-build.ts:358-370` now permits value-side `union` only when `structure.kind === 'leaf'`; `(plain,union)` reaches the existing sentinel at `:383`. The docblock list is at `:331-336` and design closed list at `task_issue-486_design.md:266-270`. The exact reported extra acceptance is gone. A separate remaining overbreadth is isolated in §6 rather than hidden behind this closure. |
| **SA9-m3** (MINOR) | **Closed** | ROOT fallback calls `rootEntries(derived, memberSite(n, j), …)` at `detached-build.ts:158-164`; ordinary fallback calls `buildValue(derived, memberSite(site, j), …)` at `:250-255`. Neither loop has a missing-member `continue`. Both use the existing `memberSite` sentinel at `:387-394`. |
| **SA9-m4** (MINOR) | **Closed** | `detached-build.ts:109-113` now says six **call expressions** are unchanged and explicitly acknowledges allowed `materialize.ts` / `mutation.ts` edits. The committed source diff contains no changed `buildTopEntries(derived, …)` call expression. |
| **SA9-m5** (MINOR) | **Closed** | `task_doc-runtime-materialize-root_design.md:401-408` marks the old ROOT pseudocode historical and points to §4.4/R2.5; `:420` again labels its loop first-constructible fallback. The actual two-stage algorithm is at `:452-478`, and the R2.5 revision table is consistent at `:1053-1060`. |

## 5. Fresh review of production delta `17b3237..c20a36e`

The second commit changes exactly one production source file, `detached-build.ts` (+12/−12); `mutation.ts`, `mutation-local.ts`, and the other source files have no second-commit delta.

### 5.1 `normalizeSite` narrowing does not reject a legal derived pair

- The value-side `union` disjunct is now guarded by `structure.kind === 'leaf'` (`detached-build.ts:363-367`). `(plain,array)` remains accepted; `(plain,union)` falls to the existing `DerivedInvariantError` at `:383`.
- Legal `plain` structure is produced for `YPlainArray` (`packages/vfsl/src/evaluate.ts:129-141`, including ref-terminal handling at `:222-229`), while the value side of both `YArray` and `YPlainArray` is `array` (`:322-330`). `normalizeSite` resolves both ref sides before the pair switch (`detached-build.ts:344-347`). Consequently a compliant `evaluate` result cannot produce `(plain,union)` and is unaffected by this narrowing.
- This is the ADR-0007/#237 hand-built two-tree-divergence class (`task_237_design.md:234`), reached through an existing sentinel throw, not a new fatal category for a legal write.

### 5.2 Fallback loops reuse the sentinel without changing legal fallback semantics

- For present members, replacing the hand-built `{ node: member, valueNode: memberValue }` object with `memberSite(…)` returns the same pair. The only behavioral delta is for an absent member/value entry, where `memberSite` throws its pre-existing `DerivedInvariantError` (`detached-build.ts:387-394`) instead of skipping or eventually dereferencing `firstIssue!`.
- Evaluator-produced member arrays are dense and index-aligned because both sides use `t.members.map(...)` (`evaluate.ts:121-126` and `:312-320`). Legal-baseline writes therefore do not reach the new throw condition.
- Declaration-order iteration, first-success/first-value return, first-real-issue retention, and F6/ROOT messages remain unchanged (`detached-build.ts:155-165`, `:247-256`). No cross-member retry was added.
- SA8 O-5 separately records the pre-existing zero-member hand-built-union `TypeError` (`task_issue-486_conflict_report.md:80`). That empty-array behavior is not introduced or worsened by this delta and is not silently presented as fixed.

### 5.3 Error placement, channels, lifecycle, and locks remain intact

- `DerivedInvariantError` remains the package-internal sentinel in `fatal.ts:43-53`; `fatal.ts` has zero diff. The two revised paths reuse existing throws rather than adding a class, code, or `DOCRT-*` member.
- Existing dispatch remains unchanged: mutation catch maps the sentinel to E204 and other exceptions to E205 (`mutation.ts:227-237`); materialize/replace retain their catches (`materialize.ts:149-163`, `replace.ts:144-160`); schema-replace retains E204 versus E206 (`schema-replace.ts:255-279`). `UnionViewMismatchError` is still thrown only by `resolveNode` (`mutation.ts:697-716`), and `navOrReject` still catches only that subclass (`mutation-local.ts:107-125`).
- D-1's plain-`Error` pre-check still precedes `normalizeSite` (`detached-build.ts:143-152`). The new throws remain in detached preparation before `transactGuarded` (`mutation.ts:154-181`, `materialize.ts:103-116`), so zero-write and detached-GC lifecycle placement are unchanged.
- The whole committed test delta contains only A-6 plus the two new files. A-6 is **+74/−0**; its existing pass-through instrumentation at `issue-237-path-localized-validation-red.test.ts:56-97` is untouched. All zero-flip locks, including the namespace-runtime SA7 δ lock, have zero diff.

## 6. Current finding

### SA9-m6 — MINOR — code still accepts `plain` + scalar-like pairs outside the documented closed list

**Evidence:** `detached-build.ts:331-336` says the only accepted pairs are `(map,object)`, `(array,array)`, `(xml-fragment,xml)`, `(leaf, scalar|enum|pattern|int|range|union)`, `(plain,array)`, and `(union,union)`, with every other combination throwing. The design repeats that closed list (`task_issue-486_design.md:266-270`). However, the shared `case 'leaf': case 'plain':` guard at `detached-build.ts:358-370` tests `value.kind === 'scalar' || 'enum' || 'pattern' || 'int' || 'range'` **without restricting those five disjuncts to `structure.kind === 'leaf'`**.

A static counterexample is therefore `{ node: { kind:'plain' }, valueNode: { kind:'scalar', type:'string' } }`: it returns `{ kind:'plain', … }` at `:369` instead of throwing at `:383`. The same applies to `plain` paired with `enum`, `pattern`, `int`, or `range`. This also qualifies the second commit's broad claim that the docblock/design closed set is fully reunited with the code.

**Why MINOR:** these pairs are not producible by compliant `evaluate`: legal `plain` is a `YPlainArray` terminal and its resolved value side is always `array` (`evaluate.ts:139-140`, `:223-229`, `:327-328`; `detached-build.ts:344-347`). No compliant caller or legal-baseline write is misclassified. This is the same hand-built-only documentation/defensive-posture class as iteration-0 m2, not a MAJOR runtime regression.

**Resolution / falsification:** either guard all five scalar-like disjuncts with `structure.kind === 'leaf'` as well, leaving only `(plain,array)` for `plain`, or explicitly register the additional hand-built-only defensive acceptance in both the docblock and design §7.3. The finding is falsified when code and both texts agree on those pairs. It does not block this approval. If a post-`c20a36e` production edit is chosen, B14 requires another final-diff SA8 recheck.

## 7. Final-tree standards checks

### 7.1 Public surface, module ownership, and architecture

- **No new public API:** `packages/doc-runtime/src/index.ts` has zero committed and zero worktree diff. Its complete export list (`index.ts:13-68`) contains none of `BuildSite`, `rootBuildSite`, `resolveBuildSite`, `childBuildSite`, `elementBuildSite`, or `navigateLiveForSet`. The new module-level exports are explicitly package-internal, satisfying `packages/doc-runtime/AGENTS.md:14`.
- **Module responsibilities / single source:** value legality remains delegated to public vfsl `applyMutationAtBoundary` (`detached-build.ts:406-417`); `pickUnionMember` is the shared declaration-order selector (`:396-404`); navigation shares `navigateSteps` (`mutation.ts:531-611`). No second value interpreter or navigation implementation was added, and `packages/vfsl/**` has zero diff.
- **Detached lifecycle:** selection/site walking occurs during preparation, detached failures remain unintegrated garbage, and installation remains one guarded transaction. No listener, registry, background task, persistent resource, or start/stop ownership was introduced. This satisfies `packages/doc-runtime/AGENTS.md:10-13`.
- **Frozen dual tracks:** the record/array fast-path gates and legacy S5/S6/S9 surfaces remain unchanged (`mutation-local.ts:327-340`, `:384-393`, `:439-499`; `install-verify.ts` zero diff), consistent with ADR-0033/0034.

### 7.2 Test discipline and retained verification evidence

- The new contract asserts public return values, extraction/read-back, update counts, state bytes, and actual Yjs carrier instances. The two new files contain no source reads/source-grep assertions, `vi` mocks, or active `skip`/`only`/`todo`/`it.fails`; the A-6 file also has no active forbidden test API.
- `issue-486-carrier-topology-helper.ts:39-42` imports only `vitest`, `yjs`, and public `@nomicore/vfsl`; there is no doc-runtime internal import. The contract's doc-runtime imports are exclusively `../src/index.js` (`issue-486-union-payload-driven-contract.test.ts:24-30`).
- The helper basename is not matched by root Vitest's `packages/*/test/**/*.test.ts` collection (`vitest.config.ts:14-21`), while doc-runtime `tsconfig.json:3` still compiles `test/**/*.ts`.
- I did not rerun gates. Retained iteration-2 evidence records contract **25/25**, A-6 **69/69**, root typecheck exit 0, and root test **496 files / 6123 tests / 0 Type Errors**. The log summaries corroborate those numbers. The filtered doc-runtime run has 44/44 files and 994/994 tests passing with four `ws-replication` source errors; the read-only base run has the identical four file/line errors and 43/43 files, 955/955 tests, while the authoritative root run is clean. No lock was edited to accommodate that noise.

### 7.3 Scope, release, and commit hygiene

- The final range has exactly **22 paths**: the 11 implementation/design-record paths and 11 #486 pipeline artifacts. The second commit has exactly the expected eight paths. No out-of-scope production, generated output, lockfile, or downstream path appears.
- The zero-diff set was checked over both the committed range and current tracked+untracked status: `docs/**`, `CONTEXT.md`, `domains/**`, `packages/vfsl/**`, namespace runtime/registry, apps, root `package.json`, `pnpm-lock.yaml`, doc-runtime `AGENTS.md`/`tsconfig.json`, `src/index.ts`, `install-verify.ts`, `fatal.ts`, `replace.ts`, `create-initial-document.ts`, `schema-replace.ts`, and the named read/window/transaction/resolve/XML files are all empty.
- `packages/doc-runtime/package.json:3` is exactly `0.3.2`; the committed manifest diff is exactly one removal plus one addition (`0.3.1 → 0.3.2`). Consumers remain `workspace:*` at `packages/namespace-runtime/package.json:22`, `packages/namespace-registry/package.json:25`, and `apps/yjs-server/package.json:20`.
- `git diff --check c3ea497..c20a36e` exits 0. Parentage is exactly `c3ea497 → 17b3237 → c20a36e`. Both messages use `Refs #483` and contain no `Closes`/`Fixes`/`Resolves` keyword.
- No `.mabf*` or probe leftover and no new REPORT file exists in the delivery. The tracked root `REPORT.md` predates this range and has zero diff. No generated `dist` or domain output was added.
- `gh pr list --head mabf/issue-486 --state all` is empty; `git ls-remote --heads origin mabf/issue-486` is empty; the GitHub commit query for `c20a36e` returns “No commit found” (HTTP 422). Local containment shows only `mabf/issue-486`. Nothing was pushed by this review.

### 7.4 Documentation write-back, cost wording, registration, and D-1

- The current design and shipped record qualify every operative `≤2×` statement as **per-union local**, state fixed-schema asymptotic equivalence, and expressly disclaim a global ratio over arbitrary nesting (`task_issue-486_design.md:363-375`; `task_doc-runtime-materialize-root_design.md:508-515`). R2.5's revision table mirrors that wording (`:1053-1056`). There is no surviving global ≤2× claim in the operative text; remaining mentions in old reviews are historical findings or explicit negations. This is consistent with ADR-0007 clause 7's asymptotic model (`docs/adr/0007-logical-validation-and-yjs-runtime-bridge.md:121-124`).
- D5's zero-ADR disposition remains correct: the change restores value-driven correct detached construction and set-target semantics rather than amending a normative contract. `docs/AGENTS.md:5` makes `wiki/raw/` evidence rather than normative law; the required materialize record and source-comment write-backs are present. Apart from m6, the checked header/comment narratives match the implementation.
- Registration comment `7314137827` accurately retains R-batch, R-legacy, R-dead, R-absent-intermediate, R-ctx, the single-operation-chain AC2 limitation, and the materialize-root §4.4 pointer correction. Its `17b3237` pointer is a historical registration made before the remediation commit; SA8 marks refreshing that pointer to `c20a36e` as non-blocking. It is not a contradictory claim that `17b3237` is the final HEAD.
- D-1 is consistent across source (`detached-build.ts:143-152`), design (`task_issue-486_design.md:300-306`), R2.5 (`task_doc-runtime-materialize-root_design.md:1049-1051`), and the registration comment. The existing E200/E206 channels are visible at `replace.ts:144-160` and `schema-replace.ts:255-279`; the SA7 δ lock at `runtime-replace-schema-sa7-dynamic.test.ts:640-699` is untouched.

## 8. Final routing

**Approve.** SA9-M1 and all five iteration-0 MINOR findings have explicit delivered closures. The final production increment preserves legal-baseline behavior, sentinel ownership, detached/zero-write placement, public API, frozen paths, and zero-flip locks. SA9-m6 is a non-blocking hand-built-only docblock/guard mismatch and does not justify another rejection or a new conflict recheck by itself. No Owner feedback mapping is outstanding because the sole issue comment is the Controller registration.
