# Issue #478 SA7 动态终验 — Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`（final-verification，iteration 0）

- dispatch：`sa-540ac690-ae90-4186-8053-5dd4837c8c36`（mabf-sa7，phase final-verification）
- 被验对象：worktree `/home/wangjian/nomicore-fix-issue-478`，分支 `mabf/issue-478`，**已提交 HEAD `1fa4380`**（父 = 权威 base `spec/476-peer-open-in-flight-window` @ `d75bfff`）
- 验证方式：**动态**（运行时数据流 / 状态机 / 释放与清理）；只读交付内容，未改任何已提交源码/测试/文档；临时探针只存在于 `.worktrees/sa7-base`（d75bfff）与 `.worktrees/sa7-head`（1fa4380）两个临时 worktree，收尾已删除。不做通用设计/实现评审（SA4 已 approve）。
- 结论：**approve**（0 行为偏差；0 BLOCKER；1 项既有隐患的非回归观察 + 若干未覆盖风险登记，见 §11/§12）

---

## 1. Inputs

| 输入 | 状态 | 用途 |
| --- | --- | --- |
| `wiki/raw/task_issue-478.md` | 已读 | Issue 14 项 checkbox、实施顺序纪律 |
| `wiki/raw/task_478_sa6_acceptance_contract.md` | 已读（651 行） | 契约 C1–C14、§5 逐用例断言面、O1–O11 |
| `wiki/raw/task_478_sa1_design.md` | 已读 | 批准设计（O1 hybrid、§13 ALLOW/DENY） |
| `wiki/raw/task_478_sa3_red_evidence.md` / `task_478_sa3_implementation_notes.md` | 已读 | 红灯/金标/门自述、偏离 D1–D6 |
| `wiki/raw/task_478_sa4_review.md` | 已读 | approve；§11 建议的后续动态项（M1 观察者重入、real-transport 同构） |
| `wiki/raw/task_478_sa8_conflict_gate_impl.md` | 已读 | clear；冻结面清单（§5）作为本轮零变化面对照 |
| `git show --stat 1fa4380`、`git diff d75bfff 1fa4380` | 已读 | 交付范围：6 个 `src/` 文件 + 新测试 + 4 个金标补键 + 协议/ADR/AGENTS |

## 2. Runtime environment

- Node `v24.13.0`；vitest `3.2.7`；TypeScript `5.9.3`；pnpm pin `pnpm@10.28.2`（本机 corepack pnpm `11.28.5`，**不可用于 root `pnpm` 脚本**）。
- 主 worktree `node_modules`（gitignored）为指向相邻宿主安装 `/home/wangjian/nomicore/node_modules` 的软链脚手架（SA3 遗留，非交付物）。
- 临时 worktree：`.worktrees/sa7-base`（detached `d75bfff`）、`.worktrees/sa7-head`（detached `1fa4380`），`node_modules` 以软链复用主 worktree 脚手架；两侧 `packages/ws-replication/test/{driver,harness,issue424-sharded-hub}.ts` 零 diff（`git diff --stat d75bfff 1fa4380 -- <三文件>` 为空），同一探针文件在两侧字节相同（`cmp` 通过）。
- 会话开始时 `git status --porcelain` = ` M wiki/raw/task_478_dispatch.md`（Host-owned，非本次产物）；会话结束时相同（见 §13）。

## 3. Changed Data Flow Verification

设计声明改变的数据流 = 「ready 入口 / ready 态 addTarget / 离开 opening」三触发点的 `startOpen()` 调用收口到连接层 FIFO 泵；在途 = `opening` 派生；超额 target 留 `targeted`。

| Route | Design change | Runtime driver | Observed hops | Expected result | Actual result | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| ready 入口（> 窗口，重连） | 先把全部活跃 `disconnected\|failed` 投影 `targeted`，再泵至窗口 | 探针 P10（7 个一次性 addTarget → 全 live → `closePeerSide(1006)` → 重连，Hub `registry.open` 扣住） | wire2 第 2 次 ready 后 channel 边沿：`ns1..ns7:disconnected>targeted`（7 条）→ `ns1..ns4:targeted>opening`（4 条）；wire2 首 tick `peer→hub = HELLO, OPEN×4`，`hub→peer = HELLO_ACK`；states `opening×4 + targeted×3` | 两阶段投影 + 首 tick OPEN = 窗口 4 | 一致；observer 重放 opening 峰值 4 | ✅ |
| ready 入口（> 窗口，首连） | 同上 | 探针 P10-first-connection（7 个一次性 addTarget，无 gate） | `hubOpenBatches = [1,1,1,1,9,9,9]`：前 4 个 OPEN 在 Hub 发出任何后续帧之前出站（同一 burst），后 3 个 OPEN 分别在首个 OPEN_OK 释放槽位之后出站；全部 7 live；连接 ready | 任一时刻 ≤4 在途；全部 live | 一致 | ✅ |
| ready 入口（10 target、OPEN_OK 延迟） | 首 tick 恰窗口个 OPEN，其余 `targeted` | 探针 P1（edge shim + per-ns gate，缺省窗口 4） | `openFrames=4`、`hubOpenBatches=[1,1,1,1]`、states `opening×4 + targeted×6`、`disconnected=failed=0`、零 ERROR、连接 ready；再排空两轮后 OPEN 仍 4 | ≤4 / 其余 targeted / 同 tick OPEN ≤4 | 一致；重放 trace `[1,2,3,4]` 峰值 4 | ✅ |
| 释放 → FIFO 补位 | 任一 controller 离开 `opening` → 按 Map 序补位恰一次 | 探针 P2（逐个放行 ns1..ns10 gate） | 每放行一个：`newOpeningEdges` 恰为 `[ns(i+4)]`（i=1..6），i=7..10 为空（队列已空）；全程 `opening ≤ 4`；`targeted→opening` 序列 = `ns1..ns10` 各一次；最终 10 live、ready、零 ERROR、OPEN 总数 10（无重复） | FIFO、无乱序/跳过/重复 | 一致；`hubOpenBatches=[1,1,1,1,3,8,13,18,23,28]`（每个补位 OPEN 各自独立批次） | ✅ |
| ready 态 `addTarget`（≤ 窗口） | 经泵启动，新 controller 在 Map 尾 | 探针 P6b（3 live 后 add 第 4 个） | `addTarget` 返回时 state=`opening`（同步段）、`edgesSync=[ns4:targeted>opening]`；`settle` 后 OPEN 计数 3→4 | 同步开窗、恰 1 OPEN | 一致（且与改前逐字相同，§4） | ✅ |
| 可配置 N=2 / N=10 | 上界读 `limits.maxConcurrentOpensPerConnection` | 探针 P8（listen 单体 Hub + gate，10 target） | N=2：首 tick `opening=2 / targeted=8 / OPEN=2`（batch `[1,1]`），重放峰值 2，放行后 10 live；N=10：首 tick `opening=10 / targeted=0 / OPEN=10`，10 live | 同 tick `opening` 恰 N | 一致 | ✅ |
| 配置键纪律 | 必填成员 / 缺省 4 / 构造期 TypeError / 插件白名单 / Hub 携带不读 | 探针 P9 | `defaultValue=4`、`defaultKeys=17`、frozen；`0/-1/1.5/NaN/Infinity/'4'` 双入口均 `TypeError: maxConcurrentOpensPerConnection: … 必须为正有限安全整数`；`1/4/10` 接纳；hub 插件构造 accept；peer 插件构造 accept → `apply` accept → 服务 `status.state="ready"`；插件 `apply(limits=0)` → `TypeError`（含键名）且服务 `unavailable`；`createHubReplicationEdge(limits=1)` accept | 全部按契约 C1/C10 | 一致（改前对照：非法值全部 accept、插件拒绝合法键 `invalid configuration`） | ✅ |

## 4. Preserved Data Flow Verification

| Route | Preserved invariant | Runtime driver | Baseline observation（d75bfff） | Current observation（1fa4380） | Verdict |
| --- | --- | --- | --- | --- | --- |
| ⑥(a) fresh connect 4 target（edge shim、无 gate、`random:()=>0.5`） | `peer→hub`/`hub→peer` kind 全序列、统一 timeline、OPEN 帧字节、`channel-state-changed` 完整序列（16 条）逐字不变 | 探针 P6a，同一文件两侧运行，输出 JSON 行 `cmp` | 2505 字节 JSON（peerKinds 21 / hubKinds 21 / timeline 42 / openHex 4 / channelEdges 16 / eventTypes 5） | **字节相同**（`cmp -s` 通过） | ✅ |
| ⑥(b) ready 态 add 第 4 个 | 同步 `targeted→opening` + 恰 1 OPEN + 完整边沿序 | 探针 P6b | 894 字节 JSON（`stateSync=opening`、`edgesSync=[ns4:targeted>opening]`、`openCountAfterSettle=4`、`edgesAll` 16 条） | **字节相同** | ✅ |
| ⑥(c) ≤4 重连（第二条 wire） | 逐 controller 交错 `d→t / t→o`（非两阶段）、wire2 帧序、OPEN 字节、连接事件序 | 探针 P6c | 2485 字节 JSON（`channelEdgesAfterReady2` 16 条，首 8 条 = `ns_i:disconnected>targeted, ns_i:targeted>opening`；`connectionEvents` 8 条） | **字节相同** | ✅ |
| 公共导出面（运行时） | `src/index.ts` / `src/testing.ts` 导出名集合不变 | 探针 P-exports（动态 `import()` 后 `Object.keys().sort()`） | index 16 名、testing 5 名 | **完全相同**；仅 `DEFAULT_REPLICATION_LIMITS` 键数 16→17（新增 `maxConcurrentOpensPerConnection`，即设计声明的唯一变化） | ✅ |
| wire 帧 / 观测事件 / 状态 / 错误码集合 | 零新增 | 静态对照 + 运行时观察 | `packages/replication-protocol/**`、`src/{observer,frame-io,error-mapping}.ts` 零 diff；`PeerNamespaceState`(11)/`PeerConnectionState`(8)/`HubConnectionState`/35 个 observer `type:` 字面量相同；76 个 UPPER_CASE 码字面量相同 | 运行时观察到的 13 种帧 kind ⊂ 既有协议帧集（C11）；P6a 观察到的事件型别均为既有 | ✅ |
| Hub 侧 | `hub-*.ts` 零 diff；`MAX_CONCURRENT_OPEN_ADMISSIONS=4`；不读新键；peer 不 clamp | `git diff --stat` + 交付测试 O7(a)/(b) + C2（包内全量运行） | — | O7(a)（Hub limits=1 下 2 个同 tick OPEN 均接纳）、O7(b)（peer limits=10 对 edge Hub → 10 OPEN + `CONNECTION_POLICY_VIOLATION` + `{1008,'protocol-error'}` + blocked）均绿 | ✅ |
| 事故形态（改前红灯对照） | 改前 HEAD 必红于根因 | 探针 P10 精确形态（7 个一次性 addTarget）在 base | `blocked` / `{1008,'protocol-error'}` / `CONNECTION_POLICY_VIOLATION` / 7×OPEN 同一 burst（`[1,1,1,1,1,1,1]`）/ 7×`disconnected` | head 同形态：首连 ready、7 live、峰值 4 | ✅ |

## 5. State Machine Verification

夹具（C3 族）：edge 工厂 shim + `limits.maxConcurrentOpensPerConnection=2` + 5 target + per-ns Hub `registry.open` gate；初始恒为 `opening×2 + targeted×3`（`hubOpenBatches=[1,1]`，零 ERROR）。

| Initial state | Trigger | Expected transitions | Observed transitions（head） | Forbidden transitions absent | Verdict |
| --- | --- | --- | --- | --- | --- |
| ready；ns1/ns2 opening，ns3–5 targeted | OPEN_OK（放行 ns1 gate） | ns1 `opening→…→live`；ns3 `targeted→opening` 恰一次；opening ≤2 | after：states `[live,opening,opening,targeted,targeted]`，`openFrames=3`，`hubOpenBatches=[1,1,3]`，`targeted→opening`=`[ns1,ns2,ns3]`；重放 `[1,2,1,2,2,2]` 峰值 2 | 无第 4 个 opening、无重复 OPEN | ✅ |
| 同上 | ns ERROR（注入 `ERROR{ns2,INTERNAL_ERROR}`） | ns2 `opening→failed` + `namespace-failed{remote-error}` 恰一次；FIFO 队首 ns3 补位恰一次 | after：`[opening,failed,opening,targeted,targeted]`，`failedCauses=['remote-error@ns2']`，`targeted→opening`=`[ns1,ns2,ns3]`，`hubOpenBatches=[1,1,2]`（ns3 的 OPEN 在注入 ERROR 帧之后独立出站） | 无重复补位 | ✅ |
| 同上（`random:()=>0.999`） | open 超时（`advanceMs(5001)`） | 恰 1 个 `namespace-failed{open-timeout}`；连接 backoff；全部离开 opening；重连首 tick ≤2 | afterTimeout：`connectionState=backoff`，states `disconnected×5`，opening 0，`failedCauses=['open-timeout@ns1']`（恰 1）；`targeted→opening`=`[ns1,ns2,ns3]`（O5：finalize 同步段补位 ns3 随即被连接收口投影）；重连 ready：`[opening,opening,targeted,targeted,targeted]`，wire2 OPEN=2，edges 终值 `[ns1,ns2,ns3,ns1,ns2]`；重放峰值 2 | 无 stranded、无每 target 各一 timeout | ✅ |
| 同上 | `removeTarget(ns1)`（opening 中，不 await） | ns1 `opening→closing\|closed`；ns3 补位恰一次；其它不阻塞 | afterRemove：`[closed,opening,opening,targeted,targeted]`，`openFrames=3`，`hubOpenBatches=[1,1,1]`，edges `[ns1,ns2,ns3]`；放行后其余 4 个全部 live，OPEN 总数 5，`[1,1,1,4,9]` | 无阻塞、无重复 | ✅ |
| 同上 | 连接失联（`closePeerSide(1006)`） | 全部 opening→disconnected；backoff 期零新 opening；重连首 tick ≤2 | afterLost：`backoff`，`disconnected×5`，opening 0，OPEN 仍 2；重连：`[opening,opening,targeted,targeted,targeted]`，wire2 OPEN=2，edges `[ns1,ns2,ns1,ns2]` | backoff 期零补位 | ✅ |
| 同上（listen 拓扑） | GOAWAY `{SERVER_RESTARTING, 60000}` | `goaway-received`；全部 disconnected；drain 窗零新 opening | after：`draining`，`disconnected×5`，opening 0；再排空两轮 OPEN 仍 2；`goawayReceived=true` | drain 期零 opening | ✅ |
| 同上 | fatal（`closeHubSide(1008)`）→ `addTarget(existing)` 重建 | `blocked`；全部 disconnected；重建首 tick ≤2 | afterFatal：`blocked`，`{1008,'protocol-error'}`，`disconnected×5`，opening 0；重建 ready：wire2 OPEN=2，`[opening,opening,targeted,targeted,targeted]`，edges `[ns1,ns2,ns1,ns2]` | 无 stranded targeted | ✅ |
| ready；窗口 4（listen） | `stop()` | 全部 closed、连接 stopped | states `closed×5`，`stopped` | 无 opening 残留 | ✅ |
| ready；满窗（交付 C4-1） | `addTarget(ns5)` | 留 `targeted`、OPEN 不增；放行后 `t→o` 恰一次 | 交付测试绿（§7 全量 1008/1008） | — | ✅ |
| **补充**：ready；窗口 2；5 target（head） | observer 在首个 `ns1:targeted→opening` 回调内同步 `removeTarget(ns1)`（SA4 §11 M1 可选项） | 嵌套泵保持窗口不变量：下一排队者 `t→o` 恰一次、峰值 ≤ 窗口 | edges `[ns1:t>o, ns1:o>closing, ns2:t>o, ns3:t>o]`，states `[closing,opening,opening,targeted,targeted]`，重放 `[1,0,1,2]` 峰值 2；ns2/ns3 各恰一次 | 无越窗、无重复 | ✅（见 §11 O-1 既有隐患观察） |

## 6. Error and Cleanup Flow

- 跨端错配（peer 10 / Edge 4）：peer 如实发 10 OPEN → 对端 `CONNECTION_POLICY_VIOLATION` 1008 → `blocked`（O7(b) 绿）——响亮、不伪成功、不 clamp。
- open-timeout：恰 1 个 `namespace-failed{open-timeout}` + 既有 #254 恢复轨道（backoff → 重连首 tick ≤ 窗口）；排队 target 不烧 timer（P2/P1 全程 gate 保持 5001ms 之外无 timeout 事件——C3-timeout 用例断言恰 1）。
- 收口期（lost / GOAWAY / fatal / stop）释放通知被守卫吸收：零新 opening、零 stranded、重连从空窗起步（§5 各行）。
- 插件非法值：`apply` 抛 TypeError 且不注册 ready 服务（`required Cordis service "nomicorePeerReplication" is unavailable`）。
- 测试进程退出码：head 探针 17/17、base 探针 17/17（探针自身为观察型，不断言）、交付测试 26/26、包内 1008/1008，均 exit 0。

## 7. 逐项运行证据（命令 / 关键输出 / 退出码）

> 日志文件均在 worktree 之外：`/tmp/sa7-478-*.log`（临时，非交付）。`hubOpenBatches` 定义：按 `wire.timeline` 顺序，每个到达 Hub 的 `OPEN_NAMESPACE` 帧出站时 Hub 已发出的 `hub→peer` 帧数——同值 = 同一 burst（Hub 不可能在中间应答）。

### 7.1 事故回归 ⑩（重复 ≥3）

```bash
# 主 worktree @1fa4380
NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run \
  packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false --reporter=verbose
#   → Tests 26 passed (26)   EXIT=0                                   （/tmp/sa7-478-head-newtest.log）
for i in 1 2 3; do ...同上 -t "⑩"; done
#   run1/run2/run3：✓ ⑩（重连形态） ✓ ⑩（变体：首次 ready burst）  Tests 2 passed | 24 skipped  EXIT=0
```

独立探针（`.worktrees/sa7-head`，精确事故形态 = 7 个一次性 `addTarget` → 全 live → 断线重连，Hub 侧 `registry.open` 扣住）：

```text
[SA7-DATAFLOW] P10-first-connection {"reached":true,"connectionState":"ready","errorCodes":[],"openFrames":7,
  "hubOpenBatches":[1,1,1,1,9,9,9],"states":["live"×7]}
[SA7-DATAFLOW] P10-reconnect-first-tick {"wires":2,"connectionState":"ready","peerSideCloseInfo":null,
  "hubToPeerKinds":["HELLO_ACK"],"peerToHubKinds":["HELLO","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE","OPEN_NAMESPACE"],
  "errorCodes":[],"openFrames":4,"hubOpenBatches":[1,1,1,1],
  "states":["opening","opening","opening","opening","targeted","targeted","targeted"],
  "openingEdges":["ns1","ns2","ns3","ns4"],
  "channelEdgesAfterReady2":["ns1:disconnected>targeted",…,"ns7:disconnected>targeted","ns1:targeted>opening",…,"ns4:targeted>opening"]}
[SA7-DATAFLOW] P10-final {"allLiveReached":true,"connectionState":"ready","errorCodes":[],"openFrames":7,
  "hubOpenBatches":[1,1,1,1,4,8,12],"states":["live"×7],"replay":{"trace":[0×7,1,2,3,4,3,4,4,3,4,4,3,4,4,3,3,2,2,1,1,0,0],"peak":4}}
  steps: release ns1→ns5 补位(openFrames 5) / ns2→ns6(6) / ns3→ns7(7) / ns4..ns7 无新 opening；每步 opening ≤4
```

改前对照（`.worktrees/sa7-base` 同探针）：`P10-first-connection {"reached":false,"connectionState":"blocked","peerSideCloseInfo":{"code":1008,"reason":"protocol-error"},"errorCodes":["CONNECTION_POLICY_VIOLATION"],"openFrames":7,"hubOpenBatches":[1,1,1,1,1,1,1],"states":["disconnected"×7]}`（无法到达重连前置——与 SA3 D3 一致）。

→ ⑩ 交付用例 4 次绿（1 全量 + 3 重复）+ 独立探针 1 次绿；连接不 1008、无 `CONNECTION_POLICY_VIOLATION`、7 target 全 live。**非偶发**（确定性内存 transport + 假时钟，5/5）。

### 7.2 窗口不变量 ① / FIFO 泵 ②（独立探针，head）

```text
[SA7-DATAFLOW] P1-first-tick {"first":{"connectionState":"ready","peerSideCloseInfo":null,"errorCodes":[],
  "openFrames":4,"hubOpenBatches":[1,1,1,1],"states":["opening"×4,"targeted"×6],"opening":4,"targeted":6,"disconnected":0,"failed":0,
  "openingEdges":["ns1","ns2","ns3","ns4"],"replay":{"trace":[1,2,3,4],"peak":4}},
  "afterDrain":{"opening":4,"openFrames":4,"hubOpenBatches":[1,1,1,1]}}
[SA7-DATAFLOW] P2-final {"allLiveReached":true,"connectionState":"ready","errorCodes":[],"openFrames":10,
  "openingEdges":["ns1","ns2","ns3","ns4","ns5","ns6","ns7","ns8","ns9","ns10"],"replay":{…,"peak":4},
  "hubOpenBatches":[1,1,1,1,3,8,13,18,23,28]}
  step ns1: newOpeningEdges=["ns5"]  states [L,O,O,O,O,T,T,T,T,T]
  step ns2: ["ns6"] … step ns6: ["ns10"]；step ns7..ns10: []（opening 3→0）
```

改前对照（base）：`openFrames=10, hubOpenBatches=[1×10], replay peak 10, connectionState blocked, errorCodes ["CONNECTION_POLICY_VIOLATION"]`。

### 7.3 ≤4 逐字不变 ⑥（基线 d75bfff 采集 → 1fa4380 重采 → 比较）

```bash
# 两侧各：vitest run packages/ws-replication/test/zz-sa7-478-probe.test.ts --typecheck.enabled=false
grep "^\[SA7-DATAFLOW\] P6a " <base.log> > base-P6a ; grep … <head.log> > head-P6a ; cmp -s base-P6a head-P6a
P6a: IDENTICAL base==head (2505 bytes)   P6b: IDENTICAL (894 bytes)   P6c: IDENTICAL (2485 bytes)
```

比较面：`peerToHub` kind 全序列、`hubToPeer` kind 全序列、统一 timeline（`p:`/`h:` 42 项）、**OPEN_NAMESPACE 帧原始字节 hex**（fresh 4 帧 / 重连 4 帧，含 hasLocalReplica/identity 字段）、`channel-state-changed` 完整边沿序列（含 from/to/namespace 序）、连接事件序。重连 ⑥(c) 首 8 条 = `ns_i:disconnected>targeted, ns_i:targeted>opening` 交错（hybrid ≤ 窗口分支逐字保持）。探针 `EXIT=0`（两侧 17/17）。

### 7.4 可配置 ⑧ / ⑨

```text
P8-N2  head: first opening=2 targeted=8 openFrames=2 hubOpenBatches=[1,1] replay peak 2 → allLiveReached=true（openingEdges ns1..ns10，最终 replay peak 2）
P8-N2  base: first opening=10 targeted=0 openFrames=10（键被忽略）→ 契约 §5.9 改前红
P8-N10 head/base: first opening=10 targeted=0 openFrames=10（listen Hub，零 ERROR）→ 10 live
P9     head: defaultValue=4 defaultKeys=17 frozen=true；matrix 0/-1/1.5/NaN/Infinity/'4' → hub&peer "TypeError: maxConcurrentOpensPerConnection: maxConcurrentOpensPerConnection 必须为正有限安全整数"；1/4/10 accept
         plugin: hubConstructValid=accept peerConstructValid=accept peerApplyValid=accept peerServiceState="ready" peerApplyInvalid0=TypeError(含键名) peerServiceAfterInvalid=unavailable edgeCarry1=accept
P9     base: defaultValue=null defaultKeys=16；matrix 全部 accept（静默）；plugin hub/peer 构造 "TypeError: … limits: invalid configuration"（白名单拒绝）
```

另：C3 族（edge shim，窗口 2）初始恒 `opening×2 + targeted×3`，覆盖「=2」在 edge 拓扑下的行为。

### 7.5 七个释放出口恰一次（C3）

见 §5 表（head 原始 JSON 摘自 `/tmp/sa7-478-head-probe.log`）。交付测试 C3-OPEN_OK / ERROR / timeout / removeTarget / lost / GOAWAY / fatal / stop 全绿（§7.1）。base 对照：edge 拓扑各行初始即 `blocked/1008`（5 > 4），listen 的 GOAWAY/stop 行为与 head 相同。

### 7.6 红灯证据真实性（Issue 实施顺序纪律）

```bash
# .worktrees/sa7-base（d75bfff，packages/ws-replication/src 零改动）：
cp <主 worktree>/packages/ws-replication/test/ws-replication-issue478-open-window.test.ts packages/ws-replication/test/   # cmp 字节相同
NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false --reporter=verbose
#   → Tests 16 failed | 10 passed (26)   EXIT=1                                   （/tmp/sa7-478-base-newtest-red.log）
```

- **红（16）**：⑩×2、①、②、⑧ N=2、⑨-a、C2、⑨-b、⑨-c、C3-OPEN_OK/ERROR/timeout/removeTarget/lost/fatal、C4-1。
- **绿（10）**：⑥(a)(b)(c)、⑧ N=10、C1-4、C3-GOAWAY、C3-stop/C4-2、O7(a)(b)、C11 —— 负控在改前即绿 ✅。
- ⑩（重连形态）红灯五面（原始断言 diff）：`connectionState 'blocked'` / `peerSideCloseInfo {code:1008, reason:'protocol-error'}` / `connectionErrorCodes ['CONNECTION_POLICY_VIOLATION']` / `firstTickOpens` 7×`OPEN_NAMESPACE` / `states` 7×`disconnected'`；⑩ 变体同五面。
- **最终版测试文件**（含 D2 的 ns3 修订）重放：C3-ERROR 红在首断言 `expected ['disconnected','disconnected'] to deeply equal ['opening','opening']`（1008 根因，非 fixture）——闭合 SA4 F3。
- 与 SA3 红灯证据 §2 表逐项一致（16 红 / 10 绿、同一组用例）。

### 7.7 零变更面复核（1fa4380 vs d75bfff）

```bash
git diff --stat d75bfff 1fa4380            # 24 files；src/ 仅 defaults/peer-connection/peer-namespace/plugin/types/validate
git diff --stat d75bfff 1fa4380 -- 'packages/ws-replication/src/hub-*.ts' src/index.ts src/testing.ts src/observer.ts src/frame-io.ts src/error-mapping.ts src/backpressure.ts src/liveness.ts src/update-transfer.ts packages/replication-protocol test/driver.ts test/harness.ts test/issue424-sharded-hub.ts CONTEXT.md
#   → 空输出（0 行）
git diff d75bfff 1fa4380 -- packages/ws-replication/src/types.ts   # 仅 ReplicationLimits +1 成员（+9 行 doc/字段）
```

- 状态/连接态/事件型别：`PeerNamespaceState`（11）、`PeerConnectionState`（8）、`HubConnectionState`、35 个 observer `type:` 字面量 —— 去行号后 **IDENTICAL**；76 个 UPPER_CASE 码字面量 **IDENTICAL**。
- wire 帧种类（运行时，head 全部探针）：`BOOTSTRAP_ACK, BOOTSTRAP_SNAPSHOT, CLOSE_NAMESPACE, CLOSE_OK, ERROR, GOAWAY, HELLO, HELLO_ACK, OPEN_NAMESPACE, OPEN_OK, SYNC_APPLIED, SYNC_STEP1, SYNC_STEP2` ⊂ 既有集；`replication-protocol` 零 diff。
- 公共导出：index 16 / testing 5 名 **IDENTICAL**；`DEFAULT_REPLICATION_LIMITS` 16→17 键（唯一预期变化）。
- 协议 §15.1/§16、ADR 0032、`CONTEXT.md`、`package.json` 零 diff（SA8 已核；本轮 `--stat` 复核一致）。

### 7.8 门复跑

| 门 | 命令 | 结果 |
| --- | --- | --- |
| 包 typecheck | `NODE_OPTIONS=--conditions=nomicore-source node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` | **EXIT=0**（0 错） |
| 依赖包 typecheck | `… tsc -p packages/replication-protocol/tsconfig.json` | EXIT=0 |
| 包内全量 runtime | `… vitest run packages/ws-replication/test --typecheck.enabled=false` | **102 files / 1008 tests passed，EXIT=0**（58.4s；含 issue478 26/26、real-transport 族 `sa7-issue171/170-real-transport`/`issue287`/`issue243`、冻结面 `observer-red`/`issue423`/`issue418`/`issue421`/`issue299`/`issue254` 全绿） |
| diff 卫生 | `git diff --check d75bfff 1fa4380`；`git diff --check` | 均 EXIT=0 |
| 工作树 | `git status --porcelain` | 仅 ` M wiki/raw/task_478_dispatch.md`（Host-owned，会话前已存在）；HEAD `1fa4380` |
| root `pnpm test` / `pnpm typecheck` | — | **本机无法运行**：`packageManager` 钉 `pnpm@10.28.2`，本机 corepack pnpm `11.28.5` 拒绝；宿主安装缺 `domains/*/node_modules`。**交 CI root 门兜底。** |
| `apps/yjs-server` typecheck | `tsc -p apps/yjs-server/tsconfig.json` | EXIT=2，27 错**全部环境性**：17×TS2307 缺模块（`ws`/`yjs`/`@nomicore/doc-runtime`/`@nomicore/vfsl`/`@nomicore/namespace-registry`）+ 10 个级联 implicit-any/unknown；**0 条涉及 `ws-replication` 或新键**。CI 兜底。 |
| 探针移除后复跑 | `-t "⑩\|①\|②\|⑥"` | 7 passed，EXIT=0（结果与移除前一致） |

## 8. Temporary Diagnostics

- 添加项：`packages/ws-replication/test/zz-sa7-478-probe.test.ts`（17 用例，观察型 `console.log('[SA7-DATAFLOW] …')`）与 `zz-sa7-478-probe2.test.ts`（M1 观察者重入，1 用例）——**仅**置于 `.worktrees/sa7-base` 与 `.worktrees/sa7-head`；生产代码零触碰；无新增生产 seam、无 mock。
- 删除项：`git worktree remove --force .worktrees/sa7-base` / `.worktrees/sa7-head` + `git worktree prune`（删除前对 `realpath` 做了精确路径校验；`node_modules` 均为软链，宿主 store 复核完好）。
- 主 worktree：`git grep -l SA7-DATAFLOW -- . ':!wiki/raw'` 命中 13 个文件，均为 main 上既有 `artifacts/sa7-*.log`（历史 issue 产物），**交付 diff（d75bfff..1fa4380）中 0 处**；`packages/ws-replication/test` 无 `zz-/probe/scratch/debug` 文件。
- 探针副本仅留在 `/tmp/sa7-478-probe*.copy` 与日志 `/tmp/sa7-478-*.log`（worktree 外，非交付，不进 artifactPaths）。

## 9. Dynamic Evidence Matrix

| Source | Requirement or risk | Driver | Expected | Actual | Evidence | Result | Suggested routing |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SA6 C5 / Issue #5 | ⑩ 改后必绿、非偶发 | 交付 ⑩×2 全量 + `-t ⑩` ×3；探针 P10 精确形态 | ready、零 close/ERROR、首 tick 4 OPEN、7 live | 一致（5/5 + 探针） | §7.1 | ✅ | — |
| SA6 C6 / Issue #6 | ① 首 tick opening ≤4、其余 targeted、Hub 侧同 tick OPEN ≤4 | 探针 P1 + 交付 ① | 4/6/4 | 4/6/4；batch `[1,1,1,1]`；排空后不增；峰值 4 | §7.2 | ✅ | — |
| SA6 C7 / Issue #7 | ② FIFO 逐个放行 | 探针 P2 + 交付 ② | ns(i+4) 补位各恰一次；序列 ns1..ns10 | 一致；OPEN 总数 10 无重复 | §7.2 | ✅ | — |
| SA6 C8 / Issue #8 | ⑥ ≤4 逐字不变（独立基线） | 探针 P6a/b/c 两侧 `cmp` | 字节相同 | 3/3 字节相同（含 OPEN 帧字节 hex） | §7.3 | ✅ | — |
| SA6 C9 / Issue #9 | ⑧ N=2 / N=10 | 探针 P8 + 交付 ⑧ | 恰 2 / 恰 10 | 一致 | §7.4 | ✅ | — |
| SA6 C10 / Issue #10 | ⑨ TypeError 响亮 + 插件路径 | 探针 P9 + 交付 ⑨ | 6 非法值双入口 TypeError；插件接纳；非法 apply 抛且无服务 | 一致（含键名消息） | §7.4 | ✅ | — |
| SA6 C3 / Issue #3 | 7 出口恰一次释放、不越窗、无 stranded | 探针 C3 族 + 交付 C3×8 | 见 §5 | 一致 | §5/§7.5 | ✅ | — |
| SA6 C1/C2 | 缺省 4、冻结、≤ Edge 常数 | 探针 P9 + 交付 ⑨-a/C2 | 4 / frozen / ≤4 | 一致 | §7.4 | ✅ | — |
| SA6 C11 / Issue #11 | 观测面/wire/Hub 零变化 | 探针 P-exports + 运行时帧集 + 静态 diff + 交付 C11/O7 | 零新增 | 一致 | §4/§7.7 | ✅ | — |
| SA6 C13 | 红灯先行、负控改前绿 | base worktree 重放最终版测试文件 | 16 红 / 10 绿；⑩ 红在五面 | 一致 | §7.6 | ✅ | — |
| SA4 §11 | M1 观察者重入窗口不变量（可选） | 探针 probe2 | 嵌套泵峰值 ≤ 窗口、下一排队者恰一次 | 一致 | §5 末行 / §11 O-1 | ✅ | — |
| SA4 §11 | real-transport 动态同构零翻转 | 包内全量 | 零失败 | 1008/1008 | §7.8 | ✅ | — |
| Design O1 | > 窗口两阶段 `d→t` 前移（SA4 F1 未锁定） | 探针 P10 重连边沿 | 7×`d→t` 先于首个 `t→o` | 一致 | §3 首行 | ✅ | 可选：后续 PR 按 F1 加固测试 |
| Design D1 | peer 不 clamp / Hub 不读 | 交付 O7(a)(b) | 10 OPEN + 1008 / 2 OPEN 接纳 | 绿 | §7.8 | ✅ | — |

## 10. Commands and Evidence（汇总）

| # | 命令（worktree） | 退出码 | 日志 |
| --- | --- | --- | --- |
| 1 | `vitest run …/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false --reporter=verbose`（主 @1fa4380） | 0（26/26） | `/tmp/sa7-478-head-newtest.log` |
| 2 | 同上 `-t "⑩"` ×3（主） | 0/0/0（2/2 各） | `/tmp/sa7-478-head-case10-run{1,2,3}.log` |
| 3 | `vitest run …/zz-sa7-478-probe.test.ts --typecheck.enabled=false`（`.worktrees/sa7-base` @d75bfff） | 0（17/17，18 emits） | `/tmp/sa7-478-base-probe.log` |
| 4 | 同上（`.worktrees/sa7-head` @1fa4380） | 0（17/17，20 emits） | `/tmp/sa7-478-head-probe.log` |
| 5 | `vitest run …/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false --reporter=verbose`（`.worktrees/sa7-base`，交付文件字节相同拷入） | **1（16 failed / 10 passed）** | `/tmp/sa7-478-base-newtest-red.log` |
| 6 | `vitest run …/zz-sa7-478-probe2.test.ts`（head 5 target；两侧 `SA7_TARGETS=2`） | 0 / 0 / 0 | `/tmp/sa7-478-head-probe2.log`、`/tmp/sa7-478-sa7-{base,head}-probe2-t2.log` |
| 7 | `tsc -p packages/ws-replication/tsconfig.json`；`tsc -p packages/replication-protocol/tsconfig.json` | 0 / 0 | — |
| 8 | `vitest run packages/ws-replication/test --typecheck.enabled=false`（主） | 0（102/1008） | `/tmp/sa7-478-head-package-full.log` |
| 9 | `git diff --check d75bfff 1fa4380`；`git diff --check`；`git status --porcelain` | 0 / 0 / 仅 Host-owned M | — |
| 10 | `tsc -p apps/yjs-server/tsconfig.json`（环境探针） | 2（27 环境性错，0 涉及本改动） | `/tmp/sa7-478-yjs-server-tsc.log` |
| 11 | 探针移除后 `-t "⑩\|①\|②\|⑥"`（主） | 0（7/7） | `/tmp/sa7-478-head-postcleanup.log` |

## 11. Deviations / 观察

**行为偏差：无。** 以下为非阻塞观察：

| ID | 观察 | 判定 | 建议 |
| --- | --- | --- | --- |
| O-1 | **观察者重入下的既有隐患（非回归）**：observer 在首个 `targeted→opening` 回调内同步 `removeTarget(该 ns)` 时，窗口不变量保持（嵌套泵补位 ns2/ns3 各恰一次、峰值 = 窗口），但被移除的 ns1 的 `startOpen()` 续体在本地 `registry.open` resolve 后**仍发出 OPEN**（wire：`HELLO, CLOSE_NAMESPACE, OPEN(ns2), OPEN(ns3), OPEN(ns1)`），Hub 回 `NAMESPACE_STATE_VIOLATION@ns1`，ns1 终态 `failed`（而非 closed）。**base d75bfff 同探针（2 target）出现完全相同的 wire timeline 与终态 `[failed, live]`**（仅同 burst 内 OPEN 次序 `[ns1,ns2]`→`[ns2,ns1]`）——即 SA2 N5 / SA4 SM-4 已登记的 HEAD 既有隐患，本 PR 未引入、未放大（窗口仍成立）。 | 既有 follow-up | 另票：`startOpen()` 续体在发送 OPEN 前复核 `intent==='active' ∧ state==='opening'`（不在本票范围） |
| O-2 | dispatch 括注「负控在改前即绿」与 ⑧ N=2：按 SA6 契约 §5.9，N=2 半边改前红（键被忽略 → 10 opening）；本轮 base 重放确认（`/tmp/sa7-478-base-newtest-red.log` ⑧ N=2 ×、⑧ N=10 ✓）。与 SA3 D5 一致，非偏差。 | 记录 | — |
| O-3 | > 窗口两阶段「全部 `disconnected→targeted` 先于首个 `targeted→opening`」已由探针 P10 动态确认（7×`d→t` 再 4×`t→o`），但交付测试未锁定（SA4 F1）。 | 可选加固 | 后续 PR 按 F1 加一条 `toEqual` |
| O-4 | ⑨-b 交付测试只断言 `TypeError` 型别（SA4 F4）；本轮探针确认消息含键名 `maxConcurrentOpensPerConnection: … 必须为正有限安全整数`。 | 可选加固 | 后续 `toThrow(/maxConcurrentOpensPerConnection/)` |
| O-5 | root 门（`pnpm typecheck` / `pnpm test` / `vitest --typecheck` 的 `*.test-d.ts`）本机不可运行（pnpm 版本钉死 + 宿主缺 `ws`/`yjs`/`@nomicore/doc-runtime`/`domains/*`），如实登记；`apps/yjs-server` tsc 27 错全为缺模块/级联 any。 | 环境 | CI root 门兜底（`.github/workflows/ci.yml` typecheck job + 分片 runtime） |

## 12. 未覆盖风险

| 风险 | 说明 | 归属 |
| --- | --- | --- |
| N1 队头持续 no-sink / 不应答 + #254 整连接恢复 ⇒ 尾部饥饿放大 | HEAD 既有，窗口放大；未做动态探针（SA2 N1 已登记） | follow-up |
| N2 mode 1 OPEN_OK 后 `opening` 无 open timer 窗口、`tryOpenReplicationSession` 失败 ⇒ 久占槽位 | HEAD 既有；未探针（SA2 N2） | follow-up |
| 真实网络时序 | 本地全部为确定性内存 transport + 假时钟；包内 real-transport 族不覆盖 ≥5 target 窗口场景 | CI / 真机观察 |
| `*.test-d.ts` 类型断言（`ws-replication-api.test-d.ts:444–447`） | 本地 `vitest --typecheck` 环境误报（SA6 §2.1），未留档 | CI typecheck job |
| CI root 门 | 未在本地执行（O-5） | CI |
| O-1 `startOpen()` 续体复核 | 既有隐患（§11），非本票 | 另票 |

## 13. Verdict

**approve。**

- 设计声明改变的全部数据流按设计发生（三触发点收口到 FIFO 泵、派生在途、`targeted` 排队、可配置上界、配置键纪律），关键跳点（首 tick OPEN 批次、`targeted→opening` 序列、补位边沿、Hub 侧 OPEN 到达批次）均有运行时原始证据。
- 设计声明不变的数据流保持不变：≤4 三路径（fresh / ready add / 重连）的 wire 帧序、OPEN 帧字节、`channel-state-changed` 序列、连接事件序与改前 **字节相同**；公共导出面、状态/事件/错误码集合、wire 帧集、Hub 侧零变化。
- 状态机：7 出口释放恰一次、不越窗、无 stranded、无重复 OPEN；收口期零新 opening；禁止状态未出现。
- 错误/清理：跨端错配响亮 1008（不 clamp）、open-timeout 恰 1 事件走既有恢复轨道、插件非法值不注册服务；临时诊断已清理，主 worktree 干净（仅 Host-owned `wiki/raw/task_478_dispatch.md`）。
- 红灯证据真实性：最终版测试文件在 d75bfff 上 16 红 / 10 绿、⑩ 红在根因五面，负控改前即绿。

无需 SA1/SA3/SA6 侧的最小修复面。
