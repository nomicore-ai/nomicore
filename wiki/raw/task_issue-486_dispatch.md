# Dispatch log — issue #486

Task: nomicore-ai/nomicore#486 — Ticket(doc-runtime)：union 路径构造节点改由 payload 值驱动——修复同键异载体 F7 误拒 / 错误载体提交 / absent optional E205（#483）
Round: 1
Task type: bug
Controller run: `controller-nomicore-ai-nomicore-486-1796126872901-host-recovery-1796126872901`

## Round-start facts

- Start reason: **Host recovery**. Committed work records at recovery: only the Host `started` record
  (`operationId host-recovery-1796126872901`) — **no SA dispatch has ever completed in this round**, so
  the pipeline starts fresh at SA6.
- Issue comments at round start (`gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate`):
  **empty array** — successfully read, zero comments, therefore zero Owner feedback requirements to map.
  Re-read is mandatory before the final review group and again immediately before finalization.
- Base resolution (Issue body `## Parent` → open same-repo PR):
  - PR **#485** `[Spec] doc-runtime：union 路径构造节点改由 payload 值驱动（#483 设计基座与集成分支）`,
    state `OPEN`, base `main`, `headRefName = spec/483-doc-runtime-payload-driven-union-build`,
    `headRefOid = c3ea4977ab5e05c7a501d36a794870a6ff7edebd`.
  - `c3ea497…` == Host `workspace.expectedHeadSha` == worktree HEAD → base is fresh; no rebase needed at
    round start.
- Host-authoritative workspace identity (inspect): branch `mabf/issue-486`, HEAD
  `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`.
- Pre-existing artifacts for this slug: only `wiki/raw/task_issue-486.md` (untracked Host brief) and the
  tracked owner baseline `wiki/raw/task_issue-483_design_baseline.md` (landed by `c3ea497`). No `_sa6_*`,
  `_design`, `_sa2_review`, `_conflict_report`, `_relevant_decisions`, `_sa3_*`, `_sa4_review`,
  `_sa9_*` or `_sa10_*` artifact exists for #486.
- Design authority: owner-adjudicated baseline `wiki/raw/task_issue-483_design_baseline.md` §2 D1–D6 is
  **not to be contradicted**; source report #483 (body unchanged by this ticket) is the evidence layer.
- Environment constraint (carried into every implementation/verification prompt): repository
  `devEngines.packageManager = pnpm@10.28.2`, but the system `pnpm` on PATH is v11.28.5 and corepack
  refuses it. Out-of-repo pinned wrapper `/tmp/sa3-pnpm-10.28.2/bin/pnpm` (created in the #482 round,
  verified working, resolves to the corepack pnpm 10.28.2 entry) must be prepended to `PATH` for any
  `pnpm` invocation so the ticket's root `pnpm typecheck` / `pnpm test` gate is executed under the pinned
  version instead of the version-mismatch CLI.

## Pipeline plan (Controller-selected)

`SA6 acceptance-contract → SA1 design → [SA2 design-review ∥ SA8 conflict-gate] → SA3 implementation →
[SA4 implementation-review ∥ SA8 conflict-gate] → Controller commit + base recheck → [SA9 ∥ SA10 delivery
group] → finalize`

SA7 (final-verification) is not selected up-front: the contract's dynamic evidence is carried by SA3's
red→green TDD runs; it will be added only if a data-flow/state-machine claim ends up without dynamic
evidence.

## Dispatch table

| # | Role | Phase | Iter | Dispatch id | Artifact | Notes |
|---|---|---|---|---|---|---|
| 1 | mabf-sa6 | acceptance-contract | 0 | sa-e851a4c3-9ef0-476e-8b31-972eeeb7337d | wiki/raw/task_issue-486_sa6_contract.md | verdict=**approve**, `requiresConflictRecheck=false`, zero production change (HEAD unchanged `c3ea497`). Contract = K1–K13 fault/capability, N1–N5 negative controls, G1–G3 green locks; A-6 carrier-topology assertion method (dual-tree walk of `derived.structure` + `derived.values['ROOT']` + proposed + live, union member legality via public `applyMutationAtBoundary`), 11 single-mutation `CASES` additions, D2 parity P1/P2, 9/9 AC→evidence map, 15 open points OQ-1…OQ-15 for SA1. Measured at HEAD: (A)(D) F7 400, (F) E205 non-fatal zero-write, (B1)(C1)(E1)(E2)(E3)(D4-a)(D4-b) wrong carrier committed with old A-6 two dimensions green, (B2)(C2) R-7 400; base green: root typecheck exit 0, root test 495 files/6084, doc-runtime 955, A-6 55, #482 anchors 14, 350/436/441 96, zero skip/only/it.fails. Temp probe removed (sha256 recorded). #486 comments=0 registered explicitly |
| 2 | mabf-sa1 | design | 0 | sa-d51aa9d6-bfdc-493c-801a-00e6d1d7b63a | wiki/raw/task_issue-486_design.md | 739 lines, zero production/test/doc/ADR/baseline change (HEAD unchanged `c3ea497`). **`requiresConflictRecheck = true`** (5 residual surfaces §16). K1/OQ-1 value legality = public `applyMutationAtBoundary` synthesized union boundary set (≡ `validateSubtree`, same interpreter as S6 ⇒ parity; `validateSubtree` not exported, package `exports` only `.`); K2/OQ-2 @internal `BuildSite{node,valueNode}` threading, `buildDetachedValue` 2nd param → `BuildSite`, `buildTopEntries` signature unchanged ⇒ `index.ts` zero diff; K3/D2 `buildUnion` = first value-legal member, fallback first-constructible + P1/P2 parity, no cross-member retry (OQ-6); K4/OQ-4 `rootEntries` (ROOT-union `set([])`) included under D2「全部构造」⇒ materialize/replace/create/schema-replace become value-driven (observable carrier change, logical unchanged); K5/D3(a) new `resolveBuildSite` two-tree walk replaces all 7 S7 construction-node sources, D4 tie-break by declaration order; K6/OQ-3 `navigateLive` → private `navigateSteps(…, readTerminal)` with behaviour byte-identical + new @internal `navigateLiveForSet` (terminal step does not read old value); K7/OQ-7 D6 target = materialize-root design record §4.4 (baseline pointer is a filename slip); K8/OQ-12 (F) E205 class disappears, E204 touch set not expanded on legal derivations; K9 A-6 `CASES` +14 with dimension-2 helper; closed ALLOW/DENY writable list |
| 3 | mabf-sa2 | design-review | 0 | sa-f7976ca0-4ca2-4929-b165-dc8119621761 | wiki/raw/task_issue-486_sa2_review.md | reviewGroup `rg-486-design-iter0` — independent correctness/completeness/architecture review of K1–K9, R-6/R-7/R-14 byte-preservation, OQ-4 scope + connected-surface enumeration, OQ-5 ruling, E204/E205 reconciliation soundness, ALLOW/DENY closure, TDD plan and gates, A-6 dimension-2 helper spec, AC→evidence falsifiability, and independent endorsement of each of the 5 residual surfaces |
| 4 | mabf-sa8 | conflict-gate | 0 | sa-887aae47-cfbd-43ce-92bf-f40008e9553d | wiki/raw/task_issue-486_conflict_report.md + _relevant_decisions.md | reviewGroup `rg-486-design-iter0` — one ruling each on the five §16 surfaces (D6 pointer vs baseline literal / OQ-4 scope + observable carrier change on public entries / #482 R9 value-tree cession / R5-R17-R18 E204-E205 reconciliation / D2 fallback vs fail-loud), plus ADR-0007 #237 clause 4(iii)+1/2+7, ADR-0003 any-of & tie-break, ADR-0033/0034 legacy union container, keyspace zero-discriminator, module & public-surface boundaries, zero-ADR-diff executability, 0.3.2 lockfile neutrality |
| 5 | mabf-sa1 | design | 1 | sa-2a2dc5f1-aca9-4b39-b584-aa86e238b0fc | wiki/raw/task_issue-486_design.md (rev) | **Documentation-only in-place revision** (the only writable file). Closes SA8 B2 (keep-root mislabel → replace-root branch), B7 (§9.2 E205 no-hint variant wording), B9 (R2.5 detectable-divergence→E204 vs undetectable-parity→fallback, P1 over all 54 A-6 success cases, red-1 pre-proof) and SA2 m1–m7 (m1 value-side `optional` unwrap in §12.3 dimension-2 helper — gates SA3; m2 no-hint R-7 variant not retired; m3 label; m4 `resolveBuildSite` start normalization + walker-fallback failure form; m5 `targetNav` R-7 throw-point wording; m6 ⑥ scratch → E201 variant D; m7 structural `root` unwrap), plus accepted observations (§7.8 guard homology, §12.4 red-1 escalation path, DENY `domains/**`, gate zero-diff set + untracked scan per RB-a, AC2 single-operation-chain registration text per B10) and folding of implementation-round bindings B3/B4/B5/B6/B8/B11/B12/RB-b into §12.4. No decision surface or verdict change |
| 6 | mabf-sa3 | implementation | 0 | sa-6f11ef7b-c945-4146-89d8-bb1144feea94 | wiki/raw/task_issue-486_sa3_impl.md | red-first TDD per design iteration 1 inside the closed ALLOW list: contract tests + A-6 `CASES`+14 & dimension-2 dual-tree carrier-topology helper first (red-1 pre-proof: existing 40 cases green on dimension 2 at HEAD), then production change. Gate 0–9 with real output; zero-flip locks not modifiable (B3); navigation seam zero `derived.values`/`discriminator` (B4/B5); new `DerivedInvariantError` only in `detached-build.ts` (B6); zero-diff set incl. untracked (B11/RB-a); 0.3.2 exactly one line (B12); no commit — Controller stages exact ALLOW paths |
| 7 | mabf-sa4 | implementation-review | 0 | sa-3671c0bc-7c5b-42a1-81e0-431122c8efa8 | wiki/raw/task_issue-486_sa4_review.md | reviewGroup `rg-486-impl-iter0` — static review of the **uncommitted working-tree diff**: value-driven construction correctness (BuildSite/resolveBuildSite/pickUnionMember/valueLegal/parity fallback/rootEntries), navigation-construction seam separation (B4/B5/B6 verified in the actual diff), test quality & falsifiability (K/N/G mapping, dimension-2 helper m1 `optional` unwrap + m7 `root` unwrap + P1, no grep/mock/new API, lock tests untouched), ALLOW/DENY closure, gate honesty (4 base-identical typecheck-noise failures), and a ruling on SA3 deviation D-1 |
| 8 | mabf-sa8 | conflict-gate | 0 | sa-fdc4f96f-4451-4e39-aace-25f16873aae1 | wiki/raw/task_issue-486_conflict_report.md + _relevant_decisions.md (rev) | reviewGroup `rg-486-impl-iter0` — implementation-round recheck discharging its own §10 items (a)–(h) against the real diff + a ruling on deviation D-1 (`rootEntries` structural pre-check ahead of `normalizeSite`, preserving the DENY-locked `namespace-runtime` SA7 δ lock's DOCRT-E206 channel for hand-made derivations) + truthful delivery-round `requiresConflictRecheck` |
| 9 | mabf-sa3 | implementation | 1 | sa-719ed2c5-2c6c-4862-867b-d986378c3a12 | wiki/raw/task_issue-486_sa3_impl.md (iter 1 section) | **Mechanical closure of SA4 MINORs** whose required changes the reviewer supplied verbatim: m1 `navigateLiveForSet` return shape (`mutation.ts`), m2 helper `walkSite` map branch `return`→`continue`, m3 D-1 implementation note into the shipped design record R2.5 block + design §7.5/§14 (documentation-only). Not in scope: m4 (unreachable defensive-posture difference), m5 (`git stash` method note), m6 (private symbol naming). Re-runs affected gates |
| 10 | mabf-sa9 | standards-review | 0 | sa-bdc06010-8703-467b-ba72-bd0ad4107d81 | wiki/raw/task_issue-486_sa9_standards_review.md | reviewGroup `rg-486-delivery-iter0` — final standards review of committed HEAD `17b3237` vs base `c3ea497`: repo/engineering standards, `packages/doc-runtime/AGENTS.md` contract, test discipline (no skip/only/todo/fails, helper not collected, no internal imports), scope closure and zero-diff set, commit hygiene, version bump, D6 write-back comment quality, deviation consistency with registration comment `7314137827` |
| 11 | mabf-sa10 | spec-review | 0 | sa-6fc92533-75bb-4941-9803-c5fdeb6388f5 | wiki/raw/task_issue-486_sa10_spec_review.md | reviewGroup `rg-486-delivery-iter0` — final spec review of committed HEAD `17b3237`: all nine #486 AC bullets, contract K1–K14/N1–N5/G1–G3/P1–P2 case by case (no silent narrowing), design K1–K9 and its AC→evidence matrix not overstated, ADR-0007 #237 clause 4(iii)/1/2/7 + ADR-0003 + ADR-0033/0034 conformance, scope honesty vs registration comment `7314137827` |
| 12 | mabf-sa3 | implementation | 2 | sa-5a775ade-b597-4d00-8dea-f14ba1926c16 | wiki/raw/task_issue-486_sa3_impl.md (iter 2 section) | Remediation on top of commit `17b3237` (no amend): close SA9 m1 (design pseudocode → `{ node: step.node }`), m2 (`(plain,union)` acceptance vs docblock — narrow or document), m3 (fallback `continue` → `memberSite`/sentinel so sparse hand-built derivations can't degrade to a non-sentinel `TypeError`), m4 (header "六个调用方零 diff" → six call expressions), m5 (shipped record §4.3 pseudocode vs §4.4/R2.5), SA10 m1 (per-case proposed full-oracle assertion), m2 (P2 path strength to the contract's `payloadPath` prefix), m3 (cost wording narrowed). Full gate set re-run |
| 13 | mabf-sa8 | conflict-gate | 1 | sa-33866cfb-ce4d-4aa3-aa59-921499c29b74 | wiki/raw/task_issue-486_conflict_report.md + _relevant_decisions.md (rev) | **Final-diff implementation conflict recheck required by its own binding B14** (closes SA9-M1): re-discharge (a)–(h) against `c3ea497..c20a36e`, rule explicitly on the post-review failure-semantics changes (`memberSite` sentinel replacing fallback `continue` skips — new E204 entries for sparse hand-built derivations; `normalizeSite` union fold narrowed to structural `leaf` so `(plain,union)` now throws; `navigateLiveForSet` `{ node: step.node }`), confirm the doc cost-model narrowing and §4.3 historical marking, refresh the B14 disposition, and state truthfully whether `c20a36e` is cleared for delivery |
| 14 | mabf-sa9 | standards-review | 1 | sa-5c600e33-4e55-458b-956d-9eff679284ee | wiki/raw/task_issue-486_sa9_standards_review.md (iter 1) | reviewGroup `rg-486-delivery-iter1` — fresh standards review of `c3ea497..c20a36e`: verify SA9-M1 closure is genuine (SA8 gated the **final** production diff and refreshed B14), verify m1–m5 closure in the delivered diff, fresh scrutiny of the new production delta `17b3237..c20a36e` (`normalizeSite` union-fold narrowing, `memberSite` sentinel replacing fallback skips) for new fatal classes or mis-classification of legal-baseline writes, plus the full standards/scope/hygiene re-check |
| 15 | mabf-sa10 | spec-review | 1 | sa-46428385-d6e2-42e6-8520-6082f367f3b7 | wiki/raw/task_issue-486_sa10_spec_review.md (iter 1) | reviewGroup `rg-486-delivery-iter1` — fresh spec review of `c3ea497..c20a36e`: all nine AC bullets, contract K/N/G/P fidelity after the iteration-2 test edits (no silent narrowing, no new overstatement), design K1–K9 and the AC→evidence matrix, ADR-0007 #237 clause 4(iii)/1/2/7 with the narrowed cost wording, ADR-0003/0033/0034, and scope honesty vs registration comment `7314137827` |

## SA8 final-diff conflict recheck (iteration 1) — `sa-33866cfb-ce4d-4aa3-aa59-921499c29b74`

- **verdict `clear`**, `requiresConflictRecheck: false`, and the artifact states explicitly that **`c20a36e` 已放行交付**
  (released for delivery). It re-reviewed the whole final diff rather than reusing the iteration-0 conclusion,
  because SA3 iterations 1 (`17b3237`) and 2 (`c20a36e`) changed production paths after the earlier gate.
- **SA9-M1 is closed by evidence**, exactly as SA9 itself prescribed ("a no-conflict result would close this
  finding without changing code"): the delivered production paths are now byte-identical to the diff SA8 gated,
  and the B14 disposition is refreshed in `_conflict_report.md` §10 / `_relevant_decisions.md` §五.
- It also ruled on the post-review failure-semantics changes: the `(plain,union)` narrowing and the `memberSite`
  sentinel in both fallback loops add no reachable E204 entry on legal derivations, `DerivedInvariantError`
  placement and the existing throw channels are unchanged, and the doc cost-model narrowing is consistent with
  ADR-0007 clause 7.
- **Routing**: a fresh SA9∥SA10 group is required because the first delivery group ended in a reject and both the
  delivered content and the evidence set changed. `rg-486-delivery-iter1` was dispatched over `c3ea497..c20a36e`;
  neither member is bound by its predecessor's verdict.

## Remediation and second delivery commit

- **Local commit `c20a36edaa1d762fe364e3a7a044ae68a35a7c42`** — 8 paths: `detached-build.ts`, the contract test file,
  the shipped design record, the design artifact, the SA3 report, the dispatch log and the two delivery-review
  artifacts. `git diff --cached --check` exit 0 on the first attempt; worktree clean after the commit.
- SA3 iteration 2 closed all eight reviewer-specified items and reported the gate set again: contract **25/25**
  exit 0 · A-6 **69/69** exit 0 · doc-runtime **44 files / 994 tests** passed with `Type Errors no errors`
  (the 4 `Unhandled Source Error` entries are base-identical, proven on a **read-only** `git archive c3ea497`
  copy — the `git stash` method from iteration 0 was deliberately not repeated) · zero-flip + connected-surface
  **21 files / 312 tests** · root `typecheck` exit 0 (0 `error TS`) · root `pnpm test` **496 files / 6123
  tests** exit 0 · `git diff --check` clean · zero-diff set clean over tracked+untracked · no
  `skip`/`only`/`todo`/`it.fails` · **zero-flip locks unchanged**.
- SA3 chose the *code-narrowing* remedy for SA9-m2 (`(plain,union)` → `DerivedInvariantError`) rather than
  documenting a wider defensive posture, reasoning that the docblock/design closed list was the contract and the
  reverse option would publicly widen an `evaluate`-unreachable acceptance domain.
- Base re-resolved after the commit: Issue `## Parent` → PR #485 still `OPEN` at `c3ea4977…`; `git fetch` of
  `spec/483-doc-runtime-payload-driven-union-build` returned the same OID ⇒ base unchanged, **no rebase needed**.
  `mabf_runner_refresh_workspace_head` → Host identity `c20a36e`; inspect confirmed the same.

## Delivery review group `rg-486-delivery-iter0` — split verdict, routed

- **SA9 `sa-bdc06010-8703-467b-ba72-bd0ad4107d81` → `reject`** (0 BLOCKER / **1 MAJOR** / 5 MINOR).
  The sole rejection reason, **SA9-M1**, is a **process-gate gap, not a code defect**: binding B14
  (`task_issue-486_conflict_report.md:130`, `_relevant_decisions.md:171`) requires that *any* post-gate
  production change — expressly including an SA4-requested revision — restarts the implementation conflict
  review. SA3 iteration 1 changed production source (`mutation.ts` `navigateLiveForSet` return shape) **after**
  SA8's `clear`, so the delivered `mutation.ts` blob is not byte-identical to the diff SA8 reviewed. SA9's own
  required resolution: run and record the implementation conflict review against the final committed production
  diff, refresh the B14 disposition; "a no-conflict result would close this finding without changing code."
  SA9 verified independently that the substantive delivery otherwise passes the repository, public-surface,
  scope, version and test-discipline checks (§4.1–§4.4), including no new public API, zero-write/detached
  lifecycle placement, single-source union choice, error-class reuse, D-1 consistency across source/design/
  R2.5/registration comment, helper-not-collected status, and +74/−0 A-6 additions.
  MINORs: m1 design pseudocode still shows the superseded `navigateLiveForSet` shape · m2 `(plain,union)` accepted
  although the allowed-pair docblock says it throws · m3 fallback loops `continue` instead of the invariant
  sentinel · m4 header overstates caller-file zero diff · m5 shipped record §4.3 pseudocode still
  first-constructible. **All five explicitly non-blocking.**
- **SA10 `sa-6fc92533-75bb-4941-9803-c5fdeb6388f5` → `approve`** (0 BLOCKER / 0 MAJOR / 3 MINOR). All nine
  #486 AC bullets 达成 with evidence; contract K/N/G/P core promises present and executable; design K1–K9 landed
  functionally; ADR zero diff confirmed as the correct disposition. MINORs: m1 contract file lacks the per-case
  proposed full-oracle assertion · m2 P2 `issue.path` weaker than the contract's "points at the payload field" ·
  m3 cost wording's global "≤2×" exceeds the proof (no ADR-0007 clause 7 violation — ordinary writes still do
  not rescan the full ROOT).
- **Routing decision**: SA9's MAJOR is closed by evidence (fresh SA8 implementation conflict recheck over the
  final production diff), never by arguing it away. Because a fresh delivery group is required after a reject and
  the same round can also absorb the reviewer-specified MINORs, the Controller dispatched **one** SA3
  remediation round first (docs/comments + one defensive-branch fix + two test-assertion strictness items), then
  SA8 final recheck, then a fresh SA9∥SA10 group. SA9-m2/m3 were included because SA9 supplied exact remedies and
  left the choice of remedy to the implementation; had any zero-flip lock flipped they were to be reverted and
  reported instead.

## SA3 iteration 1 (MINOR closure) — `sa-719ed2c5-2c6c-4862-867b-d986378c3a12`

- Closed SA4-m1 (`navigateLiveForSet` now returns `{ node: step.node }`; declared type == runtime shape),
  SA4-m2 (helper `walkSite` map branch `return` → `continue`, line 243), SA4-m3 (D-1 implementation note in the
  shipped record's R2.5 block L1040-1042 + design §7.5 L306 + a §14 row attributed to SA4-m3; docs-only).
- Gates re-run: contract 25/25 exit 0 · A-6 69/69 exit 0 · doc-runtime 44 files / 994 tests exit 0 with
  0 Type Errors plus a fresh read-only base copy (`git archive c3ea497` → `/tmp/sa3-i1-base`, **no stash**)
  43 files / 955 tests exit 0 ⇒ +1 file / +39 tests · the iteration-0 four runner-noise entries did not
  reproduce (noise file byte-identical to base, sha256 `8f2912b7…`) · root `pnpm typecheck` exit 0 with 0
  `error TS` · root `pnpm test` exit 0, 496 files / 6123 tests, 0 Type Errors.
- Controller spot-check of the two code closures in the final tree: `+  return { node: step.node };` and
  `if (childLive === undefined) continue;` (helper:243).

## Delivery commit (before the final review group)

- **Local commit `17b3237846853a965c2f12b04456477eb7dab91a`** on `mabf/issue-486` — 20 paths staged exactly:
  the 11 ALLOW paths (9 tracked modifications + 2 new test files) plus the Host brief, the dispatch log and the
  six SA artifacts produced so far. Nothing outside the ALLOW list; nothing pushed.
- `git diff --cached --check` first flagged `wiki/raw/task_issue-486.md:52 new blank line at EOF` (the same class
  as #482); the trailing blank line was trimmed in that wiki artifact, re-staged, and the check then passed with
  exit 0 before the commit.
- Base re-checked at commit time from the Issue body `## Parent` → PR #485 (`OPEN`, head
  `spec/483-doc-runtime-payload-driven-union-build` @ `c3ea4977…`), `git fetch` confirmed `c3ea497` is still the
  parent of the commit ⇒ 0 behind / 1 ahead, **no rebase needed**.
- `mabf_runner_refresh_workspace_head` → Host identity `mabf/issue-486` @ `17b3237`; inspect confirmed the same.
- **Registration comment (SA8 B10 + B1) posted**: `7314137827`, `updated_at 2026-12-01T14:22:10Z`, author
  `welltop-jim-wang`, `MEMBER` — registers R-batch (batch-envelope sibling-set carrier re-selection; pre-existing,
  not fixed, not locked, separate ticket), the AC2 single-operation-chain limitation, R-legacy (existing
  wrong-carrier documents incl. the keep-root branch), R-dead (`prepareCommit` dead branch), R-absent-intermediate
  (correct S6 domain rejection, no change), R-ctx (no `CONTEXT.md` term), plus the non-blocking parent-PR #485
  pointer correction (baseline「提取设计记录 §4.4」→ materialize-root design record §4.4), the zero-diff boundary
  confirmations and the `rootEntries` deviation.
- Issue comments re-read after the registration: 1 total (`7314137827`); no Owner requirement was added, and the
  zero-comment state at round start means no Owner feedback had to be mapped.

## Implementation review group `rg-486-impl-iter0` — both terminal

- **SA8 `sa-fdc4f96f-4451-4e39-aace-25f16873aae1` → verdict `clear`**, `requiresConflictRecheck = false`.
  12 items = 4 implements-existing-decision ((a)(e)(f)(g)) + 8 no-conflict ((b)(c)(d)(h), deviation D-1,
  observations O-1..O-3); 0 hard-conflict, 0 evolution-required, 0 new override. Verified against the real diff:
  the new `DerivedInvariantError` exists only in `detached-build.ts` (15 throws) while the 7 baseline files keep
  identical per-file counts; `navigateLive`→`navigateSteps(readTerminal=true)` differs only by a trivially-true
  guard with the three throw texts byte-identical; `childNodeOf`, `matchesView`/`admitsPath`/`probeUnion`/
  `resolveNode`/`carrierCompatible`/`logicalValuesEqual` and the `UnionViewMismatchError` class byte-identical;
  the sentinel is still only thrown from `resolveNode`; `navOrReject` identical with the 4th call site wrapping
  `navigateLiveForSet`. **Deviation D-1 ruled no-conflict.**
- **SA4 `sa-3671c0bc-7c5b-42a1-81e0-431122c8efa8` → verdict `approve`** (0 BLOCKER / 0 MAJOR / 6 MINOR),
  `requiresConflictRecheck = false`. Value-driven construction verified end to end: `BuildSite` threading,
  `resolveBuildSite` two-tree walk with entry normalization (`relPath=[]`), `pickUnionMember` =
  declaration-order first value-legal member (D2/D4), `valueLegal` delegating solely to public
  `applyMutationAtBoundary` with the kind-pair table checked exhaustively against vfsl `evaluate.ts` (no legal
  shape rejected), no cross-member retry, parity fallback first-constructible with the F6 text verbatim, walker
  fallback member 0, `rootEntries` value-driven. Seam separation holds (navigation reads neither
  `derived.values` nor `discriminator`). **D-1 ruled accept (sound, minimal, no legal-baseline hole)**; all SA8
  design-phase bindings B4/B5/B6/B8/B11/B12 upheld. **Gate honesty independently cross-read against SA3's own
  logs**: gate 1 red 15/10 → green 25; gate 2 red-1 55 → red 13/56 → green 69; gate 3 base 43/955 + 4 noise →
  final 44/994 with the **same 4** entries (same file/lines/text, inside DENY `packages/ws-replication/**`);
  gate 7 496 files / 6123 tests / `Type Errors no errors` / no ELIFECYCLE (6084+25+14 = 6123, 495+1 = 496).
  MINORs: m1 `navigateLiveForSet` return-shape mismatch · m2 helper `walkSite` `return` should be `continue`
  (unreachable on legal baselines) · m3 design §7.5 implementation-order note · m4 defensive-posture difference
  (unreachable, no action) · m5/m6 observations. **Controller decision**: m1/m2/m3 closed mechanically in a
  dedicated SA3 iteration before the commit rather than deferred, because m1/m2 touch the very seam and
  assertion helper the ticket adds and m3 is artifact consistency; m4/m5/m6 accepted non-blocking.

## Implementation round (SA3 `sa-6f11ef7b-c945-4146-89d8-bb1144feea94`)

- **Red-first pre-proof at HEAD `c3ea497`**: existing 40 A-6 `CASES` green under new dimension 2 + P1 (55 passed);
  new contract file 25 tests → 15 red / 10 green; A-6 `CASES` +14 → 13 red / 56 green. Red evidence reproduces
  SA6 §5's three polarities verbatim.
- **After implementation**: contract 25/25, A-6 69/69, doc-runtime 44 files / 994 tests (4 `Unhandled Source
  Error` runner-noise entries proven base-identical by re-running the same command on `c3ea497`), zero-flip +
  connected-surface 20 files / 298, root `typecheck` exit 0 (15 projects), root `pnpm test` **496 files / 6123
  tests / 0 Type Errors / exit 0**, `install --frozen-lockfile` under pnpm 10.28.2 exit 0, `git diff --check`
  clean, zero-diff set clean over tracked+untracked, no `skip`/`only`/`todo`/`it.fails`, `package.json` exactly
  one line 0.3.1→0.3.2, and the B4/B5/B6/B8 static checks all hold.
- **Controller independent verification**: change set = exactly the 11 ALLOW paths (9 modified + 2 new test
  files) plus pipeline artifacts; `extract.ts`/`carrier.ts`/`materialize.ts` provably comment-only; DENY set
  (`docs/**`, `packages/vfsl/**`, `index.ts`, `install-verify.ts`, `fatal.ts`, `replace.ts`,
  `create-initial-document.ts`, `schema-replace.ts`, `pnpm-lock.yaml`, root `package.json`, `domains/**`) has
  zero diff; version line is `0.3.2`. HEAD still `c3ea497`, nothing committed.
- **Registered deviations**: D-1 `rootEntries` structural-shape pre-check ordered before `normalizeSite` to keep
  the existing hand-made-derivation E200/E206 throw channels (a regression in the DENY-locked
  `namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts:643` δ lock appeared when normalizing
  first; legal map/union shapes behave exactly per design) · D-2 base-identical runner noise · D-3 temporary
  probe removed · D-4 temporary `git stash` for the base-equivalence rerun with sha256-verified restore (no
  commit, no history change) · D-5 pnpm wrapper.

## Design review group `rg-486-design-iter0` — both terminal

- **SA8 `sa-887aae47-cfbd-43ce-92bf-f40008e9553d` → verdict `clear`**, `requiresConflictRecheck = true`.
  17 comparison items: 5 implements-existing-decision, 12 no-conflict, **0 evolution-required, 0 hard-conflict,
  0 new override**. Five §16 surfaces: S1 no-conflict (baseline D6 pointer is a cosmetic typo — content anchor
  「buildUnion D5 首个成功成员胜」uniquely hits `task_doc-runtime-materialize-root_design.md` §4.4/L46/L413;
  registered in five places, non-silent; no return to PR #485; Host relays a one-line pointer fix
  non-blocking) · S2 implements-existing-decision (ADR-0007 clause 2 names create/replaceSchema/set([]) as
  legality-establishment points incl. carrier topology; in scope via D2「全部构造」+ AC3 + baseline §1
  naming `materializeRoot`) · S3 implements-existing-decision (#482 R9/D10 constrains the **navigation and
  extraction** seams; all value-tree consumption lands on the construction seam, authorized by baseline
  D2/D3 — "this ticket authorizes it, not a #482 regression") · S4 no-conflict (E204 reachable set does not
  expand, R-7 preserved, E205 only narrows) · S5 no-conflict (owner ruling is authoritative; no ADR clause
  requires E204 for that state; no ADR annotation needed under D5). Required actions B1–B12 + RB-a/RB-b:
  B2/B7/B9 are design-text fixes, the rest are implementation-round bindings.
- **SA2 `sa-f7976ca0-4ca2-4929-b165-dc8119621761` → verdict `approve`** (0 BLOCKER / 0 MAJOR, 7 MINOR,
  each falsifiable and routed). Independently source-verified: K1 value-legality parity (`validateUnion`
  accept ⇔ ∃ countIssues===0 ⇒ `pickUnionMember ≠ undefined`; `validateSubtree` unexported, `exports` only
  `.`), K2 `BuildSite` threading (`index.ts` L13-53 untouched; all 9 `buildDetachedValue` + 6
  `buildTopEntries` call sites enumerated; `evaluate.ts` two-tree pair table exhaustively covered ⇒ the new
  builder throw is hand-made-only), K3 no-retry soundness, K4 `rootEntries` scope (all 6 `buildTopEntries`
  callers are validate-then-build). Independently endorsed all 5 residual surfaces; routed §15 m1–m7 into
  the design revision round with m1 explicitly gating the SA3 helper.
- Routing decision: one documentation-only SA1 revision round (both reviewers demand it; SA8 "不改变任何决策面",
  SA2 "approve → SA3 after the revision"), then SA3. No re-review of SA2/SA8 is required because no decision
  surface changes — the mandatory delivery gate remains the fresh SA9∥SA10 group.
