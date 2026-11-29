# MABF Task Brief

Repository: nomicore-ai/nomicore
Issue: #479
Title: Ticket(ws-replication)：OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036）
State: open
Issue updated at: 2026-11-29T04:35:03Z

## Issue body

## Parent

PR #477（spec/476-peer-open-in-flight-window）

## What to build

把 ADR 0036 窗口的生命周期边逐条钉死并跑通集成门：证明 controller 离开 `opening` 的每个出口都恰一次释放槽位（ns ERROR 拒答、open 超时含 no-sink 零应答路径、removeTarget、连接失联），ready 态动态 `addTarget` 在满窗时排队而非拒绝或 burst，断线重连从空窗起步；核实 ADR 登记的事件序变化在既有测试矩阵中零金标翻转；既有 real-transport 测试族与根级 typecheck / test 全绿。

本票以测试与回归为主。若发现 #478 的实现偏离 ADR 0036（某出口漏释放 / 重复释放、守卫失效、排队期烧 open timer 等），在本票 PR 中记录并修复，不得以改测试预期的方式掩盖。

## Acceptance criteria

- [ ] 用例 ③：OPEN 被 Hub 以 ns ERROR 拒答 → 该槽位释放、下一个排队 target 按序 `startOpen`。
- [ ] 用例 ④：连接 ready 且窗口已满时 `addTarget` 新 target → 立即为 `targeted` 且不发 OPEN、不武装 open timer；任一在途 target 结算后该 target 自动打开（FIFO，位于既有等待者之后）。
- [ ] 用例 ⑤：含 ≥5 活跃 target 的连接断线（temporary failure → backoff）重连后，新连接首个 tick OPEN 帧 ≤ 上界，无上一代残留槽位。
- [ ] no-sink 路径：Hub `resolveSessionSink` 返回 `undefined`（零 wire 应答）的 target 在 open 超时后释放槽位并走既有 `NAMESPACE_TIMEOUT` → failed / 恢复性重建轨道；窗口不死锁、不新增超时。
- [ ] `removeTarget` 于 `opening` 期（→ `closing`）与连接失联投影（→ `disconnected`）均释放 / 归零，无重复释放与计数漂移。
- [ ] 事件序登记核实：既有断言 `channel-state-changed` 的测试文件全量回归，预期零金标翻转（`disconnected → targeted` 边沿整体前移到首个 `targeted → opening` 之前）；若有翻转，按 ADR 0036 登记更新金标并在 PR 注明依据。
- [ ] 既有 real-transport 测试族全绿（回归门，不要求新增用例）。
- [ ] 根 `pnpm typecheck` 与根 `pnpm test` 全绿（生命周期变更硬门）。
- [ ] 测试纪律同 #478（外部行为断言、零源码 grep、零 skip/only/todo、零 mock 被测对象、零新缝）；`git diff --check` 干净；PR 不关闭 tracking issue #476。

## Blocked by

- #478


## Comments
