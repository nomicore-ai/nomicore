# Issue #478 SA1 设计 — Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`（tracer bullet，ADR 0036）

- 任务：`Ticket(ws-replication)：peer OPEN 在途窗口 maxConcurrentOpensPerConnection（tracer bullet，ADR 0036）`
- 分支 / 基线：`mabf/issue-478` @ `d75bfff`（= `spec/476-peer-open-in-flight-window`；ADR 0036 已在树内，生产实现未开始）
- 输入：`wiki/raw/task_issue-478.md`（Issue body，REST 核验 0 评论）、`wiki/raw/task_478_sa6_acceptance_contract.md`（唯一 SA6 产物，下称「契约」）、`docs/adr/0036-peer-open-in-flight-window.md`（下称 ADR 0036）、`docs/protocols/instance-replication-v1.md`（下称协议）、`packages/ws-replication/AGENTS.md`
- SA8 产物：无（无 conflict report / relevant-decisions）；SA2 评审：本轮（iteration 0）无
- 本文件所有 `file:line` 均在 `d75bfff` 上逐条复核；设计只写设计产物，不含实现代码或可执行测试。

---

## 0. 结论速览

| 项 | 裁定 |
| --- | --- |
| 机制 | 在途 = `state === 'opening'` 的 controller 数（派生，无计数器）；`startOpen()` 唯一门 = `PeerConnectionImpl.pumpOpens()`；释放单点 = `PeerNamespaceController.setState` 在 `from === 'opening'` 时经 `PeerNamespaceHost.requestOpenPump()`（内部 facet，不进 `src/index.ts`）通知连接层泵一次；泵守卫 `connState === 'ready' && !goawayActive`；FIFO = controller Map 插入序 |
| O1 | **hybrid（按活跃数分支）**：可泵 target 数 ≤ 窗口 → 保留 HEAD 单遍「投影一个、启动一个」顺序（≤4 重连事件序逐字不变，Issue ⑥ 升级为硬断言）；> 窗口 → ADR 决策 4 两阶段「先投影全部再泵」。ADR 0036 需 **append-only 修订段**登记该收窄（本 PR 内，见 §7.1） |
| 配置键 | `ReplicationLimits` 新必填成员、`DEFAULT_REPLICATION_LIMITS` 缺省 4、`validateLimits` 追加 `positiveSafeInteger`、`LIMIT_KEYS` append-only；Hub 侧零改动（校验并携带不读；`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 不动；peer 不 clamp） |
| 测试 | 新增 1 个测试文件（纯行为断言、零新生产缝、零 skip/only/todo、零 mock 被测对象）；既有金标维护恰 3 处必改 + 1 处可选（§14.4） |
| 文档 | 协议 §7.1 一句 / §17 上限表 + 校验块一行 / §24.5 改述；§15.1/§16 零改动；包 AGENTS.md 边界行；ADR 0036 修订段；`CONTEXT.md` 零改动 |
| 阻塞 | 无。需设计后 ADR 冲突复查（协议 §7.1 新增规范性句 + ADR 0036 决策 4 收窄 + 新内部生命周期 facet） |

---

## 1. 任务类型、目标和非目标

**类型**：Feature / tracer bullet（ADR 0036 peer 侧履约能力）；不是既有 Bug 的根因修复（Hub 侧排队化另票）。

**目标**（Issue body 逐字承接）：

1. 活跃 target ≥5 的 Peer 对以 `createHubReplicationEdge` 公共工厂装配的 Hub 重连时不再被 `CONNECTION_POLICY_VIOLATION` 1008 断整条连接，全部 target 按序到达 live。
2. peer 每连接维持 OPEN 在途窗口，上界 = `limits.maxConcurrentOpensPerConnection`（缺省 4，与 Edge 并发 OPEN 上界齐平，结构守卫锁步）；拿不到槽位的 target 留在 `targeted` 按 `addTarget` 序排队；排队期不武装 open timer。
3. wire 零变化、Hub 侧行为零变化、公共事件面零变化；≤4 target 的 peer 行为逐字不变。
4. 实施顺序纪律：先写事故复现用例并在改前 HEAD 确认必红、PR 记录红灯，再实现转绿。

**非目标**（契约 §7 逐条承接）：

- Hub 侧把溢出改为排队（ADR 0036 显式另票）；`HostSessionAdapter` 4 槽上界与 1008 语义不动。
- peer 远端 1002/1008 可诊断性（连接级 ERROR 帧当前被 `peer-connection.ts:585–590` 丢弃）——另票。
- wire 任何变化；公共 event/字段/错误码/状态/状态边任何新增；`src/index.ts`/`src/testing.ts` 零新导出。
- `MAX_CONCURRENT_OPEN_ADMISSIONS` 改可配；peer 侧 clamp 或跨端一致性校验。
- 其它 `limits` 键语义/缺省；旧 peer（≤0.6.0）的 1008 行为。
- 不关闭 tracking issue #476（PR 用 `Refs #476`/`Part of #476`；可 `Closes #478`）。

---

## 2. 当前行为与证据锚点

### 2.1 三个 burst 入口（全部直接 `startOpen()`，无窗口）

| 入口 | 锚点 | 现状 |
| --- | --- | --- |
| 初次 ready / 每次重连 ready | `onHelloAck` → `openActiveTargets()`：`peer-connection.ts:487`（`setState('ready')`）→ `:530`（调用）→ `:765–777`（实现） | 单遍遍历 Map 序：`targeted` → `startOpen()`（:769–770）；`disconnected\|failed` → `setState('targeted')` + `startOpen()`（:771–773）；`closed/conflicted` 跳过 |
| ready 态 `addTarget()` 新 controller | `peer-connection.ts:303–306` | 插入 Map 尾部后立即 `startOpen()` |
| re-add / config-change | `peer-connection.ts:293–298`、`:285–291` → `requestRebuild` `:1075–1105` → 重连 → 再次 `openActiveTargets()` | 再来一次全量 burst |

`startOpen()`（`peer-namespace.ts:342–412`）：早退门 `intent !== 'active' || state !== 'targeted'`（:343）→ `setState('opening')`（:345）→ `armTimer('open')`（:346）→ 异步：本地 `registry.open`（:350）后才发 `OPEN_NAMESPACE`（:404–410）。因此 N 个 controller 在同一同步段内置 `opening`，OPEN 帧在微任务内 burst 出站（内存 transport 每帧 `queueMicrotask` 投递：`test/harness.ts:584–591`）。

### 2.2 Hub 侧上界（只存在于公共 edge 工厂形态）

- `MAX_CONCURRENT_OPEN_ADMISSIONS = 4`：`hub-edge-host.ts:211`（模块级 export，**不在** `src/index.ts:1–110` 公共面）。
- 首开 OPEN 到达即 `pendingOpenCount += 1`（`:324`）；第 5 个在途 OPEN → `connectionFatal('CONNECTION_POLICY_VIOLATION', 1008)`（`:315–317`）。
- 槽位释放在 `settleAdmission`（`:425–456`：`await port.openAdmission` :428 → `await resolveSessionSink` :468）之后的 `pendingOpenCount -= 1`（established `:498`；no-sink `:486`；terminal `:574`；连接已关 `:587`）——至少跨 2 个微任务。
- listen 单体（`hub-connection.ts:76–78`）、`listen:false` SessionHost、γ 异步工厂均经 `createHubSessionSink` 在 OPEN 到达点直接建通道，**无**并发 OPEN 限制（ADR 0036 背景节）。

### 2.3 controller 状态机单点（释放面的结构保证）

- `PeerNamespaceController.state` 唯一写点 = `setState`（`peer-namespace.ts:2213–2228`；`this.state = state` 仅在 `:2216`，字段初始化在 `:140`；全仓无外部 `controller.state =` 赋值——grep 复核）。同态早退 `:2214` 保证边沿 exactly-once；observer `channel-state-changed` 在 `:2218–2227` 发射。
- `finalize`（`:1984–2004`）= `clearAllTimers` → `setState` → `namespace-failed` 事件 → `settleCloseMemo` → `cleanupResources`。
- 离开 `opening` 的全部既有出口（均经 `setState`）：

| 出口 | 路径 | 锚点 |
| --- | --- | --- |
| OPEN_OK | `onOpenOk` → `bootstrapping`（mode 0）/ `openSessionAndStartRound` → `reconciling`（mode 1） | `peer-namespace.ts:414–457`（:438）、`:459–472`（:469） |
| ns ERROR | `onErrorFrame` → `finalize('failed','remote-error')` / `finalize(conflicted)` | `:1108–1132` |
| open 超时 | `onTimerFired('open')` → `finalize('failed','open-timeout')` → `requestConnectionRecovery` | `:2378–2409`（:2401、:2406–2408） |
| removeTarget | `removeTarget()` opening 分支 → `closing`（CLOSE 未上线则 `closed`） | `:1136–1201`（:1166–1167、:1181） |
| 连接失联 | `onConnectionLost` → `disconnected` | `:1247–1270`（:1268） |
| GOAWAY 静默 | `onConnectionQuiesce` → `disconnected` | `:1277–1288`（:1287） |
| fatal / stop | `onConnectionFatal`（经 Quiesce）/ `onConnectionStopped` → `closed` | `:1291–1307`、`:1310–1321`（:1317） |
| 本地 open 失败 | `startOpen` 续体 `finalize('failed','open-failed'\|'replication-disabled')` | `:352`、`:371`、`:385`、`:396` |

### 2.4 连接级收口次序（守卫正确性的既有事实）

全部连接级收口路径都**先迁连接态、再投影 controller**：`onTemporaryFailure` `setState('backoff')` `:1048` 先于循环 `:1049–1051`；`requestRebuild` `setState('disconnected')` `:1091` 先于 `:1094–1096`；`enterBlocked` `setState('blocked')` `:1018` 先于 `:1027–1029`；`stop` `setState('draining')` `:268` 先于 `:274`；`onGoawayClosed`（retryAfter 分支）`setState('backoff')` `:937` 先于 `:938`；GOAWAY drain `goawayActive = true` `:623` 先于 `quiesceControllersLite` `:653` 与 `setState('draining')` `:654`。

### 2.5 死代码

`PeerNamespaceController.onConnectionReady()`（`peer-namespace.ts:1324–1330`）：`setState('targeted'); startOpen()`，**零调用者**（grep：仅定义 `:1324` 与注释 `:2034`）。

### 2.6 配置键族现状

- `ReplicationLimits` 16 键（`types.ts:23–58`；`maxConcurrentAssembliesPerConnection` 体例 `:44–48`）；`ResolvedLimits extends ReplicationLimits`（`:1009`）。
- `DEFAULT_REPLICATION_LIMITS`（`defaults.ts:16–35`，`Object.freeze`；`maxConcurrentAssembliesPerConnection: 4` 在 `:31`）；`resolveLimits` = spread 合并（`:61–63`）。
- `validateLimits`（`validate.ts:140–158`；helper `positiveSafeInteger` `:24–26` → `TypeError`）。
- `LIMIT_KEYS`（`plugin.ts:181`；hub/peer 插件 config 与 override 共用，`:392–393`、`:427–428`、`:454–455`；`assertRecord` `:187–192` 对未知键抛 `TypeError('… invalid configuration')`）。
- `validateLimits` 调用方：`peer-connection.ts:108`、`hub-connection.ts:78`、`hub-edge-host.ts:791`、`plugin.ts:608`——新键加入后四处自动校验并携带。
- 公共面：`src/index.ts:1–110` 不导出 `PeerNamespaceController`/`PeerNamespaceHost`/`MAX_CONCURRENT_OPEN_ADMISSIONS`。

---

## 3. 根因 / 能力缺口

**最深根因**（契约 §3.5 承接）：peer 没有「每连接 OPEN 在途」概念；`peer-connection.ts` 全文无 `maxConcurrentOpens*`/窗口符号；`DEFAULT_REPLICATION_LIMITS` 16 键中无该键。三个入口在同一 tick 全量 `startOpen()`，≥5 个 OPEN 落进 Hub 同一 tick 即确定性 1008（契约 §3.2 规模扫描：4 绿 / 5、7、10 红；§3.4 因果实验 `gatedOpens = 0` 排除「必须慢 session 解析」）。1008 后 `enterBlocked` 死局：宿主公共面（`addTarget/removeTarget/waitForLive/notifyAuthChanged/status`）无一能履行「在途 ≤4」。

**能力缺口**：ADR 0036 决策 1–4 要求的履约能力缺位——可配置上界、门控 `startOpen()`、派生在途计数、释放单点、FIFO 泵与守卫。

**上游事实与源码矛盾**：无。契约全部 file:line 在本设计 §2 逐条复核一致（含 `this.state` 唯一写点、`onConnectionReady` 零调用者、连接级收口次序）。

---

## 4. Owner 要求落实

Issue 0 条评论（Host REST 核验）；Issue body 的 14 个 checkbox 为唯一 Owner 需求来源。

| Comment ID | Updated at | Requirement（checkbox #，逐字压缩） | Design section |
| --- | --- | --- | --- |
| （body） | 2026-11-29T02:52:33Z | #1 新键按 `limits` 键族纪律：类型成员 / 缺省 4 / 启动期 TypeError / 插件白名单 append-only / Hub 校验携带不读 / peer 不 clamp | §7.2、§14.1、§14.4 |
| （body） | 同上 | #2 结构守卫：缺省 ≤ `MAX_CONCURRENT_OPEN_ADMISSIONS` | §14.1 C2 |
| （body） | 同上 | #3 在途派生自 `opening`（无计数器）；门控 `startOpen()`；`from === 'opening'` 经宿主 facet 通知泵一次；7 出口恰一次 | §7.3、§7.4、§8.1 |
| （body） | 同上 | #4 FIFO 泵；触发点恰三处；守卫 `ready ∧ ¬goawayActive`；离开 ready 无显式清零 | §7.4、§7.5、§8.2 |
| （body） | 同上 | #5 用例 ⑩ 改前必红、改后必绿 | §14.2 ⑩ |
| （body） | 同上 | #6 用例 ①（10 target，`opening` ≤4，其余 `targeted`，同 tick OPEN ≤4） | §14.2 ① |
| （body） | 同上 | #7 用例 ②（逐个放行按 `addTarget` 序泵） | §14.2 ② |
| （body） | 同上 | #8 用例 ⑥ 负控（≤4 OPEN 帧时序与事件序逐字不变） | §7.1（O1）、§14.2 ⑥ |
| （body） | 同上 | #9 用例 ⑧（设 2 → 恰 2；设 10 → 10 全 opening） | §7.6（O3）、§14.2 ⑧ |
| （body） | 同上 | #10 用例 ⑨（非法值 TypeError；插件路径接受） | §14.1、§14.2 ⑨ |
| （body） | 同上 | #11 观测面/wire/Hub 侧行为零变化 | §10 |
| （body） | 同上 | #12 协议文档同步（§7.1/§17/§24.5；§15.1/§16 零改动；AGENTS.md 边界行） | §11 |
| （body） | 同上 | #13 测试纪律（只断言外部行为；零 grep 除导出常量守卫；零 skip/only/todo；零 mock 被测对象；零新缝） | §14.0 |
| （body） | 同上 | #14 包 typecheck + 包内全量绿；`git diff --check`；不关闭 #476 | §13.1、§13.5 |

---

## 5. 复现和根因承接

| 上游事实（契约） | 证据位置 | 设计响应 |
| --- | --- | --- |
| 7 target 重连 10/10 必 1008；阈值恰 5 = 4 + 1 | 契约 §3.1/§3.2；`hub-edge-host.ts:211`、`:315–317` | 窗口缺省 4 = Edge 上界；泵保证任一时刻 peer 侧 `opening` ≤ 4 ⇒ Hub 看到的在途 ≤ 4（ADR 决策 5 无竞速论证） |
| burst 本身即充分条件（`gatedOpens = 0`） | 契约 §3.4；`harness.ts:584–591` | 验收面必须是「首 tick OPEN 帧数 / `opening` 数」而非「等一段时间后 live」（§14.2 ①⑩ 的断言口径） |
| 负控：7 target listen 全 live；4 target edge 全 live | 契约 §3.3 | 用例 ⑥/⑧ 的拓扑选择（§7.6 O3）；≤4 逐字不变硬断言（§7.1） |
| 三个 burst 入口均直接 `startOpen()` | `peer-connection.ts:530`、`:765–777`、`:305–306` | `startOpen()` 收口到 `pumpOpens()` 唯一门（§7.4） |
| `startOpen` 同步置 `opening` + 武装 timer；帧在本地 `registry.open` 后出站 | `peer-namespace.ts:342–346`、`:350`、`:404–410` | 在途口径 = `opening`（保守超集，ADR 决策 3）；排队不武装 timer（ADR 决策 2） |
| `setState` 唯一写点 | `peer-namespace.ts:2213–2228` | 释放 facet 落在 `setState`（§7.3），结构性覆盖全部出口 |
| 连接级收口先迁连接态再投影 controller | `peer-connection.ts:1048–1051`、`:1091–1096`、`:1018–1029`、`:268–274`、`:623`/`:653–654` | 泵守卫 `ready ∧ ¬goawayActive` 无需额外收口逻辑（§7.5） |
| open-timeout 走既有 issue #254 恢复轨道，只有首个 due 产生 timeout 事件 | 契约 §3.4 与契约 §9 O5；`peer-namespace.ts:2401–2408`、`peer-connection.ts:1122–1131` | 测试口径「恰 1 个 timeout + 无 stranded + 重连首 tick ≤窗口」（§7.6 O5、§14.2 C3-timeout） |
| Hub 侧槽位释放在应答到达 peer 之前完成 | ADR 决策 5；`hub-edge-host.ts:498`→`:499`、`:570–574`、`:484–487` | 缺省 4 不取 3；泵「释放即补位」不会让 Hub 看到第 5 个在途 |
| §8 金标维护清单（3 必改 + 1 可选） | 契约 §8；SA6 临时补丁 tsc 实测唯一错误 = `observer-red.test.ts:800` | 授权边界见 §7.6 O9 / §14.4；实现期以包 `tsc -p` 复核 |
| 既有 15 个断言 `channel-state-changed` 的测试零个断言 `from:'disconnected'` | 契约 §8；本设计 grep 复核 `from: ?'disconnected'` 零匹配 | >window 两阶段投影的 `d→t` 前移预期零翻转；以包内全量回归为准 |
| 既有测试无 ≥5 target「首 tick 全 opening」断言 | 本设计 grep（`'opening'` 断言族均为单 ns 或 `from:'opening'`） | 多 target listen 用例经微任务逐个 OPEN_OK 自然泵完，预期零翻转 |

---

## 6. SA8 约束落实

| 决议或义务 | 设计位置 | 处理方式 | 是否需要设计后冲突复查 |
| --- | --- | --- | --- |
| ADR 0036 决策 1：键名/缺省 4/≥1 校验/零 clamp/插件 append-only；仅 peer 侧生效，Hub 携带不读 | §7.2 | 逐字落实；无跨字段链（跨端错配由对端 1008 暴露） | 否（决策 1 原样） |
| ADR 0036 决策 2：门控 `startOpen()` 本身；排队留 `targeted`、不武装 timer | §7.4 | `startOpen` 唯一门 = 泵；`armTimer('open')` 仍在 `startOpen` 内 | 否 |
| ADR 0036 决策 3：在途派生、释放单点 = `setState` 离开 `opening`、经 `PeerNamespaceHost` 新成员通知 | §7.3、§8.1 | `requestOpenPump()` facet；state 写入 → observer → notify（O2） | 否（决策 3 原样；新增内部生命周期通知面属决策 3 既定形态） |
| ADR 0036 决策 4：「先把全部活跃 `disconnected\|failed` 投影 `targeted` 再泵」无条件句 | §7.1、§7.5 | **收窄**：仅 > 窗口时两阶段；≤ 窗口保留 HEAD 单遍顺序（Issue ⑥） | **是**（修订既有决策措辞；append-only 修订段 §11.4） |
| ADR 0036 后果节「事件序登记」对 ≤4 重连 `d→t` 前移 | §7.1 | 登记范围收窄为 > 窗口 | 是（同上） |
| ADR 0036 决策 5：缺省 4 无竞速 | §3 | 不取 3 | 否 |
| ADR 0036 决策 6：观测面/wire 零变化 | §10 | 隔离证明 | 否（但协议 §7.1 新增规范性句属协议文本变化） |
| 协议 §7.1/§17/§24.5 同步；§15.1/§16 零改动 | §11 | 精确落点 | **是**（协议规范性新增） |
| ADR 0032 A4.3（Edge 水位原值保留） | §10 | `MAX_CONCURRENT_OPEN_ADMISSIONS` 与 1008 语义不动 | 否 |
| 包 AGENTS.md 验证门（wire/lifecycle change → root `pnpm typecheck` + `pnpm test`） | §7.6 O10、§15.1 | peer FSM 有变化 → 建议跑 root 门；CI root 门必绿 | 否 |

---

## 7. 设计决策与主要备选方案

### 7.1 O1 裁定（BLOCKING）：≤4 逐字不变 vs ADR 决策 4「先投影全部再泵」

**冲突复述**。Issue checkbox ⑥：「≤4 target 的 peer OPEN 帧时序与 `channel-state-changed` 事件序**逐字不变**」。ADR 0036 决策 4（`:51`）：`openActiveTargets()`「先把全部活跃的 `disconnected | failed` controller 投影为 `targeted`，再泵」；后果节（`:89`）登记：「`disconnected → targeted` 边沿整体前移到首个 `targeted → opening` 之前（原为逐 controller 交错）；≤4 target 的 peer 仅 `targeted → opening` 之后的边沿不变」。HEAD 的重连事件序是逐 controller 交错（`ns1 d→t, ns1 t→o, ns2 d→t, ns2 t→o, …`，`peer-connection.ts:767–776`）；ADR 两阶段对 ≤4 重连会产生 `ns1 d→t, ns2 d→t, …, ns1 t→o, …`——`d→t` 边沿位置改变，违反 ⑥ 字面。两者对「≤4 重连」完整事件序不相容。

**裁定：hybrid（按活跃数分支）**，不收窄 ⑥。

- `openActiveTargets()` 先取**可泵集合** `pumpable` = `intent === 'active' ∧ state ∈ {targeted, disconnected, failed}`（Map 序）。
- `|pumpable| ≤ window`：保留 HEAD 单遍「投影一个、启动一个」顺序——`startOpen()` 仍经 `pumpOpens()` 唯一门（每个 controller 投影后立即泵一次，泵从 Map 头扫描，必然命中刚投影的 controller，见 §7.5 等价性论证）。
- `|pumpable| > window`：ADR 两阶段——先把 `pumpable` 中 `disconnected|failed` 全部投影 `targeted`，再 `pumpOpens()` 一次。

**理由**：

1. 两个来源的最强可观察约束同时满足：≤ 窗口（含缺省 4 下的 ≤4 重连、fresh connect、ready 态 `addTarget`）事件序与 OPEN 帧时序逐字 = HEAD；> 窗口事件序 = ADR 登记的两阶段。
2. 「≤ 窗口」判定与结果无关、只与顺序有关：两阶段与单遍在 ≤ 窗口下的**终态恒等**（全部 `targeted`→`opening`），差别仅 observer 边沿次序；分支不改变任何状态语义、wire 帧或帧序（OPEN 帧在本地 `registry.open` 之后异步出站，同步段整体完成后才有帧）。
3. 分支成本极小（一个计数 + 两段循环），且 ≤ 窗口分支天然覆盖 Issue ⑥ 的三种形态（首次连接 / ready 态 add / 重连），无需把 ⑥ 拆成「fresh 逐字 + 重连半逐字」。

**被否决的备选**：

- **无条件两阶段 + 收窄 ⑥**（契约 O1 的「若不采用 hybrid」）：违反 Issue 字面，需要 Owner 重新裁示 ⑥ 范围；否决。
- **始终单遍窗口化**（投影一个、有槽则启动一个，不预投影）：≤ 窗口与 HEAD 逐字同；> 窗口终态同但 `d→t` 边沿与 ADR 登记的两阶段次序不同（排在已启动的 `t→o` 之后），同时偏离 Issue checkbox 4「先把全部活跃 `disconnected | failed` 投影 `targeted` 再泵」字面；否决。
- **无条件两阶段但把 ⑥ 解释为「仅 targeted→opening 之后逐字」**：与 ADR 后果节一致但与 Issue ⑥ 字面冲突，属静默放宽；否决。

**登记口径**：

- ADR 0036 **在本 PR 内 append-only 修订**（§11.4 给出文本）：新增「修订」节，记录决策 4 的「先投影全部再泵」仅在可泵 target 数 > 窗口时采用，后果节事件序登记仅适用于 > 窗口；决策 1–3、5–6 不变。依据 `docs/AGENTS.md`「Amend or supersede prior decisions explicitly instead of silently contradicting them」——PR 描述登记不足以让 ADR 文本与代码一致；修订段是 append-only、不删不改既有决策文本。
- 契约 §6.4 建议「不在本 PR 改 ADR」；本设计与之不同，理由如上。若 SA8/Owner 仍倾向另票，降级路径 = PR 描述登记 + 同 PR 开 follow-up issue（设计其余部分不受影响）。
- Issue ⑥ 在本设计下升级为**硬断言**：fresh connect、ready 态 `addTarget`、**≤4 重连**三者事件序全部逐字（§14.2 ⑥）。

### 7.2 决策 D1：配置键 `maxConcurrentOpensPerConnection`（C1）

| 落点 | 改动 | 锚点 |
| --- | --- | --- |
| `ReplicationLimits` | append `readonly maxConcurrentOpensPerConnection: number; // 4`，doc 注释对齐 `maxConcurrentAssembliesPerConnection` 体例（缺省 4；约束 ≥ 1；**仅 peer 侧生效**，Hub 校验并携带不读；零运行时 clamp；值超对端 edge 上界 ⇒ 1008） | `types.ts:57` 之后（接口 `:23–58`） |
| `ResolvedLimits` | 零改动（空扩展自动携带） | `types.ts:1009` |
| `DEFAULT_REPLICATION_LIMITS` | append `maxConcurrentOpensPerConnection: 4,`（带 `// issue #478（ADR 0036 配置表值）`）；对象仍 `Object.freeze` | `defaults.ts:34` 之后（`:35` 之前） |
| `validateLimits` | append `positiveSafeInteger(limits.maxConcurrentOpensPerConnection, 'maxConcurrentOpensPerConnection');` | `validate.ts:158` 之后 |
| `LIMIT_KEYS` | append `'maxConcurrentOpensPerConnection'`（hub/peer 插件 config + override 共用） | `plugin.ts:181` |
| Hub 侧 | **零改动**：`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 不动、不读新键、不 clamp；edge 工厂/listen/SessionHost 继续经 `resolveLimits + validateLimits` 校验并携带 | `hub-edge-host.ts:211`、`:789–791`；`hub-connection.ts:76–78`；`plugin.ts:606–608` |
| 跨字段链 | **不设**（跨端一致性不可本地校验；对端 1008 即响亮信号——ADR 决策 1） | — |

校验语义：`0`/负数/非整数/`NaN`/`Infinity`/非 number（经 `resolveLimits` spread 后为非 number 值）→ 构造期 `TypeError('maxConcurrentOpensPerConnection: maxConcurrentOpensPerConnection 必须为正有限安全整数')`；正安全整数 ≥1 接纳（含 1、4、10）。

### 7.3 决策 D2：释放单点 = `setState` 离开 `opening` → 宿主 facet `requestOpenPump()`（C3）

- `PeerNamespaceHost`（`peer-namespace.ts:51–103`，模块级 export、不进 `src/index.ts`）新增必填成员 `requestOpenPump(): void;`（置于 `requestConnectionRecovery` `:82` 之后，同体例 doc）。唯一实现者 = `PeerConnectionImpl.host` 字面量（`peer-connection.ts:136–178`；全仓无其它实现/测试构造——grep 复核）：`requestOpenPump: () => this.pumpOpens(),`。
- `PeerNamespaceController.setState`（`:2213–2228`）在 observer 发射块之后追加：`if (from === 'opening') this.host.requestOpenPump();`。**顺序 = state 写入 → `channel-state-changed` 发射 → 通知泵**（O2）：> 窗口场景下 observer 先看到释放者的 `opening→…`，再看到补位者的 `targeted→opening`，因果次序可审计；≤ 窗口无补位动作，不受影响。
- 通知**不受 `observerOn` 门控**（observer 缺席时窗口照常工作；仅事件发射受门控）。
- 恰一次：`setState` 同态早退（`:2214`）+ `this.state` 唯一写点（`:2216`）⇒ 一次 `opening` episode 恰一次 `from === 'opening'` 迁移。7 个出口（OPEN_OK / ns ERROR / open 超时 / removeTarget / 连接失联 / GOAWAY 静默 / fatal）全部经 `setState`（§2.3 表），**结构性**覆盖而非逐出口埋点；本地 open 失败（`open-failed`/`replication-disabled`）与 `onCloseRequest`/`onIdentityChanged` 等其它 `opening` 出口同样被覆盖。
- 通知触发的泵被守卫吸收的场景：连接失联/重建/blocked/stop/GOAWAY（连接态已先迁或 `goawayActive` 已置位，§2.4）——释放边沿发生但零新 opening。

### 7.4 决策 D3：FIFO 泵 `pumpOpens()` 与在途派生计数（C4）

语义合同（TypeScript 形态仅用于表达语义，不是实现提交）：

```text
/** 在途 = 处于 opening 的 controller 数（派生；无独立计数器——ADR 0036 决策 3）。 */
private countOpening(): number
  count = 0; for c of controllers.values(): if c.state === 'opening': count += 1; return count

/** OPEN 在途窗口泵——startOpen() 的唯一调用点（ADR 0036 决策 2–4）。 */
private pumpOpens(): void
  if connStateValue !== 'ready' or goawayActive: return                       // 守卫
  for controller of [...controllers.values()]:                               // Map 插入序 = addTarget 序
    if countOpening() >= limits.maxConcurrentOpensPerConnection: return       // 每轮重新派生
    if controller.intent !== 'active' or controller.state !== 'targeted': continue
    controller.startOpen()   // 同步置 opening + armTimer('open')；早退 ⇒ 状态不变 ⇒ 派生计数不变
```

要点：

1. **队列口径**：`controllers` Map 插入序（`peer-connection.ts:67`、`:304`）= 首次 `addTarget` 序；re-add 对既有 controller 不删除重插（`:282–302`），FIFO 位置不变（O6）。
2. **在途派生**：每轮迭代重新 `countOpening()`，不缓存——对任何同步重入（当前不可达，§8.3）保持正确；n = target 数，成本 O(n·window)，可忽略。
3. **门控 `startOpen()` 本身**：`armTimer('open')` 在 `startOpen()` 内（`peer-namespace.ts:346`），排队 target 不武装 open timer、不烧 `openTimeoutMs`。
4. **`startOpen()` 自身早退门保留**（`:343`）作纵深防御；泵的前置判定与之同构且中间无 await，早退不可达；若早退，`state` 仍为 `targeted`，派生计数不变。
5. **改后 `peer-connection.ts` 内 `startOpen()` 调用点恰一处**（`pumpOpens`）；`onConnectionReady` 删除（O4）。

### 7.5 决策 D4：ready 入口 `openActiveTargets()` 的 hybrid 形态与三个触发点

```text
private openActiveTargets(): void                                   // 调用点 :530 位置不变
  if goawayActive: return                                           // :766 原样
  pumpable = [...controllers.values()].filter(active ∧ state ∈ {targeted, disconnected, failed})
  if |pumpable| > limits.maxConcurrentOpensPerConnection:
      for c of pumpable: if c.state !== 'targeted': c.setState('targeted')   // ADR 决策 4 两阶段（> 窗口）
      pumpOpens(); return
  for c of pumpable:                                                // ≤ 窗口：HEAD 单遍顺序逐字（O1）
      if c.state !== 'targeted': c.setState('targeted')
      pumpOpens()
```

触发点恰三处（ADR 决策 4）：

| # | 触发点 | 改动 |
| --- | --- | --- |
| 1 | `onHelloAck` → `openActiveTargets()`（`:530`） | 如上；`onHelloAck` 内 `setState('ready')` `:487` → `armResetCheck` `:488` → liveness `:490–529` → `openActiveTargets()` `:530` 次序不变（泵不得提到 ready 之前） |
| 2 | ready 态 `addTarget()` 新 controller（`:305–306`） | `controller.startOpen()` → `this.pumpOpens()`；新 controller 在 Map 尾部，FIFO 排在既有等待者之后 |
| 3 | 任一 controller 离开 `opening`（D2 facet） | 新增 |

**≤ 窗口分支的等价性**：第 i 次迭代投影 `c_i` 后调用泵；泵从 Map 头扫描，`c_1..c_{i-1}` 已是 `opening`（被 `state !== 'targeted'` 跳过），`c_i` 之前的任何 `targeted` 活跃 controller 都已在 `pumpable` 中更早处理，故泵必命中 `c_i`；`countOpening() = i−1 < |pumpable| ≤ window` 必有槽位。于是 `setState('targeted')` 与 `startOpen()` 的调用次序、observer 边沿（`d→t, t→o` 逐 controller 交错）与 HEAD `:767–776` 逐字相同。

**守卫**：`connStateValue === 'ready' && !goawayActive`。守卫无需额外收口逻辑即正确（§2.4 收口次序）；离开 ready **无显式清零**：全部 controller 被投影 `disconnected`/`closed`，派生计数自动归零，下一次 ready 从空窗起步。

### 7.6 O2–O11 裁定一览

| O | 裁定 | 实现落点 / 测试落点 |
| --- | --- | --- |
| O2 释放通知与 observer 顺序 | state 写入 → `channel-state-changed` 发射 → `requestOpenPump()` | `peer-namespace.ts:2213–2228` 尾部 |
| O3 case ⑧ Hub 拓扑 | `N=10` 半边**必须**用无 4 槽上界的 listen 单体 Hub（`boot` 缺省 `createHubReplication`；`boot` 把 `opts.limits` 同时传 Hub 与 peer：`driver.ts:522`/`:550`——Hub 校验并携带 10 不读，兼作「Hub 携带」检查）。`N=2` 半边可用 listen 或 edge shim（2 ≤ 4 合法）。用 edge shim 测 `N=10` 是配置错配（ADR 决策 1），不是 ⑧ 的失败路径 | §14.2 ⑧ |
| O4 `onConnectionReady` 死代码 | **删除**（零调用者；内部面，`PeerNamespaceController` 不经 `src/index.ts` 导出；保留即是绕过窗口的第 4 个 `startOpen()` 入口）；同步更新 `:2034` 注释（去掉 `onConnectionReady/` 引用） | `peer-namespace.ts:1323–1330`、`:2034` |
| O5 open-timeout 口径 | 断言「恰 1 个 `namespace-failed{open-timeout}` + 连接按 issue #254 轨道进 `backoff`（`connection-backoff-scheduled{reason:'namespace-recovery'}`）+ 收口后零 `opening` 残留 + 重连首 tick OPEN ≤ 窗口」；**不得**断言「每个 target 各一个 timeout」或「timeout 后零新 `targeted→opening` 边沿」（§8.3 解释） | §14.2 C3-timeout |
| O6 re-add FIFO 位置 | FIFO = Map 插入序 = 首次 `addTarget` 序；re-add 不重新排队（`peer-connection.ts:282–302` 不重插）；测试一律用全新 target，不把 re-add 位置写进断言 | §7.4 要点 1 |
| O7 Hub 不读的可观察负控 | 行为负控：(a) 测试文件内按 issue421 `makeFactory` 模式（`ws-replication-issue421-open-admission-pipeline.test.ts:229–310`，文件局部、未导出）复刻局部 edge 工厂 harness：`createHubReplicationEdge({ limits: { maxConcurrentOpensPerConnection: 1 }, authorize: gated, … })`，HELLO + 2 个 OPEN → 零 close、零 ERROR、`authorize` 恰 2 次（若 Hub 读 1，第 2 个 OPEN 必 1008）。`makeShardedReplicationFacade` 不接受 `limits`（`issue424-sharded-hub.ts:426–434`；edge 调用 `:315–321` 不传），故 (a) 是唯一无需改生产工厂的注入路径。(b) peer 不 clamp：`boot({ limits: { maxConcurrentOpensPerConnection: 10 }, createHub: edgeShim })` + 10 target → peer 发 10 个 OPEN、收 `CONNECTION_POLICY_VIOLATION` 1008、`blocked`（shim 忽略 `limits` ⇒ Hub 上界仍 4）。两者改前改后都绿 | §14.2 O7 |
| O8 `wrapHubRegistry` gate 形状 | 测试文件内闭包：`new Proxy(target, { get(t, prop) { if (prop === 'open') return async (...args) => { await gate.wait(args[1]); return t.open(...args); }; const v = Reflect.get(t, prop, t); return typeof v === 'function' ? v.bind(t) : v; } })`——`open` 调用形状 `(owner, namespaceId)`（`hub-namespace.ts:385`），gate 以 `args[1]` 键；`gate.wait` 按 ns 维护 FIFO deferred 队列（每次调用新入队 ⇒ 重连天然重新武装），`release(ns)` 兑现最老一个，`arm/disarm` 控制直通（⑩ 首连接需直通），`releaseAll()` 在 `finally` 清理悬挂 Promise。不导出、不进生产 | §14.0 |
| O9 金标维护授权边界 | 恰 3 处必改（`FROZEN_LIMITS`、issue299 `expectedLimitKeys`、observer-red `limits` literal），全部为新增必填成员的**机械性**补键；`toEqual`/精确 key 集合的等号语义保留；不得借此放宽/删除任何既有断言。可选 1 处类型面断言（追加，不删） | §14.4 |
| O10 门与 CI | 必跑：包 `typecheck`（`tsc -p packages/ws-replication/tsconfig.json`，含 `test/**`）+ 包内全量 runtime + `git diff --check`；peer FSM 有变化 ⇒ 按包 AGENTS.md `:27` **建议**跑 root `pnpm typecheck` + `pnpm test`；CI root 门必绿，PR 记录包门与 root 门结果 | §13.1 |
| O11 同 tick 定义 | 「同 tick」= `waitFor:'none'` + `settle()`（`harness.ts:250`）之后、**首次 gate 放行之前**的取样点；gates 全保持 ⇒ 零 OPEN_OK；任何断言不得依赖真实 sleep/系统时间（时间推进一律 `advanceMs` 虚拟时钟 `driver.ts:618–621`） | §14.0 |

---

## 8. 接口、状态机和数据流

### 8.1 接口变化

| 接口 | 变化 | 公共面 |
| --- | --- | --- |
| `ReplicationLimits` | `+ readonly maxConcurrentOpensPerConnection: number`（必填；`Partial<ReplicationLimits>` 覆盖入口自然接纳） | 公共类型 append-only（`src/index.ts:67` 已导出该类型，无需改 index） |
| `DEFAULT_REPLICATION_LIMITS` | `+ maxConcurrentOpensPerConnection: 4` | 公共值 append-only |
| `PeerNamespaceHost` | `+ requestOpenPump(): void` | 内部接口（`peer-namespace.ts:51`，不进 index） |
| `PeerNamespaceController.onConnectionReady` | 删除 | 内部类方法（不进 index） |
| `PeerConnectionImpl` | `+ private pumpOpens()`、`+ private countOpening()`；`openActiveTargets()` 改写；`addTarget` `:305–306` 改调用 | 私有 |
| Hub 侧 / wire / observer 事件 | 零变化 | — |

### 8.2 泵的状态机视角

- §16 `targeted → opening` 边**不变**，只是在窗口满时晚一点发生；无新状态、无新边、无新原因码。
- 一次 `opening` episode：`startOpen()`（`targeted→opening`，占槽）→ … → 任一出口 `setState(X)`（释放，通知泵）→ 泵补位（下一个 `targeted→opening`）。释放与补位在同一同步段内完成，Hub 永远看不到第 window+1 个在途（ADR 决策 5：Hub 槽位在应答到达 peer 之前已释放）。
- 连接非 ready 时：释放通知被守卫吸收；全部 controller 投影 `disconnected`/`closed` ⇒ 派生计数归零；下次 ready 由触发点 1 从空窗起步。

### 8.3 与既有 `requestConnectionRecovery` 轨道的交互（O5 机理）

`onTimerFired('open')`（`peer-namespace.ts:2378–2409`）：`finalize('failed','open-timeout')` → `setState('failed')` → observer `opening→failed` → **通知泵** → 泵可能同步启动下一个排队 target（`targeted→opening`，武装其 open timer）→ 回到 `finalize`（`namespace-failed` 事件、`settleCloseMemo`、`cleanupResources`）→ `intent === 'active'` ⇒ `requestConnectionRecovery`（`:2406–2408`）→ `onNamespaceRecoveryRequested`（`peer-connection.ts:1122–1131`）→ `detachCloseTimedOutTransport` + `onTemporaryFailure('namespace-recovery')` → `setState('backoff')` `:1048` → `onConnectionLost` 循环 `:1049–1051` ⇒ 刚启动的 target `opening→disconnected`（`clearAllTimers` `:1254` 清掉其新武装的 timer）。

结论：(a) wire 零额外 OPEN 帧——`startOpen` 续体在后续微任务恢复时 `connectionEpoch() !== epoch`（`peer-namespace.ts:355`；`onTemporaryFailure` 已在 `peer-connection.ts:1043` 递增）⇒ 零 wire、lease 静默回收；(b) observer 可能多一对 `targeted→opening` + `opening→disconnected` 既有边沿（下一排队 target），不新增边型；(c) 同 tick 多个 open timer 同时 due：首个触发离开 ready，其余被 `isTerminal`/恢复轨道吸收 ⇒ 恰 1 个 timeout 事件（契约 §3.4 实测）。这是既有恢复轨道与窗口的合法交互，不改 `onTimerFired` 次序（issue #254 契约）。测试口径见 §7.6 O5。

### 8.4 数据流路线

| 路线 | 触发者与输入 | 写入或创建点 | 转换与边界 | 存储或传输 | 读取或投影点 | 可观察结果 | 错误与清理 | 验收锚点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 配置键声明→缺省→合并→校验 | 宿主传 `limits`（hub/peer 工厂或插件 config/override） | `types.ts` 成员；`defaults.ts` 缺省 4 | `resolveLimits` spread（`defaults.ts:61–63`）→ `validateLimits`（`validate.ts:140–158`，四处调用点）；插件经 `LIMIT_KEYS` 白名单（`plugin.ts:181`）→ `mergeNested` → `:606–608` | 内存 `ResolvedLimits`（只读） | `PeerConnectionImpl.limits`（`peer-connection.ts:63`）→ `host.limits` → `pumpOpens` | 非法值构造期 `TypeError`；Hub 侧仅校验携带 | 构造失败即无实例/无 ready 服务（插件 `apply` 抛错） | ⑨、C1 |
| 泵控制流（ready 入口） | `HELLO_ACK` → `onHelloAck` `:465–531` | `setState('ready')` `:487` | `openActiveTargets`（hybrid）→ `pumpOpens` → `startOpen()`（`opening` + timer） | 无持久化、无新 wire 帧（OPEN 帧格式/序不变，仅批次时序） | observer `channel-state-changed`（既有边沿） | 首 tick OPEN ≤ window；>window 其余 `targeted` | 泵守卫吸收非 ready；无清理需求 | ①、⑩、⑥ |
| 释放→补位 | 任一 `opening` 出口（§2.3） | `setState` `:2216` | observer 发射 → `requestOpenPump` → `pumpOpens` | 无 | observer 边沿序：释放者先、补位者后 | `targeted→opening` 恰一次/排队者 | 守卫吸收收口期通知 | ②、C3 |
| 在途计数 | 泵每轮迭代 | 派生读取 `controller.state` | `countOpening()` | 无 | — | 无计数器漂移面 | — | 代码评审 + C3 释放敏感性 |

无运行时持久化、wire 字节、Hub 侧行为变化；「数据流」仅为控制流与配置解析。

---

## 9. 错误、恢复、并发和幂等

- **错误语义**：新键非法值 = 构造期 `TypeError`（响亮、不 clamp）；跨端错配（peer 窗口 > 对端 edge 上界）= 对端 1008 → `blocked`（ADR 登记的配置错误，peer 侧不新增错误码/事件）。正常路径不变量（`startOpen()` 只经泵调用、`setState` 唯一写点）缺失属实现 bug，由测试（stranded `targeted` ⇒ 终态不 live）暴露，不设静默 fallback。
- **恢复**：open 超时释放走既有 issue #254 整连接重建（§8.3）；连接失联/GOAWAY/fatal 的释放由守卫吸收并在下次 ready 从空窗起步；re-add 经 `requestRebuild` 重连后按 Map 序重新排队。
- **并发/重入**：`pumpOpens()` 的同步前缀（`startOpen()` 到首个 `await`，`peer-namespace.ts:347–350`）不会使任何 controller 离开 `opening`（`registry.open` 为本地 Registry 异步操作，不回调控制器；`armTimer` 不可能同步触发），因此泵内不会重入泵；即便未来出现重入，每轮重新派生的 `countOpening()` 保证不溢窗，Map 快照迭代保证不漏/不重（已 `opening` 的被 `state !== 'targeted'` 跳过）。
- **幂等**：`pumpOpens()` 幂等（无可泵对象即 no-op）；`requestOpenPump` 每次释放恰一次；重复 `addTarget` 合流（`:300–301`）不改变队列。
- **资源**：排队 target 不武装 timer、不占 lease（`registry.open` 未调用）；`removeTarget` 对 `targeted` 走本地收口零 wire（`:1146–1160`）。

---

## 10. 不变面隔离证明

| 不变面 | 证明 |
| --- | --- |
| wire | 不新增帧型/字段/opcode/sequence 语义；`frame-io.ts`、`@nomicore/replication-protocol` 在 DENY LIST；OPEN 帧编码点 `peer-namespace.ts:404–410` 不动；≥5 只改变发送**时序/批次**，帧内容与最终总顺序（= `addTarget` 序）不变；≤4 逐字节/逐事件逐字（⑥） |
| Hub 行为 | `hub-edge-host.ts`（含 `MAX_CONCURRENT_OPEN_ADMISSIONS = 4` `:211`、准入 `:315–324`、释放 `:486`/`:498`/`:574`/`:587`）、`hub-connection.ts`、`hub-session*.ts`、`hub-namespace.ts` 全部 DENY；新键经既有 `resolveLimits + validateLimits` 校验并携带（`:789–791`），不进入任何判定 |
| 公共事件与导出面 | observer 事件型/字段/错误码零新增（`observer.ts` DENY；既有冻结 `observer-red.test.ts:1225–1232`、issue423 金标不改即绿）；`src/index.ts`/`src/testing.ts` 零改动 ⇒ issue418 C5a 导出名集合冻结不改即绿；`PeerNamespaceHost.requestOpenPump` 与删除的 `onConnectionReady` 均不在公共入口 |
| ≤4 target 行为 | hybrid ≤ 窗口分支保留 HEAD 单遍顺序（§7.5 等价性论证）；`addTarget` ready 态仍同步开窗（触发点 2 在 Map 尾、有槽即开）；⑥ 三形态硬断言（§14.2） |
| 状态机文本 | §15.1/§16 零改动：无新状态/边/原因码；`targeted → opening` 边不变仅延迟 |
| 其它 `limits` 键 | 不触碰；新键无跨字段链 |
| 测试缝 | `driver.ts`/`harness.ts`/`issue424-sharded-hub.ts` DENY；全部用例只用契约 §5.0 列出的既有缝 |

---

## 11. 文档同步设计（C12）

### 11.1 `docs/protocols/instance-replication-v1.md` §7.1（`:161–176`；重复 OPEN 段 `:176` 之后追加）

> Peer 每连接在途 OPEN（controller 已置 `opening`、尚未离开 `opening` 的 target 数；`opening` 自本地 Registry open 前置位，为「OPEN 帧在途」的保守超集）不得超过 `limits.maxConcurrentOpensPerConnection`（缺省 4，约束 ≥ 1）。超额的 target 留在 `targeted` 按到达序（= `addTarget` 序）等待，任一在途 OPEN 离开 `opening`（OPEN_OK / ERROR / 超时 / 移除 / 连接收口）即按序补位；排队期不武装 open timer（§18）。Hub 侧不读取该键：`createHubReplicationEdge` 装配的 Hub 仍以 §24.5 的并发 OPEN 上界收口。

### 11.2 §17（上限表 `:564` 起；校验块 `:591–610`；`:612` 不动）

- 上限表在 `assemblyTimeoutMs` 条目（`:583`）之后追加：
  > - `maxConcurrentOpensPerConnection`（缺省 4，约束 ≥ 1；issue #478 / ADR 0036）：Peer 每连接并发 in-flight OPEN 上界（已 `opening`、未离开的 target 数）；**仅 peer 侧生效**，Hub 侧校验并携带但不读取（edge 工厂的并发 OPEN 上界仍为模块常数 4，§24.5）；peer 不 clamp——值超过对端 edge 工厂上界 ⇒ 必撞 `CONNECTION_POLICY_VIOLATION`（1008）；缺省 4 与之齐平，由结构守卫锁步（`DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection <= MAX_CONCURRENT_OPEN_ADMISSIONS`）。
- 校验块在 `maxConcurrentAssembliesPerConnection >= 1  # issue #244`（`:606`）之后追加一行：
  > `maxConcurrentOpensPerConnection >= 1                    # issue #478（peer 侧；Hub 携带不读）`
- `:612`「不得运行时 clamp。」原样；1008 登记与之同向。

### 11.3 §24.5（`:1139` 改述）

原：「OPEN 准入水位（≤16 早期帧/连接、≤4 并发 OPEN）与 pending 水位**定性为故障参数**：打穿 = 宿主传输异常 = 响亮收口，不作流控调参。」

改：「OPEN 准入水位（≤16 早期帧/连接、≤4 并发 OPEN——协议 §7.1 已对 peer 立约 `maxConcurrentOpensPerConnection`，Edge 据约收口）与 pending 水位**定性为故障参数**：打穿 = 宿主传输异常或 peer 配置错配 = 响亮收口，不作流控调参。」

### 11.4 ADR 0036 修订段（文末 append-only 新增，先例 = ADR 0010「### issue #NNN 修订（…——日期）」节体例）

> ## 修订
>
> ### issue #478 实施修订（决策 4「先投影全部再泵」按可泵 target 数分支收窄——实施日）
>
> 实施 tracer bullet（issue #478）时裁定：决策 4 第 1 条「先把全部活跃 `disconnected | failed` controller 投影为 `targeted`，再泵」仅在**可泵 target 数（活跃且处于 `targeted | disconnected | failed`）> `maxConcurrentOpensPerConnection`** 时采用；**≤ 窗口**时保留实施前 `openActiveTargets` 的单遍「投影一个、启动一个」顺序（`startOpen()` 仍经泵唯一门）。理由：Issue #478 验收项 ⑥ 要求 ≤4 target 的 `channel-state-changed` 事件序逐字不变，与后果节「事件序登记」中 ≤4 重连 `disconnected → targeted` 前移的描述不相容；按可泵数分支同时满足两者——后果节的事件序登记**仅适用于 > 窗口**的重连。决策 1–3、5–6 与其余后果不变。

### 11.5 `packages/ws-replication/AGENTS.md`（Boundaries `:14` 准入条目之后追加一行）

> - Keep the peer OPEN in-flight window disciplined (ADR 0036): `startOpen()` is reachable only through the connection-level pump (FIFO over controller insertion order = `addTarget` order), bounded by `limits.maxConcurrentOpensPerConnection` (default 4 = the Edge concurrent-OPEN bound, locked by a structural guard); the in-flight count is derived from controllers in `opening` (never a counter); the single release point is the controller `setState` exit from `opening`, which notifies the connection layer through the internal host facet; the pump guard is `connState === 'ready' && !goawayActive`. Hub validates and carries the key but never reads it — the Edge bound stays a module constant and the peer never clamps.

### 11.6 §15.1 / §16 零改动的证据口径

§15.1（`:469–520`）连接状态机与 GOAWAY 原因分级：本设计不改任何连接级迁移、不改 `onHelloAck` 内次序、不改收口分类（1002/1008 → blocked 等）。§16（`:530–548`）namespace 状态机：`targeted → opening → bootstrapping | reconciling → live …` 的状态集与边集不变——窗口只使 `targeted → opening` 在满窗时延后；无新原因码（`ReplicationNamespaceFailedCause` 不动，`types.ts` 仅加 limits 成员）；open-timeout 恢复路径仍是 §16 既有「failed 等待连接重建」+ issue #254 注记（`:516–520`）。`CONTEXT.md:181–183` 已由 spec 分支更新，零改动。

---

## 12. 调用方影响矩阵

| 调用方 | 当前处理 | 设计后处理 | 所需改动 | 证据 |
| --- | --- | --- | --- | --- |
| `PeerConnectionImpl`（`PeerNamespaceHost` 唯一实现者） | 无 `requestOpenPump` | 实现 `requestOpenPump: () => this.pumpOpens()` | 必填成员补齐（否则 tsc 红） | `peer-connection.ts:136–178`；grep 无其它实现 |
| `PeerConnectionImpl.openActiveTargets` | 直接 `startOpen()` ×2 分支 | hybrid 投影 + `pumpOpens()` | 改写 `:765–777` | §7.5 |
| `PeerConnectionImpl.addTarget`（ready 态新 controller） | 直接 `startOpen()` | `pumpOpens()` | `:305–306` | §7.5 触发点 2 |
| `PeerConnectionImpl.addTarget`（既有 controller 分支 `:285–302`） | `setState('targeted')` 直写（`from` ∈ closed/conflicted/failed） | 不变（`from` ≠ `opening` ⇒ 不触发 facet） | 无 | `:288`、`:296` |
| `PeerNamespaceController.startOpen()` 调用者 | 3 处（`:306`、`:770`、`:773`）+ 死代码 `:1328` | 1 处（`pumpOpens`） | — | §2.1、§2.5 |
| `PeerNamespaceController.onConnectionReady` 调用者 | 0 | 方法删除 | 无调用方需改 | grep |
| `PeerNamespaceController.setState` 调用者（内部全部出口 + 连接层 `:288`/`:296`/`:772`） | 写状态 + observer | 追加 `from === 'opening'` 通知 | 无调用方语义变化；仅 `opening` 出口触发泵 | §2.3 |
| `validateLimits` 调用方（peer `:108`、hub-connection `:78`、hub-edge-host `:791`、plugin `:608`） | 16 键校验 | 17 键校验（新键非法 → `TypeError`） | 无（自动） | §2.6 |
| `resolveLimits` 调用方 | spread 合并 | 自动携带缺省 4 | 无 | `defaults.ts:61–63` |
| 插件 `LIMIT_KEYS` 消费者（`plugin.ts:392–393`、`:427–428`、`:454–455`） | 新键 → `invalid configuration` | 接纳 | 自动 | §7.2 |
| `HostSessionAdapter` / Hub 侧 | 常数 4 | 不变（不读新键） | 无 | `hub-edge-host.ts:211`、`:789–791` |
| 既有测试完整 `ResolvedLimits` literal | 16 键 | 补第 17 键 | 恰 1 处：`observer-red.test.ts:800–811`（SA6 tsc 实测唯一错误） | §14.4 |
| 既有金标 `FROZEN_LIMITS` / `expectedLimitKeys` | 16 键精确集合 | 补键 | 恰 2 处 | §14.4 |
| `Partial<ReplicationLimits>` 测试构型（`K2_MULTI_CHUNK` 等） | Partial | 不受影响 | 无 | `issue449-*.test.ts:55–91` 等 |
| `makeShardedReplicationFacade`（edge shim） | 不传 limits（edge 用缺省） | 不变；SessionHost 用 `DEFAULT_REPLICATION_LIMITS` 常量（`:105`/`:187`）随缺省自动含新键 | 无 | `issue424-sharded-hub.ts:183–191`、`:315–321`、`:426–434` |
| `ws-replication-api.test-d.ts:142–154` `toMatchTypeOf`（11 键超类型） | 通过 | 通过（超类型检查不钉键集） | 无（可选追加新键断言） | — |
| 宿主（使用 peer 的独立项目） | 无窗口 | ≥5 target 首屏 OPEN 分批；可配键 | 无（append-only；minor 发布，ADR 后果节） | — |

---

## 13. 文件范围

### 13.1 ALLOW LIST

| 路径 | 预期改动 | 原因（正文锚） |
| --- | --- | --- |
| `packages/ws-replication/src/types.ts` | `ReplicationLimits` `:57` 后 append `maxConcurrentOpensPerConnection` 成员 + doc | §7.2 |
| `packages/ws-replication/src/defaults.ts` | `DEFAULT_REPLICATION_LIMITS` `:34` 后 append 缺省 4 | §7.2 |
| `packages/ws-replication/src/validate.ts` | `validateLimits` `:158` 后 append `positiveSafeInteger(...)` | §7.2 |
| `packages/ws-replication/src/plugin.ts` | `LIMIT_KEYS` `:181` append 键名 | §7.2 |
| `packages/ws-replication/src/peer-connection.ts` | `:154` 后 host facet `requestOpenPump`；`:305–306` → `pumpOpens()`；`:765–777` `openActiveTargets` hybrid；新增 `pumpOpens()`/`countOpening()`（置于 `openActiveTargets` 之后 `:778` 附近） | §7.3–§7.5 |
| `packages/ws-replication/src/peer-namespace.ts` | `:82` 后 `PeerNamespaceHost.requestOpenPump()` 声明；`:2213–2228` `setState` 尾部通知；删除 `:1323–1330` `onConnectionReady`；`:2034` 注释去引用 | §7.3、§7.6 O4 |
| `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（新） | 全部新验收用例（§14） | §14 |
| `packages/ws-replication/test/ws-replication-issue418-edge-session-split-contract.test.ts` | `FROZEN_LIMITS` `:174–191` 补 `maxConcurrentOpensPerConnection: 4`（C5b `toEqual` 不动） | §14.4 |
| `packages/ws-replication/test/ws-replication-issue299-ac-red.test.ts` | `expectedLimitKeys` `:204–226` 排序加入新键；精确集合断言不动；断言消息可补「+ issue #478 一新键」 | §14.4 |
| `packages/ws-replication/test/ws-replication-observer-red.test.ts` | `:800–811` literal 补 `maxConcurrentOpensPerConnection: 4`（仅类型完整） | §14.4 |
| `packages/ws-replication/test/ws-replication-api.test-d.ts`（可选） | 追加 `expectTypeOf<ReplicationLimits['maxConcurrentOpensPerConnection']>().toEqualTypeOf<number>()`（不删既有） | §14.4 |
| `docs/protocols/instance-replication-v1.md` | §7.1 `:176` 后一句；§17 `:583` 后一条目 + `:606` 后一行；§24.5 `:1139` 改述；**§15.1/§16 不动** | §11.1–11.3、§11.6 |
| `packages/ws-replication/AGENTS.md` | `:14` 后追加边界行 | §11.5 |
| `docs/adr/0036-peer-open-in-flight-window.md` | 文末 append「修订」节（O1 收窄登记） | §7.1、§11.4 |

### 13.2 DENY LIST

| 路径 | 与任务的关系 | 禁止修改原因 |
| --- | --- | --- |
| `packages/ws-replication/src/hub-edge-host.ts` | Edge 上界 `:211`、准入 `:315–324`、释放 `:486`/`:498`/`:574`/`:587`、工厂校验 `:789–791` | Hub 侧行为零变化；Hub 不读新键；`MAX_CONCURRENT_OPEN_ADMISSIONS` 保持模块常数 |
| `packages/ws-replication/src/hub-connection.ts`、`hub-session.ts`、`hub-session-host.ts`、`hub-session-async-host.ts`、`hub-namespace.ts`、`hub-split.ts` | Hub 侧全部形态 | Hub 侧行为零变化 |
| `packages/ws-replication/src/index.ts`、`src/testing.ts` | 公共导出面 | 零新导出（`PeerNamespaceHost` facet 与 `MAX_CONCURRENT_OPEN_ADMISSIONS` 不得加入） |
| `packages/ws-replication/src/frame-io.ts`、`observer.ts`、`backpressure.ts`、`liveness.ts`、`update-transfer.ts`、`error-mapping.ts` | 帧/事件/背压/活性 | wire 与观测面零变化 |
| `packages/replication-protocol/**` | wire codec | wire 零变化 |
| `packages/ws-replication/test/driver.ts`、`harness.ts`、`issue424-sharded-hub.ts`、`issue447-async-seam.ts`、`issue450-flow-seam.ts` | 既有测试缝 | 零新缝（gate/shim/recorder 全部在新测试文件内闭包实现） |
| `docs/protocols/instance-replication-v1.md` §15.1（`:467–520`）/ §16（`:530–548`） | 状态机文本 | Issue 显式零改动（同文件 ALLOW 仅限 §7.1/§17/§24.5 落点） |
| `docs/adr/0032-*`、`0010-*`、`0012-*`、`0013-*`、`0022-*` | 既有决策 | 不触碰；ADR 0036 对 ADR 0032 的关系是补齐 peer 履约，不改其决策 |
| `CONTEXT.md` | 词表 | `:181–183` Peer 条目已由 spec 更新，不重复、不回退 |
| 其它 `limits`/`timeouts`/`backoff` 键相关代码与文档 | 非目标 | 语义与缺省不动 |

---

## 14. 验收与验证映射（测试设计，不写测试）

### 14.0 共通：断言面、缝与纪律（C13）

- **允许观察面**：`run.peer.getConnectionState()`、`run.peer.getNamespaceState(id)`、`run.wire.peerSideCloseInfo`/`hubSideCloseInfo`、`run.frames()`/`allFrames()`/`timeline()`、`peerObserver` 事件（`connection-state-changed`/`channel-state-changed`/`namespace-failed`/`connection-backoff-scheduled`/`goaway-received`/`connection-failed`）、构造期 `TypeError`、`DEFAULT_REPLICATION_LIMITS` 运行时值、深 import 的导出常数 `MAX_CONCURRENT_OPEN_ADMISSIONS`（唯一允许的源码引用，先例 `ws-replication-issue450-flow-lifecycle.test.ts:51–54`）。
- **既有缝**（不新增）：`boot()`（`driver.ts:489–607`；`start:false` `:600`、`waitFor:'none' `:188`/`:603–606`、`limits` `:173`/`:522`/`:550`、`random`、`backoff`、`peerObserver` `:201`/`:554`、`createHub` `:196`/`:516–526`、`wrapHubRegistry` `:212`/`:518`）、`advanceMs`（`:618–621`）、`settle`/`settleUntil`（`harness.ts:250–268`）、`makeHubNamespace`（`harness.ts:526–562`）、`Wire.closePeerSide/closeHubSide`（`:639–640`）、`run.injectHub`（`driver.ts:381–385`）、`makeShardedReplicationFacade`（`issue424-sharded-hub.ts:451–492`）、`collectUnhandledRejections`（`driver.ts:625`）。
- **缺省 authorizer 授权全部 namespace**（`driver.ts:117–136`，无 deny 列表）⇒ 多 target 用例无需自定义 `authorize`。
- **测试文件内局部助手**（非生产缝、不导出）：`makeRecorder()`（复刻 issue254 `:65` 模式：`observer` + `events` + 过滤器）、`makeOpenGate()`（§7.6 O8 形状）、`edgeShim = (options) => makeShardedReplicationFacade(options).replication`（`issue448-live-data-plane.test.ts:601` 先例）、`addTargets(run, n)`（每 ns：`makeHubNamespace(run.hubNode, { owner: HUB_OWNER })` + `run.peer.addTarget({ namespaceId, localOwner: PEER_OWNER })`，`auth-lifecycle-red.test.ts:294–296` 先例）、`statesOf/countState`、`channelEventsAfterReady(events, generation)`（以第 N 个 `connection-state-changed{to:'ready'}` 为代际尺，issue254 `:108–133` 先例）、O7 局部 edge harness（issue421 `:229–327` 模式）。
- **纪律**：零 `skip/only/todo`；零 `vi.mock` 被测对象；零源码 grep（结构守卫深 import 除外）；零真实 sleep；红灯必须红在根因（先证明 4-target 基线绿，再证明 7-target 红）；每个负控改前改后都绿。

**夹具拓扑规则**：需要 Hub 4 槽上界的用例（⑩/①/②/C3/C4/⑥/⑧-N=2）用 `createHub: edgeShim`（真 `createHubReplicationEdge` + 真 `createHubSessionHost`）；需要窗口 10 的用例（⑧-N=10）用 `boot` 缺省 listen 单体 Hub（§7.6 O3）。**gate 同 tick 判据**（O11）：`waitFor:'none'` + `settle()` 后、首次 `release` 前取样。

### 14.1 结构守卫与配置键（C1/C2/C9/C10）

| 用例 | 结构 | 既有缝 | 改前 HEAD 红灯 | 改后绿灯 |
| --- | --- | --- | --- | --- |
| ⑨-a 缺省值 | `expect(DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection).toBe(4)`；`Object.isFrozen(...) === true` | 公共入口 import | `undefined` → 红 | 绿 |
| C2 锁步 | `import { MAX_CONCURRENT_OPEN_ADMISSIONS } from '../src/hub-edge-host.js'`；`toBe(4)` 自检；`expect(DEFAULT…maxConcurrentOpensPerConnection).toBeLessThanOrEqual(MAX_CONCURRENT_OPEN_ADMISSIONS)` | 深 import 先例 | `undefined <= 4` 假 → 红 | 绿 |
| ⑨-b 双入口非法值 | issue299 `:88–151` 构造桩（`STUB_REGISTRY`/`STUB_TIMER`/`transport()`、`withLimit` cast——契约先行模式）；对 `0`、`-1`、`1.5`、`NaN`、`Infinity`、`'4'`：`createHubReplication(hubOptionsWith(x))` 与 `createPeerReplication(peerOptionsWith(x))` 均 `toThrow(TypeError)`；`1/4/10` `not.toThrow()` | 同上 | HEAD 静默接受 → 红 | 绿 |
| ⑨-c 插件路径 | issue299 `:386–431` 模式：`createHubReplicationPlugin({ listen, tokens: [], authorization: [], limits: { maxConcurrentOpensPerConnection: 4 } }, { listen: HUB_LISTEN })` 不抛；`createPeerReplicationPlugin({ expectedHubInstanceId, limits: { maxConcurrentOpensPerConnection: 4 } }, { dial })` + `apply(ctx)` → `requirePeerReplication(ctx).status.state === 'ready'`；`limits: { maxConcurrentOpensPerConnection: 0 }` → `apply` 抛 `TypeError` 且 `requirePeerReplication(ctx)` 抛 `/unavailable/` | `Context` + `dependencies(ctx,'peer')` 桩 | HEAD `LIMIT_KEYS` 拒绝合法键 → `invalid configuration` 红 | 绿 |
| C1-4 Hub 校验携带（负控） | `createHubReplication(hubOptionsWith({ maxConcurrentOpensPerConnection: 1 }))` 与 `createHubReplicationEdge({ …, limits: { maxConcurrentOpensPerConnection: 1 } })` 构造不抛 | 同上 | 绿（HEAD 忽略未知键） | 绿 |

### 14.2 行为用例（窗口、泵、释放）

**⑩ 事故复现（重连形态；必红→必绿）**

夹具：`boot({ start:false, waitFor:'none', random:()=>0, backoff:{baseMs:5,maxMs:20,resetAfterMs:500}, peerObserver, createHub: edgeShim, wrapHubRegistry: gate.wrap })`；1 boot ns + 6 `makeHubNamespace`；7 个 `addTarget`（序 = ns1..ns7）；gate `disarmed`（直通）→ `peer.start()` → `settleUntil` 7 个 live；`gate.arm()`；`run.wire.closePeerSide(1006,'network lost')`；`advanceMs(run, 200)` → wire2 `ready`；`settle()` 取样。

改前红灯（PR 记录）：`connectionState()==='blocked'`；wire2 `peerSideCloseInfo = {1008,'protocol-error'}`；wire2 `hubToPeer` 恰 1 帧连接级 `ERROR{CONNECTION_POLICY_VIOLATION}`；wire2 `peerToHub` OPEN_NAMESPACE = 7；7 个 `disconnected`。

改后断言：`connectionState()==='ready'`；`wire.peerSideCloseInfo === undefined`；`hubToPeer` 零 ERROR；`peerToHub` OPEN_NAMESPACE 恰 4 且 namespaceId 序 = ns1..ns4；`getNamespaceState`：ns1..4 `opening`、ns5..7 `targeted`；observer 重放：每个 `channel-state-changed` 后 opening 集 ≤ 4；按序 `release(ns1..ns7)`：每次释放对应 ns 离开 `opening`（→ bootstrapping/reconciling）、下一 queued ns `targeted→opening` 恰一次；最终 7 个 `live`、连接仍 `ready`、`uh.events` 空。变体（推荐）：gate 先 `arm` 再 `peer.start()`，在首条 wire 断言同一组（覆盖「首次 ready burst」入口）。

**① 10 target + OPEN_OK 延迟**

夹具：`edgeShim` + `gate` armed + 缺省 limits + 10 target；`start()` → `waitConnection('ready')` → `settle()`。断言：恰 4 个 `opening`（ns1..4）、恰 6 个 `targeted`（ns5..10）、零 `disconnected/failed`；`peerToHub` OPEN_NAMESPACE 恰 4（gates 保持后再 `settle()` 仍 4）；`peerSideCloseInfo` undefined；零连接级 ERROR；observer 重放 opening ≤ 4。红灯@HEAD：`blocked` + 1008、10 个 `targeted→opening`、10 个 OPEN。

**② FIFO 逐个放行**

同 ①；按序 `release(ns1..ns10)`：放行 ns1 → ns1 `opening→bootstrapping|reconciling`，**ns5** `targeted→opening` 恰一次；ns2 → ns6 … ns6 → ns10；ns7..ns10 的释放不再产生新 opening。断言：`targeted→opening` 序列恰为 `[ns1..ns10]` 各一次；最终 10 个 `live`、`ready`、零 ERROR/close。红灯@HEAD：首 tick targeted = 0，放行 ns1 后无 ns5 opening。

**⑥ ≤4 负控（逐字不变；改前改后都绿，hybrid 下升级为硬断言）**

- (a) fresh connect：`edgeShim`、无 gate、4 target、`start:false` → add 4 → `start()` → 全 live。断言 `timeline()`：4 个 OPEN_NAMESPACE 全部早于首个 OPEN_OK，OPEN 的 target 序 = addTarget 序；`peerToHub`/`hubToPeer` kind 序列与契约 §5.8 基线逐项相等（`HELLO, OPEN×4, BOOTSTRAP_ACK, SYNC_STEP1…` / `HELLO_ACK, OPEN_OK…`）；`channel-state-changed`：前 4 条 = ns1..ns4 `targeted→opening`，随后 `opening→bootstrapping ×4`、`bootstrapping→reconciling ×4`、`reconciling→live ×4`（按基线）。
- (b) ready 态 add 第 4 个：3 个 live 后 `addTarget(ns4)` → 同一同步段（`settle()` 前后无 gate）`targeted→opening` + 恰 1 个 OPEN 帧，不等待。
- (c) ≤4 重连逐字：4 个 live → `closePeerSide(1006)` → `advanceMs` → wire2 `ready`；第 2 代 `ready` 之后前 8 条 `channel-state-changed` 恰为 `[ns1 d→t, ns1 t→o, ns2 d→t, ns2 t→o, ns3 d→t, ns3 t→o, ns4 d→t, ns4 t→o]`；wire2 OPEN ×4 早于首个 OPEN_OK；4 个回 live。**若实现把两阶段误用于 ≤ 窗口，本条红。**

**⑧ 可配置生效**

夹具：`boot({ start:false, waitFor:'none', limits:{ maxConcurrentOpensPerConnection: N }, wrapHubRegistry: gate.wrap })`（缺省 listen Hub）+ 10 target。`N=2`：首 tick 恰 2 `opening`（ns1,ns2）、8 `targeted`、OPEN 恰 2、`ready`、零 ERROR；逐个放行 → 10 live。`N=10`：10 `opening`、0 `targeted`、OPEN 10、`ready`、零 ERROR（Hub 携带 10 不读）；放行 → 10 live。红灯@HEAD：`N=2` 被忽略 → 10 opening（PR 红灯日志须展示该失败断言）；`N=10` 半边 HEAD 偶然绿。

**C3 七出口释放矩阵**（`edgeShim` + `limits:{ maxConcurrentOpensPerConnection: 2 }` + 5 target + gate；初始 ns1/ns2 `opening`，ns3..ns5 `targeted`；每出口独立 `boot`）

| 出口 | 操作 | 断言（改后） | 红灯@HEAD |
| --- | --- | --- | --- |
| OPEN_OK | `release(ns1)` | ns1 `opening→bootstrapping|reconciling`（后续 live）；ns3 `targeted→opening` 恰一次；opening ≤ 2 | 5 opening / 1008 |
| ns ERROR | `run.injectHub({ kind:'ERROR', code:'INTERNAL_ERROR', safeMessage:'protocol error: INTERNAL_ERROR', namespaceId: ns2 })`（gate 保持 ⇒ Hub 静默，序列安全；注入后不再放行 gate——注入帧不占真实 Hub 出站序列计数，后续真实帧会撞号） | ns2 `opening→failed` + `namespace-failed{cause:'remote-error'}` 恰一次；ns4 `targeted→opening` 恰一次 | 同上 |
| open 超时 | 两 gate 保持；`advanceMs(run, openTimeoutMs + 1)` | 恰 1 个 `namespace-failed{cause:'open-timeout'}`（ns1，首个武装）；`connection-backoff-scheduled{reason:'namespace-recovery'}`；连接 `backoff`；收口后零 `opening`；`advanceMs(backoff)` → wire2 首 tick OPEN ≤ 2（ns1,ns2 序）；**不断言** timeout 后零 `t→o` 边沿 | 5 opening / timer 全武装 |
| removeTarget | `await run.peer.removeTarget(ns1)`（opening 中） | ns1 `opening→closing`（或 CLOSED 未上线 → `closed`）；ns3 `targeted→opening` 恰一次；ns1 CLOSE 流程不阻塞其它；随后 `release` 全部 → ns2..ns5 live | 无排队者 |
| 连接失联 | `closePeerSide(1006)` | 全部离开 `opening`（`disconnected`）；连接 `backoff` 期间零新 opening；`advanceMs` → wire2 首 tick OPEN ≤ 2 | 重连首 tick 5 OPEN |
| GOAWAY 静默 | `injectHub({ kind:'GOAWAY', reasonCode:'SERVER_RESTARTING', drainTimeoutMs: 60_000 })` | `goaway-received`；全部 `disconnected`（零 opening）；drain 窗口内 `settle()` 零新 `t→o`、OPEN 计数不变；deadline 后 `backoff` | （守卫必要性用例；HEAD 亦无新 opening） |
| fatal | `run.wire.closeHubSide(1008,'protocol-error')` | `ready→blocked`；全部 `disconnected`；零 stranded `targeted`；零新 opening；`addTarget(ns1)`（既有）→ config-change 重建 → wire2 首 tick OPEN ≤ 2 | 重连首 tick 5 OPEN |

「恰一次」口径：每个 ns 的 `targeted→opening` 边沿计数恰 1（或 0——从未获得槽位的 removeTarget 例外）；全部压力结束后（ready 且无 gate 挂起）所有 active target `live`。

**C4 触发点 2 与守卫**

- 满窗 add：`edgeShim` + gate + 缺省 4 + 4 target opening → `addTarget(ns5)` → ns5 `targeted`、OPEN 计数仍 4；`release(ns1)` → ns5 `targeted→opening` 恰一次。红灯@HEAD：ns5 立即 opening → 5 OPEN → 1008。
- 离开 ready 清零：`await run.peer.stop()` → 全部 `closed`、零 `opening`（控制组，HEAD 亦绿）。

**O7 负控（改前改后都绿）**

- Hub 不读：文件内局部 edge harness（issue421 `makeFactory` 模式）：`createHubReplicationEdge({ instanceId: HUB_INSTANCE, timer, authorize: () => gate.promise, resolveSessionSink: 记录型 sink, limits: { maxConcurrentOpensPerConnection: 1 } })`；`acceptTrusted(wire.hubEnd, { peerInstanceId })`；`wire.inject(helloFrame(1))`；`inject(openFrame(NS_A,2))`、`inject(openFrame(NS_B,3))`；`settle()` → `wire.closes` 空、`outbound` 零 ERROR、`authorizeCalls` = 2；`gate.resolve(AUTHORIZED)` → `connection.namespaces = {A,B}`。若 Hub 读 1，第 2 个 OPEN 必 `1008`。
- peer 不 clamp：`boot({ start:false, waitFor:'none', limits:{ maxConcurrentOpensPerConnection: 10 }, createHub: edgeShim })` + 10 target → `start()` → `peerToHub` OPEN = 10（首 tick）；`hubToPeer` 恰 1 帧连接级 `ERROR{CONNECTION_POLICY_VIOLATION}`；`peerSideCloseInfo = {1008,'protocol-error'}`；`blocked`。若实现 clamp 到 4 → 4 OPEN + ready → 断言红。

**C11 零变化**：不在新文件重复断言导出面；证据 = `ws-replication-issue418…` C5a（`FROZEN_PRODUCTION_EXPORTS` 不改即绿）、C5b（仅 `FROZEN_LIMITS` 补键）、`ws-replication-observer-red.test.ts:1225–1232`（字段白名单不改）、`ws-replication-issue423-observer-emission-split.test.ts`（事件金标不改）全部保持绿。

### 14.3 验收映射总表

| 需求或风险 | 现有证据 | 所需行为测试 | 预期观察 |
| --- | --- | --- | --- |
| 事故根因（≥5 burst → 1008） | 契约 §3.1 10/10；§3.2 阈值 5 | ⑩ 重连 + 变体 | 改前 blocked/1008/7 OPEN；改后 ready/4 OPEN/7 live |
| 在途 ≤ 窗口、其余 `targeted` | 契约 §5.6 | ① | 首 tick 4 opening / 6 targeted / 4 OPEN |
| FIFO 按 `addTarget` 序 | 契约 §5.7 | ② | `t→o` 序列 = ns1..ns10 各一次 |
| 释放恰一次 / 7 出口 | §2.3 单写点 | C3 矩阵 | 每出口：下一排队者 `t→o` 恰一次；无 stranded |
| 触发点 2（ready 态 add） | `peer-connection.ts:305–306` | C4 满窗 add | 满窗时 `targeted`，释放后开 |
| 守卫 / 离开 ready 清零 | §2.4 收口次序 | C3 失联/GOAWAY/fatal、stop | 零 opening 残留、零新 opening、重连首 tick ≤ 窗口 |
| ≤4 逐字不变 | 契约 §5.8 基线 | ⑥(a)(b)(c) | 事件序/帧序与基线逐项相等（改前改后绿） |
| 可配置生效 | 契约 §5.9 | ⑧ N=2 / N=10（listen） | 恰 2 / 恰 10 opening |
| 配置错误响亮 / 插件接纳 | `validate.ts:24–26`、`plugin.ts:181` | ⑨-a/b/c | TypeError × 双入口 × 6 值；插件 apply 路径 |
| 缺省与 Edge 锁步 | `hub-edge-host.ts:211` | C2 | 缺省 ≤ 常数；常数自检 4 |
| Hub 不读 / peer 不 clamp | `hub-edge-host.ts:789–791` | O7 两负控 | 2 OPEN 均接纳；10 OPEN + 1008 |
| open-timeout 与恢复轨道交互 | 契约 O5；§8.3 | C3-timeout | 恰 1 timeout 事件；重连首 tick ≤ 2 |
| 观测面/wire/公共面零变化 | 既有冻结测试 | C11（既有测试不改即绿） | 全绿 |
| 类型面 | SA6 临时补丁 tsc | 包 `tsc -p` | exit 0 |

### 14.4 既有金标维护清单（O9 授权边界）

| 文件 | 锚点 | 必改 | 保留 |
| --- | --- | --- | --- |
| `ws-replication-issue418-edge-session-split-contract.test.ts` | `FROZEN_LIMITS` `:174–191`；C5b `:566–571` | `+ maxConcurrentOpensPerConnection: 4` | `toEqual(DEFAULT_REPLICATION_LIMITS)`、`FROZEN_PRODUCTION_EXPORTS` 不动 |
| `ws-replication-issue299-ac-red.test.ts` | C1 `expectedLimitKeys` `:204–226` | 排序加入 `'maxConcurrentOpensPerConnection'` | `Object.keys(...).sort()` 精确集合 `toEqual`（不得改「至少包含」） |
| `ws-replication-observer-red.test.ts` | `ConnectionSenderHost.limits` literal `:799–811` | `+ maxConcurrentOpensPerConnection: 4, // issue #478` | 断言零改动 |
| （可选）`ws-replication-api.test-d.ts` | `:437–442` 附近 | 追加 `ReplicationLimits['maxConcurrentOpensPerConnection']` 为 `number` | 不删既有 |

预期零翻转：既有测试无 `from:'disconnected'` 断言（grep 零匹配）、无 ≥5 target「首 tick 全 opening」断言（grep 零匹配）；以包内全量回归为准。

---

## 15. 实施顺序（红灯先行）、风险与回滚

### 15.1 实施顺序

1. **红灯**：新建 `ws-replication-issue478-open-window.test.ts`，按 §14 写全部用例；在改前 HEAD 运行并留档——红灯集：⑩（+变体）、①、②、⑧(N=2)、⑨-a/b/c、C2、C3（除 GOAWAY/stop 控制段）、C4 满窗 add；负控集（改前必须绿）：⑥(a)(b)(c)、⑧(N=10)、C1-4、O7 两项、C3-GOAWAY/stop 段。红灯若来自 fixture/超时/入口错误，先修夹具再留档。
2. **C1 配置键**（`types.ts` → `defaults.ts` → `validate.ts` → `plugin.ts`）：转绿 ⑨-a/b/c、C2、C1-4；此时 peer 尚未读键（⑧ N=2 仍红）。
3. **金标维护**（§14.4 三处 + 可选一处）→ 包 `tsc -p` 转绿。
4. **C3/C4 窗口机制**：`PeerNamespaceHost.requestOpenPump` 声明 → `setState` 通知 → `PeerConnectionImpl` host facet + `pumpOpens()` + `countOpening()` → `openActiveTargets` hybrid → `addTarget :305–306` 改调用 → 删除 `onConnectionReady` + 修 `:2034` 注释 → 转绿 ⑩/①/②/⑧/C3/C4；⑥ 全程保持绿。
5. **文档**：协议 §7.1/§17/§24.5、包 AGENTS.md、ADR 0036 修订段。
6. **门**：`NODE_OPTIONS=--conditions=nomicore-source pnpm --filter @nomicore/ws-replication typecheck`（或 `tsc -p`）→ 0；`NODE_OPTIONS=--conditions=nomicore-source pnpm test`（或 `vitest run packages/ws-replication/test`）包内全量绿；`git diff --check` 干净；建议 root `pnpm typecheck` + `pnpm test`（O10）；PR 描述记录红灯/绿灯日志、金标维护单列、O1 裁定与 ADR 修订；`Closes #478`，对 #476 用 `Refs #476`/`Part of #476`。

### 15.2 风险与缓解

| 风险 | 等级 | 缓解 |
| --- | --- | --- |
| 漏通知 ⇒ stranded `targeted`（永不 opening） | 中 | 单写点结构性覆盖（§2.3）；C3 七出口「下一排队者恰一次」+「最终全 live」断言；代码评审项：`peer-connection.ts` 内 `startOpen()` 调用点恰一处 |
| ≤4 行为回归（两阶段误用于 ≤ 窗口） | 中 | hybrid + ⑥(c) 硬断言（首 8 条事件逐字） |
| open-timeout 时泵在 finalize 同步段启动排队者随即被重建投影 | 低 | 零额外 wire（epoch 门 `:355`）；O5 口径显式接受；测试不断言其缺席 |
| > 窗口两阶段改变 `d→t` 边沿次序 | 低 | ADR 后果节已登记；既有测试零 `from:'disconnected'` 断言；全量回归 |
| 注入 ERROR 后序列撞号（C3-ERROR 用例） | 低 | 注入后不再放行 gate、不再期待 Hub 真实帧；用例到此为止 |
| ADR 修订与契约 §6.4「不改 ADR」建议不一致 | 低 | 本设计显式裁定并给出降级路径（PR 描述 + follow-up）；交 SA8 复查 |
| 多 target listen 既有用例时序敏感 | 低 | SA6 审计 + 本设计 grep；全量回归为准 |
| 环境差异（本机 `vitest --typecheck` 误报） | 低 | 类型门以包 `tsc -p` 为准；在标准 `pnpm test` 环境重跑 |

### 15.3 回滚点

- 机制与配置键同 PR 交付；回滚 = 整 PR revert。无 wire/持久化/迁移变化；配置键 append-only——回滚后显式配置该键的宿主回到 HEAD 行为（未知键被 `resolveLimits` spread 后忽略、插件白名单拒绝），与 ADR 后果节「minor、非 breaking」一致。
- 若仅需关闭窗口行为而保留配置键：不存在该中间态（Issue 要求门控 `startOpen()` 本身）；不建议以「读键但不门控」的部分实现发布。

### 15.4 残余与 follow-up（显式不在本任务内）

- Hub 侧把溢出改为排队（ADR 0036 被否决方案/另票）；peer 远端 1002/1008 可诊断性（连接级 ERROR 帧被 `peer-connection.ts:585–590` 丢弃）。
- Hub 侧若日后可配上界，O7「Hub 不读」负控需随之更新（契约 §9 O7 注记）。
- re-add 是否应升到队尾：本设计按 Map 序不重排（O6）；若 Owner 期望另立规格。

---

## 16. 评审修订映射

本轮（iteration 0）无 `wiki/raw/task_478_sa2_review.md`；无评审 finding 需映射。后续评审意见到达时在本节逐条登记 `Finding → 修订位置 → 处理结果` 并原位更新全文。

---

## 17. 是否需要设计后 ADR 冲突复查

**需要**（`requiresConflictRecheck: true`）。理由：

1. **修订既有决策措辞**：O1 hybrid 把 ADR 0036 决策 4「先投影全部再泵」收窄为「仅可泵 target 数 > 窗口」，并把后果节事件序登记收窄为「> 窗口」；本设计要求同 PR 内 append-only 修订段（§11.4），与契约 §6.4「不在本 PR 改 ADR」建议不同——需 SA8 裁定登记形态。
2. **协议规范性新增**：§7.1 新增 peer 侧规范性义务、§17 新增上限键与校验行、§24.5 改述 Edge 上界的协议正当性来源。
3. **公共配置面 append-only**：`ReplicationLimits` 新必填成员与 `DEFAULT_REPLICATION_LIMITS` 新值（既有金标 3 处机械更新）。
4. **新内部生命周期通知面**：`PeerNamespaceHost.requestOpenPump`（决策 3 既定形态，但不进公共面）——确认与 ADR 0032/0010 的 seam 纪律无冲突。

无阻塞：全部所需事实已在 `d75bfff` 上逐行核实；实现可由本设计直接进入。
