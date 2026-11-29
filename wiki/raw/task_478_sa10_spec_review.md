# Issue #478 SA10 需求 / 验收契约 / 规范符合性审查 — Peer OPEN 在途窗口

- dispatch：`sa-c0654dce-d430-4736-aa0c-8f4eee28d717`（`mabf-sa10`，phase `spec-review`，iteration 0）
- 固定被审交付：`git diff d75bfff..1fa4380`；base = `spec/476-peer-open-in-flight-window` @ `d75bfff98116571cbb6da1c422e757bc4c6c71d8`；交付提交 = `1fa43804934e1ceda25a2c5ce75e32ae048d1a41`。
- 审查时 worktree HEAD 已前进到 `9ebf6ec`；`1fa4380..HEAD` 仅有 `76bdd04` 的 SA7 证据与 `9ebf6ec` 的 dispatch 记录，生产源码、测试和规范文档相对 `1fa4380` 零变化。本报告严格按 dispatch 指定的 `d75bfff..1fa4380` 判定。
- 需求源：`wiki/raw/task_issue-478.md`（Issue body，0 条 Owner 评论）；规范源：ADR 0036、`docs/protocols/instance-replication-v1.md`；验收契约、设计、SA2/SA3/SA4/SA7/SA8 证据均已读取。
- 方法：只读静态审查最终 diff、源码、测试与文档，核对提交信息和 `git diff --check`；不修改被审实现、不运行测试、不启动服务。动态结果采用 SA7 在 `1fa4380` 与 `d75bfff` 双侧独立重放的证据，而非把 SA3 自述当作唯一依据。

## 1. Verdict

**`approve`。**

- Issue **14/14 项验收标准满足**；没有关键 AC 的 partial / unmet / unachievable 项。
- **BLOCKER 0 / MAJOR 0 / MINOR 2**。两项 MINOR 分别是历史设计工件未完全同步、已动态验证但尚未固化进交付测试的可选加固；均不是实现行为缺口，不阻断 approve。
- 最终 diff 实现了派生在途、`startOpen()` 唯一窗口门、FIFO 泵、单点释放、全部出口与可配置键；事故用例改前红在 1008 根因、改后绿，≤4 三路径由 SA7 证实与 base 字节相同。
- wire、Hub 侧、事件/字段/错误码/状态/状态边和公共导出符号零非授权变化；除 Issue 明确要求的 `limits` 新键外无公共面扩张，无 scope creep。
- ADR 0036 决策 1–6 无未登记偏离；决策 4 的 hybrid 次序收窄已由 append-only 修订段登记，属于 dispatch 明示的已裁定事项，不重复报为缺陷。
- 包 typecheck、包内 102 文件 / 1008 用例全绿及最终版测试在 base 上 16 红 / 10 绿，均有 SA7 独立终验；本次静态复跑 `git diff --check d75bfff..1fa4380` 为 exit 0。root 门按既定裁定交 CI，不作为本地缺陷重复上报。

## 2. Issue 14 项 checkbox 逐条判定表

> 下列行号对应当前 worktree 中与 `1fa4380` 相同的交付文件；测试名均位于 `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`，除特别说明外不再重复路径。

| # | 判定 | 验收点 | 实现与测试证据 / 审查结论 |
|---|---|---|---|
| 1 | **满足** | 新键按 `limits` 键族纪律：类型成员、缺省 4、启动期 TypeError、插件白名单 append-only；Hub 校验携带不读、Edge 常数不变、peer 不 clamp | `ReplicationLimits` 新必填 `readonly number` 及完整语义注释：`packages/ws-replication/src/types.ts:23-66`；冻结缺省 4：`src/defaults.ts:16-37`；`positiveSafeInteger` 的 `Number.isSafeInteger(value) && value > 0` 与 TypeError：`src/validate.ts:16-26,140-160`；`LIMIT_KEYS` 行尾 append：`src/plugin.ts:181`。`⑨-a/b/c`、`C1-4`（测试 `:937-1043`）覆盖缺省、0/-1/1.5/NaN/Infinity/非 number 双入口、插件 apply 与 Hub 两入口。`O7(a)/(b)`（`:1446-1514`）分别证明 Hub=1 仍接纳两个同 tick OPEN、peer=10 如实发 10 OPEN 并撞 1008。全 `src/` 新键读取点仅 `peer-connection.ts:792,828`，无 Hub 读取或 clamp。 |
| 2 | **满足** | 结构守卫：缺省值 ≤ Edge `MAX_CONCURRENT_OPEN_ADMISSIONS`，两侧锁步 | 测试 **`C2：结构守卫——缺省值 ≤ Edge …`**：深导入导出常量、自检常量 4、断言缺省 ≤ 常量，见测试 `:63,946-953`。`hub-edge-host.ts` 不在交付 diff 中；该守卫是允许的源码深导入例外。 |
| 3 | **满足** | 在途派生自 `opening`；门控 `startOpen()`；`from==='opening'` 经内部 facet 单点通知；OPEN_OK / ns ERROR / timeout / removeTarget / 失联 / GOAWAY / fatal 全出口恰一次 | `countOpening()` 每轮遍历 controller 状态，无独立计数器：`peer-connection.ts:835-842`；peer 侧唯一运行期 `controller.startOpen()` 调用在 `pumpOpens()`：`peer-connection.ts:825-833`，旧 `onConnectionReady` 绕门已删除。内部 facet 声明：`peer-namespace.ts:83-88`；唯一通知在 `setState` 写态及 observer 之后：`peer-namespace.ts:2210-2230`，同态早退 + `this.state` 唯一赋值 `:2213` 保证每个 opening episode 恰一次。交付 **C3-OPEN_OK / ERROR / timeout / removeTarget / lost / GOAWAY / fatal / stop**：测试 `:1099-1372`；SA7 逐出口运行时状态与事件记录：`task_478_sa7_final_verification.md:55-70`。timeout 恰 1 事件按 O5 口径，不误报为缺陷。 |
| 4 | **满足** | FIFO；触发点恰三处；`ready && !goawayActive`；离开 ready 无显式清零 | FIFO = Map 插入序快照、每轮重派生：`peer-connection.ts:819-842`；ready 入口 hybrid：`openActiveTargets():783-810`；ready 态新 `addTarget`：`:301-311`；释放入口：`peer-namespace.ts:2230`。守卫恰为 `connStateValue !== 'ready' || goawayActive` 早退：`peer-connection.ts:825-826`；无独立清零逻辑。`②`、`C4-1`、C3 失联/GOAWAY/fatal/stop 覆盖行为；SA7 另以 P10 证实 >窗口时 7 个 `d→t` 先于首个 `t→o`，见 `task_478_sa7_final_verification.md:33-40,95-109`。≤窗口单遍是已批准的 O1 hybrid，不是第 4 触发点或规范偏离。 |
| 5 | **满足** | 用例 ⑩：改前必红、改后必绿；edge 工厂 shim + Hub registry open 扣住 + 7 target；不 1008、全部 live | **`⑩（重连形态）`及`⑩（变体：首次 ready burst）`**：测试 `:312-443`，使用 `createHub: edgeShim`、`wrapHubRegistry: gate.wrap`，重连首 tick 4 OPEN、4 opening + 3 targeted、无 close/ERROR，逐个放行后 7 live。SA7 把**最终版同一测试文件**复制到 `d75bfff` 重放，得到 **16 红 / 10 绿**，其中 ⑩ 红在 blocked / `{1008,'protocol-error'}` / `CONNECTION_POLICY_VIOLATION` / 7 OPEN / 7 disconnected：`task_478_sa7_final_verification.md:158-171`。head 上 ⑩ 全量 + 3 次重复及独立 P10 均绿：同文件 `:84-113`。红灯不是 fixture 或超时。 |
| 6 | **满足** | 用例 ①：10 target + OPEN_OK 延迟；任一时刻 opening ≤4、其余 targeted、同 tick Hub 收到的 OPEN ≤4 | **`①：首 tick 恰 4 opening + 6 targeted + 4 OPEN…`**：测试 `:449-524`，还断言 gate 保持并再次 settle 后 OPEN 不增、observer 重放峰值 ≤4、无第 5 个 `targeted→opening`。SA7 P1 另记录 Hub 到达批次 `[1,1,1,1]`、4 OPEN / 4 opening / 6 targeted：`task_478_sa7_final_verification.md:115-129`。 |
| 7 | **满足** | 用例 ②：逐个 OPEN_OK 后按 `addTarget` 序 FIFO 泵至全部离开 opening | **`②：按 addTarget 序逐个放行…`**：测试 `:530-604`，逐步断言 ns(i+4) 补位恰一次、窗口 ≤4，最终 `targeted→opening` 序列严格为 ns1..ns10 各一次、10 全 live。SA7 P2 记录逐步补位和 OPEN 总数 10、无重复：`task_478_sa7_final_verification.md:122-127`。 |
| 8 | **满足** | 用例 ⑥：≤4 target 的 OPEN 帧时序与 `channel-state-changed` 序逐字不变 | 改前冻结完整金标：测试 `:609-676`；**⑥(a)/(b)/(c)** 分别覆盖 fresh connect 全帧/全事件金标、ready 态同步 add 第 4 个、≤4 重连逐 controller 交错：`:679-798`。SA7 在 base/head 用同一探针对三路径采集 JSON，包含双向帧序、统一 timeline、OPEN 原始字节、channel/connection 事件，三项均 **byte-identical**：`task_478_sa7_final_verification.md:131-139`。 |
| 9 | **满足** | 用例 ⑧：设 2 恰 2 opening；设 10 则 10 target 同 tick 全 opening | **`⑧ N=2` / `⑧ N=10`**：测试 `:804-872`，分别断言 2 opening + 8 targeted + 2 OPEN、10 opening + 0 targeted + 10 OPEN，并最终全 live；两边均用无 4 槽 Edge 上界的 listen 单体 Hub，符合已裁定 O3。SA7 P8 独立重放一致：`task_478_sa7_final_verification.md:141-152`。 |
| 10 | **满足** | 用例 ⑨：非法值构造期 TypeError 响亮；插件路径接受新键 | **`⑨-b`** 对六类非法值逐一跑 Hub/peer 构造入口并接纳 1/4/10：测试 `:955-986`；**`⑨-c`** 走真实 peer 插件 `apply`，合法键发布 ready 服务、非法值 TypeError 且服务 unavailable：`:988-1027`。SA7 P9 还观察到错误消息含 `maxConcurrentOpensPerConnection`：`task_478_sa7_final_verification.md:147-149`。测试未锚消息只是 F4 可选加固，不影响 Issue 所要求的 TypeError 型别验收。 |
| 11 | **满足** | 观测面零变化；wire 零变化；Hub 侧行为零变化 | 最终 diff 对 `src/index.ts`、`src/testing.ts`、`observer.ts`、`frame-io.ts`、`error-mapping.ts`、`hub-*.ts`、`packages/replication-protocol/**` 均为空；`types.ts` 只有授权的 limits 成员追加。**C11** 锁定窗口场景 channel 字段集、OPEN 字段集、既有帧型与状态集：测试 `:1520-1599`；O7 锁定 Hub 不读与 peer 不 clamp。SA7 对运行时公共导出、状态/事件/错误码集合和 wire 帧集复核一致：`task_478_sa7_final_verification.md:173-185`。≥5 仅延迟既有边沿，未新增状态边。 |
| 12 | **满足** | 协议 §7.1 / §17 / §24.5；§15.1/§16 零改动；包 AGENTS.md 边界行 | §7.1 规范性“不得超过 + targeted 按到达序等待 + 排队不武装 timer”：`docs/protocols/instance-replication-v1.md:178`；§17 独立连接级 OPEN 条目（缺省 4 / ≥1 / peer 生效 / Hub 携带不读 / Edge 常数 / 不 clamp / 超上界必 1008 / 结构守卫）：`:587-589`；校验行：`:613`；§24.5“协议 §7.1 已对 peer 立约，Edge 据约收口”：`:1146`。协议 diff 仅 `:178/:587-589/:613/:1146` 四组 hunk，§15.1/§16 零 diff。包边界行：`packages/ws-replication/AGENTS.md:15`。ADR 0036 修订段：`docs/adr/0036-peer-open-in-flight-window.md:93-103`。 |
| 13 | **满足** | 测试只断言外部行为；零源码 grep（结构守卫例外）、零 skip/only/todo、零 mock 被测对象、既有缝且零新缝 | 新测试观察面为公共状态、observer、wire/close、构造 TypeError 和缺省值；局部 gate/edge shim/recorder：测试 `:93-307`，不修改生产缝。构造桩仅用于配置入口：`:877-934`；`vi.fn()` 只位于 `provideNomicoreRegistry` 宿主缝，不是 mock 被测 peer/Hub。对本文件静态检索 `skip/only/todo`、`vi.mock`、fs 读写、真实 sleep 均零匹配；唯一生产源码深导入是允许的 Edge 常量 `:63`。O7 使用既有 `createMemoryDuplexTransport` 公共 testing 面；`driver.ts`、`harness.ts`、`issue424-sharded-hub.ts` 零 diff。 |
| 14 | **满足** | 包 typecheck + 包内全量绿；`git diff --check` 干净；不关闭 #476，且提交只 `Refs #478` | SA7 在交付提交复跑：包 `tsc -p` exit 0、包内 **102 files / 1008 tests passed**、两种 `git diff --check` exit 0：`task_478_sa7_final_verification.md:187-198,228-240`；本审再次静态执行交付 diff 的 `git diff --check`，exit 0。`1fa4380` 提交正文尾部仅 **`Refs #478`**，无 `Closes #476`，也无 `Closes #478`。root `pnpm typecheck` / `pnpm test` 和 `*.test-d.ts` runner 按既定环境裁定交 CI：SA7 `:196-197,252,260-262`，不构成本地 AC 缺陷。 |

## 3. ADR 0036 决策 1–6 与“不做什么”边界

| 决策 / 边界 | 判定 | 最终交付核对 |
|---|---|---|
| D1 可配窗口与 limits 键族 | **符合** | 缺省 4、正安全整数、append-only 白名单、Hub 携带不读、peer 不 clamp，见 checkbox #1/#2/#10；未把 Edge 上界改成配置。 |
| D2 门控 `startOpen()`，queued 留 `targeted` 且不武装 timer | **符合** | 唯一调用点 `peer-connection.ts:831`；timer 仍在 `startOpen()` 内，queued 不进入该调用；①、⑧、C3-timeout 提供行为证据。 |
| D3 派生在途 + `setState` 离开 `opening` 单点释放 + 内部 facet | **符合** | `countOpening():835-842`；`peer-namespace.ts:2230`；facet 未进入 `index.ts` / `testing.ts`。 |
| D4 FIFO、三触发点、守卫、无显式清零 | **符合（含已登记修订）** | 除已批准 O1 hybrid 的 ≤窗口跨 controller 次序外均原样；ADR `:95-103` 明确只收窄该次序，不改变投影语义、FIFO、触发点、守卫或其它决策。 |
| D5 缺省 4 的无竞速前提 | **符合** | 未取 3、未改 Hub 准入/释放代码；缺省 4 与模块常量锁步。 |
| D6 wire / 观测面零变化 | **符合** | 冻结文件零 diff，C11 与 SA7 双侧运行证据闭合。 |
| Issue 非目标 | **符合** | 无 Hub 溢出排队化、无远端 1008 可诊断性改造、无新 wire/事件/错误码/状态、无 Hub 上界可配化、无 clamp、无其它 limits 键语义变化、无 re-add 重排、无宿主节流旁路。 |

**Scope creep 结论：无。** 生产变更仅限 6 个设计 ALLOW 文件；测试金标 4 文件均为纯追加补键/类型断言，`toEqual` 和精确键集语义未放宽；规范变化仅限 Issue/SA8 授权位置。

## 4. 分级发现

### BLOCKER

无。

### MAJOR

无。

### MINOR S10-M1 — 历史设计工件未完全吸收最终裁定；实现与规范本身已一致

- **证据**：`wiki/raw/task_478_sa1_design.md:197` 仍保留 SA8 R1 已废除的“PR 描述 + follow-up 降级路径”；`:257-259` 的 ≤窗口伪代码仍写 `state !== 'targeted'` 投影，SA3 已证明该字面形会把 fresh connect 中已 `opening` 的 controller 再投影并重复 OPEN，实际实现已正确收窄为仅 `disconnected | failed`（`peer-connection.ts:801-808`）；设计 `:598-600` 的评审修订映射仍写“iteration 0 无 SA2”，M6/M8 等也未原位回填。
- **影响**：`wiki/raw/` 是证据而非规范；实际代码、ADR 0036 修订段、协议和测试一致，SA7 无行为偏差。因此这是可追溯性/工件维护 MINOR，**不是 AC #4 或 ADR D4 的实现偏离**，也不重新争议已裁定的 append-only 修订。
- **独立修复面**：只需同步设计历史工件：删除降级路径、将伪码投影条件改为 `state ∈ {disconnected, failed}`、补 `ResolvedLimits` 全量消费者说明及 M1–M9/SA8 R1–R2 映射；无需改生产代码、测试或规范。

### MINOR S10-M2 — 两项行为已被 SA7 证实，但交付测试仍可进一步固化

1. **SA4 F1**：交付 ⑩ 未显式断言 >窗口时“全部 `disconnected→targeted` 先于首个 `targeted→opening`”；SA7 P10 已动态证实该序列（`task_478_sa7_final_verification.md:35,100-105`），所以不是未实现，只是未来防回归锁仍可加强。
2. **SA4 F4**：`⑨-b` 使用 `toThrow(TypeError)`（测试 `:966-973`）而未锚键名消息；Issue 只要求 TypeError，SA7 P9 已证实实际消息含键名（`task_478_sa7_final_verification.md:147-149`），故仍完全满足 AC。

- **独立修复面**：可选地在 ⑩ 加一条两阶段事件序 `toEqual`，在 ⑨-b 加 `/maxConcurrentOpensPerConnection/` 消息锚；不需要为实现正确性补代码。
- SA4 F3 已由 SA7 在 base 上重放**最终版**测试文件而闭合，不再列为未解决项。

## 5. SA2 M1–M9 落实 / 登记核对

| 项 | 最终状态 | 证据或残余 |
|---|---|---|
| M1 重入措辞与派生/快照不变量 | **实现已吸收** | `peer-connection.ts:819-823,827-828`；SA7 另跑 observer 内 removeTarget 嵌套泵，峰值不越窗且补位恰一次：`task_478_sa7_final_verification.md:70`。设计原文未同步归入 S10-M1。 |
| M2 removeTarget 不得在 gate 保持时直接 await | **已吸收** | 测试 `:1238-1252` 先取 promise、断言补位、放行后 await。 |
| M3 确定性 random/backoff 与虚拟重连时间 | **已吸收** | `bootWindowed()`：测试 `:1056-1083`；timeout 特化及 `advanceMs(200)`：`:1175-1225`。 |
| M4 §7.1 状态级措辞 | **已吸收** | 协议 `:178`，无工厂/Registry 实现名。 |
| M5 §17 新键独立于 ADR 0013 分块列表 | **已吸收** | 协议 `:587-589` 独立小标题。 |
| M6 `ResolvedLimits` 全量必填消费者登记 | **事实已核实并登记；设计未原位更新** | `task_478_sa3_implementation_notes.md:52`；SA8 实现复审 `:50,133`；残余仅 S10-M1。必填成员体例本身是已裁定项，不报缺陷。 |
| M7 root 门 | **已如实登记交 CI** | SA7 `:196-197,252,260-262`；按 dispatch 既定环境裁定不重复报缺陷。 |
| M8 checkbox #4 次序收窄可见性 | **规范已登记；设计/PR 外观义务见下** | ADR 0036 `:95-103` 完整登记；设计 §4 未回填归 S10-M1。PR 描述仍应单列 checkbox #4 与 ⑥，见 §7。 |
| M9 ⑥(a) 改前完整金标 | **已吸收** | `task_478_sa3_red_evidence.md:125-131`；测试 `:609-698`；SA7 base/head 字节比较进一步闭合。 |

## 6. SA8 非阻塞项与后续证据闭合

| SA8 项 | 状态 / 本审处置 |
|---|---|
| 设计期 R3：real-transport 动态同构映射 | SA7 包内全量包含 real-transport 族并 1008/1008 绿（`task_478_sa7_final_verification.md:193,222`）；已闭合，无新增缺口。 |
| 实现期 O1：§7.1“连接收口即补位”的可选措辞精度 | 已在 SA8 `:129` 登记为可选；实现由 ready/GOAWAY 守卫延后至下次 ready，行为符合 ADR。不重复报为缺陷。 |
| 实现期 O2：PR 描述单列 hybrid / ADR 修订 / Refs 纪律 | ADR 与提交信息已包含 hybrid、修订和 `Refs #478`；PR body 不属于固定 diff，无法在本审代验，列入 §7 的 Controller 披露清单。 |
| 实现期 O3：ADR 背景历史行号漂移 | SA8 明确接受，无需动作；不作为 finding。 |
| 实现期 O4：root 门环境限制 | 已交 CI，按既定裁定不重复报缺陷。 |
| 实现期 O5：M6 设计文本 | 与 SA4 F2 一并归入 S10-M1，不重复计数。 |

## 7. 未覆盖需求、残余风险与 PR 必须披露项

### 7.1 未覆盖 / 未达成的 Issue 需求

**无。** 14 项 AC 均有最终实现和证据；没有需要 reject 的关键 AC partial/unmet/unachievable，也没有未登记规范偏离或公共面 scope creep。

### 7.2 非 AC 的已登记残余风险（不得误写成本 PR 回归）

- SA2 N1（队头持续 no-sink + #254 整连接恢复可能放大尾部饥饿）与 N2（mode 1 OPEN_OK 后既有无 timer 窗口）仍是 follow-up；SA7 `:254-263` 已登记，未声称本票修复。
- ≥5 target 的真实网络窗口时序未由本地确定性内存 transport 直接覆盖；既有 real-transport 族零翻转，真机观察仍属残余验证面，不是 Issue ⑩ 的缺失——Issue ⑩ 指定的 edge shim + Hub gate + 7 target 已完整执行。
- SA7 O-1 的 observer 重入后迟到 OPEN 是 base 同样存在的既有隐患，base/head 对照已证实非本 PR 引入；不得记为本交付缺陷。

### 7.3 PR / Controller 披露清单

1. **验证边界**：包 typecheck、包内 102/1008 全绿和 diff 卫生已证实；root `pnpm typecheck` / `pnpm test`、`*.test-d.ts` runner 本机受依赖环境限制，必须由 CI 绿门闭合。此项是既定交 CI 裁定，不应写成包门失败。
2. **O1 / M8 规范说明**：PR 描述须单列 Issue checkbox #4 的 ≤窗口单遍 / >窗口两阶段收窄、⑥ 三路径逐字证据，以及 ADR 0036 append-only 修订段；不得把它描述成无条件两阶段。
3. **红灯与金标**：PR 应保留最终版测试在 `d75bfff` 上 **16 红 / 10 绿**、在 `1fa4380` 上 **26/26 绿**的 SA7 独立证据，并列明 4 个既有测试文件仅机械补键/类型追加。
4. **非阻断残留**：若 PR 前不另行同步，披露 S10-M1 的历史设计工件偏差；S10-M2 可作为后续测试加固，不得误述为行为未实现。
5. **tracking 语义**：保持 `Refs #478` / 对 #476 使用 `Refs` 或 `Part of`；不得出现 `Closes #476`。固定交付提交已经满足“只写 `Refs #478`”，且未关闭 #478。

## 8. 最终结论

最终交付忠实满足 Issue #478、SA6 验收契约和 ADR/协议规范。事故根因被 peer 侧窗口消除，FIFO、七出口释放、配置响亮失败、Hub 不读/不 clamp、≤4 不变和全部冻结面都有代码与独立动态证据。仅存的两个 MINOR 不削弱任何验收结论，故本审 verdict = **approve**。
