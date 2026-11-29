# Issue #478 SA3 实现说明 — Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`（ADR 0036 tracer bullet）

- 任务：`Ticket(ws-replication)：peer OPEN 在途窗口 maxConcurrentOpensPerConnection（tracer bullet，ADR 0036）`
- Worktree / 基线：`/home/wangjian/nomicore-fix-issue-478`，HEAD `d75bfff`（= 权威 base；实现开始时 `packages/ws-replication/src` 零改动），分支 `mabf/issue-478`
- 上游输入（按序读取）：`wiki/raw/task_issue-478.md`（Issue body，14 checkbox）、`wiki/raw/task_478_sa6_acceptance_contract.md`（验收契约）、`wiki/raw/task_478_sa1_design.md`（已批准设计）、`wiki/raw/task_478_sa2_review.md`（approve + M1–M9 强制约束）、`wiki/raw/task_478_sa8_conflict_gate.md`（clear + 2 项 evolution-required）
- 红灯证据：`wiki/raw/task_478_sa3_red_evidence.md`（⑩ 改前原始输出 + 26 用例改前 16 红 / 10 绿基线 + ⑥(a) 金标采集 + 改后 26/26 绿）

## 1. 实现摘要

| 层 | 落点 |
| --- | --- |
| 配置键 | `ReplicationLimits.maxConcurrentOpensPerConnection`（必填成员，doc 注释对齐 `maxConcurrentAssembliesPerConnection` 体例）、`DEFAULT_REPLICATION_LIMITS` 缺省 4、`validateLimits` 追加 `positiveSafeInteger`、`LIMIT_KEYS` append-only |
| 在途口径 | `PeerConnectionImpl.countOpening()`：派生 `controllers` 中 `state === 'opening'` 的数量（无独立计数器） |
| 窗口门控 | `PeerConnectionImpl.pumpOpens()` = `startOpen()` 唯一调用点；守卫 `connState === 'ready' && !goawayActive`；FIFO = Map 插入序；每轮重新派生在途数；排队 target 不经过 `armTimer('open')` |
| 释放单点 | `PeerNamespaceController.setState` 在 `from === 'opening'` 时、state 写入 + observer 发射之后，经新增内部 facet `PeerNamespaceHost.requestOpenPump()` 通知连接层泵一次（不在 `src/index.ts` 公共面） |
| 触发点 | ① `onHelloAck → openActiveTargets()`（hybrid：可泵数 ≤ 窗口保留 HEAD 单遍顺序；> 窗口两阶段「先投影全部再泵」）② ready 态 `addTarget()` 新 controller ③ 任一 controller 离开 `opening`（setState facet） |
| 死代码清理 | 删除 `PeerNamespaceController.onConnectionReady()`（零调用者、内部面、曾是绕过窗口的第 4 个 `startOpen()` 入口）；同步修正注释引用（现 `:2031–2033`） |
| 零变更面 | wire / observer 事件型/字段/错误码/状态/状态边 / `src/index.ts` 与 `src/testing.ts` / Hub 侧（`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 不读新键、不 clamp）/ ≤4 target 行为 |

## 2. 变更路径（文件级清单 + ALLOW 核对）

| Changed path | ALLOW entry（设计 §13.1） | 改动 |
| --- | --- | --- |
| `packages/ws-replication/src/types.ts` | ✔ `types.ts`（append 成员） | `:59–66` 新增 `readonly maxConcurrentOpensPerConnection: number; // 4` + doc（缺省 4 / 约束 ≥1 / 仅 peer 生效 / Hub 携带不读 / 零 clamp / 超对端上界 ⇒ 1008） |
| `packages/ws-replication/src/defaults.ts` | ✔ `defaults.ts`（append 缺省） | `:35–36` 新增 `maxConcurrentOpensPerConnection: 4`（对象仍 `Object.freeze`） |
| `packages/ws-replication/src/validate.ts` | ✔ `validate.ts`（append `positiveSafeInteger`） | `:159–160` 追加值门（0/负/非整数/NaN/Infinity/非 number ⇒ 构造期 `TypeError`） |
| `packages/ws-replication/src/plugin.ts` | ✔ `plugin.ts`（`LIMIT_KEYS` append） | `:181` `LIMIT_KEYS` 追加键名（hub/peer 插件 config + override 共用；append-only） |
| `packages/ws-replication/src/peer-connection.ts` | ✔ `peer-connection.ts` | `:155–158` host facet `requestOpenPump`（唯一实现者）；`:305–311` ready 态 `addTarget` 改调 `pumpOpens()`；`:767–810` `openActiveTargets()` hybrid；`:812–842` 新增 `pumpOpens()`/`countOpening()` |
| `packages/ws-replication/src/peer-namespace.ts` | ✔ `peer-namespace.ts` | `:83–88` `PeerNamespaceHost.requestOpenPump()` 声明（内部 facet）；`:2225–2230` `setState` 尾部释放通知；删除 `onConnectionReady()`（原 `:1323–1330`）；`:2031–2033` 注释去引用 |
| `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（新增） | ✔ 新测试文件 | 26 用例：⑩×2、①、②、⑥(a)(b)(c)、⑧×2、⑨(a/b/c)、C1-4、C2、C3×8、C4-1、O7(a)(b)、C11（全部纯外部行为断言） |
| `packages/ws-replication/test/ws-replication-issue418-edge-session-split-contract.test.ts` | ✔ 金标维护（§8） | `FROZEN_LIMITS` `:190` 补 `maxConcurrentOpensPerConnection: 4`；C5b `toEqual(DEFAULT_REPLICATION_LIMITS)` 等号语义不变 |
| `packages/ws-replication/test/ws-replication-issue299-ac-red.test.ts` | ✔ 金标维护（§8） | `expectedLimitKeys` `:220–222` 加入新键；`Object.keys(...).sort()` 精确集合 `toEqual` 语义不变 |
| `packages/ws-replication/test/ws-replication-observer-red.test.ts` | ✔ 金标维护（§8） | `ConnectionSenderHost.limits` 完整 literal `:811` 补键（仅类型完整性；断言零改动） |
| `packages/ws-replication/test/ws-replication-api.test-d.ts` | ✔ 可选类型面（§14.4） | `:444–446` 追加新键 `number` 断言（不删既有） |
| `docs/protocols/instance-replication-v1.md` | ✔ §7.1/§17/§24.5 | §7.1 `:178` 新增规范性一句（M4 收敛文本）；§17 `:587–589` 独立条目（M5，置于分块列表之外）+ `:613` 校验块一行 + 1008 登记；§24.5 `:1146` 改述；**§15.1/§16 零 diff** |
| `packages/ws-replication/AGENTS.md` | ✔ 边界行 | `:15` 追加「peer OPEN 在途窗口（ADR 0036）」边界行 |
| `docs/adr/0036-peer-open-in-flight-window.md` | ✔ ADR 0036 修订段 | `:93–104` 文末 append-only「## 修订 / ### issue #478 实施修订（…——2026-11-29）」（SA8 R1/R2 + evolution-required） |
| `wiki/raw/task_478_sa3_red_evidence.md`（新增） | 交付证据 | 红灯原始输出 + 逐用例改前红/绿 + 金标采集 + 改后绿 |
| `wiki/raw/task_478_sa3_implementation_notes.md`（本文件，新增） | 交付证据 | 逐条落点与门结果 |

DENY LIST 核对：`hub-edge-host.ts`、`hub-connection.ts`、`hub-session*.ts`、`hub-namespace.ts`、`hub-split.ts`、`index.ts`、`testing.ts`、`frame-io.ts`、`observer.ts`、`backpressure.ts`、`liveness.ts`、`update-transfer.ts`、`error-mapping.ts`、`packages/replication-protocol/**`、`test/driver.ts`、`test/harness.ts`、`test/issue424-sharded-hub.ts`、`test/issue447-async-seam.ts`、`test/issue450-flow-seam.ts`、`CONTEXT.md`、协议 §15.1/§16、其它 ADR —— **全部零改动**（`git status` 见 §8）。

## 3. SA2 M1–M9 逐项吸收（行号级落点）

| ID | 要求 | 实现落点 | 结果 |
| --- | --- | --- | --- |
| M1 | 泵重入措辞：泵自身不递归；observer 同步回调可形成嵌套泵；窗口不变量由「每轮重新派生 + Map 快照」保证 | `peer-connection.ts:819–823`（doc：泵自身不递归；observer 同步回调可形成同 tick 嵌套泵，窗口不变量由每轮重新派生 + Map 快照保持）、`:827`（`[...controllers.values()]` 快照迭代）、`:828`（每轮 `countOpening()`）；`peer-namespace.ts:2225–2230`（同态早退 + state 唯一写点 ⇒ 一次 episode 恰一次通知） | 已吸收（措辞不再声称「重入当前不可达」；不变量按派生+快照表述）。M1 的可选新用例（observer 内 removeTarget）未新增——窗口不变量已由 C3-removeTarget + ② + ⑦ 出口释放敏感性覆盖 |
| M2 | C3-removeTarget：不得在 gate 保持时 `await`（CLOSE 在 Hub pending 期被缓冲） | 测试 `:1239–1252`：`const closing = run.peer.removeTarget(...)`（不 await）→ `settle()` → 断言 `closing` + 下一排队者 opening → `releaseGate(ns1)` → `await closing` → 其余放行至 live | 已吸收；用例在实现后 <30s 内结算（无悬挂） |
| M3 | C3 各行显式钉 `random`/`backoff`；重连一律 `advanceMs(run, 200)`；timeout 行 `advanceMs(openTimeoutMs+1)` 后 `advanceMs(200)` | `bootWindowed()` `:1056–1084` 默认 `random: () => 0` + `backoff: FAST_BACKOFF`（`{baseMs:5,maxMs:20,resetAfterMs:500}`）；C3-timeout `:1181–1182` 显式 `random: () => 0.999` + `SLOW_BACKOFF`（使「超时收口后、重拨前」取样点确定）；重连行 `advanceMs(run, 200)`，timeout 行先 `advanceMs(run, 5_000 + 1)` | 已吸收（用例全虚拟时间、零 sleep） |
| M4 | 协议 §7.1 只含状态级词汇（`opening`/`targeted`），Hub「不读取」登记留在 §17/§24.5 | `docs/protocols/instance-replication-v1.md:178`（新句只含 `opening`/`targeted`/`addTarget` 序/open timer §18 引用；无 controller/Registry/工厂名） | 已吸收 |
| M5 | §17 新条目独立于「分块传输配置（ADR 0013 配置表为权威）」列表 | `:587–589` 独立小标题「连接级 OPEN 准入（issue #478 / ADR 0036）」置于分块列表之后、`:591` 段落之前；校验块 `:613` 一行；`「不得运行时 clamp。」`行原样（`git diff` 零 hunk） | 已吸收 |
| M6 | 公共全量必填消费者 `HubSessionHostConfig.limits: ResolvedLimits` 的 append-only 影响登记 | 实现侧核实：仓内唯一宿主 `apps/yjs-server/src/index.ts:156–160` 以 `...DEFAULT_REPLICATION_LIMITS` 展开（零字面量破坏）；全仓 `: ResolvedLimits = {` 字面量零匹配；`tsc -p` 13 个包项目全绿 | 已核实（设计文本修订属 SA1 产物；本轮不修改设计文件，按评审结论登记于此） |
| M7 | root `pnpm typecheck` + `pnpm test` 为必跑（本地或 CI），PR 记录结果 | 本地已跑 root typecheck 等价命令（14 个 tsconfig：13 包项目全绿；`apps/yjs-server` 因宿主安装缺 `ws`/`yjs`/`@nomicore/doc-runtime` 依赖而报模块解析错，环境性、非本改动）；root `pnpm test` 因宿主安装缺 `domains/*` 依赖无法在本 worktree 内执行 → **交 CI root 门兜底**（详见 §7） | 尽力执行并如实登记；CI 兜底 |
| M8 | Issue checkbox #4「先把全部…再泵」的收窄必须显式登记 | `docs/adr/0036-peer-open-in-flight-window.md:95–104` 修订段显式登记「决策 4 第 1 条仅 > 窗口采用；≤ 窗口保留单遍」并引用 Issue #478 ⑥；本 PR 描述需同时引用 checkbox #4（Controller 职责，见 §9 commit message 提示） | 已吸收（ADR 内登记） |
| M9 | ⑥(a) 完整金标在改前 HEAD 采集并冻结，断言 `toEqual` | 红灯证据 §3 记录采集原始行；测试 `:613–690` 冻结 `GOLD_4_PEER_KINDS`（21 项）/`GOLD_4_HUB_KINDS`（21 项）/`GOLD_4_CHANNEL_EDGES`（16 项）；`:693–698` 逐项 `toEqual`。金标采集与冻结均先于实现，实现未反向填充 | 已吸收 |

SA8 evolution-required 落实：

| 要求 | 落点 | 结果 |
| --- | --- | --- |
| R1：ADR 0036 修订段 = 本 PR 强制项（废除「另票/PR 描述」降级路径） | `docs/adr/0036-…:93–104`（append-only，与实现、协议修订同变更集） | 落地 |
| R2(a)：两分支均保持「现状投影语义不变」（每个活跃 `d|f` 先投影 `targeted` 再 `startOpen`） | ADR `:99`；代码 `peer-connection.ts:792–809` | 落地 |
| R2(b)：显式写明解决 ADR `:88` ⑥ 硬门 vs `:89` 登记的内部不相容，以 ⑥ 为准 | ADR `:101` | 落地 |
| R2(c)：标题占位「实施日」填实际日期 | ADR `:95` = `2026-11-29` | 落地 |
| 协议 §7.1/§17/§24.5 按裁定文本落地；§15.1/§16 零改动 | protocol `:178`、`:587–589`、`:613`、`:1146`；§15.1/§16 `git diff` 零 hunk | 落地 |

## 4. 行为语义要点（实现 vs 设计）

1. **窗口门控 `startOpen()` 本身**：`peer-connection.ts` 内 `controller.startOpen()` 调用点恰 1 处（`pumpOpens` `:831`）；`peer-namespace.ts` 内 `startOpen` 定义保留早退门（`:343`）作纵深防御。
2. **每轮重新派生**：`pumpOpens` 循环每轮 `countOpening()`；`startOpen()` 同步前缀只置 `opening` + 武装 timer，循环内零 await。
3. **释放单点顺序**（O2）：`setState` 先写 `state` → 发射 `channel-state-changed` → `host.requestOpenPump()`（`peer-namespace.ts:2210–2230`）。
4. **hybrid 分支**（O1）：`openActiveTargets` 先取可泵快照（active ∧ `targeted|disconnected|failed`）；`|pumpable| > window` → 两阶段（先全部投影再泵）；否则保留 HEAD 单遍（每次投影后泵一次）。可泵数快照与分支在同一同步段求值，无 TOCTOU。
5. **离开 ready 无显式清零**：守卫吸收收口期通知；全部 controller 被投影 `disconnected|closed`，派生计数归零（C3-lost / C3-GOAWAY / C3-fatal / stop 用例锁定）。
6. **排队不烧 `openTimeoutMs`**：排队 target 不进入 `startOpen`（C3-timeout 锁定「恰 1 个 timeout 事件」）。

## 5. 与设计/契约的偏离及理由（全部为更小变化或规范内修正）

| # | 偏离 | 理由 / 证据 |
| --- | --- | --- |
| D1 | `openActiveTargets` ≤ 窗口分支的投影条件写作「`state === 'disconnected' | failed` 才投影」，而非设计 §7.5 伪代码的字面「`state !== 'targeted'` 才投影」 | 设计伪代码在 `pumpable` 为**循环前快照**且首页多个 controller 同为 `targeted`（fresh connect）时会把前一轮泵已置 `opening` 的 controller 再投影回 `targeted`，导致重复 OPEN（实测 4 target 发出 8 个 OPEN）。按语义合同收窄为「只投影本轮尚未处理的 `d|f`」：≤ 窗口下与 HEAD 单遍顺序逐字等价（⑥(a)(b)(c) 硬断言绿），> 窗口分支不受影响。设计意图（投影语义不变 + 逐字事件序）零改变 |
| D2 | 契约 §5.3「C3-ERROR」行写「ns4 `targeted→opening` 恰一次」；实现测试断言 **ns3**（FIFO 队首） | 该行与其自身 FIFO 语义矛盾：窗口 2、ns1/ns2 opening、ns3..ns5 targeted，ns2 收 ERROR 后 ns1 仍 opening ⇒ 唯一空槽由 Map 序第一个等待者 **ns3** 补位（ADR 0036 决策 4 / Issue checkbox #4 / 契约 §5.4/§5.7）。按规范语义断言 ns3，不弱化「下一个排队者恰一次」断言 |
| D3 | ⑩（重连形态）fixture 分两批建立事故前置（前 4 个 live 后再追加 3 个），而非一次性 7 个 `addTarget` 后 `start()` | 改前 HEAD 上 7 个一次性 target 的首连接本身就是同一 burst（1008），无法到达「重连」形态；分批后改前 HEAD 可建立 7 个 live target 的事故前置，红灯落在重连 burst 入口（详见红灯证据 §1 注） |
| D4 | C3-GOAWAY / C3-stop 两个控制段使用 listen 单体 Hub（无 4 槽上界）+ 窗口 2/4，而非 edge shim | 这两段是「改前改后都绿」的负控/控制段：改前 HEAD 无窗口，5 target 对 edge 工厂首连接即 1008，无法得到有意义的绿基线；listen 拓扑保留窗口与 gate 语义（GOAWAY drain 零新 opening、stop 全 closed）且改前改后均绿 |
| D5 | dispatch 括注「负控 ⑥ 与 ⑧-N=2…必须在改前即绿」 | 与 SA6 契约 §5.9 冲突（契约明确 N=2 改前红：键被忽略 → 10 opening）。按 SA6 契约为准：N=2 半边改前红、N=10 半边（偶然绿半边）改前绿；已在红灯证据 §2 注记 |
| D6 | `docs/` 与 `AGENTS.md` 改动 | 均为 ALLOW LIST 明确允许项；ADR 修订段为 SA8 R1 强制项（非降级路径）。设计文件 `task_478_sa1_design.md` 未修改（SA3 不改设计产物；M6/M8 的设计文本修订由评审/设计侧承接，实施侧已按结论落地代码/ADR/协议） |

## 6. 临时物与清理

- 运行环境：worktree 内 `node_modules`（根 + `packages/*/node_modules` + `apps/yjs-server/node_modules`）为指向相邻安装 `/home/wangjian/nomicore` store 的软链脚手架，`gitignored`（`.gitignore: node_modules/`），不属于交付内容，便于后续 SA4/SA7 复跑。
- 临时探针：`packages/ws-replication/test/zz-sa3-debug.test.ts`（调试重复 OPEN 用）已删除；`ls packages/ws-replication/test | grep zz-` = 0。
- 无遗留脚本 / dump / 补丁文件；红灯/绿灯原始日志写在 worktree 之外（`/tmp/sa3-478-*.log`），已摘录进 `wiki/raw/task_478_sa3_red_evidence.md`。
- `git status` 中非本任务文件仅为 Host-owned `wiki/raw/task_478_*` / `task_issue-478.md` 输入产物与本次新增两份 SA3 报告。

## 7. 验证（命令与真实结果）

| # | 命令 | 结果 |
| --- | --- | --- |
| V1 | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false`（改前 HEAD） | **16 failed / 10 passed**（逐用例见红灯证据 §2；红灯全部为根因） |
| V2 | 同上（实现后） | **26 passed (26)** |
| V3 | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` | **exit 0（0 错）** |
| V4 | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test --typecheck.enabled=false` | **102 文件 / 1008 用例全绿**（基线 101/982 + 新增 26） |
| V5 | 既有金标定向：issue418 + issue299 + observer-red + issue423 + replication-protocol issue246 doc-contract | **99 用例全绿** |
| V6 | `git diff --check` | **exit 0（干净）** |
| V7 | root typecheck（root `package.json` 的 14 个 `tsc -p`，逐条以 `node_modules/.bin/tsc` 执行） | 13 个包项目 **exit 0**；`apps/yjs-server` **FAIL（环境性）**：`Cannot find module '@deepseek-ai/cordis' / '@nomicore/namespace-api' / 'ws' / 'yjs' / '@nomicore/doc-runtime'` —— 相邻宿主安装缺 app/domains 依赖（`ws` store 链接在宿主侧即断链），与本次改动文件无关 |
| V8 | root `pnpm test` | **未能在本 worktree 执行**：① `pnpm` 被 corepack 钉在 `pnpm@10.28.2`，本地为 v11.28.5；② 相邻宿主安装无 `domains/*` 依赖与 `apps/yjs-server` 的 `ws`/`yjs` store 实体。**交 CI root 门（`pnpm typecheck` + `pnpm test`）兜底**；本次改动仅为 `packages/ws-replication` 的 peer FSM + 包内测试，V3/V4 已覆盖包门 |
| V8b | 广域回归（替代性证据，非 root 门）：`NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages --typecheck.enabled=false` | **401 文件 / 5549 用例：5521 绿 / 28 失败**；28 个失败全部集中在 3 个 CLI 子进程族（`vfsl-codegen` 15、`vfsl` 6、`dsh-persistence` 7）——这些测试 spawn `pnpm`/`tsx` CLI，被本机 corepack `pnpm` 版本错配打红（例：`schema-check-cli.test.ts` 期望 exit 2 实得 1）。**`ws-replication` / `replication-protocol` / 其余 runtime 包零失败**，与本次改动无关，属环境性基线 |
| V9 | `packages/ws-replication` 全包 runtime 回归（即 V4） | 覆盖 wire/lifecycle 相关既有族（auth/HELLO、open/bootstrap/live、reconcile、periodic-reconcile、close/GOAWAY、epoch、backpressure、liveness、observer、real-transport、API types、protocol faults）——零翻转 |

### 7.1 C13 测试纪律核查（新增测试文件）

| 纪律 | 核查结果 |
| --- | --- |
| 只断言外部行为 | 断言面 = wire 帧（kind / namespaceId / 字段集 / 序列位置）、close code+reason、observer 事件（`channel-state-changed` / `namespace-failed` / `backoff-scheduled` / `goaway-received`）、`getNamespaceState`/`getConnectionState` 投影、构造期 `TypeError`、`DEFAULT_REPLICATION_LIMITS` 运行时值 |
| 零源码 grep | `grep -nE "readFileSync|fs\."` 零匹配；唯一源码 import = 结构守卫 `MAX_CONCURRENT_OPEN_ADMISSIONS`（深路径，先例 issue450，ADR/契约显式允许） |
| 零 skip/only/todo | `grep -nE "\.(skip|only|todo)\b"` 零匹配 |
| 零 mock 被测对象 | `grep -n "vi\.mock"` 零匹配；`vi.fn()` 仅用于 issue299 先例的 `provideNomicoreRegistry` 宿主缝桩（插件装配路径） |
| 只用既有 driver 缝 | `boot()` / `createHub`（`makeShardedReplicationFacade`）/ `wrapHubRegistry`（文件内 Proxy gate，O8 形状）/ `limits` / `peerObserver` / `advanceMs` / `waitFor:'none'` / `start:false` / `settle` / `settleUntil` / `injectHub` / `closePeerSide` / `closeHubSide` / `createMemoryDuplexTransport`（公共 `/testing`）；零新增生产 seam |
| 负控改前绿 | ⑥(a)(b)(c)、⑧ N=10、C1-4、C3-GOAWAY、C3-stop、O7(a)(b)、C11 —— 见红灯证据 §2（改前）与 §4（改后） |
| 红灯红在根因 | 16 个改前红灯全部为 blocked/1008/无窗口/键缺失/白名单拒绝类断言，无 fixture 超时/入口错误（唯一一次 `settleUntil 预算耗尽` 出现在 ⑩ 的首次 fixture 版本，已修正为分批前置，见 D3） |
| ⑧ 拓扑（O3） | N=10 半边用 listen 单体 Hub（无 4 槽上界）；N=2 亦用 listen（2 ≤ 4，两种拓扑皆合法） |

## 8. 收尾状态

```text
$ git status --porcelain
 M packages/ws-replication/src/defaults.ts
 M packages/ws-replication/src/peer-connection.ts
 M packages/ws-replication/src/peer-namespace.ts
 M packages/ws-replication/src/plugin.ts
 M packages/ws-replication/src/types.ts
 M packages/ws-replication/src/validate.ts
 M packages/ws-replication/test/ws-replication-api.test-d.ts
 M packages/ws-replication/test/ws-replication-issue299-ac-red.test.ts
 M packages/ws-replication/test/ws-replication-issue418-edge-session-split-contract.test.ts
 M packages/ws-replication/test/ws-replication-observer-red.test.ts
?? packages/ws-replication/test/ws-replication-issue478-open-window.test.ts
?? wiki/raw/task_478_sa3_implementation_notes.md
?? wiki/raw/task_478_sa3_red_evidence.md
（另有 Host-owned 输入产物：wiki/raw/task_478_dispatch.md、task_478_sa1_design.md、task_478_sa2_review.md、
 task_478_sa6_acceptance_contract.md、task_478_sa8_conflict_gate.md、task_issue-478.md）
```

- 未执行 `git add` / `git commit` / `git push` / PR 创建；未改 Issue #478/#476 状态。
- 建议 commit message（Controller 选择）：

```text
fix(ws-replication): peer OPEN 在途窗口 maxConcurrentOpensPerConnection（#478，ADR 0036）

- limits 新键（必填成员/缺省 4/positiveSafeInteger/LIMIT_KEYS append-only；Hub 校验携带不读、peer 不 clamp）
- 在途派生自 controller opening；startOpen() 唯一门 = 连接层 FIFO 泵；释放单点 = setState 离开 opening 经内部宿主 facet
- openActiveTargets hybrid：可泵数 ≤ 窗口保留 HEAD 单遍（≤4 事件序逐字），> 窗口两阶段（ADR 0036 修订段登记收窄）
- 协议 §7.1/§17/§24.5 同步；§15.1/§16 零改动；包 AGENTS.md 边界行
- 新增 issue478 验收测试 26 例（改前 16 红 / 10 绿 → 改后 26 绿），既有金标仅机械补键

Refs #476（tracking，不关闭）
Closes #478
```

## 9. 交后续阶段的事项

- **Controller / PR 描述**（M8）：须同时引用 Issue checkbox #4 的收窄裁定（ADR 0036 修订段 `:95–104`）与 checkbox ⑥ 的逐字不变证据（⑥(a)(b)(c)）；`Refs #476` / `Part of #476`，不 `Closes #476`。
- **SA4/SA7**：可复跑 V2–V4；`node_modules` 脚手架已保留（gitignored）。
- **CI**：root `pnpm typecheck` + `pnpm test` 必须绿（本地受宿主安装缺 `domains/*`/`apps` 依赖限制未执行，见 §7 V7/V8）。
- **设计侧 follow-up（不在本票）**：SA2 N1（队头持续不应答 + 整连接恢复 ⇒ 尾部饥饿放大）、N2（mode 1 `opening` 无 timer 窗口）、N3（`apps/yjs-server` 配置 allowlist 家族级滞后）、N5（`state` 公共可变字段）——均未在本实现中改动。
