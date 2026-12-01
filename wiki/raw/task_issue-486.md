# MABF Task Brief

Repository: nomicore-ai/nomicore
Issue: #486
Title: Ticket(doc-runtime)：union 路径构造节点改由 payload 值驱动——修复同键异载体 F7 误拒 / 错误载体提交 / absent optional E205（#483）
State: open
Issue updated at: 2026-12-01T12:07:32Z

## Issue body

## Parent

PR #485（spec/483-doc-runtime-payload-driven-union-build）

## Task Type

bug

## What to build

让 union 穿越路径上的合法写按 **payload 值**选构造节点、落**正确载体**：#483 (A)–(F) 六个场景全部达到期望——同键异载体成员的字段整值 set / union 数组 insert 不再 F7 400 误拒（(A)(D)）；内层 union 成员切换与 ≥3 重叠成员不再提交错误载体、其后的嵌套写恢复 204（(B)(C)）；`set([])` 与 kind=target 在 union 节点上的构造载体正确（(E)）；成员内 absent optional union 字段整值 set 不再 E205「内部错误」（(F)）。

设计基座（owner 裁决，**不得与之矛盾**）：父分支 `wiki/raw/task_issue-483_design_baseline.md`。源报告与证据层：#483。

**裁决要点**（详见基线 §2）：
- **D1 值驱动原则**：构造节点由 S6 已算出的 proposed 边界值决定；旧 live 视角只用于导航定位写入位。
- **D2 R-1 `buildUnion`**（doc-runtime `detached-build`，非 vfsl）：首个构造成功 → **首个按值合法成员（声明序）**；找不到则回落首可构造 + parity 锚；判别式零读取。
- **D3 R-2 S7**：set 目标位 / 终段字段 / 数组元素节点取按值合法成员的对应节点、**不读旧视角**（兑现 ADR-0007 #237 条款 4(iii)）；目标位 live 缺席短路直接构造；导航位保持 #482 R-6/R-7，R-6「首个容许成员」只定位、不再决定终段节点。
- **D4 tie-break**：按值合法成员不唯一 → 声明序首个。
- **D5 零 ADR 修订**；ADR-0007 不加注记。**D6** 回写提取设计记录 §4.4 + `carrierMismatchIssue` D9① 注释修正。

**不在本票**：#482 已加固 R-6/R-7/R-12–14 的语义变更；未被任何成员声明的键不进快照（D4 既有口径）；nomic-server 跨仓 e2e 翻转与依赖链升级。

## Acceptance criteria

- [ ] (A)–(F) 全部达到 #483 正文「期望」列；HEAD 复现锚（A/C/D/F 于 0.3.0 实测）转绿。
- [ ] (B)(C) 之后的嵌套写（`set ….v.q = 2` / `set content.v.q = 2`）→ 204（#482 后为 R-7 400、HEAD 为 E204）。
- [ ] kind=target / `set([])` 在同键异载体 union 上载体正确（`buildUnion` 源头修复；(F) 的整体 set 绕开亦同）。
- [ ] 既有 A-6 全矩阵 + issue-350/436/441 + #482 锚（AH-1…AH-5）零翻转；零 `it.fails` / skip / only / todo。
- [ ] A-6 扩容落地（基线 §3 清单）：成功面新增「载体拓扑符合按值合法成员」维度；含 (D) 同视角 `[]` / `[{}]` 两形态、(F) 恰 1 update 且读回深等、D4 tie-break、D2 parity 锚。
- [ ] 设计记录 §4.4 回写 + `carrierMismatchIssue` D9① 注释修正；`docs/adr/` 零 diff。
- [ ] `@nomicore/doc-runtime` 0.3.1 → 0.3.2。
- [ ] doc-runtime 测试全绿（含 fatal、nested-path、carrier、public-surface guards）；根 `pnpm typecheck` 与 `pnpm test` 全绿；`git diff --check` 干净。
- [ ] 测试纪律同 #482：外部行为断言、零源码 grep、零 mock 被测对象、零新公共 API；PR 不关闭 #483、不改动其正文。

## Blocked by

None (can start immediately).


## Comments
