# Task #478 — Controller dispatch log

- Issue: nomicore-ai/nomicore#478 — Ticket(ws-replication)：peer OPEN 在途窗口 maxConcurrentOpensPerConnection（tracer bullet，ADR 0036）
- Worktree: /home/wangjian/nomicore-fix-issue-478
- Branch: mabf/issue-478
- Round: 1
- Controller run: controller-nomicore-ai-nomicore-478-1795920755876-host-recovery-1795920755876

## Authoritative base (resolved 2026-11-29, round 1)

- Issue body `## Parent` → PR #477 (`spec/476-peer-open-in-flight-window`), state OPEN, not cross-repo.
- `headRefName` = `spec/476-peer-open-in-flight-window`, `headRefOid` = `d75bfff98116571cbb6da1c422e757bc4c6c71d8`.
- `origin/spec/476-peer-open-in-flight-window` fetched = `d75bfff98116571cbb6da1c422e757bc4c6c71d8`; worktree HEAD equals base head (no rebase needed).
- Cached `mabf.base-branch` = `docs/namespace-diagnostic-change-log` (stale diagnostic only; not used).

## Issue feedback

- `gh api repos/nomicore-ai/nomicore/issues/478/comments --paginate` → 0 comments. No owner requirements beyond the Issue body.

## Dispatch log

| # | Stage | SA role | phase | iteration | Host dispatch id | Notes |
|---|---|---|---|---|---|---|
| 1 | acceptance-contract | mabf-sa6 | acceptance-contract | 0 | sa-f9e19096-339e-41c9-b074-be9325dd3795 / child 136cf2dc-9c67-44b3-8107-fb051ccf7fcd | diagnose incident + pin acceptance contract → `wiki/raw/task_478_sa6_acceptance_contract.md`；verdict=approve；O1 BLOCKING 交设计阶段裁定 |
| 2 | design | mabf-sa1 | design | 0 | sa-8770b096-66c9-4ea5-9285-d88524702d66 / child c9702439-7ae5-4908-8274-d86de01a511e | 机制/FIFO 泵/O1 裁定/文件级清单/测试设计/文档同步 → `wiki/raw/task_478_sa1_design.md`；`requiresConflictRecheck=true` |
| 3 | design-review | mabf-sa2 | design-review | 0 | sa-3798facc-fe50-4150-8ca8-bc5884b49916 / child 827976fb-7569-486c-b90f-77afe1caab5d | reviewGroup `rg-478-design-iter0` 成员 A → `wiki/raw/task_478_sa2_review.md`；verdict=**approve**（0 BLOCKER/MAJOR，M1–M9 MINOR 交实现吸收；必填 limits 成员体例判定为一致/非破坏） |
| 4 | conflict-gate | mabf-sa8 | conflict-gate | 0 | sa-4097c289-bcff-4656-860f-45be94a8eef7 / child f4dacd0b-27f0-4f60-a736-ea13bd486fc9 | reviewGroup `rg-478-design-iter0` 成员 B → `wiki/raw/task_478_sa8_conflict_gate.md`；verdict=**clear**（0 hard-conflict，2 evolution-required 由 ADR 0036 append-only 修订段闭合） |
| 5 | implementation | mabf-sa3 | implementation | 0 | sa-b997f3c7-2594-4ac9-8a6e-6d4ba654430d / child 5e381bf2-2a6f-4169-bc46-3fa619425300 | TDD：红灯先行 case ⑩ → 机制 + 文档 + ADR 修订段；吸收 M1–M9 → `task_478_sa3_red_evidence.md` / `task_478_sa3_implementation_notes.md` |
| 6 | implementation-review | mabf-sa4 | implementation-review | 0 | sa-6a15ee8d-71ec-43c6-812a-a13ef951810b / child d785cd80-bbc3-4a22-be8a-e90ef8165731 | reviewGroup `rg-478-impl-iter0` 成员 A → `wiki/raw/task_478_sa4_review.md`；静态审实现+测试+金标维护+文档 |
| 7 | conflict-gate (impl) | mabf-sa8 | conflict-gate | 0 | sa-1cd6519f-9fab-4791-8066-d440ce97db95 / child da1cbd67-7a17-4626-aa03-76d61c20c62d | reviewGroup `rg-478-impl-iter0` 成员 B → `wiki/raw/task_478_sa8_conflict_gate_impl.md`；复查 ADR 修订段/协议 §7.1/§17/§24.5/代码边界 |
| 8 | implementation-review | mabf-sa4 | implementation-review | 0 | sa-6a15ee8d-71ec-43c6-812a-a13ef951810b / child d785cd80-bbc3-4a22-be8a-e90ef8165731 | reviewGroup `rg-478-impl-iter0` 成员 A → `wiki/raw/task_478_sa4_review.md`；verdict=**approve**（0 BLOCKER / 0 MAJOR / 4 MINOR） |
| 9 | conflict-gate (impl) | mabf-sa8 | conflict-gate | 0 | sa-1cd6519f-9fab-4791-8066-d440ce97db95 / child da1cbd67-7a17-4626-aa03-76d61c20c62d | reviewGroup `rg-478-impl-iter0` 成员 B → `wiki/raw/task_478_sa8_conflict_gate_impl.md`；verdict=**clear**（设计期 2 项 evolution-required 已闭合） |
| — | controller | — | — | — | local commit `1fa4380` | 精确暂存 SA3 changed paths + 证据 artifact；`git diff --cached --check` 通过（修掉 Host brief 尾部空行）；base 复核 = d75bfff 未前进，无需 rebase |
| 10 | final-verification | mabf-sa7 | final-verification | 0 | sa-540ac690-ae90-4186-8053-5dd4837c8c36 / child 135f7b69-bee2-49ed-b5ac-206a756e3d9a | 动态终验 1fa4380：⑩①②⑥⑧⑨ + 7 释放出口 + 红灯真实性 → `wiki/raw/task_478_sa7_final_verification.md` |
| 11 | final-verification | mabf-sa7 | final-verification | 0 | sa-540ac690-ae90-4186-8053-5dd4837c8c36 / child 135f7b69-bee2-49ed-b5ac-206a756e3d9a | 动态终验 1fa4380 → `wiki/raw/task_478_sa7_final_verification.md`；verdict=**approve**（0 行为偏差；⑩①②⑥⑧⑨、7 出口、红灯真实性 16 红/10 绿、⑥ 两侧字节相同） |
| — | controller | — | — | — | local commit `76bdd04` | 仅追加 SA7 证据工件 + dispatch log；base 复核仍 d75bfff，无 rebase |
| 12 | standards-review | mabf-sa9 | standards-review | 0 | sa-ae63ff38-7496-43f8-99af-e10ae1073ec9 / child 80e11a8b-9377-4735-9d91-b702c1d0dd82 | reviewGroup `rg-478-final-iter0` 成员 A → `wiki/raw/task_478_sa9_standards_review.md` |
| 13 | spec-review | mabf-sa10 | spec-review | 0 | sa-c0654dce-d430-4736-aa0c-8f4eee28d717 / child 305166d2-6dbb-4cf7-9998-fa3715c09e90 | reviewGroup `rg-478-final-iter0` 成员 B → `wiki/raw/task_478_sa10_spec_review.md`；逐 14 checkbox 判定 |
| 12 | standards-review | mabf-sa9 | standards-review | 0 | sa-ae63ff38-7496-43f8-99af-e10ae1073ec9 / child 80e11a8b-9377-4735-9d91-b702c1d0dd82 | reviewGroup `rg-478-final-iter0` 成员 A → `wiki/raw/task_478_sa9_standards_review.md`；verdict=**approve**（0 BLOCKER/MAJOR；4 MINOR 不阻断；root 门交 CI 为合并硬前置） |
| 13 | spec-review | mabf-sa10 | spec-review | 0 | sa-c0654dce-d430-4736-aa0c-8f4eee28d717 / child 305166d2-6dbb-4cf7-9998-fa3715c09e90 | reviewGroup `rg-478-final-iter0` 成员 B → `wiki/raw/task_478_sa10_spec_review.md`；verdict=**approve**（14/14 AC 满足；2 MINOR 不阻断） |
