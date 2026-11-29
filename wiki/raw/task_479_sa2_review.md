# Issue #479 SA2 设计评审 — OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036）

- dispatch：`sa-ac9f1442-2fdd-4f94-b11b-2ed2439b3029`（mabf-sa2，phase design-review，iteration 0，reviewGroup `rg-479-design-iter0` 成员 A）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`
- 评审对象：`wiki/raw/task_479_sa1_design.md`（635 行，iteration 0，`requiresConflictRecheck=true`）
- 本评审只读：未改设计 / 生产代码 / 测试；未运行测试、未启动服务；所有源码事实均经 `read`/`grep` 直接核验。

---

## 1. Reviewed inputs

| 输入 | 状态 | 用途 |
| --- | --- | --- |
| `wiki/raw/task_issue-479.md` | 已读（9 条 AC；评论 0 条） | Owner 要求 |
| `wiki/raw/task_479_dispatch.md` | 已读 | 基线 `c3e1408`、依赖 #478 已合、0 comments |
| `wiki/raw/task_479_sa6_acceptance_contract.md`（586 行） | 已读全文 | 验收契约 L1–L8、§5.3 D1、§7、§9 |
| `wiki/raw/task_479_sa1_design.md`（635 行） | 已读全文 | 评审对象 |
| `docs/adr/0036-peer-open-in-flight-window.md`（`:1–103`，含 `:93–103` #478 修订段） | 已读 | 规范基准 |
| `docs/protocols/instance-replication-v1.md:178`、`CONTEXT.md:182–183`、`packages/ws-replication/AGENTS.md:15`、`docs/AGENTS.md:10/:13` | 已读 | 规范 / 纪律 |
| `packages/ws-replication/src/peer-connection.ts`（`:157`、`:271–277`、`:306–318`、`:470–536`、`:783–842`、`:1072–1138`、`:1140–1170`、`:1228–1234`） | 已读 | 现状实现 |
| `packages/ws-replication/src/peer-namespace.ts`（`:348–352`、`:1114–1207`、`:2210–2231`） | 已读 | `startOpen` / `removeTarget` / `setState` 释放单点 |
| `packages/ws-replication/src/hub-edge-host.ts`（`:143–198`、`:425–500`、`:557–576`）、`src/types.ts:154–195`、`src/index.ts:13,52–53,87,90` | 已读 | Hub 拒答 / no-sink / 公共类型面（L1/L4 可行性） |
| `packages/namespace-registry/src/testing.ts:78–121` | 已读 | `pending()` / `advanceBy` 语义（L3） |
| `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（`:74–77`、`:95–307`、`:312–405`、`:678–799`、`:1056–1096`、`:1098–1419`） | 已读 | 金标基座 |
| `test/driver.ts:117–136,489–619`、`test/harness.ts:227–268,498–517`、`test/issue424-sharded-hub.ts:424–492` | 已读 | driver 缝 / facade 先例 |
| `vitest.config.ts`、根 `package.json:6,11,13`、`packages/ws-replication/tsconfig.json` | 已读 | 入口 / 根门 / 包 tsc 包含测试 |
| `git show 1fa4380 -- packages/ws-replication/src/peer-connection.ts`（删除行） | 已读 | #478 前基线 `d75bfff`（= `1fa4380^`）单遍语义 |
| `wiki/raw/task_479_relevant_decisions.md` / `task_479_conflict_report.md` | **不存在**（SA8 同组并行，dispatch 第 4 行） | 以 #478 SA8 裁定（经 SA6 §3 转述）与 ADR 修订段为约束继续评审 |

本评审用 `grep` 核验的仓库事实（供复核）：`packages/ws-replication/test/` 中含 `channel-state-changed` 的 `*.test.ts` 恰 15 个（另 `ws-replication-api.test-d.ts` 1 个类型测试）；包内 `*.test.ts` 现为 102；4 个 real-transport 文件 `it` 数 1+1+2+4 = 8；#478 测试 26 个 `it`；`src/` 中 `controller.startOpen()` 调用点唯一 = `peer-connection.ts:831`；`vitest.config.ts` `include` 匹配新文件路径；根 `typecheck` 为 14 个 `tsc`；包 `tsconfig.json` `include: ["src/**/*.ts", "test/**/*.ts"]`。

---

## 2. Verdict

**`reject`**（1 个 MAJOR；0 个 BLOCKER）。

- **D1 修复设计（§7）正确且最小**：`pumpOpens(only?)` 让 ≤ 窗口分支恢复 `d75bfff` 的「投影一个 → 只启动这一个」；> 窗口两阶段、`addTarget`、释放 facet 三触发点零改动；`startOpen()` 文本上仍唯一调用点——均经源码逐行核验成立（§6/§8/§9）。
- **范围与文档判定成立**：ALLOW/DENY 与 Issue「以测试与回归为主、不得改测试预期掩盖」一致；ADR/协议/AGENTS 不需改的判定成立（代码向 ADR `:97` 回归，契约未变）。
- **唯一 MAJOR 在测试设计 L3（§8.3）**：夹具 `random:()=>0` 与断言「累计 5001 时连接均 `backoff`」自相矛盾——退避 delay = `random() × cap` = 0，`advanceBy` 会在同一次推进内触发 0 延迟的重拨 timer，使 L3 在 HEAD 上红或依赖微任务计数侥幸，直接击穿 §9 步骤 3「恰 L7 红」的红灯先行门。修法一行：A/B 改 `random: () => 0.999`（既有 C3-timeout 同款），其余断言不变。
- MINOR 5 条（门 4 金标更新路径应收口为硬红线、L6 失联分界未定义、L4 事件型冻结列表未枚举、observer 重入口径措辞、`pending()` 判别性说明），见 §14。
- `requiresConflictRecheck`：本评审**未发现** SA1 已登记之外的新 ADR 冲突风险（SA8 同组并行复查 ADR `:97` ↔ 代码 ↔ L7 三方一致）。

---

## 3. 需求覆盖

| Requirement（Issue AC） | Design section | Assessment |
| --- | --- | --- |
| AC-1 用例③：Hub ns ERROR 拒答 → 槽位释放、下一排队 target 按序 `startOpen` | §8.1 L1（`:309–321`） | **覆盖**。真实 `authorize:{deny:['*']}` + `edgeShim`（`driver.ts:117–136` 的 `'*'` 匹配；`hub-edge-host.ts:440–442` → `finishTerminal` `:557–576`：先发 ns ERROR 帧、同段 `pendingOpenCount -= 1`；闩锁为 per-namespace `denied` 记录，不连坐连接）。精确串沿用 SA6 P4 实测模式并带唯一退化规则。 |
| AC-2 用例④：满窗 `addTarget` → 立即 `targeted`、零 OPEN、不武装 open timer；FIFO 位于既有等待者之后 | §8.2 L2（`:323–333`）、§8.3 L3（`:335–344`） | **覆盖**（L3 时序断言有缺陷，见 F-1）。L2 与 C4-1 差异正确（C4-1 无既有等待者：`ws-replication-issue478-open-window.test.ts:1378–1418`）。 |
| AC-3 用例⑤：≥5 target 断线重连首 tick OPEN ≤ 上界、无上一代残留 | §10.1 判定口径（`:453`）、§8.6 L6 重连段（`:375`） | **覆盖（回归 + 强化）**。既有 ⑩ `:312–405`（7/窗口 4 → 恰 4）与 C3-lost `:1266–1298`（5/窗口 2 → 恰 2）按精确值断言；「恰 = min(window, active)」作为残留判据成立。 |
| AC-4 no-sink：零 wire 应答 → open 超时释放 → `NAMESPACE_TIMEOUT` 轨道；不死锁、不新增超时 | §8.4 L4（`:346–355`） | **覆盖**。`makeNoSinkHub` 全部用公共导出类型（`src/index.ts:13,52–53,87,90`；`types.ts:170–195` `acceptTrusted` 可选 → 对象字面量形状合法）；Hub no-sink 出口 `hub-edge-host.ts:479–488` 零 wire + `-= 1`；时序口径与 C3-timeout 同款（0.999 → 4.995ms）。 |
| AC-5 `removeTarget`（→closing）与失联（→disconnected）恰一次释放/归零、无重复、无漂移 | §8.5 L5（`:357–367`）、§8.6 L6（`:369–378`） | **覆盖**。`releaseEdgesOf` 每 episode 恰一 + `edgeCount` 每代恰一 + `peakOpening ≤ 2` 重放，与 SA6 §7.0 重放口径一致。 |
| AC-6 事件序登记核实：15 文件零翻转；翻转须按 ADR 登记并注明 | §8.7 L7（`:380–403`）、§8.8 L8（`:405–412`）、§10.1 门 4（`:444,:451`） | **覆盖**，判定口径需收口（F-2）。15 文件清单经 grep 核实恰 15。L7/L8 与 ⑥(c) 合成 {≤,>}×{全 d, 混合} 2×2 矩阵完整。 |
| AC-7 real-transport 全绿（回归门） | §10.1 门 6（`:446`） | **覆盖**。4 文件 / 8 用例计数经 grep 核实。 |
| AC-8 根 `pnpm typecheck` / `pnpm test` 全绿 | §10.1 门 7–8（`:447–448`）、§10.3（`:461–470`） | **覆盖**。CI 为权威；本机处置可复现且不与 ws-replication 交集。 |
| AC-9 测试纪律 / `git diff --check` / PR 不关闭 #476 | §8.0（`:235–241`）、§16（`:548–561`） | **覆盖**。零 grep / 零 skip / 零 mock 被测对象 / 零新导出 / 零新 fixture 文件 / 零新缝逐条有落点。 |

目标 / 非目标（§1）未被静默扩大：唯一生产面 `peer-connection.ts` ≈ 6 行 + 注释；N1/N2/O-1/真网时序显式排除并给 follow-up 载体。

## 4. Owner评论覆盖

Issue 评论 0 条（`task_479_dispatch.md:18`）。无额外 Owner 口径。

| Comment ID | Updated at | Design section | Assessment |
| --- | --- | --- | --- |
| （无） | — | — | Owner 要求 = Issue body 9 条 AC，见 §3 |

## 5. 上游事实与SA8约束

| Fact or constraint | Design response | Assessment |
| --- | --- | --- |
| SA6 §5.3 D1：≤ 窗口混合 d/t 重连序偏离 ADR `:97`；head 3/3 红 / base 3/3 绿；最小修复面 `peer-connection.ts:801–809` + `pumpOpens` 「only this controller」形参 | §7.1 `pumpOpens(only?)`；§8.7 L7 红线 | **落实**。与 SA6 给出的最小修复面逐字对应；方案 C（第二 `startOpen()` 调用点）被显式否决，符合 AGENTS `:15`。 |
| ADR 0036 `:97–101`：≤ 窗口保留单遍「投影一个、启动一个」；⑥ 硬门 > 描述性登记；事件序登记仅适用 > 窗口 | 代码回归文本；§11 判定不改 ADR | **落实**。`git show 1fa4380` 删除行证实基线为严格 Map 序单遍；修复后逐步推演与 `:97` 一致（见 §6）。 |
| #478 SA8 R1/R2、复查项 (f)：⑥(a)(b)(c) 实现后仍绿 | §9 步骤 7、§10.1 门 3 | **落实**（推演见 §6-3）。 |
| #478 SA8 §5 冻结面：wire / 公共事件面 / 公共 API / Hub 侧 / `MAX_CONCURRENT_OPEN_ADMISSIONS` / 配置面 | §15 DENY | **落实**。`pumpOpens` 为类私有方法（`peer-connection.ts:825`），`src/index.ts` 不动。 |
| 派发纪律：外部行为断言、零源码 grep、零 skip/only/todo、零 mock 被测对象、零新缝 | §8.0 | **落实**。`scheduler.pending()` 与 `makeNoSinkHub` 两处灰区均经 SA6 §7.0 显式许可并在设计中有裁定与依据（见 §12）。 |
| `docs/AGENTS.md:10/:13`：显式修订而非静默矛盾；行为变化时更新契约文件 | §11：契约未变，代码向契约靠拢；偏差记录载体 = PR 描述 | **成立**。 |
| SA6 §18 待裁定 4 项：D1 形态 / L3 观察面 / no-sink facade / 根门 | §7 / §8.0 / §8.0 / §10.3 | **逐项裁定**，无一悬空。 |
| 本票缺 `task_479_relevant_decisions.md` / `conflict_report` | SA1 §6 以 #478 SA8 裁定 + ADR 修订段为约束 | 可接受（SA8 同组并行）；本评审未发现需补充冲突检查的新风险。 |

---

## 6. 设计内部一致性

### 6.1 正文 ↔ 伪代码 ↔ 源码锚点

| 设计声明 | 源码核验 | 结论 |
| --- | --- | --- |
| `openActiveTargets :783–810`；> 窗口 `:792–799`；≤ 窗口 `:801–809`；`pumpOpens :825–833`；`countOpening :836–842` | 逐行一致 | ✓ |
| 三触发点 `:535→openActiveTargets`、`:311`、`:157`（facet `peer-namespace.ts:2230` 唯一调用） | 一致；`startOpen()` 唯一调用点 `:831`（`grep` 全 `src/` 恰 1 处） | ✓ |
| `startOpen :348–352`（守卫 + 同步 `opening` + `armTimer('open')` 唯一武装点）；`setState :2211/:2213/:2230` | 一致 | ✓ |
| 收口先迁连接态：`:1113→:1114–1116`、`:1083→:1092–1094`、`:271→:276–277`、`:1156→:1159–1161` | 一致 | ✓ |
| §14 调用方矩阵：> 分支 `:798`、≤ 分支 `:808`、`addTarget :311`、facet `:157` | 一致 | ✓ |
| §7.4 注释同步位置 `:802–804`、`:812–824`、`:770–782` | 一致；`:802–804` 原注释确把 D1 行为写成意图 | ✓ |
| §11 引用 ADR `:97/:99/:101`、协议 `:178`、CONTEXT `:182–183` | 一致 | ✓ |
| §3.3 / §8.0 helper 行号 `:95–307`、`:176–236`、`:1056–1096`；C3 `:1099–1372`；C4-1 `:1378–1418`；⑩ `:312–405`；⑥ `:679–798` | 一致 | ✓ |
| §10 计数：26 it / 15 文件 / 102→103 文件 / 1008→1017 用例 / 4 文件 8 用例 / 14 个 tsc | 全部经 grep 核实 | ✓ |
| §8.1 Hub 拒答链 `hub-edge-host.ts:565–575`（先帧后 `-= 1`） | `finishTerminal :557–576`：`:570` 发帧 → `:574` `-= 1` → `:575` settled | ✓ |
| §8.4 公共类型 `createHubReplicationEdge` / `HubReplicationEdgeConnection` / `HubConnectionState` 由 `src/index.ts:13,53,87` 导出 | 一致；`HubReplicationEdgeOptions` 亦导出（`:90`） | ✓ |
| §8.0「`bootWindowed` `limits` 直接传字面量，无需 `withLimit` cast」 | `ReplicationLimits` 已含该键（SA6 §5.1 决策 1） | ✓ |

### 6.2 D1 修复的逐步推演（≤ 窗口分支是否真恢复 HEAD/ADR 序）

| 场景 | HEAD（全 Map 泵） | 修复后（`pumpOpens(controller)`） | 基线 `d75bfff` | 判定 |
| --- | --- | --- | --- | --- |
| 混合 `[ns1 d, ns2 d, ns3 t, ns4 t]`，窗口 4（L7） | `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]` | iter1 ns1 投影→只泵 ns1；iter2 ns2；iter3/4 ns3/ns4（已 targeted，零投影）→ `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]` | 同左 | **恢复** ✓ |
| fresh connect 4 target 全 targeted（⑥(a)） | 首轮泵一次开四个，边沿 `[ns1 t>o, ns2 t>o, ns3 t>o, ns4 t>o]` | 逐 controller 一泵，4 次 `startOpen()` 仍在同一同步段按序调用 → 边沿与 OPEN 帧序相同 | 同 | 不变 ✓（⑥ 硬门保住） |
| 全 disconnected 重连 ≤4（⑥(c)） | 每轮全 Map 泵只启动当前（其余仍 d） | 同 | 同 | 不变 ✓ |
| ready 态 add（⑥(b)/C4-1） | `:311` 全 Map 泵 | 零改动 | — | 不变 ✓ |
| > 窗口（⑩/⑧/C3） | `:792–799` 两阶段 | 零改动（`only` 省略 → `[...values()]`，循环体逐字同 HEAD） | — | 不变 ✓ |
| 释放补位（facet `:157`） | 全 Map 快照 | 零改动 | — | 不变 ✓ |

> 窗口分支、`addTarget`、释放 facet 三触发点确实不受影响；`startOpen()` 仍是唯一调用点（文本与运行时都是）。

### 6.3 内部一致性缺陷

| ID | 位置 | 问题 |
| --- | --- | --- |
| C-1（→ F-1） | §8.3 `:337` vs `:342`；与 §8.4 `:349`、§9 `:423`、§8.3 `:344` 自相矛盾 | L3 夹具 `random:()=>0` 却断言「累计 5001 连接均 backoff」；同一设计在 L4 明确写出「0.999 ⇒ delay ≈ 4.995 ⇒ 取样点落在 timeout 与 backoff 之间」的理由，L3 漏用。 |
| C-2（→ F-2） | §10.1 `:444` vs §7.3 `:213` | 门 4 保留「仅 > 窗口 `d→t` 前移 → 按 ADR 登记更新金标」路径，而 §7.3 声明 > 窗口分支零改动——本票改动结构上不可能产生 ADR 登记的那种翻转，该路径对本票是死分支，却留下「以登记为名改金标」的口子。 |

未发现死引用 / 旧 API / 缺失中间层迁移 / 只在附录承认的伪修订。

---

## 7. 状态机与并发攻击

| ID | Initial state | Trigger | Expected behavior | Design gap | Required revision |
| --- | --- | --- | --- | --- | --- |
| SM-1 | ≤ 窗口、ready 时 Map 含 d/f + t（backoff 期 `addTarget`，`peer-connection.ts:312–317` 非 ready 不启动） | `onHelloAck :535` | 严格 Map 序「投影一个、启动一个」 | 无（§7.1 推演成立） | — |
| SM-2 | ≤ 分支循环中，observer 在 `disconnected>targeted` 发射段重入 `addTarget` | 嵌套 `:311` 全 Map 泵 | 嵌套泵可先把已 `targeted` 的后继者置 `opening`，早于尚未投影的前序 `disconnected`；外层循环对已 `opening` 者不再投影（`:805` 检查）、`pumpOpens(c)` 对非 targeted no-op | 与 HEAD 语义相同（SA1 §7.3 `:223` 措辞「语义不变」正确），但**与 `d75bfff` 不全等**（基线 ready-add 只 `startOpen` 新 controller）。observer 为诊断面非控制面（ADR `:79`），O-1 同族 | MINOR：§7.3 把「语义不变」明确为「= HEAD，非 = d75bfff 全等」，避免 SA8 三方复查过度解读（F-5） |
| SM-3 | ≤ 分支循环中，observer 在某 `t>o` 发射段重入 `stop()`/`removeTarget()` | `:271 setState('draining')` 或 controller→`closing/closed` | 后续 controller `state` 非 d/f → 不投影；`pumpOpens(c)` 被守卫（`:826`）或 state 过滤吸收 | 无 | — |
| SM-4 | ≤ 分支循环中，observer 重入 `addTarget(failed ns)` → `requestRebuild`（`:1156 setState('disconnected')` + 全员 `onConnectionLost`） | 外层循环继续 | 后续 `disconnected` controller 被投影 `targeted`（在连接 `disconnected` 态下），`pumpOpens(c)` 守卫 no-op；下次 ready 再泵 | 与 HEAD 逐字相同（HEAD 亦先投影再被守卫吸收）；基线 `d75bfff` 在此处会直接 `startOpen()`（更差） | 无 |
| SM-5 | `pumpOpens(only)` 时窗口已满（嵌套泵占用） | 派生 `countOpening() >= 窗口` | 当前 controller 留 `targeted`，由释放 facet 补位 | 无 | — |
| SM-6 | L3：A/B 全 in-flight，t=0 武装 open timer；`random:()=>0` | `advanceMs(·,4999)` 再 `advanceMs(·,2)` | 设计断言：恰 1 `open-timeout`、连接 `backoff` | delay = `random() × cap` = 0（`:1117–1122`）；`advanceBy` 以 `at <= deadline` 重扫（`testing.ts:104–119`）→ 0 延迟重拨 timer 在**同一次** `advanceMs(·,2)` 内触发（`:1122–1137`），`namespace-recovery` 经 cleanup barrier `.then(dialNow)`；若随后 `settle()`（§8.0 共通口径）则连接已 `ready`，否则取决于 cleanup 深度的微任务计数 | **F-1（MAJOR）**：A/B 改 `random: () => 0.999`（C3-timeout `:1181` 同款） |
| SM-7 | L4 no-sink：首个 open timer 到期 | `finalize → setState('failed')` → 泵补位 ns3 → `requestConnectionRecovery` → `onTemporaryFailure('namespace-recovery')` | 补位者随即被投影 `disconnected`、timer 清除；恰 1 timeout；backoff | 设计未断言「timeout 后绝无新 opening」（与 SA6 O5 一致） | 无 |
| SM-8 | L5：ns1 `opening` 且 peer `registry.open` 被 gate 扣住 | `removeTarget(ns1)` → `closing` + CLOSE + `armTimer('close')`；之后 `releaseGate` | `startOpen` 续体仍发 OPEN（O-1 同族）；Hub 对已 CLOSE 的 ns 回 `NAMESPACE_REOPEN_REQUIRES_RECONNECT`；peer 在 `closing` 对入站 ERROR 静默（`peer-namespace.ts:1115–1118`）；close memo 由 CLOSE_OK/closeTimeout 结算 | 设计只断言 peer 侧边沿，不断言 Hub ERROR 为空——与 C3-removeTarget `:1227–1264` 同形，可行 | 无 |
| SM-9 | L6：失联 → `:1113 setState('backoff')` 先于 `:1114–1116` 循环 | 释放通知 | 泵守卫吸收；全员 `disconnected`；重连两阶段 `[5×d>t, ns1 t>o, ns2 t>o]` | 「失联后再无 `>opening`」未给分界（F-3） | MINOR |
| SM-10 | L7/L8：gate 在 ready2 冻结 | `settle()` 不推进假 timer、不冲刷 defer 泵（`harness.ts:250–254`） | 边沿数组恰 6/11/7 项 | 无 | — |
| SM-11 | L3 两次 `boot` 共存 | 全局 `deferPumps` 集合被任一 `settleUntil` 统一冲刷（`harness.ts:241–247`） | 幂等无害；每 node 独立 scheduler（`harness.ts:498–517`），`advanceMs` 只推进 peer scheduler（`driver.ts:618–619`） | 无 | — |

---

## 8. 错误与恢复攻击

| ID | Failure | Current design behavior | Risk | Required revision |
| --- | --- | --- | --- | --- |
| ER-1 | Hub 真实拒答（L1） | `finishTerminal` 先帧后 `-= 1`（`hub-edge-host.ts:570–574`），per-ns 闩锁；peer `finalize('failed','remote-error')` → 释放 → 全 Map 泵补位；连接保持 ready | 精确串可能因微任务交错退化 | 设计已给唯一退化规则（序关系 + 保留「释放→补位」敏感性）✓ |
| ER-2 | no-sink 零应答（L4） | peer 既有 open timer 超时释放 → 恢复轨道；重连首 tick 恰 2 | 若 Hub 误发任何帧 / 出现新事件型 | 断言面完整（`hubKinds === ['HELLO_ACK']`、零 peer→hub ERROR、事件型 ⊆ 冻结集）✓；冻结集未枚举（F-4） |
| ER-3 | open 超时归属（L3） | 恰 1 timeout ∈ in-flight | 取样点不确定（F-1） | 随 F-1 修复 |
| ER-4 | removeTarget 的 close memo 结算（L5） | CLOSE 必上线（连接 ready，`seq>0` → `armTimer('close')`，`peer-namespace.ts:1179–1182`）→ 释放边恒 `opening>closing` | `await closing` 依赖 CLOSE_OK/closeTimeout | 与 C3-removeTarget 同序（gate 放行后再 await）✓ |
| ER-5 | 修复回滚 | revert `peer-connection.ts` 单文件；L7 回红、其余不变 | 无数据/wire/持久化迁移 | ✓ |
| ER-6 | L1–L6/L8 修复前红 | 归类为测试缺陷，改测试不改生产（§9 `:423`） | L3 按现设计**必然**落入此分支 | F-1 |

无静默 fallback / 伪成功：排队是设计内正常路径；`pumpOpens(only)` 的 no-op 条件与全扫形态对该 controller 的处置完全一致。

---

## 9. 契约影响审查

| API or contract | Missing or weak caller handling | Evidence | Required revision |
| --- | --- | --- | --- |
| `pumpOpens()` 三个调用点（`:798`、`:311`、`:157`） | 无 | 省略 `only` → `[...this.controllers.values()]`，循环体逐字不变 | — |
| `PeerNamespaceController.startOpen()` | 无 | 唯一调用点 `:831`；`startOpen` 自带 `intent/state` 守卫（`peer-namespace.ts:349`） | — |
| `channel-state-changed` 消费者 | 仅「≤ 窗口 + 混合 d/t」场景的跨 controller 相对次序恢复 Map 序；15 文件无一覆盖（HEAD 全绿即证） | SA6 §16；本评审 grep 15 文件 | 门 4 保留为零翻转硬门（F-2 收口措辞） |
| Hub 侧 / wire / 公共导出 / 配置键 | 无 | `pumpOpens` 类私有；`src/index.ts` 不动；Hub 文件 DENY | — |
| 测试 driver 缝（`boot` / `createHub` / `wrapHubRegistry` / `limits` / `peerObserver` / `advanceMs`） | 无新缝；`makeNoSinkHub` 经既有 `createHub` 注入点装配 | `driver.ts:516–526` | — |
| `@nomicore/namespace-registry/testing` `RegistryTestScheduler.pending()` | 测试面公开读数，经 `boot` 既有 `timer: peerNode.scheduler` 注入（`driver.ts:547`） | `testing.ts:78–83`；SA6 §7.0 白名单 | 保留为 L3 判别性断言（见 §12） |

---

## 10. 架构一致性与惯例审查

### 责任归属

| Behavior | Expected owner | Design location | Assessment |
| --- | --- | --- | --- |
| 连接级 OPEN 在途泵 / 窗口 / FIFO | `PeerConnectionImpl`（持有 controller Map 与连接态） | §7.1 仍落在 `pumpOpens` 循环体内 | ✓ 行为 Owner 不变 |
| controller 状态迁移 / 释放通知 | `PeerNamespaceController.setState`（`peer-namespace.ts:2210–2231`） | DENY | ✓ |
| OPEN 帧出站 / open timer | `startOpen`（`peer-namespace.ts:348–352`） | DENY | ✓ |

### 相似能力对照

| Similar capability | Existing implementation | Proposed design | Consistent or divergent | Reason |
| --- | --- | --- | --- | --- |
| 连接级 OPEN 泵 | `pumpOpens :825–833`（唯一） | 同一方法增可选形参；备选 B（拆 `pumpOpen` + `admitOpen`）/ C（第二 `startOpen()` 调用点）/ D（改 ADR 迁就实现）均被有理由否决 | 一致 | 最小 diff；C 违反 ADR 决策 2 与 AGENTS `:15`；D 违反 Issue「不得以改测试预期掩盖」 |
| no-sink Hub 装配 | `makeShardedReplicationFacade`（`issue424-sharded-hub.ts:451–492`）| 文件内 `makeNoSinkHub`（真实 `createHubReplicationEdge` + `resolveSessionSink: () => undefined`） | 一致（形状先例） | DENY 禁改既有 fixture 文件；sharded facade 无法表达 no-sink resolver，故文件内装配是唯一零新缝形态 |
| 延迟 OPEN_OK 注入 | `makeOpenGate`（`:176–236`） | 同形复制 | 一致 | — |
| 定时推进 | `advanceMs` → peer scheduler `advanceBy` | 同 | 一致 | — |

### 单一事实源

| Fact | Authoritative source | Derived state | Drift risk |
| --- | --- | --- | --- |
| 在途 OPEN 数 | `state==='opening'` 派生（`:836–842`） | 无新字段 | 零（设计不改） |
| controller 次序 | `controllers` Map 插入序（`set` 唯一插入点 `:307`，无 delete） | `pumpable` 快照 | 零 |

### 生命周期对称性

无新增 acquire/start/subscribe；`pumpOpens(only)` 不持有资源。✓

### 平行机制检查

| Candidate duplicate | Existing path | Proposed path | Disposition |
| --- | --- | --- | --- |
| 第二 `startOpen()` 入口 | `pumpOpens` | 方案 C（已否决） | 不采用 ✓ |
| 第二计数器 | `countOpening()` 派生 | 无 | 不采用 ✓ |
| 新测试 fixture 文件 / 新 driver 缝 | `driver.ts` / `harness.ts` / `issue424-sharded-hub.ts` | 文件内局部 helper | 不新增 ✓（DENY 明确） |

---

## 11. 文件范围审查

| Path or scope issue | Evidence | Required revision |
| --- | --- | --- |
| ALLOW = `peer-connection.ts`（`pumpOpens(only?)` + ≤ 分支调用 + 三处注释）+ 新测试文件 | §15 `:526–531`、§16 `:550–554` | 与正文一致 ✓ |
| 注释同步（§7.4）落在 ALLOW 文件内 | `:802–804`、`:812–824`、`:770–782` | ✓ |
| DENY 含 #478 金标、`peer-namespace.ts`、Hub 文件、配置/导出、规范文档、driver/harness/fixture、其它测试、工程文件 | §15 `:533–544` | 与 Issue「以测试与回归为主」「不得以改测试预期掩盖」一致 ✓ |
| 红灯证据 `wiki/raw/task_479_sa3_red_evidence.md` | §9 步骤 4 | Host-owned wiki，非仓库 diff ✓（#478 先例） |
| follow-up（N1/N2/O-1/真网时序/Hub 排队化） | §1 非目标、§18.2 R6–R8、§18.3 残余 | 未掩盖本票必要项 ✓ |
| 文档同步判定（§11） | ADR `:97` 已写明修复后语义；协议 `:178` 只规范 > 窗口排队；AGENTS `:15` 修复后更成立；CONTEXT `:182–183` 高层描述仍真 | **成立**。`docs/AGENTS.md:13` 义务触发条件是「所述契约变化」——此处契约未变 ✓ |

---

## 12. 验收设计审查

| Requirement or risk | Proposed evidence | Gap | Required revision |
| --- | --- | --- | --- |
| D1 ≤ 窗口混合序 | L7：gate 冻结、精确 6 项 `toEqual`、红灯签名唯一 | 无 | — |
| ⑥(a)(b)(c)/⑩/C3/C4-1 零翻转 | 门 3 | 无 | — |
| AC③ 真实拒答 | L1：5 × `NAMESPACE_UNAUTHORIZED`、每帧带 `namespaceId`、`openingEdgesOf === [ns1..ns5]`、`peakOpening ≤ 2`、连接 ready | 无（退化规则有界） | — |
| AC④(a) FIFO 位于既有等待者之后 | L2：ns5 在 ns3、ns4 之后 | 无 | — |
| AC④(b) 排队不武装 open timer | L3：`pending(B) === pending(A)` + 4999 负控 + 5001 归属 | **取样点与 `random` 冲突**（F-1） | A/B 改 `random: () => 0.999` |
| no-sink | L4 | 事件型冻结集未枚举（F-4） | MINOR |
| AC⑤ remove/lost 恰一次 | L5/L6 | L6「失联后」分界未定义（F-3） | MINOR |
| AC⑤ ≥5 重连首 tick | 门 3（⑩/C3-lost）+ L6 重连段 | 无 | — |
| AC⑥ 登记序 | L8a/L8b + 门 4 | 金标更新路径应关闭（F-2） | MINOR |
| AC⑦/⑧/⑨ | 门 6/7/8/9 | 无 | — |
| 红灯先行可执行性 | §9：写全 → HEAD 仅 L7 红 → 修复 → 9/9 | L3 必然违反而门 | F-1 |
| `scheduler.pending()` 观察面（SA6 R2） | SA6 §7.0 白名单；差分断言（绝对值不进断言） | 可接受。**注意**：时间负控单独不具判别力——若排队 target 被错误武装 open timer，首个到期即触发整连接恢复并清除其余 timer，结果仍是「恰 1 timeout」；因此 `pending()` 是 AC④(b) 的**唯一判别性断言**，不得作为「简化」删除 | 在测试头注登记此依据（Non-blocking） |
| `makeNoSinkHub` 装配（SA6 R3） | 公共类型 + 真实 edge 工厂；形状先例 `issue424-sharded-hub.ts:463–490` | 可接受（宿主侧装配，非 mock） | — |
| 入口真实性 | `vitest.config.ts` include 匹配；包 tsc 含 `test/**` | 无 | — |

---

## 13. Required revisions

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance |
| --- | --- | --- | --- | --- | --- |
| **F-1** | **MAJOR** | 设计 §8.3 `:337`（A/B `random:()=>0`）与 `:342`（「累计 5001 … 连接均 `backoff`」）；源码 `peer-connection.ts:1117–1122`（`delay = random() × cap` → 0）、`:1122–1137`（backoff timer → `namespace-recovery` barrier → `dialNow`）、`packages/namespace-registry/src/testing.ts:104–119`（`advanceBy` 重扫 `at <= deadline` 的新武装 timer）；既有先例 C3-timeout `ws-replication-issue478-open-window.test.ts:1181,1189–1191`（`random:()=>0.999` → `advanceMs(5001)` → `backoff`）；SA1 自身 §8.4 `:349` 的同一推理；§9 `:423`「恰 L7 红」；§8.3 `:344`「修复前预期：绿」 | `random:()=>0` 使退避 delay 为 0，`advanceMs(·,2)` 在触发 open timer 的同一次推进内即触发 0 延迟重拨 timer；若按 §8.0 共通口径在取样前 `settle()`，连接已离开 `backoff`（新连接 ready）→ L3 在 HEAD 确定性红；若不 `settle()`，状态取决于 cleanup barrier 的微任务深度 → 侥幸绿。两种结果都击穿红灯先行门（步骤 3 要求仅 L7 红），并迫使实现侧偏离设计改夹具 | L3 的 A/B 夹具改为 `random: () => 0.999`（与 `backoff: SLOW_BACKOFF`、C3-timeout 同款；`pending()` 相等与 4999 负控不受 `random` 影响，保持不变）；步骤 4 明确「`advanceMs(·, 2)` 后 `settle()` 再取样」。若坚持 `random:()=>0`，则必须删除 `backoff` 断言并显式声明不 `settle()`——不推荐（脆弱） | 修订后的 §8.3 在 HEAD 上 L3 连续 3 次绿；累计 5001 取样时 A/B `connectionState()==='backoff'`、`open-timeout` 恰 1 且 `namespaceId ∈ {ns1,ns2}`、`pending(B)===pending(A)`、4999 零 failure；§9 步骤 3「恰 L7 红」可满足 |

---

## 14. Non-blocking observations

| ID | Severity | Evidence | Problem | Suggested change |
| --- | --- | --- | --- | --- |
| F-2 | MINOR | §10.1 `:444`（「若翻转且仅 > 窗口 `d→t` 前移 → 按 ADR 登记更新金标 + PR 注明」）vs §7.3 `:213`（> 窗口分支零改动）；Issue `:19`「不得以改测试预期的方式掩盖」；`grep` 显示 15 文件无一含字面 `from:'disconnected'` | 本票生产改动不触及 > 窗口分支，ADR 登记的那种翻转结构上不可能由本修复产生；保留「登记更新金标」路径等于给回归留了以登记为名的口子；「零 `from:'disconnected'` 序列翻转」不是可操作口径 | 门 4 改为：「15 文件全绿 = 硬红线；本票不开放任何金标更新路径（ADR 登记路径对 D1 修复不适用）；任何翻转回设计 + SA8 复查」。并把判定落为 vitest 输出行 `Test Files 15 passed (15)`，避免 `passWithNoTests: true` 下过滤器失配的静默通过 |
| F-3 | MINOR | §8.6 `:374`「`channelEdgesAfterReady(events,1)` 在失联后再无 `>opening` 边」 | 「失联后」无分界定义，实现侧各自解释 | 明确为：以 `connection-state-changed{to:'backoff'}` 事件或首个 `opening>disconnected` 边的索引切分，其后 `to==='opening'` 计数为 0 |
| F-4 | MINOR | §8.4 `:352`「`eventTypes(events)` ⊆ 既有型集（局部冻结列表，同 C11 口径）」 | 冻结列表未枚举；实现侧可能写出「实际观测到的集合 ⊆ 实际观测到的集合」式恒真断言 | 在设计中列出期望型集（或指明复制 C11 `:1519–1599` 的冻结列表），并加一条负控说明：若出现 `goaway-received` 等新事件型即红 |
| F-5 | MINOR | §7.3 `:223`「observer 重入：语义不变」；`peer-connection.ts:311`；`git show 1fa4380` 删除行 | observer 在 `disconnected>targeted` 发射段重入 `addTarget` 时，嵌套全 Map 泵仍可让后继 `targeted` 先于前序 `disconnected` opening（D1 形序）——与 HEAD 相同但与 `d75bfff` 不全等；O-1 同族、observer 为诊断面（ADR `:79`），不属本票 | §7.3 改为「与 HEAD 语义相同（非与 `d75bfff` 在 observer 重入下全等）」，并登记为 O-1 家族 follow-up，避免 SA8 把 L7 序读成「任意重入下全等」 |
| F-6 | MINOR | §8.0 `:306`、§8.3 `:340–343`；`peer-namespace.ts:2381–2412`（timeout → `finalize` → `requestConnectionRecovery`）与 `peer-connection.ts:1113–1116`（backoff 先于 `onConnectionLost` 清 timer）恢复轨道会清除其余 open timer | 时间负控（4999 零 failure / 5001 恰 1 timeout）对「排队 target 被错误武装 open timer」**不具判别力**（恢复轨道吸收其余到期 timer）；`pending()` 差分才是唯一判别断言 | 在测试头注与 §8.3 明示「`pending()` 为 AC④(b) 主判别，时间负控为辅」，防止后续以「简化」为名删除 |

---

## 15. 复核指引（给 Controller / SA8）

- F-1 修订只涉及设计 §8.3 一处夹具参数（`random: () => 0.999`）与取样口径措辞，不触及生产面、范围、文档判定；修订后无需重跑完整设计评审，可由 SA1 原位修订 + SA4 在实现评审时核对红灯证据（`task_479_sa3_red_evidence.md` 必须显示「仅 L7 红」）。
- F-2–F-6 可随同一次原位修订一并处理，不阻断。
- 本评审未发现新的 ADR 冲突风险；SA8 复查范围仍为 SA1 §20 列出的 (a)–(f)。
