# Issue #478 SA3 红灯证据 — Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`

- 任务：`Ticket(ws-replication)：peer OPEN 在途窗口 maxConcurrentOpensPerConnection（tracer bullet，ADR 0036）`
- 改前基线：worktree HEAD `d75bfff98116571cbb6da1c422e757bc4c6c71d8`（实现前 `git diff -- packages/ws-replication/src` 为空）
- 测试文件：`packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（新增，26 用例）
- 契约：`wiki/raw/task_478_sa6_acceptance_contract.md`（§5 逐用例断言、§5.12 红灯纪律）
- 环境：Node `v24.13.0`；vitest `3.2.7`；TypeScript `5.9.3`；worktree 内 `node_modules` 以相邻安装 `/home/wangjian/nomicore/node_modules` 为 store 搭临时软链（gitignored，非交付物）。

## 1. 红灯先行：案例 ⑩（事故复现）在改前 HEAD 的原始输出

命令（实现前，源码零改动）：

```bash
NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run \
  packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false
```

原始输出（节选，`⑩（重连形态）`；`⑩（变体：首次 ready burst）` 的五面红值逐项相同）：

```text
 RUN  v3.2.7 /home/wangjian/nomicore-fix-issue-478

 ❯ packages/ws-replication/test/ws-replication-issue478-open-window.test.ts (2 tests | 2 failed) 50ms
   × issue #478 ⑩：事故复现——≥5 活跃 target 对 edge 工厂 Hub 重连不再被 1008 断连 > ⑩（重连形态）：7 活跃 target 重连 → 连接 ready、零 close/ERROR、首 tick OPEN ≤4、按序全部 live 35ms
     → settleUntil 预算耗尽：首连接 7 target live（当前 targeted,targeted,targeted,targeted,targeted,targeted,targeted）
   × issue #478 ⑩：事故复现——≥5 活跃 target 对 edge 工厂 Hub 重连不再被 1008 断连 > ⑩（变体：首次 ready burst）：7 target 从 start:false 起连 → 连接 ready、首 tick 4 OPEN、无 1008 14ms
     → expected 'blocked' to be 'ready' // Object.is equality
```

> 说明（fixture 定序，见实现说明 §6.4）：改前 HEAD 上「7 个一次性 `addTarget` 后 `start()`」的首连接本身就是同一 burst（1008），无法建立「7 个 live target 重连」的事故前置。故 ⑩（重连形态）先把前 4 个 target 带到 live（≤4 在途，改前 HEAD 合法），再在 ready 态追加后 3 个——使改前 HEAD 也能到达事故前置，红灯落在 **重连 burst 入口** 而非 fixture。修正后的同一命令输出：

```text
 × issue #478 ⑩：事故复现——≥5 活跃 target 对 edge 工厂 Hub 重连不再被 1008 断连 > ⑩（重连形态）：7 活跃 target 重连 → 连接 ready、零 close/ERROR、首 tick OPEN ≤4、按序全部 live
   → ⑩ 事故五面：连接 ready、零 close、零连接级 ERROR、首 tick 4 OPEN、4 opening+3 targeted: expected { connectionState: 'blocked', …(4) } to deeply equal { connectionState: 'ready', …(4) }

AssertionError: ⑩ 事故五面：连接 ready、零 close、零连接级 ERROR、首 tick 4 OPEN、4 opening+3 targeted: expected { connectionState: 'blocked', …(4) } to deeply equal { connectionState: 'ready', …(4) }

- Expected
+ Received

  {
-   "connectionErrorCodes": [],
-   "connectionState": "ready",
+   "connectionErrorCodes": [
+     "CONNECTION_POLICY_VIOLATION",
+   ],
+   "connectionState": "blocked",
    "firstTickOpens": [
+     "OPEN_NAMESPACE",
+     "OPEN_NAMESPACE",
      "OPEN_NAMESPACE",
      "OPEN_NAMESPACE",
      "OPEN_NAMESPACE",
      "OPEN_NAMESPACE",
+     "OPEN_NAMESPACE",
    ],
-   "peerSideCloseInfo": undefined,
+   "peerSideCloseInfo": {
+     "code": 1008,
+     "reason": "protocol-error",
+   },
    "states": [
-     "opening",
-     "opening",
-     "opening",
-     "opening",
-     "targeted",
-     "targeted",
-     "targeted",
+     "disconnected",
+     "disconnected",
+     "disconnected",
+     "disconnected",
+     "disconnected",
+     "disconnected",
+     "disconnected",
    ],
  }
```

红灯五面（与契约 §5.5 改前断言 1–5 逐项对应）：连接 `blocked` / close `{1008,'protocol-error'}` / 1×连接级 `ERROR{CONNECTION_POLICY_VIOLATION}` / 7×`OPEN_NAMESPACE` / 7×`disconnected`。红灯原因 = 根因（Hub OPEN 准入第 5 个在途 OPEN 的 1008），不是 fixture/超时/入口错误。

## 2. 改前全量基线（26 用例：16 红 / 10 绿）

命令（实现前，源码零改动；`--reporter=verbose`）：

```bash
NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run \
  packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false --reporter=verbose
```

汇总：`Tests  16 failed | 10 passed (26)`。

| # | 用例 | 改前 | 改前实际（失败断言摘要） | 红灯类型 |
|---|---|---|---|---|
| ⑩-a | 事故复现（重连形态，7 target） | 红 | `connectionState:'blocked'`、close `{1008}`、1×`CONNECTION_POLICY_VIOLATION`、7×OPEN、7×`disconnected` | 根因（1008 burst） |
| ⑩-b | 事故复现（首次 ready burst，7 target） | 红 | 同上五面 | 根因（1008 burst） |
| ① | 10 target 首 tick：4 opening / 6 targeted / 4 OPEN | 红 | `connectionState:'blocked'` + 1008 + 10 opening | 根因（无窗口） |
| ② | FIFO 逐个放行：`targeted→opening` 序列 = ns1..ns10 | 红 | `初始 4 opening: expected +0 to be 4`（实际 0 opening / 10 disconnected） | 根因（无窗口） |
| ⑥(a) | ≤4 fresh connect 完整帧序/事件序 = 改前 HEAD 金标 | **绿** | —（金标见 §3） | 负控 |
| ⑥(b) | ready 态 add 第 4 个 target 同步开窗 + 恰 1 OPEN | **绿** | — | 负控 |
| ⑥(c) | ≤4 重连首 8 条 `d→t / t→o` 交错事件序 | **绿** | — | 负控 |
| ⑧ N=2 | `maxConcurrentOpensPerConnection:2` 首 tick 恰 2 opening | 红 | `其余 8 target 恒 targeted: expected +0 to be 8`（键被忽略 → 10 opening） | 根因（键未实现） |
| ⑧ N=10 | 设 10 → 10 个同 tick 全部 opening（listen Hub，O3） | **绿** | —（偶然绿：HEAD 无窗口，10 个本就全 opening） | 负控/半绿 |
| ⑨-a | 缺省 4 进入冻结 `DEFAULT_REPLICATION_LIMITS` | 红 | `expected undefined to be 4` | 根因（键缺失） |
| C2 | 结构守卫：缺省 ≤ `MAX_CONCURRENT_OPEN_ADMISSIONS` | 红 | `actual value must be number or bigint, received "undefined"` | 根因（键缺失） |
| ⑨-b | 双入口非法值构造期 `TypeError`；1/4/10 接纳 | 红 | `maxConcurrentOpensPerConnection=0（hub 入口）必须构造期 TypeError`（HEAD 静默接受） | 根因（无校验） |
| ⑨-c | hub/peer 插件 `limits` 白名单接纳新键 | 红 | `TypeError: hub replication limits: invalid configuration` | 根因（`LIMIT_KEYS` 拒绝） |
| C1-4 | Hub 两入口校验并携带（负控） | **绿** | —（HEAD 忽略未知键，语法上不抛） | 负控 |
| C3-OPEN_OK | 放行 ns1 → ns1 离开 opening、ns3 补位、opening ≤2 | 红 | `expected [Array(5)] to deeply equal ['opening','opening',…]`（实际 5×disconnected，1008） | 根因（无窗口/1008） |
| C3-ERROR | ns2 ERROR → failed + FIFO 队首补位 | 红 | 初始 `expected ['disconnected','disconnected'] to deeply equal ['opening','opening']` | 根因（1008） |
| C3-timeout | 恰 1 个 `open-timeout` + 恢复轨道 + 重连首 tick ≤2 | 红 | 初始 `expected ['disconnected','disconnected'] to deeply equal ['opening','opening']` | 根因（1008） |
| C3-removeTarget | opening 中 removeTarget → closing + 补位 | 红 | 同上 | 根因（1008） |
| C3-lost | 失联 → 零 opening / backoff 零新 opening / 重连 ≤2 | 红 | 同上 | 根因（1008） |
| C3-GOAWAY | GOAWAY 静默 → 零 opening、drain 零新 opening（listen 拓扑） | **绿** | — | 负控 |
| C3-fatal | Hub 1008 → blocked、重建首 tick ≤2 | 红 | 初始 `expected ['disconnected','disconnected'] to deeply equal ['opening','opening']` | 根因（1008） |
| C3-stop / C4-2 | `stop()` → 全 closed、零 opening（listen 拓扑） | **绿** | — | 负控 |
| C4-1 | 满窗 addTarget(ns5) 留 targeted、OPEN 不增 | 红 | `满窗 addTarget 必须留在 targeted: expected 'opening' to be 'targeted'` | 根因（无窗口，第 5 个立即开） |
| O7(a) | Hub 侧 `limits=1` 携带不读 → 2 个同 tick OPEN 均接纳 | **绿** | — | 负控 |
| O7(b) | peer `limits=10` 对 edge Hub（上界 4）→ 10 OPEN + 1008（不 clamp） | **绿** | — | 负控 |
| C11 | 窗口场景事件/帧型别与字段集零新增 | **绿** | — | 零变化面 |

> 注（与 dispatch 文案的差异）：dispatch 括注「负控 ⑥ 与 ⑧-N=2…必须在改前即绿」与 SA6 契约 §5.9 冲突（契约明确 `N=2` 半边改前红：键被忽略 → 10 opening）；本表按 SA6 契约为准，`N=10` 半边（dispatch 括注所指的偶然绿半边）改前绿。

## 3. ⑥(a) 金标采集（M9：先于实现，在改前 HEAD 冻结）

在改前 HEAD 用同一夹具（4 target fresh connect，edge 工厂 shim、无 gate、`start:false`）打印完整序列，随后把输出冻结进测试文件（`GOLD_4_PEER_KINDS` / `GOLD_4_HUB_KINDS` / `GOLD_4_CHANNEL_EDGES`），断言 `toEqual`；冻结后改前 HEAD 复跑 ⑥(a) = 绿（见 §2）。采集原始行：

```text
GOLD_CAPTURE {"peer":["HELLO","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","BOOTSTRAP_ACK","SYNC_STEP1","BOOTSTRAP_ACK","SYNC_STEP1","BOOTSTRAP_ACK","SYNC_STEP1","BOOTSTRAP_ACK","SYNC_STEP1","SYNC_STEP2","SYNC_STEP2","SYNC_STEP2","SYNC_STEP2","SYNC_APPLIED","SYNC_APPLIED","SYNC_APPLIED","SYNC_APPLIED"],"hub":["HELLO_ACK","OPEN_OK","BOOTSTRAP_SNAPSHOT","OPEN_OK","BOOTSTRAP_SNAPSHOT","OPEN_OK","BOOTSTRAP_SNAPSHOT","OPEN_OK","BOOTSTRAP_SNAPSHOT","SYNC_STEP1","SYNC_STEP2","SYNC_STEP1","SYNC_STEP2","SYNC_STEP1","SYNC_STEP2","SYNC_STEP1","SYNC_STEP2","SYNC_APPLIED","SYNC_APPLIED","SYNC_APPLIED","SYNC_APPLIED"],"edges":["ns1:targeted>opening","ns2:targeted>opening","ns3:targeted>opening","ns4:targeted>opening","ns1:opening>bootstrapping","ns2:opening>bootstrapping","ns3:opening>bootstrapping","ns4:opening>bootstrapping","ns1:bootstrapping>reconciling","ns2:bootstrapping>reconciling","ns3:bootstrapping>reconciling","ns4:bootstrapping>reconciling","ns1:reconciling>live","ns2:reconciling>live","ns3:reconciling>live","ns4:reconciling>live"]}
```

## 4. 实现后同一批测试：26/26 绿

```text
 ✓ packages/ws-replication/test/ws-replication-issue478-open-window.test.ts (26 tests) 363ms
      Tests  26 passed (26)
```

逐用例绿（verbose 摘要）：

```text
✓ ⑩（重连形态）  ✓ ⑩（变体：首次 ready burst）  ✓ ①  ✓ ②
✓ ⑥(a)  ✓ ⑥(b)  ✓ ⑥(c)  ✓ ⑧ N=2  ✓ ⑧ N=10
✓ ⑨-a/C1-1  ✓ C2  ✓ ⑨-b  ✓ ⑨-c  ✓ C1-4
✓ C3-OPEN_OK  ✓ C3-ERROR  ✓ C3-timeout  ✓ C3-removeTarget  ✓ C3-lost  ✓ C3-GOAWAY  ✓ C3-fatal  ✓ C3-stop/C4-2
✓ C4-1  ✓ O7(a)  ✓ O7(b)  ✓ C11
```

## 5. 门（实现后）

| 门 | 结果 |
| --- | --- |
| `NODE_OPTIONS=--conditions=nomicore-source tsc -p packages/ws-replication/tsconfig.json` | **0 错**（exit 0） |
| 包内全量 runtime：`vitest run packages/ws-replication/test --typecheck.enabled=false` | **102 文件 / 1008 用例全绿**（基线 101/982 + 新增 26） |
| 既有金标：issue418（C5b `FROZEN_LIMITS` 补键）、issue299（`expectedLimitKeys` 补键）、observer-red（`limits` literal 补键）、issue423、codec issue246 doc-contract | **99 用例全绿**（仅机械补键，`toEqual`/精确集合语义不变） |
| `git diff --check` | 干净（exit 0） |
| 广域回归（补充证据）：`vitest run packages --typecheck.enabled=false` | 401 文件 / 5549 用例：5521 绿 / 28 失败；失败全部集中在 3 个 `pnpm` CLI 子进程族（`vfsl-codegen` 15、`vfsl` 6、`dsh-persistence` 7，本机 corepack pnpm 版本错配所致），`ws-replication` / `replication-protocol` 零失败 |
| root 门（`pnpm typecheck` / `pnpm test`） | 见实现说明 §7：13 个包 tsc 全绿；`apps/yjs-server` 与 root `pnpm test` 受宿主安装缺第三方依赖（`ws`/`yjs`/`domains/*`）限制未能在本 worktree 内执行，CI root 门兜底 |
