# SA8 冲突门禁报告 — issue #479 实现后复审：OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036，D1 最小修复 + L1–L8）

- dispatch：`sa-b5926e89-de2e-46d7-9bc4-8371cb98cf64`（mabf-sa8，phase conflict-gate，iteration 0；reviewGroup `rg-479-impl-iter0` 成员 B）
- 被审对象：**implementation** — worktree 未提交改动：`git diff packages/ws-replication/src/peer-connection.ts`（30 行：+22/−8；功能 3 处 + 注释同步）+ 新文件 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（1356 行，9 个 `it`：L1–L7、L8a/L8b）
- 上游裁定（历史证据，非规范）：设计期门禁 `wiki/raw/task_479_sa8_conflict_gate.md`（verdict **clear**；D1 修复 = 实现回归 ADR 0036 修订段 `:97`，无需 ADR 修订；实现后核对项 (a)–(f)）；设计 `wiki/raw/task_479_sa1_design.md`（iteration 1；§7 生产改动、§8 测试设计、§11 文档同步判定、§15 ALLOW/DENY）；契约 `wiki/raw/task_479_sa6_acceptance_contract.md`（§5.3 D1、§7 L1–L8、§9.1 机制不变量）；SA2 `wiki/raw/task_479_sa2_review.md`（设计评审 iteration 0 reject → 设计原位修订）；SA3 `wiki/raw/task_479_sa3_implementation_notes.md` + `wiki/raw/task_479_sa3_red_evidence.md`（实现说明、红绿证据、设计偏离 D-1…D-4）
- 规范基准：`docs/adr/0036-peer-open-in-flight-window.md`（决策 1–6 `:29–71` + 后果 `:84–91` + #478 实施修订段 `:93–103`）、`docs/protocols/instance-replication-v1.md`（§7.1 `:174/:176/:178`、§16 `:532–562`、§17 `:587–619`、§24.5 `:1146`）、`packages/ws-replication/AGENTS.md:15–16/:24`、`docs/AGENTS.md:5/:10/:13`、`CONTEXT.md:182–183`；边界 ADR 0010（#254 修订 `:374/:383`）、ADR 0032（`:4/:22/:79/:112`）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`（= PR #480 合并，#478 实现已生效）；`git status --porcelain` = `M packages/ws-replication/src/peer-connection.ts` + `?? …issue479-open-window-lifecycle.test.ts` + Host-owned `?? wiki/raw/*`
- 审查方式：SA8 只读裁决；全部结论基于 ADR/协议/AGENTS 文本与实际 diff、`peer-connection.ts` / `peer-namespace.ts` 当前文本、`git diff --quiet HEAD -- <冻结面>`、grep 核验；**未修改任何被审对象或决策文档、未运行测试**（红灯/绿灯与门结果属 SA3/SA4/SA7，本报告仅引用 SA3 工件作为证据并做结构性独立推演）。SA4 实现评审（dispatch 第 7 步）在本门禁执行时尚未落盘（并行成员 A），本报告不替代之。

---

## 1. Reviewed subject

implementation（设计后复审的闭合）。前置门禁产物 `task_479_relevant_decisions.md` / `task_479_conflict_report.md` 不存在（Host 未派发前置门禁；设计 §6 已登记）；设计期门禁 `task_479_sa8_conflict_gate.md` iteration 0 verdict = clear、`requiresConflictRecheck = true`，列实现后核对项 (a)–(f)——本报告逐项闭合（§8.1）。无既有 `task_479_sa8_conflict_gate_impl.md`（首版）。

## 2. Inputs and decision set

### 2.1 决策集（全量读取，状态核对）

| 编号 | 标题 | 状态 | 相关度 | 本审引用条款 |
|---|---|---|---|---|
| ADR 0036 | Peer 侧 OPEN 在途窗口 | 已接受（`:5`）；`:93–103` #478 实施修订段随 PR #480 生效 = 规范文本 | **核心决策契约** | D1 `:31/:33/:35`；D2 `:39`；D3 `:43/:45`；D4 `:49/:51/:52/:53/:55`；D5 `:57–67`（no-sink `:63/:65`）；D6 `:71`；后果 `:84/:86/:87/:88/:89/:90`；修订段 `:97/:99/:101/:103` |
| protocol | `docs/protocols/instance-replication-v1.md` | 已接受（ADR 0010 规范 wire contract） | **核心规范** | §7.1 `:174/:176/:178`；§16 `:532–553/:562`；§17 `:589/:613/:619`；§24.5 `:1146` |
| `packages/ws-replication/AGENTS.md` | 包边界 | — | 高 | `:15`（窗口纪律：`startOpen()` 只经连接层泵、FIFO = `addTarget` 序、派生计数、释放单点、守卫、排队零 timer、Hub 携带不读、peer 不 clamp）；`:16`（注入 scheduler 缝）；`:24`（testing surface） |
| `docs/AGENTS.md` | 文档纪律 | — | 核心纪律 | `:5`（`wiki/raw/` 为证据非规范）；`:10`（显式修订、不得静默矛盾）；`:13`（行为变化时更新契约变化的规范文档） |
| `CONTEXT.md` | 词表 | — | 低 | `:182–183`（Peer 条目 OPEN 在途上界句） |
| ADR 0010 | Hub/Peer Y.Doc 复制（含 #254 修订节） | 已接受 | 中 | `:374`（`requestConnectionRecovery` 内部缝）；`:383`（timer 超时 → failed → 整连接重建 → 新代 ready → targeted → startOpen） |
| ADR 0032 | Edge/SessionHost 拆分 | 已接受 | 中（边界） | `:4`（peer 侧不拆分）；`:22`（OPEN 准入管线为 edge 规范职责）；A4.3 `:79`（≤4 并发 OPEN 水位原值保留）；`:112`（公共工厂冻结、append-only）；`:114`（落地注记体例先例） |
| ADR 0012 / 0023 / 0013 / 0022 / 0019 / 0027 / 0028 | limits 纪律 / 冻结服务面 / 分块传输 / VFSL | 已接受 | 无 | **不适用**（本票零 limits/chunked/VFSL 改动） |
| 其余 ADR 0001–0035 | — | 已接受；仅 ADR 0020 §9 被 0021 取代（与本任务无关） | 无 | — |
| 源码（仅确认当前事实） | — | — | — | `peer-connection.ts:157/:307/:311/:535/:770–813/:815–847/:850`；`peer-namespace.ts:348–352/:2210–2231/:88`；`hub-edge-host.ts:211/:315/:350`；`defaults.ts:36`、`validate.ts:160`、`plugin.ts:181`；`packages/namespace-registry/src/testing.ts:78–83` |
| git 历史 | — | — | 先例 | HEAD `c3e1408` ≤ 窗口分支 = `this.pumpOpens()` 全 Map（D1 偏离点，`git show HEAD:… | sed -n 803,812p`）；`1fa4380^` = `d75bfff` 基线单遍「`targeted → startOpen()`；`disconnected|failed → setState('targeted') + startOpen()`」 |

### 2.2 被审改动的事实核验（全部经 grep / git 直接核实）

| 事实 | 核验结果 |
|---|---|
| 改动集 = 设计 §15 ALLOW LIST 两文件 | ✓ `git status --porcelain`（排除 `wiki/raw/`）仅 `M …/src/peer-connection.ts` + `?? …/test/ws-replication-issue479-open-window-lifecycle.test.ts`；`git diff --stat HEAD` = 1 file, +22/−8 |
| diff hunk 范围 | ✓ `@@ -775,2 +775,4`（`openActiveTargets` doc ≤ 窗口 bullet）、`@@ -802,3 +804,4`（≤ 分支行内注释）、`@@ -808 +811`（`this.pumpOpens(controller)`）、`@@ -823,0 +827,9`（`pumpOpens` doc「issue #479（D1）」段）、`@@ -825 +837`（签名 `(only?)`）、`@@ -827 +839,3`（`candidates` 二元 + 循环改迭代 `candidates`）；**> 窗口两阶段分支（`:794–802`）零 hunk** |
| `pumpOpens` 形参与可见性 | ✓ `private pumpOpens(only?: PeerNamespaceController): void`（`:837`）；`PeerNamespaceController` 由 `./peer-namespace.js` 导入（`:13`），`src/index.ts` / `src/types.ts` / `src/testing.ts` 零出现 `pumpOpens` / `requestOpenPump` / `openActiveTargets` / `countOpening` / `PeerNamespaceController` |
| `pumpOpens` 四个调用点 | ✓ `:157` facet `() => this.pumpOpens()`（省略 `only`）；`:311` `addTarget` ready 分支 `this.pumpOpens()`（省略）；`:800` > 窗口两阶段 `this.pumpOpens()`（省略）；`:811` ≤ 窗口单遍 `this.pumpOpens(controller)`（限定）。三处省略形零改动（diff 无 hunk） |
| `startOpen()` 唯一文本调用点 | ✓ `src/` 内实际调用仅 `peer-connection.ts:845`（`hub-namespace.ts:358` / `hub-session.ts:98` 为 Hub 侧同名方法，与 peer 窗口无关） |
| `armTimer('open')` 唯一武装点 | ✓ 仅 `peer-namespace.ts:352`，位于 `startOpen()`（`:348`）内；`peer-connection.ts:844` 为注释 |
| `this.state` 唯一写点 / 释放通知 | ✓ `peer-namespace.ts:2213`；`:2230` `if (from === 'opening') this.host.requestOpenPump();`；`peer-namespace.ts` 零 diff |
| `controllers` Map 变更点 | ✓ 仅 `:307` `controllers.set(…)`；无 `delete` / `clear`（`only` 形参不改变 Map 结构；`pumpable` 快照 = Map 序过滤） |
| 守卫首行 | ✓ `:838` `if (this.connStateValue !== 'ready' \|\| this.goawayActive) return;` 零改动；`openActiveTargets :786` `if (this.goawayActive) return;` 零改动 |
| `countOpening()` | ✓ `:850` 起零改动（派生遍历数 `state==='opening'`） |
| 常量与配置键 | ✓ `hub-edge-host.ts:211` `MAX_CONCURRENT_OPEN_ADMISSIONS = 4`（`:315/:350` 判定不动）；`defaults.ts:36` `maxConcurrentOpensPerConnection: 4`；`validate.ts:160` `positiveSafeInteger(...)`；`plugin.ts:181` `LIMIT_KEYS` 含该键——四文件零 diff |
| 冻结面零 diff | ✓ `git diff --quiet HEAD -- docs/ CONTEXT.md packages/ws-replication/AGENTS.md packages/ws-replication/README.md` → 0；`git diff --quiet HEAD -- src/{index,testing,types,defaults,validate,plugin,observer}.ts src/hub-*.ts src/peer-namespace.ts packages/replication-protocol test/ws-replication-issue478-open-window.test.ts test/{driver,harness,issue424-sharded-hub}.ts package.json pnpm-lock.yaml vitest.config.ts` → 0 |
| 新测试文件纪律 | ✓ 9 个 `it` / 8 个 `describe`；零 `skip/only/todo`；零 `vi.mock` 调用（`vi.mock` 仅出现于文件头注释 `:18`）；零 `readFileSync`/源码 grep；零 `process.env`；零 `setTimeout`/`sleep`；`random: () => 0.999` 3 处（L3 A/B、L4）；零尾随空白、零 BOM、以换行结尾、零冲突标记；`git diff --check`（tracked）exit 0 |
| L3 观察面 | ✓ `run.peerNode.scheduler.pending()` = `@nomicore/namespace-registry` 显式 testing surface（`packages/namespace-registry/src/testing.ts:78–83`，`RegistryTestScheduler.pending()`），经 `boot()` 既有 `timer: peerNode.scheduler` 注入缝；`driver.ts:218` `peerNode: ReplicaNode` 为既有 driver 缝（零 diff） |
| 既有 `channel-state-changed` 金标中唯一 `disconnected>targeted` 断言 | ✓ 仅 `ws-replication-issue478-open-window.test.ts`（4 处，全在 ⑥(c) `:742–798`：全 disconnected、≤ 窗口、无 backoff 期 `addTarget`）；其余 14 文件零 `d>t` 断言；含 `channel-state-changed` 的 `*.test.ts` = 15 既有 + 1 新增 |

### 2.3 SA8 独立语义推演（不依赖设计/SA3 的推演）

| ready 时 Map 形态 | 分支 | HEAD `c3e1408`（修复前） | worktree（修复后） | 结论 |
|---|---|---|---|---|
| `[ns1 d, ns2 d, ns3 t, ns4 t]`，窗口 4（D1 / L7） | ≤（4 ≤ 4） | iter1 投影 ns1 → 全 Map 泵命中 ns1/ns3/ns4（count 0→3 < 4）⇒ `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o]`；iter2 投影 ns2 ⇒ `[ns2 d>t, ns2 t>o]` | iter1 `setState('targeted')` → `pumpOpens(ns1)`：`candidates=[ns1]`、`countOpening()=0<4` → `startOpen` ；iter2 ns2（count=1）；iter3 ns3（count=2，零投影）；iter4 ns4（count=3）⇒ `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]` | **恢复 ADR `:97` / 基线 `d75bfff` 序**（= L7 期望 `:1204–1211`；= SA3 红灯 RUN5 的 Expected） |
| 全 `targeted`，n ≤ 窗口（fresh connect，⑥(a)） | ≤ | 首轮全 Map 泵一次开 n 个：`[ns1 t>o, …, nsn t>o]` | 逐个 `pumpOpens(c)`：`[ns1 t>o, …, nsn t>o]` | 不变 |
| 全 `disconnected`，n ≤ 窗口（⑥(c)） | ≤ | 每轮全 Map 泵只命中当前者（其余仍 d） | 每轮 `pumpOpens(c)` 命中当前者 | 不变 |
| 任意，n > 窗口（⑩ / L1 / L2 / L4 / L5 / L6 / L8a / L8b） | > | 两阶段 `:794–802` | 同（零 hunk） | 不变 |
| ready 态 `addTarget`（触发点 2，L2 / ⑥(b) / C4-1） | — | `:311` 全 Map 泵 | 同（零 hunk） | 不变 |
| 释放补位（触发点 3，L1 / L2 / L5） | — | `:2230 → :157` 全 Map 泵 | 同（零 hunk） | 不变 |
| ≤ 窗口、无 observer 重入时窗口是否可能在循环中途满 | ≤ | — | 循环起点 `countOpening()=0`（ready 前全部 controller 已投影 `disconnected|closed`）；第 i 轮前最多启动 i 个且 i < `pumpable.length` ≤ 窗口 ⇒ 每个可泵者必得槽位 | 与基线「每个活跃者都启动」等价；窗口语义（D2）仅在 observer 重入嵌套泵下可能令当前者留 `targeted`（见 §8 R1） |

## 3. Decision analysis

| # | Decision | Clause | Subject behavior（实现） | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| 1 | **ADR 0036 修订段：≤ 窗口保留实施前 `openActiveTargets` 单遍「投影一个、启动一个」（`startOpen()` 仍经连接层泵唯一门，窗口/派生计数/释放单点/FIFO/守卫全部不变）** | `0036:97` | `openActiveTargets` ≤ 分支逐 controller「投影（`:808–810`）→ `pumpOpens(controller)`（`:811`）」；`pumpOpens(only?)` 候选集 `[only]`（`:840`），守卫 `:838` / `countOpening()` `:842` / 过滤 `:843` / `startOpen()` `:845` 与全 Map 形态同一段代码 | **implements-existing-decision**（代码向规范回归；HEAD `c3e1408` 为偏离方） | §2.2、§2.3 行 1；`git show HEAD:…peer-connection.ts` `:803–812`（`this.pumpOpens()` 全 Map）；SA3 红灯 RUN3/4/5 恰 L7 红（Expected = `:97` 序）；L7 `:1204–1211` | — |
| 2 | ADR 0036 修订段：两分支均保持「每个活跃 `disconnected \| failed` 先投影 `targeted` 再 `startOpen()`」；收窄的只是跨 controller 交错次序 | `0036:99` | ≤ 分支 `:808–810` 投影条件与「投影后启动」零改动（diff 仅注释）；> 分支零改动 | no-conflict | §2.2 hunk 清单 | — |
| 3 | **ADR 0036 修订段：以 ⑥ 硬门为准（硬门 > 描述性登记）；事件序登记仅适用于 > 窗口的重连** | `0036:101` | L7（≤ 窗口、混合 d/t）`toEqual` 断言**单遍交错** `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`——无 `d→t` 整体前移；L8a/L8b（7 > 4）与 L6 gen2（5 > 2）**仅对 > 窗口**断言两阶段（全部 `d>t` 先于首个 `t>o`） | **implements-existing-decision** | L7 `:1204–1211`；L8a `:1258–1270`；L8b `:1315–1331`（`lastProjection < firstOpening`）；L6 `:1150–1158`；夹具 `bootMixedReconnect` `:510–547`（window/liveCount/addedCount 决定分支） | — |
| 4 | **ADR 0036 后果「测试（实施 PR 硬门）」⑥「≤4 target 的 peer OPEN 帧时序与事件序逐字不变」** | `0036:88` | L7 以精确 `toEqual` 钉死混合 ≤ 窗口重连序（修复前红、修复后绿）；#478 文件零 diff（⑥(a)(b)(c) 金标未动） | **implements-existing-decision**（兑现 HEAD 上未成立的硬门） | L7 `:1201–1223`；`git diff --quiet HEAD -- …issue478-open-window.test.ts` = 0；SA3 门 3「26 passed」 | — |
| 5 | ADR 0036 D2：窗口门控 `startOpen()` 调用本身；排队留 `targeted`、不武装 open timer；§16 边不变 | `0036:39`；AGENTS `:15`「`startOpen()` is reachable only through the connection-level pump」 | `startOpen()` 文本调用点仍唯一（`:845`）；`armTimer('open')` 唯一（`peer-namespace.ts:352`）；`only` 形态未新增第二调用点（方案 C 未被采纳）；L3 以 `pending(B)===pending(A)` 断言排队期零 open timer | **implements-existing-decision**（保持并经测试钉死） | §2.2；L3 `:772–777`（主判别）、`:780–804`（4999 负控） | — |
| 6 | ADR 0036 D3：在途派生自 `opening`（无计数器）；释放单点 = `setState` 离开 `opening`；经 `PeerNamespaceHost` 内部 facet 通知 | `0036:43/:45` | `countOpening()`、`peer-namespace.ts:2213/:2230`、facet `:157`、`requestOpenPump` 声明 `:88` 全部零 diff；L5/L6 断言每 episode 恰一次 `opening→*` | no-conflict | §2.2；L5 `:1007–1010`；L6 `:1092–1097/:1121–1125` | — |
| 7 | ADR 0036 D4：泵 = Map 插入序（FIFO）扫描、`active ∧ targeted` 才 `startOpen()`、至上界；守卫 `ready ∧ ¬goawayActive`；触发点恰三处 | `0036:49/:52/:53/:55`；AGENTS `:15`「FIFO over controller insertion order = `addTarget` order」 | `only` 为**私有类内部泵粒度**（候选集 = Map 序 `pumpable` 的单个元素），三触发点位置/数量不变（`:535→openActiveTargets`、`:311`、`:157`）；≤ 分支 FIFO 在混合场景恢复；全 Map 形态三处零改动 | **implements-existing-decision**（FIFO 在「≤ 窗口 + 混合 d/t」被恢复） | §2.2 调用点；L2 `:715–719`（`openingEdgesOf === [ns1..ns5]`）；L7 `:1220–1223`（wire2 OPEN 序 = Map 序） | — |
| 8 | ADR 0036 D4-1：> 窗口「先把全部活跃 `disconnected \| failed` 投影 `targeted`，再泵」；后果「事件序登记」`d→t` 整体前移 | `0036:51/:89`；修订段 `:97` 前半 | `:794–802` 零 hunk；L8a `[ns1..ns7 d>t, ns1..ns4 t>o]`；L8b `[ns1..ns3 d>t, ns1..ns4 t>o]`；L6 gen2 `[ns1..ns5 d>t, ns1 t>o, ns2 t>o]` | no-conflict | §2.2 hunk；L8a `:1258–1270`；L8b `:1315–1323`；L6 `:1150–1158` | — |
| 9 | ADR 0036 D5：no-sink 出口零 wire 应答、peer 槽位由 open timer 超时释放、走既有 `NAMESPACE_TIMEOUT → failed → requestConnectionRecovery` 恢复轨道；**不新增超时或新增应答** | `0036:63/:65` | L4：`hubKinds` `toEqual ['HELLO_ACK']`（零 OPEN 应答）；`DEFAULT_OPEN_TIMEOUT_MS = 5_000`（既有缺省，`:56`）；恰 1 `open-timeout` + 1 `namespace-recovery`；peer→hub 零 ERROR 帧；重连首 tick 恰 2 OPEN。`makeNoSinkHub`（`:253–310`）以公共 `createHubReplicationEdge` 原样装配 + `resolveSessionSink: () => undefined`（宿主部署选择，非 mock） | no-conflict | L4 `:884–897/:900–925/:955–972`；`hub-edge-host.ts` 零 diff | — |
| 10 | ADR 0036 D6 + 修订段末句 + 后果「发布形态」：不新增事件型/字段/错误码/状态边；wire / 公共事件面 / Hub 侧行为零变化 | `0036:71/:90/:103` | diff 仅 `peer-connection.ts`（私有方法）+ 新测试；L4 断言 observer 型集精确 4 型（无新事件型）+ `channel-state-changed` 字段集 `['connectionId','from','namespaceId','side','to','type']` + `from/to ∈ NS_STATES`；`observer.ts`/`types.ts`/`frame-io`/协议包零 diff | no-conflict | L4 `:928–952`；§2.2 冻结面 | — |
| 11 | ADR 0036 D1：配置键纪律（缺省 4 / ≥1 / 零 clamp / `LIMIT_KEYS` / 仅 peer 生效 / Hub 携带不读） | `0036:31/:33/:35` | 零触碰：`defaults.ts:36`、`validate.ts:160`、`plugin.ts:181`、`hub-edge-host.ts:211` 零 diff | no-conflict | §2.2 常量行 | — |
| 12 | ADR 0036 后果「包 AGENTS.md 边界行」「CONTEXT.md Peer 条目」同步义务（#478 已履行） | `0036:86/:87` | 仍在前且修复后为真（AGENTS `:15`「FIFO = `addTarget` order」在混合 ≤ 窗口场景由违反变为成立；CONTEXT `:182–183` 高层描述不变）；零 diff | no-conflict | AGENTS `:15`；CONTEXT `:182–183` | — |
| 13 | 协议 §7.1 窗口句：在途 `opening` ≤ 上限；超额留 `targeted` 按到达序等待；任一在途离开 `opening` 即按序补位；排队期不武装 open timer | protocol `:178` | 修复后 OPEN 出站序 = `addTarget` 序（L7 `:1220–1223`）；L6/L4 重连首 tick = `min(window, active)`；L3 排队零 timer；对 ≤ 窗口跨 controller 次序协议无规范性陈述（修复使代码**更**贴合「按到达序」） | no-conflict | L3 `:772–777`；L4 `:962–971`；L6 `:1134–1144` | — |
| 14 | 协议 §17 上限表 / 校验块 / 「不得运行时 clamp」；§24.5「协议 §7.1 已对 peer 立约，Edge 据约收口」 | protocol `:589/:613/:619/:1146` | 零 diff；零 clamp；`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 不动 | no-conflict | §2.2 | — |
| 15 | 协议 §16 状态机：`targeted → opening` 边；open timer 超时 → `failed` → 控制器触发整连接重建（close 1001 → backoff → 重开）；socket 断开投影 `disconnected`；`removeTarget` 同步标记 intent | protocol `:532–553/:562` | 边集合不变（仅相对次序恢复）；L3/L4「恰 1 timeout + 1 recovery + backoff + 全 disconnected」；L5 `opening→closing`；L6 `opening→disconnected` ×2 | no-conflict | L3 `:806–850`；L4 `:900–921`；L5 `:1007–1010`；L6 `:1092–1097` | — |
| 16 | 协议 §7.1：Hub 先 authorization；重复 OPEN 合流、每请求有应答 | protocol `:174/:176` | L1 走真实 `authorize:{deny:['*']}` → 5 × `ERROR{NAMESPACE_UNAUTHORIZED, namespaceId}`（全部带 `namespaceId` = 零连接级 ERROR）；每 target 每 episode 恰一帧 OPEN | no-conflict | L1 `:554–632` | — |
| 17 | ADR 0010 #254 修订：复活只经「终态 → disconnected → 新代 ready → targeted → startOpen」，逐 controller；非 ready 态触发 no-op | `0010:383/:374` | 修复后每 controller 仍 d → t → o 单体交错（跨 controller 次序恢复 Map 序）；`requestOpenPump` 同模式内部缝；L3/L4/L6 恢复轨道与 #254 一致 | no-conflict | §2.3 行 1；L6 `:1145–1158` | — |
| 18 | ADR 0032：peer 侧不拆分；OPEN 准入管线（含并发 OPEN 上界）为 edge 规范职责；A4.3 水位原值保留；公共工厂 append-only | `0032:4/:22/:79/:112` | Hub 侧零 diff；`makeNoSinkHub` 以 `createHubReplicationEdge` 公共签名原样装配（`instanceId/timer/authorize/resolveSessionSink/verifyToken/limits/timeouts/observer/clock`），不改工厂、不进生产面 | no-conflict | L4 `:253–264`；`hub-*.ts` 零 diff | — |
| 19 | ADR 0012 limits 纪律 / ADR 0023 冻结 / ADR 0013·0022 / ADR 0019·0027·0028 | — | 零交集 | **不适用** | §2.2 冻结面 | — |
| 20 | **`docs/AGENTS.md:10`「Amend or supersede prior decisions explicitly instead of silently contradicting them」** | `docs/AGENTS.md:10` | HEAD `c3e1408` 的静默矛盾（ADR `:97`/`:88` ⑥ ≠ 代码，混合 ≤ 窗口）由**修代码**消除，而非修 ADR 迁就实现；修复后 ADR 文本零 diff 且与代码一致，无 ADR≠代码窗口 | **implements-existing-decision**（消除静默矛盾的合规路径） | §2.3 行 1；`git diff --quiet HEAD -- docs/` = 0；L7 Expected = `:97` 逐字序 | — |
| 21 | **`docs/AGENTS.md:13`「When code behavior changes, update every normative document whose stated contract changed」** | `docs/AGENTS.md:13` | 所述契约未变（变的是代码向契约靠拢）⇒ ADR 0036 / 协议 / 包 AGENTS / README / CONTEXT 无更新义务（零 diff 已核实；README 无窗口章节）；**需改**的只有代码内注释且已同步：`:774–778`（≤ 窗口 bullet 登记 D1 与 `:88`/`:97`）、`:804–807`（原注释把 D1 缺陷行为写成设计意图 → 改为「快照 + observer 嵌套泵 + 启动半步只作用于当前 controller」）、`:828–835`（`only` 语义）；注释描述与修复后代码一致 | no-conflict | `peer-connection.ts:770–784/:803–812/:815–836`；`grep -n "maxConcurrentOpens\|OPEN 在途" README.md` → 无 | — |
| 22 | 包 AGENTS `:15` 窗口纪律整句（含「FIFO over controller insertion order = `addTarget` order」） | AGENTS `:15` | 修复后整句在全部场景成立：`startOpen()` 只经泵（`:845`）；上界 `limits.maxConcurrentOpensPerConnection`（缺省 4，锁步）；派生计数；释放单点；守卫；排队零 timer；FIFO（混合 ≤ 窗口恢复） | **implements-existing-decision** | §2.2；§2.3 | — |
| 23 | 包 AGENTS `:16`（注入 scheduler 缝）/ `:24`（testing surface） | AGENTS `:16/:24` | L3 用 `scheduler.pending()`（`@nomicore/namespace-registry` 显式 testing surface `testing.ts:78–83`）经既有 `boot` 缝——非源码 grep、非 mock 被测对象、非新缝 | no-conflict | L3 `:772–777/:801–804`；`driver.ts` 零 diff | — |
| 24 | CONTEXT.md Peer 条目 | `CONTEXT.md:182–183` | 零 diff；描述仍真 | no-conflict | §2.2 | — |
| 25 | **Issue #479 body**：AC-1–AC-9；「若发现 #478 的实现偏离 ADR 0036 … 在本票 PR 中记录并修复，不得以改测试预期的方式掩盖」 | `wiki/raw/task_issue-479.md` | D1 在生产侧修复；L7 断言 = ADR `:97` 序（未以改预期迁就实现）；#478 金标零 diff；SA3 四处设计偏离 D-1…D-4 全为测试侧夹具/设计内部矛盾修正，与 SA6 契约及 ADR 同向（§3.1） | **implements-existing-decision** | §3.1；SA3 §4；红灯证据 §4.1 | — |
| 26 | #478 SA8 实现期复查项 (f)「⑥(c) 硬断言在实现后仍绿」+ 设计期门禁 §10 (a)–(f) | `task_478_sa8_conflict_gate_impl.md`；`task_479_sa8_conflict_gate.md` §10 | 既有义务承接并闭合（§8.1 逐项） | **implements-existing-decision** | §8.1 | — |

裁决分布：**0 hard-conflict；0 evolution-required；9 implements-existing-decision（#1/#3/#4/#5/#7/#20/#22/#25/#26）；16 no-conflict；1 不适用（#19）。**

### 3.1 对「以测试预期掩盖偏差」的逐项核查（判定 25 的依据）

| SA3 登记的偏离 | 性质 | SA8 裁定 |
|---|---|---|
| **D-1** L6 断言 4：设计 §8.6 原文 `edgeCount(ns3,'targeted','opening') === 1` → 实现 `=== 0` + 新增 `edgeCount(ns3,'disconnected','targeted') === 1`（`:1170–1177`） | 设计**内部矛盾**：同一 §8.6 断言 3 已要求 gen2 精确序只含 `ns1/ns2 t>o`（窗口 2、5 > 2 两阶段），ns3 两代首 tick 都不可能 `t>o`；SA6 §7.5 L6-3 明示「新一代每 target `t→o` 恰 1（ns1/ns2）」 | **非掩盖**：被改的是与 SA6 契约/ADR `:51`（> 窗口投影全部、泵到窗口即止）及设计自身断言 3 矛盾的笔误；生产侧 > 窗口分支零改动；新增 `ns3 d>t === 1` 保留「无旧代重复投影」敏感性 |
| **D-2** L8a/L8b：`releaseAll()` → `gate.disarm(); gate.releaseAll();`（`:1289–1290/:1343–1344`） | 夹具语义：局部 gate 的 `releaseAll` 只结算**当前挂起** waiter；> 窗口 7/4 下 ns5–ns7 的 `registry.open` 在其后才入队会永久挂起 | **非掩盖**：断言集合/期望序逐字不变（精确序在 `disarm` 之前取样）；仅放行后续补位 |
| **D-3** L6 `edges` 快照时点（重连后重算 `lostEdges`/`allEdges`） | 夹具缺陷 | 非掩盖 |
| **D-4** L3 A/B 加 `peerObserver` | 夹具补全（断言 3/4 需读事件） | 非掩盖；断言集合/阈值/取样点与设计逐字一致 |
| L1 精确 10 项串（`:598–612`） | 未使用契约允许的「序关系退化」；实测即期望串 | 非掩盖；保留更强断言 |
| L7 断言 | 未改（Expected = ADR `:97` 序；红转绿由生产修复达成） | 非掩盖（红线成立） |

「把实现细节当规范」核查：L4 的 4 型精确集与 L1 的精确 10 项串是**测试侧冻结**，比 ADR D6「不新增事件型」更严，但不与任何 ADR/协议条款相悖（见 §8 R2）；L3/L4 的 5000ms 阈值取自既有缺省 `openTimeoutMs`，非新超时；L7/L8 的期望序逐字取自 ADR `:97`（≤）与 `:51/:89/:101`（>），未把 `:89` 描述性登记升格为 ≤ 窗口规范。

### 3.2 关键交叉核验：`only` 形参是否构成「规范语义改写」（判定 1/7 的结构性依据）

- ADR `:49` 定义泵 = 按 Map 插入序扫描、对 `active ∧ targeted` 者 `startOpen()`、直至上界或无可泵对象。`only` 形态的候选集是 Map 序 `pumpable`（`:787–793`）中的**单个元素**——仍是「Map 插入序扫描」的退化形式；守卫、派生计数、过滤、`startOpen()` 调用点四要素与全 Map 形态**共用同一段循环体**（`:841–846`）。
- ADR `:97` 要求 ≤ 窗口「`startOpen()` 仍经连接层泵唯一门」且「投影一个、启动一个」——全 Map 泵无法同时满足二者（全 Map 泵必然启动后继 `targeted` 者）；`only` 是在不新增第二 `startOpen()` 调用点（D2 `:39`）的前提下实现 `:97` 的唯一最小形态（设计 §7.2 方案 C 否决）。
- 泵签名是 `PeerConnectionImpl` 私有实现细节，ADR/协议/AGENTS 均未规定其签名；`only` 不进公共面（§5）。
- 结论：`only` 是**实现 ADR `:97` 的机制**，不是对 D4 的语义改写；无需 ADR 修订、supersede 或新 ADR。

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| （无） | — | — | — |

本实现不覆盖、不收窄、不修订任何决策文本；ADR 0036（含 `:93–103`）、协议、包 AGENTS、CONTEXT 零 diff。#478 SA8 设计期裁定的 D4-1 收窄（ADR `:93–103`）已随 PR #480 生效，本实现是其**兑现**（代码回归规范），不是再修订。Issue body「记录并修复」= 要求代码回归 ADR，非覆盖 ADR；SA6 §18-4「若不修，必须 ADR 修订登记」是针对「不修」分支的义务，实现选择了修，故不触发。

非 override 来源：Issue body（需求源）；SA6 契约 / 设计 / SA2 / SA3（`wiki/raw/` 证据，`docs/AGENTS.md:5`）；「既有 15 文件无该场景金标」只用于预测零翻转（§2.2 已核实唯一 `d>t` 金标为 ⑥(c) 全 disconnected），未用于豁免偏差。

## 5. Frozen surfaces

| Surface | Must remain unchanged | Evidence | Actual result（实现） |
|---|---|---|---|
| wire 帧 / 字段 / opcode / sequence | 不变 | ADR 0036 `:5/:71/:90/:103`；protocol §3 | 不变（OPEN 出站点 `peer-namespace.ts` 零 diff；`frame-io` / `replication-protocol` 零 diff；L4 wire 断言 `:884–886/:962–972` 零新帧型） |
| observer 事件型 / 字段 / 错误码 / 状态 / 状态边 | 不变 | ADR 0036 `:71`；protocol §16 `:532–546` | 不变（`observer.ts`/`types.ts` 零 diff；修复只改既有 `targeted → opening` 边的跨 controller 相对次序；L4 `:928–952` 精确 4 型 + 字段集） |
| `channel-state-changed` 既有金标（15 文件，含 #478 26 it ⑥(a)(b)(c)） | 零翻转 | ADR 0036 `:88` ⑥；Issue AC-6；#478 SA8 (f) | 零 diff（`git diff --quiet` = 0）；结构性零翻转（唯一 `d>t` 金标 ⑥(c) 为全 disconnected，修复前后同序；§2.3）；SA3 门 3「26 passed」/ 门 5「15 passed (15)」 |
| protocol §7.1 / §16 / §17 / §24.5 | 零 diff | ADR 0036 `:84/:97` | 零 diff |
| ADR 0036 全文（含 `:93–103`） | 零 diff | 本审 §3.2 | 零 diff |
| Hub 侧行为、`MAX_CONCURRENT_OPEN_ADMISSIONS = 4`、1008 语义 | 不变 | ADR 0036 `:35`；ADR 0032 A4.3 `:79` | 不变（`hub-*.ts` 零 diff；`:211` 原值；L1 第 5 个 OPEN 不触发 1008——峰值 ≤ 2） |
| ADR 0032 决策 1–5、附录 A1–A4；公共工厂签名 | 不修改 / append-only | ADR 0032 `:112` | 不触碰（`makeNoSinkHub` 以公共签名原样装配） |
| `src/index.ts` / `src/testing.ts` 导出面 | 零新导出 | 包 AGENTS `:24`；ADR 0032 `:112` | 零 diff；`pumpOpens(only?)` 为类私有方法；`PeerNamespaceController` 不在公共面 |
| `PeerNamespaceHost` facet（`requestOpenPump`）、`peer-namespace.ts` 全部 | 不变（内部接口不进公共面） | ADR 0036 `:45` | 零 diff（`:88` 声明、`:2230` 通知、`:157` 实现原样） |
| `startOpen()` 唯一调用点 / `armTimer('open')` 唯一武装点 / `this.state` 唯一写点 | 各恰一处 | ADR 0036 D2/D3；AGENTS `:15` | 保持（`:845` / `peer-namespace.ts:352` / `:2213`） |
| 三触发点位置与数量 | 恰三处 | ADR 0036 `:49/:53` | 保持（`:535` / `:311` / `:157`；≤ 分支内「每 controller 一泵」为触发点 1 的内部展开，HEAD 亦为每 controller 一泵） |
| 配置键族（`ReplicationLimits` / `DEFAULT_REPLICATION_LIMITS` / `LIMIT_KEYS` / `validateLimits`） | 不变 | ADR 0036 `:31/:33/:85`；ADR 0023 | 零 diff |
| `CONTEXT.md:182–183`；包 `AGENTS.md:15`；README | 不重复、不回退、不需改 | ADR 0036 `:86/:87` | 零 diff |
| `ws-replication-issue478-open-window.test.ts` | 禁改 | Issue「不得以改测试预期掩盖」；#478 SA8 (f) | 零 diff |
| driver / harness / `issue424-sharded-hub.ts` 测试缝 | 零新缝 / 零 fixture 文件 | SA6 §7.0；设计 §15 DENY | 零 diff（新文件为 ALLOW LIST 内唯一新增） |
| `package.json` / `pnpm-lock.yaml` / `vitest.config.ts` | 不变 | 设计 §15 DENY | 零 diff（新文件已被 `include: ['packages/*/test/**/*.test.ts']` 发现） |

## 6. Evolution requirements

**无。** 唯一的语义面变化是「代码向 ADR 0036 修订段 `:97` 已写明的语义回归」，不是契约变更；不产生 `evolution-required`，不需 supersede / 新 ADR。`docs/AGENTS.md:13` 逐文档核对：

| 文档 | 判定 | SA8 核对 |
|---|---|---|
| `docs/adr/0036-peer-open-in-flight-window.md` | 不需改 | ✓ `:97–101` 已精确描述修复后语义；修 ADR 反而会制造「ADR ≠ ⑥ 硬门」的弱化 |
| `docs/protocols/instance-replication-v1.md` §7.1/§17/§24.5 | 不需改 | ✓ `:178` 只规范上界/排队/补位/零 timer；wire 零变化 |
| `packages/ws-replication/AGENTS.md:15` | 不需改 | ✓ 修复后整句（含 FIFO）更加成立 |
| `README.md` / `CONTEXT.md` | 不需改 | ✓ README 无窗口章节；CONTEXT 高层描述仍真 |
| 代码注释 `peer-connection.ts:774–778` / `:804–807` / `:828–835` | 需改（已随生产改动落地） | ✓ 原注释把 D1 缺陷行为写成设计意图，已改写；`only` 语义已登记；引用的 ADR 条款（`:88`/`:97`、决策 2/3）逐字核实准确 |

## 7. Hard conflicts

无。

## 8. Required actions

**无必须修改项。** 实现后核对项全部闭合（§8.1）；以下为非阻塞观察与残余风险登记（供 Controller / SA4 / PR 描述参考，不构成裁定）。

### 8.1 设计期门禁 §10 核对项 (a)–(f) 闭合表

| 项 | 要求 | 闭合证据 |
|---|---|---|
| (a) | ADR 0036（含 `:93–103`）/ protocol §7.1/§16/§17/§24.5 / 包 AGENTS / CONTEXT 零 diff；ADR `:97` ↔ 代码 ↔ L7 三方一致；L7 修复前红（纯 D1 顺序差）/ 修复后绿 | `git diff --quiet HEAD -- docs/ CONTEXT.md packages/ws-replication/AGENTS.md` = 0；§2.3 行 1 独立推演 = `:97` 序 = L7 `:1204–1211` Expected；SA3 红灯 RUN3/4/5 恰 L7 红、diff 仅 ns2 两项位置（红灯证据 §3）；修复后 9/9（SA3 §3 门 3） |
| (b) | `startOpen()` 调用点唯一；`armTimer('open')` 唯一；`this.state` 唯一写点 + 释放通知零改；facet 零改；`countOpening()` 零改；守卫首行零改；> 窗口分支与 `addTarget` 触发点零改；`peer-namespace.ts` / `hub-*.ts` 零 diff | §2.2 逐项 grep（`:845` / `:352` / `:2213`+`:2230` / `:157` / `:850` / `:838` / `:794–802`+`:311` 零 hunk / 两文件零 diff） |
| (c) | 冻结面零 diff；`pumpOpens`/`requestOpenPump` 不进公共面；`MAX_CONCURRENT_OPEN_ADMISSIONS` 不动；改动集 = ALLOW LIST 两文件 | §5 全表；`git status --porcelain`（排除 Host-owned `wiki/raw/`）恰两文件 |
| (d) | #478 文件零 diff 且 26/26；L7 断言 ≤ 窗口单遍、L8 仅对 > 窗口断言两阶段；零 `skip/only/todo`、零源码 grep、零 mock 被测对象；L1 若退化须保留敏感性 | #478 零 diff + SA3 门 3「26 passed」；L7 `:1204–1211`（≤）/ L8a·L8b `:1258–1270/:1315–1331`（>，`bootMixedReconnect` 7 > 4）；纪律 grep 全零（§2.2）；L1 未退化、保留精确串 |
| (e) | 注释 `:802–804` / `:812–824`（修复后 `:804–807` / `:828–835`）与修复后代码一致 | §3 #21；注释引用 ADR 条款逐字准确 |
| (f) | 15 个 `channel-state-changed` 文件零翻转 | 结构性：唯一 `d>t` 金标为 #478 ⑥(c) 全 disconnected（修复前后同序，§2.3 行 3）；SA3 门 5「Test Files 15 passed (15)」；按设计 F-2 从严——任何翻转回设计，不走登记路径（本实现未触发） |

### 8.2 对总控五问的逐条裁定

| # | 问题 | 裁定 | 依据 |
|---|---|---|---|
| 1 | 实现是否只做「回归 ADR 0036 `:97` 单遍序」而未改写规范语义；`only` 是否仅为私有类内部泵粒度；`startOpen()` 是否仍唯一文本调用点；`armTimer('open')` 是否仍只在 `startOpen` | **是 / 是 / 是（`:845`）/ 是（`peer-namespace.ts:352`，`startOpen` 内）**。功能改动 3 处（签名、`candidates` 一行、≤ 分支传参）；> 窗口分支、三触发点、守卫、派生计数、释放单点零改动；`only` 是实现 `:97` 的机制而非对 D4 的改写（§3.2）；`pumpOpens` 为 `private`，`index.ts`/`testing.ts`/`types.ts` 零出现 | §2.2；§3 #1/#5/#7；§3.2 |
| 2 | wire / 公共 API / 公共事件面 / Hub 侧是否零变化；`MAX_CONCURRENT_OPEN_ADMISSIONS` 与默认 limits 是否未动 | **全部零变化 / 未动。** `git diff --quiet HEAD` 对 `src/{index,testing,types,defaults,validate,plugin,observer}.ts`、`hub-*.ts`、`peer-namespace.ts`、`replication-protocol`、`frame-io` 全部 0；`hub-edge-host.ts:211` = 4；`defaults.ts:36` = 4 | §5 |
| 3 | 新测试断言是否与 ADR 一致：L7 ≤ 窗口期待单遍；L8a/L8b 仅 > 窗口期待 `d→t` 前移；L3 不以「新增超时」为前提（`pending()` 主判别）；L4 no-sink 不假设新增 wire 应答；是否存在「把实现细节当规范」「以测试预期掩盖偏差」 | **一致；不存在掩盖。** L7 `:1204–1211` 单遍交错；L8a/L8b（7 > 4）两阶段 + `lastProjection < firstOpening`；L3 `:772–777` `pending(B)===pending(A)` 主判别、阈值 = 既有缺省 5000ms；L4 `:884–886` `['HELLO_ACK']` 零 OPEN 应答、`:922–925` peer→hub 零 ERROR；SA3 D-1…D-4 为夹具/设计内部矛盾修正（§3.1）；L4 4 型精确集与 L1 精确串为更严的测试侧冻结、不悖 ADR（§8 R2） | §3 #3/#4/#9/#25；§3.1 |
| 4 | 是否存在新的 ADR/spec 冲突或需 supersede/新增 ADR 的语义变更；是否遗漏需同步的规范性文档 | **不存在；无遗漏。** 0 hard-conflict / 0 evolution-required；ADR / 协议 / 包 AGENTS / README / CONTEXT「不需改」判定成立且零 diff；唯一需改的是代码注释，已同步 | §6 |
| 5 | verdict | **`clear`** | §9 |

### 8.3 残余风险登记（非阻塞）

| ID | 风险 / 观察 | 性质 | 处置建议 |
|---|---|---|---|
| R1 | **O-1 家族（承接设计 §7.3 F-5 / §18.2 R7）**：observer 在某 `disconnected>targeted` 发射段同步重入 `addTarget` 时，`:311` 的嵌套全 Map 泵（ADR D4-2 `:52` 规定的触发点 2 行为）仍可令 Map 中后继 `targeted` 者先于尚未投影的前序 `disconnected` opening——与 HEAD 相同、与基线 `d75bfff` 不全等 | 非 ADR 冲突（触发点 2 行为由 `:52` 规定；observer 为诊断面非控制面 `:79`）；L7 断言的是**无重入**下的 ≤ 窗口序，不应读成任意重入下与 `d75bfff` 全等 | PR 描述登记 follow-up（设计 §16 (iii)）；另票 |
| R2 | L4 observer 型集精确 4 型（`:928–937`）与 L1 精确 10 项串（`:598–612`）是比 ADR D6 更严的**测试侧冻结**：日后任何经 ADR 批准、在这条路径上新增观测发射或改变内存 transport 微任务交错的变更都会翻转它们 | 现在无冲突；属 SA4 测试充分性范围 | 届时随该变更同步更新并在 PR 注明依据；L1 若退化只允许契约 §7.1 的「序关系断言」且须保留「释放→补位」敏感性 |
| R3 | L3 `pending()` 相等是「排队 target 不武装 open timer」的**唯一**判别断言；时间负控（4999 / 5001）对「同长 timer」无判别力（恢复轨道吸收，F-6） | 已在文件头 `:22–26` 登记 | 不得以「简化」为名删除 `pending()` 断言（SA4 核对） |
| R4 | SA3 D-1（L6 `ns3 t>o === 0` + `ns3 d>t === 1`）偏离设计 §8.6 字面 `=== 1` | 设计内部矛盾的修正，与 SA6 §7.5 / ADR `:51/:89` 同向；非掩盖 | PR 描述如实登记「设计 §8.6 断言 4 笔误由实现期修正」 |
| R5 | AC-8 根 `pnpm typecheck` / `pnpm test` 在本阶段尚未运行（SA3 明示由 final-verification 承担；本机 pnpm 版本门为环境项，CI 权威） | 非冲突事项（验收门） | final-verification 记录 CI 根门退出码 |
| R6 | SA4 实现评审在本门禁执行时尚未落盘（并行成员 A） | 流程事项 | 本报告不替代 SA4；若 SA4 发现新决策面（如要求改生产面），回 SA8 复查 |
| R7 | 可选（承接设计期 O3）：Owner 若希望在 ADR 0036 留下「#478 偏离 / #479 修复」的可追溯记录，可按 ADR 0032 `:114` 体例 append-only 追加「落地注记（只登记落点，不修改决策）」 | 非义务（规范文本未变、修复后无矛盾；`docs/AGENTS.md:10/:13` 不要求） | SA8 不替 Owner 作此选择；记录载体 = PR 描述已合规 |
| R8 | PR 描述措辞约束（承接设计期 O1/O2）：(i) 登记「#478 实现期 SA8 等价论证的覆盖缺口由 #479 SA6 P1 发现并修复」；(ii) 不宣称 ≤ 窗口重连存在 `d→t` 前移（按 `:101` 仅 > 窗口） | 非文件义务 | Controller 在 PR 描述落实 |

## 9. Verdict

**`clear`** —— 0 hard-conflict；0 evolution-required；D1 修复（`pumpOpens(only?)` + ≤ 窗口逐 controller 泵）是对 ADR 0036 修订段 `:97`「≤ 窗口单遍投影一个、启动一个」与后果 ⑥ `:88` 硬门的 **implements-existing-decision**（消除 #478 遗留的 ADR≠代码静默矛盾），并闭合 `:101`「⑥ 硬门 > 描述性登记」（L7 ≤ 窗口单遍、L8 仅 > 窗口两阶段）；决策 1–3、5–6、> 窗口两阶段、`startOpen()` 唯一门（`:845`）、`armTimer('open')` 唯一（`:352`）、派生计数、释放单点、守卫、三触发点、wire / 公共面 / 事件面 / Hub 侧 / 常量 / 配置键全部零变化；改动集 = ALLOW LIST 两文件；ADR / 协议 / 包 AGENTS / README / CONTEXT「不需改」判定成立（零 diff 已核实），**无需 ADR 修订、supersede 或新 ADR**；新测试 9 个 `it` 的断言口径均以 ADR/协议已登记语义为依据，未把实现细节当规范、未以测试预期掩盖偏差（SA3 四处偏离均为夹具/设计内部矛盾修正）。**可继续**（SA4 实现评审 + final-verification 根门）。

## 10. requiresConflictRecheck

**`false`。** 本报告即设计期门禁（`requiresConflictRecheck: true`）要求的实现后复查，核对项 (a)–(f) 全部闭合（§8.1）；无 `evolution-required`、无待实现的公共 API / wire / schema / 持久化 / 状态机 / 生命周期 / 失败语义变更、无正式 override。后续若 SA4 要求扩大生产改动面、或出现金标翻转（设计门 4 硬红线）、或 Owner 选择在 ADR 0036 追加落地注记（R7），则回 SA8 复查；否则不再需要冲突复查。
