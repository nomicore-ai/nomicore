# Issue #479 SA10 交付前规格评审 — OPEN 在途窗口生命周期边覆盖与集成门

- dispatch：`sa-f125c6ce-d4c8-4910-a45e-77ef08ba2e4d`（`mabf-sa10`，phase `spec-review`，iteration 0）
- 评审对象：base `c3e140803fdefec5dc164d15a549f697ca308bfc` → HEAD `1bab2366bce462df043a6d292cf82bad2961c17d`
- 唯一产出：`wiki/raw/task_479_sa10_spec_review.md`
- 评审方式：只读核对 Issue、ADR/协议、实际生产 diff、测试全文及 SA3/SA4/SA7/SA8 证据；**未修改交付代码/测试/规范，未运行测试，未启动服务，未创建 PR**。
- **verdict：approve**。9 条 Acceptance criteria 均为 **Satisfied**；无遗漏、部分实现、错误实现或 scope creep 阻断项。PR 文案与 CI 记录是发布方后续动作，不得把本报告理解为“PR 已创建”或“CI 已绿”。

## 1. 评审基准与证据适用性

1. Owner 要求来自 `wiki/raw/task_issue-479.md:15–31`；该 brief 记录 Issue state = open（`:6`），评论为空（`:38`）。无额外 Owner comment 需要映射。
2. 规范基准为 ADR 0036 决策 1–6（`docs/adr/0036-peer-open-in-flight-window.md:29–71`）、后果/硬门（`:82–90`）及 #478 实施修订（`:93–103`），以及协议 §7.1/§16/§17/§24.5（`docs/protocols/instance-replication-v1.md:163–178,532–562,566–619,1137–1146`）和 `packages/ws-replication/AGENTS.md:15,24,28`。
3. 最终生产 diff 恰为 `packages/ws-replication/src/peer-connection.ts` **+22/−8**，新增 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` **1356 行 / 9 个 `it`**，其余为 `wiki/raw/` 证据工件。
4. SA7 的实施终验点是 `29ba5a9`；本审直接核对 `git diff 29ba5a9..HEAD -- packages` 为空，HEAD 之后仅增加派发/SA7 wiki 证据。因此 SA7 的源码与测试动态结果适用于当前 HEAD，而不是套用到一个已变化的实现上。
5. 本审直接执行 `git diff --check c3e1408..HEAD`，**exit 0 / 零输出**。复核起始时工作区已有 `M wiki/raw/task_479_dispatch.md`（Host-owned 派发日志）；它不属于 HEAD 交付 diff，本审未触碰它。故“diff 卫生干净”与“当前 Host 工作区另有派发日志修改”两件事不混淆。
6. 下列动态数字均引用 SA7 的终验记录，而非本审复跑：新文件 9/9、#478 26/26、16 个 `channel-state-changed` 文件 225/225、包全量 103/1017、real-transport 4 文件/8 用例、根 test 493/493 文件及 6026/6026 用例（`wiki/raw/task_479_sa7_final_verification.md:16–23,296–326`）。

为压缩表格，下文别名：

- **T479** = `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`
- **T478** = `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`
- **SA7** = `wiki/raw/task_479_sa7_final_verification.md`

## 2. 九条 Acceptance criteria 逐条判定

| # | 判定 | 实现、测试用例与断言证据（文件:行号） | 动态/门禁证据与说明 |
|---|---|---|---|
| 1 / 用例③：Hub 以 ns ERROR 拒答，释放槽位，下一等待者按序 `startOpen` | **Satisfied** | T479 L1 全文 `:552–636`。真实 edge 工厂与 `authorize:{deny:['*']}` 装配在 `:554–563`，5 target 在 `:564`；5 个带 `namespaceId` 的 `NAMESPACE_UNAUTHORIZED`、5 个 `remote-error` 在 `:575–590`；OPEN 序 = ns1…ns5 在 `:591–594`；精确 10 边“释放→补位”序列在 `:596–612`；每 target 一次开启/一次 `opening→failed`、峰值 ≤2 在 `:613–625`。这不是旧 C3-ERROR 的入站注入（旧用例注入点见 T478 `:1133–1150`）。生产接收终局为 `peer-namespace.ts:1114–1137`，释放单点为 `:2210–2230`。 | SA7 `:221–232` 记录真实值为 5 次拒答、精确 10 边、peak=2、连接仍 ready；L1 在修复前后均绿，因为其 5>2 路径不依赖 D1 修复，红因分类见 `task_479_sa3_red_evidence.md:30–42,119–128`。 |
| 2 / 用例④：ready 满窗 `addTarget` 立即 `targeted`、零 OPEN、零 open timer，结算后按 FIFO 且位于既有等待者之后 | **Satisfied** | **状态/OPEN/FIFO**：T479 L2 `:642–735`；首 tick 2 opening + 2 targeted 在 `:652–657`，新增 ns5 在 `:658–662`；ns5=`targeted`、OPEN 仍 2、无 `targeted→opening` 在 `:664–675`；依次释放 ns1→ns3、ns2→ns4、ns3→ns5 且 ns5 不抢跑在 `:677–713`；总开启序精确为 ns1…ns5、峰值 ≤2 在 `:715–723`。**timer**：L3 `:741–856` 以 2 个 in-flight 的 A 对照 2 in-flight + 3 queued 的 B，`pending(B)===pending(A)` 主判别在 `:771–777`；4999 时零 failure、状态不变且 pending 仍相等在 `:779–804`；5001 后唯一 timeout 属于 in-flight、一次 recovery、backoff、零 opening 残留在 `:806–850`。生产 `addTarget` 仍只在 ready 时调用全 Map 泵（`peer-connection.ts:306–311`），open timer 仍只在 `startOpen()` 内武装（`peer-namespace.ts:348–352`）。 | SA7 `:234–253` 记录 L2 的 ns3→ns4→ns5 次序及 L3 `pending(A)=pending(B)=3`、4999 零 failure、5001 各恰 1 个 in-flight timeout。零 OPEN 与零 `t→o` 边共同排除了“短暂 opening 后又回到 targeted”的伪满足。 |
| 3 / 用例⑤：≥5 活跃 target temporary failure→backoff→重连，首 tick OPEN ≤ 上界，无上一代残留 | **Satisfied** | 既有 T478 ⑩ 为 7 active / 窗口 4：建 7 个全 live target 在 `:324–343`，`closePeerSide(1006)` 后等待 backoff 并重连在 `:347–353`；首 tick 精确 4 OPEN、4 opening + 3 targeted、ready/零 close/零连接 ERROR 在 `:355–371`；后续每 target 开启恰一次且 FIFO、峰值 ≤4 在 `:373–400`。C3-lost 为 5 active / 窗口 2，失联与重连首 tick 精确 2 在 T478 `:1266–1298`。本票 L6 又以 5 active / 窗口 2 强化同一路径（T479 `:1067–1186`），其中首代/重连首 tick OPEN 恰 2、重连状态精确在 `:1084–1085,1127–1162`。 | SA7 `:265–274` 记录 L6 的 backoff、零 opening、重连首 tick=2 和无旧代重复；`:296–302` 记录 #478 26 it 连续三次全绿。首 tick 用**等号** `min(window, active)` 而非仅 ≤，可同时识别旧代槽位残留导致的缩窗。 |
| 4 / no-sink：零 wire 应答→既有 open 超时释放→`NAMESPACE_TIMEOUT`→failed/恢复重建；不死锁、不新增超时 | **Satisfied** | T479 `makeNoSinkHub` 使用真实 `createHubReplicationEdge` 与 `resolveSessionSink:()=>undefined`（`:253–310`），不是 mock peer/edge。L4 `:862–976`：首 tick hub→peer 精确仅 `HELLO_ACK`、2 OPEN、2 opening + 1 targeted、ready/零 close 在 `:883–897`；推进既有缺省 5000ms+1 后，恰 1 个 in-flight `open-timeout`、恰 1 个 `namespace-recovery`、backoff、全 disconnected、零 opening、零 peer ERROR 在 `:899–925`；观测型精确 4 型及字段/状态冻结在 `:927–952`；重连 wire2 精确 `HELLO+2 OPEN`、2 opening + 1 targeted、Hub 仍零 OPEN 应答在 `:954–972`。生产 Hub no-sink 零应答并减账在 `hub-edge-host.ts:479–488`；peer 既有 timer 先 `finalize('failed', …)` 再请求恢复在 `peer-namespace.ts:2401–2411`；离开 opening 的释放在 `:2210–2230`。 | SA7 `:276–284` 给出同一组原始观测。未新增 timeout 常量或 wire 应答，`DEFAULT_OPEN_TIMEOUT_MS=5000` 只是既有缺省（T479 `:55–56`）。SA4 N-4 指出未额外写 `releaseEdgesOf(ns)===['failed']`；这是可选强化而非 AC 缺口：上述外部行为链加上 `onTimerFired→finalize('failed')→setState` 的唯一结构路径已覆盖释放/失败/恢复（见 §6 MINOR-1）。 |
| 5 / `removeTarget` 于 opening→closing 与失联→disconnected 均恰一次释放/归零，无重复释放与漂移 | **Satisfied** | **removeTarget**：T479 L5 `:982–1061`；ns1 `opening→closing` 精确一次在 `:1000–1010`，ns3 队首补位恰一次、ns4/ns5 仍 targeted、峰值 ≤2 在 `:1011–1022`；结算后 ns1 不复活、其余 target 各一次开启、释放边至多一次、全程峰值 ≤2 在 `:1039–1056`。生产 opening 分支清 timer 后 `setState('closing')` 在 `peer-namespace.ts:1167–1189`。**失联**：T479 L6 `:1067–1186`；ns1/ns2 各恰一次 `opening→disconnected`、零 opening、全 disconnected、峰值 ≤2 在 `:1091–1106`；以 peer 进入 backoff 为机器分界，之后零新 opening、恰两个释放边、零新 OPEN 在 `:1108–1125`；重连与无旧代重复在 `:1127–1181`。生产失联投影在 `peer-namespace.ts:1253–1275`；所有释放仍由 `setState` 同态早退 + 唯一写点 + `from==='opening'` 单点通知保证（`:2210–2230`），计数仍由 `peer-connection.ts:849–855` 从状态派生。 | SA7 `:255–274,353–369` 记录 L5/L6 原始值及禁止迁移未出现；重放峰值和每 episode 边计数共同覆盖“重复释放/计数漂移”，不是只检查终态。 |
| 6 / 既有 `channel-state-changed` 文件全量回归，零金标翻转；登记序仅限 ADR 允许范围 | **Satisfied** | **≤ 窗口**：T479 L7 `:1192–1240` 对混合 disconnected+targeted 重连精确断言 `[ns1 d→t, ns1 t→o, ns2 d→t, ns2 t→o, ns3 t→o, ns4 t→o]`（`:1201–1211`），并断言 4 opening、峰值 ≤4、wire2 OPEN=ns1…ns4（`:1213–1223`）。**> 窗口**：L8a 精确 7 个 `d→t` 先于 4 个 `t→o`（`:1246–1301`，核心 `:1253–1285`）；L8b 混合场景同样精确且 `lastProjection<firstOpening`（`:1303–1355`，核心 `:1310–1340`）。这分别对应 ADR `:97–101`，没有把 `d→t` 前移错误扩展到 ≤ 窗口。base..HEAD 对 T478 及其它既有测试零 diff，故不存在被静默改写的金标文件。 | SA7 `:308–312`：15 个既有文件 + 新文件合计 **16/16 文件、225/225 用例**全绿，既有部分为 216/216；`:320–326` 另记 #478 26/26×3、包全量 103/1017。零翻转已发生的事实由测试回归证明；本票未走“更新金标”的备选路径。 |
| 7 / 既有 real-transport 测试族全绿，不要求新增用例 | **Satisfied** | 交付未修改四个既有 real-transport 文件，也未以内存 transport 新用例冒充该回归门。SA7 `:316–322` 明列 `issue243`（1）、`issue287`（1）、`sa7-issue170`（2）、`sa7-issue171`（4）四个文件。 | SA7 `:321–322`：**4/4 文件、8/8 用例**；根全量也逐项包含这 8 个用例（`:131–147`）。真网 ≥5 target 专项并未被声称已覆盖，已单列 follow-up（§6）。 |
| 8 / 根 `pnpm typecheck` 与根 `pnpm test` 全绿 | **Satisfied** | SA7 `:57–67`：钉定 pnpm 10.28.2 下根 typecheck exit 0，15 个 `tsc -p` 全部成功。SA7 `:131–147`：根 test 复跑 exit 0，**493/493 文件、6026/6026 用例、Type Errors no errors**，并明确包含 T479 的 9 tests。当前 HEAD 相对该验证点没有 `packages/` 变化（§1-4），证据未失效。 | 首跑 exit 1 的 8 文件/28 用例失败被完整登记为宿主 PATH 将子进程解析到 pnpm 11.28.5 的环境项（SA7 `:69–120`），随后 8 文件 76/76 及全量根 test 均在 PATH 修正后转绿（`:122–147`）。这是已解释的本地环境偏差，不是隐藏失败；**CI 退出码尚未取得，不得宣称 CI 已绿**，发布义务见 §5。 |
| 9 / 测试纪律、`git diff --check`、PR 不关闭 #476 | **Satisfied（交付侧；PR 文本待发布方落实）** | T479 文件头登记纪律与 L3 判别分工（`:16–26`）。本审 grep 实测：9 个 `it`（`:552,642,741,862,982,1067,1192,1246,1303`）；零 `.skip/.only/.todo`、`xit/xdescribe`、`vi.mock/doMock` 调用；零 `readFileSync/readFile/process.env/exec/spawn/native timer/sleep`；零 `from '../src'` 深 import；零 `export`。测试只用 wire/close/observer/public state/既有 scheduler 读数与既有 driver 缝；no-sink/gate 是宿主侧测试装配，非被测对象 mock。生产 `startOpen()` 实际调用仍只有 `peer-connection.ts:845`，`pumpOpens` 四调用形态见 `:157,311,800,811`，无新公共缝。 | 本审 `git diff --check base..HEAD` exit 0。实施提交与最终证据提交的 message 均以 `Refs #476` 结尾，没有 auto-close 关键词；Issue brief 仍记录 #479 open（`task_issue-479.md:6`）。**PR 尚未创建，因此不能声称 PR 描述已经核验**；交付证据足以支撑合规描述，发布方必须执行 §5，尤其不得写 `Closes #476`。 |

## 3. 票型约束与 D1：是修复偏离，不是改预期掩盖

### 3.1 D1 属于 Issue 明示允许的最小生产修复

Issue 先说“本票以测试与回归为主”，随即明确：若发现 #478 偏离 ADR 0036，应“在本票 PR 中记录并修复”（`task_issue-479.md:17–19`）。D1 正是该例外，而非借测试票扩张生产语义：

- ADR 要求 ≤ 窗口保留“投影一个、启动一个”，且窗口、派生计数、释放单点、FIFO、守卫全部不变（`docs/adr/0036-peer-open-in-flight-window.md:97–101`）。
- 修复只在 ≤ 窗口分支改为 `this.pumpOpens(controller)`（`peer-connection.ts:803–812`），并给私有泵增加 `only?` 与 `[only]`/全 Map 二选候选集（`:837–846`）。守卫、派生 `countOpening()`、`active/targeted` 过滤和唯一 `startOpen()` 调用点共用且未改（`:838–855`）。
- > 窗口两阶段 `:794–802`、ready `addTarget` 触发点 `:311`、释放 facet `:157` 均保持原样。可观察结果是从 #478 的错误顺序回归到 ADR/改前基线顺序，而非创造新契约。
- 改动规模也符合票型：1356 行新测试 + 9 个用例为主体；生产功能变化只有签名、候选集、≤ 窗口传参三处，其余为同步注释。

SA8 实现后门禁独立将其归类为 `implements-existing-decision`，0 hard-conflict / 0 evolution-required（`task_479_sa8_conflict_gate_impl.md:66–97,204–210`）；本审同意该范围判断。

### 3.2 L7 的红→绿由生产修复达成

- SA3 有效红灯 RUN3/4/5 均为 `1 failed | 8 passed`，恰 L7 红（`task_479_sa3_red_evidence.md:19–49,93–109`）。失败是精确序列差，Received 为 ns1、ns3、ns4、ns2 的抢跑顺序，Expected 为 ADR 的 ns1、ns2、ns3、ns4；无 fixture 预算耗尽或超时（`:53–89`）。
- SA7 不依赖 SA3 结论，又在一次性 revert worktree 上以终版测试连续 3 次复演，均恰 L7 红，失败栈为 T479 `:1204` 的 `toEqual`；L3 同时 3/3 绿（SA7 `:151–215`）。这闭合了 SA4 对“终版测试重采红灯”的 MINOR 溯源项。
- 当前 L7 的 Expected 与红灯时相同，仍逐字等于 ADR `:97` 序（T479 `:1201–1211`）；T478 26 个既有金标测试零 diff 且 26/26×3。**不是删除 D1 场景、降低相等断言或改 Expected 来迎合旧实现。**

### 3.3 实现期四处测试侧调整均非掩盖

SA3 的 D-1…D-4（`task_479_sa3_implementation_notes.md:110–119`）与 SA4/SA8 复核（`task_479_sa4_review.md:246–255`、`task_479_sa8_conflict_gate_impl.md:99–110`）一致：

1. **D-1**：L6 的 ns3 `targeted→opening` 从设计笔误 `===1` 修为 `===0`，并新增 ns3 `disconnected→targeted===1`（T479 `:1170–1177`）。窗口 2、5 target 的第二代首 tick 本来就只开 ns1/ns2；SA6 契约同样如此（`task_479_sa6_acceptance_contract.md:229–233`）。这是消除设计自相矛盾并保留无重复投影敏感性，与 L7/D1 红线无关。
2. **D-2**：L8 的 `gate.disarm(); gate.releaseAll()`（T479 `:1287–1290,1342–1344`）只修正 gate 对“之后入队 waiter”的放行；精确事件序已在之前取样，断言未放宽。
3. **D-3**：重连后重算 L6 全量边列表（T479 `:1164–1181`），修正旧快照，不改变期望行为。
4. **D-4**：L3 A/B 增加既有 `peerObserver` 缝（T479 `:742–759`），是读取必需事件的夹具补全。

L1 保留契约允许的精确 10 边强断言，没有采用较弱的序关系退化；L4 也保留精确 4 事件型集。未发现以删场景、skip、松断言或源码 grep 替代行为证明的情况。

## 4. 范围、冻结面与越界判定

**判定：无 scope creep，无静默规范改写。**

| 检查面 | 实际结果与证据 |
|---|---|
| 生产语义 | 仅 `peer-connection.ts` 的 D1 私有泵粒度修复；没有改与 Issue 无关的认证、Hub 准入、复制、持久化、shutdown 或配置语义。 |
| ADR / 协议 / 包规范 | 本审 `git diff --name-only base..HEAD -- docs CONTEXT.md packages/ws-replication/AGENTS.md …` 为零；ADR 0036、协议、包 AGENTS、README、CONTEXT 均未变化。修复后代码与既有规范一致，故“零变化”是正确处理，不是遗漏同步。 |
| wire / 公共 API / observer / Hub | `packages/replication-protocol`、`src/index.ts`、`src/testing.ts`、`src/peer-namespace.ts`、`src/hub-*.ts` 等零 diff；无新帧、字段、错误码、状态或状态边。T479 L4 `:927–952` 进一步冻结事件型、字段和既有状态词表。 |
| 配置与计数 | 未改 limits、默认值、校验或 Edge 常量；`countOpening()` 仍为状态派生（`peer-connection.ts:849–855`），未引入独立计数器。 |
| 测试与缝 | 唯一新增测试文件为 T479；T478、driver、harness、其它既有测试零 diff；零新导出、零新 fixture 文件、零新生产缝。私有 `only?` 不是公共 API 或测试后门。 |
| 声明的扩张 | 设计把 N1/N2/O-1、真网专项和 Hub 溢出排队化明确列为非目标/follow-up（`task_479_sa1_design.md:33–38,607–632`），没有暗中把这些扩成本票承诺，也没有宣称它们已修复。 |
| wiki 工件 | `wiki/raw/` 文件是证据而非规范；其存在不改 ADR/协议权威，不构成业务范围扩张。 |

## 5. PR 描述义务：交付已支撑，发布方必须逐项写入/核验

当前没有 PR 文本可供验收；以下是**发布硬清单**，不是已完成声明。素材均已由交付 diff 与证据工件支撑。

1. **引用与 tracking issue**
   - 写 `Refs #479`，并以 `Refs #476` 或 `Part of #476` 关联 tracking issue。
   - 不得出现 `Closes #476`，亦不得用 `Fixes/Resolves #476` 等等价 auto-close 形式绕过要求。
   - 两个现有 commit message 已使用 `Refs #476`，但 PR body 必须独立核对，不能依赖 commit message 自动代表 PR 描述。
2. **D1 偏离登记（Issue 明示义务）**
   - 写清现象：#478 在“≤ 窗口 + 混合 disconnected/targeted 重连”下，已 targeted 的后继者抢在更早的 disconnected target 前 opening。
   - 写清根因：≤ 窗口单遍每投影一个 controller 后误泵整张 Map；修复为 `pumpOpens(only?)` + `pumpOpens(controller)`，共用唯一 `startOpen()`、守卫与派生计数。
   - 写清红绿：SA3 RUN3/4/5 与 SA7 revert 3/3 均恰 L7 红于纯序列差，修复后 9/9；引用 `task_479_sa3_red_evidence.md` 与 `task_479_sa7_final_verification.md`。
   - 如实登记：#478 实现期 SA8 等价论证遗漏了“后继已 `targeted`”形态，由 #479 SA6 P1 发现并修复（`task_479_sa1_design.md:568–572`）。
   - 不得宣称 ≤ 窗口发生 `d→t` 整体前移；该登记按 ADR `:101` 仅适用于 > 窗口，L7/L8 分别锁定两种边界。
3. **测试与根门证据**
   - 新文件 9/9；#478 26/26×3；15 个既有 `channel-state-changed` 文件零翻转（含新文件总门 16/16、225/225）；包全量 103/103、1017/1017；real-transport 4/4、8/8。
   - 根 typecheck exit 0（15 个 tsc）；根 test 在钉定 pnpm 10.28.2 且子进程 PATH 正确时 exit 0（493/493、6026/6026、Type Errors no errors）。
   - 如实简述首次根 test 的 pnpm 11 PATH 环境项和修正复跑，不要把首跑失败抹掉，也不要把本机结果写成 CI 结果。
   - **合并/发布前记录权威 CI 根门退出码**；SA7 明确未宣称 CI 已绿（SA7 `:433–442`）。
4. **测试侧修正披露**
   - 至少登记 L6 设计断言 4 笔误的修正（`ns3 t→o===0` + `d→t===1`）；可一并简述 gate/快照/observer 三项夹具修正。它们均未触碰 L7 Expected 或既有金标。
5. **范围与 follow-up**
   - 声明 ADR/协议/wire/公共 API/Hub 零变化，> 窗口两阶段、`addTarget`、释放 facet 不变。
   - 登记 O-1 observer 重入家族、no-sink 队头饥饿、mode-1 槽位保守占用、真网 ≥5 target 时序为既有/后续观察项；不得暗示本票已经覆盖或修复。
6. **建议的 PR 核心表述（要点，不代替发布方建 PR）**
   - “Restore ADR 0036 ≤-window project-one/start-one ordering (D1), add nine lifecycle regression cases, preserve all >-window/wire/public/Hub behavior; Refs #479; Part of #476。”
   - 随后附上述 D1 红绿、完整门禁、环境说明和 follow-up 列表。

## 6. 残余风险与未达成项披露

### 6.1 本票 AC 未达成项

**无。** 没有需要 PR 披露为“本票 AC 未实现/只实现一部分”的项目。下列事项均为环境/发布流程、非阻塞测试观察或 Issue 明确未要求的后续面。

### 6.2 非阻塞观察与 follow-up

| 项 | 性质与当前证据 | 必须披露/后续动作 |
|---|---|---|
| CI 根门尚未取得 | SA7 只取得钉定版本的本地根门；首跑环境失败已解释并全量复跑转绿（SA7 `:57–147,433–442`）。本票 AC⑧ 的根命令已满足，但 CI 状态不能伪造。 | Controller 在 PR/合并流程记录 CI exit 0；若 CI 有红，不得以本机结果覆盖。 |
| 真网 ≥5 target 时序 | real-transport 只作为既有回归门，未直接覆盖该专项；Issue AC⑦ 明示“不要求新增用例”。已登记于 SA6 `task_479_sa6_acceptance_contract.md:327–338`、设计 `task_479_sa1_design.md:616–618`、SA7 `:440–442`。 | 显式 follow-up/真机观察；不得把 4 文件/8 用例绿表述为真网 ≥5 专项已证明。 |
| no-sink 队头 + 整连接恢复导致尾部饥饿 | 既有风险 N1；L4 只证明零应答、超时释放、恢复和不死锁，不承诺解决持续 no-sink 下的队头/尾部饥饿。 | 已在设计 `task_479_sa1_design.md:616,632` 和 SA7 `:433–441` 登记 follow-up；另票处理，非本票静默遗漏。 |
| mode-1 OPEN_OK 后槽位保守占用、无 open timer | 既有风险 N2；本票没有修改该生命周期，也未宣称其已优化。 | 同上，设计/SA7 已显式登记 follow-up。 |
| O-1 observer 重入家族 | observer 在 `disconnected→targeted` 发射段重入 `addTarget` 时，嵌套全 Map 泵仍可能让后继先 opening；与修复前 HEAD 相同，但不与更早基线全等。L7 只锁无重入场景。 | 设计 `:228,616–617,632`、SA8 `task_479_sa8_conflict_gate_impl.md:191–202` 和 SA7 `:440` 已登记；PR 应列为 follow-up，不能泛化 L7 为“任意重入下完全等价”。 |
| **MINOR-1：no-sink 未直接断言 `opening→failed` 边列表** | SA4 N-4（`task_479_sa4_review.md:293–302`）。L4 已有唯一 in-flight timeout、零 opening、全 disconnected、一次 recovery、重连开窗，生产又由 `onTimerFired:2404` 强制经 `finalize('failed')` 和唯一 `setState` 释放，因此不构成行为面未覆盖。 | 可选增加 `releaseEdgesOf(timeoutNs)===['failed']` 强化诊断；不阻断本票 approve。 |
| L1/L4 强金标的未来维护敏感性 | L1 精确 10 边、L4 精确 4 事件型比 ADR 最低要求更严格；经批准的未来观测/微任务变化可能翻转。SA7 `:437–440` 已登记。 | 未来变更须附规范依据并同步金标，不得在本票中预先放宽。 |
| Hub 侧溢出排队化 | ADR 0036 明确否决在本 ADR 内处理（`docs/adr/0036-peer-open-in-flight-window.md:73–77`），设计也列为另票。 | 不属于 #479 未达成项；若仍需要，应独立立项，不在本 PR 偷扩。 |

## 7. 最终结论

**approve**。

- 九条 AC 均有对应的实际断言与动态/回归证据，关键行为没有 Partial/Unsatisfied。
- D1 是 Issue 授权并要求披露的 #478→ADR 0036 偏离修复；L7 先红后绿经 SA3 与 SA7 独立复演，未以修改测试预期掩盖。
- 生产范围严格限于私有 OPEN 泵的 ≤ 窗口粒度；ADR、协议、wire、公共面、Hub、配置与既有金标没有被静默改写。
- 根门在钉定 pnpm 环境中全绿，`git diff --check` 干净，测试纪律满足；现有 commits 使用 `Refs #476`。
- 发布方仍必须创建合规 PR 描述、不得关闭 #476、记录 D1/根门/CI 与 follow-up。上述是发布动作和透明性要求，不构成当前实现的 AC 缺口。
