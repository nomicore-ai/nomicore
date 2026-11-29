# SA8 冲突门禁报告 — issue #479 设计后复审：OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036，D1 最小修复 + L1–L8）

- dispatch：`sa-47bc8799-c555-44f4-a8e4-4c4a867e3b3c`（mabf-sa8，phase conflict-gate，iteration 0）
- 被审对象：**design** — `wiki/raw/task_479_sa1_design.md`（635 行，下称「设计」，引用格式 §n / `:line`；`requiresConflictRecheck=true`）
- 需求源：`wiki/raw/task_issue-479.md`（Issue #479 body，0 评论，9 条 AC）；上游契约 `wiki/raw/task_479_sa6_acceptance_contract.md`（SA6，approve；D1 登记 §5.3）
- 规范基准：`docs/adr/0036-peer-open-in-flight-window.md`（决策 1–6 + `:93–103` #478 实施修订段）、`docs/protocols/instance-replication-v1.md` §7.1/§16/§17/§24.5、`packages/ws-replication/AGENTS.md:15`、`docs/AGENTS.md:10/:13`
- 上游 SA8 裁定（历史证据，非规范）：`wiki/raw/task_478_sa8_conflict_gate.md`（设计期 clear，R1/R2）、`wiki/raw/task_478_sa8_conflict_gate_impl.md`（实现期 clear，复查项 (a)–(f)）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，HEAD `c3e1408`（= PR #480 合并；父实现 `1fa4380`，其父 `d75bfff` = #478 前基线）；`git status` 仅 Host-owned 未跟踪 `wiki/raw/*`，生产代码零 diff
- 审查方式：SA8 只读裁决；全部结论基于 ADR/协议/AGENTS 文本与 `peer-connection.ts` / `peer-namespace.ts` / `git show 1fa4380` 的实际文本；未修改任何被审对象或决策文档，未运行测试（红灯/绿灯与门结果属 SA3/SA4/SA7）

---

## 1. Reviewed subject

design（设计后复审）。无 `wiki/raw/task_479_sa2_review.md`（iteration 0）；无 `task_479_relevant_decisions.md` / `task_479_conflict_report.md`（Host 未派发前置门禁，设计 §6 已登记）；无既有 479 SA8 产物。

## 2. Inputs and decision set

### 2.1 决策集（全量读取，状态核对）

| 编号 | 标题 | 状态 | 相关度 | 本审引用条款 |
|---|---|---|---|---|
| ADR 0036 | Peer 侧 OPEN 在途窗口 | 已接受（`:5`）；含 `:93–103` #478 实施修订段（PR #480 合入 = 已生效规范文本） | **核心决策契约** | D1 `:31/:33/:35`；D2 `:39`；D3 `:43/:45`；D4 `:49/:51/:52/:53/:55`；D5 `:57–67`（no-sink `:63/:65`）；D6 `:71`；后果 ⑥ `:88`、事件序登记 `:89`；修订段 `:97/:99/:101/:103` |
| protocol | `docs/protocols/instance-replication-v1.md` | 已接受（ADR 0010 规范 wire contract） | **核心规范** | §7.1 `:174/:176/:178`；§16 `:532–553/:562`；§17 `:587–589/:613/:619`；§24.5 `:1146` |
| packages/ws-replication/AGENTS.md | 包边界 | — | 高 | `:15`（窗口纪律：`startOpen()` 只经连接层泵、FIFO = `addTarget` 序、派生计数、释放单点、守卫、排队零 timer）；`:16`（注入 scheduler 缝）；`:24`（testing surface）；`:28`（验证门） |
| docs/AGENTS.md | 文档纪律 | — | 核心纪律 | `:5`（`wiki/raw/` 为证据非规范）；`:10`（显式修订、不得静默矛盾）；`:13`（行为变化时更新契约变化的规范文档；措辞不得预造实现行为） |
| CONTEXT.md | 词表 | — | 低 | `:182–183`（Peer 条目；高层描述，修复后仍真） |
| ADR 0010 | Hub/Peer Y.Doc 复制（含 #254 修订节） | 已接受 | 中 | `:374`（`requestConnectionRecovery` 内部缝先例）；`:383`（复活序列「终态 → disconnected → 新代 ready → targeted → startOpen」逐 controller；非 ready 态触发 no-op） |
| ADR 0012 | 实例身份与 plugin 所有权 | 已接受 | 低 | `:17/:21`（limits 纪律；本票不触碰） |
| ADR 0032 | Edge/SessionHost 拆分 | 已接受 | 中（边界） | `:4`（peer 侧不拆分）；`:22`（OPEN 准入管线为 edge 规范职责）；A4.3 `:79`（≤4 并发 OPEN 水位原值保留）；`:110–112`（公共工厂冻结、append-only） |
| ADR 0013 / 0022 | 分块传输 | 已接受 | 无 | **不适用**（本票零 chunked 改动） |
| ADR 0019 / 0027 / 0028 | VFSL union 文档 / readData 投影文本 / 窗口读 | 已接受 | 无 | **不适用**（与 ws-replication OPEN 窗口零交集） |
| ADR 0023 | proxy 冻结服务面 | 已接受 | 无 | **不适用**（`DEFAULT_REPLICATION_LIMITS` 零 diff） |
| 其余 ADR 0001–0035 | — | 已接受；仅 ADR 0020 §9 被 0021 取代（与本任务无关） | 无 | — |
| 源码（仅确认当前事实，不替代决策文本） | — | — | — | `peer-connection.ts:157`（facet `requestOpenPump: () => this.pumpOpens()`）、`:307`（`controllers.set` 唯一插入点）、`:311`（触发点 2）、`:535`（`onHelloAck → openActiveTargets`）、`:783–810`（`openActiveTargets`）、`:825–833`（`pumpOpens`，`startOpen()` 唯一调用点 `:831`）、`:836–842`（`countOpening`）；`peer-namespace.ts:348–352`（`startOpen` 守卫 + `armTimer('open')` 唯一武装点 `:352`）、`:2210–2230`（`setState`；`this.state` 唯一写点 `:2213`、释放通知 `:2230`）；`src/index.ts:13/:53/:87`（`createHubReplicationEdge` / `HubReplicationEdgeConnection` / `HubConnectionState` 公共导出）；`index.ts`/`testing.ts` 零出现 `pumpOpens`/`requestOpenPump`/`openActiveTargets`/`countOpening` |
| git 历史 | — | — | 先例 | `1fa4380^` = `d75bfff`；`git show 1fa4380 -- packages/ws-replication/src/peer-connection.ts` 删除行 = 基线 `openActiveTargets`：`targeted → startOpen()`；`disconnected\|failed → setState('targeted') + startOpen()`（严格 Map 序、每轮只启动当前 controller） |

### 2.2 设计声称事实的复核（全部一致）

| 设计声称 | 复核结果 |
|---|---|
| §3.1 三触发点 `:535` / `:311` / `:2230→:157`；`startOpen()` 唯一调用点 `:831`；`armTimer('open')` 唯一 `:352`；`controllers.set` 唯一 `:307`、无 delete | ✓（grep 逐一核实） |
| §3.1 基线 `d75bfff` 单遍「投影一个、启动一个」 | ✓（`git show 1fa4380` 删除行） |
| §3.2 D1 现象 `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]` | ✓ SA8 独立推演 HEAD `:801–809`：iter1 投影 ns1 后全 Map 泵命中 ns1/ns3/ns4（`countOpening`=3 < 4）；iter2 投影 ns2 后泵启动 ns2；与 SA6 P1 head 3/3 一致 |
| §7.1 修复后序列 = `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]` | ✓ SA8 独立推演：`pumpOpens(controller)` 候选集 `[only]`，每轮 `countOpening()=i−1 < 4 ≤ window` 必有槽 ⇒ 逐个启动 |
| §7.3 「⑥(a) fresh / ⑥(c) 全 disconnected 两种场景修复前后边沿序列相同」 | ✓：全 `targeted` 时首轮 `pumpOpens()` 全 Map 开四个 ≡ 逐个 `pumpOpens(c)`；全 `disconnected` 时原全 Map 泵本就只命中当前者 |
| §3.3 既有 `channel-state-changed` 金标 | ✓ 15 文件（grep 计数）；唯一断言 `disconnected>targeted` 的是 #478 ⑥(c)（`:771–777`，**全 disconnected、≤ 窗口**，无混合 d/t）⇒ 修复不翻转任何既有金标 |
| §11 ADR `:97/:99/:101` 引文 | ✓ 逐字一致（见 §3 行 1–3） |

### 2.3 对上游历史证据的一处更正（非规范，仅校正事实）

`task_478_sa8_conflict_gate_impl.md` §3.1「≤ 窗口分支与 HEAD 单遍的逐字等价」的结构性论证假设「快照外无新增 `targeted`」且只考虑 `c_1..c_{i−1}` 已 `opening`，**未考虑 ready 时 Map 中位于当前 controller 之后、已处于 `targeted` 的 controller**（backoff 期 `addTarget` 产物）。该情形下全 Map 泵会先启动后继 `targeted` 者，等价论证不成立——这正是 #479 SA6 D1。因此 #478 SA8 复查项 (f)「⑥(c) 硬断言存在」当时仅对**全 disconnected** 场景成立；ADR 0036 `:97` 与 `:88` ⑥ 在「≤ 窗口 + 混合 d/t」场景于 HEAD `c3e1408` 处于**被违反**状态（#478 引入的静默 ADR≠代码矛盾，无既有金标覆盖）。本报告以设计为对象裁定其修复路径；`wiki/raw/` 产物按 `docs/AGENTS.md:5` 为证据而非规范，不构成 override 或约束。

## 3. Decision analysis

| # | Decision | Clause | Subject behavior（设计） | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| 1 | **ADR 0036 修订段：≤ 窗口保留实施前单遍「投影一个、启动一个」（`startOpen()` 仍经连接层泵唯一门，窗口/派生计数/释放单点/FIFO/守卫全部不变）** | `0036:97` | §7.1：`openActiveTargets` ≤ 分支逐 controller「投影 → `pumpOpens(controller)`」；`pumpOpens(only?)` 候选集 `[only]`/全 Map 快照，守卫/`countOpening()`/过滤/`startOpen()` 共用同一段代码 | **implements-existing-decision**（代码向规范回归；现状 HEAD 偏离） | 设计 §7.1 `:166–195`、§7.3；HEAD `peer-connection.ts:801–809`（全 Map 泵 = 偏离点）；基线 `git show 1fa4380` 删除行；ADR `:97` 原文已精确描述修复后语义 | — |
| 2 | ADR 0036 修订段：两分支均保持「每个活跃 `disconnected \| failed` 先投影 `targeted` 再 `startOpen()`」，收窄的只是跨 controller 交错次序 | `0036:99` | ≤ 分支保留 `:805` 投影条件（`disconnected\|failed`）与「投影后启动」；> 分支零改动 | no-conflict | 设计 §7.1 伪码 `:179–184`；HEAD `:805–807` | — |
| 3 | **ADR 0036 修订段：以 ⑥ 硬门为准（硬门 > 描述性登记）；事件序登记仅适用于 > 窗口的重连** | `0036:101` | L7 = ≤ 窗口混合场景红线（断言**单遍交错**、无 `d→t` 整体前移）；L8a/L8b = > 窗口两阶段登记序；设计 §6 显式采用「⑥ 硬门 > 描述性登记」优先级 | **implements-existing-decision** | 设计 §6 `:142`、§8.7 `:398–399`、§8.8 `:409–411`；#478 ⑥(c) `:771–777` 同形 | — |
| 4 | **ADR 0036 后果「测试（实施 PR 硬门）」⑥「≤4 target 的 peer OPEN 帧时序与事件序逐字不变」** | `0036:88` | L7 以 `toEqual` 钉死混合 ≤ 窗口重连序；门 3 要求 #478 26 it 零翻转（含 ⑥(a)(b)(c)）；修复前 L7 必红、其余必绿 | **implements-existing-decision**（兑现 HEAD 上未成立的硬门） | 设计 §8.7、§9 步骤 3、§10.1 门 2/3；§2.3 更正 | — |
| 5 | ADR 0036 D2：窗口门控 `startOpen()` 调用本身；排队留 `targeted` 不武装 open timer；§16 边不变 | `0036:39`；AGENTS `:15`「`startOpen()` is reachable only through the connection-level pump」 | 方案 C（≤ 分支直接调 `startOpen()`）**否决**；`startOpen()` 文本唯一调用点保持 `:831`；L3 断言排队期零 open timer | **implements-existing-decision** | 设计 §7.2 C 行 `:206`、§7.3「`startOpen()` 唯一调用点」「排队零 open timer」、§8.3；HEAD `:831`、`peer-namespace.ts:352` | 实现后 grep 复核（§10 (b)） |
| 6 | ADR 0036 D3：在途派生自 `opening`（无计数器）；释放单点 = `setState` 离开 `opening`；经 `PeerNamespaceHost` 内部 facet 通知 | `0036:43/:45` | `countOpening()`、`peer-namespace.ts:2230`、facet `:157` 零改动；L5/L6 断言每 episode 恰一次 `opening→*` 边 | no-conflict | 设计 §7.3「派生在途计数」「释放触发点 / facet 不变」、§8.5/§8.6；HEAD `:836–842`、`:2230`、`:157` | — |
| 7 | ADR 0036 D4：泵 = Map 插入序（FIFO）扫描、`active ∧ targeted` 才 `startOpen()`、至窗口上界；守卫 `ready ∧ ¬goawayActive`；触发点恰三处 | `0036:49/:52/:53/:55`；AGENTS `:15`「FIFO over controller insertion order = `addTarget` order」 | `pumpOpens(only?)` 两种形态共用守卫/派生计数/过滤；三触发点位置不变；`addTarget :311` 与 facet `:157` 仍为全 Map 泵；D1 修复使 ≤ 分支恢复严格 Map 序 | **implements-existing-decision**（FIFO 在混合 ≤ 窗口场景被恢复） | 设计 §7.1 伪码 `:187–195`、§7.3「> 窗口分支不变」「`addTarget` 触发点不变」「三触发点」「FIFO = Map 插入序」、§14 | — |
| 8 | ADR 0036 D4-1：> 窗口「先把全部活跃 `disconnected \| failed` 投影 `targeted`，再泵」；后果「事件序登记」`d→t` 整体前移 | `0036:51/:89`；修订段 `:97` 前半 | `:792–799` 零改动；L8a（全 d、> 窗口）`[ns1..ns7 d>t, ns1..ns4 t>o]`；L8b（混合、> 窗口）`[ns1..ns3 d>t, ns1..ns4 t>o]` | no-conflict | 设计 §7.3 首行、§8.8；SA8 独立推演两阶段分支；既有 ⑩ `:312` 同形 | — |
| 9 | ADR 0036 D5：no-sink 出口零 wire 应答、peer 槽位由 open timer 超时释放、走既有 `NAMESPACE_TIMEOUT → failed → requestConnectionRecovery` 恢复轨道；**不新增超时或应答** | `0036:63/:65` | L4：Hub 侧 `hubKinds === ['HELLO_ACK']`、恰 1 `open-timeout` + 1 `namespace-recovery`、重连首 tick 恰 2 OPEN；不新增超时（N1/N2 显式不在本票） | no-conflict | 设计 §8.0 `:265/:307`、§8.4、§18.2 R6；ADR `:65` | — |
| 10 | ADR 0036 D6 + 修订段末句：不新增事件型/字段/错误码/状态边；wire / 公共事件面 / Hub 侧行为零变化 | `0036:71/:103/:90` | diff 仅 `peer-connection.ts`（私有方法）+ 新测试；`DENY LIST` 覆盖 `hub-*.ts`、`observer.ts`、`index.ts`、`types.ts`、`frame-io`、协议包 | no-conflict | 设计 §15、§18.1 #3；`pumpOpens` 为 `private`，`index.ts`/`testing.ts` 零出现 | 实现后 `git status` 复核（§10 (c)） |
| 11 | ADR 0036 D1：配置键纪律（缺省 4 / ≥1 / 零 clamp / `LIMIT_KEYS` / 仅 peer 生效 / Hub 携带不读） | `0036:31/:33/:35` | 零触碰 | no-conflict | 设计 §18.1 #3；`types/defaults/validate/plugin` 在 DENY | — |
| 12 | 协议 §7.1 窗口句：在途 `opening` ≤ 上限；超额留 `targeted` 按到达序等待；任一在途离开 `opening` 即按序补位；排队期不武装 open timer | protocol `:178` | L1/L2/L3/L6 断言 FIFO 补位、排队零 timer、重连首 tick = `min(window, active)`；对 ≤ 窗口跨 controller 次序协议无规范性陈述（设计 §11 判定「不需改」成立） | no-conflict | 设计 §11 第二行、§8.1–§8.3、§8.6、§10.1 AC⑤ 口径 | — |
| 13 | 协议 §17 上限表 / 校验块 / 「不得运行时 clamp」；§24.5 OPEN 准入水位「协议 §7.1 已对 peer 立约，Edge 据约收口」 | protocol `:587–589/:613/:619/:1146` | 零 diff；零 clamp | no-conflict | 设计 §11、§15 DENY | — |
| 14 | 协议 §16 状态机：`targeted → opening` 边；open timer 超时 → `failed` → 控制器触发整连接重建（close 1001 → backoff → 重开）；`removeTarget` 同步标记 intent | protocol `:532–553/:562` | 边集合不变（仅相对次序恢复）；L3/L4「恰 1 timeout + 连接 backoff」与 #254 恢复语义一致；L5 释放边恒 `closing` | no-conflict | 设计 §12「状态机」、§8.3-4、§8.4-2、§8.5-1；ADR 0010 `:383` | — |
| 15 | 协议 §7.1：Hub 先 authorization；§7.1 重复 OPEN 合流 | protocol `:174/:176` | L1 走真实 authorize deny → ns ERROR（非注入）；每 target 每 episode 恰一帧 OPEN | no-conflict | 设计 §8.1；`pumpOpens` 只对 `targeted` 调 `startOpen` | — |
| 16 | ADR 0010 #254 修订：复活只经「终态 → disconnected → 新代 ready → targeted → startOpen」，逐 controller；非 ready 态触发 no-op | `0010:383/:374` | 修复后每 controller 仍 d → t → o 单体交错（仅跨 controller 次序恢复 Map 序）；`requestOpenPump` 同模式内部缝 | no-conflict | 设计 §7.1 修复后逐步 `:198`；HEAD `peer-namespace.ts:83–88` | — |
| 17 | ADR 0032：peer 侧不拆分；OPEN 准入管线（含并发 OPEN 上界）为 edge 规范职责；A4.3 水位原值保留；公共工厂 append-only | `0032:4/:22/:79/:110–112` | Hub 侧零 diff；`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 不动；L4 `makeNoSinkHub` 以公共 `createHubReplicationEdge` 原样装配（宿主侧 facade，非 mock），不改工厂 | no-conflict | 设计 §15 DENY、§8.0 facade；`src/index.ts:13/:53/:87` 公共导出 | — |
| 18 | ADR 0012 limits 纪律 / ADR 0023 冻结 / ADR 0013·0022 / ADR 0019·0027·0028 | — | 零交集 | **不适用** | 设计 §15 DENY（`types/defaults/validate/plugin` 不动）；无 chunked / VFSL / readData 改动 | — |
| 19 | **`docs/AGENTS.md:10`「Amend or supersede prior decisions explicitly instead of silently contradicting them」** | `docs/AGENTS.md:10` | HEAD 存在 #478 遗留的静默矛盾（ADR `:97`/`:88` ⑥ ≠ 代码，混合 ≤ 窗口）；设计选择**修代码**回归规范而非修订 ADR 迁就实现（方案 D 否决）；修复后矛盾消失，无 ADR≠代码窗口 | **implements-existing-decision**（消除静默矛盾的合规路径） | 设计 §7.2 D 行 `:207`、§11 第一行、§6 `:142`；§2.3 | 实现后确认 ADR/协议零 diff 且 L7 绿（§10 (a)） |
| 20 | **`docs/AGENTS.md:13`「When code behavior changes, update every normative document whose stated contract changed」** | `docs/AGENTS.md:13` | 判定「所述契约未变」（变的是代码向契约靠拢）⇒ ADR 0036 / 协议 / 包 AGENTS / README / CONTEXT 无更新义务；**需改**的只有代码内注释（`:802–804` 原注释把 D1 行为写成设计意图，修复后为假；`:812–824` 登记 `only` 语义） | no-conflict（判定成立） | 设计 §11 表、§7.4；ADR `:97` 已含修复后语义；protocol `:178` 对 ≤ 窗口次序无陈述 | 实现后核对注释与代码一致（§10 (e)） |
| 21 | Issue #479 body：AC-1–AC-9；「若发现 #478 的实现偏离 ADR 0036 … 在本票 PR 中记录并修复，不得以改测试预期的方式掩盖」 | Issue `:19/:23–31` | D1 在本票代码修复（Owner 明示路径）；L7 红线不得改断言；§2 逐条映射 AC-1–AC-9；AC-6 括注「`d→t` 整体前移」按 ADR `:101` 限定到 > 窗口（L8），≤ 窗口由 L7 断言**无**前移 | **implements-existing-decision** | 设计 §2、§7.2 D、§8.7/§8.8、§10.1 门 4 处置 | — |
| 22 | #478 SA8 设计期 R1/R2（修订段 `:93–103` 为规范文本）与实现期复查项 (f)「⑥(c) 硬断言在实现后仍绿」 | `task_478_sa8_conflict_gate*.md` | 设计把 (f) 纳入门 3；本报告在 §10 继续承接 (f) | implements-existing-decision（既有义务承接） | 设计 §6 第二行、§9 步骤 7、§10.1 门 3 | 实现后复核（§10 (d)） |
| 23 | #478 SA8 冻结面（wire / 公共事件面 / 公共 API / Hub 侧 / `MAX_CONCURRENT_OPEN_ADMISSIONS` / 配置面） | `task_478_sa8_conflict_gate_impl.md` §5 | 设计 §15 DENY 全覆盖 | no-conflict | 设计 §6 第四行、§18.1 #3 | 实现后复核（§10 (c)） |

裁决分布：**0 hard-conflict；0 evolution-required；9 implements-existing-decision（#1/#3/#4/#5/#7/#19/#21/#22 + #1 的 D1 核心）；13 no-conflict；1 不适用（#18，含 0013/0022/0019/0027/0028/0012/0023 显式判定）。**

### 3.1 关键交叉核验一：D1 修复 = 「实现回归规范」而非「规范变更」（判定 1）

- ADR `:97` 规范文本：「**≤ 窗口**时保留实施前 `openActiveTargets` 的单遍「投影一个、启动一个」顺序（`startOpen()` 仍经连接层泵唯一门，窗口、派生在途计数、释放单点、FIFO 与守卫全部不变）」。
- 实施前 `openActiveTargets`（`git show 1fa4380` 删除行）：Map 序单遍，`disconnected|failed → setState('targeted'); startOpen()`——每轮**只启动当前 controller**。
- 修复后代码（设计 §7.1 伪码）：Map 序单遍，投影后 `pumpOpens(controller)`——候选集 `[only]`，守卫/窗口/过滤/`startOpen()` 四要素与全 Map 形态同一段代码。逐要素对照：单遍 ✓、投影一个 ✓、启动一个 ✓、`startOpen()` 经泵唯一门 ✓、窗口（`countOpening()` 每轮派生）✓、释放单点（`:2230`/`:157` 零改）✓、FIFO（Map 序恢复）✓、守卫（首行零改）✓。
- 结论：修复后代码是 ADR `:97` 的**逐字实现**；现状 HEAD 才是偏离。设计 §11「ADR 0036 不需改」成立；**无需 ADR 修订、无需 supersede、无需新 ADR**。若反向选择「修 ADR 登记以容纳偏离」（设计 §7.2 方案 D），将是 `evolution-required`（削弱 ADR `:88` ⑥ 硬门、与 `:101`「硬门 > 描述性登记」相反、违反 Issue「不得以改测试预期掩盖」），设计已正确否决。

### 3.2 关键交叉核验二：修复的Behavior影响面仅限「≤ 窗口 + 混合 d/t」一类场景（判定 2 的结构性依据）

| ready 时 Map 形态 | 分支 | 修复前序列 | 修复后序列 | 是否变化 |
|---|---|---|---|---|
| 全 `targeted`（fresh connect，⑥(a)） | ≤ | 首轮全 Map 泵一次开 n 个：`[ns1 t>o, ns2 t>o, …]` | 逐个 `pumpOpens(c)`：`[ns1 t>o, ns2 t>o, …]` | 否 |
| 全 `disconnected`（≤ 窗口重连，⑥(c)） | ≤ | 每轮全 Map 泵只命中当前者：`[ns1 d>t, ns1 t>o, ns2 d>t, …]` | 同 | 否 |
| **混合 `d + t`** | ≤ | `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]`（**D1**） | `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]` | **是（恢复基线）** |
| 任意 | > | 两阶段（`:792–799` 零改） | 同 | 否 |
| ready 态 `addTarget`（触发点 2） | — | `:311` 全 Map 泵 | 同 | 否 |
| 释放补位（触发点 3） | — | `:157` 全 Map 泵 | 同 | 否 |

公共分母：`startOpen()` 调用点、`armTimer('open')`、`setState` 释放通知、`countOpening()`、守卫、三触发点位置——全部零改动（设计 §14 调用方影响矩阵逐行核实）。

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| （无） | — | — | — |

本设计不覆盖、不收窄、不修订任何决策文本。#478 SA8 设计期裁定的 D4-1 收窄（ADR `:93–103`）已随 PR #480 生效，本设计是其**兑现**而非再修订。SA6 §18-4「若不修，必须 ADR 修订登记」是针对「不修」分支的义务；设计选择修，故不触发。

非 override 来源：Issue body（需求源，Owner 要求「记录并修复」= 要求代码回归 ADR，非覆盖 ADR）；SA6 契约（`wiki/raw/` 证据）；「无既有测试覆盖」（设计未以此为豁免，§18.1 #2 仅用于预测零翻转）。

## 5. Frozen surfaces

| Surface | Must remain unchanged | Evidence | Actual result（设计） |
|---|---|---|---|
| wire 帧/字段/opcode/sequence | 不变 | ADR 0036 `:5/:71/:90/:103`；protocol §3 | 不变（OPEN 出站点 `peer-namespace.ts:410` 零改；`frame-io`/协议包 DENY） |
| observer 事件型/字段/错误码/状态/状态边 | 不变 | ADR 0036 `:71`；protocol §16 `:532–546` | 不变（`observer.ts` DENY；修复只改既有边 `targeted → opening` 的跨 controller **相对次序**） |
| `channel-state-changed` 既有金标（15 文件，含 #478 26 it ⑥(a)(b)(c)） | 零翻转 | ADR 0036 `:88` ⑥；Issue AC-6；#478 SA8 复查项 (f) | 设计预测零翻转（唯一 `disconnected>targeted` 金标为全 disconnected 场景）；门 3/4 红线 |
| protocol §7.1 / §16 / §17 / §24.5 | 零 diff | ADR 0036 `:84/:97`；本审 §3 #12–14 | 零 diff（DENY） |
| ADR 0036 全文（含 `:93–103`） | 零 diff | 本审 §3.1 | 零 diff（DENY；「不需改」判定成立） |
| Hub 侧行为、`MAX_CONCURRENT_OPEN_ADMISSIONS = 4`、1008 语义 | 不变 | ADR 0036 `:35`；ADR 0032 A4.3 `:79` | 不变（`hub-*.ts` DENY；L1/L4 用真实 edge 工厂） |
| ADR 0032 决策 1–5、附录 A1–A4；公共工厂签名 | 不修改 / append-only | ADR 0032 `:110–112` | 不触碰（L4 facade 以公共签名原样装配） |
| `src/index.ts` / `src/testing.ts` 导出面 | 零新导出 | 包 AGENTS `:24`；ADR 0032 `:112` | 零改动（`pumpOpens(only?)` 为类私有方法） |
| `PeerNamespaceHost` facet（`requestOpenPump`）、`peer-namespace.ts` 全部 | 不变（内部接口不进公共面） | ADR 0036 `:45` | 零 diff（DENY） |
| `startOpen()` 唯一调用点 / `armTimer('open')` 唯一武装点 / `this.state` 唯一写点 | 各恰一处 | ADR 0036 D2/D3；AGENTS `:15` | 保持（`:831` / `:352` / `:2213`） |
| 配置键族（`ReplicationLimits` / `DEFAULT_REPLICATION_LIMITS` 冻结 / `LIMIT_KEYS`） | 不变 | ADR 0036 `:31/:33/:85`；ADR 0023 `:18` | 零 diff（DENY） |
| `CONTEXT.md:182–183` | 不重复、不回退 | ADR 0036 `:87` | 零 diff |
| `ws-replication-issue478-open-window.test.ts` | 禁改 | Issue「不得以改测试预期掩盖」；#478 SA8 (f) | DENY |

## 6. Evolution requirements

**无。** 本设计不产生 `evolution-required` 项：唯一的语义面变化是「代码向 ADR `:97` 已写明的语义回归」，不是契约变更。按 skill 规则，`evolution-required` 的修订计划七要素（修订文件/新旧语义/兼容与迁移/失败语义/版本/验证/冻结面）不适用；设计 §11 的「文档同步判定」逐项成立：

| 文档 | 设计判定 | SA8 核对 |
|---|---|---|
| ADR 0036 | 不需改 | ✓ 修订段 `:97–101` 已精确描述修复后语义；修 ADR 反而会制造 ADR≠硬门的弱化 |
| protocol §7.1/§17/§24.5 | 不需改 | ✓ `:178` 只规范上界/排队/补位/零 timer，对 ≤ 窗口跨 controller 次序无陈述；wire 零变化 |
| `packages/ws-replication/AGENTS.md:15` | 不需改 | ✓ 「FIFO = `addTarget` order」修复后更加成立（D1 即对该句的违反） |
| README / CONTEXT | 不需改 | ✓ 高层描述不受影响 |
| 代码注释 `:802–804` / `:812–824` | 需改（随生产改动） | ✓ 必要：原注释把 D1 行为写成设计意图，修复后为假（`docs/AGENTS.md:13`「措辞不得预造实现行为」的反向亦然——注释不得描述已不存在的行为） |

## 7. Hard conflicts

无。

## 8. Required actions

**无必须修改项。** 以下为非阻塞观察（供 SA1/SA4/Controller 参考，不构成裁定）：

- **O1（历史证据更正，已在 §2.3 登记）**：`task_478_sa8_conflict_gate_impl.md` §3.1 的 ≤ 窗口逐字等价论证在「Map 中当前 controller 之后已存在 `targeted`」时不成立；其「⑥(c) 硬断言存在」的结论仅覆盖全 disconnected 场景。建议 Controller 在 #479 PR 描述中如实登记「#478 实现期 SA8 等价论证的覆盖缺口由 #479 SA6 P1 发现并修复」，避免后续引用 #478 实现期报告 §3.1 作为 ≤ 窗口混合场景的正确性依据。
- **O2（Issue 措辞）**：Issue AC-6 括注「`disconnected → targeted` 边沿整体前移到首个 `targeted → opening` 之前」沿用 ADR `:89` 修订前措辞；按 ADR `:101` 该前移**仅适用于 > 窗口**。设计正确把它限定到 L8 并以 L7 断言 ≤ 窗口**无**前移。PR 描述/AC 勾选时不应宣称 ≤ 窗口重连存在 `d→t` 前移。
- **O3（可选，非义务）**：仓库存在 ADR 0032 `:114`「落地注记（只登记落点，不修改决策）」的体例先例；若 Owner 希望在 ADR 0036 留下「#479 D1 实施缺陷与修复」的可追溯记录，可 append-only 追加一段实施注记。按 `docs/AGENTS.md:10/:13` 这**不是义务**（规范文本未变、修复后无矛盾）；设计选择「PR 描述为记录载体」合规。SA8 不替 SA1/Owner 作此选择。
- **O4（断言口径，SA4 范围）**：L1 断言 4 的「精确串」依赖内存 transport 的微任务交错；ADR/协议登记的是「释放 → 同步补位 + FIFO」，不是逐条交错串。设计已预留唯一退化（序关系断言，须注释登记实测串、保留「释放→补位」敏感性）——这是冲突安全的形态，不得退化为失去敏感性的断言。L3 的 `pending()` 相等断言使用 `@nomicore/namespace-registry` 显式 testing surface（AGENTS `:16/:24`），非源码 grep、非新缝；L4 `makeNoSinkHub` 以公共工厂原样装配，非 mock 被测对象（被测对象 = peer 窗口）。均不构成冲突。
- **O5（评审项）**：设计 §18.3 以 `grep -c "controller.startOpen()" peer-connection.ts === 1` 作为评审核对（非测试断言）——与 AGENTS `:15`「零源码 grep」测试纪律不冲突（它不是测试）。

### 8.1 对总控五问的逐条裁定

| # | 问题 | 裁定 | 依据 |
|---|---|---|---|
| 1 | D1 修复（`pumpOpens(only?)` + ≤ 窗口逐 controller 启动）是否与 ADR 0036 决策 4 修订段一致；是否「实现回归规范」而非「规范变更」；若成立是否「无需 ADR 修订」 | **一致；是实现回归规范；无需 ADR 修订。** ADR `:97` 文本逐要素对应修复后代码（§3.1）；HEAD 为偏离方。不产生 evolution-required；不需 supersede/新 ADR。方案 D（修 ADR 容纳偏离）被设计正确否决 | ADR `:97/:99/:101`；HEAD `:801–809`；`git show 1fa4380`；设计 §7.1/§7.2/§11 |
| 2 | 是否触碰 wire / 公共 API / 公共事件面 / Hub 侧行为（决策 6 零变化）；`startOpen()` 唯一调用点、派生在途计数、释放单点、泵守卫、三触发点是否保持 | **全部保持。** `pumpOpens` 为类私有方法，签名 `() → (only?)`；`index.ts`/`testing.ts` 零出现；Hub 文件/observer/wire DENY；`:831`/`:836–842`/`:2230`+`:157`/`:826`/`:535`+`:311`+`:157` 零改动；方案 C（第二 `startOpen()` 调用点）否决 | 设计 §7.1–§7.3、§14、§15；源码 grep（§2.1） |
| 3 | 设计对 ADR 的引用是否准确（不把描述性登记当规范要求，不以「无测试覆盖」豁免偏差） | **准确。** `:97/:99/:101/:88/:89/:63–65/:39` 引文逐字核实；优先级「⑥ 硬门 > `:89` 描述性登记」与 ADR `:101` 一致；L8（> 窗口两阶段）以 D4-1 `:51` 为规范依据、`:89` 为其描述；L7 以 `:97` 为依据。「无测试覆盖」只用于预测零翻转，未用于豁免 | §2.2、§3 #3/#4/#8/#21 |
| 4 | L1–L8 是否引入与协议/ADR 冲突的断言口径 | **无。** L7 在 ≤ 窗口场景期待**单遍交错**（非两阶段）；L8a/L8b 仅在 > 窗口期待两阶段；L2 FIFO（D4 `:52`）；L3 零 timer（D2 `:39`、protocol `:178`）；L4 不新增超时（D5 `:65`）；L5/L6 释放边（D3 `:45`、protocol §16）；L1 FIFO 补位（D4 `:53`、protocol `:178`）。L1 精确串有冲突安全的退化预留（O4） | §3 #5–#15；设计 §8 |
| 5 | 是否存在需要 supersede / 新增 ADR 的语义变更；verdict | **不存在。** 0 hard-conflict、0 evolution-required；verdict = **clear** | §3–§7 |

## 9. Verdict

**`clear`** —— 0 hard-conflict；0 evolution-required；D1 修复是对 ADR 0036 修订段 `:97`（≤ 窗口单遍「投影一个、启动一个」）与 `:88` ⑥ 硬门的 **implements-existing-decision**（消除 #478 遗留的 ADR≠代码静默矛盾），决策 1–3、5–6、> 窗口两阶段、`startOpen()` 唯一门、派生计数、释放单点、守卫、三触发点、wire / 公共面 / Hub 侧全部零变化；L1–L8 断言口径均以 ADR/协议已登记语义为依据，未把描述性登记升格为规范、未以「无测试覆盖」豁免偏差；ADR / 协议 / 包 AGENTS / CONTEXT「不需改」判定成立，**无需 ADR 修订**。**可进入实现**，无需停、无需 Owner 另裁。

## 10. requiresConflictRecheck

**`true`。** 改动落在 ADR 0036 决策 4 ≤ 窗口分支（生命周期可观察面的相对次序），且承接 #478 SA8 复查项 (f)。实现后核对项：

- (a) ADR 0036（含 `:93–103`）、protocol §7.1/§16/§17/§24.5、包 AGENTS.md、CONTEXT.md **零 diff**；ADR `:97` ↔ 代码（`openActiveTargets` ≤ 分支 + `pumpOpens(only?)`）↔ L7 断言三方一致；L7 修复前红（diff = 纯 D1 顺序差）、修复后绿；
- (b) 机制不变量：`startOpen()` 调用点仍唯一（`peer-connection.ts` `:831`）；`armTimer('open')` 唯一（`peer-namespace.ts:352`）；`this.state` 唯一写点（`:2213`）与释放通知（`:2230`）零改；facet `requestOpenPump`（`:157`）零改；`countOpening()` 零改；守卫首行零改；> 窗口分支（`:792–799`）与 `addTarget` 触发点（`:311`）零改；`peer-namespace.ts` 与 `hub-*.ts` 零 diff；
- (c) 冻结面：`src/index.ts` / `src/testing.ts` / `observer.ts` / `types.ts` / `frame-io` / `replication-protocol` 零 diff；`pumpOpens`/`requestOpenPump` 不进公共面；`MAX_CONCURRENT_OPEN_ADMISSIONS` 不动；改动集 = 设计 §15 ALLOW LIST 两文件；
- (d) 测试纪律：#478 测试文件零 diff 且 26/26 仍绿（⑥(a)(b)(c) 硬门，#478 SA8 (f) 承接）；新文件 L7 断言 ≤ 窗口单遍、L8 仅对 > 窗口断言两阶段；零 `skip/only/todo`、零源码 grep、零 mock 被测对象；L1 若采用退化路径，须保留「释放→补位」敏感性并注释登记；
- (e) 代码注释 `:802–804` / `:812–824` 与修复后代码一致（不再把 D1 行为描述为设计意图；`docs/AGENTS.md:13`）；
- (f) 15 个 `channel-state-changed` 文件零翻转；若出现翻转且仅限 > 窗口 `d→t` 前移 → 按 ADR `:89/:101` 登记并回设计，否则回设计。
