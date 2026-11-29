# Issue #478 SA6 验收契约 — Peer OPEN 在途窗口（tracer bullet，ADR 0036）

- 任务：`Ticket(ws-replication)：peer OPEN 在途窗口 maxConcurrentOpensPerConnection（tracer bullet，ADR 0036）`
- 类型：**Feature / tracer bullet**（ADR 0036 的 peer 侧履约能力；不是既有 Bug 的根因修复）
- 权威基线：worktree HEAD `d75bfff98116571cbb6da1c422e757bc4c6c71d8`（= `spec/476-peer-open-in-flight-window`，ADR 0036 已在树内，生产实现未开始）
- 固定输入：
  - `wiki/raw/task_issue-478.md`（Issue body；REST 核验 0 comments）
  - `docs/adr/0036-peer-open-in-flight-window.md`（规范性设计，下文简称 ADR 0036）
  - `docs/protocols/instance-replication-v1.md`（wire/状态机规范）
- SA8 产物：无（本任务无 conflict report / relevant-decisions 输入）；本文件是唯一固定产出。
- 产出边界：本文件是**诊断 + 验收契约**。不包含实现代码、不提交可执行测试；测试由后续实现阶段按本契约落盘。SA6 的临时诊断探针在收尾前已删除（见 §11）。

---

## 1. 结论摘要

事故可稳定复现，根因链闭合：

1. peer 在 HELLO_ACK 后由 `onHelloAck → openActiveTargets()` **同步遍历全部活跃 controller 并逐个 `startOpen()`**（`peer-connection.ts:530`、`:765–777`）；ready 态 `addTarget` 也直接 `startOpen()`（`:305–306`）。三个入口都没有「每连接在途 OPEN」上界。
2. `startOpen()` 同步置 `opening` 并武装 open timer（`peer-namespace.ts:342–346`），随后在本地 `registry.open` resolve 后才发送 `OPEN_NAMESPACE`（`:350`、`:404–410`）。因此 N 个 target 的 OPEN 帧会在同一 tick 内以微任务 burst 出站。
3. 公共 edge 工厂的 `HostSessionAdapter` 对每个首开 OPEN 执行 `pendingOpenCount += 1`（`hub-edge-host.ts:324`），上界是模块常数 `MAX_CONCURRENT_OPEN_ADMISSIONS = 4`（`:211`）；第 5 个在途 OPEN 到达即 `connectionFatal('CONNECTION_POLICY_VIOLATION', 1008)`（`:315–317`），断整条连接。
4. 槽位只在 `settleAdmission` 的异步链完成后释放：`await port.openAdmission`（`:428`）→ `await resolveSessionSink`（`:455`、`:468`）→ `pendingOpenCount -= 1`（`:498`；另 `:574`/`:587` 两终局出口）。该链至少跨 2 个微任务；peer 的 burst 在这个窗口内必然把计数推到 5。
5. 1008 之后 peer 收到远端 1002/1008 进入 `blocked`（`peer-connection.ts:918–920`、`:1007–1018`），全部 controller 投影 `disconnected`；宿主没有「在途 ≤4」的公共控制面（`addTarget/removeTarget/waitForLive/notifyAuthChanged/status` 都无法履行该约束）。下一次 `requestRebuild/re-add` 仍是全量 burst，形成死局。

与直觉相反的事实（本次因果实验）：即使**完全不扣住** Hub 侧 `registry.open`，7 target 的 burst 也已经确定性地触发 1008；扣住 `registry.open` 时观察到 `gatedOpens = 0`（1008 发生在任何 session 的 `registry.open` 调用之前）。也就是说，在确定性内存 transport（`test/harness.ts:584–591`：每帧 `queueMicrotask` 投递）下，**「全量 burst」本身**就足以打穿 4 槽窗口；「Hub 会话解析慢」是真实网络下把竞速变为确定性的放大条件，但不是本复现的必要条件。这个事实决定了契约必须测「首个 tick 的 OPEN 帧数」，而不能只测「最终是否 live」。

本标准需满足的验收判据：在改前 HEAD 上，行为契约测试必须红在**这个根因**（1008 / 全量 opening / 缺配置键），而不是红在 fixture、超时或入口错误；负控（≤4 target、listen 形态、Hub 不读键、peer 不 clamp）在改前改后都必须绿。

---

## 2. 环境、基线、运行入口

### 2.1 环境

- Node `v24.13.0`；vitest `3.2.7`；TypeScript `5.9.3`；pnpm workspace 仓库。
- worktree：`/home/wangjian/nomicore-fix-issue-478`；HEAD `d75bfff`；分支 `mabf/issue-478`。
- 本 worktree 初始没有本地 `node_modules`（宿主依赖装在相邻仓库）。SA6 为运行诊断探针使用临时依赖链接；这些链接为**未跟踪的临时物**，收尾已删除（§11）。实现阶段应使用宿主/CI 的标准安装方式。
- 基线验证（本机）：
  - `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` → **exit 0**。
  - `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test --typecheck.enabled=false` → **运行时全绿**：102 个测试文件 / 983 个用例通过（其中包含 SA6 临时探针 1 文件 / 1 用例；删除探针后既有基线为 **101 文件 / 982 用例**）。该数字仅为基线证据，不含本任务的任何新增测试。
  - 说明：本机 `vitest --typecheck` 对 `*.test-d.ts` 使用外部安装的 vitest 类型，出现 `Expected 1 arguments, but got 0` 的环境性误报（`ws-replication-api.test-d.ts` 等），并因相邻仓库未安装 `packages/namespace-api` 依赖而报 89 个 source typecheck 错误；同一 ws-replication 文件经包 `tsc -p` 通过，故类型门以 `tsc -p packages/ws-replication/tsconfig.json` 为准。实现阶段应在标准 `pnpm test` 环境重跑，不应把该环境差异当作代码红/绿。

### 2.2 运行入口

后续实现/验收测试必须被仓库真实测试入口发现：

```bash
# 包类型门
NODE_OPTIONS=--conditions=nomicore-source pnpm --filter @nomicore/ws-replication typecheck
# 或本机等价：node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json

# 包内全量测试（标准入口；根脚本）
NODE_OPTIONS=--conditions=nomicore-source pnpm test
# 或聚焦：
NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test

# diff 卫生
git diff --check
```

建议新增验收测试文件：`packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（运行时行为）。不需要新增 fixture 文件：全部夹具缝已存在（见 §4.1）。

---

## 3. 事故复现与根因证据

### 3.1 正向复现（精确事故形态：7 个已 live target 断线重连）

夹具（全部为既有缝，无新生产 seam）：

```text
boot({ start:false, waitFor:'none', random:()=>0,
       backoff:{baseMs:5,maxMs:20,resetAfterMs:500},
       peerObserver: recorder,
       createHub: (options) => makeShardedReplicationFacade(options).replication })
→ 1 个 boot namespace + 6 个 makeHubNamespace(run.hubNode)
→ 7 个 addTarget（addTarget 序 = Map 插入序）
→ peer.start() → 首个连接全部 live
→ run.wire.closePeerSide(1006,'network lost')
→ advanceMs(run, 200) → 第二条 wire（重连）
```

改前 HEAD 观察（**10/10 次完全一致**；第二条 wire）：

```json
{
  "wires": 2,
  "lastWirePeerFrames": ["HELLO","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE"],
  "lastWireHubFrames": ["HELLO_ACK","ERROR"],
  "lastPeerCloseInfo": { "code": 1008, "reason": "protocol-error" },
  "connectionState": "blocked",
  "states": ["disconnected","disconnected","disconnected","disconnected","disconnected","disconnected","disconnected"],
  "afterReconnectEvents": [
    "conn:ready->backoff",
    "chan:ns…01:live->disconnected", "…×7",
    "conn:backoff->connecting", "conn:connecting->handshaking", "conn:handshaking->ready",
    "chan:ns…01:disconnected->targeted", "chan:ns…01:targeted->opening", "…×7",
    "conn:ready->blocked",
    "chan:ns…01:opening->disconnected", "…×7"
  ]
}
```

Hub 侧 ERROR 的 code（从 `run.frames().hubToPeer` 解码）为 `CONNECTION_POLICY_VIOLATION`，无 `namespaceId`（连接级 ERROR）。这与 `hub-edge-host.ts:315–317` 的 `connectionFatal('CONNECTION_POLICY_VIOLATION', 1008)` 单点完全对应。

同一事故的初始连接形态（`start:false` + 7 target + `peer.start()`）同样复现：连接 `ready → blocked`，7 个 OPEN 帧，`HELLO_ACK + ERROR`，close 1008，全部 target `disconnected`。

### 3.2 规模/阈值扫描

| target 数 | 拓扑 | 观察 |
| --- | --- | --- |
| 4 | 公共 edge 工厂（`makeShardedReplicationFacade`） | `ready`，4 个 OPEN，4 个 target 全 `live`，零 ERROR |
| 5 | 同上 | `blocked`，5 个 OPEN，1 个连接级 `ERROR{CONNECTION_POLICY_VIOLATION}`，close `1008`，5 个 target `disconnected` |
| 7 | 同上 | 同上（7 个 OPEN / 7 个 disconnected） |
| 10 | 同上 | 同上（10 个 OPEN / 10 个 disconnected） |

阈值恰为 5 = `MAX_CONCURRENT_OPEN_ADMISSIONS(4) + 1`，与 Hub 侧准入上界严格对应。

### 3.3 负控（改前必须绿）

1. **同 7 target 对 listen 单体 Hub**（`boot` 缺省 `createHubReplication`，不注入 edge 工厂 shim）：`ready`，7 个 OPEN，7 个 target 全 `live`，零 ERROR。证明红不是「多 target 不支持」或「Registry/peer 通用故障」。
2. **4 target 对公共 edge 工厂**：`ready`，4 个 OPEN，全部 `live`，零 ERROR。证明红只在 `> MAX_CONCURRENT_OPEN_ADMISSIONS` 时出现。
3. **≤4 target 的 `addTarget` 逐次 live**（本报告 §3.1 的首个连接建立过程）：每一个 `addTarget` 都只产生一个 OPEN，连接保持 ready；证明改前的稳态/小规模行为是可用基线。

### 3.4 因果实验（区分「慢解析」与「burst」）

- 以 `wrapHubRegistry` 包装 Hub registry 的 `open`（per-namespace gate），重跑 7 target 初始连接：
  - 改前 HEAD：`gatedOpens = 0`；连接仍在**任何** session 调 `registry.open` 之前就被 1008 收口；7 个 OPEN 帧全部已出站。
  - 结论：在本确定性 transport 中，打穿来自「同一 tick 全量 burst + Hub 准入异步结算至少 2 微任务」，不是「session 解析太慢」单一条件；慢解析只是现实网络下的放大器。该结论直接决定 case ① 的断言面 = 首个 tick 的 OPEN 帧数/`opening` 数，而不是「等一段时间后看是否 live」。
- 以 issue #450 的既有 `deferSinkResolve` 延迟解析夹具重跑 7 target：同样 1008（`ready → blocked`，7 OPEN，全部 disconnected）。证明「慢 `resolveSessionSink`」也会独立触发同一出口。
- 4 target + 持有 Hub `registry.open` + `advanceMs(5000)`：恰好 1 个 `namespace-failed{cause:'open-timeout'}` 后连接走既有 issue #254 恢复轨道进入 `backoff`；其余 open timer 随连接收口被清。该实验用于确定「open timeout 释放」用例的可见面（见 §5.3），避免把「每个 target 都产生 timeout 事件」写成错误断言。

### 3.5 根因链

| Step | Fact | Evidence | Confidence |
| --- | --- | --- | --- |
| 症状 | 7 target peer 重连被 close 1008，全部 namespace 失联 | 本报告 §3.1 原始观察；`peer-connection.ts:918–920` 分类 | 高 |
| 直接故障点 | 公共 edge 工厂第 5 个在途 OPEN 触发 `CONNECTION_POLICY_VIOLATION` 1008 | `hub-edge-host.ts:211`（常数 4）、`:315–317`（判定 + `connectionFatal`） | 高 |
| 触发条件 | peer ready 时同一 tick 对 ≥5 个 target 同步 `startOpen()`；OPEN 帧在 Hub 准入链释放首个槽位前全部到达 | `peer-connection.ts:530`、`:765–777`、`:305–306`；`peer-namespace.ts:342–346`、`:350`、`:404–410`；`hub-edge-host.ts:425–455`、`:468`、`:498`；`test/harness.ts:584–591` | 高 |
| 最深根因 | peer 没有「每连接 OPEN 在途」概念；三个 burst 入口（首次 ready / 每次重连 ready / ready 态 addTarget）都无窗口；ADR 0036 决策 1–4 要求的履约能力缺位 | `peer-connection.ts` 全文无 `maxConcurrentOpens`/窗口符号；`src/index.ts` 无相关配置键；`DEFAULT_REPLICATION_LIMITS` 16 键中无该键 | 高 |
| 放大因素 | 重连/re-add 必然全量 burst；`addTarget` 在 ready 态逐次/批量都是立即 OPEN；宿主无公共旁路 | `peer-connection.ts:293–298`、`:305–306`、`:1075–1105` | 高 |
| 非原因 | transport 容量、Hub 吞吐、namespace 数、fixture 超时、session 慢解析（单独可触发，但非必要条件） | §3.3 两个负控 + §3.4 `gatedOpens=0` 实验 | 高 |

### 3.6 影响面

- **受影响拓扑**：只有「peer ↔ 以公共 `createHubReplicationEdge` 装配的 Hub」这一种；缺省 listen、`listen:false` SessionHost、γ 异步工厂都没有每连接并发 OPEN 上界，不受影响。
- **受影响规模**：同一连接活跃 target ≥5（阈值 = Edge 常数 4 + 1）；≤4 target 的 peer 不受影响（§3.3 负控）。
- **受影响时刻**：首次 ready、每次重连 ready、`requestRebuild('re-add'/'config-change')` 后的重连 ready；ready 态批量 `addTarget` 也可触发同一窗口（每次 addTarget 立即 OPEN，连续 add 可累积在途）。
- **后果**：整条连接 1008 关闭，该连接上**全部** namespace 一并失联；peer 进入 blocked，宿主公共面没有可履行「在途 ≤4」的控制动作，下一次重建/重授权再次 burst → 再次 1008（死局）。
- **不受影响**（本 PR 后）：wire 字节/字段、Hub 侧 listen/edge/session 行为、公共 API/事件面、≤4 target peer、旧 peer 的既有 1008 行为（ADR 显式保留）。

### 3.7 排除的假设

| 假设 | 排除依据 |
| --- | --- |
| 测试/fixture 不稳定导致偶发 1008 | 7-target 重连 10/10 确定性；4-target 与 listen 负控 10/10 绿（§3.2/§3.3） |
| target 数量/Registry 无法承载多 namespace | 同 7 target 对 listen 单体 Hub 全部 live；4 target 对 edge 工厂全部 live（§3.3） |
| 必须「Hub 会话解析慢」 | 不扣住 `registry.open` 时仍 1008；扣住时 `gatedOpens=0`（§3.4） |
| wire 帧损坏/错序 | Hub 只回 `HELLO_ACK + ERROR{CONNECTION_POLICY_VIOLATION}`，close 1008；1008 前无 namespace 数据帧（§3.1） |
| peer 本地 Registry.open 失败 | 7 个 OPEN_NAMESPACE 均已出站，失败点在 Hub 准入计数（§3.1/root-cause 表） |
| Hub 背压/发送失败 | 1008 发生在 session 建立前，与 data 账本/水位无关（`hub-edge-host.ts:315–317`） |
| 需要修改 Hub 侧才能修复 | 本 PR 的 peer 侧窗口即可履约；Hub 侧排队化是另票根因修复（§7 非目标） |

---

## 4. Issue 验收项 1:1 映射

> 左列为 Issue body 的原始 checkbox（逐字压缩）；右列为本契约的验收项 ID 与可执行判据。

| # | Issue checkbox | 契约项 | 验收判据（可执行面） |
| --- | --- | --- | --- |
| 1 | 新键 `maxConcurrentOpensPerConnection` 按 `limits` 键族纪律落地：`ReplicationLimits` 成员、缺省 4、启动期响亮校验（正安全整数 ≥1；0/负数/非整数/非数构造期 TypeError）、peer 插件配置键白名单 append-only 接受；Hub 侧校验并携带但**不读取**（Edge 上界仍为模块常数，peer 不 clamp） | **C1** | §5.1、§5.9、§5.10；默认键/值断言、双入口 TypeError、插件装配、Hub 不读行为负控、peer 不 clamp |
| 2 | 结构守卫测试：缺省值 ≤ Edge 的 `MAX_CONCURRENT_OPEN_ADMISSIONS`（两侧锁步） | **C2** | §5.2；`DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection <= MAX_CONCURRENT_OPEN_ADMISSIONS` |
| 3 | 在途计数派生自 controller `opening` 态（无独立计数器）；窗口门控 `startOpen()` 调用本身；controller 状态迁移唯一单点在 `from === 'opening'` 时经 controller 宿主 facet（内部接口，不进公共面）通知连接层泵一次——覆盖 OPEN_OK / ns ERROR / open 超时 / removeTarget / 连接失联 / GOAWAY 静默 / fatal 全部出口恰一次释放 | **C3** | §5.3 release 矩阵；派生计数/单点实现约束；7 出口行为测试；`PeerNamespaceHost` 不是公共导出 |
| 4 | 泵按 controller 插入序（= `addTarget` 序）FIFO，触发点恰三处：ready（先把全部活跃 `disconnected \| failed` 投影 `targeted` 再泵，现状投影语义不变）、ready 态 `addTarget` 新 controller、任一 controller 离开 `opening`；泵守卫 `connState === 'ready' && !goawayActive`；离开 ready 无显式清零（派生计数随 `disconnected` 投影归零） | **C4** | §5.3、§5.4；FIFO 顺序断言、三触发点、守卫、离开 ready 清零 |
| 5 | 用例 ⑩ 事故复现：改前 HEAD 必红（PR 记录）、改后必绿——edge 工厂 shim + Hub 侧 registry open 扣住 + 7 target，连接不 1008、全部 live | **C5** | §5.5；本报告 §3.1 的改前证据即规范红灯 |
| 6 | 用例 ①：10 target、Hub 侧 OPEN_OK 延迟——任一时刻 `opening` ≤4、其余恒 `targeted`、Hub 侧同 tick OPEN 帧 ≤4 | **C6** | §5.6 |
| 7 | 用例 ②：逐个放行 OPEN_OK 后按 `addTarget` 序泵至全部离开 `opening` | **C7** | §5.7 |
| 8 | 用例 ⑥ 负控：≤4 target 的 peer OPEN 帧时序与 `channel-state-changed` 事件序逐字不变 | **C8** | §5.8；改前基线见 §3.3/§5.8 |
| 9 | 用例 ⑧ 可配置生效：设 2 → 同 tick `opening` 恰 2；设 10 → 10 个 target 同 tick 全部 `opening` | **C9** | §5.9；注意拓扑约束（O3） |
| 10 | 用例 ⑨：非法值构造期 TypeError 响亮；插件配置路径接受新键有测试 | **C10** | §5.9 |
| 11 | 观测面零变化：不新增事件型/字段/错误码/状态或状态边；wire 零变化；Hub 侧行为零变化 | **C11** | §5.11；既有 observer schema/export 冻结测试保持绿 |
| 12 | 协议文档同步：§7.1 规范性一句；§17 上限表 + 校验块一行 + 超过 Edge 上界必撞 1008 登记；§24.5 改述；§15.1/§16 零改动；包 AGENTS.md 边界行补窗口纪律 | **C12** | §6；逐条给出落点与锚点 |
| 13 | 测试纪律：只断言外部行为（wire 帧 / observer 事件 / `getNamespaceState` 投影 / close code / TypeError）；零源码 grep（导出常量结构守卫除外）；零 skip/only/todo；零 mock 被测对象；使用既有 driver 缝；零新缝 | **C13** | §5.0、§5.12 |
| 14 | 包 typecheck + 包内全量测试绿；`git diff --check` 干净；PR 不关闭 tracking issue #476 | **C14** | §7 |

---

## 5. 测试契约（逐用例）

### 5.0 共通断言面与既有缝

**允许观察的面（C13）**：`run.peer.getConnectionState()`、`run.peer.getNamespaceState(id)`、`run.wire.peerSideCloseInfo` / `run.wire.hubSideCloseInfo`、`run.frames()` / `run.allFrames()` / `run.timeline()`（解码后的 wire kind + 原字节）、`peerObserver` 事件（`connection-state-changed` / `channel-state-changed` / `namespace-failed` / `connection-failed`）、`createPeerReplication` 构造期 `TypeError`、`createHubReplicationEdge` 构造期 `TypeError`、`DEFAULT_REPLICATION_LIMITS` 的运行时值。

**既有 driver 缝（不新增）**：

| 缝 | 位置 | 用途 |
| --- | --- | --- |
| `boot()` | `test/driver.ts:489–607` | 组装真 peer + 真 Registry/Runtime + 可注入 Hub；`start:false` 允许先注册全部 target |
| `createHub` | `test/driver.ts:196`、`:516–526` | 注入公共 edge 工厂 shim（`makeShardedReplicationFacade`，`test/issue424-sharded-hub.ts:451–492`，内部真身 `createHubReplicationEdge` + `createHubSessionHost`） |
| `wrapHubRegistry` | `test/driver.ts:212`、`:518` | 以 per-namespace gate 扣住 Hub 侧 `registry.open`（延迟 OPEN_OK / 把解析窗口显式拉长） |
| `peerObserver` | `test/driver.ts:200–201`、`:554` | 记录 peer 事件序；不改变行为 |
| `limits` | `test/driver.ts:173`、`:522`、`:550` | 注入 `maxConcurrentOpensPerConnection` 或覆盖 Hub/peer 两侧配置 |
| `deferTask` / `advanceMs` | `test/driver.ts:193`、`:549`、`:618–621` | 显式微任务泵与虚拟时钟推进（backoff/open timer） |
| `waitFor:'none'` / `start:false` | `test/driver.ts:188`、`:600–606` | 在就绪/开窗之前观察 target 投影 |
| `settle` / `settleUntil` | `test/harness.ts:250–268` | 微任务排空 / 带预算谓词等待 |

**新增测试文件**：`packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`。**不新增 fixture 文件、不导出新测试 API**。

**同 tick 判据**：所有「同 tick」断言都在**首次释放任何 gate 之前**、且 `waitFor:'none'` 的 `settle()` 之后取样；gate = per-namespace `registry.open` deferred（见 §5.2/§5.3）。不得用真实时间 sleep。

> 重要拓扑规则：需要 `opening` 上界 4 的用例（① / ② / ⑩）用**公共 edge 工厂 shim**；需要 limit = 10 的用例（⑧ 的 10 半边）必须用**没有 4 槽上界的 listen 单体 Hub**（否则 10 会按 ADR 0036 决策 1 确定性撞 1008，见 O3）。

### 5.1 契约项 C1：配置键纪律

实现落点（ADR 0036 决策 1 / 后果节逐条）：

| 落点 | 当前锚点 | 要求 |
| --- | --- | --- |
| `ReplicationLimits` | `types.ts:23–58`（`maxConcurrentAssembliesPerConnection` 在 `:44–48`） | append 新成员 `readonly maxConcurrentOpensPerConnection: number;`，doc comment 对齐 `maxConcurrentAssembliesPerConnection` 体例：缺省 4、约束 ≥1、**仅 peer 侧生效**、Hub 校验并携带但不读、零运行时 clamp、值超对端 edge 上界 ⇒ 1008 |
| `ResolvedLimits` | `types.ts:1009`（`extends ReplicationLimits`） | 自动携带，不另设字段；无逐 kind 变体键 |
| `DEFAULT_REPLICATION_LIMITS` | `defaults.ts:16–35` | 新键缺省 **4**；对象仍 `Object.freeze` |
| `validateLimits` | `validate.ts:140–158`；helper `positiveSafeInteger` 在 `:24–26` | 追加 `positiveSafeInteger(limits.maxConcurrentOpensPerConnection, 'maxConcurrentOpensPerConnection')`；0/负数/非整数/NaN/Infinity/非 number 一律 `TypeError`；正安全整数 ≥1 接纳 |
| `LIMIT_KEYS` | `plugin.ts:181`；`assertOptionalRecord` 在 `:305–307` | append 键名；hub/peer 插件 `limits` 与 override `limits` 路径都接纳（同一 `Set`） |
| Hub edge 上界 | `hub-edge-host.ts:211`、`:315–317` | **不改**；仍为 `MAX_CONCURRENT_OPEN_ADMISSIONS = 4`；不读取新键、不 clamp |
| Hub 侧工厂 | `hub-edge-host.ts:789–791` | 仍走 `resolveLimits + validateLimits`：新键被校验并携带，但不进入准入判定 |

可执行断言：

1. `DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection === 4`；`Object.isFrozen(...) === true`（改前：键缺失 → 红）。
2. 双入口非法值：`createHubReplication`/`createPeerReplication` 对 `0`、`-1`、`1.5`、`NaN`、`Infinity`、`'4'`（非 number）均抛 `TypeError`；合法 `1/4/10` 不抛（改前：`silent accept` → 红）。
3. 插件路径：`createPeerReplicationPlugin({ expectedHubInstanceId, limits: { maxConcurrentOpensPerConnection: 4 } }, { dial })` 构造/`apply` 成功并发布 `ready` 服务；`createHubReplicationPlugin` 的 `limits` 也接纳；非法值经插件 `apply` → `TypeError` 且不注册 ready 服务（改前：`LIMIT_KEYS` 拒绝合法键 → 红）。可复用 `test/ws-replication-issue299-ac-red.test.ts:386–431` 的 Context/dependencies 模式。
4. Hub 校验并携带：`createHubReplication({ limits: { maxConcurrentOpensPerConnection: 1 } })` 构造期不抛；`createHubReplicationEdge` 同样接纳（改前：未知键被忽略，语法上「不抛」也成立——本项是改后保持面的负控，不是红灯锚）。

### 5.2 契约项 C2：结构守卫（默认锁步）

- 测试 import：`DEFAULT_REPLICATION_LIMITS` 从公共包入口；`MAX_CONCURRENT_OPEN_ADMISSIONS` 从 `../src/hub-edge-host.js` 深路径（该常量在 `hub-edge-host.ts:211` 导出，但**不在** `src/index.ts` 公共面；既有先例：`test/ws-replication-issue450-flow-lifecycle.test.ts:51–55` 深 import）。不得为了测试把它加进 `src/index.ts`（C11 公共面零变化）。
- 断言：`DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection <= MAX_CONCURRENT_OPEN_ADMISSIONS`；并附 `MAX_CONCURRENT_OPEN_ADMISSIONS === 4` 的常量自检（改前 `undefined <= 4` 为假 → 红）。
- 该守卫是「两侧锁步」的唯一测试锚：未来 Edge 上界变动时，缺省值必须同步复核。

### 5.3 契约项 C3：在途口径、窗口门控、释放单点与 7 出口

**实现不变量（设计/代码评审项；测试只能覆盖其行为结果）**：

1. 在途计数**派生**：`count = controllers.values().filter(c => c.state === 'opening').length`；不得新增 `openInFlight` 计数器。`opening` 从 `startOpen()` 同步置位起（`peer-namespace.ts:345`）至 controller 离开 `opening` 止；这是「OPEN 帧在途」的保守超集（帧在 `:404–410` 才出站），保守方向正确。
2. 窗口门控**所有 `startOpen()` 调用点**：改后 `peer-connection.ts` 内除 `pumpOpens()` 外不得有直接 `controller.startOpen()`；`onConnectionReady()`（`peer-namespace.ts:1324–1329`，当前无调用者）要么删除、要么改为经 pump（见 O4）。
3. `PeerNamespaceController.setState`（`peer-namespace.ts:2213–2228`）是 controller state 的唯一写点（当前 `this.state` 仅在 `:140` 初始化与 `:2216` 写入）；`from === 'opening'` 时经 `PeerNamespaceHost` 新增的内部 facet 通知连接层泵一次。facet 必须：
   - 是内部接口（`PeerNamespaceHost` 在 `peer-namespace.ts:51–103`，不经 `src/index.ts` 导出）；
   - 在 state 写入之后、且建议在 `channel-state-changed` 发射之后调用（保证释放边沿先于新 opening 边沿被观察，见 O2）；
   - 同态早退（`:2214`）保证一次 opening episode 恰一次通知；`setState('opening')` 再调用不会重复。
4. 连接层 pump 实现（建议形态，语义合同）：
   ```text
   pumpOpens():
     if connState !== 'ready' or goawayActive: return
     inFlight = count(state === 'opening')
     for controller of controllers.values():        // Map 插入序 = addTarget 序
       if inFlight >= limits.maxConcurrentOpensPerConnection: break
       if controller.intent !== 'active': continue
       if controller.state !== 'targeted': continue
       controller.startOpen()                        // 同步置 opening
       inFlight += 1
   ```
   `startOpen()` 自身保留 `intent !== 'active' || state !== 'targeted'` 早退（`peer-namespace.ts:343`）作为纵深防御；排队 target 不经过 `armTimer('open')`（`:346`），因此不烧 `openTimeoutMs`。

**7 个释放出口的行为测试（同一条 2 槽窗口夹具）**：

夹具：edge 工厂 shim + `limits:{maxConcurrentOpensPerConnection:2}` + 5 个 target（ns1..ns5，addTarget 序）+ per-ns `registry.open` gate。初始（gate 全未放行）：ns1/ns2 `opening`，ns3..ns5 `targeted`。

| 出口 | 触发 | 可观察断言（改后） | 改前 HEAD 红灯 |
| --- | --- | --- | --- |
| OPEN_OK | 放行 ns1 的 registry gate → OPEN_OK | ns1 `opening→bootstrapping`（或后续状态）；ns3 `targeted→opening` **恰一次**；总 opening 仍 ≤2 | 改前 5 个 target 均 opening / 或已 1008，无 queued target 可泵 |
| ns ERROR | 对 ns2 注入 `ERROR{namespaceId:ns2, code:'INTERNAL_ERROR'}`（terminal failed） | ns2 `opening→failed` + `namespace-failed{cause:'remote-error'}` 恰一次；ns4 `targeted→opening` 恰一次 | 改前无窗口/无 queue；ERROR 前已 1008（若 5>4）或 5 个全 opening |
| open timeout | 两 gate 保持，`advanceMs(openTimeoutMs)` | **恰 1 个** `namespace-failed{cause:'open-timeout'}`（第一个 due 的 controller）；连接按 issue #254 既有恢复轨道进入 `backoff`；所有 controller 离开 opening（无卡死）；重连首 tick ≤2；不得断言「每个 target 各一个 timeout」 | 改前 5 个全 opening，timer 全部武装；首个 timeout 后同样收口，但窗口/排队语义不存在 |
| removeTarget | `peer.removeTarget(ns1)`（opening 中） | ns1 `opening→closing`（或 closed）；ns3 经 pump `targeted→opening` 恰一次；ns1 的 close 流程不阻塞其它 target | 改前无 queue；`removeTarget` 不会放行任何等待者 |
| 连接失联 | `run.wire.closePeerSide(1006)` | 全部 opening/disconnected 投影；连接非 ready 时 pump 零新 opening；重连后首 tick 仅 ≤2 个 OPEN，随后按序补齐 | 改前重连首 tick 全量（5）OPEN |
| GOAWAY 静默 | 注入 `GOAWAY{SERVER_RESTARTING, drainTimeoutMs}` | `goawayActive` 置位后 `quiesceControllersLite` 投影 `disconnected`；pump 守卫吸收，drain 窗口内零新 opening；deadline 后既有 backoff | 改前无守卫必要性；事件面最终一致但窗口不存在 |
| fatal | Hub 侧连接关闭 1002/1008（或等效 connection fatal） | peer `ready→blocked`；所有 controller 离开 opening 投影 `disconnected`；pump 零新 opening；无 stranded `targeted` 泄漏（下一次重连从头排队） | 改前无窗口；但同样存在 1008 全量死局 |

**「恰一次」的可观察口径**：每个 target 的 `channel-state-changed` 中 `targeted→opening` 边沿计数恰 1；没有 target 在未释放槽位时重复 opening；全部压力结束后（连接 ready 且无 gate 挂起）所有 active target 达 `live`。派生计数实现无独立计数器是代码评审约束（测试无法直接证明「没有计数器」，但 7 出口的释放敏感性可证明漏通知会造成 stranded `targeted`）。

### 5.4 契约项 C4：泵触发点、次序、守卫

触发点**恰三处**（ADR 0036 决策 4）：

1. `onHelloAck → openActiveTargets()`（`peer-connection.ts:530`、`:765–777`）：先做 `disconnected | failed → targeted` 投影（现状投影语义不变），再泵。改后 `openActiveTargets` 不再直接 `startOpen()`（该函数内 `startOpen()` 调用迁移到 `pumpOpens()`）。**本契约默认按 O1 的 hybrid 执行**：`activeCount <= window` 时保留 HEAD 的单遍「投影一个、启动一个」顺序（≤4 重连逐字不变）；`activeCount > window` 时采用「先投影全部、再泵」的两阶段顺序（ADR 后果节登记的事件序）。
2. ready 态 `addTarget()` 新 controller（`peer-connection.ts:305–306`）：改为调用 `pumpOpens()`；新 controller 位于 Map 尾部，FIFO 自然排在既有等待者之后。
3. 任一 controller 离开 `opening`（C3 的 setState facet）。

守卫：`connState === 'ready' && !goawayActive`（其中 `!goawayActive` 与现 `openActiveTargets` 的 `:766` 同款；`connState === 'ready'` 是 pump 新增的必要条件）。该守卫天然吸收收口期：
- `onTemporaryFailure`：`setState('backoff')`（`:1048`）先于 controller 循环（`:1049–1051`）；
- `requestRebuild`：`setState('disconnected')`（`:1091`）先于循环（`:1094–1096`）；
- `enterBlocked`：`setState('blocked')`（`:1018`）先于 controller 循环（`:1026` 起）；
- `stop`：`setState('draining')`（`:268`）先于 `onConnectionStopped` 循环（`:274`）；
- GOAWAY：`goawayActive = true`（`:623`）先于 `quiesceControllersLite`（`:653`）；drain 类 `setState('draining')` 在 `:654`。

离开 ready **无显式清零**：全部 controller 被投影 `disconnected/closed`，派生 `opening` 计数自动归零；下一次 ready 从空窗起步。测试断言：连接失联/GOAWAY/fatal/stop 后，`getNamespaceState` 中无任何 `opening` 残留；重连首 tick 的 opening 数 ≤ 窗口。

`onHelloAck` 的顺序：`setState('ready')`（`:487`）→ `armResetCheck`（`:488`）→ liveness（`:490–529`）→ `openActiveTargets()`（`:530`）；改后保持同一位置，不得把 pump 提到 `ready` 之前（否则守卫 no-op，全部 target 永不启动）。

### 5.5 Case ⑩：事故复现（必红 → 必绿）

**夹具**：`boot({ start:false, waitFor:'none', random:()=>0, backoff:{baseMs:5,maxMs:20,resetAfterMs:500}, peerObserver, createHub: edgeFactoryShim, wrapHubRegistry: perNsGate })`；1 boot ns + 6 `makeHubNamespace`；7 个 `addTarget`（按序）；先让首个连接全部 `live`；`closePeerSide(1006)`；`advanceMs` 拨号；进入第二条 wire。

**改前 HEAD 红灯断言（PR 必须记录）**：
1. `run.connectionState()` 期望 `'ready'`，实际 `'blocked'`。
2. 第二条 wire 的 `peerSideCloseInfo` 期望 `undefined`，实际 `{code:1008, reason:'protocol-error'}`。
3. 第二条 wire 的 `hubToPeer` 无 `ERROR`，实际恰 1 帧连接级 `ERROR{code:'CONNECTION_POLICY_VIOLATION'}`。
4. 第二条 wire 的 `peerToHub` 首 tick `OPEN_NAMESPACE` 数 ≤4，实际 7。
5. 全部 7 个 `getNamespaceState` 期望 `live`，实际 `disconnected`。

**改后绿灯断言**：
- 第二条 wire 首 tick：4 个 OPEN（ns1..ns4），ns5..ns7 `targeted`；连接 `ready`；零 ERROR、零 close。
- 按 addTarget 序逐个放行 gate：每放行一个，对应 ns 经 OPEN_OK 进入 `bootstrapping`，下一个 queued ns 进入 `opening`；最终 7 个全部 `live`，连接仍 `ready`。
- 全过程中任一 `channel-state-changed` 事件后的 opening 集合 ≤4（observer 重放断言）。

**变体（可选但推荐）**：初始连接形态（不先 live，直接 7 target 从 `start:false` 起连）同样断言上述 1–5；它覆盖「首次 ready burst」入口，与重连入口共享 `openActiveTargets`，成本低。

### 5.6 Case ①：10 target + Hub OPEN_OK 延迟

**夹具**：edge 工厂 shim + per-ns `registry.open` gate（全部不放行）+ 10 target + 缺省 limits（4）。

**首 tick 断言（改后）**：
- 连接 `ready`；`peerSideCloseInfo === undefined`；零连接级 ERROR。
- 10 个 `getNamespaceState`：恰 4 个 `opening`（ns1..ns4），恰 6 个 `targeted`（ns5..ns10），无 `disconnected/failed`。
- `run.frames().peerToHub` 中 `OPEN_NAMESPACE` 恰 4 帧（同 tick；gates 未放行，之后不再增加）。
- observer 重放：每个 `channel-state-changed` 后的 `opening` 计数恒 ≤4；4 个 `targeted→opening` 后不再有第 5 个，直到 gate 放行。
- 附：对 4 个 in-flight controller 之外的 open timer 不武装——可用「gate 全保持、推进时间」的行为断言辅助：仅 in-flight 的 timeout 事件可出现（但本项非 Issue ① 的硬门，见 O5）。

**改前 HEAD 红灯**：连接 `blocked` + 1008；观测到 10 个 `targeted→opening`（opening 峰值 10）、10 个 OPEN 帧。断言 1/4/5 均红。

**改后全绿**：逐个放行 gate（见 case ②）→ 10 个全部 `live`；全程 opening ≤4。

### 5.7 Case ②：逐个放行 OPEN_OK 的 FIFO 泵

**夹具**：同 §5.6；gate 按 namespaceId 独立，可逐个放行。

**操作**：按 addTarget 序依次放行 ns1..ns10 的 `registry.open`。

**断言**：
- 初始：ns1..ns4 `opening`，ns5..ns10 `targeted`。
- 放行 ns1 → ns1 `opening→bootstrapping`；**ns5**（Map 序第一个 targeted）`targeted→opening` 恰一次。
- 放行 ns2 → ns6 开始；ns3 → ns7；ns4 → ns8；ns5 → ns9；ns6 → ns10；后续 ns7..ns10 的 release 不再产生新 opening（已在窗内）。
- 全部 `channel-state-changed` 的 `targeted→opening` 序列 = `[ns1, ns2, ns3, ns4, ns5, ns6, ns7, ns8, ns9, ns10]`（每个恰一次）；无 target 二次 opening。
- 最终 10 个全部 `live`，连接 `ready`，零 ERROR/close。

**改前 HEAD 红灯**：首 tick 已经把 10 个全部 `targeted→opening`（`targeted=0`），无 queued target；放行 ns1 后不会出现 ns5 的 `targeted→opening`；且 5 个 OPEN 后已 1008。断言「初始 targeted=6」与「放行后 ns5 opening」均红。

### 5.8 Case ⑥：≤4 target 负控（逐字不变）

**基线（改前 HEAD 实测，见 §3.3/§3.4）**——4 target、`start:false`、edge 工厂、无 gate：

```text
peer→hub:  HELLO, OPEN_NAMESPACE ×4, BOOTSTRAP_ACK, SYNC_STEP1, …
hub→peer:  HELLO_ACK, OPEN_OK, BOOTSTRAP_SNAPSHOT, OPEN_OK, …
timeline:  peer:HELLO → hub:HELLO_ACK → peer:OPEN×4 → hub:OPEN_OK …
           firstOpenOkIndex = 6；lastOpenIndex = 5（4 个 OPEN 全部先于首个 OPEN_OK）
channel-state-changed（前 4 条）: ns1..ns4 各 targeted→opening（addTarget 序）
随后: opening→bootstrapping ×4；bootstrapping→reconciling ×4；reconciling→live ×4
states: live ×4；connection ready；零 ERROR/close
```

**改后必须保持**：
1. `timeline()` 中 4 个 `OPEN_NAMESPACE` 的发送位置全部早于第一个 `OPEN_OK`；4 个 OPEN 的 target 顺序 = addTarget 序；`peerToHub`/`hubToPeer` 的 kind 序列与基线逐项相等。
2. `channel-state-changed` 前 4 条与基线逐项相等（ns 顺序、from/to）；后续 bootstrapping/reconciling/live 序列逐项相等。
3. `addTarget` 在 ready 态（≤4 场景，例如已有 3 个 live 后 add 第 4 个）：同一同步段 `targeted→opening` + 一个 OPEN 帧；不等待、不延迟。
4. 若设计选择 ADR 两阶段投影（见 O1），则「重连 ≤4」的 `disconnected→targeted` 前置边沿按 ADR 后果节登记为可前移；本条只对「fresh connect / ready 态 addTarget」要求逐字。若设计选择 hybrid（推荐），重连 ≤4 也应逐字——这条升级为硬断言。

**改前状态**：本负控在 HEAD 上是绿的（§3.3 实测）；实现必须保持绿，不允许用「放宽断言」换绿。

### 5.9 Case ⑧ / ⑨：可配置生效与配置错误响亮

**Case ⑧ 夹具**：`boot({ start:false, waitFor:'none', limits:{maxConcurrentOpensPerConnection:N}, wrapHubRegistry: perNsGate })`，**不注入 edge 工厂 shim**（缺省 listen 单体 Hub；没有 4 槽上界，见 O3）；10 target；gates 全部保持。

- `N=2`：首 tick 恰 2 个 `opening`（ns1..ns2）、8 个 `targeted`；`peerToHub` 恰 2 个 OPEN；连接 ready、零 ERROR。逐个放行 → 10 个 `live`。
- `N=10`：首 tick 10 个全部 `opening`、0 个 `targeted`；10 个 OPEN；连接 ready、零 ERROR。逐个放行 → 10 个 `live`。
- **改前 HEAD 红灯**：`N=2` 被忽略 → 10 个 `opening`、10 个 OPEN（实测）；断言 `opening===2` / `targeted===8` / `OPEN===2` 红。`N=10` 半边在 HEAD 也会 `opening===10`（联合测试的该半边偶然绿，但整套仍因 N=2 半边红；PR 红灯日志必须展示 N=2 的失败断言）。
- **改后全绿**：两个半边都满足；Hub 侧 carry 不读（Hub 的 limits 也通过 validate 接受 N）。

**Case ⑨ 夹具**：无连接构造桩（参照 `ws-replication-issue299-ac-red.test.ts:88–151` 的 `STUB_REGISTRY/STUB_TIMER/transport` 与 `withLimit` cast；在实现前新键不在类型面，cast 是契约先行的既有模式，不是放宽断言）。

断言：
1. 缺省值 = 4（§5.1-1）；结构守卫（§5.2）。
2. 双入口非法值全部 `TypeError`：`0`、`-1`、`1.5`、`NaN`、`Infinity`、`'4'`；合法 `1/4/10` 不抛（改前：静默接受 → 红）。
3. 插件路径接受新键：peer/hub 插件构造不抛；peer `apply` 后 ready；非法值经 `apply` 抛 `TypeError`、服务不可用（改前：`LIMIT_KEYS` 拒绝 → 红）。
4. Hub 不读键（负控）：在 edge shim 中让 Hub 侧 limits = `{maxConcurrentOpensPerConnection:1}`、peer 侧 limits = 2，2 个 target 同 tick 发 2 个 OPEN；期望两 target 均 live（若 Hub 读 1，则第 2 个 OPEN 必 1008）。改前/改后都必须绿。
5. peer 不 clamp（负控）：peer limits = 10、Hub 为默认 edge 工厂（cap 4）、10 target；期望 peer 实际发出 10 个 OPEN（第一 tick）并收到 `CONNECTION_POLICY_VIOLATION` 1008——这是 ADR 登记的配置错误，不是 clamp 后 ready。改前/改后都必须绿；若实现 clamp 到 4，则 4 个 OPEN + ready，断言红。**本用例不是「改后应修复」的失败路径；它是跨端错配的响亮信号。**

### 5.10 C1 补充：peer 插件配置路径

- `LIMIT_KEYS` 是 hub/peer 共享白名单（`plugin.ts:181`；`HUB_CONFIG_KEYS/PEER_CONFIG_KEYS` 均含 `limits`，`:177–180`）。新键 append 后，`createPeerReplicationPlugin` 与 `createHubReplicationPlugin` 的 `limits`/override 路径均应接受。
- 测试必须走真实 `apply`（或用 `Context` + `provideInstance/provideClock/provideNomicoreRegistry` 的既有 dependencies 桩），不得只调用私有函数。

### 5.11 C11：观测面/wire/Hub 行为零变化

- **wire**：不新增帧型/字段/opcode/sequence 语义；OPEN 帧字节与 ≤4 基线逐字节一致（case ⑥）；≥5 只改变发送时序/批次，不改变帧内容与总顺序（最终 10 个 OPEN 仍按 addTarget 序）。
- **observer**：不新增事件型/字段；不得新增错误码/状态/状态边。既有冻结测试保持绿：
  - `test/ws-replication-issue418-edge-session-split-contract.test.ts:558–571`（公共导出名集合 + `DEFAULT_*` 全值冻结；C5b 的 `FROZEN_LIMITS` 需按 §8 更新新键）；
  - `test/ws-replication-observer-red.test.ts:1229`（`channel-state-changed` 字段集）；
  - `test/ws-replication-issue423-observer-emission-split.test.ts`（事件 schema/发射面金标）。
- **Hub 行为**：`MAX_CONCURRENT_OPEN_ADMISSIONS` 不变、Hub 不读新键、无新增 Hub 侧事件/错误；listen/`listen:false`/γ 形态零变化。`createHubReplicationEdge` 仍只校验并携带配置（`hub-edge-host.ts:789–791`）。
- **公共 API**：`src/index.ts` 不新增运行时/类型导出；`PeerNamespaceHost` 新成员只在内部接口，不进入公共入口。`src/index.ts` 当前导出面与 `ws-replication-issue418...` 冻结列表为锚。
- 允许的观测变化：既有 `channel-state-changed` 边沿的**延迟**（排队 target 的 `targeted→opening` 晚发生）与 ≥5 时 `disconnected→targeted` 前移（ADR 后果节登记；见 O1）。不得新增边沿本身。

### 5.12 C13：测试纪律

- 只断言外部行为（wire 帧/原字节、observer 事件、`getNamespaceState` 投影、close code、TypeError）；**零源码 grep/正则**（唯一例外：结构守卫 import `MAX_CONCURRENT_OPEN_ADMISSIONS` 比较缺省值）。
- 零 `skip/only/todo`、零 env override、零 fallback、零吞错/软化断言。
- 零 `vi.mock('被测对象')`；真 peer、真 Registry/Runtime、真公共 edge 工厂/真 SessionHost；测试桩只允许在宿主缝另一侧（授权桩、gate、observer）。
- 只使用 §5.0 列出的既有 driver 缝；不新增生产 seam；如需 per-ns gate，在测试文件内用 `wrapHubRegistry` 闭包实现（见 O8），不得改生产工厂。
- 每个红灯用例必须在改前 HEAD 运行并记录失败输出；每个负控必须改前绿、改后绿。红灯不得来自 fixture/超时/入口错误（例如必须先证明 4-target 基线绿，再证明 7-target 红）。

---

## 6. 文档同步（C12）

> 文档规范：`docs/AGENTS.md` 要求「代码行为变化时更新所有声明的规范；文档措辞不得预造实现行为」。本节给出实施 PR 必须同步的**精确落点**。

### 6.1 `docs/protocols/instance-replication-v1.md`

1. **§7.1**（`OPEN_NAMESPACE`，标题 `:163`；重复 OPEN 段在 `:174–176`）——在重复 OPEN 段之后追加规范性一句：
   > Peer 每连接在途 OPEN（已置 `opening`、未离开）不得超过 `limits.maxConcurrentOpensPerConnection`（缺省 4，约束 ≥ 1）；超额的 target 留在 `targeted` 按到达序（= `addTarget` 序）等待。
2. **§17**（上限表 `:564` 起；`maxConcurrentAssembliesPerConnection` 行在 `:581`）——在连接级键区追加：
   > `maxConcurrentOpensPerConnection`（缺省 4，约束 ≥ 1）：Peer 每连接并发 in-flight OPEN 上界（已 `opening`、未离开）；仅 peer 侧生效，Hub 侧校验并携带但不读取（Edge 的并发 OPEN 上界仍为模块常数 4；peer 不 clamp）。值超过对端 edge 工厂并发 OPEN 上界 ⇒ 必撞 `CONNECTION_POLICY_VIOLATION`(1008)；缺省 4 与之齐平，由结构守卫锁步。
3. **§17 校验块**（`maxConcurrentAssembliesPerConnection >= 1  # issue #244` 行在 `:606` 附近）——追加一行：
   > `maxConcurrentOpensPerConnection >= 1  # issue #478（peer 侧；Hub 携带不读）`
4. **§17 末尾「不得运行时 clamp」**（`:612`）保持不变；上述 1008 登记与「不得 clamp」同向。
5. **§24.5**（`:1130`；目标句在 `:1139`）——把「≤4 并发 OPEN」从「单方面故障参数」改述为：
   > OPEN 准入水位（≤16 早期帧/连接、≤4 并发 OPEN——协议 §7.1 已对 peer 立约，Edge 据约收口）与 pending 水位**定性为故障参数**：打穿 = 宿主传输异常 = 响亮收口，不作流控调参。
6. **§15.1**（`:469` 起）/ **§16**（`:530` 起）：**零改动**（状态机文本、边、原因码均不动）。

### 6.2 `packages/ws-replication/AGENTS.md`

在 `## Boundaries` 的准入/连接有界条目（`:14`）之后追加一行（ADR 0036 后果节文本）：

> peer OPEN 在途窗口（ADR 0036）：`startOpen()` 门控、上界 `limits.maxConcurrentOpensPerConnection`（缺省 4 = Edge 并发 OPEN 上界，结构守卫锁步）、在途派生自 `opening`、释放单点 = `setState` 离开 `opening`、泵守卫 ready ∧ ¬goawayActive。

### 6.3 `CONTEXT.md`

- `CONTEXT.md:182–183` 的 `Peer（边缘实例）` 条目**已由 spec 分支 d75bfff 更新**（含 `maxConcurrentOpensPerConnection` 与 ADR 0036）。实施 PR 无需重复修改；不得回退该句。

### 6.4 ADR 0036

- 本实现 PR 不修改 ADR 0036；若设计阶段选择 O1 的 hybrid、从而不产生 ADR 登记的 `disconnected→targeted` 前移，应在 PR 描述中登记该「更小变化」的实现裁定，不在本 PR 改 ADR（如需正式修订另票）。

---

## 7. 非目标与不变面

1. **Hub 侧把溢出改为排队**（ADR 明示的根因修复）——另票；本 PR 不改 `HostSessionAdapter` 的 4 槽上界与 1008 语义。
2. peer 远端 1002/1008 的可诊断性（连接级 ERROR 帧当前被 `peer-connection.ts` 丢弃）——另票。
3. wire 任何变化（新帧/字段/opcode/序列语义）；公共 event/字段/错误码/状态/状态边任何新增。
4. Hub 侧行为（除「校验并携带」外）：listen、`listen:false` SessionHost、γ 异步工厂、edge 工厂的准入/排队/错误码全部不动。
5. Hub 侧把 `MAX_CONCURRENT_OPEN_ADMISSIONS` 改为可配置；peer 侧 clamp/跨端一致性校验。
6. 其它 `limits` 键（queue/assembly/chunked/water marks）语义与默认值。
7. ≤4 target peer 的行为逐字不变（除 O1 的登记性事件序裁定外）。
8. 旧 peer（≤0.6.0）对 edge 工厂 Hub 仍会撞 1008——不是本 PR 缺口。
9. 不关闭 tracking issue #476：PR 描述用 `Refs #476` / `Part of #476`，不得 `Closes #476`；本 PR 可关闭 #478。

---

## 8. 既有测试的授权性维护清单（不是放宽断言）

新增 `ReplicationLimits` 必填成员后，以下既有测试会因「缺省对象/完整 literal 少新键」而红；实现 PR 必须做**最小、精确、不软化**的更新，并在 PR 中单列：

| 文件 | 锚点 | 必改内容 |
| --- | --- | --- |
| `packages/ws-replication/test/ws-replication-issue418-edge-session-split-contract.test.ts` | `FROZEN_LIMITS` 在 `:174–191`；C5b `:566–571` | `FROZEN_LIMITS` 加 `maxConcurrentOpensPerConnection: 4`，保持 `toEqual(DEFAULT_REPLICATION_LIMITS)` |
| `packages/ws-replication/test/ws-replication-issue299-ac-red.test.ts` | C1 `expectedLimitKeys` 在 `:204–226` | 按键名排序加入新键；`Object.keys` 精确集合断言保持（不得改成「至少包含」） |
| `packages/ws-replication/test/ws-replication-observer-red.test.ts` | `ConnectionSenderHost.limits` 完整 literal 在 `:793–811` | 加新键（缺省值 4），仅为类型完整性；不改变断言 |
| （可选）`packages/ws-replication/test/ws-replication-issue299-api.test-d.ts` / `ws-replication-api.test-d.ts` | 类型面 | 可追加新键 `number` 断言；不得删除既有断言 |

**不预期翻转**（ADR 后果节已审计）：既有 15 个断言 `channel-state-changed` 的测试文件零个断言 `from:'disconnected'`；但仍必须以包内全量回归为准。

**SA6 临时验证（已回退）**：以最小临时补丁把新键加入 `types/defaults/validate/plugin` 后：
- `tsc -p packages/ws-replication/tsconfig.json` 的唯一错误 = `ws-replication-observer-red.test.ts:800` 的 `ResolvedLimits` literal 缺新键；
- runtime 复跑 `ws-replication-issue418-edge-session-split-contract.test.ts` + `ws-replication-issue299-ac-red.test.ts` 仅 C5b 与 issue299 C1 两处 `toEqual` 红。
- 该结果与上表三项完全对应；临时补丁已用 `git checkout --` 回退（`git status` 对 `src/` 为空）。

---

## 9. 开放问题、风险与建议裁定

> 这些是设计/实现阶段必须显式处理的点。除 O1 外，其余均有推荐解；O1 是唯一可能改变 case ⑥ 字面范围的裁定。

### O1（BLOCKING，事件序 ≤4 的规范冲突）

- **冲突**：Issue checkbox ⑥ 要求「≤4 target 的 peer OPEN 帧时序与 `channel-state-changed` 事件序**逐字不变**」；ADR 0036 决策 4 要求 `openActiveTargets`「先把全部活跃 `disconnected | failed` 投影 `targeted` **再泵**」，其后果节又登记「`disconnected→targeted` 边沿整体前移到首个 `targeted→opening` 之前（原为逐 controller 交错）；≤4 target 的 peer 仅 `targeted→opening` 之后的边沿不变」。两者对「≤4 重连」的完整事件序不相容。
- **推荐解**：实现采用 **hybrid**——`openActiveTargets` 先数活跃 target：`activeCount <= window` 时保留 HEAD 的单遍 `project + startOpen` 顺序（≤4 重连逐字不变，满足 ⑥）；`activeCount > window` 时采用 ADR 两阶段「先投影全部再泵」（>window 的事件序与 ADR 登记一致）。该解满足两个来源的最强可观察约束，代价是一个小的分支；ADR 的「先投影再泵」无条件句被局部收窄，但属于「更小可观察变化」，应在 PR 描述登记，必要时另票修订 ADR。
- **若不采用 hybrid**：必须把 ⑥ 显式收窄为「fresh connect / ready 态 `addTarget` 逐字 + 重连时 `targeted→opening` 之后逐字」，并在 PR 中引用 ADR 后果节；不得默默放宽。

### O2（释放通知与 observer 的顺序）

- `setState`（`peer-namespace.ts:2213–2228`）建议在 `channel-state-changed` 发射**之后**调用 host pump facet。若先 pump 再发 observer，>window 场景会先观察下一位 target 的 `targeted→opening`，再观察释放者的 `opening→…`，与「释放先于下一次 opening」的因果顺序相反。≤window 无 pump 动作，不受影响；但统一顺序更可审计。**建议：state 写入 → observer 发射 → host facet notify**。

### O3（case ⑧ 的 Hub 拓扑）

- Issue ⑧ 只写「设 10 → 10 个 target 同 tick 全部 `opening`」，未指定 Hub 形态。若用**公共 edge 工厂 Hub**，`maxConcurrentOpensPerConnection=10` 时 peer 合法发 10 个 OPEN，但 Hub 的上界仍是 4 ⇒ 第 5 个即 1008；此时「10 个全部 opening」与「连接不 1008」不可能同时成立（ADR 决策 1 明确这是配置错误、peer 不 clamp）。
- **推荐**：⑧ 必须用**没有 4 槽上界的 Hub**（缺省 listen `createHubReplication`，或 fake Hub / `createHubSessionHost` 形态）；10 半边在改后应 `ready` + 10 opening + 10 live。用 edge 工厂只测 8 的 `N=2` 半边（2≤4 合法）。

### O4（`onConnectionReady` 死代码）

- `PeerNamespaceController.onConnectionReady()`（`peer-namespace.ts:1324–1329`）当前直接 `setState('targeted'); startOpen()`，且**无调用者**。改后若保留，它是绕过窗口的第 4 个 `startOpen()` 入口，违反「门控所有调用点」。**建议**：删除该死代码（零调用者、内部面），或改为 `host.pumpOpens()`；不得保留直连 `startOpen()`。

### O5（open-timeout 释放的既有恢复轨道）

- `onTimerFired`（`peer-namespace.ts:2378–2409`）在 finalize 后，若 target 活跃且连接 ready，会调 `requestConnectionRecovery`（`:2406–2408`）→ 既有 issue #254 整连接重建。实测 4 target 同时挂起时，只有**第一个 due** 的 timeout 产生 `namespace-failed{cause:'open-timeout'}`，其余 timer 随连接收口被清。**测试口径**必须写成「恰 1 个 timeout 事件 + 无 stranded target + 重连首 tick ≤窗口」；不得写成「每个 target 各一个 timeout」。pump 可能在 finalize 同步段启动一个 queued target，随即被连接重建投影 `disconnected`——这是既有恢复轨道与窗口的合法交互，不应断言「timeout 后绝无新 opening」。

### O6（re-add 的 FIFO 位置）

- `addTarget` 对 `closed/conflicted/failed` 的既有 target 走 `requestRebuild('re-add')`（`peer-connection.ts:293–298`）；controller 留在 Map 原位置，不会被删除重插。**建议**：FIFO = Map 插入序（原始 `addTarget` 序），re-add 不重新排队；测试使用全新 target，避免把「re-add 位置」写进未裁决的断言。若 owner 期望 re-add 升到队尾，需另立规格。

### O7（Hub「不读取」的可观察性）

- 新键只在 Hub 侧携带、不读；没有公共 resolved-limits 访问器。**推荐**用行为负控：Hub-side limits=1、peer-side limits=2、2 target 同 tick → 两 target 都 live（若 Hub 读 1，第二个 OPEN 必 1008）。若 `makeShardedReplicationFacade` 的签名不便注入 Hub-side limits，可直接复用 `ws-replication-issue421-open-admission-pipeline.test.ts` 的 `makeFactory` 模式（`createHubReplicationEdge({ limits: { maxConcurrentOpensPerConnection: 1 }, ... })` + 2 个 OPEN 帧，断言两者均被接纳）；不得为测试改生产工厂。若未来增加 Hub 侧可配上界，此负控需随之更新。

### O8（per-ns gate 的实现细节）

- 用 `wrapHubRegistry` 返回 `Proxy` 时，`open` 需绑定原 registry（`target.open(...args)`），其余成员用 `Reflect.get(target, prop, target)` 保持 `this`；gate 按 `namespaceId` 键、按连接重新武装（重连场景）。这不是生产 seam，不得导出。gate 未放行的 namespace 的 `registry.open` 必须保持 pending；测试结束前释放/清理，避免悬挂 Promise 影响 GC/后续用例（vitest 不要求，但保持确定性）。

### O9（既有金标维护的授权）

- §8 三处是新增必填 `limits` 成员导致的**机械性**金标更新；不得借此放宽或删除任何既有断言。`ws-replication-issue418...C5b` 的 `toEqual` 与 issue299 C1 的精确 key 集合必须保留等号语义。

### O10（根门 vs 包门）

- `packages/ws-replication/AGENTS.md:27` 要求「wire/lifecycle change 时跑 root `pnpm typecheck` + `pnpm test`」；Issue 只要求包 typecheck + 包内全量。本 PR 虽 wire 零变化，但 peer FSM 有变化，**建议**至少跑包 typecheck + 包内全量；CI 的 root 门必须绿。若 root `pnpm test` 成本高，PR 至少记录包门与 CI root 门结果。

### O11（「同 tick」定义）

- 契约中的「同 tick」= 首次 gate 放行前的 `settle()` 后；不是 wall-clock 时间窗。所有 gate 未放行的 namespace 的 OPEN_OK 均不会出现；任何断言不得依赖真实 sleep/系统时间。

---

## 10. 验收执行清单（实现阶段）

1. **红灯先行**（Issue 实施顺序纪律）：
   - 按 §5.5 写 case ⑩（及推荐变体），在改前 HEAD 运行，记录失败输出（连接 blocked / close 1008 / ERROR CONNECTION_POLICY_VIOLATION / 7 OPEN / 7 disconnected）。
   - 跑 §5.6/§5.7/§5.9/§5.10 的对应断言，记录各自失败点。
   - 负控（§3.3、§5.8、§5.9 的 Hub 不读/peer 不 clamp）在改前必须绿，记录输出。
2. **实现**（按 ADR 0036 + 本契约）：
   - C1 配置键（types/defaults/validate/plugin）；
   - C3/C4 peer 窗口、派生计数、释放 facet、pump 三触发/守卫；
   - 不改 Hub/ wire/公共面。
3. **转绿**：同一批测试在实现后全绿；红灯日志与绿灯日志都进 PR（PR 记录 Issue 要求）。
4. **金标维护**：§8 三处；跑 `git diff --check`。
5. **门**：
   - `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` → 0；
   - 包内全量 runtime 测试绿；
   - 根 `pnpm test`（CI）绿；
   - `git diff --check` 干净；
   - PR 不 `Closes #476`。
6. **文档**：§6 全部落点；§15.1/§16 不动；`CONTEXT.md` 已更新不重复。

---

## 11. 临时诊断物与清理证据（SA6）

SA6 为复现/因果实验创建了以下**临时物**，均不属于交付：

- `packages/ws-replication/test/zz-sa6-478-probe.test.ts`（临时探针，覆盖 7-target 重连/初始、10× 稳定性、规模扫描、控制组、config HEAD 行为、registry gate、open timeout）——收尾删除。
- 为在无 `node_modules` 的 worktree 中运行 vitest/tsc，创建的临时依赖链接（根 `node_modules` 与各包 `node_modules` 指向相邻仓库的已安装 store）——收尾删除。
- 为核对 §8 金标维护清单，临时给 `types.ts`/`defaults.ts`/`validate.ts`/`plugin.ts` 打补丁跑 `tsc` 与两个既有测试，随后 `git checkout --` 回退；`git status` 对 `packages/ws-replication/src` 为空。
- 无生产源码改动：`git diff` 对 `packages/ws-replication/src` 为空；无 commit/push/PR。
- 清理后应满足：`git status` 仅显示 Host-owned `wiki/raw/task_478_dispatch.md`、`wiki/raw/task_issue-478.md` 与本契约文件（以及 Host 自己的未跟踪文件）。

**本报告中的红灯证据来自上述临时探针；实现阶段应以正式测试文件重跑并留档（PR 红灯记录）。**

---

## 12. 证据索引（file:line）

### 事故机制

| 证据 | 位置 |
| --- | --- |
| 全量 burst：onHelloAck → openActiveTargets | `packages/ws-replication/src/peer-connection.ts:530` |
| openActiveTargets 遍历全部 active controller，直接 startOpen | `packages/ws-replication/src/peer-connection.ts:765–777` |
| ready 态 addTarget 立即 startOpen | `packages/ws-replication/src/peer-connection.ts:305–306` |
| re-add 走整连接重建（再次全量 burst） | `packages/ws-replication/src/peer-connection.ts:293–298`；`:1075–1105` |
| startOpen 同步置 opening + 武装 open timer | `packages/ws-replication/src/peer-namespace.ts:342–346` |
| startOpen 在本地 registry.open 后发送 OPEN | `packages/ws-replication/src/peer-namespace.ts:350`、`:404–410` |
| 公共 edge 工厂并发 OPEN 上界 4 | `packages/ws-replication/src/hub-edge-host.ts:209–211` |
| 第 5 个在途 OPEN → CONNECTION_POLICY_VIOLATION + 1008 | `packages/ws-replication/src/hub-edge-host.ts:315–317` |
| pendingOpenCount 递增 | `packages/ws-replication/src/hub-edge-host.ts:324`、`:363` |
| 槽位释放：openAdmission → resolveSessionSink → pendingOpenCount -= 1 | `packages/ws-replication/src/hub-edge-host.ts:425–455`、`:468`、`:498`；终局 `:574`、`:587` |
| 远端 1002/1008 → blocked | `packages/ws-replication/src/peer-connection.ts:918–920`、`:1007–1018` |
| controller 收口投影 disconnected | `packages/ws-replication/src/peer-namespace.ts:1247–1268`、`:1277–1288`、`:1291–1307` |
| 内存 transport 每帧微任务投递 | `packages/ws-replication/test/harness.ts:584–591` |
| `getNamespaceState` 公共投影 | `packages/ws-replication/src/types.ts:213–222`；`peer-connection.ts:325–327` |
| 公共导出面不含 Edge 常量 | `packages/ws-replication/src/index.ts:1–17`（`MAX_CONCURRENT_OPEN_ADMISSIONS` 未导出） |

### 配置落点

| 证据 | 位置 |
| --- | --- |
| `ReplicationLimits` 现有 16 键、`maxConcurrentAssembliesPerConnection` 体例 | `packages/ws-replication/src/types.ts:23–58` |
| `ResolvedLimits extends ReplicationLimits` | `packages/ws-replication/src/types.ts:1009` |
| `DEFAULT_REPLICATION_LIMITS` 缺省 4 | `packages/ws-replication/src/defaults.ts:16–35`（新键加在 `:31` 附近） |
| `positiveSafeInteger` / TypeError 纪律 | `packages/ws-replication/src/validate.ts:16–26` |
| `validateLimits` 逐键校验 | `packages/ws-replication/src/validate.ts:140–158`（新键加在 `:155` 后） |
| 插件 `LIMIT_KEYS` 白名单 | `packages/ws-replication/src/plugin.ts:181`；`assertRecord/assertOptionalRecord` 在 `:305–307` |
| edge 工厂仍走 resolve+validate | `packages/ws-replication/src/hub-edge-host.ts:789–791` |

### 状态机/释放点

| 证据 | 位置 |
| --- | --- |
| `setState` 唯一写点（同态早退、observer 单点） | `packages/ws-replication/src/peer-namespace.ts:2213–2228`；`this.state` 只在 `:140`/`:2216` 写入 |
| `PeerNamespaceHost` 内部接口（可加 facet，不公共导出） | `packages/ws-replication/src/peer-namespace.ts:51–103` |
| OPEN_OK → bootstrapping / openSession | `packages/ws-replication/src/peer-namespace.ts:414–457` |
| ns ERROR → finalize | `packages/ws-replication/src/peer-namespace.ts:1108–1132` |
| removeTarget opening 分支 → closing | `packages/ws-replication/src/peer-namespace.ts:1136–1184`（`:1161–1167`） |
| open timeout → finalize + 既有 recovery | `packages/ws-replication/src/peer-namespace.ts:2378–2409` |
| finalize = clearAllTimers + setState + 事件 + cleanup | `packages/ws-replication/src/peer-namespace.ts:1984–2004` |
| onConnectionLost / Quiesce / Fatal / Stopped | `packages/ws-replication/src/peer-namespace.ts:1247–1321` |
| `onConnectionReady` 死代码（第 4 个 startOpen 入口） | `packages/ws-replication/src/peer-namespace.ts:1324–1329` |
| 连接级收口先于 controller 投影（收口守卫正确性） | `peer-connection.ts:1048–1051`、`:1091–1096`、`:1018–1026`、`:268–274`、`:623`/`:653–654` |

### 测试/seam 锚

| 证据 | 位置 |
| --- | --- |
| `boot()` / `createHub` / `wrapHubRegistry` / `limits` / `peerObserver` / `advanceMs` | `packages/ws-replication/test/driver.ts:173–213`、`:489–607`、`:618–621` |
| edge 工厂 shim facade（公共 `createHubReplicationEdge` + `createHubSessionHost`） | `packages/ws-replication/test/issue424-sharded-hub.ts:315–401`、`:451–492` |
| 既有 Hub 并发 OPEN 上界测试（OAP-C5b） | `packages/ws-replication/test/ws-replication-issue421-open-admission-pipeline.test.ts:712–753` |
| 既有 delayed sink resolve 夹具 | `packages/ws-replication/test/issue447-async-seam.ts:359–365`、`:591–598`；`ws-replication-issue450-flow-lifecycle.test.ts:636–644` |
| 既有配置键红测试模式（双入口/插件/边界） | `packages/ws-replication/test/ws-replication-issue299-ac-red.test.ts:88–151`、`:190–249`、`:386–431` |
| 结构常量深 import 先例 | `packages/ws-replication/test/ws-replication-issue450-flow-lifecycle.test.ts:51–55` |
| 公共导出/默认值冻结 | `packages/ws-replication/test/ws-replication-issue418-edge-session-split-contract.test.ts:140–191`、`:558–571` |
| observer 事件字段冻结 | `packages/ws-replication/test/ws-replication-observer-red.test.ts:1229` |

### 协议/AGENTS/CONTEXT

| 证据 | 位置 |
| --- | --- |
| §7.1 现文（重复 OPEN 合流） | `docs/protocols/instance-replication-v1.md:161–176` |
| §17 上限表/校验块/不得 clamp | `docs/protocols/instance-replication-v1.md:564–612` |
| §24.5 OPEN 准入水位句 | `docs/protocols/instance-replication-v1.md:1130–1144` |
| §15.1/§16（零改动面） | `docs/protocols/instance-replication-v1.md:467–548` |
| 包 AGENTS 边界行 | `packages/ws-replication/AGENTS.md:7–23`（追加于 `:14` 后） |
| CONTEXT Peer 条目（已更新） | `CONTEXT.md:181–183` |
| ADR 0036 背景/决策/后果 | `docs/adr/0036-peer-open-in-flight-window.md:7–91` |

---

## 13. 最终判定

- 改前 HEAD 的 1008 事故已稳定复现（7 target 重连 **10/10**；规模阈值 4 绿 / 5、7、10 红），根因到代码行闭合；负控（7 target listen、4 target edge）绿；因果实验排除了「必须慢 session 解析」的单一解释。
- 契约的每个 Issue checkbox 都有可执行的外部行为断言、既有 seam 与改前红灯预期；未引入任何生产 seam、wire 变化、公共 API 或事件面变化。
- 唯一需要设计阶段显式裁定的是 **O1（≤4 重连事件序与 ADR 两阶段投影的冲突）**；推荐 hybrid 以同时满足 Issue ⑥ 与 ADR 的 >window 登记。其余开放问题均有推荐解。
- 结论：**approve**（诊断可信，契约可执行，红灯原因正确）。
