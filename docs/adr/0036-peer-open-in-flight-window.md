# ADR 0036：Peer 侧 OPEN 在途窗口——履行 Edge 的并发 OPEN 上界

日期：2026-11-29

状态：已接受（设计敲定：本会话评审；影响包 `@nomicore/ws-replication`；wire 零变化、公共 API 零变化、Hub 侧行为零变化；实施由后续 spec 承接）

## 背景

`createHubReplicationEdge` 公共工厂的 OPEN 准入管线持有每连接并发上界 `MAX_CONCURRENT_OPEN_ADMISSIONS = 4`（[`hub-edge-host.ts:211`](../../packages/ws-replication/src/hub-edge-host.ts)）：首个 OPEN 到达即 `pendingOpenCount += 1`，覆盖 authorize 在途与宿主 `resolveSessionSink` 解析在途；第 5 个在途 OPEN 到达时 `connectionFatal('CONNECTION_POLICY_VIOLATION', 1008)` 断整条连接（`hub-edge-host.ts:315–317`），全部 namespace 一并失联。该上界**只存在于这一种 Hub 形态**：listen 插件、`listen: false` 插件服务（`createHubSessionHost`）与 γ 异步工厂（`createHubAsyncSessionHost`）全部经 `createHubSessionSink`（[`hub-session.ts:92–102`](../../packages/ws-replication/src/hub-session.ts)）在 OPEN 到达点直接建通道，没有任何并发 OPEN 限制。

参考 peer `createPeerReplication` 对该上界**零履行能力**，三个入口在同一 tick 全量发出 OPEN：

| 入口 | 位置 | 行为 |
| --- | --- | --- |
| 初次 ready / 每次重连 ready | `onHelloAck` → `openActiveTargets()`（[`peer-connection.ts:765–774`](../../packages/ws-replication/src/peer-connection.ts)） | 同步遍历全部 `intent === 'active'` 的 controller，逐个 `startOpen()` |
| 连接 ready 时 `addTarget()` | `peer-connection.ts:305–306` | 立即 `startOpen()` |
| failed/closed controller 被 re-add | `requestRebuild('re-add')` → 重连 → `openActiveTargets()` | 再来一次全量 burst |

`startOpen()` 同步置 `opening` 并武装 open timer（[`peer-namespace.ts:342–346`](../../packages/ws-replication/src/peer-namespace.ts)），OPEN 帧在本地 `registry.open` resolve 后出站（`peer-namespace.ts:404`）。Hub 侧 `settleAdmission` 至少经两次 microtask 才释放槽位，因此**只要 ≥5 个 OPEN 落进 Hub 同一个 tick 就确定性 1008**；是否同 tick 取决于 peer 本地 open 的分散度与 Hub 侧准入耗时两侧竞速——活跃 target ≥5 的 peer 每一次重连都在赌这个竞速。

1008 之后是死局：peer 远端 1002/1008 → `enterBlocked()`（`peer-connection.ts:918–921`），只发 `connection-state-changed{to:'blocked'}`；宿主随后的 `addTarget`（`peer-connection.ts:309–311`）或 `notifyAuthChanged()`（`:335–339`）都走 `requestRebuild` → 重连 → 再 burst → 再 1008。宿主可用面只有 `addTarget / removeTarget / waitForLive / notifyAuthChanged / status`，没有任何一个能履行「在途 OPEN ≤4」。

协议现状：§7.1 只规定「重复 OPEN 合流、每请求有应答」，§17 上限表无 OPEN 并发项；唯一出处是 §24.5（γ 缝章节）把「≤4 并发 OPEN」单方面定性为故障参数。ADR 0032 A4.3 称该水位「原值保留」，但拆分前单体（`feb9ec5^`）只有 `MAX_EARLY_FRAMES = 16`（HELLO 前早到帧）与 `maxConcurrentAssembliesPerConnection = 4`（分块 assembly），从未有过并发 OPEN 上界——它是 #421 在 `HostSessionAdapter` 里新造的。换言之：Hub 对 peer 施加了一条协议从未对 peer 立过的连接级死刑，而参考 peer 按设计必然触犯。

本 ADR 只解决 peer 侧履行能力。Hub 侧把溢出改为排队（根因修复、惠及旧 peer 与第三方 peer）与 peer 侧远端 1008 可诊断性（连接级 ERROR 帧当前被 `peer-connection.ts:585–591` 丢弃）均**显式不在本 ADR 范围**，另票裁决。

## 决策

### 1. 每连接 OPEN 在途窗口：上界可配置，键 `limits.maxConcurrentOpensPerConnection`，缺省 4

peer 每连接维持 OPEN 在途窗口：任一时刻处于在途的 OPEN 不超过 `limits.maxConcurrentOpensPerConnection`。键落在既有 `ReplicationLimits`（与 `maxConcurrentAssembliesPerConnection` 同族命名：连接级并发上界），沿用该族全部纪律——`DEFAULT_REPLICATION_LIMITS` 缺省 4、`validateLimits` 启动期响亮校验正安全整数（约束 ≥ 1）、零运行时 clamp、插件配置经 `LIMIT_KEYS` append-only 接受。

缺省 4 与 Edge 的 `MAX_CONCURRENT_OPEN_ADMISSIONS` 齐平，由结构守卫测试锁步（缺省值 ≤ Hub 常量）。可配置而非固定常数的理由：上界**只存在于 edge 工厂一种 Hub 形态**——listen / `createHubSessionHost` / γ 形态没有它，更大的窗口对它们是纯收益（首屏 OPEN 并发更高）；Hub 侧上界日后可配（Hub 侧排队化另票），固定常数会把对端演进钉死在 peer 发版上。

配置语义的边界（显式登记）：本键**仅 peer 侧生效**。`ReplicationLimits` 与 `LIMIT_KEYS` 是 Hub/peer 共用面，Hub 侧会校验并携带该键，但 `HostSessionAdapter` 不读它——其上界仍是模块常数，直至 Hub 侧另票改读本键（届时自然补齐，无需再动 peer）。值超过对端 edge 工厂上界 = 宿主配置错误，后果确定（`CONNECTION_POLICY_VIOLATION` 1008 → blocked），peer **不** clamp——与 §17「不得运行时 clamp」同向，对端 1008 就是响亮信号；跨端一致性无法在本地校验（对端上界不在本端知识内），故不设跨字段链。

### 2. 门控 `startOpen()` 本身：排队中的 controller 留在 `targeted`

窗口门控的是 `startOpen()` 调用本身，而非 OPEN 帧的出站：拿不到槽位的 controller 保持 `targeted`，open timer 不武装（`armTimer('open')` 在 `startOpen()` 内）——排队期不烧 `openTimeoutMs`，不会把「等槽位」误判成「Hub 不应答」。§16 的 `targeted → opening` 边与全部既有状态语义不变；排队只是让这条边晚一点发生。

### 3. 在途口径 = controller 处于 `opening`；释放点 = 离开 `opening` 的唯一迁移点

在途计数**派生**自 controller 状态（`state === 'opening'` 的 controller 数），不另设计数器。`opening` 自 `startOpen()` 同步置位起、至 controller 离开 `opening` 止，是「OPEN 帧在途」的保守超集（帧出站在本地 `registry.open` 之后）——保守方向正确：多占一会儿槽位只是略降并发，少占才会让 Hub 看到第 5 个在途。

释放点 = controller 离开 `opening` 的**唯一迁移点** `setState`（`peer-namespace.ts:2213–2228`，PN1 纪律；`this.state` 别无写点，`finalize` 亦经此）。覆盖全部出口：OPEN_OK → `bootstrapping | reconciling`；ns ERROR → `failed`；open timer 超时 → `finalize('failed', 'open-timeout')`；`removeTarget` → `closing`；连接失联/静默/fatal → `disconnected`（`onConnectionLost / onConnectionQuiesce / onConnectionFatal`）。实现形态：`setState` 在 `from === 'opening'` 时经 `PeerNamespaceHost` 新增成员通知连接层泵一次（内部接口，不在公共面）。

### 4. 泵：触发点、次序、守卫

泵（`pumpOpens`）= 按 controller Map 插入序（= `addTarget` 序，FIFO）扫描，对 `intent === 'active'` 且 `state === 'targeted'` 的 controller 逐个 `startOpen()`，直至在途计数达到 `limits.maxConcurrentOpensPerConnection` 或无可泵对象。触发点恰三处，与现状的三个 burst 入口一一对应：

1. `onHelloAck` → `openActiveTargets()`：先把全部活跃的 `disconnected | failed` controller 投影为 `targeted`（现状语义不变），再泵；
2. ready 态 `addTarget()` 新 controller：直接泵（新 controller 位于 Map 尾部，FIFO 自然排在前序等待者之后）；
3. 任一 controller 离开 `opening`（决策 3）。

泵守卫与现 `openActiveTargets` 同款：`connState === 'ready' && !goawayActive`。该守卫无需额外收口逻辑即正确——全部连接级收口路径都先迁连接态再投影 controller（`onTemporaryFailure`：`setState('backoff')` 先于 controller 循环；`requestRebuild`：`setState('disconnected')` 先于循环；`enterBlocked`：`setState('blocked')` 先于循环；`stop`：`setState('draining')` 先于循环），收口期间 controller 离开 `opening` 触发的泵被守卫吸收；GOAWAY drain 的 `goawayActive` 在 `quiesceControllersLite` 之前置位（`peer-connection.ts:623` / `:653`）。离开 ready **无需显式清零**：controller 全部投影 `disconnected`，派生计数自动归零；下一次 ready 从空窗起步。

### 5. 缺省取 4 的无竞速论证（对任意 ≤ 对端上界的值同样成立）

peer 在收到应答时释放、随即泵下一个，Hub 是否会瞬时看到第 5 个在途？不会——Hub 的 `pendingOpenCount -= 1` 在应答可能到达 peer 之前已在同步段完成：

- established：`pendingOpenCount -= 1`（`hub-edge-host.ts:498`）**先于** `flushPending → deliverOpen → sink.openNamespace`，OPEN_OK 由宿主 sink 其后异步产出；
- terminal：先 `sendNamespaceReplies` 发 ns ERROR 帧、再于同一同步段 `pendingOpenCount -= 1`（`:570–574`），peer 收帧时代数已释放；
- no-sink：`pendingOpenCount -= 1` 且**零 wire 应答**（`:484–487`，SD-5 登记行为）。

no-sink 出口是唯一没有应答的释放路径：peer 侧槽位由 open timer 超时释放（既有 `NAMESPACE_TIMEOUT` → `failed` → target 仍活跃时经 `requestConnectionRecovery`（`peer-namespace.ts:2407`）走既有恢复性重建轨道）。本 ADR 不为此新增超时或新增应答——no-sink 是宿主 `resolveSessionSink` 返回 `undefined` 的显式部署选择，其可诊断性属 D3 范围。

上述论证与具体数值无关：只要 `maxConcurrentOpensPerConnection` ≤ 对端上界，peer 释放即泵永远不会让 Hub 看到第「上界 + 1」个在途；大于对端上界即确定性撞线（决策 1 登记的配置错误）。缺省取 3 的保守无必要：peer 每个 controller 每次 `startOpen()` 只发一帧 OPEN，Hub「pending 期重 OPEN 合流」路径不会被 peer 触发；释放点已证无竞速，3 只损失首屏并发。

### 6. 观测面与 wire 零变化

不新增事件型、不新增字段、不新增错误码、不新增状态或状态边。排队事实经既有 `channel-state-changed{targeted → opening}` 边沿的延迟可观察，Hub 侧零可观察差异（缺省下它本就只看到 ≤4 在途）。

## 被否决方案

- **Hub 侧把溢出改为排队**（根因修复）：对已发布公共工厂 `createHubReplicationEdge` 是非 append-only 的溢出语义变更，须独立 ADR supersede ADR 0032 A4.3 子句并翻转 OAP-C5b/OAP-C11 测试矩阵；与本 ADR 正交、不互斥。本 ADR 落地后仍建议推进——旧 peer（≤0.6.0）与第三方 peer 对 edge 工厂 Hub 仍会撞线，那是本 ADR 帮不到的人群。
- **缺省取 3**：见决策 5。
- **固定模块常数（不可配置）**：初稿方案。否决理由：上界只在 edge 工厂形态存在，listen/β/γ 形态下固定 4 只是白白压低首屏并发；Hub 侧上界未来可配，固定常数意味着对端每次演进都要等 peer 发版。可配置的代价——宿主可配出 > 对端上界的错配——按 `limits` 既有纪律承接：启动期只校验本地合法性（≥ 1），跨端错配由对端 1008 响亮暴露、不 clamp，与 `maxFrameBytes` 等既有键的跨端错配同类。
- **独立 `openInFlight` 计数器（`+= 1` / `-= 1`）**：多出口释放（OPEN_OK / ERROR / 超时 / remove / 失联 / fatal / quiesce）任何一处漏减即永久缩窗或溢窗，派生自状态零漂移。
- **宿主在 `connection-state-changed{to:'ready'}` 回调里自行节流**：该边沿确在 `openActiveTargets()` 之前同步发出（`peer-connection.ts:487` / `:530`），但 observer 是诊断面不是控制面，回调内唯一可用动作是 `removeTarget`/`stop()`——前者违反 ADR 0012 D7（本地写入靠复制链路自动上行，不得按需挂/摘）。
- **宿主启动期「自己数在途 ≤3 再 add」**：只覆盖启动路径；重连 burst 发生在库内 `onHelloAck` 路径，宿主无法介入。

## 后果

- **协议文档（实施 PR 同步）**：§7.1 新增规范性一句「Peer 每连接在途 OPEN（已置 `opening`、未离开）不得超过 `maxConcurrentOpensPerConnection`（缺省 4）；超额的 target 留在 `targeted` 按到达序等待」；§17 上限表新增配置键 `maxConcurrentOpensPerConnection`（缺省 4，约束 ≥ 1，peer 侧生效；Hub 侧携带不读），校验块加一行 `maxConcurrentOpensPerConnection >= 1`，并登记「值超过对端 edge 工厂的并发 OPEN 上界 ⇒ 必撞 `CONNECTION_POLICY_VIOLATION`(1008)，缺省 4 与之齐平」；§15.1/§16 零改动。§24.5「≤4 并发 OPEN」子句由「单方面故障参数」改述为「协议 §7.1 已对 peer 立约，Edge 据约收口」——Hub 的上界由此获得协议正当性，这正是本 ADR 对 ADR 0032 的关系：不修改其决策 1–5 与附录 A1–A4，只补齐 peer 侧的履约能力。
- **代码落点（实施 PR，公共配置面 append-only）**：`types.ts` `ReplicationLimits`/`ResolvedLimits` 新键（带 doc 注释，对齐 `maxConcurrentAssembliesPerConnection` 的注释体例）；`defaults.ts` `DEFAULT_REPLICATION_LIMITS` 缺省 4；`validate.ts` `positiveSafeInteger(..., 'maxConcurrentOpensPerConnection')`；`plugin.ts` `LIMIT_KEYS` 追加（peer 插件配置路径接受该键）。既有 api 型断言（`*.test-d.ts`）不钉 `ReplicationLimits` 键集，预期零改动。
- **包 AGENTS.md** 边界行补「peer OPEN 在途窗口（ADR 0036）：`startOpen()` 门控、上界 `limits.maxConcurrentOpensPerConnection`（缺省 4 = Edge 并发 OPEN 上界，结构守卫锁步）、在途派生自 `opening`、释放单点 = `setState` 离开 `opening`、泵守卫 ready ∧ ¬goawayActive」。
- **CONTEXT.md** Peer 条目补一句 OPEN 受每连接在途上界约束（可配置、缺省与 Edge 并发 OPEN 上界对齐；本 ADR 随附已改）。
- **测试（实施 PR 硬门）**：fake Hub 延迟 OPEN_OK 可注入，peer 挂 10 个静态 target——① 任一时刻 `opening` ≤4、其余恒 `targeted`；② 逐个应答 OPEN_OK 后按 `addTarget` 序泵至全部离开 `opening`；③ ns ERROR 应答释放槽位；④ ready 态 `addTarget` 满窗时留在 `targeted`，释放后开；⑤ 含 ≥5 活跃 target 的连接断线重连，新连接首个 tick OPEN 帧 ≤4；⑥ 负控：≤4 target 的 peer OPEN 帧时序与事件序逐字不变；⑦ 缺省锁步守卫：`DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection <= MAX_CONCURRENT_OPEN_ADMISSIONS`；⑧ 可配置生效：设 2 → 同 tick `opening` 恰 2；设 10 → 10 个 target 同 tick 全部 `opening`；⑨ 非法值（0 / 负数 / 非整数 / 非数）构造期 TypeError 响亮；⑩ real-transport 动态同构（既有 real-transport 测试族）。既有 15 个断言 `channel-state-changed` 的测试文件零个断言 `from:'disconnected'`，预期零金标翻转，但须全量回归。
- **事件序登记（append-only 范围内的有序变化）**：多 target 重连时，`openActiveTargets` 先把全部活跃 controller 投影 `targeted` 再泵，`disconnected → targeted` 边沿整体前移到首个 `targeted → opening` 之前（原为逐 controller 交错）；≤4 target 的 peer 仅 `targeted → opening` 之后的边沿不变。
- **发布形态**：wire 零变化、Hub 侧行为零变化；公共配置面 append-only（新 `limits` 键，Hub 侧 dormant）；peer 侧行为变化（≥5 活跃 target 的首屏 OPEN 分批）。定性为缺陷修复（恢复「≥5 活跃 target 的 peer 对 edge 工厂 Hub 可连」这一本应成立的行为），无新功能面——新配置键是该修复的配置面而非独立特性——故随 **patch** 发布（`@nomicore/ws-replication` 0.6.1，`@nomicore/yjs-server` 因 `workspace:*` 依赖解析连带 0.6.1），非 breaking。
- **对旧 peer 零帮助**：≤0.6.0 的 peer 对 edge 工厂 Hub 仍会撞线——这是 Hub 侧排队化另票的存在理由，不是本 ADR 的缺口。

## 修订

### issue #478 实施修订（决策 4「先投影全部再泵」按可泵 target 数分支收窄——2026-11-29）

实施 tracer bullet（issue #478）时裁定：决策 4 第 1 条「先把全部活跃的 `disconnected | failed` controller 投影为 `targeted`，再泵」仅在**可泵 target 数（活跃且处于 `targeted | disconnected | failed`）> `maxConcurrentOpensPerConnection`** 时采用；**≤ 窗口**时保留实施前 `openActiveTargets` 的单遍「投影一个、启动一个」顺序（`startOpen()` 仍经连接层泵唯一门，窗口、派生在途计数、释放单点、FIFO 与守卫全部不变）。

两分支均保持决策 4「现状投影语义不变」：每个活跃 `disconnected | failed` controller 仍先投影 `targeted` 再 `startOpen()`；被收窄的只是 ≤ 窗口时**跨 controller** 的交错次序（单遍 vs 两阶段），不是投影语义本身。

本修订解决 ADR 0036 自身的一处内部不相容：后果节「测试（实施 PR 硬门）」⑥（≤4 target 的 peer OPEN 帧时序与事件序**逐字不变**）与后果节「事件序登记」（多 target 重连 `disconnected → targeted` 边沿整体前移、≤4 target 仅 `targeted → opening` 之后不变）对 ≤4 重连给出不同序列。**以 ⑥ 硬门为准**（硬门 > 描述性登记，且与决策 2/6「最小可观察变化」同向）：**事件序登记仅适用于 > 窗口的重连**。依据：Issue #478 验收项 ⑥ 逐字要求 ≤4 target 的事件序不变；按可泵数分支是同时满足两者的唯一形态，且可观察变化严格小于无条件两阶段。

决策 1–3、5–6 与其余后果不变；wire / 公共事件面 / Hub 侧行为零变化。
