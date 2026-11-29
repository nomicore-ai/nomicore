# Issue #479 SA9 标准评审 — OPEN 在途窗口生命周期边覆盖与 D1 最小修复

- dispatch：`sa-a7a11022-6b56-411c-99df-e6e22297eed5`（mabf-sa9，standards-review，iteration 0）
- 权威审查对象：`git diff c3e140803fdefec5dc164d15a549f697ca308bfc..1bab2366bce462df043a6d292cf82bad2961c17d`
- HEAD：`1bab2366bce462df043a6d292cf82bad2961c17d`；base：`c3e140803fdefec5dc164d15a549f697ca308bfc`
- 两提交：`29ba5a9cb96d2d30fab564301317a9fe1830b265`（生产 + 测试 + 前期证据）与 `1bab2366bce462df043a6d292cf82bad2961c17d`（SA7 终验台账）
- 审查方式：只读源码、测试、规范与既有证据；独立执行 `git diff --check`、范围/blob 核对及当前 HEAD 的根 `pnpm typecheck`。**未运行测试、未启动服务、未修改任何交付代码/测试/设计/他人工件。**

## 1. Verdict

# **approve**

- **0 BLOCKER / 0 MAJOR / 1 个本审新增 MINOR**（S9-1：一处测试注释的源码行号漂移）。
- SA4 的 N-1/N-2/N-3 已被 SA7 的终版红灯复演、根门与 16 文件回归证据闭合；N-4/N-5/N-6 仍只是可选测试加固或 fixture 维护注记，不阻断 approve。
- `pumpOpens(only?)` 是对 ADR 0036 修订段 `:97` 的最小实现回归：没有第二 `startOpen()` 调用点、第二在途计数器、新生产缝、新公共导出、新 wire/事件语义或新的释放路径。
- 新测试全部由仓库入口发现，采用外部行为断言，未以源码文本、mock、环境开关、吞错或放宽金标代替行为验证。
- ADR、协议、包 AGENTS、README、CONTEXT 不改的判定成立；交付 diff 卫生、提交内容、证据命名和最终门禁证据均可复核。

## 2. 审查依据

规范与契约：

- 根 `AGENTS.md:19,37-39`；`packages/ws-replication/AGENTS.md:5,14-16,23-28`；`docs/AGENTS.md:5,9-13`。
- `CONTEXT.md:181-183`；`docs/adr/0036-peer-open-in-flight-window.md:37-71,84-103`。
- `docs/protocols/instance-replication-v1.md:159,163-179,532-564,587-619,625-643`。
- 关联边界复核：ADR 0010 的 issue #254 修订 `:363-410`；ADR 0012 的所有权与配置边界 `:5-22,31-38`。

实现、先例与证据：

- `packages/ws-replication/src/peer-connection.ts:136-181,284-318,470-536,770-856,1086-1210,1242-1280`。
- `packages/ws-replication/src/peer-namespace.ts:348-369,2199-2231,2377-2412`。
- 新测试 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts:1-1356`（全文）。
- 上游先例 `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`，尤其 helper `:73-307`、⑥ `:650-799`、C3/C4 `:1046-1419`、C11 `:1517-1600`。
- SA1 设计、SA2 设计评审、SA3 实现说明与红灯证据、SA4 实现评审、SA8 实现后门禁、SA7 动态终验。
- 工程入口：`vitest.config.ts:14-22`、`packages/ws-replication/tsconfig.json:1-4`、根 `package.json:6,10-15`。
- 原始日志只读复核：`/tmp/sa7-479-root/{typecheck.log,test.log,test2-pathfix.log,replay-red-run1.log,head-csc16.log,head-full-package.log,head-real-transport.log}`。

## 3. 权威范围与提交卫生

### 3.1 范围核对

| 项 | 独立观察 | 判定 |
| --- | --- | --- |
| 业务代码面 | 恰为 `peer-connection.ts`（+22/−8）与新增 `…issue479-open-window-lifecycle.test.ts`（1356 行 / 9 `it`） | 与设计 ALLOW LIST 一致 |
| 完整交付面 | 另含 Issue、dispatch、SA1/2/3/4/6/7/8 等 `wiki/raw` 证据；合计 13 个路径 | 均为本票证据，不是意外业务扩散 |
| 冻结面 | `peer-namespace.ts`、Hub 文件、`src/index.ts` / `src/testing.ts`、协议包、#478 金标、driver/harness、工程配置均不在 `base..HEAD` diff | 通过 |
| 生成物/依赖/临时物 | 无 lockfile、package manifest、`dist`、日志、probe、dump、临时脚本或 CI 时长生成物变更 | 通过 |
| 最终提交内容 | `1bab236` 只改 `task_479_dispatch.md` 并新增 `task_479_sa7_final_verification.md` | 与 docs 提交说明一致 |

当前工作树在本审开始及根 typecheck 后均有 **` M wiki/raw/task_479_dispatch.md`**。逐行 diff 显示它是 Controller 为本轮 SA9/SA10 追加的 Host-owned 派发记录，位于已提交 HEAD 之外；它不属于 `base..HEAD` 交付，也不是本审修改。故“提交交付 diff 干净”成立，但不把实时工作树误报为字面全干净。

### 3.2 diff 与提交说明

- 本审独立执行 `git diff --check c3e1408..1bab236`：**exit 0，零输出**。
- `29ba5a9` 标题虽以 `test(ws-replication)` 开头，正文同时明确列出 D1 生产修复、9 用例与各门结果，和实际内容相符；没有 `Closes #476`。
- `1bab236` 的说明准确对应 SA7 根门、反向补丁红灯与 L3 终版复演证据。
- 本工件名 `task_479_sa9_standards_review.md` 与 #478 的 `task_478_sa9_standards_review.md` 先例一致。

## 4. 代码质量与架构纪律

### 4.1 功能改动最小且没有第二入口

| 位置 | 实际改动 | 标准判定 |
| --- | --- | --- |
| `peer-connection.ts:837` | 私有方法由 `pumpOpens()` 变为 `pumpOpens(only?: PeerNamespaceController)` | 私有实现细节；无公共 API 变化 |
| `peer-connection.ts:839-841` | `candidates = only === undefined ? [...controllers.values()] : [only]`，循环共用 | `only` 有实际用途；无死参数、死代码或平行泵 |
| `peer-connection.ts:811` | ≤窗口分支改为 `this.pumpOpens(controller)` | 恢复“投影一个、启动一个”；不是第二 `startOpen()` 调用点 |
| `peer-connection.ts:845` | 仍是 peer 侧唯一 `controller.startOpen()` 实际调用 | 符合 ADR 0036 决策 2 与包 AGENTS `:15` |
| `peer-connection.ts:157,311,800` | facet、ready `addTarget`、>窗口分支仍省略 `only` | 三个既有全 Map 调用形态均不变；没有新增第二调用点来承接它们 |

对 L7 形态 `[ns1 disconnected, ns2 disconnected, ns3 targeted, ns4 targeted]`、窗口 4，当前实现逐 controller 得到：

```text
ns1 d→t, ns1 t→o, ns2 d→t, ns2 t→o, ns3 t→o, ns4 t→o
```

这正是 ADR 0036 `:97` 的单遍语义，也是新测试 `…issue479…test.ts:1201-1211` 的精确期望。>窗口 `:794-802` 不做功能改动，仍先完成全部 d/f→targeted 投影，再一次全 Map 泵。

### 4.2 单一事实源、生命周期与错误不变量

| 不变量 | 文件:行号证据 | 判定 |
| --- | --- | --- |
| 在途数派生自 `opening` | `peer-connection.ts:842,849-856` 每次实际启动前调用 `countOpening()`，遍历 controller 状态 | 无独立计数器，无漂移源 |
| FIFO = Map 插入序 | `peer-connection.ts:67,306-307,787-793,837-846`；Map 只有插入点，无 delete/reinsert | ≤窗口逐泵恢复 Map 序；其它路径保持全 Map 快照 |
| 释放单点 | `peer-namespace.ts:2210-2230`：同态早退、`this.state` 唯一写点、`from==='opening'` 后通知；facet 在 `peer-connection.ts:157` | 对称且 exactly-once；本票未改 |
| open timer 只在实际启动后武装 | `peer-namespace.ts:348-352`；泵过滤在 `peer-connection.ts:842-845` | 排队 target 不经过 `startOpen()`，不烧 `openTimeoutMs` |
| 泵守卫 | `peer-connection.ts:838` 仍为 `ready && !goawayActive`；连接收口先迁状态再投影见 `:1111-1130`、`:1154-1175` | 收口期释放通知被吸收，不产生新 OPEN |
| 错误/恢复 | `peer-namespace.ts:2401-2411` 复用既有 timeout→failed→`requestConnectionRecovery`；`peer-connection.ts:1201-1209` 复用 detach-close/backoff | 无新错误码、静默 fallback、吞错或 clamp |

生产注释与代码同步：`peer-connection.ts:774-781` 区分 ≤窗口单遍和 >窗口两阶段；`:803-807` 正确把快照重检理由改为 observer 重入；`:815-846` 完整说明 `only`、共享守卫/派生计数/过滤/唯一调用点。引用 ADR `:88`（⑥硬门）、`:97`（≤窗口单遍）、`:101`（事件序登记仅 >窗口）均可逐行核对，未把描述性登记误用为 ≤窗口规范。

observer 重入下嵌套全 Map 泵仍可能出现既有的 O-1 家族次序差异；当前 diff 没有新增该入口，设计和 SA7 已明确登记。它不是本修复引入的回归，也不构成否定 ADR `:97` 的理由。

## 5. 测试纪律与质量

### 5.1 入口、缝与禁用项

| 检查 | 证据 | 判定 |
| --- | --- | --- |
| runner 发现 | 新文件匹配根 `vitest.config.ts:15` 的 `packages/*/test/**/*.test.ts`；SA7 根测试日志明确列出该文件 9 tests | 通过 |
| 类型检查发现 | `packages/ws-replication/tsconfig.json:3` 包含 `test/**/*.ts`；根 typecheck 串联该包 | 通过 |
| 用例数/组织 | 静态读取为 9 个 `it`、8 个 `describe`；每例有 20s/30s 上限 | 与交付说明一致 |
| 外部行为 | 使用 wire 解码、close、observer、`getNamespaceState` / `getConnectionState`、显式 testing scheduler 读数 | 无源码文本作为测试判据 |
| 禁用控制 | 无 `it/describe.skip/only/todo`、`xit/xdescribe`；无 `vi` import 或 `vi.mock`；无 `process.env`、原生 timer、real sleep、文件读取、子进程、空 catch | 通过；`:18` 仅是“零 `vi.mock`”头注文字 |
| 新面 | 无 `export`、无 `from '../src…'` 深 import、无生产文件/测试 driver 改动 | 零新导出、零新生产缝 |
| 其它纪律 | 无 `Math.random` / `Date.now` / console 探针 / `as any` / ts 抑制注释 | 通过 |

`scheduler.pending()` 是 `packages/namespace-registry/src/testing.ts:73-83,86-119` 明示的 testing surface，经既有 `boot()` 在 `test/driver.ts:542-555` 注入，不是新缝。L3 在 `…issue479…test.ts:771-777` 把 A/B 差分作为主判别，并在 `:779-850` 保留时间负控和恢复归属，未以恒真断言代替“排队零 open timer”。

### 5.2 局部 helper 与 #478 先例

- `makeRecorder`、`channelEdges(AfterReady)`、`makeLabels`、`edgeChannelSequence`、`openingEdgesOf`、`peakOpening` 与 #478 `:95-174` 同形。
- `makeOpenGate` 与 #478 `:176-236` 同形；`edgeShim`、target 建立、状态/wire helper、`releaseGate`、`bootWindowed` 与 #478 `:238-307,1048-1096` 同形。新文件直接传已存在的 `limits.maxConcurrentOpensPerConnection` 键，不再保留 #478 为“类型尚未存在”而设的 `withLimit` cast，属于正确演进而非不一致。
- 新 helper `edgeCount` / `releaseEdgesOf` 只投影公开 observer 边沿；`openSequence` / `hubErrorFrames` 只解码公开 wire；`idAt` 等 fixture 越界响亮抛错。
- `makeNoSinkHub`（`:253-310`）以公共 `createHubReplicationEdge` 和 `resolveSessionSink:()=>undefined` 组成真实宿主部署形态；未 mock peer、edge、Registry 或状态机。其结构与 `test/issue424-sharded-hub.ts:451-492` 的 facade 先例一致。
- L7/L8 共用 `bootMixedReconnect`（`:510-547`），以真实首代 live→失联→backoff 期 addTarget→第二代 ready 构造混合 d/t，避免仅靠私有字段伪造状态。

### 5.3 断言强度

- L1（`:575-632`）锁定 5 个真实 ns ERROR 的 code/namespaceId/次序、5 次 remote-error、精确 10 条释放→补位边、每 target 恰一次释放、峰值与终态；未采用可弱化判别力的退化路径。
- L2（`:652-730`）证明满窗 addTarget 不立即 OPEN，并按 ns3→ns4→ns5 的既有等待者次序补位。
- L4（`:883-972`）锁定 no-sink 零 OPEN 应答、既有 5000ms 超时、恰一次恢复、零 peer ERROR、精确 4 个 observer 类型及重连满窗。
- L5/L6 对 removeTarget 和失联分别给出 `opening→closing` / `opening→disconnected` 的边沿计数；L6 的 `:1113-1125` 以 backoff 事件为机器分界，避免“失联后”的含糊切分。
- L7 是精确序列红线；L8a/L8b 以精确 `toEqual` 锁定 >窗口两阶段序。SA4 所述 L8b 额外索引断言虽冗余，但不会掩盖或放宽主断言。

## 6. SA4 六条 MINOR 的独立处置

| SA4 项 | 当前证据与独立判定 | 是否阻断 / 最小建议 |
| --- | --- | --- |
| **N-1：13:33 红灯 vs 13:36 终版测试** | **已闭合。** SA7 `task_479_sa7_final_verification.md:151-215` 在一次性 worktree 中仅把生产 blob 还原为 base 的 `1e4ec02`，保留终版测试；3/3 为恰 L7 红、其余 8 绿，L3 也 3/3 绿。本审直接读 `/tmp/sa7-479-root/replay-red-run1.log`：L3 绿、L7 在 `:1204:9` 纯序列差，无预算耗尽/超时。 | 不阻断；无需再改。旧红灯时间差不再是证据缺口。 |
| **N-2：根 `pnpm test` 未在实现阶段执行** | **已闭合。** SA7 `:57-147` 记录首跑环境失败、PATH 修正与全量复跑；原始 `test2-pathfix.log:785-787` 为 493/493 文件、6026/6026 用例、Type Errors no errors，`:323` 含新文件 9 tests。 | 不阻断；合并前仍按常规确认目标 PR CI，而非把本机结果冒充 CI。 |
| **N-3：门 4 从 15 变 16** | **合理且已闭合。** 新文件自身合法断言 `channel-state-changed`，所以动态清单自然为 15 个既有 + 1 个新增。SA7 `:308-312` 明示口径；`head-csc16.log:21-22` 为 16/16、225/225 = 216+9，既有 15 个没有因改清单而消失。 | 不阻断；后续文档保持“15 既有 + 1 新增”的显式口径即可。 |
| **N-4：timeout 出口无显式 `releaseEdgesOf`** | 仍存在，但属覆盖粒度而非错误断言。L3 `:810-850`、L4 `:909-925` 已由 open-timeout 事件归属、恰一次 recovery、零 opening、全 disconnected 及重连满窗证明外部终局；设计本就只把重放边硬断言分给 L5/L6。缺的是对 timeout target 的 `opening→failed` 逐边直接钉死。 | **MINOR，不阻断。** 可选在取得 timeout namespaceId 后，对其 label 加 `releaseEdgesOf(...) === ['failed']`；不要以此替代现有恢复断言。 |
| **N-5：L8b 冗余断言** | `:1312-1323` 的精确 7 边已经蕴含 `:1324-1331` 的 `lastProjection < firstOpening`。后者只是显式表达语义，无测试放宽或运行风险。 | **MINOR，不阻断。** 可保留并注明“冗余显式化”，或删除重复索引断言；无需为此改生产。 |
| **N-6：`makeNoSinkHub` 无 `acceptTrusted`** | `HubReplication.acceptTrusted` 在 `src/types.ts:175-180` 明确为可选；本 driver 只在 `test/driver.ts:531-536` 调 `accept`。包 typecheck 通过，且本 facade 不被当作要求 pre-upgrade 拒绝语义的生产宿主。 | 不阻断、无需本票修改；若未来改走 trusted driver，再按 `issue424-sharded-hub.ts:463-466` 委托真实 factory。 |

## 7. 本审新增分级发现

| ID | 级别 | 文件:行号 | 问题与影响 | 最小修复建议 / 验收 |
| --- | --- | --- | --- | --- |
| **S9-1** | **MINOR** | `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts:422-426`；对照 `packages/ws-replication/src/peer-connection.ts:1111-1130` | `lostBoundaryIndex` 注释仍写 `peer-connection.ts:1113→:1114–1116`，这是修复前行号；当前 HEAD 对应 `setState('backoff')` 与 controller 循环已在 `:1127→:1128-1130`。机制描述本身正确，断言也不受影响，但静态导航锚点已漂移。 | 最小改为当前行号；更稳妥是引用 `onTemporaryFailure()` 的“先 `setState('backoff')`，再逐 controller `onConnectionLost()`”而删去易漂移行号。纯注释修正后跑 `git diff --check` 即可；无需改变任何测试期望。 |

除 S9-1 外，未发现新的 BLOCKER/MAJOR/MINOR 标准偏差。

## 8. 文档同步判定

| 文档 | 当前代码/测试与契约关系 | 不改是否成立 |
| --- | --- | --- |
| ADR 0036 | `:97` 已要求 ≤窗口保留单遍“投影一个、启动一个”；`:99` 保持投影语义；`:101` 把 d→t 前移限定为 >窗口。`peer-connection.ts:803-845` 与 L7/L8 正好兑现这些既有条款。 | **成立。** 这是代码回归，不是 ADR 语义变化；无需修订或 supersede。 |
| 协议 v1 | §7.1 `:178` 已规定 opening 上界、targeted 排队、FIFO 补位与零排队 timer；§16/§18 已有失联和 timeout 恢复语义。本次不改变 wire、状态集合或状态边。 | **成立。** 无需改 §7.1/§16/§17/§24.5。 |
| 包 AGENTS | `:15` 已完整规定唯一泵、派生在途、释放单点、FIFO、守卫和零排队 timer。 | **成立。** 修复使既有边界重新为真。 |
| README / CONTEXT | README 无 OPEN 窗口规范段；CONTEXT `:182-183` 的 Peer 高层描述仍准确。 | **成立。** 不制造第二事实源。 |
| 代码内注释 | 生产侧原错误意图说明和 `only` 语义已随代码同步。 | 已履行；仅测试注释 S9-1 有非规范行号漂移。 |

SA8 实现后门禁 `task_479_sa8_conflict_gate_impl.md` 已给出 clear；本审也未发现新的 ADR/spec 冲突或需要追加规范演进的事项。

## 9. 门禁证据与当前 HEAD 一致性

### 9.1 blob 一致性

SA7 的根门以 `29ba5a9` 为对象。当前 `1bab236` 相对它只修改 `wiki/raw/task_479_dispatch.md` 并新增 SA7 报告；生产与测试路径 `git diff --quiet 29ba5a9..1bab236 -- <两路径>` 为 0。两 blob 在两提交中逐字相同：

```text
peer-connection.ts  72571d38f829ac6646655e1fe3e88e6b3e6f2bfd
issue479 test       2de0a52531aa6a91d8be9277cf3634da8f844432
```

因此 SA7 动态结果覆盖当前 HEAD 的全部业务内容；最后的 docs commit 不会使这些结果失效。

### 9.2 证据复核表

| 门 | 可复核证据 | 本审判定 |
| --- | --- | --- |
| 当前 HEAD 根 `pnpm typecheck` | 本审执行 `/usr/local/bin/pnpm typecheck`；15 个 `tsc -p` 以 `&&` 串联，**exit 0**；SA7 `typecheck.log` 亦同 | 通过，且直接覆盖当前 HEAD |
| 根 `pnpm test` | SA7 `test2-pathfix.log:785-787`：493 passed / 6026 passed / Type Errors no errors；`:323` 含新文件 9 tests | 通过；按本审职责未重跑测试 |
| 根测试首跑环境项 | `test.log:1421-1423` 为 8 文件/28 用例失败，原始错误反复为宿主 pnpm 11.28.5 对仓库 10.28.2 的版本门；SA7 对 8 文件和全量均做 PATH 修正复跑 | 归类有原始证据，不是把 ws-replication 红灯吞掉 |
| 终版红灯 | SA7 revert worktree 3/3 恰 L7 红；原始日志显示 L3 绿、L7 `:1204:9` 序列差 | 通过，闭合 N-1 |
| `channel-state-changed` 回归 | `head-csc16.log:21-22`：16/16 文件、225/225 用例；新文件含在其中 | 通过，口径为 15 既有 + 1 新增 |
| 包全量 / real transport | `head-full-package.log:230-231`：103/1017；`head-real-transport.log:15-16`：4 文件/8 用例 | 通过 |
| #478 金标 | SA7 `:296-304`：26/26 ×3；该文件在本交付零 diff | 通过 |
| diff 卫生 | 本审 `git diff --check base..HEAD` exit 0 | 通过 |

本审没有将任何 `passWithNoTests` 输出、临时探针绿或未执行命令当作通过证据；根测试、包全量和红灯均落到实际判定行。

## 10. 剩余风险与最小后续建议

1. **S9-1（本审新增 MINOR）**：修正 `…issue479…test.ts:424` 的过期行号或改用方法名描述，避免后续读者沿错误锚点复核。
2. **N-4（可选测试加固）**：若希望把 timeout 的“释放单点”也提升到逐边永久门，可在 L3/L4 对实际 timeout target 增加 `releaseEdgesOf(...) === ['failed']`；现有终局与恢复断言继续保留。
3. **N-5/N-6（非阻断维护项）**：L8b 冗余索引断言可保留作显式语义说明；no-sink facade 只有在未来切换到 `acceptTrusted` 时才需补对应委托。
4. **既有而非本票引入的风险**：observer 重入 O-1 家族、no-sink 队头/整连接恢复尾部饥饿、mode-1 OPEN_OK 后槽位占用及 real-transport 未新增 ≥5 target 场景，均已在设计/SA7 登记为 follow-up；本 diff 未扩大这些路径。
5. **合并层风险**：本机钉定 pnpm 10.28.2 的根门已绿，但证据包没有宣称目标 PR 的 CI checks 已取得。合并前仍应由 Controller 核对目标 PR 的 typecheck 与全部 runtime/type 测试检查；这不是当前实现的 MAJOR，也不能被本 approve 替代。

## 11. 结论

当前交付符合仓库 AGENTS、模块责任、ADR 0036、协议不变量、单一事实源、生命周期对称性、文件范围、测试纪律和证据卫生标准。SA4 的溯源/根门/清单观察已由 SA7 闭合，其余观察均不阻断；本审仅新增一处测试注释行号漂移的 MINOR。

**最终标准结论：`approve`（0 BLOCKER / 0 MAJOR；S9-1 及上述可选加固不阻断）。**
