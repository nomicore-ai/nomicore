# Issue #479 SA1 设计 — OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036）：D1 最小修复 + L1–L8 测试套件 + 集成门

- dispatch：`sa-d89bf189-33fd-44ec-ba8d-3b2df457209d`（mabf-sa1，phase design，iteration 1；iteration 0 = `sa-42d82fde-47f1-45ff-a905-a5e80b31bf4c`）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`（= PR #477 head；父实现 `1fa4380` 已由 PR #480 合入）
- 上游：`wiki/raw/task_479_sa6_acceptance_contract.md`（verdict = **approve**；D1 偏差 §5.3；L1–L8 契约 §7；工作量边界 §8；不变量/风险 §9）
- 评审输入：`wiki/raw/task_479_sa2_review.md`（verdict = **reject**；F-1 MAJOR + F-2…F-6 MINOR；本迭代逐条原位修订，映射见 §19）
- 冲突门禁：`wiki/raw/task_479_sa8_conflict_gate.md`（verdict = **clear**；D1 修复 = 实现回归 ADR 0036 修订段 `:97`，无需 ADR 修订；wire / 公共面 / Hub 侧零触碰。门禁不要求任何设计变更，本迭代未把修订扩大为规范变更）
- 规范：`docs/adr/0036-peer-open-in-flight-window.md`（决策 1–6 + `:93–103` #478 实施修订段）、`docs/protocols/instance-replication-v1.md` §7.1/§17/§24.5、`packages/ws-replication/AGENTS.md:15`
- 本设计只描述设计；**未写任何测试、未改任何生产代码**。

---

## 0. 结论摘要

1. **任务类型** = Bug（#478 实现偏离 ADR 0036 修订段的 ≤ 窗口单遍语义，SA6 登记为 D1）+ 测试覆盖缺口（生命周期边「恰一次释放」与集成门）。Issue body 明示「以测试与回归为主；若发现偏离在本票记录并修复，不得以改测试预期掩盖」。
2. **唯一生产变更面** = `packages/ws-replication/src/peer-connection.ts`：`pumpOpens()` 增加可选 `only?: PeerNamespaceController` 形参（候选集 = `[only]` 或全 Map 快照，守卫/派生计数/过滤/`startOpen()` 调用点两种形态完全共用），`openActiveTargets()` ≤ 窗口分支改为逐 controller `this.pumpOpens(controller)`。功能改动 ≈ 6 行；> 窗口两阶段分支、`addTarget` 触发点、释放 facet、`countOpening()`、`startOpen()` 唯一调用点全部不变；无公共面 / wire / Hub 侧变化。
3. **唯一新文件** = `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`：9 个 `it`（L1–L7 各 1 + L8a/L8b）；**L7 在修复前必红**（红因 = D1 序列差，非 fixture/超时），其余 8 例现状绿。不新增导出 / fixture 文件 / 生产缝，不 mock 被测对象，零源码 grep。
4. **执行序**：写全部测试 → HEAD 上只 L7 红 → 最小修复 → 新文件全绿 → #478 26/26 → 15 个 `channel-state-changed` 文件零翻转 → 全包 103 文件 → real-transport 8/8 → 包 tsc → 根 `pnpm typecheck` → 根 `pnpm test` → `git diff --check`。本机 pnpm 版本门用 `corepack pnpm@10.28.2 …` 直调（首选）或 `--pm-on-fail=ignore`（仅本机）；CI 为根门权威。
5. **文档同步判定**：ADR 0036 / 协议 / 包 AGENTS / README / CONTEXT **均不需改**——D1 修复是让代码回归 ADR `:97` 修订段已写明的语义（「≤ 窗口保留单遍投影一个、启动一个」），不是语义变更；偏差与修复记录在 PR 描述（Issue body 要求）。代码内注释同步两处。
6. **`requiresConflictRecheck: true`（iteration 1 重新判定后维持）**：依据仍是 §7 的生产改动落在 ADR 0036 决策 4 的 ≤ 窗口分支——SA8 冲突门禁（`task_479_sa8_conflict_gate.md` §10）已裁定 verdict = **clear** 并列出实现后核对项 (a)–(f)；复查内容 = ADR `:97` 文本 ↔ 代码 ↔ L7 断言三方一致，而非 ADR 修订。本迭代的修订（F-1…F-6）只改测试夹具参数、断言口径与措辞，**不新增**任何复查触发项（无公共 API / 协议 / wire / schema / 状态机语义 / ADR 冻结面触碰）。协议 / wire / 公共面不触及。

---

## 1. 任务类型、目标和非目标

**类型**：Bug（D1）+ 验收测试缺口。#478 已交付窗口能力（26 it 绿、全包 102/1008 绿）；本票不新增能力。

**目标**
- G1 修复 D1：≤ 窗口（可泵 target 数 ≤ `maxConcurrentOpensPerConnection`）重连时，`openActiveTargets` 恢复 #478 之前 HEAD（`d75bfff`）的「按 Map 序逐 controller：投影一个 → 只启动该 controller」语义；混合 `disconnected + targeted` 场景的 `channel-state-changed` 序列与 OPEN 帧相对顺序恢复为 `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`。
- G2 用新测试钉死 Issue 9 条 AC 的缺口面：AC③ Hub 真实拒答（L1）、AC④ FIFO 位于既有等待者之后 + 排队期零 open timer（L2/L3）、no-sink 零应答 → open 超时释放 → 恢复轨道（L4）、removeTarget / 失联的「恰一次释放 / 无漂移」重放断言（L5/L6）、AC⑥ 事件序登记边界（L7 红线 + L8 登记）。
- G3 集成门：15 个 `channel-state-changed` 文件零金标翻转、#478 26 it、全包、real-transport、根 typecheck / test 全绿。

**非目标**
- 不改 ADR 0036 / 协议 / 包 AGENTS / README / CONTEXT（§11）。
- 不改 `ws-replication-issue478-open-window.test.ts`（金标，Issue「禁改断言」）。
- 不改 Hub 侧（`hub-*.ts` 零 diff）、wire、公共导出面、配置键、`PeerNamespaceHost` facet 声明。
- 不处理既有风险 N1（no-sink 队头 + 整连接恢复的尾部饥饿放大）、N2（mode-1 OPEN_OK 后无 open timer 的槽位占用）、O-1（observer 重入 `removeTarget` 时 `startOpen` 续体仍发 OPEN）、真实网络 ≥5 target 时序（SA6 §9.2 R6–R8；另票）。
- 不新增 real-transport 用例（AC⑦ 明示回归门）。

---

## 2. Owner要求落实

Issue #479 评论 0 条（`wiki/raw/task_479_dispatch.md:18`）。Owner 要求 = Issue body 9 条 Acceptance criteria（`wiki/raw/task_issue-479.md:21–31`）。

| Comment ID | Updated at | Requirement | Design section |
| --- | --- | --- | --- |
| Issue body AC-1（用例③） | 2026-11-29T04:35:03Z | OPEN 被 Hub 以 ns ERROR 拒答 → 槽位释放、下一个排队 target 按序 `startOpen` | §8.1 L1 |
| Issue body AC-2（用例④） | 同上 | ready 且窗口已满 `addTarget` → 立即 `targeted`、不发 OPEN、不武装 open timer；任一在途结算后自动打开（FIFO，位于既有等待者之后） | §8.2 L2 / §8.3 L3 |
| Issue body AC-3（用例⑤） | 同上 | ≥5 活跃 target 断线（temporary failure → backoff）重连后首 tick OPEN ≤ 上界，无上一代残留槽位 | §8.0 回归判定（既有 ⑩ / C3-lost 覆盖；L6 重连段强化） |
| Issue body AC-4（no-sink） | 同上 | `resolveSessionSink` 返回 `undefined` 的 target 在 open 超时后释放槽位并走既有 `NAMESPACE_TIMEOUT` → failed / 恢复轨道；窗口不死锁、不新增超时 | §8.4 L4 |
| Issue body AC-5 | 同上 | `removeTarget` 于 opening 期（→ closing）与连接失联投影（→ disconnected）均释放/归零，无重复释放与计数漂移 | §8.5 L5 / §8.6 L6 |
| Issue body AC-6（事件序登记） | 同上 | 既有 `channel-state-changed` 文件全量回归零翻转；`d→t` 前移仅在 > 窗口；Owner 原文「有翻转按 ADR 登记更新金标并在 PR 注明」。**设计处理（F-2）**：ADR 登记路径是 Issue 为「> 窗口分支被本票改动」预留的；本票生产改动不触及 > 窗口分支（§7.3），该路径对本票结构上不可达 → 门 4 收口为**硬红线**，任何翻转回设计 + SA8 复查，不开放金标更新 | §8.7 L7 / §8.8 L8 / §10 门 4 |
| Issue body AC-7 | 同上 | real-transport 族全绿（回归门，不新增） | §10 门 6 |
| Issue body AC-8 | 同上 | 根 `pnpm typecheck` / `pnpm test` 全绿 | §10 门 7–8（含 pnpm 版本门处置） |
| Issue body AC-9 | 同上 | 测试纪律同 #478；`git diff --check` 干净；PR 不关闭 #476 | §8.0 纪律 / §16 卫生 / §16 PR 描述要求 |

---

## 3. 当前行为与证据锚点

### 3.1 入口与调用链（HEAD `c3e1408`）

| 环节 | 锚点 | 事实 |
| --- | --- | --- |
| ready 入口 | `peer-connection.ts:535` `onHelloAck` → `openActiveTargets()` | 触发点 1 |
| `openActiveTargets` | `:783–810` | 可泵集合 = 活跃且 `targeted\|disconnected\|failed`（Map 序）；`> 窗口` 两阶段（`:792–799`：先全部投影 `targeted`，再一次 `pumpOpens()`）；`≤ 窗口` 单遍（`:801–809`：逐 controller 投影后 `this.pumpOpens()`——**全 Map 泵**） |
| `pumpOpens` | `:825–833` | 守卫 `connState==='ready' && !goawayActive`；遍历 `[...controllers.values()]` 快照；每轮 `countOpening() >= 窗口` 即 `return`；`intent==='active' && state==='targeted'` 才 `startOpen()`（**唯一调用点 `:831`**） |
| `countOpening` | `:836–842` | 派生：遍历 Map 数 `state==='opening'`；无计数器 |
| 触发点 2 | `addTarget :306–318`（ready 分支 `:308–311` → `pumpOpens()`） | 新 controller 在 Map 尾部 |
| 触发点 3 | `peer-namespace.ts:2230` `setState` 在 `from==='opening'` → `host.requestOpenPump()` → facet `peer-connection.ts:157` `() => this.pumpOpens()` | 释放单点；`this.state` 唯一写点 `:2213`，同态早退 `:2211` |
| `startOpen` | `peer-namespace.ts:348–352` | 早退守卫 `intent!=='active' \|\| state!=='targeted'`；同步 `setState('opening')` + `armTimer('open')`（open timer 唯一武装点） |
| 收口先迁连接态 | `onTemporaryFailure :1113→:1114–1116`；`enterBlocked :1083→:1092–1094`；`stop :271→:276–277`；GOAWAY `:628→:658–659` | 收口期释放通知被守卫吸收 |
| #478 前基线 | `git show 1fa4380 -- packages/ws-replication/src/peer-connection.ts`（删除行） | `for controller of [...values()] { if active: if targeted → startOpen(); else if d/f → setState('targeted'); startOpen(); }` —— 严格 Map 序、每轮只启动当前 controller |

### 3.2 D1 现象（SA6 §5.3 / §14 P1，HEAD 3/3 稳定）

窗口 4；Map = `[ns1 disconnected, ns2 disconnected, ns3 targeted, ns4 targeted]`（2 个 live 后断线，backoff 期 `addTarget` 2 个）→ ready2：`pumpable.length = 4`，不 `> 4` → 单遍分支：

```
iter1  ns1: setState('targeted') [ns1 d>t] → pumpOpens() 全 Map：
         ns1 targeted → startOpen [ns1 t>o]；ns2 disconnected 跳过；
         ns3 targeted → startOpen [ns3 t>o]；ns4 targeted → startOpen [ns4 t>o]
iter2  ns2: setState('targeted') [ns2 d>t] → pumpOpens() → ns2 startOpen [ns2 t>o]
iter3/4 ns3/ns4 已 opening → 跳过投影；泵 no-op
```

结果 `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]`；基线 `d75bfff` 为 `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`。OPEN 帧 ns1, ns3, ns4, ns2（非 Map 序）。无状态/计数/1008 错误——纯顺序偏差。

### 3.3 既有测试基座（金标，禁改）

- `ws-replication-issue478-open-window.test.ts` 26 it：⑥(a) fresh 4 target 逐字金标（`:679–720`）；⑥(b) ready 态 add 第 4 个同同步段 `t>o`（`:722–740`）；⑥(c) ≤4 **全 disconnected** 重连逐 controller 交错（`:742–798`，**不覆盖混合 d/t**）；⑩ 7 target 重连（`:312–405`）；C3 七出口（`:1099–1372`）；C4-1（`:1378–1418`）；O7 / C11。
- 局部 helper（`:95–307`、`:1056–1096`）：`makeRecorder / channelEdges / channelEdgesAfterReady / makeLabels / edgeChannelSequence / openingEdgesOf / peakOpening / makeOpenGate / edgeShim / appendTargets / addTargets / statesOf / openingCount / allLive / peerKinds / hubKinds / hubErrorCodes / releaseGate / bootWindowed / failedEvents / backoffEvents`。
- driver 缝（`test/driver.ts`）：`boot :489–607`（`start:false`/`waitFor:'none'`/`createHub`/`wrapHubRegistry`/`limits`/`peerObserver`/`random`/`backoff`/`authorize`）、`advanceMs :618`、`Run.wire/wires/peerNode/hubNode/connectionState/injectHub`（`:254–330`）；`harness.ts`：`settle :250`（300 microtask）、`settleUntil :257`、`makeHubNamespace :526`；注入 scheduler = `createRegistryTestScheduler()`（`harness.ts:504`），其 `pending(): number` 为已武装未触发 timer 数（`packages/namespace-registry/src/testing.ts:78–83`）。

---

## 4. 根因 / 能力缺口

### 4.1 D1 根因链（承接 SA6 §5.3 / §13.1）

| Step | 事实 | 证据 |
| --- | --- | --- |
| 症状 | ≤ 窗口混合 `disconnected+targeted` 重连时 OPEN/事件顺序非 Map 序 | SA6 §14 P1 head 3/3 vs base 3/3 |
| 直接故障点 | `openActiveTargets` ≤ 窗口分支每投影一个 controller 后调用**全 Map** `pumpOpens()`；泵立即启动 Map 中已 `targeted` 的后继者，早于尚未投影的前序 `disconnected` | `peer-connection.ts:801–809`、`:825–833` |
| 触发条件 | ready 时 controller 集合同时含 `disconnected\|failed`（断线投影）与 `targeted`（backoff 期 `addTarget`），总数 ≤ 窗口 | `addTarget :312–317`（非 ready 不启动）；`onTemporaryFailure :1113–1116` |
| 最深根因 | 单遍分支只保留了「投影」的一对一交错，未保留「启动」的一对一交错——泵粒度是整张 Map 而非当前 controller | 同上 |
| 非原因 | 窗口越界 / 1008 / 派生计数 / 释放单点 / 守卫 | P1：4 target 全 live、零 ERROR/close、opening 峰值 4 |

### 4.2 能力缺口链（承接 SA6 §6 / §13.2）

| 缺口 | 现有证据 | 本设计响应 |
| --- | --- | --- |
| AC③ Hub 真实拒答无测试（C3-ERROR 用 `run.injectHub` 注入，`:1145–1150`） | SA6 P4 可行 | L1 |
| AC④(a) 「位于既有等待者之后」（C4-1 无既有等待者）；AC④(b) 排队期零 open timer 无行为断言 | SA6 P6 / P2 可行 | L2 / L3 |
| no-sink 在 peer 窗口侧零覆盖（`:1038` 仅配置接纳负控） | SA6 P3 可行 | L4 |
| remove / lost 缺「恰一次释放 / 无漂移」重放断言 | C3-removeTarget / C3-lost 只断言关键点 | L5 / L6 |
| > 窗口 `d→t` 前移登记未被显式断言（SA4 F1） | ⑩ 隐式产生 | L8（建议，非 AC 硬门） |

---

## 5. 复现和根因承接

| 上游事实 | 证据位置 | 设计响应 |
| --- | --- | --- |
| D1 稳定复现（head 3/3 红、base 3/3 绿）；不依赖随机/时钟 | SA6 §5.3、§10.3、§14 P1 | §7 修复形态；§8.7 L7 以 `random:()=>0` + 假 timer + gate 冻结复刻同一场景（L7 只经 `settleUntil(ready)` 取样、不做时间负控，`random` 值对 L7 无影响；**L3 的 `random` 取值另见 §8.3 F-1 裁定**） |
| 最小修复面 = `openActiveTargets :801–809` + `pumpOpens` 增「only this controller」形参；不得暴露第二个 `startOpen()` 调用点 | SA6 §5.3「最小修复面」 | §7.1–7.3 采纳（可选形参形态）并论证 |
| 决策 1/2/3/5/6 与决策 4 的 > 窗口分支无偏差 | SA6 §5.1 | 零改动（§7.3、§15 DENY） |
| 9 个点名出口 + 3 个附加出口结构上恰一次释放 | SA6 §5.2 | 不改释放机制；L5/L6 补重放断言 |
| L1–L6/L8 现状绿、L7 现状红 | SA6 §8.1 预期列、§14 | §9 红灯先行序以此为硬判定 |
| 根门本机受 pnpm 版本门影响（11.28.5 vs 10.28.2）；CI 权威 | SA6 §4、§17.3、§18 | §10.3 可复现处置 |
| 待设计裁定 4 项：D1 形态 / L3 观察面 / no-sink facade / 根门 | SA6 §18、§21 | §7（pump-one）/ §8.3（接受 `pending()`）/ §8.4（接受 facade）/ §10.3 |

发现的上游矛盾：无。（SA6 §7.1 对 L1 精确串给出「若微任务交错不同只允许退化为序关系断言」的预留，本设计沿用为显式降级规则，见 §8.1。）

---

## 6. SA8约束落实

本票无 `task_479_relevant_decisions.md` / `task_479_conflict_report.md`（Host 未提供；`wiki/raw/` 仅 `task_478_sa8_conflict_gate*.md` 与本票设计后门禁 `task_479_sa8_conflict_gate.md`）。规范性约束来自 #478 SA8 裁定、本票 SA8 设计后门禁（verdict = **clear**，iteration 0，审的是本设计 iteration 0）与本票派发边界：

| 决议或义务 | 设计位置 | 处理方式 | 是否需要设计后冲突复查 |
| --- | --- | --- | --- |
| #478 SA8 R1/R2：ADR 0036 修订段（`:93–103`）= 规范文本，≤ 窗口保留 HEAD 单遍「投影一个、启动一个」；⑥ 硬门 > 描述性登记 | §7、§11 | 代码向修订段回归；**不新增修订**（修订段已精确描述修复后语义） | 是（核对 ADR `:97` ↔ 代码 ↔ L7 三方一致） |
| #479 SA8 设计后门禁（`task_479_sa8_conflict_gate.md` §9/§10）：verdict **clear**；0 hard-conflict / 0 evolution-required；D1 修复 = implements-existing-decision；门禁 §10 列出实现后核对项 (a)–(f) | §7、§11、§15、§20 | 采纳为实现后复查清单；(f)「15 文件零翻转」按 F-2 收口为硬红线（§10.1 门 4） | 是（即 §20 的复查范围；本迭代修订不新增触发项） |
| 门禁 O1（历史证据更正）：#478 实现期 SA8 §3.1 等价论证未覆盖「后继已 `targeted`」情形；建议 PR 描述如实登记 | §16 PR 描述要求 | 采纳：PR 描述增加一句登记（不改任何规范文件） | 否 |
| 门禁 O2（Issue 措辞）：AC-6 括注「`d→t` 前移」按 ADR `:101` 仅适用 > 窗口；PR 描述不得宣称 ≤ 窗口存在前移 | §8.7 / §8.8 / §16 | 采纳：L7 断言 ≤ 窗口**无**前移；PR 描述措辞约束写入 §16 | 否 |
| #478 SA8 复查项 (f)：⑥(c) 硬断言在实现后仍绿 | §9 步骤 4、§18 §9.1-1 | 门禁必检 | 是 |
| #478 SA8 §5 冻结面：wire / 公共事件面 / 公共 API / Hub 侧 / `MAX_CONCURRENT_OPEN_ADMISSIONS` / 配置面 | §15 DENY、§18 §9.1-3 | 零 diff | 否 |
| 派发边界：测试纪律同 #478（外部行为断言、零源码 grep、零 skip/only/todo、零 mock 被测对象、零新缝） | §8.0 | 逐条落实 | 否 |
| `docs/AGENTS.md:10/:13`：显式修订而非静默矛盾；行为变化时更新契约文件 | §11 | 判定：修复后代码与全部规范文本一致，无「契约文件所述契约变化」；PR 描述记录偏差 | 由上行「是」覆盖 |

---

## 7. 设计决策与主要备选方案（D1 修复形态）

### 7.1 决策：`pumpOpens(only?: PeerNamespaceController)`——泵粒度可限定为单个 controller，`startOpen()` 仍只有一个调用点

**接口签名（变更后）**

```ts
// packages/ws-replication/src/peer-connection.ts（class PeerNamespaceControllerImpl 的连接层私有方法）
private openActiveTargets(): void;                                  // 签名不变
private pumpOpens(only?: PeerNamespaceController): void;            // () → (only?)
private countOpening(): number;                                     // 不变
```

**关键分支伪码（变更后；`▸` 标记改动行）**

```ts
private openActiveTargets(): void {
  if (this.goawayActive) return;
  const pumpable = [...this.controllers.values()].filter(
    (c) => c.intent === 'active'
        && (c.state === 'targeted' || c.state === 'disconnected' || c.state === 'failed'),
  );
  if (pumpable.length > this.limits.maxConcurrentOpensPerConnection) {
    // > 窗口：两阶段——不变
    for (const c of pumpable) if (c.state === 'disconnected' || c.state === 'failed') c.setState('targeted');
    this.pumpOpens();                                               // 全 Map 泵（不变）
    return;
  }
  // ≤ 窗口：单遍「投影一个 → 只启动这一个」
  for (const controller of pumpable) {
    if (controller.state === 'disconnected' || controller.state === 'failed') {
      controller.setState('targeted');                              // 投影（不变）
    }
    this.pumpOpens(controller);                                     // ▸ 原为 this.pumpOpens()（全 Map）
  }
}

private pumpOpens(only?: PeerNamespaceController): void {           // ▸ 新增可选形参
  if (this.connStateValue !== 'ready' || this.goawayActive) return; // 守卫：两种形态共用（不变）
  const candidates = only === undefined ? [...this.controllers.values()] : [only];  // ▸ 唯一新增语句
  for (const controller of candidates) {                            // ▸ 迭代 candidates（原为 Map 快照）
    if (this.countOpening() >= this.limits.maxConcurrentOpensPerConnection) return;  // 派生窗口（不变）
    if (controller.intent !== 'active' || controller.state !== 'targeted') continue; // 过滤（不变）
    controller.startOpen();                                         // startOpen() 唯一调用点（不变）
  }
}
```

**修复后 D1 场景逐步**（Map `[ns1 d, ns2 d, ns3 t, ns4 t]`，窗口 4）：iter1 ns1 → `[ns1 d>t]` → `pumpOpens(ns1)` → `[ns1 t>o]`；iter2 ns2 → `[ns2 d>t]` → `[ns2 t>o]`；iter3 ns3（已 targeted，零投影）→ `[ns3 t>o]`；iter4 ns4 → `[ns4 t>o]`。= 基线 `d75bfff` 序 = ADR `:97` 修订段语义 = L7 期望。

### 7.2 为什么是「可选形参」而不是别的

| 方案 | 形态 | 判定 |
| --- | --- | --- |
| **A. `pumpOpens(only?)`（采纳）** | 一个方法；候选集二元（全 Map 快照 / `[only]`）；守卫、`countOpening()`、`intent/state` 过滤、`controller.startOpen()` 四要素在两种形态下是**同一段代码** | 最小 diff（功能 3 处：签名、`candidates` 一行、≤ 分支调用传参）；三个既有调用点（`:798`、`:311`、`:157`）零改动；`startOpen()` 文本上仍只有一个调用点 |
| B. 拆出 `pumpOpen(controller)` + 共享 `admitOpen(c)` | 三方法；需把「窗口满→停止」与「非可泵→跳过」两种结果从 helper 回传 | 更多面、更多分支，可读性不优于 A；否决 |
| C. 在 `openActiveTargets` ≤ 分支内直接 `if (countOpening() < window && ready && !goaway) controller.startOpen()` | 第二个 `startOpen()` 调用点 | **违反** ADR 0036 决策 2「门控 `startOpen()` 本身」与包 AGENTS `:15`「`startOpen()` is reachable only through the connection-level pump」；否决 |
| D. 不修，ADR 追加修订登记「≤ 窗口混合场景允许后继者先 opening」 | 改规范迁就实现 | 违反 Issue「不得以改测试预期的方式掩盖」与 #478 ⑥ 硬门（≤4 事件序逐字不变）；否决（SA6 §18-4 亦要求若不修必须登记并接受顺序变化，本设计选择修） |

### 7.3 不变式论证（SA6 §9.1-4 机制不变量逐条）

| 不变量 | 论证 |
| --- | --- |
| **> 窗口两阶段分支不变** | `:792–799` 零改动；调用 `this.pumpOpens()`（`only` 省略）→ `candidates = [...values()]` → 循环体逐字同 HEAD |
| **`addTarget` 触发点不变** | `:311` `this.pumpOpens()` 零改动 → 全 Map 快照；新 controller 在 Map 尾部，既有等待者先得槽位（FIFO） |
| **释放触发点 / facet 不变** | `peer-namespace.ts:2230` 与 `peer-connection.ts:157` `() => this.pumpOpens()` 零改动 → 释放补位仍是全 Map 快照（补位本就必须扫描整张队列） |
| **`startOpen()` 唯一调用点** | 仍只在 `pumpOpens` 循环体内（`:831`）；方案 C 被否决即是为此 |
| **派生在途计数** | `countOpening()` 零改动；`only` 形态同样在每次 `startOpen()` 前重新派生——若 `pumpable` 之外存在 `opening` controller（结构上 ready 时不可能，但代码不依赖此事实），窗口仍被尊重 |
| **泵守卫** | 第一行零改动，对两种形态同样生效；收口期（连接态已迁 / `goawayActive` 已置）`only` 形态同样被吸收 |
| **三触发点** | 数量与位置不变（`:535→openActiveTargets`、`:311`、`:157`）；`openActiveTargets` 内部的「每 controller 一泵」不是新触发点，是触发点 1 的内部展开 |
| **FIFO = Map 插入序** | ≤ 分支：`pumpable` 是 Map 序过滤，逐个启动 → 严格 Map 序（**这正是 D1 修复**）；> 分支 / `addTarget` / 释放：全 Map 快照序不变。`controllers` 无 delete/重插（`set` 唯一插入点 `:307`） |
| **排队零 open timer** | `armTimer('open')` 唯一在 `startOpen()`（`peer-namespace.ts:352`）；排队 controller 不满足 `state==='targeted'` 的窗口条件即不进入 `startOpen()`——与泵粒度无关 |
| **同态早退 / 幂等** | `setState` 同态早退（`:2211`）；`startOpen()` 自带 `intent/state` 守卫（`:349`）——即使被重复调用亦 no-op |
| **observer 重入** | **与 HEAD 语义相同（非与 `d75bfff` 在 observer 重入下全等）**：嵌套泵（observer 回调经 `addTarget`/`removeTarget`/`stop`）仍由「每轮重新派生 `countOpening()`」吸收。`≤` 分支循环内的 `state` 检查（`:805`）仍必要——**其理由从「前一轮全 Map 泵可能已把后继者置 opening」改为「嵌套泵可能已把后继者置 opening」**；对外层当前 controller，`pumpOpens(controller)` 对非 `targeted` 者 no-op。**全等边界（评审 F-5 / SM-2）**：observer 在某 `disconnected>targeted` 发射段重入 `addTarget` 时，`:311` 的嵌套全 Map 泵仍可先把 Map 中后继的 `targeted` controller 置 `opening`（早于尚未投影的前序 `disconnected`）——这与 HEAD 逐字相同，但与基线 `d75bfff` **不全等**（基线 ready-add 只对**新** controller 直接 `startOpen()`，不扫全 Map；`git show d75bfff:…/peer-connection.ts:281–292`）。observer 为诊断面非控制面（ADR 0036 `:79`），该差异与 O-1 同族、不在本票；登记为 **O-1 家族 follow-up**（§18.3）。L7 断言的是**无 observer 重入**下的 ≤ 窗口序，SA8 三方复查不应把 L7 读成「任意重入下与 `d75bfff` 全等」。 |

### 7.4 代码注释同步（随同一改动落地；属生产文件 diff）

- `:802–804` 行内注释：原文把「前一轮泵可能已把后续 controller 置为 opening（fresh connect 全为 targeted 时首轮泵即按序开窗）」当作设计意图——这正是 D1 的缺陷行为。改为：`pumpable` 是循环前快照；`setState` 的 observer 同步回调可经公共 API 形成同 tick 嵌套泵把后续 controller 提前置 `opening`，对已 `opening` 者再投影会破坏「投影一个、启动一个」的 HEAD 单遍语义（issue #479 D1：本分支的启动半步只作用于当前 controller）。
- `:812–824` `pumpOpens` doc 注释：追加 `issue #479（D1）` 段——`only` 的语义（限定本轮只尝试该 controller；省略 = 全 Map 快照）、为何需要（泵粒度 = 整张 Map 会让已 `targeted` 的后继者抢在尚未投影的前序 `disconnected` 之前 opening）、两种形态共用守卫/派生计数/过滤/`startOpen()` 调用点。
- `:770–782` `openActiveTargets` doc 注释：文字「保留实施前 HEAD 的单遍『投影一个、启动一个』顺序（`startOpen()` 仍经 `pumpOpens()` 唯一门）」修复后为真，可不动；建议在 ≤ 窗口行尾补「（issue #479 D1：启动半步 = `pumpOpens(controller)`）」以便追溯。

---

## 8. 测试设计（唯一新文件 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`）

### 8.0 共通约定

**纪律（AC-9 / SA6 §7.8 / #478 C13）**：只断言外部行为（wire 帧 / close code / observer 事件 / `getNamespaceState` / `getConnectionState` / 注入 scheduler 读数）；零源码 grep；零 `skip/only/todo`；零 env override / fallback / 吞错；零 `vi.mock` 被测对象（真 peer、真 Registry/Runtime、真 `createHubReplicationEdge`）；只用既有 driver 缝；零新导出、零新 fixture 文件、零新生产缝。文件头注释按 #478 体例写明契约来源（`wiki/raw/task_479_sa6_acceptance_contract.md` §7）与红灯先行（L7）。**文件头注释另须明示（评审 F-6）**：「L3 的 `scheduler.pending()` 差分是 AC④(b) 的**主判别**断言，时间负控（4999 零 failure / 5001 恰 1 timeout）为**辅**、单独不具判别力——后续不得以『简化』为名删除 `pending()` 断言」，理由见 §8.3。

**「同 tick」口径**：`await settleUntil(<谓词>)` 后 `await settle()`（300 microtask）；Hub gate 保持不放行 / no-sink 零应答；零 real sleep；「首 tick」取样后再 `settle()` 一次断言计数不变。

**可诊断断言消息**：统一 `expect(actual, msg)`，`msg = 'L<i> <目的>｜states=[ns1:opening, ns2:targeted, …]｜edges=[…]'`（经局部 helper `statesLabel()` / `edgeChannelSequence()` 拼接），失败时能直接区分「顺序错 / 计数错 / 未释放 / 多释放 / 出现新事件」。

**局部 helper 清单（文件内闭包；从 #478 测试同形复制，不导出）**

| helper | 来源 / 新增 | 用途 |
| --- | --- | --- |
| `FAST_BACKOFF`、`SLOW_BACKOFF`（同值 `{5,20,500}`，差别在 `random`）、`DEFAULT_OPEN_TIMEOUT_MS = 5_000`、`NS_STATES` | 复制 | 常量 |
| `makeRecorder`、`channelEdges`、`channelEdgesAfterReady`、`makeLabels`、`edgeChannelSequence`、`openingEdgesOf`、`peakOpening` | 复制（`:97–174`） | 事件记录 / 标签 / 序列化 / 重放峰值 |
| `makeOpenGate` + `OpenGate` | 复制（`:176–236`） | per-ns Hub `registry.open` 门闩 |
| `edgeShim`、`appendTargets`、`addTargets`、`statesOf`、`openingCount`、`allLive`、`peerKinds`、`hubKinds`、`hubErrorCodes`、`releaseGate`、`bootWindowed`（`limits` 直接传字面量——#478 已把键并入 `ReplicationLimits`，无需 `withLimit` cast）、`failedEvents`、`backoffEvents` | 复制（`:239–307`、`:1056–1096`） | 夹具 / 读数 |
| `edgeCount(edges, labelOf, label, from, to): number` | **新增** | `label:from>to` 边计数（「恰一次」断言） |
| `releaseEdgesOf(edges, labelOf, label): string[]` | **新增** | 某 target 全部 `opening→*` 边的 `to` 列表（每 episode 恰一次） |
| `hubErrorFrames(run, wireIndex=-1): Array<{code; namespaceId}>` | **新增** | 解码 hub→peer `ERROR` 帧（L1：全部带 `namespaceId`、code 列表） |
| `observerTypes(events): string[]` | **新增** | observer 事件 `type` 去重 + 字典序排序（L4 精确集断言；评审 F-4） |
| `lostBoundaryIndex(events): number` | **新增** | L6「失联后」分界索引（评审 F-3；定义见 §8.6） |
| `statesLabel(run, ids, labelOf): string` | **新增** | 断言消息用的 states 文本 |
| `makeNoSinkHub(options: HubReplicationOptions): HubReplication` | **新增**（L4 专用） | 见 §8.4 |
| `bootMixedReconnect({ window, liveCount, addedCount })` | **新增**（L7/L8a/L8b 共享） | 见 §8.7 |

**L4 facade `makeNoSinkHub` 形状**（宿主侧装配，非 mock：edge 工厂 / peer / Registry 全真；形状先例 `makeShardedReplicationFacade().replication`，`test/issue424-sharded-hub.ts:463–490`；公共类型 `createHubReplicationEdge` / `HubReplicationEdgeConnection` / `HubConnectionState` 已由 `src/index.ts:13,53,87` 导出）：

```ts
function makeNoSinkHub(options: HubReplicationOptions): HubReplication {
  const factory = createHubReplicationEdge({
    instanceId: options.instanceId, timer: options.timer, authorize: options.authorize,
    resolveSessionSink: () => undefined,          // ADR 0036 决策 5 / SD-5：no-sink 部署选择 → 零 wire 应答
    verifyToken: options.verifyToken,
    ...(options.limits   !== undefined ? { limits: options.limits } : {}),
    ...(options.timeouts !== undefined ? { timeouts: options.timeouts } : {}),
    ...(options.observer !== undefined ? { observer: options.observer } : {}),
    ...(options.clock    !== undefined ? { clock: options.clock } : {}),
  });
  const edges = new Map<HubReplicationEdgeConnection, HubConnection>();
  const project = (edge: HubReplicationEdgeConnection): HubConnection => ({
    get state(): HubConnectionState { return edge.state; },
    get peerInstanceId(): string | undefined { return edge.peerInstanceId; },
    close: (code, reason) => edge.close(code, reason),
  });
  let closeTail: Promise<void> | undefined;
  return {
    async accept(transport, request) {
      const edge = await factory.accept(transport, request);
      if (edge === undefined) return undefined;
      const connection = project(edge); edges.set(edge, connection); return connection;
    },
    get connections(): readonly HubConnection[] { return [...edges.values()]; },
    async revoke(instanceIdentity, namespaceId) {
      for (const edge of edges.keys())
        if (edge.authenticatedInstanceId === instanceIdentity) await edge.revokeNamespace(namespaceId);
    },
    async requestReauth(instanceIdentity) {
      for (const edge of edges.keys())
        if (edge.authenticatedInstanceId === instanceIdentity) edge.beginReauth();
    },
    close(): Promise<void> {
      if (closeTail !== undefined) return closeTail;
      const list = [...edges.keys()];
      for (const edge of list) edge.close(1001, 'hub-shutdown');
      closeTail = Promise.all(list.map((edge) => edge.settle())).then(() => undefined);
      return closeTail;
    },
  };
}
```

**设计裁定（回应 SA6 §18-2/3、§9.2 R2/R3）**
- L3 观察面：**接受** `run.peerNode.scheduler.pending()`。依据：它是 `@nomicore/namespace-registry` 显式 testing surface 的公开读数（`src/testing.ts:78–83`），经 `boot()` 既有注入缝 `timer: peerNode.scheduler`（`driver.ts:547`）接入；不是源码 grep、不 mock 被测对象、不新增缝。**不采用**降级路径；同时保留时间负控（捕捉「排队期被武装更短 timer」的回归）。**判别性分工（评审 F-6）**：`pending()` 差分 = AC④(b) **主判别**；时间负控 = **辅**。原因：若排队 target 被错误武装 open timer，其到期触发 `finalize → requestConnectionRecovery`（`peer-namespace.ts:2404–2411`）→ `onTemporaryFailure` 先 `setState('backoff')` 再 `onConnectionLost` 清除全部 controller timer（`peer-connection.ts:1113–1116`），**恢复轨道吸收其余到期 timer**——结果仍是「恰 1 timeout」，时间负控无法区分；只有 `pending()` 差分能数出多余的武装 timer。
- L4 facade：**接受**测试文件内 `makeNoSinkHub`。依据：ADR 0036 `:63–65` 明文 no-sink 部署路径；全部用公共导出类型；Hub 侧行为由真实 edge 工厂产生。

### 8.1 L1 — AC③：Hub 真实拒答（ns ERROR）释放槽位，FIFO 补位

- **夹具**：`boot({ start:false, waitFor:'none', limits:{ maxConcurrentOpensPerConnection: 2 }, createHub: edgeShim, authorize:{ deny:['*'] }, random:()=>0, backoff: FAST_BACKOFF, peerObserver })`；`ids = await addTargets(run, 5)`；`run.peer.start()`；`settleUntil(ready)` + `settle()`。
- **驱动序**：无 gate；Hub 对每个 OPEN 经真实 authorize → `finishTerminal('NAMESPACE_UNAUTHORIZED')` → ns ERROR 帧（先发帧、同段 `pendingOpenCount -= 1`，`hub-edge-host.ts:565–575`）；peer 收帧 → `finalize('failed','remote-error')` → `setState('failed')` → facet → 全 Map 泵 → 下一个 `targeted` 补位。
- **断言**（全部外部行为）：
  1. 连接 `ready`；`run.wire.peerSideCloseInfo === undefined`；`hubErrorFrames(run)` 恰 5 项，**每项 `namespaceId` 有值**（零连接级 ERROR）；`code` 列表 = `['NAMESPACE_UNAUTHORIZED']×5`；`namespaceId` 顺序 = `ns1..ns5`（= OPEN 到达序）。消息带 code/namespaceId 列表。
  2. `peerKinds(run).filter(k => k==='OPEN_NAMESPACE')` 长度 5，OPEN 的 `namespaceId` 序 = `ns1..ns5`。
  3. `failedEvents(...).filter(cause==='remote-error')` 恰 5（每 target 恰一次）。
  4. channel 边沿（ready 后）：**精确串** `edgeChannelSequence(channelEdgesAfterReady(events,1), labelOf)` `toEqual`
     `[ns1 t>o, ns2 t>o, ns1 o>failed, ns3 t>o, ns2 o>failed, ns4 t>o, ns3 o>failed, ns5 t>o, ns4 o>failed, ns5 o>failed]`（= 每次释放恰好补位 Map 序下一个等待者；P4 四 target 实测同模式）。**唯一允许的退化**（须在测试注释登记原因 + 实测串）：若实现期微任务交错使该精确串不成立，改为序关系断言——`openingEdgesOf === [ns1..ns5]`、每个 `o>failed` 后**紧邻**其补位 `t>o`（`ns_i o>f` 的下一个 `t>o` 标签 = 第一个尚未 opening 的 target）、每 target `t>o` 恰 1 / `o>failed` 恰 1；**不得**放宽到失去「释放→补位」敏感性。
  5. `openingEdgesOf === [ns1,ns2,ns3,ns4,ns5]`；`releaseEdgesOf(ns_i) === ['failed']`（每 i）；`peakOpening ≤ 2`；终态 5 × `failed`；连接仍 `ready`。
- **失败判据**：任一 target 二次 `t>o`；出现 stranded `targeted` 且无后续补位；第 5 个 OPEN 触发连接级 1008；出现 `NAMESPACE_UNAUTHORIZED` 以外的新错误码 / 新事件型。
- **修复前预期**：绿（5 > 2 → 两阶段分支；与 D1 无关）。

### 8.2 L2 — AC④(a)：满窗 `addTarget` 排在既有等待者之后

- **夹具**：`bootWindowed({ targetCount: 4, window: 2, hub: 'edge', peerObserver })` → 首 tick `[opening, opening, targeted, targeted]`；`[added] = await appendTargets(run, 1)`（ns5，Hub namespace 先建）；`allIds/allLabels` 含 ns5。
- **断言**：
  1. `addTarget` 返回后（`settle()`）`getNamespaceState(ns5) === 'targeted'`；`peerKinds(run).filter(OPEN)` 仍 2；`edgeCount(edges, ns5, 'targeted', 'opening') === 0`。
  2. `releaseGate(gate, ids[0])`（ns1）→ `settleUntil(ns3 === 'opening')`；`edgeCount(ns3,'targeted','opening') === 1`；`edgeCount(ns5,'targeted','opening') === 0`（ns5 **不是**补位者）。
  3. `releaseGate(gate, ids[1])`（ns2）→ ns4 `opening` 恰一次；ns5 仍 0。
  4. `releaseGate(gate, ids[2])`（ns3）→ ns5 `opening` 恰一次。
  5. `openingEdgesOf(channelEdges(events,'peer'), allLabels) === [ns1,ns2,ns3,ns4,ns5]`；`peakOpening ≤ 2`；放行 ns4/ns5 gate → `settleUntil(allLive(allIds))`。
- **失败判据**：ns5 在窗口未释放时被启动；跳序（ns5 早于 ns3/ns4）；任一 target 二次 `t>o`；峰值 > 2。
- **修复前预期**：绿（4 > 2 两阶段 + `addTarget` 全 Map 泵不变）。

### 8.3 L3 — AC④(b)：排队期不武装 open timer

- **夹具**（评审 F-1 修订）：同一 `it` 内两次 `bootWindowed`：A = `{ targetCount: 2, window: 2, hub: 'edge', random: () => 0.999, backoff: SLOW_BACKOFF }`（全部 in-flight）；B = `{ targetCount: 5, window: 2, hub: 'edge', random: () => 0.999, backoff: SLOW_BACKOFF }`（2 in-flight + 3 queued）。`random: () => 0.999` + `backoff: SLOW_BACKOFF` 与既有 C3-timeout（`ws-replication-issue478-open-window.test.ts:1181–1182`）同款。两次 `boot` 各注册一个 defer 泵，`settleUntil` 冲刷全部——无害（既有 harness 语义）。
- **为何必须是 `0.999` 而不是 `0`（F-1 根因）**：退避 delay = `Math.max(0, random() × cap)`（`peer-connection.ts:1117–1119`）。`random:()=>0` ⇒ delay = 0 ⇒ 重拨 timer 在 `advanceMs` 内被武装为 `at = now`，而假 scheduler 的 `advanceBy` 以 `at <= deadline` **重扫**同一次推进内新武装的 timer（`packages/namespace-registry/src/testing.ts:106–116`），故 0 延迟重拨会在**同一次** `advanceMs(·, 2)` 内触发：`advanceMs` 返回后若按 §8.0 共通口径 `settle()`，cleanup barrier（`:1131–1136`）已放行 `dialNow()`、连接离开 `backoff` → 步骤 4「连接 `backoff`」在 HEAD 上确定性红；若不 `settle()`，结果取决于 barrier 微任务深度 → 侥幸绿。两种结果都击穿 §9 步骤 3「恰 L7 红」。`random:()=>0.999` ⇒ delay = `0.999 × min(maxMs, baseMs × 2^(attempts−1))` = `0.999 × 5` ≈ **4.995ms**（`SLOW_BACKOFF.baseMs = 5`，首次重连 attempts=1 ⇒ cap=5），在 t=5000 超时回调内武装 → 到期 ≈ **5004.995**；取样点 5001 落在「timeout 已触发、重拨 timer 未到期」的确定窗口（与 §8.4 L4 同一推理、与 C3-timeout `:1181/:1189` 同款夹具）。
- **断言**：
  1. A states `[opening, opening]`；B states `[opening, opening, targeted, targeted, targeted]`。
  2. **主判别断言（AC④(b)）**：`B.run.peerNode.scheduler.pending() === A.run.peerNode.scheduler.pending()`（消息打印两值与 states）。P2 实测均 3（2 open timer + 1 reset check）；绝对值不进断言（避免把 liveness/reset 策略钉死），只断相等——若排队 target 武装了 open timer，B 比 A 多 3。**此断言是 AC④(b) 的唯一判别性断言，不得删除或「简化」**（理由见 §8.0 裁定与下文步骤 3/4 的负控说明）。
  3. 时间负控（辅）：`advanceMs(A, 4_999)`、`advanceMs(B, 4_999)` 后 `settle()` 再取样——A/B 均**零** `namespace-failed`，states 不变，连接仍 `ready`，`pending()` 仍相等（捕捉「排队期被武装更短 timer」类回归；对「排队期被武装同长 open timer」**不具判别力**，见步骤 4 说明）。
  4. 衔接 C3-timeout：`advanceMs(A, 2)`、`advanceMs(B, 2)`（累计 5001，恰跨首个 open timer 到期点）→ **各自 `await settle()` 排空微任务** → 再取样：A/B 各恰 **1** 个 `namespace-failed{cause:'open-timeout'}`，其 `namespaceId` ∈ in-flight 集（A: ns1|ns2；B: ns1|ns2，**不是** ns3–ns5）；`backoffEvents.filter(reason==='namespace-recovery')` 各恰 1；A/B `connectionState() === 'backoff'`；A/B states 全 `disconnected`、`openingCount === 0`。取样点落在「timeout 已触发、重拨 timer 未到期」的确定窗口内（重拨到期 ≈ 5004.995 > 5001）。**负控说明（F-6）**：此步对「排队 target 被错误武装 open timer」单独不具判别力——首个到期 timer 触发 `finalize → requestConnectionRecovery`（`peer-namespace.ts:2404–2411`）后，`onTemporaryFailure` 先 `setState('backoff')` 再 `onConnectionLost` 清除其余全部 controller timer（`peer-connection.ts:1113–1116`），多余的 open timer 被恢复轨道吸收，结果仍为「恰 1 timeout」。时间负控的真实作用是锁住「timeout 归属 in-flight」与「恰 1 次恢复排程」两件事，判别排队零 timer 只能靠步骤 2。
- **失败判据**：`pending(B) !== pending(A)`；4999 点出现 failure / 连接离开 `ready`；5001 点 timeout 事件数 ≠ 1、`namespaceId` ∉ in-flight 集、连接非 `backoff`、`namespace-recovery` ≠ 1。
- **修复前预期**：绿（A 走 ≤ 分支但全 `targeted`、无混合 d/t，顺序不变；B 两阶段）。修订后步骤 1–4 的取样时点、阈值与断言集合均不依赖 D1 修复——L3 在 HEAD 上确定绿，§9 步骤 3「恰 L7 红」成立。

### 8.4 L4 — no-sink 零应答 → 既有 open 超时释放 → 恢复轨道；窗口不死锁、不新增超时

- **夹具**：`boot({ start:false, waitFor:'none', limits:{ maxConcurrentOpensPerConnection: 2 }, createHub: makeNoSinkHub, random:()=>0.999, backoff: SLOW_BACKOFF, peerObserver })`；`ids = await addTargets(run, 3)`；`start()`；`settleUntil(wires>=1 && ready)` + `settle()`。
- **时序口径**：`openTimeoutMs = 5000`（默认）；`random 0.999` ⇒ 退避 delay ≈ 4.995ms，在 t=5000 超时回调内武装 → 到期 ≈ 5004.995；取样点 `advanceMs(5001)` 落在「timeout 已触发、backoff timer 未 fire」。
- **断言**：
  1. 首 tick：`hubKinds(run)` `toEqual ['HELLO_ACK']`（OPEN 零应答：无 `OPEN_OK`、无 ns/连接级 `ERROR`、无 `GOAWAY`）；states `[opening, opening, targeted]`；`peerKinds(run).filter(OPEN)` 长度 2；连接 `ready`；`peerSideCloseInfo === undefined`。
  2. `advanceMs(run, 5_001)` + `settle()`：连接 `backoff`；states 3 × `disconnected`；`openingCount === 0`；`failedEvents.filter(cause==='open-timeout')` 恰 **1**（`namespaceId` ∈ {ns1, ns2}）；`backoffEvents.filter(reason==='namespace-recovery')` 恰 **1**；peer→hub 零 `ERROR` 帧（超时是本地 `NAMESPACE_TIMEOUT` 映射，零新 wire）；**事件型冻结集（评审 F-4）**：`[...new Set(events.map((event) => event.type))].sort()` `toEqual` 精确集 `['channel-state-changed', 'connection-backoff-scheduled', 'connection-state-changed', 'namespace-failed']`（peer observer 在本场景可到达的全部型；见下方「冻结集来源」）。
  3. `advanceMs(run, 200)` + `settleUntil(wires>=2 && ready)` + `settle()`：`run.wires.length === 2`；`peerKinds(run)` `toEqual ['HELLO','OPEN_NAMESPACE','OPEN_NAMESPACE']`（首 tick = 窗口 2，无死锁/缩窗）；states `[opening, opening, targeted]`；`hubKinds(run)` `toEqual ['HELLO_ACK']`。
- **冻结集来源与负控（评审 F-4）**：
  - 权威词表 = `ReplicationObserverEvent` 联合的 `type` 字面量集（`src/types.ts:417–985`，35 型，append-only）。本场景（peer 侧：首 tick 2 × `targeted>opening` → open timer 超时 → `finalize('failed')` + `requestConnectionRecovery` → `backoff` + 全员 `onConnectionLost` → 重拨 ready → 2 × `disconnected>targeted`、`targeted>opening`）可到达的型恰为 4 个：`channel-state-changed`（`peer-namespace.ts:2217`）、`namespace-failed`（`:2008`）、`connection-state-changed`（`backoff`/`ready` 迁移）、`connection-backoff-scheduled`（`peer-connection.ts:1121`）。
  - **不用 `⊆` 弱形式**：断言为**精确相等**（去重排序后 `toEqual` 上列 4 型），既拒绝新事件型，也拒绝既有但本场景不可达的型（`goaway-received`、`namespace-error`、`connection-failed`、`send-paused`、`update-*`、`chunked-*`、`bootstrap-*`、`sync-diff-applied`、`identity-conflicted`、`schema-rearm-*`、`event-loop-delay-sampled`、`degraded-bypass-applied`、`auth-upgrade-rejected`、`resync-required` 等任一出现即红）。消息打印实际型集与期望集的差。
  - **与 C11 的关系（澄清）**：C11（`ws-replication-issue478-open-window.test.ts:1519–1599`）冻结的是 `channel-state-changed` **字段集**（`:1541–1548`）与 **wire 帧型集**（`:1554–1573`），**不含** observer `type` 集；因此本断言不是「复制 C11 列表」，而是以 `types.ts` 联合为词表的精确集断言。L4 另复制 C11 的 `channel-state-changed` 字段集断言（`Object.keys(event).sort()` `toEqual ['connectionId','from','namespaceId','side','to','type']`，对 `channelEdges(events,'peer')` 全体）作为字段面负控。
  - **负控语义**：出现 `goaway-received`（Hub 未发 GOAWAY 却被观测到）、`namespace-error`（超时路径不应有 wire ERROR）、`connection-failed`（超时走恢复轨道而非连接失败）、任何 chunked/update/bootstrap 型（no-sink 下无数据面）即红——每一条都对应 ADR 0036 决策 6「不新增事件型 / 零 wire 应答」的一条具体违背。
- **失败判据**：Hub 产生任何 wire 应答；timeout 事件 ≠ 1；出现新超时 / 新错误码 / 观测型集 ≠ 上列精确 4 型（含 `goaway-received` / `namespace-error` / `connection-failed` 任一）；重连首 tick opening ≠ 2（< 2 = 槽位死锁，> 2 = 残留）；无恢复轨道（`namespace-recovery` 退避缺失）。
- **修复前预期**：绿（3 > 2 两阶段；P3 3/3 一致）。

### 8.5 L5 — removeTarget 于 opening 期：恰一次释放、无漂移

- **夹具**：`bootWindowed({ targetCount: 5, window: 2, hub: 'edge', peerObserver })`；首 tick `[opening, opening, targeted, targeted, targeted]`；gate 保持。
- **驱动序**（M2 经验 `#478:1238–1250`）：`const closing = run.peer.removeTarget(ids[0])`（**不 await**）→ `settle()`。
- **断言**：
  1. ns1 ∈ {`closing`, `closed`}；`releaseEdgesOf(edges, ns1)` `toEqual ['closing']`（恰一次释放；CLOSE 必然上线——连接 ready、`seq>0` → `armTimer('close')`，`peer-namespace.ts:1179–1182`——故释放边恒为 `opening>closing`，不用 `closing|closed` 弱形式）。
  2. `edgeCount(ns3, 'targeted', 'opening') === 1`（FIFO 队首补位，与释放同同步段）；ns4/ns5 `targeted`；`peakOpening ≤ 2`。
  3. `releaseGate(gate, ids[0])` → `await closing` → ns1 ∈ {`closing`,`closed`}；放行 ns2..ns5 → `settleUntil(allLive(ids.slice(1)))`；ns1 不复活：全程 `edgeCount(ns1,'targeted','opening') === 1`、ns1 ∉ `live`。
  4. 重放：对 ns2..ns5，`releaseEdgesOf` 各至多 1 个元素且 `edgeCount(·,'targeted','opening') === 1`；`peakOpening ≤ 2`。
- **失败判据**：ns1 出现两个 `opening→*` 边；ns3 未补位或二次补位；ns4/ns5 在释放前 `opening`；峰值 > 2；ns1 复活。
- **修复前预期**：绿。

### 8.6 L6 — 连接失联投影：恰一次释放、归零、重连空窗

- **夹具**：同 L5（含 `peerObserver`）；`opensBefore = peerKinds(run,0).filter(OPEN).length`（2）；`run.wire.closePeerSide(1006, 'network lost')` → `settleUntil(backoff)` + `settle()`。
- **断言**：
  1. `releaseEdgesOf(ns1)`、`releaseEdgesOf(ns2)` 均 `toEqual ['disconnected']`；`openingCount === 0`；5 × `disconnected`；`peakOpening ≤ 2`。
  2. backoff 段零新 `t>o`、零新 OPEN：`peerKinds(run,0).filter(OPEN).length === opensBefore`；**「失联后」的可机器判定分界（评审 F-3）**：令 `k = lostBoundaryIndex(events)` = **peer 侧** `connection-state-changed{side:'peer', to:'backoff'}` 在 `events` 中的首个索引（唯一一次；连接在 L6 中只失联一次）。依据 `peer-connection.ts:1113→1250–1261`：`setState('backoff')` **先于** `:1114–1116` 的 `onConnectionLost` 循环发射，故全部 `opening>disconnected` 释放边严格位于 `k` 之后，分界无歧义。断言：`k >= 0`（分界存在）；`events.slice(k)` 中 `to==='opening'` 的 channel 边计数 **恰 0**（等价于 `events.slice(k).filter(channelEdges peer ∧ to==='opening').length === 0`）；且 `events.slice(k)` 中 `from==='opening'` 的边恰 2（= 窗口，两在途各释放一次）。原「`channelEdgesAfterReady(events,1)` 在失联后再无 `>opening` 边」措辞作废，以上述 `k` 切分为准。
  3. `advanceMs(run, 200)` → `settleUntil(wires>=2 && ready)` + `settle()`：`peerKinds(run).filter(OPEN)` 长度 **恰 2**（= 窗口；`< 2` 即残留槽位的可观察判据）；states `[opening, opening, targeted, targeted, targeted]`；第二代边沿（`channelEdgesAfterReady(events,2)`）精确 `[ns1 d>t, ns2 d>t, ns3 d>t, ns4 d>t, ns5 d>t, ns1 t>o, ns2 t>o]`（5 > 2 两阶段）；`openingEdgesOf(gen2) === [ns1, ns2]`。
  4. 无旧代重复：全程 `edgeCount(ns1,'targeted','opening') === 2`（两代各一）、`edgeCount(ns3,'targeted','opening') === 1`、`edgeCount(ns1,'opening','disconnected') === 1`。
- **失败判据**：某 target 两个 `opening→` 边（重复释放）或同代两个 `t>o`（重复补位）；`k` 不存在（未见 `to:'backoff'`）；`events.slice(k)` 中 `to==='opening'` 计数 > 0（失联后 opening 残留 / 误补位）或 `from==='opening'` 计数 ≠ 2；重连首 tick ≠ 2。
- **修复前预期**：绿。

### 8.7 L7 — **D1 红线**：≤ 窗口混合 `disconnected + targeted` 重连序 = HEAD/ADR 修订段序

- **共享夹具 `bootMixedReconnect({ window, liveCount, addedCount })`**：
  ```ts
  const recorder = makeRecorder(); const gate = makeOpenGate();
  const run = await boot({ start:false, waitFor:'none', limits:{ maxConcurrentOpensPerConnection: window },
    random:()=>0, backoff: FAST_BACKOFF, peerObserver: recorder.observer, createHub: edgeShim, wrapHubRegistry: gate.wrap });
  const firstIds = await addTargets(run, liveCount); gate.disarm(); run.peer.start();
  await settleUntil(ready && allLive(firstIds));            // 首连接全 live（gate 未扣）
  gate.arm(); run.wire.closePeerSide(1006, 'network lost');
  await settleUntil(backoff);
  const appended = await appendTargets(run, addedCount);     // backoff 期 addTarget → 留 targeted（addTarget :312–317）
  const ids = [...firstIds, ...appended];
  await advanceMs(run, 200); await settleUntil(wires>=2 && ready); await settle();   // gate 保持 ⇒ 冻结在 opening
  return { run, ids, gate, labelOf: makeLabels(ids), recorder };
  ```
- **L7 场景**：`bootMixedReconnect({ window: 4, liveCount: 2, addedCount: 2 })` → Map `[ns1 d, ns2 d, ns3 t, ns4 t]`，`pumpable = 4 ≤ 4`。
- **断言**：
  1. **红线**：`edgeChannelSequence(channelEdgesAfterReady(events, 2), labelOf)` `toEqual`
     `['ns1:disconnected>targeted', 'ns1:targeted>opening', 'ns2:disconnected>targeted', 'ns2:targeted>opening', 'ns3:targeted>opening', 'ns4:targeted>opening']`（gate 冻结 ⇒ 数组恰 6 项，无需 `slice`）。消息含实际序列。
  2. `statesOf(run, ids)` `toEqual ['opening','opening','opening','opening']`；`peakOpening ≤ 4`；`wire2` OPEN 帧 `namespaceId` 序 = `[ns1, ns2, ns3, ns4]`。
  3. `gate.releaseAll()` → `settleUntil(allLive(ids))`；`hubErrorCodes(run, 1)` `toEqual []`；`peerSideCloseInfo === undefined`；`openingEdgesOf(channelEdgesAfterReady(events,2)) === [ns1,ns2,ns3,ns4]`。
- **修复前红灯签名（唯一可接受）**：`toEqual` diff 显示实际 `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]`（SA6 §17.2 探针输出的 6 项前缀同形；本设计用 gate 冻结使数组恰为 6 项，红灯为纯顺序差）。`settleUntil` 预算耗尽 / states 不符 / wire 数不符 = **测试缺陷**，不是有效红灯。
- **失败判据（修复后）**：序列非期望；任一 target 非 live；出现 close/ERROR。

### 8.8 L8 — AC⑥ 登记：> 窗口 `d→t` 整体前移（建议，非 AC 硬门；裁剪 L8 不得裁剪 L7）

与 ⑥(c)（全 disconnected、≤ 窗口）和 L7（混合、≤ 窗口）合成 {≤, >} × {全 disconnected, 混合} 2×2 重连序矩阵：

- **L8a（⑩ 同形：全 disconnected、> 窗口）**：`bootMixedReconnect({ window: 4, liveCount: 7, addedCount: 0 })` → ready2 边沿精确 `toEqual` `[ns1..ns7: d>t, ns1..ns4: t>o]`（11 项，gate 冻结）；states `[opening×4, targeted×3]`；`openingEdgesOf(gen2) === [ns1..ns4]`；`releaseAll` → 7 live、零 close/ERROR。
- **L8b（P1b 同形：混合、> 窗口）**：`bootMixedReconnect({ window: 4, liveCount: 3, addedCount: 4 })` → ready2 边沿精确 `[ns1 d>t, ns2 d>t, ns3 d>t, ns1 t>o, ns2 t>o, ns3 t>o, ns4 t>o]`（7 项）；全部 `d>t` 先于首个 `t>o`；states `[opening×4, targeted×3]`。
- **失败判据**：任一 `t>o` 先于某个 `d>t`；`t>o` 非 Map 序；`d>t` 非 Map 序。
- **修复前预期**：均绿（> 窗口分支不变）。

---

## 9. 红灯先行序（交付 3）

| 步骤 | 动作 | 命令（包级，不经 pnpm） | 判定 |
| --- | --- | --- | --- |
| 0 | 依赖就位（worktree 需 `node_modules`；当前已存在） | `ls node_modules/.bin/vitest node_modules/.bin/tsc` | 存在 |
| 1 | 基线：#478 26 it 与包 tsc 在 HEAD 绿 | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false`；`… node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` | 26/26；tsc 0 错 |
| 2 | **写全部 9 个 `it`**（L1–L7、L8a/L8b） | — | — |
| 3 | **修复前运行新文件** | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts --typecheck.enabled=false` | **恰 L7 红**，且 diff = §8.7 签名；L1–L6、L8a/L8b **必须绿**——任一其它红灯 = 测试缺陷，**改测试不改生产**。**红灯先行硬判定（评审 F-1 验收）**：新文件在 HEAD 上连续运行 **3 次**，三次均为「恰 L7 红」；其中 L3 三次均绿——累计 5001 取样时 A/B `connectionState()==='backoff'`、`open-timeout` 恰 1 且 `namespaceId ∈ {ns1,ns2}`、`pending(B)===pending(A)`、4999 点零 failure（§8.3 步骤 1–4） |
| 4 | 留档红灯原始输出（`wiki/raw/task_479_sa3_red_evidence.md` 由实现侧落盘） | — | 含 D1 序列 diff |
| 5 | **最小修复**（§7.1；只改 `peer-connection.ts`） | — | — |
| 6 | 重跑新文件 | 同步骤 3 | 9/9 绿（L7 转绿） |
| 7 | #478 26 it（含 ⑥(a)(b)(c) 硬门、C3、C4-1） | 同步骤 1 | 26/26，零翻转 |
| 8 | 包 tsc（新测试文件在 `tsconfig.include` `test/**/*.ts` 内 → 必须编译通过） | 同步骤 1 | 0 错 |
| 9→ | 15 文件 → 全包 → real-transport → 根门 → diff 卫生 | §10 | — |

**红因归类（设计口径）**：L7 红 = 生产缺陷 D1；L1–L6/L8 若红 ∈ {fixture（`settleUntil` 预算耗尽、gate 未挂起、Hub namespace 未建、**L3 的 `random` 被改回 `()=>0` 或漏 `settle()` 取样**）、断言口径（微任务交错与 §8.1 精确串不同）、入口（import 路径）}——全部是测试侧问题，因为修复只改 ≤ 窗口混合场景的跨 controller 顺序，而这些用例要么走 > 窗口分支（L1/L2/L4/L5/L6/L8a/L8b），要么无混合 d/t（L3-A、L6 两代）。修订后 §8.3 的断言集合、阈值（4999 / 5001）与取样时点（`advanceMs` 后 `settle()` 再取样）均不依赖 D1 修复，故「HEAD 上 L3 绿、仅 L7 红」成立。

---

## 10. 回归与门禁计划（交付 4）

### 10.1 执行顺序与判定（快 → 慢、窄 → 宽；先证红因再修复）

| # | 门 | 命令 | 通过判定 | 失败处置 |
| --- | --- | --- | --- | --- |
| 1 | 包 tsc | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` | exit 0 | 修类型（测试或生产） |
| 2 | 新文件 | `… node_modules/.bin/vitest run packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts --typecheck.enabled=false` | 修复前：仅 L7 红（§8.7 签名）；修复后：9/9 | 见 §9 |
| 3 | #478 26 it | `… vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false` | 26/26 | **红线**：任何翻转回设计；禁改金标 |
| 4 | 15 个 `channel-state-changed` 文件 | `… vitest run <下列 15 文件> --typecheck.enabled=false` | **硬红线**：vitest 输出行恰 `Test Files 15 passed (15)`、零失败、零翻转（评审 F-2 收口；判定落在输出行而非 `from:'disconnected'` 字面过滤） | **任何翻转 = 回设计 + SA8 复查；本票不开放任何金标更新路径**（ADR 登记路径对 D1 修复不适用：§7.3 > 窗口分支零改动，ADR `:89/:101` 登记的那种 `d→t` 前移结构上不可能由本修复产生；Issue「不得以改测试预期的方式掩盖」）。`Test Files` 行数 ≠ 15（过滤器失配）同样视为门失败，避免 `passWithNoTests: true` 静默通过 |
| 5 | 全包 | `… vitest run packages/ws-replication/test --typecheck.enabled=false` | **103 文件 / 1017 用例**（含 L8a/L8b；裁 L8 则 1015）全绿 | 定位到文件 |
| 6 | real-transport 4 文件 | `… vitest run ws-replication-issue243-real-transport ws-replication-issue287-real-transport ws-replication-sa7-issue170-real-transport ws-replication-sa7-issue171-real-transport --typecheck.enabled=false` | 4 文件 / 8 用例 | 红线（AC-7） |
| 7 | 根 `typecheck` | `corepack pnpm@10.28.2 run typecheck`（或 §10.3 备选） | exit 0（14 个 `tsc`） | 修类型 |
| 8 | 根 `test` | `corepack pnpm@10.28.2 test`（`vitest run --typecheck`） | 全绿；`Type Errors: no errors` | 见 §10.3 环境项归类 |
| 9 | 卫生 | `git diff --check`；`git status --porcelain` | 零空白问题；改动集 = ALLOW LIST 两文件（+ Host-owned `wiki/raw/*`） | 修 |

门 4 的 15 文件（均在 `packages/ws-replication/test/`，已 grep 核实恰 15）：`ws-replication-ac3-bootstrap`、`-ac4-reconcile`、`-issue244-ac-red`、`-issue254-ac-red`、`-issue254-timeout-recovery`、`-issue418-edge-session-split-structure`、`-issue418-pending-window-matrix`、`-issue420-session-host-round`、`-issue422-listen-false`、`-issue423-observer-emission-split`、`-issue423-sa7-dynamic`、`-issue451-gamma-observability-anchor`、`-issue478-open-window`、`-observer-red`、`-sa4-f1-f2-f3-red`。

**AC⑤「首 tick OPEN ≤ 上界」的回归判定口径**（不新增用例）：既有 ⑩（7 active / 窗口 4 → 首 tick **恰 4**）与 C3-lost（5 active / 窗口 2 → **恰 2**）按精确值断言；「无上一代残留槽位」的可观察判据 = 首 tick opening **恰等于** `min(window, active)`（计数器残留 ⇒ `< window`）；L6 重连段同口径（恰 2）。

### 10.2 为什么顺序如此

- 步骤 2 在步骤 5 之前：先把「L7 红因 = D1」钉死，修复后 L7 转绿才能归因于修复。
- 门 3/4 在门 5 之前：金标翻转时窄集定位更快；门 3 是 SA8 复查项 (f) 的直接证据。
- 包级命令直接调 `node_modules/.bin/*`，不经 pnpm，**天然免疫版本门**；根门只在最后跑。

### 10.3 本机 pnpm 版本门的可复现处置

事实：`package.json:6` `packageManager: pnpm@10.28.2`；本机 corepack 0.34.5 shim 解析到 pnpm **11.28.5**；裸 `pnpm` 报 `This project is configured to use 10.28.2 of pnpm`（本会话实测）。SA6 §4/§17.3：`--pm-on-fail=ignore` 可绕过；根 test 的 8 个 VFSL/DSH CLI 文件在测试内再起 `pnpm` 子进程同样撞门，PATH wrapper 后 7/8 转绿，唯一残余 `packages/vfsl/test/schema-check-cli.test.ts` 1 条 pnpm 11 stderr 回显断言——与 ws-replication 零交集。

| 方案 | 做法 | 适用 | 注意 |
| --- | --- | --- | --- |
| **A（首选，零全局副作用）** | 所有根命令显式指定版本：`corepack pnpm@10.28.2 --version`（期望 `10.28.2`）→ `corepack pnpm@10.28.2 run typecheck` / `corepack pnpm@10.28.2 test` | 本机 | 与 `packageManager` 钉值一致，无冲突；子进程里的裸 `pnpm` 仍走 shim（见 C 的残余） |
| B | `corepack prepare pnpm@10.28.2 --activate` 后裸 `pnpm --version` 应为 10.28.2 | 本机 | 若 shim 仍路由 11.28.5（全局 shim 钉 KGR），退回 A |
| C（SA6 实测） | `pnpm --pm-on-fail=ignore run typecheck` / `pnpm --pm-on-fail=ignore test`；嵌套 pnpm 需 PATH 前置 wrapper（`exec pnpm --pm-on-fail=ignore "$@"`） | 仅本机 | 仍是 pnpm 11 执行；允许且仅允许 `schema-check-cli` 的 pnpm-11 stderr 环境项残余，须 PR 明示 |
| **权威** | CI（pnpm@10.28.2）根门 exit 0 | 判定 | 实现 PR 必须记录 CI 根门退出码；本机任何方案只作预检 |

---

## 11. 文档同步判定（交付 5）

| 文档 | 判定 | 依据 |
| --- | --- | --- |
| `docs/adr/0036-peer-open-in-flight-window.md` | **不需改** | 修订段 `:97` 已写明「≤ 窗口时保留实施前 `openActiveTargets` 的单遍『投影一个、启动一个』顺序（`startOpen()` 仍经连接层泵唯一门，窗口、派生在途计数、释放单点、FIFO 与守卫全部不变）」；`:99`「被收窄的只是 ≤ 窗口时跨 controller 的交错次序」；`:101`「事件序登记仅适用于 > 窗口的重连」。修复后代码**逐字回归**该文本——这是实施缺陷（#478 偏离规范），不是决策修订。`docs/AGENTS.md:13`「行为变化时更新所述契约变化的规范文档」：此处**所述契约未变**（变的是代码向契约靠拢），故无更新义务。追加「实施史」注释（#478 偏离 / #479 修复）不是 ADR 职责，记录载体 = PR 描述（Issue body「在本票 PR 中记录并修复」）。 |
| `docs/protocols/instance-replication-v1.md` §7.1 / §17 / §24.5 | **不需改** | §7.1 `:178` 只规范 > 窗口的排队与补位；对 ≤ 窗口重连的跨 controller 次序无规范性陈述；§17/§24.5 与本次改动零交集。wire 零变化。 |
| `packages/ws-replication/AGENTS.md:15` | **不需改** | 边界行「FIFO over controller insertion order = `addTarget` order」在修复后**更加成立**（D1 正是对该句的违反）；无新纪律。 |
| `packages/ws-replication/README.md`、`CONTEXT.md:182–183` | **不需改** | README 无窗口章节；CONTEXT Peer 条目的高层描述（拿不到槽位留 targeted 按序等待）修复后仍真。 |
| 代码内注释（`peer-connection.ts` `:802–804`、`:812–824`、建议 `:770–782`） | **需改（随生产改动）** | `:802–804` 原注释把 D1 缺陷行为（前一轮全 Map 泵预启动后继者）写成设计意图，修复后为假；`:812–824` 需登记 `only` 语义（§7.4）。 |
| PR 描述（非文件） | **需写** | 记录 D1 偏差（现象 / 根因 / 修复形态 / L7 红绿证据）、`Refs #476` / `Part of #476`（**不** `Closes #476`）、引用 #479、CI 根门退出码。 |

---

## 12. 接口、状态机和数据流

- **接口**：`PeerConnectionImpl.pumpOpens` 为类私有方法，签名 `()` → `(only?: PeerNamespaceController)`；无公共类型 / 导出 / 配置变化。
- **状态机**：`PeerNamespaceState` 边集合不变（`targeted→opening`、`opening→X` 等）；controller FSM 唯一迁移点 `setState` 不变。唯一变化 = ≤ 窗口混合重连时跨 controller 的 `targeted→opening` 边**相对次序**（恢复为 Map 序）。
- **数据流路线**（只列受影响的一跳；其余路径零变化）：

| 路线 | 触发者与输入 | 写入或创建点 | 转换与边界 | 存储/传输 | 读取/投影点 | 可观察结果 | 错误与清理 | 验收锚点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ready2 ≤ 窗口混合重连的 OPEN 启动序 | `onHelloAck` → `openActiveTargets`；输入 = Map `[ns1 d, ns2 d, ns3 t, ns4 t]` | `controller.setState('targeted')`（投影）→ `pumpOpens(c)` → `c.startOpen()` | 每 controller 一泵（原：每 controller 一全 Map 泵） | OPEN 帧字节 / 顺序不变（`peer-namespace.ts:410` 出站点不变） | observer `channel-state-changed`；wire `OPEN_NAMESPACE` 序 | `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`；OPEN ns1, ns2, ns3, ns4 | 无新错误路径；守卫/窗口 no-op 语义同前 | L7；⑥(a)(b)(c)；⑩；L8a/L8b |

---

## 13. 错误、恢复、并发和幂等

- **错误**：无新错误路径。`pumpOpens(only)` 在守卫关闭 / 窗口满 / `only` 非 `active`·`targeted` 时 no-op——与全扫形态对该 controller 的处置完全一致；不存在「静默 fallback」（排队是设计内的正常路径，不是降级）。
- **恢复 / 回滚**：回滚 = revert `peer-connection.ts` 单文件 diff（L7 回红、其余不变）；无数据 / 持久化 / wire 迁移。
- **并发 / 重入**：observer 同步回调经公共 API 的嵌套泵语义不变（每轮重新派生 `countOpening()`）；外层 ≤ 分支循环的 `state` 检查防止把嵌套泵已置 `opening` 的 controller 再投影回 `targeted`（§7.3 末行）。假 timer + 内存 transport（每帧 `queueMicrotask`）下全部用例确定性（SA6 §12：P1/P1b/P2/P3/P4/P6 多次运行一致）。
- **幂等**：`setState` 同态早退；`startOpen()` 自带守卫；`controllers` Map 无 delete/重插。

---

## 14. 调用方影响矩阵

| 调用方 | 当前处理 | 设计后处理 | 所需改动 | 证据 |
| --- | --- | --- | --- | --- |
| `openActiveTargets` > 窗口分支 | `this.pumpOpens()` 全 Map 快照 | 同（`only` 省略） | 零 | `peer-connection.ts:798` |
| `openActiveTargets` ≤ 窗口分支 | `this.pumpOpens()` 全 Map 快照（D1） | `this.pumpOpens(controller)` | 改 1 处调用 + 注释 | `:808`、`:802–804` |
| `addTarget` ready 分支（触发点 2） | `this.pumpOpens()` | 同 | 零 | `:311` |
| facet `requestOpenPump`（触发点 3；`peer-namespace.ts:2230` 唯一调用） | `() => this.pumpOpens()` | 同 | 零 | `peer-connection.ts:157` |
| `PeerNamespaceController.startOpen()` | 唯一调用点 `:831` | 唯一调用点 `:831` | 零 | `:831`；`peer-namespace.ts:348` |
| `countOpening()` | 每轮派生 | 同 | 零 | `:836–842` |
| observer 消费者（`channel-state-changed`） | 混合 ≤ 窗口重连序偏离 Map 序 | Map 序（= #478 前基线） | 零（15 文件无一覆盖该场景，SA6 §16） | §10 门 4 |
| Hub 侧 | — | — | 零 diff | §15 DENY |
| 公共 API / 插件 / 配置 | — | — | 零 | `src/index.ts`、`plugin.ts` 不动 |

---

## 15. 文件范围

### ALLOW LIST

| 路径 | 预期改动 | 原因 |
| --- | --- | --- |
| `packages/ws-replication/src/peer-connection.ts` | `pumpOpens` 增 `only?` 形参 + `candidates` 一行；≤ 窗口分支改 `pumpOpens(controller)`；`:802–804` 行内注释与 `:812–824` doc 注释同步（§7.1/§7.4） | D1 唯一生产修复面 |
| `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` | **新增**：9 个 `it`（L1–L7、L8a/L8b）+ §8.0 局部 helper | 生命周期边覆盖 + D1 红线 + 登记序 |

### DENY LIST

| 路径 | 与任务的关系 | 禁止修改原因 |
| --- | --- | --- |
| `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts` | 金标（26 it，⑥(a)(b)(c) 硬门） | Issue「禁改断言」；#478 SA8 复查项 (f) |
| `packages/ws-replication/src/peer-namespace.ts` | 释放单点 / `startOpen` / `setState` | 机制不变量（SA6 §9.1-4）；无需改 |
| `packages/ws-replication/src/hub-edge-host.ts`、`hub-edge.ts`、`hub-session.ts`、`hub-*.ts` | Hub 侧 | Hub 侧行为零变化（ADR 决策 6；#478 SA8 冻结面） |
| `packages/ws-replication/src/{types,defaults,validate,plugin,index,testing}.ts` | 配置 / 导出面 | 无配置 / 公共面变化 |
| `docs/adr/0036-peer-open-in-flight-window.md`、`docs/protocols/instance-replication-v1.md`、`packages/ws-replication/AGENTS.md`、`README.md`、`CONTEXT.md` | 规范 | §11 判定不需改 |
| `packages/ws-replication/test/{driver,harness,issue424-sharded-hub}.ts` | driver 缝 | 零新缝 / 零 fixture 文件（SA6 §7.0） |
| 其它 `packages/ws-replication/test/*.test.ts` | 既有金标 | 零翻转门（§10 门 4/5） |
| `package.json`、`pnpm-lock.yaml`、`vitest.config.ts` | 工程 | 无依赖 / 配置变化；新文件已被 `include: ['packages/*/test/**/*.test.ts']` 发现 |

---

## 16. 文件级变更清单与 diff 卫生（交付 6）

| 文件 | 变更类型 | 目标内容（一句话） |
| --- | --- | --- |
| `packages/ws-replication/src/peer-connection.ts` | 修改生产 | `pumpOpens(only?)`：候选集 = `[only]` 或全 Map 快照，守卫 / `countOpening()` / 过滤 / `startOpen()` 唯一调用点共用；`openActiveTargets` ≤ 窗口分支逐 controller `pumpOpens(controller)`；注释同步并登记 issue #479 D1 |
| `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` | 新增测试 | 9 个 `it`：L1 Hub 真实拒答 FIFO 补位 / L2 满窗 addTarget 排在既有等待者后 / L3 排队零 open timer / L4 no-sink 超时释放 + 恢复轨道 / L5 removeTarget 恰一次释放 / L6 失联恰一次释放 + 重连空窗 / **L7 D1 红线** / L8a·L8b > 窗口登记序 |
| （无） | 文档 | 不改（§11） |

**卫生要求**：
- `git diff --check` 零输出（无尾随空白 / 无冲突标记）；新文件以换行结尾；无 BOM。
- `git status --porcelain` 的改动集 = 上表两文件（+ Host-owned `wiki/raw/*` untracked）。
- 新测试文件：零 `skip/only/todo`、零 `vi.mock`、零 `readFileSync`/源码 grep、零 `process.env` 读写、零 real `sleep`/native timer；每个 `it` 带 vitest 超时（20_000；含 `advanceMs` 的 L3/L4/L6 用 30_000）。
- PR 描述：记录 D1、引用 #479、`Refs #476` / `Part of #476`（不 `Closes #476`）、CI 根门退出码、红灯证据文件路径。**措辞约束（SA8 门禁 O1/O2）**：(i) 如实登记「#478 实现期 SA8 等价论证的覆盖缺口（后继已 `targeted`）由 #479 SA6 P1 发现并修复」，避免后续引用 #478 实现期报告 §3.1 作为 ≤ 窗口混合场景的正确性依据；(ii) 不宣称 ≤ 窗口重连存在 `d→t` 前移（该前移按 ADR `:101` 仅适用 > 窗口，L8）；(iii) 登记 O-1 家族 follow-up（observer 重入 `addTarget` 嵌套泵与 `d75bfff` 的全等差异，§7.3 F-5）。
- 不执行 `git add/commit/push`（Runner Host 职责）。

---

## 17. 验收与验证映射

| 需求或风险 | 现有证据 | 所需行为测试或动态场景 | 预期观察 |
| --- | --- | --- | --- |
| D1：≤ 窗口混合重连序 = HEAD 序 | SA6 P1 head 红 / base 绿 | L7 | 修复前 `toEqual` 红（纯顺序差）；修复后绿 |
| ⑥(a)(b)(c) ≤4 逐字不变 | 26/26 绿 | 门 3 | 26/26，零翻转 |
| AC③ Hub 真实拒答释放 + FIFO | C3-ERROR 仅注入 | L1 | 5 × `NAMESPACE_UNAUTHORIZED` ns ERROR、释放→补位序列、峰值 ≤ 2、连接 ready |
| AC④(a) FIFO 位于既有等待者之后 | C4-1 无既有等待者 | L2 | ns5 在 ns3、ns4 之后 `t>o`；`openingSeq = ns1..ns5` |
| AC④(b) 排队零 open timer | 无 | L3（`random:()=>0.999`，F-1） | **主判别** `pending(B) === pending(A)`；4999 零 failure / `ready` / `pending()` 仍相等；5001（`advanceMs` 后 `settle()` 取样）恰 1 timeout 归 in-flight、`backoff`、`namespace-recovery` 恰 1 |
| no-sink 超时释放 + 恢复轨道 | 无 | L4 | wire 仅 `HELLO_ACK`；恰 1 `open-timeout` + 1 `namespace-recovery`；观测型集精确 4 型（F-4）；重连首 tick 2 |
| AC⑤ removeTarget / 失联恰一次 | C3 两例关键点 | L5 / L6 | 每 episode 恰一个 `opening→X`；每代恰一个 `t→o`；峰值 ≤ 2；重连恰 2；失联后（`k` 切分）`to==='opening'` 恰 0 |
| AC⑤ ≥5 target 重连首 tick | ⑩ / C3-lost | 门 3 | 恰 `min(window, active)` |
| AC⑥ 事件序登记 | 15 文件绿；F1 未锁 | 门 4 + L8a/L8b | **硬红线** `Test Files 15 passed (15)`，任何翻转回设计 + SA8 复查（F-2）；`d→t` 整体先于 `t→o`（> 窗口） |
| AC⑦ real-transport | 8/8 | 门 6 | 8/8 |
| AC⑧ 根门 | SA6 §17 | 门 7/8 | exit 0 / 全绿（CI 权威） |
| AC⑨ 纪律 / 卫生 / tracking | — | 门 9 + 评审 | `git diff --check` 干净；PR 不 `Closes #476` |

---

## 18. 风险、不变量、回滚和残余问题

### 18.1 SA6 §9.1 四条硬不变量——本设计如何保持

| # | 不变量 | 保持方式 | 验证 |
| --- | --- | --- | --- |
| 1 | #478 26 `it`（⑥(a) fresh / ⑥(b) ready add / ⑥(c) 全 disconnected ≤4 重连交错 / ⑩ / C3-ERROR ns3 补位 / C4-1 / O7 / C11） | ⑥(a) fresh：`pumpable` 全 `targeted`，≤ 分支逐 controller 启动 ns1→ns2→ns3→ns4，与原「首轮全 Map 泵一次开四个」**边沿序列与 OPEN 帧序相同**；⑥(b)/C4-1：`addTarget` 路径零改动；⑥(c) 全 disconnected：原代码每轮全 Map 泵本就只启动当前（其余仍 `disconnected`），与新形态逐步相同；⑩/C3：> 窗口分支 / 释放 / `addTarget` 路径零改动 | 门 3 |
| 2 | 15 个 `channel-state-changed` 文件零翻转 | 无一文件覆盖「≤ 窗口 + 混合 d/t」场景（SA6 §16）；修复只改该场景 | 门 4 |
| 3 | wire / 公共面 / Hub 侧零变化 | diff 仅 `peer-connection.ts`（私有方法）+ 新测试；`MAX_CONCURRENT_OPEN_ADMISSIONS === 4`、缺省 4、Hub 不读、peer 不 clamp 全部不动 | 门 9 `git status`；O7/C11 绿 |
| 4 | 机制不变量（派生计数 / `startOpen()` 唯一门 / 释放单点 / 守卫 / 三触发点 / Map 插入序 FIFO / 排队零 timer） | §7.3 逐条论证 | 门 2/3/5 + SA8 复查 |

### 18.2 SA6 §9.2 R1–R8 逐条处置

| ID | 风险 | 本设计处置 |
| --- | --- | --- |
| R1 | D1 未修 → ADR「≤ 窗口逐字不变」不成立 | **修**（§7）；L7 红线（§8.7）；步骤 3→6 红转绿为验收证据 |
| R2 | L3 依赖注入 timer `pending()` | **接受该观察面**（§8.0 裁定：testing surface 公开读数，经既有注入缝）；`pending()` 差分 = AC④(b) **主判别**，时间负控为辅（F-6：恢复轨道吸收多余到期 timer，时间负控单独不具判别力）；不降级、不写伪断言；L3 夹具 `random:()=>0.999`（F-1） |
| R3 | no-sink facade 装配形态 | **接受**（§8.0 `makeNoSinkHub`：真实 edge 工厂 + 公共类型 + 形状先例）；不 mock 被测对象 |
| R4 | removeTarget「恰一次」受 CLOSE 握手影响 | 不 await + `settle()`；gate 保持至断言点；释放边精确 `['closing']`（CLOSE 必上线）；`await closing` 置于 gate 放行后（§8.5） |
| R5 | 根 `pnpm test` 本机环境 | §10.3：A 首选 / C 备选 / CI 权威；包级门免疫版本门 |
| R6 | N1 no-sink 队头饥饿放大 / N2 mode-1 槽位占用 | 不在本票；L4 不断言 N1、不修 N2；follow-up 登记（PR 描述「已知既有风险」） |
| R7 | O-1 observer 重入 `removeTarget` 续体发 OPEN | 不在本票；L5 不在 observer 回调内 `removeTarget`；§7.3 重入语义「与 HEAD 相同、非与 `d75bfff` 在 observer 重入下全等」（F-5）；**O-1 家族 follow-up** 登记：observer 在 `disconnected>targeted` 发射段重入 `addTarget` 时嵌套全 Map 泵可令后继 `targeted` 先 opening（与 HEAD 同、与基线不同；`d75bfff` ready-add 只 `startOpen` 新 controller） |
| R8 | 真网 ≥5 target 时序 | AC⑦ 回归门 only；不新增 real-transport；follow-up |

### 18.3 本设计自身风险与回滚

| 风险 | 处置 |
| --- | --- |
| L1 精确串因微任务交错不成立 | 契约预留的唯一退化 = 序关系断言（§8.1-4），须注释登记实测串；不得退化为无敏感性断言 |
| L3 两次 `boot` 共存 | 各自独立 node（registry/scheduler/persistence）；defer 泵全局集合被 `settleUntil` 统一冲刷，幂等无害 |
| **L3 夹具 `random` 取值击穿红灯先行门（评审 F-1，已修订）** | 风险原状：`random:()=>0` ⇒ 退避 delay=0 ⇒ `advanceBy` 重扫在同一 `advanceMs(·,2)` 内触发重拨 ⇒ 「连接 `backoff`」在 HEAD 上确定性红或依赖微任务深度侥幸绿 → §9 步骤 3「恰 L7 红」不可满足。处置：A/B 改 `random:()=>0.999` + `SLOW_BACKOFF`（delay≈4.995ms，重拨到期≈5004.995 > 取样点 5001），步骤 4 明确「`advanceMs(·,2)` 后 `settle()` 再取样」（§8.3）。残留风险：实现侧若「照抄」旧夹具或改回 `0`，评审 SA4 以 `task_479_sa3_red_evidence.md`「仅 L7 红」核对；评审项：`grep -c "random: () => 0.999" <新测试文件> >= 2`（L3 A/B） |
| **L4 事件型断言被写成恒真（评审 F-4，已修订）** | 处置：精确相等（去重排序 `toEqual` 4 型）替代 `⊆`；词表 = `types.ts:417–985` 联合；并复制 C11 字段集断言（§8.4）。残留风险：实现侧把期望集写成「从实际观测复制」——评审 SA4 核对期望集字面量 = 设计列出的 4 型 |
| **L6「失联后」分界歧义（评审 F-3，已修订）** | 处置：`lostBoundaryIndex` = peer `connection-state-changed{to:'backoff'}` 首个索引；`setState('backoff')` 严格先于 `onConnectionLost` 循环（`:1113` → `:1114–1116`）⇒ 分界唯一（§8.6） |
| 实现者把 `only` 形态做成第二个 `startOpen()` 调用点 | 评审项：`grep -c "controller.startOpen()" peer-connection.ts === 1`（评审用，非测试断言）；ADR 决策 2 / AGENTS `:15` |
| 回滚 | revert `peer-connection.ts`；L7 回红、其余 8 例与 26 it 不受影响 |

**残余 / follow-up（明确不在本票）**：N1、N2、O-1 家族（含 F-5 登记的 observer 重入 `addTarget` 嵌套泵与 `d75bfff` 的全等差异）、真网时序（SA6 §9.2 R6–R8）；Hub 侧溢出排队化（ADR 0036 被否决方案，另票）。

---

## 19. 评审修订映射

评审输入：`wiki/raw/task_479_sa2_review.md`（iteration 0，verdict = **reject**；F-1 MAJOR + F-2…F-6 MINOR）。本 iteration 1 逐条原位修订如下；行号锚点指本文件修订后的位置。

| Finding | 修订位置 | 处理结果 |
| --- | --- | --- |
| **F-1（MAJOR）** L3 夹具 `random:()=>0` ⇒ delay=0 ⇒ `advanceBy` 重扫在同一次 `advanceMs(·,2)` 内触发重拨 ⇒「连接 `backoff`」在 HEAD 上红或侥幸绿，击穿「恰 L7 红」 | §8.3 夹具（A/B 改 `random: () => 0.999` + `SLOW_BACKOFF`，C3-timeout `:1181–1182` 同款）；§8.3 新增「为何必须是 `0.999` 而不是 `0`」根因段（`peer-connection.ts:1117–1119`、`testing.ts:106–116`、`:1131–1136`）；§8.3 步骤 4「`advanceMs(·,2)` 后 `settle()` 再取样」+ 数值窗口（重拨到期≈5004.995 > 5001）；§8.3 步骤 3 4999 负控加 `settle()`/`ready`/`pending()` 仍相等；§9 步骤 3 加「HEAD 连续 3 次恰 L7 红、L3 三次绿」硬判定；§9 红因归类登记 L3 fixture 变体；§18.2 R2 / §18.3 新增风险行 | **已落实**。`pending()` 相等与 4999 时间负控保留不变；修订后 §8.3 断言集合 / 阈值 / 取样时点均不依赖 D1 修复 → HEAD 上 L3 绿、仅 L7 红 |
| **F-2（MINOR）** 门 4 保留「仅 > 窗口 `d→t` 前移 → 按 ADR 登记更新金标」路径，对本票是死分支却留「以登记为名改金标」口子；「零 `from:'disconnected'` 翻转」不可操作 | §10.1 门 4：判定改为 vitest 输出行 `Test Files 15 passed (15)`；失败处置改为「任何翻转 = 回设计 + SA8 复查；本票不开放任何金标更新路径（ADR 登记路径对 D1 修复不适用）」；`Test Files` 行数 ≠ 15 亦视为失败（`vitest.config.ts:16` `passWithNoTests: true` 防静默）；§2 AC-6 行登记 Owner 原文与本设计收口的关系；§17 AC⑥ 行 | **已落实**。比 SA8 门禁 §10(f) 的措辞更严（门禁仍保留「若仅 > 窗口 `d→t` 前移 → 登记」分支）；设计从严的理由 = 本票 > 窗口分支零改动，该翻转结构上不可由本修复产生，出现即意味着有未预期的生产面变化，应回设计而非登记 |
| **F-3（MINOR）** L6「失联后」无可机器判定分界 | §8.6 断言 2：`lostBoundaryIndex(events)` = peer `connection-state-changed{side:'peer',to:'backoff'}` 首个索引 `k`；`events.slice(k)` 中 `to==='opening'` 恰 0、`from==='opening'` 恰 2；依据 `:1113→1250–1261` 先于 `:1114–1116` 发射 ⇒ 分界唯一；§8.0 helper 表新增 `lostBoundaryIndex`；§8.6 失败判据 | **已落实**。原「`channelEdgesAfterReady(events,1)` 失联后再无 `>opening`」措辞作废 |
| **F-4（MINOR）** L4 事件型冻结集未枚举，可能写成恒真 `⊆` | §8.4 断言 2：精确相等 `['channel-state-changed','connection-backoff-scheduled','connection-state-changed','namespace-failed']`（去重排序 `toEqual`）；新增「冻结集来源与负控」块：词表 = `types.ts:417–985` 35 型、4 型可达性逐条锚点、为何不用 `⊆`、与 C11（`:1519–1599` 冻结的是字段集 + wire 型集，非 observer `type` 集）的关系、逐型负控语义；L4 另复制 C11 字段集断言；§8.0 helper `eventTypes` → `observerTypes`（去重 + 排序）；§8.4 失败判据；§18.3 新增风险行 | **已落实**。未按评审「指明复制 C11 列表」处理——因 C11 实际不含 observer `type` 列表，复制会再次落空；改为以类型联合为词表的精确集 |
| **F-5（MINOR）** §7.3「observer 重入：语义不变」未区分 HEAD 与 `d75bfff` | §7.3「observer 重入」行改写为「与 HEAD 语义相同（非与 `d75bfff` 在 observer 重入下全等）」，登记嵌套 `addTarget` 全 Map 泵可令后继 `targeted` 先 opening（与 HEAD 同；基线 ready-add 只 `startOpen` 新 controller，`git show d75bfff:…/peer-connection.ts:281–292`）；注明 L7 断言的是无重入序，SA8 三方复查不应读成任意重入下全等；§18.2 R7 与 §18.3 残余登记 **O-1 家族 follow-up**；§16 PR 描述 (iii) | **已落实**。不改生产行为；不扩大范围 |
| **F-6（MINOR）** 时间负控对「排队 target 被错误武装 open timer」不具判别力（恢复轨道吸收其余到期 timer）；`pending()` 是唯一判别断言 | §8.0 纪律段新增文件头注释要求（`pending()` 主判别、时间负控为辅、不得以「简化」为名删除）；§8.0 设计裁定 L3 行新增判别性分工 + 机制依据（`peer-namespace.ts:2404–2411`、`peer-connection.ts:1113–1116`）；§8.3 步骤 2 标「主判别断言（AC④(b)）」、步骤 3/4 标「辅」并写明负控说明；§18.2 R2 | **已落实** |

---

## 20. 是否需要设计后 ADR 冲突复查

**`requiresConflictRecheck: true`（iteration 1 按修订后内容重新判定，维持）。**

**触发依据（仅来自 §7 生产改动，不来自本迭代修订）**：改动落在 ADR 0036 决策 4「≤ 窗口」分支——#478 SA8 裁定（hybrid 形态、R2 修订段精确性、复查项 (f)）的直接对象，且 `channel-state-changed` 跨 controller 次序是 ADR 后果节明确登记的可观察面（生命周期可观察面的相对次序 ⇒ 属 skill 规则「状态机语义 / 触碰 ADR 冻结面」一类的复查触发）。

**本迭代修订不新增触发项的依据**：F-1（测试夹具参数）、F-2（门禁判定口径）、F-3/F-4（断言分界 / 事件型集）、F-5（措辞 + follow-up 登记）、F-6（判别性说明）全部只改测试设计与文字；无公共 API / 协议 / wire / schema / 持久化 / 状态机语义 / 生命周期所有权 / 失败语义变化；不修订任何 ADR；ALLOW LIST 与 DENY LIST 不变（§15）。

**已完成的复查证据**：`wiki/raw/task_479_sa8_conflict_gate.md`（iteration 0，审的是本设计 iteration 0 的 §7–§11/§15）verdict = **clear**——0 hard-conflict、0 evolution-required；D1 修复 = implements-existing-decision（代码向 ADR `:97` 回归）；ADR / 协议 / 包 AGENTS / CONTEXT「不需改」判定成立；**无需 ADR 修订**。本迭代的修订未触碰该门禁审过的任何生产 / 范围 / 文档判定，门禁结论对本设计仍然有效。

**实现后复查范围**（= 门禁 §10 (a)–(f)，本设计采纳）：(a) ADR `:97–101` ↔ 修复后代码 ↔ L7 断言三方一致，L7 修复前红 / 修复后绿；ADR / 协议 / 包 AGENTS / CONTEXT 零 diff；(b) 机制不变量：`startOpen()` 唯一调用点、`armTimer('open')` 唯一、`this.state` 唯一写点 + 释放通知零改、facet `:157` 零改、`countOpening()` 零改、守卫首行零改、> 窗口分支与 `addTarget` 触发点零改、`peer-namespace.ts` / `hub-*.ts` 零 diff；(c) 冻结面零 diff、改动集 = ALLOW LIST 两文件；(d) 测试纪律：#478 文件零 diff 且 26/26、L7 断言 ≤ 窗口单遍、L8 仅对 > 窗口断言两阶段、L1 退化路径保留敏感性；(e) 注释 `:802–804` / `:812–824` 与修复后代码一致；(f) 15 文件零翻转——**本设计按 F-2 从严：任何翻转回设计，不走登记路径**。

---

## 修订记录（iteration 1）

- dispatch：`sa-d89bf189-33fd-44ec-ba8d-3b2df457209d`；评审输入 `wiki/raw/task_479_sa2_review.md`（verdict = reject）；冲突门禁 `wiki/raw/task_479_sa8_conflict_gate.md`（verdict = clear，不要求设计变更）。
- 修订方式：原位修订 `wiki/raw/task_479_sa1_design.md`，不新建文件；未写测试、未改生产代码、未动评审报告与门禁报告。
- 边界遵守：修订范围 = 测试设计（§8.0 / §8.3 / §8.4 / §8.6）、门禁判定口径（§9 / §10.1）、措辞与 follow-up 登记（§5 / §6 / §7.3 / §16 / §17 / §18 / §19 / §20）。**未**把修订扩大为规范变更：ADR 0036 / 协议 / 包 AGENTS / README / CONTEXT 的「不需改」判定不变，ALLOW / DENY LIST 不变，§7 生产改动（`pumpOpens(only?)` + ≤ 窗口分支 `pumpOpens(controller)` + 注释同步）逐字不变。

### F-1（MAJOR）— L3 夹具 `random` 与取样时点

| 项 | 内容 |
| --- | --- |
| 处置 | A/B 夹具改 `random: () => 0.999` + `backoff: SLOW_BACKOFF`（C3-timeout `:1181–1182` 同款）；步骤 4 明确「`advanceMs(·, 2)` 后 `settle()` 再取样」；保留 `pending()` 相等与 4999 时间负控 |
| 被改动原文锚点 | §8.3「夹具」行（原 `random:()=>0, backoff: FAST_BACKOFF`）；§8.3 断言 2（标「主判别」）；§8.3 断言 3（加 `settle()`/`ready`/`pending()` 仍相等）；§8.3 断言 4（加 `settle()` 取样、`namespace-recovery` 恰 1、states/`openingCount`）；§8.3「失败判据」；§8.3「修复前预期」；§8.3 新增「为何必须是 `0.999` 而不是 `0`」段 |
| 连带修订 | §0 item 6；§5 第一行（L7 的 `random:()=>0` 与 L3 区分）；§9 步骤 3（HEAD 连续 3 次恰 L7 红、L3 三次绿）；§9 红因归类；§17 AC④(b) 行；§18.2 R2；§18.3 新增「L3 夹具 `random`」风险行 |
| 修订后支撑 | §8.3 的断言集合、阈值（4999 / 5001）与取样时点均不依赖 D1 修复；delay≈4.995ms ⇒ 重拨到期≈5004.995 > 5001 ⇒ 取样窗口确定 ⇒ HEAD 上 L3 绿、仅 L7 红 |

### F-2…F-6（MINOR）— 随同一次修订吸收

| Finding | 处置 | 被改动原文锚点 |
| --- | --- | --- |
| F-2 | 门 4 改硬红线：`Test Files 15 passed (15)`；任何翻转回设计 + SA8 复查；不开放金标更新路径；行数 ≠ 15 亦失败 | §10.1 门 4 行；§2 AC-6 行；§17 AC⑥ 行；§20 (f) |
| F-3 | L6「失联后」= `lostBoundaryIndex`（peer `connection-state-changed{to:'backoff'}` 首索引 `k`）；`slice(k)` 中 `to==='opening'` 恰 0、`from==='opening'` 恰 2 | §8.6 断言 2；§8.6 失败判据；§8.0 helper 表（新增 `lostBoundaryIndex`）；§17 AC⑤ 行 |
| F-4 | L4 事件型集精确相等 4 型（词表 `types.ts:417–985`）+ 冻结集来源/负控块 + C11 字段集断言；helper `eventTypes` → `observerTypes` | §8.4 断言 2；§8.4 新增「冻结集来源与负控」块；§8.4 失败判据；§8.0 helper 表；§17 no-sink 行；§18.3 新增「L4 事件型断言」风险行 |
| F-5 | §7.3 observer 重入改「与 HEAD 语义相同（非与 `d75bfff` 在 observer 重入下全等）」+ 全等边界说明 + O-1 家族 follow-up 登记 | §7.3「observer 重入」行；§18.2 R7；§18.3 残余；§16 PR 描述 (iii) |
| F-6 | `pending()` = AC④(b) 主判别、时间负控为辅；文件头注释明示；机制依据登记 | §8.0 纪律段（文件头注释要求）；§8.0 设计裁定 L3 行；§8.3 步骤 2/3/4 标注；§18.2 R2 |

### 其余章节 / 结论不变

- §1 目标 / 非目标、§3 当前行为与证据锚点、§4 根因链、§7.1/§7.2/§7.4 D1 修复形态与备选方案、§8.1 L1 / §8.2 L2 / §8.5 L5 / §8.7 L7 / §8.8 L8、§10.2 / §10.3、§11 文档同步判定、§12 接口/状态机/数据流、§13 错误/恢复/并发/幂等、§14 调用方影响矩阵、§15 ALLOW / DENY LIST、§16 其余卫生要求：**逐字不变**。
- 结论不变：任务类型（Bug D1 + 测试缺口）、唯一生产变更面（`peer-connection.ts` ≈ 6 行 + 注释）、唯一新文件（9 个 `it`）、L7 唯一红灯、执行序（§9 / §10.1 门 1–9 顺序）、文档不需改判定、`requiresConflictRecheck: true`（依据仍为 §7 生产改动；本迭代修订不新增触发项）。
- 新增的从属事实（供 SA4 实现评审核对）：§6 表新增 #479 SA8 门禁行与 O1/O2 行（均为「采纳 / 不改规范文件」）；§16 PR 描述新增 (i)–(iii) 措辞约束。
- `requiresConflictRecheck` 按 §20 重新判定：**维持 `true`**，触发依据仅为 §7 生产改动落于 ADR 0036 决策 4 ≤ 窗口分支（SA8 门禁已裁定 clear 并给出实现后核对项 (a)–(f)）；F-1…F-6 本身不触发复查。
