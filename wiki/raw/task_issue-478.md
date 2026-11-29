# MABF Task Brief

Repository: nomicore-ai/nomicore
Issue: #478
Title: Ticket(ws-replication)：peer OPEN 在途窗口 maxConcurrentOpensPerConnection（tracer bullet，ADR 0036）
State: open
Issue updated at: 2026-11-29T02:52:33Z

## Issue body

## Parent

PR #477（spec/476-peer-open-in-flight-window）

## What to build

交付 ADR 0036 的 tracer bullet：一个活跃 target ≥5 的 Peer 对以 `createHubReplicationEdge` 公共工厂装配的 Hub（会话解析慢）重连时不再被 `CONNECTION_POLICY_VIOLATION` 1008 断整条连接，全部 target 按序到达 live。

peer 每连接维持 **OPEN 在途窗口**：上界 = 新配置键 `limits.maxConcurrentOpensPerConnection`（缺省 4，与 Edge 的并发 OPEN 上界齐平）；拿不到槽位的 target 留在 `targeted` 按 `addTarget` 序排队，由 controller 离开 `opening` 的自然释放驱动 FIFO 泵逐个放行；排队期不武装 open timer，等待槽位不会被误判为「Hub 不应答」。wire 零变化、Hub 侧行为零变化、公共事件面零变化；≤4 target 的 peer 行为逐字不变。

实施顺序纪律：**先写事故复现用例**（edge 工厂 shim Hub + Hub 侧会话解析扣住 + 7 target → 断言连接不 1008 且全部 live），在改前 HEAD 上确认必红并在 PR 记录红灯证据，再实现机制使其转绿。

## Acceptance criteria

- [ ] 新键 `maxConcurrentOpensPerConnection` 按 `limits` 键族纪律落地：`ReplicationLimits` 类型成员、缺省 4、启动期响亮校验（正安全整数 ≥ 1；`0` / 负数 / 非整数 / 非数构造期 TypeError）、peer 插件配置键白名单 append-only 接受；Hub 侧校验并携带但**不读取**（Edge 上界仍为模块常数，peer 不 clamp）。
- [ ] 结构守卫测试：缺省值 ≤ Edge 的 `MAX_CONCURRENT_OPEN_ADMISSIONS`（两侧锁步）。
- [ ] 在途计数派生自 controller `opening` 态（无独立计数器）；窗口门控 `startOpen()` 调用本身；controller 状态迁移唯一单点在 `from === 'opening'` 时经 controller 宿主 facet（内部接口，不进公共面）通知连接层泵一次——覆盖 OPEN_OK / ns ERROR / open 超时 / removeTarget / 连接失联 / GOAWAY 静默 / fatal 全部出口恰一次释放。
- [ ] 泵按 controller 插入序（= `addTarget` 序）FIFO，触发点恰三处：ready（先把全部活跃 `disconnected | failed` 投影 `targeted` 再泵，现状投影语义不变）、ready 态 `addTarget` 新 controller、任一 controller 离开 `opening`；泵守卫 `connState === 'ready' && !goawayActive`；离开 ready 无显式清零（派生计数随 `disconnected` 投影归零）。
- [ ] 用例 ⑩ 事故复现：改前 HEAD 必红（PR 记录）、改后必绿——edge 工厂 shim + Hub 侧 registry open 扣住 + 7 target，连接不 1008、全部 live。
- [ ] 用例 ①：10 target、Hub 侧 OPEN_OK 延迟——任一时刻 `opening` ≤ 4、其余恒 `targeted`、Hub 侧同 tick OPEN 帧 ≤ 4。
- [ ] 用例 ②：逐个放行 OPEN_OK 后按 `addTarget` 序泵至全部离开 `opening`。
- [ ] 用例 ⑥ 负控：≤4 target 的 peer OPEN 帧时序与 `channel-state-changed` 事件序逐字不变。
- [ ] 用例 ⑧ 可配置生效：设 2 → 同 tick `opening` 恰 2；设 10 → 10 个 target 同 tick 全部 `opening`。
- [ ] 用例 ⑨：非法值构造期 TypeError 响亮；插件配置路径接受新键有测试。
- [ ] 观测面零变化：不新增事件型 / 字段 / 错误码 / 状态或状态边；wire 零变化；Hub 侧行为零变化。
- [ ] 协议文档同步：§7.1 新增规范性一句（peer 每连接在途 OPEN 不得超过 `maxConcurrentOpensPerConnection`，超额 target 留在 `targeted` 按到达序等待）；§17 上限表登记该键（缺省 4、约束 ≥ 1、peer 侧生效 / Hub 侧携带不读）+ 校验块一行 `maxConcurrentOpensPerConnection >= 1` + 「值超过对端 edge 工厂上界 ⇒ 必撞 1008」登记；§24.5「≤4 并发 OPEN」改述为「协议 §7.1 已对 peer 立约，Edge 据约收口」；§15.1/§16 零改动。包 AGENTS.md 边界行补窗口纪律。
- [ ] 测试纪律：只断言外部行为（wire 帧 / observer 事件 / `getNamespaceState` 投影 / close code / TypeError）；零源码 grep（导出常量结构守卫除外）、零 skip/only/todo、零 mock 被测对象；使用既有 driver 缝（`boot()`、`createHub` 注入 edge 工厂 shim、`wrapHubRegistry` 扣住 Hub 侧 open、`peerObserver`、`limits`、`deferTask` / `advanceMs`、`waitFor: 'none'`），零新缝。先例：issue #254 timeout-recovery 族、issue #420 shim-matrix、auth-lifecycle-red / sa6-hardening-g1-g2-red 多 target 用例、issue #244 / #295 键校验用例、路由键偏移结构守卫族。
- [ ] 包 typecheck + 包内全量测试绿；`git diff --check` 干净；PR 不关闭 tracking issue #476。

## Blocked by

- None (can start immediately)


## Comments
