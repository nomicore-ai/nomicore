# Task #479 — Controller dispatch log

- Issue: nomicore-ai/nomicore#479 — Ticket(ws-replication)：OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036）
- Worktree: /home/wangjian/nomicore-fix-issue-479
- Branch: mabf/issue-479
- Round: 1
- Controller run: controller-nomicore-ai-nomicore-479-1795926907294-host-recovery-1795926907294

## Authoritative base (resolved 2026-11-29, round 1)

- Issue body `## Parent` → PR #477 (`spec/476-peer-open-in-flight-window`), state OPEN, not cross-repo.
- `headRefName` = `spec/476-peer-open-in-flight-window`, `headRefOid` = `c3e140803fdefec5dc164d15a549f697ca308bfc`.
- `origin/spec/476-peer-open-in-flight-window` fetched = `c3e140803fdefec5dc164d15a549f697ca308bfc`; worktree HEAD equals base head (`rev-list` 0/0), no rebase needed.
- `Blocked by #478` — merged on base as PR #480 (`c3e1408` merge commit); dependency satisfied.

## Issue feedback

- `gh api repos/nomicore-ai/nomicore/issues/479/comments --paginate` → `[]` (0 comments). No owner requirements beyond the Issue body.

## Dispatch log

| # | Stage | SA role | phase | iteration | Host dispatch id | Notes |
|---|---|---|---|---|---|---|
| 1 | acceptance-contract | mabf-sa6 | acceptance-contract | 0 | sa-c3634b0d-6b32-4742-8cde-7ac184281c2d / child b174dfc2-8557-4b8b-85b2-08d378262b31 | 诊断 #478 实现 vs ADR 0036 生命周期边 + 逐 AC 覆盖矩阵 → `wiki/raw/task_479_sa6_acceptance_contract.md`；verdict=**approve**（决策 1/2/3/5/6 无偏差；D1=≤窗口混合 d/t 重连投影序偏离 ADR 修订段，`peer-connection.ts:801–809` 最小修复面；AC ③④部分、no-sink 未覆盖、⑤⑥⑦⑧只回归） |
| 2 | design | mabf-sa1 | design | 0 | sa-42d82fde-47f1-45ff-a905-a5e80b31bf4c / child 5e366fb0-9857-4655-abf9-2f7dcb00b837 | D1 修复设计（`pumpOpens(only?)`，唯一生产面 `peer-connection.ts` ≈6 行）+ 9 个 it 测试设计（L1–L8b）+ 回归/门禁计划 + 文档同步判定 → `wiki/raw/task_479_sa1_design.md`；`requiresConflictRecheck=true`（改动落在 ADR 0036 决策 4 ≤窗口分支） |
| 3 | design-review | mabf-sa2 | design-review | 0 | sa-ac9f1442-2fdd-4f94-b11b-2ed2439b3029 / child 22df5b32-2d7e-440b-befd-bb1c92efc14d | reviewGroup `rg-479-design-iter0` 成员 A → `wiki/raw/task_479_sa2_review.md`；verdict=**reject**（1 MAJOR F-1：L3 夹具 `random:()=>0` 使退避 0 延迟，破坏「HEAD 上恰 L7 红」红灯先行门；5 MINOR F-2–F-6；D1 修复设计本身经逐行核验成立） |
| 4 | conflict-gate | mabf-sa8 | conflict-gate | 0 | sa-47bc8799-c555-44f4-a8e4-4c4a867e3b3c / child 9b3bb292-7809-4310-a7ef-65aa509e19f7 | reviewGroup `rg-479-design-iter0` 成员 B → `wiki/raw/task_479_sa8_conflict_gate.md`；verdict=**clear**（0 hard-conflict / 0 evolution-required；D1 修复 = 实现回归 ADR 0036 `:97`，无需 ADR 修订或 supersede；wire/公共面/Hub 侧零触碰） |
| 5 | design (revision) | mabf-sa1 | design | 1 | sa-d89bf189-33fd-44ec-ba8d-3b2df457209d / child f7b40880-c816-49ab-a65d-5641b77ca612 | SA2 reject 路由回 SA1：原位修订 `wiki/raw/task_479_sa1_design.md`；F-1 改 `random:()=>0.999` + `settle()` 后取样（delay≈4.995ms > 取样点 5001）；F-2 门 4 收口为硬红线 `Test Files 15 passed (15)`；F-3 `lostBoundaryIndex` 可机器判定；F-4 L4 事件型精确 4 型 `toEqual`（经核实 C11 冻结的是字段/ wire 型集，故未复制）；F-5/F-6 措辞与主判别口径；追加 iteration 1 修订记录。SA2 §15 明示修订后无需重跑完整设计评审 |
| 6 | implementation | mabf-sa3 | implementation | 0 | sa-7c73476e-0f8d-42cd-a5c5-e3b91a74d782 / child 640c6ac7-6e1d-4a7c-91fc-4929bea48a3c | TDD 完成：`peer-connection.ts` 30 行 diff（22+/8−，含注释；`pumpOpens(only?)` + `openActiveTargets` ≤ 窗口 `pumpOpens(controller)`）；新测试文件 1356 行 / 9 it；红灯先行 RUN3/4/5 恰 L7 红；修复后 9/9、#478 26/26、15 文件 `Test Files 15 passed (15)`（216 用例）、全包 103/1017、real-transport 4/8、包 tsc 0 错、`git diff --check` 干净；工件 `task_479_sa3_red_evidence.md` / `task_479_sa3_implementation_notes.md` |
| 7 | implementation-review | mabf-sa4 | implementation-review | 0 | sa-a8ccee40-bc39-453f-9bb6-068f5bdec3c2 / child 2165a18c-8907-418a-a425-81d5a63d0c43 | reviewGroup `rg-479-impl-iter0` 成员 A → `wiki/raw/task_479_sa4_review.md` |
| 8 | conflict-gate (impl) | mabf-sa8 | conflict-gate | 0 | sa-b5926e89-de2e-46d7-9bc4-8371cb98cf64 / child 06749f06-fabb-4e64-8d51-d3d406c567e3 | reviewGroup `rg-479-impl-iter0` 成员 B → `wiki/raw/task_479_sa8_conflict_gate_impl.md` |
| — | controller | — | — | — | env prep | worktree 无 `node_modules`；用 corepack 钉定 `pnpm@10.28.2` 执行 `pnpm install --frozen-lockfile --prefer-offline`（job bash-51a442af8a974288，exit 0，505ms）；冒烟 `ws-replication-issue478-open-window.test.ts` 26/26 绿（job bash-7c4e8f155f1d4eca） |
