# Issue #479 SA6 验收契约与诊断 — OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036）

- dispatch：`sa-c3634b0d-6b32-4742-8cde-7ac184281c2d`（mabf-sa6，phase acceptance-contract，iteration 0）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`（= PR #477 `spec/476-peer-open-in-flight-window` head；父实现提交 `1fa4380` 为 #478 tracer bullet，已由 PR #480 合入）
- 任务类型：**Feature / acceptance-contract + 生命周期边诊断**（#478 已交付窗口能力；本票证明生命周期边与集成门，若发现 #478 实现偏离 ADR 0036 则记录并给出最小修复面，不得以改测试预期掩盖）
- 产出边界：本文件只含诊断与验收契约。**未写任何交付测试、未改生产实现**；诊断探针与临时依赖链接均为临时物，收尾已清理（§19）。
- 固定输入：
  - `wiki/raw/task_issue-479.md`（Issue body，9 条 Acceptance criteria；Issue 评论 0 条）
  - `wiki/raw/task_479_dispatch.md`（Host dispatch log：base `c3e1408`、依赖 #478 已合入、0 comments）
  - `docs/adr/0036-peer-open-in-flight-window.md`（决策 1–6 + issue #478 实施修订段）
  - `docs/protocols/instance-replication-v1.md` §7.1/§17/§24.5
  - `packages/ws-replication/AGENTS.md`（ADR 0036 边界行）
  - 上游 #478：`wiki/raw/task_478_sa6_acceptance_contract.md`、`task_478_sa1_design.md`、`task_478_sa4_review.md`、`task_478_sa7_final_verification.md`；实现提交 `1fa4380`
  - 既有窗口测试：`packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（26 个 `it`）

---

## 1. 结论摘要

1. **实现–ADR 对照**：决策 1、2、3、5、6 逐条**无偏差**；决策 4 的「> 窗口两阶段 + 释放泵 + 守卫 + 触发点 2」无偏差，但 **≤ 窗口单遍分支存在 1 处可观察偏差 D1**（混合 `disconnected + targeted` 重连时 OPEN/事件顺序不再是 HEAD 的单遍 Map 序，新加入的 target 抢在更早的 `disconnected` target 之前 opening）。已在 HEAD 3/3 稳定复现、在改前基线 `d75bfff` 3/3 取得对照；最小修复面已定位到 `peer-connection.ts:801–809`（+ `pumpOpens` 增加「只泵当前 controller」形参），交设计阶段裁定/实施。
2. **AC 覆盖矩阵**（9 条）：③ **部分覆盖**（ERROR 为测试注入，非 Hub 拒答）；④ **部分覆盖**（缺口：既有等待者之后的 FIFO 位置、排队期不武装 open timer）；⑤ **已覆盖**（⑩ 7 target / C3-lost 5 target）；no-sink **未覆盖**；removeTarget/失联 **部分覆盖**（缺「恰一次释放 / 无计数漂移」的重放断言）；事件序登记 **已覆盖（回归门：15 个 `channel-state-changed` 文件 / 全包 102 文件 1008 用例全绿）**；real-transport **已覆盖（4 文件 8 用例绿，回归门）**；根 `pnpm typecheck` **已覆盖（本机 14 个 tsc 全 0）**；根 `pnpm test` **已执行（运行 2：491/492 文件、6016/6017 用例过；唯一残余 = pnpm 11 stderr 行为环境项，CI 为权威门）**；测试纪律与 `git diff --check` 待实现阶段执行（当前 `git diff --check` 干净）。
3. **本票验收契约**：定义 8 个新增用例（L1–L8；L7 为 D1 红灯契约）+ 3 组「只回归、不新增」判定；每条含外部行为断言、数值阈值、时序口径、失败判据与可诊断消息面（§7）。
4. **判定**：**approve**。能力缺口与 1 处实现偏差均稳定复现、根因闭合；契约可执行、红灯原因正确（L7 在 HEAD 红于 D1，不依赖 fixture/超时）；负控（既有 26 it、≤4 金标、全包、real-transport、Hub 侧不变）改前改后均绿。

---

## 2. Owner comment mapping

`gh api .../issues/479/comments --paginate` → `[]`（dispatch 已核验，0 条）。Owner 要求全部来自 Issue body 的 9 条 Acceptance criteria；无额外范围/口径要求。本报告 §6 对 9 条逐条映射。

---

## 3. SA8 constraints

本任务无 `task_479_relevant_decisions.md` / `task_479_conflict_report.md`（Host 未提供）。规范性约束来自上游 #478 的 SA8 裁定（`wiki/raw/task_478_sa8_conflict_gate.md` / `_impl.md`，由 SA7 §1 引用）与本票派发边界：

- 允许改：测试、fixture、最小复现脚本、本固定报告；**不得改生产实现**（Host 边界）。
- ADR 0036 是权威规范；其 issue #478 实施修订段（`:93–103`）把决策 4 第 1 条按「可泵 target 数 > 窗口」收窄，并明确 **⑥ 硬门（≤4 逐字不变）优先于描述性事件序登记**。
- wire / 公共事件面 / 公共 API / Hub 侧行为零变化；`maxConcurrentOpensPerConnection` append-only；peer 不 clamp；Hub 携带不读。
- 测试纪律同 #478：外部行为断言、零源码 grep（唯一例外 = 结构守卫深 import `MAX_CONCURRENT_OPEN_ADMISSIONS`）、零 skip/only/todo、零 mock 被测对象、零新生产缝。

---

## 4. Environment and baseline

| 项 | 值 |
| --- | --- |
| Node | `v24.13.0` |
| vitest | `3.2.7` |
| TypeScript | `5.9.3` |
| pnpm | `packageManager` 钉 `10.28.2`；本机 corepack pnpm `11.28.5`（直接 `pnpm` 被版本门拒绝，命令补 `--pm-on-fail=ignore`；CI 为权威门） |
| 依赖 | 本 worktree 初始无 `node_modules`；SA6 为运行诊断建立**临时**软链（根与各包 `node_modules` → 相邻完整安装 `/home/wangjian/nomicore-fix-issue-155/node_modules/.pnpm`，`@nomicore/*` 指回本 worktree 包目录）。收尾已删除（§19） |
| 基线 HEAD | `c3e1408`（含 `1fa4380`）；改前基线 worktree = `.worktrees/sa6-479-base` @ `d75bfff`（临时，已删） |

基线运行（本机，均 exit 0）：

| 运行 | 结果 |
| --- | --- |
| `tsc -p packages/ws-replication/tsconfig.json`（`NODE_OPTIONS=--conditions=nomicore-source`） | 0 错 |
| `vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false` | **26/26 绿** |
| `vitest run packages/ws-replication/test --typecheck.enabled=false` | **102 文件 / 1008 用例全绿**（与 SA7 §7.8 一致） |
| 4 个 real-transport 文件聚焦运行 | **4 文件 / 8 用例全绿** |
| 根 `pnpm --pm-on-fail=ignore run typecheck` | **exit 0**（vfsl→…→ws-replication→apps/yjs-server 共 14 个 `tsc`） |
| 根 `pnpm --pm-on-fail=ignore test`（`vitest run --typecheck`） | 运行 1：**484/493 文件、5995/6024 用例通过**（9 失败 = 8 个 pnpm 版本门环境文件 + 1 个临时 SA6 探针）。运行 2（PATH wrapper + 探针删除 + 依赖补齐）：**491/492 文件、6016/6017 用例通过**；唯一残余 = `vfsl/test/schema-check-cli` 一条 pnpm 11 stderr 回显断言（环境项，与 ws-replication 零交集）。`Type Errors: no errors`；详见 §17.3 |

结论：本票诊断的环境基线成立；#478 交付的 26 个窗口用例与全包/real-transport 均为绿，任何新红灯必须落在目标行为（D1 或缺失能力），不得来自 fixture/超时/入口。

---

## 5. 实现–ADR 逐条对照（deliverable 1）

> 证据锚均为当前 HEAD（`c3e1408`）文件行号；「无偏差」也给出判定依据。

### 5.1 决策 1–6 逐条

| ADR 决策 | 要求 | 实现证据 | 判定 |
| --- | --- | --- | --- |
| **1** 每连接 OPEN 在途窗口，键 `limits.maxConcurrentOpensPerConnection` 缺省 4，键族纪律 | 必填成员 / 缺省 4 / `validateLimits` 正安全整数 / `LIMIT_KEYS` append-only / Hub 校验并携带但不读 / peer 零 clamp / 缺省 ≤ Edge 常数 | `types.ts:58–66`（成员 + doc）；`defaults.ts:36`（`Object.freeze` 内 = 4）；`validate.ts:24–26` helper、`:160` 校验；`plugin.ts:181` `LIMIT_KEYS` 末尾 append；Hub 侧 `hub-edge-host.ts:789–791` 走 `resolveLimits+validateLimits` 携带、`:211` 常数未动、`:315` 仅与常数比较（不读新键）；peer 侧 `peer-connection.ts` 无 `Math.min`/clamp 语句 | **无偏差**。结构守卫测试 C2（`ws-replication-issue478-open-window.test.ts:946–953`）锁步 `DEFAULT ≤ MAX_CONCURRENT_OPEN_ADMISSIONS(4)`；O7(a)/(b) 锁 Hub 不读 / peer 不 clamp |
| **2** 门控 `startOpen()` 本身；排队者留 `targeted`、不武装 open timer | `startOpen()` 只能经泵；`armTimer('open')` 只在 `startOpen` 内；`targeted` 期间零 timer | 全仓 `controller.startOpen()` 调用点唯一 = `peer-connection.ts:831`（泵内）；`peer-namespace.ts:348–352`（early-return + `setState('opening')` + `armTimer('open')`）；`onConnectionReady` 死代码已删除（`packages/` 零引用）；泵只对 `intent==='active' && state==='targeted'` 调 `startOpen`（`peer-connection.ts:829–831`） | **无偏差**。动态侧证 P2：窗口 2 下 5-target（2 opening + 3 targeted）与 2-target（2 opening）的注入 timer `pending()` 相等（均 3 = 2 open timer + 1 reset check），排队 target 零 timer（§14 P2） |
| **3** 在途口径派生自 `state==='opening'`；释放单点 = 离开 `opening` 的唯一迁移点 `setState`；经内部 facet 通知连接层 | 无独立计数器；`this.state` 唯一写点；`from==='opening'` 恰一次通知；facet 不进公共面；覆盖全部出口 | `peer-connection.ts:836–842` `countOpening()`（遍历 `state==='opening'`，全 `src/` 无 `openInFlight` 类字段）；`peer-namespace.ts:146` 初始化 + `:2213` 唯一写点（`this.state = state`）；同态早退 `:2211`；释放通知 `:2230`；facet 声明 `:80–88`、实现 `peer-connection.ts:157`；`src/index.ts`/`src/testing.ts` 无 `PeerNamespaceHost`/`requestOpenPump` 导出 | **无偏差**。出口矩阵见 §5.2 |
| **4** 泵三触发点 / Map 插入序 FIFO / 守卫 `ready ∧ ¬goawayActive` / 离开 ready 不清零 | 触发点恰三处；FIFO = `addTarget` 序；守卫；收口期零新 opening；派生计数随投影归零 | 触发点 1 `peer-connection.ts:535` → `openActiveTargets :783–810`；触发点 2 `addTarget :306–318`（ready 分支 `:308–311`）；触发点 3 `peer-namespace.ts:2230` → facet `peer-connection.ts:157`；守卫 `:826`；FIFO：`controllers.set` 唯一新插入点 `:307`、无 delete/重插，泵快照 `:827`；收口先迁连接态/先置 `goawayActive` 再加锁：`onTemporaryFailure :1113→:1114–1116`、`requestRebuild :1156→:1159–1161`、`enterBlocked :1083→:1092–1094`、`stop :271→:276–277`、GOAWAY `:628→:658–659`；无显式清零（派生） | **决策 4 整体无偏差，但 ≤ 窗口单遍分支存在 1 处 FIFO/事件序偏差 D1**（§5.3）。> 窗口两阶段已由 P1b 动态确认（3×`d→t` 先于首个 `t→o`） |
| **5** 缺省 4 无竞速：Hub 的槽位释放先于应答到达 peer | established：`pendingOpenCount -= 1` 先于 `flushPending→deliverOpen→sink.openNamespace`（OPEN_OK 其后异步）；terminal：先发 ns ERROR 帧、同一同步段再减；no-sink：减 + 零 wire | `hub-edge-host.ts:497–499`（established：set → `-= 1` → `flushPending`）、`:565–575`（terminal：`sendNamespaceReplies` :570 → 同段 `-= 1` :574 → settled）、`:479–488`（no-sink：`-= 1`、零 wire、`onChannelSettled`）；`:211` 常数 4、`:315–317` 第 5 个即 1008；peer 释放后泵（`peer-connection.ts:2230→157`） | **无偏差**。动态侧证 P4：Hub 拒答 → ERROR 出站 → peer 释放 → 下一个 OPEN 被接纳，连接保持 ready、无 1008（4 OPEN / 4 拒答，槽位未累积） |
| **6** 观测面 / wire 零变化 | 无新事件型/字段/错误码/状态/状态边；wire 零变化；Hub 侧零行为变化 | `git show --stat 1fa4380`：`hub-*.ts`、`src/index.ts`、`src/testing.ts`、`replication-protocol/**`、observer/frame-io/error-mapping 等零 diff；C11 测试（`ws-replication-issue478-open-window.test.ts:1519–1599`）冻结 `channel-state-changed` 字段集 / OPEN 字段集 / 帧 kind 集 / 状态集；全包 102 文件绿 | **无偏差** |

### 5.2 本票点名出口矩阵（恰一次释放 / 无漏 / 无重复 / 无漂移 / 排队期不 burn timer）

> 共同结构：`setState` 是 controller 状态唯一写点（`peer-namespace.ts:2213`），同态早退（`:2211`），`from==='opening'` 时恰好一次 `host.requestOpenPump()`（`:2230`）。因此**每个 opening episode 恰一次释放通知**是结构性事实；下表给每个出口的迁移点、连接层守卫吸收点、既有测试证据与判定。

| 出口 | 触发与迁移证据 | 释放通知与连接层处置 | 既有测试证据 | 判定 |
| --- | --- | --- | --- | --- |
| **OPEN_OK** | `onOpenOk` `peer-namespace.ts:420–463`：mode 0 `:433 clearTimer('open')` → `:444 setState('bootstrapping')`；mode 1 `:433` clear → `:458–462` → `openSessionAndStartRound :465–478` → `:475 setState('reconciling')` | `setState :2230` → `pumpOpens`（ready ∧ ¬goaway）按 FIFO 补位 | C3-OPEN_OK（`:1099–1131`）：ns3 `t→o` 恰一次、opening ≤2；①/②/⑩ 全链 | **无偏差**。注意 mode 1 在 session open 完成前保持 `opening`（槽位保守占用、open timer 已清）——既有 HEAD 风险 N2，非本票新增（§9） |
| **ns ERROR** | `onErrorFrame :1114–1138` → `finalize('failed','remote-error') :1134`（或 `:1136`）→ `finalize :1988–1990`（clearAllTimers + `setState('failed')`） | 同左；恰一次；pump 补位 | C3-ERROR（`:1133–1173`）：ns2 `opening→failed`、`namespace-failed{remote-error}` 恰一次、FIFO 队首 ns3 `t→o` 恰一次、opening ≤2。**注：该测试经 `run.injectHub` 注入 ERROR（`:1145–1150`），非 Hub 拒答** | **无偏差（结构）**；AC③ 的「Hub 拒答」口径未覆盖（§6） |
| **open 超时** | `onTimerFired('open') :2381–2412` → `finalize('failed','open-timeout') :2404` → `:1990 setState`；`:2409–2410` target 活跃时 `requestConnectionRecovery` | 同左；随即既有 #254 整连接恢复（detach-close → backoff） | C3-timeout（`:1175–1225`）：恰 1 个 `namespace-failed{open-timeout}`、恰 1 个 `namespace-recovery` 退避、收口后 opening 0、重连首 tick OPEN ≤2 | **无偏差**。O5 已知交互：finalize 同步段泵起下一个 queued target，随即被恢复轨道投影 `disconnected`——合法，不得断言「timeout 后绝无新 opening」 |
| **no-sink 零应答** | Hub：`hub-edge-host.ts:479–488`（resolver `undefined` → `no-sink` 记录 + `pendingOpenCount -= 1` + `onChannelSettled`，**零 wire 应答**）；peer：无帧可收 ⇒ 同 open 超时出口（`onTimerFired :2404`） | 同 open 超时；「不新增超时」（仍是既有 `openTimeoutMs`/`open-timeout`） | **无既有测试**（26 it 未覆盖；`resolveSessionSink:()=>undefined` 在 26 it 中仅出现于 `:1038` 的配置接纳负控） | 实现**结构上无偏差**；动态 P3 证明行为符合 ADR 决策 5（§14）。AC 要求新增测试（L4） |
| **removeTarget → closing** | `removeTarget :1142–1207`：`opening` 分支 `:1167–1191`：`:1172 clearAllTimers` → `:1173 setState('closing')` → 发 CLOSE（seq>0 则 `:1181 armTimer('close')`，否则 `:1187 setState('closed')`——`from==='closing'` 不重复通知） | 释放一次；pump 补位；CLOSE 未上线路径亦只一次 | C3-removeTarget（`:1227–1264`）：ns1 `opening→closing|closed`、ns3 `t→o` 恰一次、其它 target 不阻塞、最终全 live | **无偏差**；「无重复释放 / 无计数漂移」缺重放断言（§6/§8 L5） |
| **连接失联 → disconnected** | `onConnectionLost :1253–1276`（`:1260 clearAllTimers`；closing/failed 分支各自投影；主分支 `:1274 setState('disconnected')`）；连接侧先 `setState('backoff')`（`:1113`）再循环（`:1114–1116`）⇒ pump 守卫吸收 | 每个 opening 恰一次释放；收口期零新 opening；派生计数归零 | C3-lost（`:1266–1298`）：失联后 opening 0、全部 disconnected、backoff 期零新 OPEN、重连首 tick OPEN 2 | **无偏差**；同缺重放断言（L6） |
| **fatal** | `enterBlocked :1072–1095`：`:1083 setState('blocked')` 先于 controller 循环 `:1092–1094`；controller `onConnectionFatal :1297–1313` → `onConnectionQuiesce :1283–1294` → `:1293 setState('disconnected')` | 释放一次；pump 守卫吸收；blocked 后不得再 opening | C3-fatal（`:1331–1357`）：blocked、全部 disconnected、重建首 tick OPEN 2 | **无偏差** |
| **quiesce（GOAWAY）** | `onGoaway :627–661`：`:628 goawayActive = true` → `:658 quiesceControllersLite`；controller `onConnectionQuiesce :1283–1294`：`:1293 setState('disconnected')`（closing 分支 `:1286–1291` 保留 closing，本就不是 opening） | 释放一次 + `!goawayActive` 守卫吸收；drain 窗口零新 opening | C3-GOAWAY（`:1300–1329`）：goaway-received、opening 0、全部 disconnected、drain 窗口零新 OPEN | **无偏差** |
| **stop** | `stop :258–282`：`:271 setState('draining')` 先于 `:276–277 onConnectionStopped` 循环；controller `onConnectionStopped :1316–1327`：`:1320 clearAllTimers`、`:1321 intent='removed'`、`:1323 setState('closed')` | 释放一次；draining 守卫吸收 | C3-stop（`:1359–1372`）：全部 closed、opening 0、连接 stopped | **无偏差** |
| （附加）Hub 发起 CLOSE / identity-changed / 本地 open 失败 | `onCloseRequest :1046–1074`（`:1052 setState('closing')`）；`onIdentityChanged :1102–1112`（finalize conflicted）；`startOpen` 本地失败 `:358/:377/:391/:402`（finalize failed） | 均经 `setState`；恰一次 | 既有 issue254/287 族测试（全包绿） | **无偏差**（结构性，超出本票 9 出口但同点覆盖） |

**汇总判定（§5.2）**：9 个点名出口 + 3 个附加出口**均无漏释放、无重复释放、无计数漂移**；「恰一次」的结构依据 = `state` 唯一写点 + `from==='opening'` 同态早退；「无漂移」的结构依据 = 派生计数（无独立计数器）；「排队期不 burn timer」的结构依据 = `armTimer('open')` 唯一在 `startOpen`（`:352`）+ 泵只启动 `targeted`（`:829–831`），并有 P2 的动态侧证。**唯一实现偏差 D1 不在释放口径，而在 ≤ 窗口单遍分支的投影/启动交错顺序**（下节）。

### 5.3 偏差登记 D1（≤ 窗口混合投影序违反 ADR 修订段的「≤窗口逐字不变」）

- **现象**（HEAD `c3e1408`，3/3 稳定）：窗口 4、4 个活跃 target；连接 backoff 期新增 2 个 target（Map：[ns1 `disconnected`, ns2 `disconnected`, ns3 `targeted`, ns4 `targeted`]）→ 重连成功后第二次 ready 的 channel 边沿为
  `ns1:disconnected>targeted, ns1:targeted>opening, ns3:targeted>opening, ns4:targeted>opening, ns2:disconnected>targeted, ns2:targeted>opening, …`
  即 **ns3/ns4（后加入）先于 ns2（更早）opening**，OPEN 帧顺序 = ns1, ns3, ns4, ns2。
- **改前基线**（`d75bfff`，3/3 稳定）：
  `ns1:d>t, ns1:t>o, ns2:d>t, ns2:t>o, ns3:t>o, ns4:t>o` —— 严格 Map/`addTarget` 序。
- **违反的规范**：ADR 0036 修订段 `docs/adr/0036-peer-open-in-flight-window.md:97–101` 明文「**≤ 窗口时保留实施前 `openActiveTargets` 的单遍「投影一个、启动一个」顺序**（…窗口、派生在途计数、释放单点、FIFO 与守卫全部不变）」；以及 Issue #478 ⑥「≤4 target 的 peer OPEN 帧时序与 `channel-state-changed` 事件序逐字不变」。当前实现注释（`peer-connection.ts:801–809`）也自述保留单遍语义，但实际是「投影一个 → **全 Map 泵**一次」。
- **根因链**：

  | Step | Fact | Evidence | Confidence |
  | --- | --- | --- | --- |
  | 症状 | ≤ 窗口混合 `disconnected + targeted` 重连时 OPEN 帧/事件顺序偏离 HEAD | P1 head 3/3 vs base 3/3（§14） | 高 |
  | 直接故障点 | `openActiveTargets` ≤ 窗口分支每投影一个 controller 后调用**全 Map** `pumpOpens()`；泵会立刻启动 Map 中**已 targeted 的后继者**，早于尚未投影的前序 `disconnected` | `peer-connection.ts:801–809`（`for (…pumpable)` → `setState('targeted')` → `this.pumpOpens()`）、`:825–833`（泵从 Map 头扫描全部 `targeted`） | 高 |
  | 触发条件 | ready 时 controller 集合同时含 `disconnected|failed`（断线投影）与 `targeted`（backoff/disconnected 期 `addTarget` 的新 target），且总数 ≤ 窗口 | `addTarget :306–318`（非 ready 不启动，留 `targeted`）；`onTemporaryFailure :1113–1116`（旧 controller → `disconnected`） | 高 |
  | 最深根因 | ≤ 窗口分支的「单遍」只保留了投影顺序，未保留「投影与启动的一对一交错」——泵粒度是整张 Map 而不是当前 controller | 同上 | 高 |
  | 非原因 | 窗口越界/1008/派生计数/释放单点/守卫失效 | P1 中 4 target 全部 live、零 ERROR/close、opening 峰值 4 | 高 |
- **影响面**：仅可观察顺序（`channel-state-changed` 边沿序列、OPEN 帧相对顺序）在「≤ 窗口 + 混合 d/t 重连」场景变化；无 wire 内容变化、无状态/计数错误、无 1008 风险。现有 15 个 `channel-state-changed` 金标文件全绿（无测试覆盖该混合场景），故不产生既有金标翻转；但按 #479 纪律不得以「无测试覆盖」掩盖。
- **最小修复面**（交设计阶段裁定）：`packages/ws-replication/src/peer-connection.ts`：
  1. `openActiveTargets()` ≤ 窗口分支（`:801–809`）改为「投影一个 → 只启动该 controller」；
  2. `pumpOpens()`（`:825–833`）增加可选「only this controller」形参（或拆出 `pumpOpen(controller)`）：仍经窗口计数/守卫/`intent==='active' && state==='targeted'` 过滤，**不得**直接把 `controller.startOpen()` 暴露成第二调用点；
  3. > 窗口两阶段分支（`:793–799`）与 `addTarget`/释放触发点不变。
  预期可观察结果：D1 场景恢复 HEAD 序 `[ns1 d→t, ns1 t→o, ns2 d→t, ns2 t→o, ns3 t→o, ns4 t→o]`，并保持 ⑥(a)(b)(c)、⑩、C4-1 与全包绿。
- **红线契约**：L7（§7.9）在 HEAD 红、修复后绿；不得以修改断言/删除场景的方式掩盖。

---

## 6. AC 覆盖矩阵（deliverable 2）

> 覆盖判定口径：**已覆盖** = 已有测试对 AC 的全部可观察面有断言且当前绿；**部分覆盖** = 有相关断言但缺关键面（逐项列出）；**未覆盖** = 无行为断言。

| # | Issue #479 Acceptance criteria（逐字压缩） | 判定 | 已有证据（文件/测试/断言） | 缺口（需新增/仅回归） |
| --- | --- | --- | --- | --- |
| 1 | **用例③**：OPEN 被 Hub 以 ns ERROR 拒答 → 槽位释放、下一个排队 target 按序 `startOpen` | **部分覆盖** | `ws-replication-issue478-open-window.test.ts:1133–1173` C3-ERROR：ns2 `opening→failed`、`namespace-failed{remote-error}` 恰一次、FIFO 队首 ns3 `t→o` 恰一次、opening ≤2 | ERROR 由 `run.injectHub` **注入**（`:1145–1150`），不是 Hub 对 OPEN 的真实拒答；无 wire 级 `NAMESPACE_UNAUTHORIZED`/ns ERROR 断言、无「连接保持 ready」。**新增 L1**（§7.2；P4 已证可行） |
| 2 | **用例④**：ready 且窗口满时 `addTarget` → 立即 `targeted`、不发 OPEN、不武装 open timer；任一在途结算后自动打开（FIFO，位于既有等待者之后） | **部分覆盖** | `:1377–1419` C4-1（窗口 4）：满窗 addTarget → `targeted`、OPEN 计数不变、放行 ns1 后新 target `opening` 恰一次、opening ≤4 | 缺 (a)「位于**既有等待者之后**」（C4-1 无既有等待者）；缺 (b)「排队期不武装 open timer」的行为断言。**新增 L2/L3**（§7.3；P6/P2 已证可行） |
| 3 | **用例⑤**：含 ≥5 活跃 target 的连接断线（temporary failure → backoff）重连后，新连接首个 tick OPEN 帧 ≤ 上界，无上一代残留槽位 | **已覆盖** | `:312–405` ⑩（7 active、`closePeerSide(1006)` → `onTemporaryFailure` → backoff → 重连）：连接 ready、零 close/ERROR、首 tick **恰 4** OPEN、states `opening×4 + targeted×3`、`t→o` 序列 ns1..ns7 各一次、`peakOpening ≤4`、最终全 live；`:1266–1298` C3-lost（5 active / 窗口 2）：首 tick **恰 2** OPEN、states 精确 | **无缺口（只回归，不新增）**。①「≤ 上界」由 ⑩/C3-lost 覆盖；「无上一代残留槽位」的可观察强化 = 首 tick opening **恰等于窗口**（若计数器残留则 < 窗口），⑩/C3-lost 已按精确值断言 |
| 4 | **no-sink 路径**：Hub `resolveSessionSink` 返回 `undefined`（零 wire 应答）的 target 在 open 超时后释放槽位并走既有 `NAMESPACE_TIMEOUT` → failed / 恢复性重建轨道；窗口不死锁、不新增超时 | **未覆盖** | 无。既有 no-sink 测试（`ws-replication-issue421-open-admission-pipeline.test.ts`、`ws-replication-issue421-route-key-parity.test.ts:381–…`、`ws-replication-cordis-root-timers.test.ts:401`）均只测 **Hub 侧准入/应答矩阵**，不测 peer 窗口释放；26 it 中 `resolveSessionSink:()=>undefined`（`:1038`）仅配置接纳负控 | **新增 L4**（§7.5；P3 已证行为与可行性） |
| 5 | **`removeTarget` 于 `opening` 期（→`closing`）与连接失联投影（→`disconnected`）均释放/归零，无重复释放与计数漂移** | **部分覆盖** | `:1227–1264` C3-removeTarget：ns1 `opening→closing|closed`、ns3 `t→o` 恰一次、其它不阻塞、最终全 live；`:1266–1298` C3-lost：opening→0、全部 disconnected、backoff 零新 OPEN、重连首 tick 2 | 缺「恰一次释放 / 无重复释放 / 无计数漂移」的**重放型**断言：每 target 每个 opening episode 的 `opening→X` 边恰 1、`t→o` 每次代际恰 1、任一事件后的 opening 计数 ≤ 窗口、第二个等待者在第一次释放后仍 `targeted`。**新增 L5/L6**（§7.6；P6/P4 已证可行的重放面） |
| 6 | **事件序登记核实**：既有断言 `channel-state-changed` 的测试文件全量回归，预期零金标翻转（`disconnected→targeted` 边沿整体前移仅在 > 窗口）；若有翻转按 ADR 登记更新金标并在 PR 注明 | **已覆盖（回归门）** | 15 个既有文件断言 `channel-state-changed`（清单见 §7.7）；除 #478 窗口测试自身外，**零文件断言 `from:'disconnected'`**（ADR 审计一致）；全包 **102 文件 / 1008 用例绿**（§4）⇒ 零金标翻转。> 窗口登记序由 ⑩ 隐式产生（7×`d→t` 先于 `t→o`），但未被显式断言（SA4 F1） | **零翻转已证**；建议（非 AC 硬性）新增 L8 锁定 > 窗口登记序（§7.9）；**新增 L7** 锁定 ≤ 窗口混合场景的 HEAD 序（D1 红灯契约） |
| 7 | 既有 real-transport 测试族全绿（回归门，不要求新增用例） | **已覆盖（回归门）** | 4 文件 / 8 用例全绿：`ws-replication-issue243-real-transport.test.ts`（1）、`ws-replication-issue287-real-transport.test.ts`（1）、`ws-replication-sa7-issue170-real-transport.test.ts`（2）、`ws-replication-sa7-issue171-real-transport.test.ts`（4）；真实 TCP + 真实 timer | **无新增**（§7.7）。注意：该族不覆盖 ≥5 target 窗口场景（SA7 风险登记，属真实网络时序面） |
| 8 | 根 `pnpm typecheck` 与根 `pnpm test` 全绿（生命周期变更硬门） | **已覆盖（门；本机 pnpm 版本门环境项已定位）** | 根 `pnpm --pm-on-fail=ignore run typecheck` → **exit 0**（14 个 `tsc`）；包内全量 102/1008 绿；根 `pnpm test`：运行 1 = 484/493 文件 / 5995/6024 用例过（9 失败 = 8 个 pnpm 版本门环境文件 + 1 个临时探针），运行 2（wrapper + 探针删 + 依赖补齐）= **491/492 文件 / 6016/6017 用例过**，唯一残余 = pnpm 11 stderr 行为环境项；见 §17.3 | **无新增**；实现 PR 必须在标准 `pnpm@10.28.2`/CI 环境复跑并记录；本机 pnpm 版本门见 §18 |
| 9 | 测试纪律同 #478（外部行为断言、零源码 grep、零 skip/only/todo、零 mock 被测对象、零新缝）；`git diff --check` 干净；PR 不关闭 #476 | **待实现阶段执行（契约已定义）** | 既有 26 it 已符合；`git diff --check`（无源码/测试改动，仅 Host-owned untracked wiki 文件）当前干净；PR 尚未创建 | 新增 L1–L8 必须遵守 §7.9/§9；PR 描述用 `Refs #476`/`Part of #476`，不得 `Closes #476` |

**矩阵小结**：已覆盖 3（⑤/⑥/⑦，另 ⑧ 门已执行、⑨ 待 PR）+ 部分覆盖 3（③/④/⑤）+ 未覆盖 1（no-sink）。新增测试集中在 ③/④/no-sink/⑤（remove/lost 强化）与 D1 回归；⑤ 与 ⑥/⑦ 不要求新增。

---

## 7. 本票验收契约（deliverable 3）

### 7.0 共通断言面、既有缝、新增测试文件与「同 tick」定义

**允许观察面**（全部既有）：`run.peer.getConnectionState()` / `getNamespaceState(id)`；`run.wire.peerSideCloseInfo` / `hubSideCloseInfo`；`run.frames()` / `allFrames()` / `timeline()`（解码后 kind/原字节）；`peerObserver` 事件（`connection-state-changed` / `channel-state-changed` / `namespace-failed` / `connection-backoff-scheduled` / `namespace-error` 等既有型别）；`run.peerNode.scheduler.pending()`（既有注入 timer/scheduler 的公开读数，用于「排队期不武装 open timer」）；`createHubReplication*` 构造期 `TypeError`；`DEFAULT_REPLICATION_LIMITS` 运行时值；结构守卫深 import `MAX_CONCURRENT_OPEN_ADMISSIONS`（唯一源码引用例外，先例 issue450）。

**既有 driver 缝（零新增生产缝）**：`boot()`（`test/driver.ts:489–607`）、`start:false` / `waitFor:'none'`、`createHub`（注入公共 edge 工厂 facade 或本票测试文件内的 no-sink/deny facade）、`wrapHubRegistry`（per-ns gate）、`limits`、`peerObserver`、`random`、`backoff`、`advanceMs`、`run.injectHub`、`run.wire.closePeerSide/closeHubSide`、`settle` / `settleUntil`。

**新增测试文件（且只新增这一文件）**：`packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`。测试文件内自带局部 helper（recorder、per-ns gate、labels、states、edge sequence、peak replay——从 #478 测试同形复制，不导出、不进生产面）。**不新增 fixture 文件、不新增生产 seam、不新增测试 API**。

**「同 tick」口径**（与 #478 O11 一致）：`await settleUntil(<谓词>)` 之后 `await settle()`（300 个 microtask 排空），且 **Hub 侧 `registry.open` gate 保持不放行 / no-sink 零应答**；不得 real sleep。对「首 tick OPEN 帧数」在取样后再 `settle()` 一次断言计数不变（稳定性）。

**释放→补位的时序口径（同步段 / microtask 链）**：
- **OPEN_OK 正常路径**：gate release resolve Hub `registry.open` → Hub 准入异步链（`openAdmission` → `resolveSessionSink`，≥2 microtask）→ `pendingOpenCount -= 1` 先于 `flushPending → sink.openNamespace`（Hub，同步段）→ OPEN_OK 帧经内存 transport `queueMicrotask` 投递 peer → `dispatchReady → onOpenOk`（peer，同步段：`clearTimer('open')` → `setState` → `requestOpenPump` → 下一个 `startOpen` 的同步前缀置 `opening` + armTimer）→ 新 target 的 `OPEN_NAMESPACE` 帧在 peer 本地 `registry.open` resolve 后（≥1 microtask）才出站。因此：**释放边沿（`opening→X`）与其补位边沿（`targeted→opening`）在同一 observer 同步发射序列中相邻且前者先行**（O2 顺序），可断言两者索引关系；不得把「OPEN 帧已出站」当成「槽位已释放」。
- **Hub 拒答（ns ERROR）**：Hub `settleAdmission`/`finishTerminal` 在同一同步段先发 ns ERROR 帧、再 `pendingOpenCount -= 1`；peer 在下一 microtask 收帧 → `onErrorFrame → finalize → setState`（释放）→ 同步泵补位。断言「ERROR 帧在补位 OPEN 帧之前」。
- **no-sink**：Hub 零 wire；peer 的 open timer 由 fake scheduler `advanceBy` 触发（scheduler 每回调后排空 3 个 microtask）→ `onTimerFired → finalize → setState`（释放）→ 同步泵补位 → 同段 `requestConnectionRecovery → detach → onTemporaryFailure`（backoff）。因此 `advanceMs(5001)` 后取样点必须是「timeout 已发生、backoff timer 未 fire」。
- **失联/GOAWAY/fatal/stop**：连接态迁移先于 controller 循环（同函数同步段），释放通知的泵被守卫吸收——断言「收口段零新 `targeted→opening`、零新 OPEN」，不得依赖时间窗。

**可诊断消息面**：每条断言使用 `expect(actual, '<message>')`，消息含 `ns<i>` 标签、实际 states 数组、实际边沿序列（或解码后的 wire kind/code 列表）；失败时应能直接区分「顺序错 / 计数错 / 未释放 / 多释放 / 出现新事件」。

**事件重放口径**：对某一代际 `ready` 之后取 `channelEdges`，按 from/to 重放 `opening` 计数；每个前缀的计数 ∈ `[0, window]`；每 target 每代际 `targeted→opening` 恰 1；每 target 每个 opening episode 的 `opening→*` 恰 1。标签一律用 `ns<i>`（按 `addTarget` 序），断言消息包含实际 states / 边沿序列。

### 7.1 契约项 AC③（L1：Hub 真实拒答的 ns ERROR 释放槽位，FIFO 补位）

- **夹具**：`boot({ start:false, waitFor:'none', limits:{maxConcurrentOpensPerConnection:2}, createHub: edgeShim, authorize:{deny:['*']}, random:()=>0, backoff:{baseMs:5,maxMs:20,resetAfterMs:500}, peerObserver })`；`makeShards` 建 5 个 Hub namespace 并按序 `addTarget`（ns1..ns5）；`peer.start()`；`settleUntil(connection ready)` + `settle()`。
- **断言**（全部外部行为）：
  1. 连接 `ready`；`peerSideCloseInfo === undefined`；hub→peer **零连接级 ERROR**（所有 `ERROR` 帧均带 `namespaceId`）。
  2. 恰 5 个 `ERROR{code:'NAMESPACE_UNAUTHORIZED', namespaceId: ns1..ns5}`（每个 target 恰一次，顺序 = OPEN 到达序）；peer observer 恰 5 个 `namespace-failed{cause:'remote-error'}`。
  3. channel 边沿（ready 之后）**精确序列**（P4 在 4-target/窗口 2 下实测；5-target 为同一确定性模式的延长）：
     `[ns1 t→o, ns2 t→o, ns1 o→failed, ns3 t→o, ns2 o→failed, ns4 t→o, ns3 o→failed, ns5 t→o, ns4 o→failed, ns5 o→failed]`
     （= 每次释放恰好补位 Map 序下一个等待者）。若实现阶段实测微任务交错导致该精确串不同，只允许退化为**序关系断言**：`t→o` 序列 = ns1..ns5 各一次、每个 `o→failed` 后紧邻其补位 `t→o`、每 target 两向边各恰一次；不得放宽到失去「释放→补位」敏感性。
  4. 每 target `targeted→opening` 恰 1、`opening→failed` 恰 1；重放 opening 峰值 ≤2；终态全部 `failed`、连接仍 `ready`。
- **失败判据**：任一 target 二次 opening / 槽位未释放（出现 stranded `targeted` 且无后续补位）/ 第 5 个 OPEN 触发连接级 1008 / 出现新错误码或事件型。
- **可诊断消息**：断言消息带 `ns<i>` 标签、实际 states 数组、实际边沿序列；wire 断言带解码后的 ERROR code 列表。

### 7.2 契约项 AC④（L2：满窗 addTarget 排在既有等待者之后；L3：排队期不武装 open timer）

**L2 — FIFO 位置**：夹具同 #478 `bootWindowed`（edge shim + per-ns gate + 窗口 2 + 4 target）；ready 首 tick 断言 `[opening, opening, targeted, targeted]`；`addTarget(ns5)`（Hub namespace 先建）：
  1. `addTarget` 返回后 `getNamespaceState(ns5)==='targeted'`；`peerKinds().filter(OPEN)` 仍为 2（无新 OPEN）。
  2. `ns5` 无 `targeted→opening` 边；gate 保持（不释放）。
  3. 依次 `releaseGate(ns1)` → **ns3**（不是 ns5）`t→o` 恰一次；`releaseGate(ns2)` → **ns4**；`releaseGate(ns3)` → **ns5**；opening 峰值 ≤2；最终 5 个全 live。
  4. `openingSeq === [ns1,ns2,ns3,ns4,ns5]`（P6 实测一致）。
- **失败判据**：`ns5` 在窗口未释放时被启动 / 跳序（ns5 早于 ns3/ns4）/ 任一 target 二次 `t→o` / opening 峰值 >2。

**L3 — 排队期不武装 open timer**：两个同拓扑夹具（窗口 2、edge shim、per-ns gate 保持、`random:()=>0`、`backoff:{baseMs:5,maxMs:20,resetAfterMs:500}`）：
  - A：2 target（全部 in-flight）；B：5 target（2 in-flight + 3 queued）。
  1. A/B 均 `ready`，A `opening=2`；B `opening=2, targeted=3`。
  2. **`run.peerNode.scheduler.pending()`（A）=== pending（B）**（P2 实测均 3 = 2 个 open timer + 1 个 reset check）；若 queued target 武装了 open timer，B 会比 A 多 3。
  3. `advanceMs(run, openTimeoutMs - 1)`（4999）后 A/B 均**零** `namespace-failed`（所有 in-flight timer 尚未到期；queued 无 timer）。
  4. （衔接既有 C3-timeout）`advanceMs(run, 2)` 后恰 1 个 `open-timeout`，随后既有 #254 恢复轨道——证明「排队期不烧 openTimeoutMs」不会把「等槽位」误判成「Hub 不应答」。
- **失败判据**：pending 计数 B > A；或 queued target 在窗口未释放前产生 `namespace-failed{open-timeout}`。
- **口径备注**：这是通过**生产注入 timer 缝**（`ReplicationTimer`/`scheduler.pending()`）观察调度行为，不是源码 grep、不 mock 被测对象；若设计阶段拒绝该观察面，退化为「L3-1/3 的时间负控 + 结构评审项」，不得改成伪断言。

### 7.3 契约项 AC⑤（只回归、不新增；阈值口径固化）

- 复用 `:312–405` ⑩ 与 `:1266–1298` C3-lost，不改断言。本票验收时记录：
  - 断线触发 = `run.wire.closePeerSide(1006)` → `onTemporaryFailure('socket-closed')` → `backoff`（临时失败语义，非 blocked）。
  - 新连接首 tick：`OPEN_NAMESPACE` 数 **恰 = min(window, active)**；active > window 时必须 **= window**（这是「无上一代残留槽位」的可观察判据：若旧代计数器残留，会 < window）。
  - 首 tick states：`opening === window`、`targeted === active - window`、`disconnected/failed === 0`。
  - 重放 opening 峰值 ≤ window；最终全部 `live`（⑩）或按序补齐（C3-lost）。

### 7.4 契约项 no-sink（L4：零应答 → 既有 open 超时释放 → 恢复轨道；窗口不死锁、不新增超时）

- **夹具**：测试文件内 facade（唯一新测试代码，零生产缝）：真实 `createHubReplicationEdge({ instanceId, timer, authorize, resolveSessionSink: () => undefined, verifyToken })`，`accept/acceptTrusted` 登记返回 `HubReplication` 面（`connections` 快照、`revoke/requestReauth` 空操作、`close` 收口）。`boot({ start:false, waitFor:'none', limits:{maxConcurrentOpensPerConnection:2}, createHub: makeNoSinkHub, random:()=>0.999, backoff:{baseMs:5,maxMs:20,resetAfterMs:500}, peerObserver })`；3 target；`start()`。
- **断言**：
  1. 首 tick：wire1 hub→peer **仅 `HELLO_ACK`**（OPEN 零应答：无 `OPEN_OK`、无 ns/连接级 `ERROR`、无 `GOAWAY`）；states `[opening, opening, targeted]`；peer→hub 恰 2 个 `OPEN_NAMESPACE`；连接 `ready`、无 close。
  2. `advanceMs(run, openTimeoutMs + 1)`（5001）+ `settle()`：连接 `backoff`；states 全部 `disconnected`、`opening === 0`；observer 恰 **1** 个 `namespace-failed{cause:'open-timeout'}`（不得每 target 各一）与恰 **1** 个 `connection-backoff-scheduled{reason:'namespace-recovery'}`；peer→hub **零 `ERROR`** 帧（超时是本地 `NAMESPACE_TIMEOUT` 映射，零新 wire）；无新事件型（观测集合 ⊆ 既有）。
  3. `advanceMs(run, 200)` + `settleUntil(wires >= 2 && ready)` + `settle()`：wire2 peer→hub 恰 `[HELLO, OPEN_NAMESPACE×2]`（首 tick = 窗口 2，无死锁/缩窗）；states `[opening, opening, targeted]`；wire2 hub→peer 仍仅 `[HELLO_ACK]`。
- **数值/时序**：`openTimeoutMs = 5000`（默认）；取样点 `advance 5001` 落在「timeout 已触发、backoff timer（≈5004.995）未触发」之间（`random 0.999`，与 C3-timeout 同款）。
- **失败判据**：Hub 产生任何 wire 应答；timeout 事件数 ≠1；出现新超时/新错误码/新事件；重连首 tick <2 opening（槽位死锁）或 >2（残留）；无恢复轨道。
- **动态预证**：P3 3/3 完全一致（§14）。

### 7.5 契约项 removeTarget / 连接失联（L5/L6：恰一次释放、无重复、无漂移）

**L5 — removeTarget（opening→closing）**：窗口 2 + 5 target + per-ns gate；首 tick `[opening,opening,targeted,targeted,targeted]`。
  1. 记录 `ns1` opening 的同步段；`const promise = peer.removeTarget(ns1)`（**不 await**）；`settle()` 后 `ns1` ∈ {`closing`,`closed`}；`ns1` 的 `opening→closing|closed` 边**恰 1**。
  2. `ns3` `t→o` **恰 1**（FIFO 队首）；`ns4/ns5` 仍 `targeted`；重放 opening 峰值 ≤2。
  3. 放行 ns1 gate → `await promise` 结算；放行其余 gate → 余下 target 全 live；`ns1` 不复活（无 `t→o` 第二边）。
- **L6 — 连接失联（→disconnected）**：窗口 2 + 5 target + gate；首 tick 同上；`run.wire.closePeerSide(1006)` → `settleUntil(backoff)` + `settle()`：
  1. 每个 opening controller 的 `opening→disconnected` 边**恰 1**；`opening === 0`；全部 `disconnected`。
  2. 重放（失联前 + 失联段）任一事件后 opening ∈ [0,2]；backoff 期零新 `t→o`、零新 OPEN（wire0 OPEN 数不变）。
  3. `advanceMs(run, 200)` 重连：首 tick OPEN 恰 2、states `[opening,opening,targeted,targeted,targeted]`；新一代每 target `t→o` 恰 1（ns1/ns2），无旧代重复边。
- **失败判据**：某 target 出现两个 `opening→` 边或两个 `t→o` 边（重复释放/重复补位）；opening 重放峰值 > 窗口（提前释放导致多泵）；释放后仍有 stranded `targeted`；失联后 opening 残留；重连首 tick ≠ 窗口。

### 7.6 契约项 AC⑥（事件序登记核实；只回归，附加 L8）

- **回归门（必须）**：全包 102 文件 / 1008 用例绿；15 个 `channel-state-changed` 文件（清单见 §7.8）零翻转。若出现翻转：按 ADR 0036 后果节登记（仅 > 窗口 `d→t` 前移）更新金标并在 PR 注明依据；不得静默放宽。
- **L8（可选/建议，锁 ADR 登记）**：> 窗口重连（7 active、窗口 4：4 live 后断线，backoff 期不再新增或按 ⑩ 形态）→ ready2 后 channel 边沿前 7 条 = `ns1..ns7:disconnected>targeted`（Map 序），随后前 4 条 `t→o` = ns1..ns4；即 `d→t` 整体前移、`t→o` 仍 Map 序。P1b 已动态确认（3×`d→t` 先于首个 `t→o`；SA4 F1 未锁项）。

### 7.7 契约项 AC⑦ / AC⑧（回归门）

- **real-transport**：4 文件 / 8 用例全绿（清单与计数见 §6 #7）；不新增用例。验收命令：`NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run <4 files> --typecheck.enabled=false`（或根 `pnpm test`）。
- **根门**：`pnpm typecheck` 与 `pnpm test`（根脚本；`test` = `vitest run --typecheck`）全绿；实现 PR 必须在标准 pnpm 环境（`corepack`/CI）复跑并记录退出码。本机证据：根 typecheck exit 0；根 test 见 §17。

### 7.8 契约项 AC⑨（纪律 / diff 卫生 / tracking issue）

- 新测试：零源码 grep/正则（唯一例外 = 结构守卫常量深 import）；零 `skip/only/todo`；零 env override/fallback/吞错；零 `vi.mock` 被测对象（真 peer / 真 Registry/Runtime / 真 edge 工厂；测试桩只在宿主侧：gate、authorize 桩、observer、no-sink resolver、timer 读数）；只用既有 driver 缝；断言消息可诊断。
- 每个新用例必须被仓库真实入口发现：`vitest.config.ts` `include: ['packages/*/test/**/*.test.ts']`（新文件路径匹配）；根 `pnpm test` 需包含它。
- `git diff --check` 干净；PR 描述 `Refs #476`/`Part of #476`，不 `Closes #476`。
- 15 个既有 `channel-state-changed` 文件（回归清单）：`ws-replication-ac3-bootstrap`、`-ac4-reconcile`、`-issue244-ac-red`、`-issue254-ac-red`、`-issue254-timeout-recovery`、`-issue418-edge-session-split-structure`、`-issue418-pending-window-matrix`、`-issue420-session-host-round`、`-issue422-listen-false`、`-issue423-observer-emission-split`、`-issue423-sa7-dynamic`、`-issue451-gamma-observability-anchor`、`-issue478-open-window`、`-observer-red`、`-sa4-f1-f2-f3-red`（均在 `packages/ws-replication/test/`）。

### 7.9 D1 红灯契约（L7）与登记序（L8）

**L7 — ≤ 窗口混合投影序（红线；修复前必红）**：
- 场景：`boot({start:false, waitFor:'none', limits:{…:4}, random:()=>0, backoff:FAST, peerObserver})`；先 2 target（ns1, ns2）→ start → 全 live → `closePeerSide(1006)` → `settleUntil(backoff)`；backoff 期新建 2 个 Hub namespace 并 `addTarget`（ns3, ns4，留 `targeted`）；`advanceMs(200)` → `settleUntil(wires>=2 && ready)` + `settle()`。
- 断言：`channelEdgesAfterReady(2)` 精确等于
  `[ns1:d>t, ns1:t>o, ns2:d>t, ns2:t>o, ns3:t>o, ns4:t>o]`（HEAD/ADR 修订段序）；且全部 4 live、零 close/ERROR、opening 峰值 ≤4。
- **当前 HEAD 红**（P1：实际 `[ns1:d>t, ns1:t>o, ns3:t>o, ns4:t>o, ns2:d>t, ns2:t>o]`，3/3）；基线 `d75bfff` 绿（3/3）。修复后必须绿、且既有 26 it / 全包不翻转。
- 失败判据必须是该序列（不是 fixture/超时）；修复实现不得通过改本断言或删除场景「变绿」。

**L8（建议）**：见 §7.6。

### 7.10 数值阈值与时序口径汇总

| 契约项 | 数值阈值 | 时序口径 |
| --- | --- | --- |
| 窗口 | 缺省 4；C3/L1/L2/L3/L5/L6 用 2；⑩ 用 4 | — |
| 首 tick OPEN（active > window） | `== window`（AC 字面 ≤；「无残留」强化为等号） | `settleUntil(wires>=2 && ready)` + `settle()`，gates 未放行；再 `settle()` 不变 |
| opening 峰值 / 重放 | `<= window`（L1/L2/L5/L6/⑩/C3 族） | 每条 channel 边沿前缀重放 |
| 每 target `t→o` | 每代际恰 1；`opening→X` 每 episode 恰 1 | 同左 |
| FIFO | `t→o` 序列 = `addTarget` 序的子序列（释放驱动） | 每次 gate release + `settle()` 后 |
| no-sink | `openTimeoutMs=5000` → `advanceMs(5001)`；timeout 事件恰 1；`namespace-recovery` 退避恰 1 | timeout 同步段 → 恢复轨道；`advanceMs(200)` 重连 |
| 排队不 burner | `pending(queue)==pending(control)`；`advanceMs(4999)` 零 failure | gates 保持、首次释放前 |
| D1 | 4 target / 窗口 4 | ready2 同步段 + `settle()` |
| 事件序 | 15 文件 / 102 文件 1008 用例零翻转 | 全包 `vitest run` |
| real-transport | 4 文件 / 8 用例绿 | 聚焦运行 |
| 根门 | `pnpm typecheck` / `pnpm test` exit 0 | CI/标准 pnpm |

---

## 8. 测试工作量边界（deliverable 4）

### 8.1 需要新增（唯一新文件 `ws-replication-issue479-open-window-lifecycle.test.ts`）

| 用例 | 覆盖 AC / 目的 | 规模估计 | 依赖缝 | 预期现状 |
| --- | --- | --- | --- | --- |
| **L1** 真实 Hub ns ERROR 拒答释放 + FIFO | AC③（当前部分覆盖） | ~90 行 | `boot{createHub:edgeShim,authorize:{deny:['*']}}`、`settle`、`peerObserver`、`decodeMessage` | 绿（P4 同形） |
| **L2** 满窗 addTarget 排在既有等待者之后 | AC④(a)（缺） | ~90 行 | `bootWindowed` 同形 gate、`appendTargets` | 绿（P6 同形） |
| **L3** 排队期不武装 open timer（pending 对比 + 时间负控） | AC④(b)（缺） | ~70 行 | `boot{createHub:edgeShim,wrapHubRegistry}`、`run.peerNode.scheduler.pending()`、`advanceMs` | 绿（P2 同形） |
| **L4** no-sink 零应答 → 超时释放 → 恢复轨道 | no-sink（未覆盖） | ~110 行 | 测试内 `makeNoSinkHub`（真实 `createHubReplicationEdge` + `resolveSessionSink:()=>undefined`）、`advanceMs` | 绿（P3 同形） |
| **L5** removeTarget 恰一次释放 / 无漂移 | AC⑤ removeTarget 强化 | ~80 行 | 同 L2 gate；`removeTarget` 不 await（M2） | 绿（C3 同形 + 重放断言） |
| **L6** 连接失联恰一次释放 / 重连空窗 | AC⑤ lost 强化 | ~80 行 | `closePeerSide(1006)`、`advanceMs` | 绿（C3 同形 + 重放断言） |
| **L7** ≤ 窗口混合投影序（D1 红线） | AC⑥ 登记边界 + D1（**当前实现红**） | ~70 行 | 同 L2 的 boot；backoff 期 addTarget | **HEAD 红（D1）；修复后绿** |
| **L8**（建议，非 AC 硬门）> 窗口登记序（d→t 前移） | AC⑥ 登记核实（SA4 F1） | ~60 行 | ⑩ 同形场景 | 绿（P1b 同形） |

合计约 600–700 行（含局部 helper）；helper 与 #478 测试同形复制、不新增导出。**不需要新增 fixture 文件**。

### 8.2 只需回归门、不要求新增

| 范围 | 判定 | 回归证据 |
| --- | --- | --- |
| AC⑤ 用例⑤（≥5 target 断线重连） | 已由 ⑩ + C3-lost 覆盖；**只回归** | 26/26 绿；全包绿 |
| AC⑥ 既有 `channel-state-changed` 金标 | 只回归（15 文件 / 全包）；可选 L8 | 102/1008 绿；零翻转 |
| AC⑦ real-transport | 只回归（4 文件 / 8 用例） | 聚焦运行绿 |
| AC⑧ 根 `pnpm typecheck` / `pnpm test` | 只回归（门）；实现 PR 记录 | 根 typecheck exit 0；根 test §17 |
| #478 26 it（含 ⑥(a)(b)(c) 金标、C3 七出口、C4、O7、C11） | 只回归、**断言不得翻转/弱化** | 26/26 绿（HEAD） |
| Hub 侧行为 / wire / 公共 API | 只回归 | `git diff` 零相关变更；O7/C11 绿 |

### 8.3 不要求新增（显式排除）

- 不需要为「OPEN_OK 释放」「ns ERROR 注入式释放」「open timeout」「fatal」「GOAWAY」「stop」重复新增用例（既有 C3 族覆盖，L5/L6 仅补「恰一次/无漂移」重放断言）。
- 不需要新增 real-transport 窗口用例（AC 明确回归门；真实网络时序是 SA7 登记风险，非本票）。
- 不需要新增配置键/结构守卫用例（#478 C1/C2/⑨/O7 已覆盖，本票无配置面变化）。
- 不需要修改既有 #478 测试文件（保持金标；新增断言全部放新文件）。

---

## 9. 风险与不变量清单（deliverable 5）

### 9.1 本票改动不得翻转的金标（硬不变量）

1. **#478 26 个 `it`**：尤其 `⑥(a)` fresh connect 4 target 的 `peerToHub`/`hubToPeer` kind 序列 + timeline + OPEN 帧字节 + 16 条 channel 边沿 `toEqual`；`⑥(b)` ready 态 add 第 4 个的同同步段 `t→o` + 恰 1 OPEN；`⑥(c)` ≤4 重连逐 controller 交错 `d→t/t→o`；`⑩` 的「事故五面」精确对象；`C3-ERROR` 的 ns3（非 ns4）补位；`C4-1`；`O7(a)(b)`；`C11` 字段/帧/状态冻结。
2. **15 个既有 `channel-state-changed` 文件**（§7.8 清单）零翻转；ADR 登记只允许 > 窗口 `d→t` 前移。
3. **wire/公共面/Hub 侧零变化**：不新增帧型/字段/错误码/状态/状态边；`src/index.ts`/`src/testing.ts` 导出面不变；`hub-*.ts` 零 diff；`MAX_CONCURRENT_OPEN_ADMISSIONS === 4`；`DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection === 4` 且 `<=` 该常数；peer 不 clamp、Hub 不读。
4. **机制不变量**（实现修复 D1 时不得破坏）：在途派生自 `state==='opening'`（无计数器）；`startOpen()` 唯一调用点 = 连接层泵；释放单点 = `setState` 离开 `opening`（`from==='opening'` 恰一次）；泵守卫 `ready ∧ ¬goawayActive`；三触发点；FIFO = `controllers` Map 插入序（re-add 不重插）；排队 target 留 `targeted` 且零 open timer。

### 9.2 本票验收风险

| ID | 风险 | 影响 | 处置 |
| --- | --- | --- | --- |
| R1 | **D1 未修**：≤ 窗口混合 d/t 重连顺序偏离 ADR 修订段/HEAD | 事件序/OPEN 序可观察变化，ADR 声称的「≤窗口逐字不变」不成立 | L7 红线；设计裁定后最小修复（§5.3） |
| R2 | L3 依赖注入 timer `pending()` 读数；若设计认为超出「外部行为断言」 | 排队不 burn timer 的证明退化 | 保留 L3-1/3 时间负控 + 结构评审项；不得写伪断言 |
| R3 | no-sink fixture 需在测试文件内组装真实 edge 工厂 facade（resolver `undefined`） | 若禁用该组装形态则 L4 不可写 | 该 facade 是宿主侧装配（ADR 决策 5 明文路径），非 mock 被测对象；P3 已证可行 |
| R4 | removeTarget 的「恰一次」重放断言可能受 CLOSE 握手/close timer 影响 | 断言脆弱 | 用 `settle()`/`settleUntil` 确定性时序；gate 保持至断言点（M2 经验） |
| R5 | 根 `pnpm test` 在本机受 pnpm 版本/依赖安装差异影响 | 门结果不确定性 | 标准环境/CI 复跑；本机用 `--pm-on-fail=ignore` + 临时依赖链接（§19 清理） |
| R6 | 既有风险 N1（no-sink 队头 + #254 整连接恢复 ⇒ 尾部饥饿放大） / N2（mode-1 OPEN_OK 后无 open timer 的槽位占用） | 非本票引入、非本票范围 | 登记为 follow-up（SA7 §12）、不在本票新增断言/修复 |
| R7 | SA7 O-1（observer 重入 `removeTarget` 时 `startOpen` 续体仍发 OPEN） | 既有 HEAD 同形缺陷、窗口不变量仍成立 | 另票（startOpen 续体发送前复核 `intent/state`）；本票不覆盖、不放大 |
| R8 | 真实网络时序（real-transport 族不覆盖 ≥5 target 窗口） | 窗口行为在真网未直接验证 | AC 明确只回归门；CI/真机观察归 follow-up |

### 9.3 失败判据（红线）

- 新用例红在 fixture/超时/入口错误；
- 负控（≤4 金标、无队列控制组、Hub 侧不变）红；
- 既有 26 it 或全包出现翻转且未按 ADR 登记；
- L7 在修复后仍红，或修复以改断言/删场景「变绿」；
- `git diff --check` 不干净、出现 skip/only/todo/env override/fallback/源码 grep 断言。

---

## 10. 正向复现（能力缺口与 D1）

### 10.1 基线绿

见 §4：26/26、102/1008、real-transport 8/8、根 typecheck 0；说明 `#478` 交付本身可用，本票诊断不依赖「先制造红」的旧实现。

### 10.2 能力缺口（Coverage gap，而非根因 Bug）

- **AC③ 缺少「Hub 拒答」路径**：既有 C3-ERROR 用 `run.injectHub` 在 peer 入站侧注入 ERROR；Hub 侧真实拒答（authorize deny → `finishTerminal('NAMESPACE_UNAUTHORIZED')` → `sendNamespaceReplies`）从未与 peer 窗口联动验证。P4 用真实 `createHubReplicationEdge` + `authorize:{deny:['*']}` 复现了完整链路（4 次拒答、FIFO 补位、连接保持 ready），证明该缺口的测试可执行。
- **AC④ 缺两个面**：(a) 既有等待者之后的 FIFO 位置；(b) 排队期不武装 open timer。P6/P2 分别给出可执行观测。
- **no-sink 未覆盖**：P3 用真实 edge 工厂 no-sink 部署路径复现「零 wire 应答 → open 超时 → `open-timeout` + `namespace-recovery` → 重连首 tick 窗口」，证明契约可执行。
- **remove/lost 缺「恰一次」重放面**：C3 只断言关键点状态与单条补位边，不锁重放峰值/每 episode 恰一次；P4/P6 说明重放断言在既有夹具上确定可行。

### 10.3 D1 正向复现

见 §5.3 + §14 P1：HEAD 3/3 偏离、base 3/3 符合；偏离只在「≤ 窗口 + 混合 `disconnected|targeted` 重连」触发，不依赖随机/时钟（`random:()=>0`、假 timer、无 gate 释放）。

---

## 11. 负控

| 负控 | 期望 | 证据 |
| --- | --- | --- |
| #478 26 it（改前/改后金标） | 全绿且断言不弱化 | 26/26（§4） |
| ≤4 fresh connect / ready add / 重连 `channel-state-changed` 逐字 | 与改前金标一致 | ⑥(a)(b)(c) 绿；base/head P1 对照（除 D1 场景外同序） |
| 无队列控制组（L3-A：2 target） | `pending` 与队列组相等、无 timeout | P2（3 vs 3） |
| Hub 不读新键 / peer 不 clamp | 绿（改前改后） | O7(a)(b) 绿 |
| Hub 侧 / wire / 导出面零变化 | 零 diff | `git show --stat 1fa4380`；SA7 §7.7；C11 绿 |
| 既有全包 | 102/1008 绿 | §4 |

---

## 12. 稳定性、规模与时序

- **确定性**：内存 transport 每帧 `queueMicrotask`、假 timer（`createRegistryTestScheduler`）、`random:()=>0/0.999`、gates 显式；P1/P1b/P2/P3/P4/P6 全部多次运行一致（P1 head 3/3、base 3/3；P3 3/3；其余各 ≥1 次全同）。
- **规模**：既有 ⑩ 7 target / ① 10 target / C3 5 target（窗口 2）；本票新增用 5 target（窗口 2）/ 4 target（窗口 4）覆盖 FIFO 与混合投影；规模阈值为「> window」与「= window」两类边界。
- **时序**：所有断言在 `settle()/settleUntil()` 后的显式 microtask 边界取样，零 real sleep；no-sink 用 `advanceMs(5001)` 精确落在 timeout 与退避之间；L3 用 `advanceMs(4999)` 的负控窗口。
- **竞态**：D1 场景由「backoff 期 addTarget」构造，无需竞速；no-sink/deny 路径无竞速门；L3 的 timer 计数在 gate 保持的同步段读取。

---

## 13. 根因链 / 能力缺口链

### 13.1 D1 根因链

见 §5.3 表（症状 → 直接故障点 `peer-connection.ts:801–809` → 触发条件 → 最深根因「泵粒度是整张 Map 而非当前 controller」→ 排除项）。

### 13.2 能力缺口链（测试缺口）

| Step | Fact | Evidence | Confidence |
| --- | --- | --- | --- |
| 缺口 | AC③ 的 Hub 拒答路径无测试 | 26 it 仅 `injectHub` ERROR（`:1145–1150`）；全包 no-sink/deny 测试均 Hub 侧准入 | 高 |
| 缺口 | AC④ 的既有等待者 FIFO / 排队 timer 无测试 | C4-1 无既有等待者；26 it 无 timer 计数/时间负控断言 | 高 |
| 缺口 | no-sink 在 peer 窗口侧无测试 | 26 it 的 `resolveSessionSink:undefined` 仅配置接纳（`:1038`）；P3 已证可执行 | 高 |
| 缺口 | remove/lost 无「恰一次/无漂移」重放断言 | C3-removeTarget/C3-lost 只断言关键点状态与单条补位边 | 高 |

---

## 14. 因果实验（临时探针，已清理）

> 探针文件 `packages/ws-replication/test/zz-sa6-479-probe.test.ts`（临时；收尾删除）。所有实验均在 HEAD `c3e1408`，除 P1-base 在 `.worktrees/sa6-479-base` @ `d75bfff`。

| 实验 | 夹具 | 观察（原文摘要） | 结论 |
| --- | --- | --- | --- |
| **P1** ≤窗口混合投影序 | 窗口 4；2 target 全 live → close 1006 → backoff 期 add 2 → 重连；listen Hub | head 3/3：`[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o, …]`；base 3/3：`[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o, …]` | **D1 成立**；红契约 L7 |
| **P1b** >窗口登记序 | 窗口 4；3 target 全 live → close 1006 → backoff 期 add 4 → 重连 | 前 3 条 `ns1..ns3:d>t`（全部 disconnected 投影），随后 `ns1..ns4:t>o`；无 `t→o` 先于 `d→t` | >窗口两阶段与 ADR 登记一致；可作 L8 |
| **P2** 排队 timer | 窗口 2 + gate；A=2 target、B=5 target | `pending(A)=3`、`pending(B)=3`；B `opening=2,targeted=3`；delta 0 | 排队 target 零 open timer（4 个 timer 差值可判别） |
| **P3** no-sink | 真实 edge 工厂 + `resolveSessionSink:()=>undefined`；窗口 2、3 target；`random 0.999` | wire1 hub→peer=`[HELLO_ACK]`（零应答）、states `[opening,opening,targeted]`；`advance 5001` 后 `conn=backoff`、states 全 disconnected、`failed=[open-timeout@ns1]`、`backoff=[namespace-recovery]`、wires=1；`advance 200` 后 wire2 `[HELLO,OPEN,OPEN]`、states `[opening,opening,targeted]` | no-sink 契约（L4）可执行、行为符合 ADR 决策 5 |
| **P4** 真实 Hub deny | 真实 edge shim + `authorize:{deny:['*']}`；窗口 2、4 target | `conn=ready`、states 全 failed、hub ERROR=`[NAMESPACE_UNAUTHORIZED]×4`；edges=`[ns1 t>o, ns2 t>o, ns1 o>failed, ns3 t>o, ns2 o>failed, ns4 t>o, ns3 o>failed, ns4 o>failed]` | AC③ 真实拒答链路可执行（L1） |
| **P6** 满窗+既有等待者 | 窗口 2 + gate；4 target + add ns5 | add5 后 `opens=2`、ns5 `targeted`；release ns1→ns3 opening、ns2→ns4、ns3→ns5；`openingSeq=ns1..ns5` | AC④(a) 可执行（L2） |

**探针运行**：HEAD 7 用例中 6 绿 + P1 红（预期）；base 仅 P1 单跑（绿）。所有 console 输出均为观测型，不构成交付测试。

---

## 15. 影响面

- **本票新增测试/契约**：只涉及 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（新文件）；不触碰生产、wire、Hub、公共 API。
- **若实施 D1 最小修复**：`packages/ws-replication/src/peer-connection.ts` 的 `openActiveTargets`/`pumpOpens`（内部私有方法，无公共面变化）；可观察面仅恢复 ≤ 窗口混合场景的 HEAD 顺序。
- **不受影响**：≤4 常规路径（fresh/ready add/全 disconnected 重连）、≥5 首连/重连分批、配置键、Hub 侧 1008 语义、real-transport 行为。
- **已知既有风险（非本票）**：N1 no-sink 队头 + 整连接恢复的尾部饥饿放大；N2 mode-1 OPEN_OK 槽位无 timer 占用；SA7 O-1 observer 重入下的 `startOpen` 续体发 OPEN；真实网络 ≥5 target 时序。

---

## 16. 排除的假设

| 假设 | 排除依据 |
| --- | --- |
| D1 是随机/环境噪声 | head 3/3、base 3/3 完全一致；假 timer + 固定 random + 无 gate 释放 |
| D1 由窗口越界/释放错误导致 | 4 target 全部 live、零 ERROR/close、opening 峰值 4；仅顺序变化 |
| 26 it 或既有金标已覆盖混合场景 | 全包绿；P1 场景无既有用例；15 文件中仅 #478 文件断言 `from:'disconnected'`（且只覆盖全 disconnected 重连） |
| no-sink 在 peer 侧会发应答或新错误 | P3：hub→peer 仅 `HELLO_ACK`；timeout 事件为既有 `open-timeout`；peer→hub 零 ERROR |
| AC③ 的注入 ERROR 等价于 Hub 拒答 | 注入路径跳过 Hub 准入/授权/应答帧构造；P4 证明真实路径另有 wire/时序面（ERROR code、连接保持 ready、每 OPEN 恰一帧） |
| 根门在本机不可运行 | 根 typecheck **exit 0**；根 test 已执行（运行 2：491/492 文件、6016/6017 用例过，唯一残余为 pnpm 版本行为环境项；§17.3）；pnpm 版本门可用 `--pm-on-fail=ignore` 绕过（仅本机，CI 为权威） |

---

## 17. 红绿证据、运行入口与命令

### 17.1 命令与结果（本机，HEAD `c3e1408`）

| # | 命令 | 退出码/结果 | 日志 |
| --- | --- | --- | --- |
| 1 | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` | 0 | — |
| 2 | `… vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false` | 0（26/26） | — |
| 3 | `… vitest run packages/ws-replication/test --typecheck.enabled=false` | 0（102 文件 / 1008 用例） | — |
| 4 | `… vitest run <4 real-transport files> --typecheck.enabled=false` | 0（4 文件 / 8 用例） | — |
| 5 | `pnpm --pm-on-fail=ignore run typecheck` | 0（14 tsc） | `/tmp/sa6-479-root-typecheck.log` |
| 6 | `pnpm --pm-on-fail=ignore test`（`vitest run --typecheck`） | **1（环境+临时探针）**：484/493 文件、5995/6024 用例；9 失败 = 8 个 pnpm 版本门环境文件 + 临时探针 P1（预期红）；`Type Errors: no errors` | `/tmp/sa6-479-root-test.log` |
| 6b | 同上，前置 `PATH=/tmp/sa6-479-bin:$PATH`（`pnpm --pm-on-fail=ignore` wrapper）+ 探针已删 + namespace-api `@nomicore/persistence` 软链补齐 | **1（唯一残余 = pnpm 11 stderr 行为环境项）**：491/492 文件、6016/6017 用例；仅 `vfsl/test/schema-check-cli` 1 条 pnpm 版本行为断言失败 | `/tmp/sa6-479-root-test2.log` |
| 7 | 探针 `… vitest run …/zz-sa6-479-probe.test.ts --typecheck.enabled=false`（HEAD） | 6 绿 + P1 红（预期） | 会话输出 |
| 8 | 探针 P1（base `.worktrees/sa6-479-base` @ `d75bfff`） | 绿（基线与 HEAD 对照） | — |
| 9 | `git diff --check` | 0（无源码/测试改动） | — |

### 17.2 红灯原始断言（L7 契约的探针预演，HEAD）

> 以下输出来自临时探针 P1（已删除，文件 `zz-sa6-479-probe.test.ts`）；L7 交付测试将按同一断言落盘。基线 `d75bfff` 同场景为期望序（绿）。

```text
AssertionError: expected [ 'ns1:disconnected>targeted', …(15) ] to deeply equal [ 'ns1:disconnected>targeted', …(5) ]
- Expected
+ Received
  [
    "ns1:disconnected>targeted",
    "ns1:targeted>opening",
+   "ns3:targeted>opening",
+   "ns4:targeted>opening",
    "ns2:disconnected>targeted",
    "ns2:targeted>opening",
-   "ns3:targeted>opening",
-   "ns4:targeted>opening",
    …
  ]
```

- 红灯原因 = D1（非 fixture/超时/入口）；基线 `d75bfff` 同场景为期望序（绿）。
- 既有 26 it 在 HEAD 全绿 ⇒ 本票红灯不来自「#478 未交付」。

### 17.3 根 `pnpm test`

- 运行 1（探针尚在、`PATH` 未加 wrapper）：`pnpm --pm-on-fail=ignore test` → `EXIT=1`；`Test Files 9 failed | 484 passed (493)`、`Tests 29 failed | 5995 passed (6024)`、`Type Errors no errors`、`Errors 3 errors`。失败文件分类：
  - **8 个 VFSL/DSH CLI 测试文件**（`vfsl-codegen` ×6、`vfsl` ×1、`dsh-persistence` ×2）在测试内部再调 `pnpm`，子进程撞宿主机 corepack pnpm `11.28.5` vs `packageManager` 钉 `10.28.2` 的版本门（stderr：`[ERROR] This project is configured to use 10.28.2 of pnpm…`）或 pnpm 11 的 stderr 命令回显差异；全部与 `ws-replication` **零交集**。
  - **1 个临时 SA6 探针**（`zz-sa6-479-probe.test.ts` 的 P1，预期红）——**已删除**（§19）。
  - 另有 3 个 Unhandled Source Errors = `packages/namespace-api` 测试 harness 找不到 `@nomicore/persistence`，是 SA6 临时依赖脚手架漏链（非代码问题；已补链）。
- 环境归类验证：用 PATH 前置 `pnpm` wrapper（`pnpm --pm-on-fail=ignore` 透传）重跑上述 8 个失败文件 → **7/8 文件、75/76 用例通过**；唯一残余 = `schema-check-cli` 一条断言 pnpm 11 会向 stderr 打印命令行（`$ NODE_OPTIONS=…`），属 pnpm 版本行为差异。
- 结论：本机根 `pnpm test` 的失败**全部是 pnpm 版本环境项 + 临时探针**；`packages/ws-replication` 全包 102/1008 绿、包 typecheck 0、根 typecheck 0。**根 `pnpm test` 的权威结果以 CI（pnpm@10.28.2）为准**，实现 PR 必须记录 CI root 门退出码。
- 运行 2（PATH wrapper + 探针删除 + namespace-api 依赖补齐后的全量复跑）：**491/492 文件、6016/6017 用例通过**；唯一残余失败 = `packages/vfsl/test/schema-check-cli.test.ts` 的 “accepts a valid schema…”（断言 stderr 为空，但 pnpm 11 会向 stderr 回显命令行 `$ NODE_OPTIONS=…`）——**纯 pnpm 版本行为环境项**，与 `ws-replication` 零交集；`Type Errors no errors`。运行 1 的另外 7 个 CLI 环境文件在 wrapper 下全部转绿（7/8 文件、75/76 用例）。

### 17.4 Runner trigger 证据

- `vitest.config.ts`：`test.include = ['packages/*/test/**/*.test.ts']`；新文件 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` 匹配，根 `pnpm test` 与包聚焦运行均会发现。
- 结构守卫深 import 先例：`ws-replication-issue450-flow-lifecycle.test.ts:51–55`（`../src/hub-edge-host.js` 的 `MAX_CONCURRENT_OPEN_ADMISSIONS`）；新文件仅在需要时复用该先例，不新增导出。

---

## 18. 未知项与阻塞

1. **根 `pnpm test` 本机结果**：已执行并按环境归类（§17.3）：失败全部为 pnpm 版本门/行为（VFSL/DSH CLI 子进程）与临时探针，`ws-replication` 包无关；本机 pnpm 11.28.5 vs `packageManager` 10.28.2（用 `--pm-on-fail=ignore` 绕过），依赖为临时软链安装。**CI root 门（pnpm@10.28.2）为权威**，实现 PR 需记录。
2. **L3 观察面口径**：`scheduler.pending()` 是既有注入 timer 的公开读数；若设计阶段认为它不属于「外部行为断言」允许面，则降级为时间负控 + 结构评审项（契约 §7.2 口径备注），不得伪证。
3. **no-sink L4 的 facade**：需在测试文件内组装真实 `createHubReplicationEdge` + `resolveSessionSink:()=>undefined`（ADR 决策 5 明文部署路径）；P3 已验证可行。若设计禁止该装配形态，需要给出替代（否则 AC no-sink 不可测）。
4. **D1 修复裁定**：本报告给最小修复面（§5.3），最终形态由设计阶段裁定；若不修，必须 ADR 修订登记（append-only）并接受 ≤ 窗口混合场景顺序变化，不得静默放过。
5. **既有风险 N1/N2/O-1**：不属于本票，另票跟踪（§9.2 R6/R7）。

---

## 19. 临时诊断物与清理证据

| 临时物 | 用途 | 清理 |
| --- | --- | --- |
| `packages/ws-replication/test/zz-sa6-479-probe.test.ts`（临时探针，7 用例） | P1/P1b/P2/P3/P4/P6 + 输出 | **已删除**（`ls … test | grep zz-sa6` 零命中；根 test 运行 1 的该失败即此文件，运行 2 前已移除） |
| `node_modules/` 软链脚手架（根 + 各包，指向 `/home/wangjian/nomicore-fix-issue-155/node_modules/.pnpm` 与 `.bin`） | 在无安装的 worktree 运行 vitest/tsc | **已删除**：`find . -maxdepth 3 -name node_modules -type d`（排除 `.git`）在收尾后零命中；根/各包软链目录仅含指向外部的链接，删除不触碰宿主 store |
| `.worktrees/sa6-479-base`（detached `d75bfff`）+ 其 node_modules 软链 | D1 改前基线对照 | **已删除**：`git worktree remove --force`（删除前 `readlink -f` 校验到预期路径）+ `git worktree prune`；空 `.worktrees/` 目录已 `rmdir` |
| `/tmp/sa6-479-root-{typecheck,test,test2}.log` | 门日志 | 非交付（worktree 外），保留引用 |
| `/tmp/sa6-479-bin/pnpm`（PATH wrapper，绕过 pnpm 版本门以验证环境归类） | 根 test 运行 2 | 已删除（worktree 外临时物） |
| 无生产源码改动 | — | **已验证**：`git status --porcelain` 仅 Host-owned `?? wiki/raw/task_479_dispatch.md`、`?? wiki/raw/task_issue-479.md` 与本报告；`git diff --check` exit 0；无 commit/push/PR |

---

## 20. 证据索引（file:line）

### 规范 / 上游

| 证据 | 位置 |
| --- | --- |
| ADR 0036 决策 1–6 | `docs/adr/0036-peer-open-in-flight-window.md:27–91` |
| ADR 修订段（⑥ 硬门 > 描述性登记；≤窗口单遍） | `docs/adr/0036-peer-open-in-flight-window.md:93–103` |
| 协议 §7.1 窗口规范句 | `docs/protocols/instance-replication-v1.md:178` |
| 协议 §17 上限表 / 校验块 / §24.5 | `docs/protocols/instance-replication-v1.md:589`、`:613`、`:1146` |
| 包 AGENTS 窗口纪律 | `packages/ws-replication/AGENTS.md:15` |
| #478 SA6 契约（C1–C14、O1–O11） | `wiki/raw/task_478_sa6_acceptance_contract.md` |
| #478 SA4（F1–F4、D1–D6 判定） | `wiki/raw/task_478_sa4_review.md` |
| #478 SA7（口径/未覆盖风险） | `wiki/raw/task_478_sa7_final_verification.md` |

### 实现（HEAD `c3e1408`）

| 证据 | 位置 |
| --- | --- |
| 配置键成员 / 缺省 / 校验 / 白名单 | `packages/ws-replication/src/types.ts:58–66`；`defaults.ts:36`；`validate.ts:24–26,160`；`plugin.ts:181` |
| `startOpen()`（early-return、同步 opening、open timer） | `packages/ws-replication/src/peer-namespace.ts:348–352` |
| OPEN_OK 释放（mode 0/mode 1） | `peer-namespace.ts:433,444,458–462,465–478` |
| ns ERROR 释放 | `peer-namespace.ts:1114–1138,1988–2001` |
| open 超时释放 + 恢复 | `peer-namespace.ts:2381–2412`（`:2404`, `:2409–2410`） |
| removeTarget（opening→closing/closed） | `peer-namespace.ts:1142–1207`（`:1172–1187`） |
| 连接失联 / quiesce / fatal / stop | `peer-namespace.ts:1253–1276`、`:1283–1294`、`:1297–1313`、`:1316–1327` |
| `setState` 唯一写点 + `from==='opening'` notify | `peer-namespace.ts:2210–2231`（`:2211,2213,2230`） |
| 内部 facet 声明 / 连接层实现 | `peer-namespace.ts:80–88`；`peer-connection.ts:157` |
| 泵 / 派生计数 / 守卫 | `peer-connection.ts:825–842`（`:826,827,828,831`；`:836–842`） |
| ready 入口 / addTarget 触发 | `peer-connection.ts:535,783–810`；`:306–318`（`:308–311`） |
| ≤ 窗口单遍分支（D1） | `peer-connection.ts:801–809` |
| > 窗口两阶段分支 | `peer-connection.ts:785–799` |
| 收口先迁连接态 / 先置 goaway | `peer-connection.ts:628,658–659,1083,1092–1094,1113–1116,1156–1161,271–277` |
| Hub 上界 / 槽位释放先于应答 | `hub-edge-host.ts:211,315–317,479–488,497–499,565–575`（`:570,574`） |

### 测试 / 缝

| 证据 | 位置 |
| --- | --- |
| 既有 26 it（⑩/①/②/⑥/⑧/⑨/C1–C4/O7/C11） | `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（26 个 `it`；关键行见 §5.2/§6） |
| 结构守卫 / 默认值 / 非法值 / 插件 | 同上 `:936–1044` |
| C3 出口矩阵 | 同上 `:1098–1373` |
| C4-1 | 同上 `:1377–1419` |
| O7(a)(b) | 同上 `:1445–1515` |
| C11 | 同上 `:1519–1599` |
| gate / labels / 重放 helper | 同上 `:186–307` |
| 既有 no-sink 侧测试（Hub 侧） | `ws-replication-issue421-open-admission-pipeline.test.ts`、`-issue421-route-key-parity.test.ts:381–…`、`ws-replication-cordis-root-timers.test.ts:401` |
| real-transport 4 文件 | `ws-replication-issue243-real-transport.test.ts`、`-issue287-real-transport.test.ts`、`-sa7-issue170-real-transport.test.ts`、`-sa7-issue171-real-transport.test.ts` |
| driver 缝 | `test/driver.ts:155–214,489–607,618–621`；`test/harness.ts:250–268,498–516,647`；`test/issue424-sharded-hub.ts:426–492` |
| runner 发现 | `vitest.config.ts`（`include: packages/*/test/**/*.test.ts`） |

---

## 21. 最终判定

- **approve**。
- 证据链：① 5/6 ADR 决策无偏差，唯一偏差 D1（≤窗口混合投影序）已 head 3/3 vs base 3/3 稳定复现并定位到 `peer-connection.ts:801–809`，给出最小修复面与红线契约 L7；② 9 条 AC 全部有明确覆盖判定（3 已覆盖 / 3 部分 / 1 未覆盖 / 门 2 已执行或待 PR）；③ 8 个新增用例 + 3 组只回归判定均已定义可观察断言、数值阈值、时序口径与失败判据；④ 负控（既有 26 it、全包 102/1008、real-transport、Hub 侧不变、≤4 金标）全绿；⑤ 测试入口真实（vitest include / 根 `pnpm test`），无新生产缝。
- 需设计阶段裁定：D1 修复形态（推荐 pump-one）；L3 timer 观察面口径；no-sink facade 装配形态；根门在标准 pnpm/CI 环境复跑。
- 本阶段未写交付测试/生产代码；临时探针、依赖脚手架与基线 worktree 已按 §19 清理。
