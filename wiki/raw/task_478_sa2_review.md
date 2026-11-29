# Issue #478 SA2 设计评审 — Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`（design-review，iteration 0）

- 评审者：SA2（Wallfacer，reviewGroup `rg-478-design-iter0` 成员 A）
- 评审对象：`wiki/raw/task_478_sa1_design.md`（613 行）
- 需求源：`wiki/raw/task_issue-478.md`（Issue body，0 评论）；上游契约 `wiki/raw/task_478_sa6_acceptance_contract.md`
- 规范源：`docs/adr/0036-peer-open-in-flight-window.md`、`docs/protocols/instance-replication-v1.md`、`packages/ws-replication/AGENTS.md`、`docs/AGENTS.md`
- 基线：worktree `HEAD = d75bfff`（= PR #477 spec 分支头）；本文件全部 `file:line` 均在 `d75bfff` 上用 read/grep 逐条复核（未运行测试、未改任何生产/测试/设计文件）
- 独立性：本轮未读取同组 SA8 产物 `wiki/raw/task_478_sa8_conflict_gate.md`，全部判定仅基于设计、Issue、契约、规范与源码

---

## 1. Reviewed inputs

| 输入 | 状态 | 用途 |
| --- | --- | --- |
| `wiki/raw/task_478_sa1_design.md` | 已读（全文 613 行） | 评审对象 |
| `wiki/raw/task_issue-478.md` | 已读 | Owner 要求（14 checkbox） |
| `wiki/raw/task_478_sa6_acceptance_contract.md` | 已读（全文 651 行） | 验收契约 / O1–O11 |
| `docs/adr/0036-peer-open-in-flight-window.md` | 已读 | 规范性设计（决策 1–6、后果节） |
| `docs/protocols/instance-replication-v1.md` §7.1/§15.1/§16/§17/§18/§24.5 | 已读 | 协议落点核验 |
| `packages/ws-replication/AGENTS.md`、`docs/AGENTS.md` | 已读 | 包边界与验证门、ADR 修订纪律 |
| 源码（`peer-connection.ts`、`peer-namespace.ts`、`types.ts`、`defaults.ts`、`validate.ts`、`plugin.ts`、`hub-edge-host.ts`、`hub-connection.ts`、`hub-session-host.ts`、`hub-namespace.ts`、`observer.ts`、`index.ts`） | 已读相关段 | 设计锚点复核 |
| 测试缝（`driver.ts`、`harness.ts`、`issue424-sharded-hub.ts`、issue421/issue450/issue299/issue254/auth-lifecycle-red/issue448/observer-red/issue418 既有用例） | 已读相关段 | 测试设计可执行性核验 |
| SA8 产物 | 无 conflict report / relevant-decisions；`task_478_sa8_conflict_gate.md` 为同组并行产物，**未读取** | — |

---

## 2. Verdict

**`approve`**（无 BLOCKER / MAJOR）。

设计在 `d75bfff` 上可安全实施：机制落点（`setState` 唯一写点 → 宿主 facet → 连接层 FIFO 泵）、O1 hybrid 裁定、配置键族纪律、三触发点与守卫、测试红灯/绿灯口径均经源码逐行核实成立；未引入 Issue 明令禁止的事件型/字段/错误码/状态边/wire/Hub 侧行为/≤4 行为变化。发现 **9 项 MINOR**（M1–M9，文本精确化或测试步骤定序，均不阻断实施）与 **5 项非阻塞观察**（N1–N5，建议登记为 follow-up/实现期评审项）。`requiresConflictRecheck = true` 维持（ADR 0036 决策 4 收窄、协议 §7.1 规范性新增、公共配置面 append-only、新内部 facet）——与本评审无新增冲突风险。

---

## 3. 逐项判定（dispatch 1–7）

| # | 审查项 | 判定 | 关键证据 |
| --- | --- | --- | --- |
| 1 | **O1 hybrid 裁定** | ✅ 成立 | 缺省窗口 4 下「≤ 窗口」⟺「≤4 target」；单遍分支逐 controller `d→t, t→o` 交错与 HEAD `peer-connection.ts:767–776` 逐字同（§7.5 等价性论证经复核成立：`c_i` 之前的 `active∧targeted` 必已入 `pumpable` 并处理为 `opening`，泵自 Map 头扫描必命中 `c_i`，且 `count=i−1<\|pumpable\|≤window`）；> 窗口走 ADR 两阶段，决策 4 意图不变。分支输入 `pumpable`（`active ∧ state∈{targeted,disconnected,failed}`）在 `openActiveTargets()` 入口一次快照求值、同同步段内完成分支，无 TOCTOU；比契约 §5.4 的 `activeCount` 更精确（排除 `closed/conflicted` 活跃控制器，与 HEAD 跳过语义一致）。「3 target 中 1 个 queued」只在 `window<\|targets\|` 出现 ⟺ 走两阶段分支，由 C3（window=2, 5 target）与 ⑧(N=2) 覆盖；ready 态满窗 `addTarget` 的 queued 形态由触发点 2 + C4 覆盖。**缺陷**：§4 表对 Issue checkbox #4「先把全部…再泵」的收窄未显式登记（M8） |
| 2 | **在途口径与释放单点** | ✅ 自洽；文本需修正 | `this.state` 唯一写点 `peer-namespace.ts:2216`（grep 全 src：`this.state =` 仅此一处；`(controller\|existing\|c).state =` 零匹配）；`controllers` Map 无 `delete/clear`（仅 `:304 set`）——派生计数不会被「删 Map 不迁状态」绕过；连接层全部强制投影（`onConnectionLost :1247–1270`/`onConnectionQuiesce :1277–1288`/`onConnectionFatal :1291–1307`/`onConnectionStopped :1310–1321`）经 `setState`；构造期初值 `'targeted'`（:140）非 `opening`。7 出口 + 本地 open 失败/`onCloseRequest :1046`/`onResyncReceived :723`/`onIdentityChanged :1105`/`session-open-failed :487` 全部经 `setState`，同态早退 `:2214` 保证恰一次。**重入**：泵内 `startOpen` 同步前缀（`:343–350`）只进入 `opening`、不触发通知，泵自身不递归；**但** `dispatchReplicationObserver` 是同步调用（`observer.ts:36–46`），observer 回调内同步调 `addTarget`/`removeTarget`/`stop` 等公共 API 可形成**同 tick 嵌套泵**——窗口不变量由「每轮重新派生 `countOpening()` + Map 快照迭代」保持（设计 §7.4-2/§9 已以此为兜底），仅 §7.4-2「当前不可达」的措辞不准确（M1） |
| 3 | **公共面风险（必填成员）** | ✅ 体例一致，非破坏性（对 `Partial` 入口）；矩阵需补一行 | `ReplicationLimits` 现有 16 成员**全部必填 `readonly`**（`types.ts:23–58`），可选+Resolved 必填的体例只存在于 `ReplicationTimeouts`（`types.ts:70/:72/:77` 可选 → `ResolvedTimeouts` 非空扩展）；#243/#244/#295 共 5 个 limits 新键全部按「必填 + 金标机械补键」落地（`FROZEN_LIMITS :174–191`、issue299 `expectedLimitKeys :204–226`、observer-red literal `:799–811` 即其历史产物）。ADR 0036 决策 1「沿用该族全部纪律」与 Issue #1「按 limits 键族纪律」均指向必填；改为可选将使 limits 接口出现 15 必填 + 1 可选的异构体、`ResolvedLimits`（`:1009` 空扩展）需改非空、`validateLimits(limits: ReplicationLimits)` 需改签名——**不应改可选**。破坏面：全部宿主入口为 `Readonly<Partial<ReplicationLimits>>`（`types.ts:151/:195`、`plugin.ts:103–163`、`apps/yjs-server/src/config.ts:49`）→ 零破坏；唯一全量必填公共类型 = `HubSessionHostConfig.limits: ResolvedLimits`（`hub-session-host.ts:47`，`createHubAsyncSessionHost` 同配置 `hub-session-async-host.ts:322`，经 `index.ts:94–102` 导出）——手写全量字面量的宿主为编译期 append-only 变化，与先例同性质；仓内宿主经 `...DEFAULT_REPLICATION_LIMITS` 展开（`apps/yjs-server/src/index.ts:157–158`）零影响。设计 §12「宿主…无」应改为显式登记该面（M6） |
| 4 | **FIFO 泵** | ✅ 触发点穷尽；交互无重复 OPEN / 双 startOpen / stranded | ready 唯一入口 `setState('ready') :487` → `openActiveTargets :530`（触发点 1）；ready 态新 controller `:305–306`（触发点 2）；释放通知（触发点 3）。其余迁入 ready 的路径不存在；`addTarget` 既有 controller 分支 `:285–302` 走 `requestRebuild`/合流，无需泵。守卫 `connState==='ready' && !goawayActive`：全部连接级收口先迁态再投影（`:1048→:1049–1051`、`:1091→:1094–1096`、`:1018→:1027–1029`、`:268→:274`、`:623→:653–654`、`:937→:938`）✓。`requestConnectionRecovery`（open 超时）：`finalize → setState('failed') → 通知泵 → 下一排队者 startOpen（武装 timer）→ requestConnectionRecovery → detachClose（epoch++ `:735`）→ onTemporaryFailure → onConnectionLost 清其 timer`——续体 `isConnectionDead()`/epoch 门（`:355`）⇒ 零 wire、lease 静默回收；同 target 不会双 startOpen（已 `failed→disconnected`，重连后为新 episode）；无 stranded（queued 者 `targeted→disconnected` 为 HEAD 既有边——`connecting` 期 `addTarget` + `dial-failed` 同款）。`onConnectionReady` 删除安全：全仓 `*.ts` 仅定义 `:1324` 与注释 `:2034`，零调用者，类不经 `index.ts` 导出 |
| 5 | **测试设计可执行性** | ✅ 整体可执行；2 处步骤需定序 | 全部用例只用既有缝（`boot :489–607`、`createHub :516–526`、`wrapHubRegistry :212/:518`、`limits :522/:550`（Hub 与 peer 同传）、`peerObserver :554`、`start:false :600`、`waitFor:'none' :603–606`、`advanceMs :618–621`、`injectHub :381–385`、`settle/settleUntil harness:250–268`、`makeHubNamespace :526–562`、`closePeerSide/closeHubSide :639–640`、`makeShardedReplicationFacade :451–492`（`ShardedFacadeOptions :426–434` 不含 limits ⇒ shim 忽略、Hub 上界仍缺省 4，设计 O7 判断正确）、issue421 `makeFactory :250–310`（`limits` 覆盖 `:232/:292`）、issue450 深 import `:52`、issue299 插件桩 `:386–431`、issue254 recorder `:65–76`/代际尺 `:108–133`、auth-lifecycle-red `:294–296`、issue448 `:601`）✓ 零新缝。红灯期望与 SA6 实测一致（⑩：blocked/1008/7 OPEN/7 disconnected；①：10 OPEN；⑧-N=2：键被忽略；⑨：键缺失/静默接受/白名单拒绝；C2：`undefined<=4` 假）。⑧ 拓扑裁定成立：listen 单体无 `pendingOpenCount`（grep 5 文件零命中），edge 第 5 个在途 OPEN 必 1008（`hub-edge-host.ts:315–317`）。open-timeout「恰 1 事件」与 #254 轨道相容：首个 due → finalize → 恢复 → `onConnectionLost :1254 clearAllTimers` 清其余。**缺陷**：C3-removeTarget 行的 `await run.peer.removeTarget(ns1)` 在 ns1 的 Hub gate 保持时会悬挂（M2）；C3 各行未钉 `random/backoff`（M3） |
| 6 | **文件范围与文档落点** | ✅ 无缺项/越界；3 处措辞需精确化 | ALLOW/DENY 与正文一致；协议落点锚全部核实（§7.1 `:161–176`、§17 `:583/:606/:612`、§24.5 `:1139`、§15.1 `:467–520`/§16 `:530–548` 零改动）；`CONTEXT.md:182–183` 已含新键与 ADR 0036 ✓；`packages/replication-protocol/test/codec-issue246-doc-contract.test.ts:288–301` 对 §17 只做 contains 锚（新增键不破）；`harness.ts CONTRACT_LIMITS` 为本地旧形镜像、无平价断言（先例 #243/#244 已登记滞后）。门：包 typecheck + 包内全量 + `git diff --check` 覆盖 Issue #14 ✓；root 门按包 AGENTS.md `:27` 对 lifecycle change 为**必跑**而非「建议」（M7）。ADR 修订形态有先例（ADR 0010 `### issue #254 修订` 等 11 节）且 `docs/AGENTS.md:10/:13` 要求显式修订 → 设计选择优于契约 §6.4「不改 ADR」建议，交 SA8 裁定 |
| 7 | **Issue 禁止项** | ✅ 零违反 | 无新事件型/字段（observer-red `:1225–1232` 白名单不改即绿）、无新错误码/状态/边（`targeted→disconnected` 为 HEAD 既有投影边）、wire 零变化（OPEN 编码点 `peer-namespace.ts:404–410` 不动；≥5 仅批次时序）、Hub 侧零变化（`hub-edge-host.ts` 等全部 DENY；新键经 `:789–791` 仅校验携带）、≤4 行为：≤ 窗口时永不出现 queued 目标 ⇒ 释放通知触发的泵恒为 no-op，事件序/帧序与 HEAD 逐字同 |

---

## 4. 需求覆盖

| Requirement（Issue checkbox） | Design section | Assessment |
| --- | --- | --- |
| #1 新键按 limits 键族纪律（类型/缺省 4/TypeError/白名单/Hub 携带不读/不 clamp） | §7.2、§14.1、§14.4 | ✅ 落点 `types.ts:57` 后、`defaults.ts:34` 后、`validate.ts:158` 后、`plugin.ts:181` 均核实；`validateLimits` 四调用点（`peer-connection.ts:108`、`hub-connection.ts:78`、`hub-edge-host.ts:791`、`plugin.ts:608`）自动覆盖 |
| #2 结构守卫 缺省 ≤ `MAX_CONCURRENT_OPEN_ADMISSIONS` | §14.1 C2 | ✅ 深 import 先例 issue450 `:52` |
| #3 在途派生/门控 `startOpen()`/`from==='opening'` facet/7 出口恰一次 | §7.3、§7.4、§8.1、§14.2 C3 | ✅ 结构性覆盖成立（见 §3 判定 2） |
| #4 FIFO 泵、三触发点、守卫、无显式清零 | §7.4、§7.5、§8.2 | ✅ 机制成立；**「先把全部…再泵」在 ≤ 窗口分支被 O1 收窄，§4 映射表未显式登记**（M8） |
| #5 用例 ⑩ 改前必红/改后必绿 | §14.2 ⑩ | ✅ 红灯面与 SA6 §3.1 一致 |
| #6 用例 ①（10 target，opening ≤4，其余 targeted，同 tick OPEN ≤4） | §14.2 ① | ✅ |
| #7 用例 ②（逐个放行按序泵） | §14.2 ② | ✅ 放行→补位配对（ns1→ns5 … ns6→ns10）核算正确 |
| #8 用例 ⑥ 负控（≤4 逐字不变） | §7.1、§14.2 ⑥(a)(b)(c) | ✅ hybrid 下升级为硬断言；⑥(a) 完整金标需改前采集冻结（M9） |
| #9 用例 ⑧（设 2 → 恰 2；设 10 → 10 全 opening） | §7.6 O3、§14.2 ⑧ | ✅ 拓扑裁定成立 |
| #10 用例 ⑨（TypeError；插件路径） | §14.1 ⑨-a/b/c | ✅ issue299 桩模式可复用 |
| #11 观测面/wire/Hub 零变化 | §10 | ✅ |
| #12 协议 §7.1/§17/§24.5；§15.1/§16 零改动；AGENTS.md 边界行 | §11 | ✅ 落点核实；§7.1 措辞过实现化（M4）、§17 条目归属（M5） |
| #13 测试纪律 | §14.0 | ✅ 零新缝、零 grep（深 import 除外）、零 skip/only/todo |
| #14 包 typecheck + 包内全量；`git diff --check`；不关闭 #476 | §13.1、§15.1-6 | ✅；root 门措辞（M7） |

## 5. Owner评论覆盖

Issue 0 条评论（Host REST 核验，`task_478_dispatch.md:18`）；无额外 Owner 要求。

| Comment ID | Updated at | Design section | Assessment |
| --- | --- | --- | --- |
| （无） | — | — | — |

## 6. 上游事实与SA8约束

| Fact or constraint | Design response | Assessment |
| --- | --- | --- |
| ADR 0036 决策 1（键名/缺省 4/≥1/零 clamp/白名单/Hub 携带不读） | §7.2 | ✅ 逐字落实 |
| 决策 2（门控 `startOpen()`；排队留 `targeted` 不武装 timer） | §7.4 要点 3 | ✅ `armTimer('open')` 仍在 `startOpen` 内（`:346`） |
| 决策 3（派生计数；释放点 = `setState` 离开 `opening`；经 `PeerNamespaceHost` 新成员） | §7.3 | ✅ 顺序「写态 → observer → 通知」与契约 O2 一致 |
| 决策 4「先把全部活跃 `disconnected\|failed` 投影 `targeted` 再泵」（无条件句） | §7.1 收窄为 > 窗口 | ⚠️ 需 SA8 裁定修订形态；设计已登记 `requiresConflictRecheck` 并给出降级路径。**补充**：Issue #478 checkbox #4 括注含同一无条件句，修订段/PR 描述应同时引用（M8） |
| 后果节「事件序登记」（多 target 重连 `d→t` 前移；≤4 仅其后边沿不变） | §7.1 登记范围收窄为 > 窗口 | ⚠️ 同上 |
| 决策 5（缺省 4 无竞速） | §3/§5 | ✅ `pendingOpenCount -= 1` 先于 OPEN_OK 产生（`hub-edge-host.ts:498→:499`、terminal `:570–574` 同步段、no-sink `:486` 零 wire）核实 |
| 决策 6（观测面/wire 零变化） | §10 | ✅ |
| 契约 O1–O11 | §7.6 | ✅ O3/O4/O5/O6/O7/O8/O9/O11 全部采纳且与源码相容 |
| 契约 §6.4「不在本 PR 改 ADR」 | §7.1/§11.4 选择同 PR append-only 修订 | ⚠️ 与 `docs/AGENTS.md:10/:13`（显式修订；代码行为变化必须更新所有契约变化的规范文档）一致，设计裁定优于契约建议；交 SA8 |
| 包 AGENTS.md `:27` 验证门 | §7.6 O10「建议」 | ⚠️ peer OPEN 生命周期属 lifecycle change → root 门为必跑（CI 覆盖），措辞需改（M7） |

---

## 7. 设计内部一致性

| 检查点 | 结果 |
| --- | --- |
| 正文 ↔ 伪代码 ↔ 接口表 ↔ 调用方矩阵 ↔ ALLOW LIST | 一致；`startOpen()` 调用点恰一处（`pumpOpens`）、`onConnectionReady` 删除、`requestOpenPump` 内部 facet 三者在 §7.3/§7.4/§8.1/§12/§13.1互相吻合 |
| 锚点行号 | 抽查 60+ 处全部命中（`peer-connection.ts`/`peer-namespace.ts`/`types.ts`/`defaults.ts`/`validate.ts`/`plugin.ts`/`hub-edge-host.ts`/`driver.ts`/`harness.ts`/协议/ADR） |
| 死引用 / 旧 API | 无 |
| 前后相反 | 无。仅 §2.3 表「fatal / stop → `closed`」不精确：`onConnectionFatal` 经 Quiesce 投影 `disconnected`（`:1287`），只有 `onConnectionStopped` → `closed`（`:1317`）——不影响设计结论 |
| 「只在附录承认但未改正文」 | 无 |

## 8. 状态机与并发攻击

| ID | Initial state | Trigger | Expected behavior | Design gap | Required revision |
| --- | --- | --- | --- | --- | --- |
| SM-1 | ready；window=2；ns1/ns2 `opening`，ns3–5 `targeted` | ns1 OPEN_OK（mode 0） | ns1 `opening→bootstrapping` → 通知泵 → ns3 `targeted→opening` 恰一次；observer 先见释放边沿 | 无（O2 顺序） | — |
| SM-2 | 同上 | ns1 open timer due | finalize → `opening→failed` → 泵启动 ns3（武装 timer）→ 恢复轨道 → 全部 `disconnected`；ns3 续体 epoch 门零 wire；恰 1 个 timeout 事件 | 无（§8.3 与 `:355/:735/:1254` 相符） | — |
| SM-3 | 同上 | observer 在 `opening→bootstrapping` 回调内同步 `addTarget(ns6)` | 嵌套泵：count=1<2 → ns3 opening；回到外层 `setState` 再泵 → 满窗 no-op；FIFO（ns3 先于 ns6）保持 | 机制正确；§7.4-2「同步重入当前不可达」措辞错误 | M1 |
| SM-4 | 同上 | observer 在 `targeted→opening` 回调内同步 `removeTarget(该 ns)` | `opening→closing` → 嵌套泵 → 下一排队者 opening；外层 `startOpen` 继续 `armTimer('open')` 于 `closing` 控制器（HEAD 既有：`addTarget→startOpen` 同样暴露） | 既有隐患，非本设计引入；窗口不变量不受影响 | N5（登记，不修） |
| SM-5 | ready；window=4；ns1–4 live | `addTarget(ns5)` | ns5 `targeted`（Map 尾）、无 timer；任一 ns 离开 `opening`（此处无）→ 直到连接重建或 removeTarget 释放 | 正确（C4） | — |
| SM-6 | ready；满窗 | `removeTarget(queued targeted)` | `targeted→closed`（from≠opening，不通知）；无槽位变化 | 正确 | — |
| SM-7 | ready；满窗 | `removeTarget(opening)` | `clearAllTimers` → `closing` → 通知泵 → 下一排队者 opening → 再发 CLOSE | 正确；**Hub 侧 CLOSE 在 pending 期被缓冲（`hub-edge-host.ts:379–381`），`removeTarget` promise 直到 ns 的 gate 放行或 closeTimeout 才结算** | M2（测试步骤定序） |
| SM-8 | ready；window=2；5 target | `closePeerSide(1006)` | `onTemporaryFailure` 先 `backoff`（`:1048`）再投影（`:1049–1051`）；每次 `opening→disconnected` 通知泵被守卫吸收；重连首 tick OPEN=2 | 正确 | — |
| SM-9 | ready；满窗 | GOAWAY RESTARTING | `goawayActive=true`（`:623`）先于 `quiesceControllersLite`（`:653`）；queued `targeted→disconnected`；drain 窗零新 opening | 正确 | — |
| SM-10 | ready；满窗 | Hub 1008 close | `enterBlocked`：`blocked`（`:1018`）先于投影（`:1027–1029`）；零 stranded `targeted`；`addTarget(existing)` → `requestRebuild` → 重连首 tick ≤ 窗口 | 正确 | — |
| SM-11 | handshaking → ready | `setState('ready')` 的 connection observer 回调内 `addTarget(new)` | 嵌套泵在 `openActiveTargets` 之前开窗（HEAD 同款：`:487→:530` 之间 observer 可 `addTarget→startOpen`） | 与 HEAD 等价 | — |
| SM-12 | ready；window=4；5 target；ns1（Map 头）持续无应答（no-sink） | ns1 open timer 周期性 due | 每次：ns1 failed → 泵启动 ns5 → 恢复重建 → ns5 被投影 disconnected；下一代重复 ⇒ **ns5 永不完成 OPEN**（HEAD/listen 形态下 ns5 在两次重建之间可达 live） | 设计 §15.2/§15.4 未登记该「队头持续不应答 + 整连接恢复 ⇒ 尾部饥饿」放大 | N1（登记为已知放大，另票） |
| SM-13 | ready；mode 1 | OPEN_OK 后本地 `openReplicationSession` 永不结算 | `opening` 持续（`:427` 已清 open timer、`:469` 前无新 timer）→ 槽位永久占用 | 既有隐患（HEAD 即可卡 `opening`），窗口将其放大为队头阻塞 | N2（登记） |

## 9. 错误与恢复攻击

| ID | Failure | Current design behavior | Risk | Required revision |
| --- | --- | --- | --- | --- |
| ER-1 | 新键非法值（0/负/非整数/NaN/Infinity/非 number） | `resolveLimits` spread 后 `positiveSafeInteger` → 构造期 `TypeError`（`validate.ts:24–26`） | 无 | — |
| ER-2 | peer 窗口 > 对端 edge 上界 | 不 clamp；对端 1008 → `blocked`（ADR 决策 1 登记的配置错误）；O7(b) 负控锁定 | 无 | — |
| ER-3 | 本地 `registry.open` 失败 / `replication-disabled` / `session-open-failed` | `finalize('failed', …)` 经 `setState` 释放槽位 → 泵补位 | 无（结构性覆盖） | — |
| ER-4 | Hub no-sink（零 wire 应答） | peer 槽位由 open timer 释放 → 恢复重建（ADR 决策 5） | SM-12 饥饿放大 | N1 |
| ER-5 | 注入 ERROR 后 Hub 真实帧序列撞号 | 设计已规避：注入后不再放行 gate（C3-ERROR） | 无 | — |
| ER-6 | 泵同步前缀异常（`armTimer` 的 timer seam throw）传播进另一控制器的 `finalize` 中段（`setState :1993` 之后、`emitNamespaceFailed/settleCloseMemo/cleanupResources :1997–2003` 之前） | HEAD 无此耦合（`finalize` 内不调 `startOpen`） | 理论性（timer seam 为宿主契约）；异常会跳过事件发射与 close 结算 | N4（实现期评审项：确认 `startOpen` 同步前缀零 throw；不做静默 catch） |
| ER-7 | 漏通知 ⇒ stranded `targeted` | 单写点结构性覆盖 + C3「下一排队者恰一次 / 最终全 live」 | 无 | — |

## 10. 契约影响审查

| API or contract | Missing or weak caller handling | Evidence | Required revision |
| --- | --- | --- | --- |
| `ReplicationLimits`（公共，`index.ts:67`）+1 必填 | 矩阵未列公共**全量必填**消费者 `HubSessionHostConfig.limits: ResolvedLimits`（`hub-session-host.ts:47`；`createHubAsyncSessionHost` 同配置 `hub-session-async-host.ts:322`；经 `index.ts:94–102` 导出）——手写全量字面量宿主编译期破坏（与 #243/#244/#295 同性质、ADR 登记「minor 非 breaking」） | 全仓 grep：无 `: ResolvedLimits = {` 字面量；仓内宿主全部 `Partial`/DEFAULT 展开；SA6 tsc 实测唯一错误 = observer-red `:800` | M6：§12 补一行，注明破坏面/缓解（`...DEFAULT_REPLICATION_LIMITS` 展开）/先例 |
| `apps/yjs-server` 配置文件 allowlist `LIMIT_KEYS`（`config.ts:144–156`） | 不含新键（亦不含 5 个分块族键——#243 起的家族级滞后） | `config.ts:702 validatePartialNumberBlock` 对未知键报 violation | N3：§15.4 登记 follow-up（非本票必要项，与 #243/#244/#295 同口径） |
| `PeerNamespaceHost` +1 必填 facet | 唯一实现者 `peer-connection.ts:136–178`（grep 无其它实现/测试构造） | — | — |
| `PeerNamespaceController.onConnectionReady` 删除 | 零调用者（全仓 `*.ts`） | `:1324`、`:2034` | — |
| `validateLimits` 四调用点 | 自动覆盖 | `:108/:78/:791/:608` | — |
| 插件 `LIMIT_KEYS` | hub/peer config 与 override 共用 `:177–181` | — | — |
| observer 事件面 | 零新增；既有白名单 `observer-red:1225–1232` 不改即绿 | — | — |

## 11. 架构一致性与惯例审查

### 责任归属

| Behavior | Expected owner | Design location | Assessment |
| --- | --- | --- | --- |
| 在途计数 / FIFO 队列 / 泵 | 连接层（持有 controller Map 与连接态） | `PeerConnectionImpl.pumpOpens/countOpening` | ✅ 行为落在拥有生命周期的一方；未复制 controller 状态机 |
| 释放通知 | controller `setState` 单点（事实所有者） | `peer-namespace.ts:2213–2228` 尾部 | ✅ 不新增第二事实源 |
| 门控 | `startOpen()` 调用点收口 | 泵唯一调用 | ✅ |
| 配置键 | `limits` 键族 | `types/defaults/validate/plugin` | ✅ |

### 相似能力对照

| Similar capability | Existing implementation | Proposed design | Consistent or divergent | Reason |
| --- | --- | --- | --- | --- |
| 连接级并发上界（Hub 侧 OPEN 准入） | `MAX_CONCURRENT_OPEN_ADMISSIONS` 模块常数 + `pendingOpenCount` 计数器（`hub-edge-host.ts:211/:289/:324`） | peer 侧派生计数 + 可配置键 | 一致（ADR 决策 3 显式否决计数器；Hub 侧不改） | 两端语义不同：Hub 需在帧到达点计数，peer 可从状态派生 |
| 连接级并发 assembly 槽（issue #244） | `inboundAssemblySlots` Set + `limits.maxConcurrentAssembliesPerConnection`（`peer-connection.ts:101/:157–167`） | 同族键名/校验/白名单纪律 | 一致 | 键族先例 |
| 宿主 facet 通知连接层（issue #254） | `PeerNamespaceHost.requestConnectionRecovery`（`:82`；实现 `peer-connection.ts:154`） | `requestOpenPump` 同体例 | 一致 | 既有内部通知面形态 |
| `limits` 新键落地（#243/#244/#295） | 必填成员 + DEFAULT + `positiveSafeInteger` + `LIMIT_KEYS` + 3 处金标补键 | 同款 | 一致 | 5 键先例 |
| ADR 显式修订 | ADR 0010 `### issue #N 修订` 节 | ADR 0036 `## 修订` + `### issue #478 实施修订` | 一致 | `docs/AGENTS.md:10` |

### 单一事实源

| Fact | Authoritative source | Derived state | Drift risk |
| --- | --- | --- | --- |
| 在途数 | controller `state` 字段 | `countOpening()` 每轮派生 | 无计数器漂移面；但 `state` 为**公共可变字段**（`peer-namespace.ts:140`，非 private/readonly），「唯一写点」靠 grep 纪律而非编译器保障 → N5 |
| 队列序 | `controllers` Map 插入序 | 泵扫描 | 无（无 delete/重插） |
| 连接态 | `connStateValue` | 泵守卫 | 无 |

### 生命周期对称性

| Start or acquire | Stop or release | Failure recovery | Assessment |
| --- | --- | --- | --- |
| `startOpen()` 占槽（+ open timer） | 任一 `setState` 离开 `opening` | 连接收口投影归零；下次 ready 从空窗起步 | ✅ 对称；无独立资源需清理 |
| queued `targeted`（零 timer/零 lease） | `removeTarget(targeted)` 本地 closed；收口投影 disconnected | 重连按 Map 序重排 | ✅ |

### 平行机制检查

| Candidate duplicate | Existing path | Proposed path | Disposition |
| --- | --- | --- | --- |
| 独立 openInFlight 计数器 | 派生计数 | — | 已否决（ADR 决策 3）✅ |
| 第二套 startOpen 入口 | `onConnectionReady` 死代码 | 删除 | ✅ |
| 新测试缝 | `wrapHubRegistry`/`createHub`/`injectHub` | 文件内闭包 gate/shim/recorder | ✅ 零新缝 |
| 宿主侧节流 | — | — | 已否决（ADR）✅ |

## 12. 文件范围审查

| Path or scope issue | Evidence | Required revision |
| --- | --- | --- |
| ALLOW/DENY 与正文一致；无无理由扩张 | §13 | — |
| `docs/protocols/instance-replication-v1.md` §7.1 新句含实现细节（「controller 已置 opening」「本地 Registry open 前置位」「= addTarget 序」「createHubReplicationEdge 装配的 Hub…」） | 协议 §7.1 为 wire/状态契约；§16 用状态名词汇 | M4：收敛到状态级措辞（`opening`/`targeted`），Hub 侧登记保留在 §17/§24.5 |
| §17 新条目追加在「分块传输配置（ADR 0013 配置表为权威）」列表末（`:583` 之后） | `:575–583` 为 ADR 0013 族列表 | M5：作为独立「连接级 OPEN 准入（issue #478 / ADR 0036）」条目置于该列表之外（`:583` 之后、`:585` 段落之前） |
| `apps/yjs-server/src/config.ts` allowlist 不在 ALLOW | 先例滞后 | N3 登记 follow-up |
| root 门措辞 | `packages/ws-replication/AGENTS.md:27` | M7 |

## 13. 验收设计审查

| Requirement or risk | Proposed evidence | Gap | Required revision |
| --- | --- | --- | --- |
| ⑩/①/②/⑧ 红灯 | 改前 HEAD 运行留档 | 无 | — |
| ⑥ 负控 | 与契约 §5.8 基线「逐项相等」 | 契约基线含省略号（`BOOTSTRAP_ACK, SYNC_STEP1, …`），完整 kind 序列与事件序列未在设计中钉死 | M9：改前 HEAD 采集并冻结完整金标（先于实现提交），断言逐项 `toEqual` |
| C3 七出口 | 每出口独立 boot | removeTarget 行 `await run.peer.removeTarget(ns1)` 在 ns1 gate 保持时悬挂（CLOSE 在 Hub pending 期缓冲 `:379–381`，`ensureCloseMemo :1176` 等 CLOSE_OK/closeTimeout） | M2：先同步断言（ns1 closing、ns3 opening），再放行 ns1 gate / `advanceMs(closeTimeoutMs+1)` 后 `await` |
| C3 重连首 tick 断言 | `advanceMs(backoff)` | 未钉 `random:()=>0`/小 backoff；`advanceMs` 只推 peer scheduler（`driver.ts:618–621`） | M3：C3 夹具沿用 ⑩ 的 `random:()=>0, backoff:{baseMs:5,maxMs:20,resetAfterMs:500}`，重连用 `advanceMs(run, 200)` |
| > 窗口两阶段事件序 | ⑩ 仅断言 opening ≤4 与 OPEN 序 | 未锁定「全部 `d→t` 先于首个 `t→o`」——与 ⑥(c) 不对称 | N-建议：⑩ 追加「第 2 代 ready 后前 7 条 channel-state-changed = ns1..ns7 `disconnected→targeted`」 |
| C3-timeout 恰 1 事件 | 与 #254 轨道相容 | 无 | — |
| O7 两负控 | issue421 `makeFactory` 局部复刻；edgeShim 忽略 limits | 无 | — |
| C11 零变化 | 既有冻结测试不改即绿 | 无 | — |
| 类型面 | 包 `tsc -p` | 无 | — |

## 14. Required revisions

无 BLOCKER / MAJOR。以下 MINOR 不阻断 `approve`，建议 SA1 在进入实施前原位吸收（每项均可独立修订，无需额外提问）：

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance |
| --- | --- | --- | --- | --- | --- |
| M1 | MINOR | `observer.ts:36–46`（同步分发）；`peer-connection.ts:281–313/:315–319/:335–339`（公共 API 可在 observer 内同步调用） | §7.4-2「对任何同步重入（当前不可达）」与 §9「泵内不会重入泵」不准确：observer → `addTarget`/`removeTarget` → 嵌套泵是现实路径 | 改述为：「泵自身不递归（`startOpen` 同步前缀只进入 `opening`）；observer 同步回调经公共 API 可形成嵌套泵，窗口不变量由每轮重新派生 + Map 快照保证」；可选追加 C3 变体（observer 内 `removeTarget` 刚 opening 的 ns → 下一排队者恰一次、opening ≤ 窗口） | 设计文本更新；可选用例改前改后绿/红口径明确 |
| M2 | MINOR | `hub-edge-host.ts:379–381`（pending 期帧缓冲）、`peer-namespace.ts:1173–1176`（CLOSE 上线后 `ensureCloseMemo` 等待 CLOSE_OK/closeTimeout） | C3-removeTarget 行操作列「`await run.peer.removeTarget(ns1)`（opening 中）」在 ns1 Hub gate 保持时悬挂至测试超时 | 步骤改为：`const p = run.peer.removeTarget(ns1)`（不 await）→ `settle()` → 断言 ns1 `closing`、ns3 `targeted→opening` 恰一次、OPEN 计数 =2 → `release(ns1)`（或 `advanceMs(closeTimeoutMs+1)`）→ `await p` → 其余放行 → ns2..ns5 live | 用例在改后 HEAD 不超时；红灯仍红在「无排队者」 |
| M3 | MINOR | `driver.ts:618–621`（仅推 peer scheduler）；`peer-connection.ts:1052–1057`（`random()` 决定 backoff delay） | C3 夹具未钉 `random/backoff`；「`advanceMs(backoff)`」不可执行 | C3 各行 `boot` 显式传 `random:()=>0, backoff:{baseMs:5,maxMs:20,resetAfterMs:500}`（同 ⑩）；重连用 `advanceMs(run, 200)`；timeout 行用 `advanceMs(run, openTimeoutMs + 1)` 后再 `advanceMs(run, 200)` | 用例确定性可复现 |
| M4 | MINOR | 协议 §7.1 `:161–176`；§16 `:530–548` | §11.1 新句把 controller/Registry/addTarget/工厂名写入 wire 契约正文 | 收敛为：「Peer 每连接处于 `opening` 的 target 数（§16；`opening` 自本地 open 前置位，为 OPEN 帧在途的保守超集）不得超过 `limits.maxConcurrentOpensPerConnection`（缺省 4，约束 ≥ 1）；超额 target 留在 `targeted` 按到达序等待，任一在途离开 `opening` 即按序补位；排队期不武装 open timer（§18）。」Hub 侧「不读取」登记保留在 §17/§24.5 | 协议文本只含状态级词汇 |
| M5 | MINOR | 协议 §17 `:575–583`（「分块传输配置（ADR 0013 配置表为权威）」列表） | 新条目若追加在 `:583` 之后会落入 ADR 0013 族列表 | 作为独立条目（可加小标题「连接级 OPEN 准入（issue #478 / ADR 0036）」）置于分块列表之外、`:585` 段落之前；校验块一行位置不变 | §17 结构不把新键归入 ADR 0013 配置表 |
| M6 | MINOR | `hub-session-host.ts:47`、`hub-session-async-host.ts:322`、`index.ts:94–102`；`apps/yjs-server/src/index.ts:157–158` | §12「宿主…无（append-only；minor 发布）」漏列公共全量必填类型 `HubSessionHostConfig.limits: ResolvedLimits` | §12 补一行：该类型随 `ResolvedLimits` 新增必填成员对手写全量字面量宿主为编译期 append-only 变化；缓解 = `...DEFAULT_REPLICATION_LIMITS` 展开；先例 #243/#244/#295；仓内宿主零影响 | 矩阵覆盖全部公共 `ResolvedLimits` 消费者 |
| M7 | MINOR | `packages/ws-replication/AGENTS.md:27` | O10 把 root `pnpm typecheck`+`pnpm test` 定为「建议」；peer OPEN 生命周期变化属 lifecycle change | 改为「按包 AGENTS.md `:27` 必跑（本地或 CI），PR 记录结果」 | §7.6 O10 / §15.1-6 措辞 |
| M8 | MINOR | Issue #478 checkbox #4 括注；ADR 0036 `:51`、`:89` | §4 表把 #4 标为完全满足，未登记「先把全部…再泵」在 ≤ 窗口分支被 O1 收窄；修订段/PR 描述只提 ADR | §4 表 #4 行加注「（O1：括注仅 > 窗口分支；≤ 窗口保留 HEAD 单遍以满足 ⑥）」；§11.4 修订段与 PR 描述同时引用 Issue #478 checkbox #4 | SA8/Owner 可见该 Issue 内部取舍 |
| M9 | MINOR | 契约 §5.8 基线含省略号 | ⑥(a)「逐项相等」缺完整金标 | §14.2 ⑥(a) 注明：完整 `peerToHub`/`hubToPeer` kind 序列与 `channel-state-changed` 序列在改前 HEAD 采集并冻结为测试内金标（先于实现提交），断言 `toEqual` | 负控不可被改后行为反向填充 |

## 15. Non-blocking observations

| ID | Observation | Suggested disposition |
| --- | --- | --- |
| N1 | **队头持续不应答 + 整连接恢复 ⇒ 尾部饥饿**：window < n 且 Map 前 w 位中存在持续 no-sink/超时目标时，每次 open timer due → 泵启动尾部目标 → 立即被恢复重建投影 disconnected，尾部目标永不完成 OPEN（HEAD/listen 形态下尾部目标在两次重建间可达 live）。ADR 决策 5 只论证了槽位释放，未登记此放大 | §15.4 与 ADR 修订段登记为已知放大；缓解（Hub 侧排队化 / 恢复轨道改革）另票 |
| N2 | **mode 1 `opening` 无 timer 窗口**：OPEN_OK（mode 1）`:427` 清 open timer，至 `:469` `reconciling` 前无 timer；`tryOpenReplicationSession :475` 返回 false 亦不迁态 → 本地 session open 不结算即永久占槽（HEAD 既有，窗口放大为队头阻塞） | 登记为既有隐患 follow-up（非本票） |
| N3 | `apps/yjs-server` 配置文件 `LIMIT_KEYS`（`config.ts:144–156`）滞后（仍含 `controlReserveBytes`、缺 5 个分块族键）——#243 起的家族级 follow-up | §15.4 登记 |
| N4 | **泵同步前缀异常传播面**：`requestOpenPump()` 在 `finalize` 的 `setState :1993` 之后同步执行，`startOpen` 同步前缀（`armTimer` → timer seam）若 throw 会跳过 `emitNamespaceFailed/settleCloseMemo/cleanupResources :1997–2003`；HEAD 无此耦合。理论性（timer seam 为宿主契约） | 实现期评审项：确认 `startOpen` 同步前缀零 throw；不得以静默 catch 掩盖 |
| N5 | `PeerNamespaceController.state` 为公共可变字段（`:140`），「唯一写点」靠 grep 纪律 | follow-up：改 getter 使不变量编译器可保障（本票不动） |
| N-建议 | ⑩ 追加两阶段事件序断言（与 ⑥(c) 对称锁定 hybrid 分支边界）：第 2 代 ready 后前 7 条 `channel-state-changed` = ns1..ns7 `disconnected→targeted`，随后 ns1..ns4 `targeted→opening` | 测试加固 |

---

## 16. 评审结论

- **Verdict：`approve`**。O1 hybrid、派生在途口径、`setState` 释放单点 + 宿主 facet、三触发点 FIFO 泵与守卫、必填配置键体例、测试红灯/绿灯口径、文件范围与文档落点均成立且与 ADR 0036 / 协议 / 包 AGENTS.md / `docs/AGENTS.md` 一致；未引入 Issue 禁止项。
- `requiresConflictRecheck = true` 维持（ADR 0036 决策 4 收窄的修订形态、协议 §7.1 规范性新增、公共配置面 append-only、新内部 facet）。
- M1–M9 为实施前应原位吸收的精确化项；N1–N5 建议登记为 follow-up / 实现期评审项。
