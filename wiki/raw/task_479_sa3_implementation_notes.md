# Issue #479 SA3 实现说明 — OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036 D1 最小修复）

- dispatch：`sa-7c73476e-0f8d-42cd-a5c5-e3b91a74d782`（mabf-sa3，phase implementation，iteration 0）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`
- 权威输入（只消费、未修改）：`wiki/raw/task_479_sa1_design.md`（修订版 + 修订记录 iteration 1）、`wiki/raw/task_479_sa6_acceptance_contract.md`、`docs/adr/0036-peer-open-in-flight-window.md`、`packages/ws-replication/AGENTS.md`、`wiki/raw/task_479_sa8_conflict_gate.md`
- 红灯证据（独立工件）：`wiki/raw/task_479_sa3_red_evidence.md`
- 未提交：本报告落盘后由 Controller 负责 `git add/commit/push`（SA3 未执行任何 git 写操作）。

---

## 1. 变更集（严格两文件）

| Path | 类型 | Design section | 说明 |
| --- | --- | --- | --- |
| `packages/ws-replication/src/peer-connection.ts` | 修改生产 | 设计 §7.1 / §7.4 | `pumpOpens(only?)` + `openActiveTargets` ≤ 窗口分支逐 controller 泵 + 两处注释同步 |
| `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` | 新增测试 | 设计 §8 / SA6 §7 | 9 个 `it`（L1–L7、L8a/L8b）+ 文件内局部 helper；零新导出 / 零新 fixture 文件 / 零新缝 |

`git status --porcelain`（实现完成后）：仅上表两文件（+ Host-owned `wiki/raw/*` untracked + 本报告/红灯证据）；`git diff --name-only` = 仅 `packages/ws-replication/src/peer-connection.ts`；`git diff --check` exit 0。

### 1.1 生产改动 diff 摘要（file:line，修复后行号）

| 锚点 | 改动 | 与设计对应 |
| --- | --- | --- |
| `peer-connection.ts:770–778` | `openActiveTargets` doc 注释：≤ 窗口分支补「issue #479 D1：启动半步 = `pumpOpens(controller)`」+ 引用 ADR 0036 `:88`/`:97` | §7.4 第 3 条（建议行已采纳） |
| `peer-connection.ts:803–807` | 行内注释改写：原文把「前一轮全 Map 泵预启动后继者」当作设计意图（D1 缺陷行为），改为「`pumpable` 是循环前快照；observer 同步回调可形成同 tick 嵌套泵；本分支启动半步只作用于当前 controller」 | §7.4 第 1 条 |
| `peer-connection.ts:811` | `this.pumpOpens();` → `this.pumpOpens(controller);`（≤ 窗口单遍分支唯一功能改动之一） | §7.1 伪码 `▸` |
| `peer-connection.ts:815–836` | `pumpOpens` doc 注释追加 `issue #479（D1）` 段：`only` 语义（`[only]` vs 全 Map 快照）、为何需要（泵粒度 = 整张 Map 会让已 `targeted` 的后继者抢在尚未投影的前序 `disconnected` 之前 opening）、两种形态共用守卫 / `countOpening()` / `intent/state` 过滤 / `startOpen()` 唯一文本调用点 | §7.4 第 2 条 |
| `peer-connection.ts:837` | 签名 `private pumpOpens(): void` → `private pumpOpens(only?: PeerNamespaceController): void` | §7.1 |
| `peer-connection.ts:839–840` | 新增 `const candidates = only === undefined ? [...this.controllers.values()] : [only];`，循环改 `for (const controller of candidates)` | §7.1「唯一新增语句」 |
| `peer-connection.ts:845` | `controller.startOpen()` 保持**唯一文本调用点**（grep 复核：`src/` 内实际调用仅此 1 处） | ADR 决策 2 / 包 AGENTS `:15` |

功能改动 = 3 处（签名、`candidates` 一行、≤ 分支调用传参）+ 注释；`> 窗口两阶段分支（:794–801）`、`addTarget` 触发点（`:311`）、释放 facet（`:157`）、`countOpening()`（`:850–856`）、守卫首行（`:838`）、`peer-namespace.ts`、`hub-*.ts`、`src/index.ts`/`src/testing.ts` **零 diff**。

### 1.2 机制不变量复核（SA8 门禁 §10 (b) 实测）

| 不变量 | 复核结果 |
| --- | --- |
| `startOpen()` 唯一调用点 | `grep -rn "\.startOpen()" packages/ws-replication/src/` → 实际调用仅 `peer-connection.ts:845`（另有注释行 `:830`） |
| `armTimer('open')` 唯一武装点 | `peer-namespace.ts:352`（零改动） |
| `this.state` 唯一写点 | `peer-namespace.ts:2213`（零改动） |
| 释放通知 facet | `peer-connection.ts:157` `requestOpenPump: () => this.pumpOpens()`（零改动 = 全 Map 快照） |
| 三触发点 | `:535`（ready 入口）、`:311`（ready addTarget）、`:157`（release facet）位置与数量不变 |
| 泵调用形态 | 省略 `only` 的三处：`:157`、`:311`、`:800`（> 窗口两阶段）→ `candidates = [...values()]`，循环体逐字同 HEAD |
| 派生在途计数 | `countOpening()` 零改动；`only` 形态每轮同样先派生（窗口仍被尊重） |

---

## 2. 9 个 `it` ↔ AC / 设计映射

文件：`packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（9 个 `it`，8 个 `describe`）。

| `it` | Issue #479 AC | SA6 契约 | 设计 | 核心断言（外部行为） |
| --- | --- | --- | --- | --- |
| L1 | AC-1（用例③：Hub ns ERROR 拒答 → 槽位释放、下一个按序 `startOpen`） | §7.1 | §8.1 | 5×`ERROR{NAMESPACE_UNAUTHORIZED}` 均带 `namespaceId` 且序 = ns1..ns5；5×`namespace-failed{remote-error}`；channel 边沿精确 10 项释放→补位序；每 target `t>o`/`o>failed` 各 1；`peakOpening ≤2`；终态 5×failed、连接 ready、零 close |
| L2 | AC-2（用例④：满窗 addTarget 立即 targeted、不发 OPEN、不武装 timer；FIFO 位于既有等待者之后） | §7.2 L2 | §8.2 | 满窗 addTarget → `targeted`、OPEN 计数不变、ns5 `t>o`=0；释放 ns1→ns3、ns2→ns4、ns3→ns5 各补位 1 次；`openingEdgesOf === [ns1..ns5]`；`peakOpening ≤2`；最终全 live |
| L3 | AC-2（同上 (b)：排队期不武装 open timer） | §7.2 L3 | §8.3（F-1 / F-6） | A（2 in-flight）vs B（2+3 queued）：`pending(B)===pending(A)`（主判别）；4999 零 failure/states 不变/ready/pending 仍相等；5001 后各恰 1 `open-timeout` ∈ in-flight、恰 1 `namespace-recovery`、backoff、全 disconnected、`opening=0` |
| L4 | AC-4（no-sink：零应答 → 既有 open 超时释放 → 恢复轨道；窗口不死锁、不新增超时） | §7.4 | §8.4（F-4） | wire1 hub→peer 仅 `HELLO_ACK`；首 tick `[o,o,t]`、2 OPEN；5001 后 backoff、全 disconnected、`opening=0`、恰 1 `open-timeout` + 1 `namespace-recovery`、peer→hub 零 ERROR；**观测型集精确 4 型**（`['channel-state-changed','connection-backoff-scheduled','connection-state-changed','namespace-failed']`）；C11 字段集；重连 wire2 `[HELLO,OPEN,OPEN]`、states `[o,o,t]`、hub 仍仅 `HELLO_ACK` |
| L5 | AC-5（removeTarget 于 opening 期 → closing；无重复释放/计数漂移） | §7.5 L5 | §8.5 | `opening→closing` 恰 1（`releaseEdgesOf === ['closing']`）；ns3 队首补位恰 1；ns4/ns5 仍 targeted；`peakOpening ≤2`；放行后 ns1 终态、其余全 live；ns1 `t>o` 全程 1 且非 live；ns2..ns5 每 target `t>o`=1、每 episode 释放 ≤1 |
| L6 | AC-5（连接失联 → disconnected；恰一次释放、无漂移、重连空窗） | §7.5 L6 | §8.6（F-3） | ns1/ns2 `opening→disconnected` 各恰 1；`opening=0`、全 disconnected；backoff 期零新 OPEN；`lostBoundaryIndex` 切分后 `to==='opening'`=0、`from==='opening'`=2；重连首 tick 恰 2 OPEN、states `[o,o,t,t,t]`、gen2 精确 `[5×d>t, ns1 t>o, ns2 t>o]`；ns1 `t>o`=2（两代各一）、ns3 `t>o`=0、ns3 `d>t`=1、ns1 `opening→disconnected`=1 |
| **L7** | AC-6（事件序登记边界）+ **D1 红线** | §7.9 | §8.7 | **`edgeChannelSequence(gen2)` `toEqual` `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`**；states 4×opening；`peakOpening ≤4`；wire2 OPEN 序 = ns1..ns4；放行后全 live、零 close/ERROR；`openingEdgesOf === [ns1..ns4]` |
| L8a | AC-6（> 窗口 `d→t` 整体前移登记，ADR `:101`） | §7.6 / §7.9 | §8.8 | 7 d>t 全先于 4 t>o（精确 11 项）；states `[o×4, t×3]`；`openingEdgesOf === [ns1..ns4]`；放行后 7 全 live、零 close/ERROR |
| L8b | 同上（混合 d/t、> 窗口） | §7.6 / §7.9 | §8.8 | 精确 7 项 `[ns1..ns3 d>t, ns1..ns4 t>o]`；`lastProjection < firstOpening`（全部 d>t 先于首个 t>o）；states `[o×4, t×3]`；放行后全 live、零 close/ERROR |

回归门（不新增用例）映射：`#478` 26 it = AC-3（≥5 target 重连首 tick ≤ 上界）硬门；15 个 `channel-state-changed` 文件 = AC-6 零翻转硬门；real-transport 4 文件 = AC-7；包 tsc + `git diff --check` = AC-8 的包级部分 / AC-9。

---

## 3. 验证（修复后）

全部命令在 worktree 根执行，包级直调 `node_modules/.bin/*`（不经 pnpm ⇒ 免疫本机 pnpm 版本门）。

| # | 门 | 命令 | 结果 | 日志 |
| --- | --- | --- | --- | --- |
| 1 | 包 tsc | `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/tsc -p packages/ws-replication/tsconfig.json` | **exit 0，0 错**（新测试文件在 `test/**/*.ts` include 内，编译通过） | — |
| 2 | 新文件（红灯） | `… vitest run packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts --typecheck.enabled=false`（未修复 HEAD） | **恰 L7 红、8 绿**，连续 3 次（RUN3/4/5）稳定；签名 = SA6 §17.2 同形 | `/tmp/task479-red-run{3,4,5}.log`；详 `task_479_sa3_red_evidence.md` |
| 3 | 新文件（绿灯） | 同上（修复后，最终文件内容） | **9/9 绿**（`Tests 9 passed (9)`；复跑亦 9/9） | `/tmp/task479-green-run1.log`、`/tmp/task479-green-run-final.log` |
| 4 | #478 金标 26 it | `… vitest run packages/ws-replication/test/ws-replication-issue478-open-window.test.ts --typecheck.enabled=false` | **`Tests 26 passed (26)`**，零翻转（⑥(a)(b)(c) / ⑩ / C3 / C4-1 / O7 / C11 全绿） | `/tmp/task479-gate478.log` |
| 5 | 15 个 `channel-state-changed` 文件 | `… vitest run <15 文件> --typecheck.enabled=false` | **判定行 `Test Files 15 passed (15)`**、`Tests 216 passed (216)`、零失败零翻转 | `/tmp/task479-gate15.log` |
| 6 | 全包 | `… vitest run packages/ws-replication/test --typecheck.enabled=false` | **103 文件 / 1017 用例全绿**（含本票 9 个新 `it`；与设计预期 103/1017 逐值一致；最终文件内容复跑一次仍 103/1017） | `/tmp/task479-full-package.log`、`/tmp/task479-full-package-final.log`、`/tmp/task479-full-package-final2.log`（最终内容） |
| 7 | real-transport 4 文件 | `… vitest run ws-replication-issue243-real-transport ws-replication-issue287-real-transport ws-replication-sa7-issue170-real-transport ws-replication-sa7-issue171-real-transport --typecheck.enabled=false` | **4 文件 / 8 用例全绿** | `/tmp/task479-real-transport.log` |
| 8 | 卫生 | `git diff --check`；`git diff --no-index --check /dev/null <新文件>`；`git status --porcelain` | `git diff --check` exit 0（零输出）；新文件无尾随空白 / 无 BOM / 以换行结尾；改动集 = ALLOW LIST 两文件（+ Host-owned wiki） | — |

**最终内容复跑（注释/超时调整后）**：上表 7 道包级门在最终工作区内容上全部复跑一次，结果逐项一致 ——
tsc exit 0、新文件 `Tests 9 passed (9)`（`/tmp/task479-green-run-final.log`）、#478 `Tests 26 passed (26)`
（`/tmp/task479-gate478-final.log`）、15 文件 `Test Files 15 passed (15)` / `Tests 216 passed (216)`
（`/tmp/task479-gate15-final.log`）、全包 `Test Files 103 passed (103)` / `Tests 1017 passed (1017)`
（`/tmp/task479-full-package-final2.log`）、real-transport `Test Files 4 passed (4)` / `Tests 8 passed (8)`
（`/tmp/task479-real-transport-final.log`）、`git diff --check` exit 0。生产代码的最终 diff 仅
`peer-connection.ts`（功能 3 处 + 注释同步）。

### 3.1 门 5 的 15 文件清单（判定行逐字）

```text
 Test Files  15 passed (15)
      Tests  216 passed (216)
```

`ws-replication-ac3-bootstrap`、`-ac4-reconcile`、`-issue244-ac-red`、`-issue254-ac-red`、`-issue254-timeout-recovery`、`-issue418-edge-session-split-structure`、`-issue418-pending-window-matrix`、`-issue420-session-host-round`、`-issue422-listen-false`、`-issue423-observer-emission-split`、`-issue423-sa7-dynamic`、`-issue451-gamma-observability-anchor`、`-issue478-open-window`、`-observer-red`、`-sa4-f1-f2-f3-red`（均在 `packages/ws-replication/test/`）。

### 3.2 测试纪律核对（AC-9 / SA6 §7.8）

- 新文件：9 个 `it` / 8 个 `describe`；**零** `skip/only/todo` 调用、零 `vi.mock`、零 `readFileSync`/源码 grep 断言、零 `process.env` 读写、零 real `sleep`/native timer；`random: () => 0.999` 出现 3 处（L3 A/B + L4）⇒ 设计 §18.3 评审项（`>= 2`）成立。
- 只用既有 driver 缝：`boot`（`start:false` / `waitFor:'none'` / `createHub` / `wrapHubRegistry` / `limits` / `peerObserver` / `random` / `backoff`）、`advanceMs`、`settle`、`settleUntil`；`makeHubNamespace` 建 Hub namespace；`makeShardedReplicationFacade`（既有测试夹具）作 edge shim；L4 的 `makeNoSinkHub` 是测试文件内**宿主侧装配**（真实 `createHubReplicationEdge` + `resolveSessionSink: () => undefined`），不 mock 被测对象。
- 零新导出（`src/index.ts` / `src/testing.ts` 零 diff）、零新 fixture 文件、零新生产缝；`#478` 金标文件与 15 文件中其它文件零 diff。
- 断言消息含 `L<i> 目的｜states=[…]｜edges=[…]`，可区分顺序错 / 计数错 / 未释放 / 多释放 / 新事件型。
- 每个 `it` 带 vitest 超时：L1/L2/L5/L7/L8a/L8b = 20_000；含 `advanceMs` 的 L3/L4/L6 = 30_000（设计 §16 卫生要求）。

---

## 4. 与设计的偏离 / 设计内部矛盾的处置（全部为测试侧，生产语义未改）

| # | 位置 | 设计原文 | 实际处置 | 依据 |
| --- | --- | --- | --- | --- |
| D-1 | 设计 §8.6 L6 断言 4 | `edgeCount(ns3,'targeted','opening') === 1` | 改为 `=== 0`，并补 `edgeCount(ns3,'disconnected','targeted') === 1`（保「无旧代重复」敏感性） | 该断言与同一设计 §8.6 断言 3（gen2 精确序只含 `ns1/ns2 t>o`、states `[o,o,t,t,t]`）及 SA6 §7.5（「新一代每 target `t→o` 恰 1（ns1/ns2），无旧代重复边」）矛盾：窗口 2 下 ns3 两代都从未 opening。设计 §9 明示「任一其它红灯 = 测试缺陷，**改测试不改生产**」 |
| D-2 | 设计 §8.8 L8a/L8b | `releaseAll` → 7 live | 改为 `gate.disarm(); gate.releaseAll();` | 局部 gate 的 `releaseAll` 语义 = 结算**当前挂起**的 waiter；> 窗口场景（7 target / 窗口 4）中 ns5..ns7 的 `registry.open` 在首次 `releaseAll` 之后才入队，会永久挂起（RUN1 实测 `settleUntil` 预算耗尽）。`disarm` 后放行全部，断言不变 |
| D-3 | 设计 §8.6 L6 断言 4 的前置数据 | 全程 `edges` 重放 | RUN1 版在重连前采集 edges 快照导致计数偏小；改为重连后重算全量边列表（`lostEdges` / `allEdges` 两个变量） | fixture 缺陷，与断言语义无关 |
| D-4 | 设计 §8.3 L3 夹具行未列 `peerObserver` | A/B 夹具 | 两侧各加 `peerObserver`（两个独立 recorder） | 断言 3/4 需要 `namespace-failed` / `connection-backoff-scheduled` 事件；属夹具补全，断言集合/阈值/取样点与设计逐字一致 |

其余与设计逐字一致：L7 红线断言、L1 精确串（无退化，实测即设计期望串）、L2/L4/L5 断言集、L3 的 `random: () => 0.999` + `SLOW_BACKOFF` + 4999/5001 取样点 + `pending()` 主判别、L8a/L8b 精确序。

**未决 / 残余风险**

| 项 | 状态 |
| --- | --- |
| 根 `pnpm typecheck` / 根 `pnpm test` | **本阶段未运行**（派发边界明示由后续 final-verification 阶段承担；本机 pnpm 版本门为已知环境项，CI 权威）。包级 tsc 已 0 错、全包/real-transport/15 文件全绿。 |
| L3 的 `pending()` 对「排队 target 被错误武装**同长** open timer」的判别力依赖恢复轨道（F-6） | 已按设计在文件头注释登记「主判别 / 辅时间负控」分工；未删除 `pending()` 断言。 |
| 既有风险 N1（no-sink 队头 + 整连接恢复的尾部饥饿放大）、N2（mode-1 OPEN_OK 后无 open timer 的槽位占用）、O-1 家族（observer 重入 `addTarget` 嵌套泵与 `d75bfff` 的全等差异） | 不在本票（设计 §18.2 R6–R8）；未新增断言/未修复，按设计登记为 follow-up。 |
| 设计 §20 `requiresConflictRecheck: true` | 实现后三方一致：ADR 0036 `:97–101` ↔ 修复后代码（`:803–845`）↔ L7 断言；ADR / 协议 / 包 AGENTS / README / CONTEXT **零 diff**。本报告 §1.2 已给出门禁 §10 (a)–(f) 的实测复核；提交后交 SA8 复查。 |

---

## 5. SA2 评审修订落实（F-1…F-6）

| Finding | 实现落实 | 证据 |
| --- | --- | --- |
| **F-1（MAJOR）** L3 夹具 `random` 与取样时点 | L3 A/B 均 `random: () => 0.999` + `SLOW_BACKOFF`；4999 负控 → 5001（`advanceMs(·,2)`，`advanceMs` 内含 `settle()` + 显式 `settle()`）再取样 | 文件 3 处 `random: () => 0.999`；红灯 RUN3/4/5 中 L3 3/3 绿（`backoff`、`open-timeout` 恰 1 且归 in-flight、`pending` 相等） |
| F-2 门 4 硬红线 | 15 文件运行判定行 `Test Files 15 passed (15)`（含 #478 文件）；零翻转 | `/tmp/task479-gate15.log` |
| F-3 L6 失联分界 | `lostBoundaryIndex` = peer `connection-state-changed{to:'backoff'}` 首索引；`slice(k)` 断言 `to==='opening'`=0、`from==='opening'`=2 | 新文件 helper + L6 断言 |
| F-4 L4 事件型冻结集 | `observerTypes` 去重排序 + **精确相等** 4 型（非 `⊆`）；另复制 C11 `channel-state-changed` 字段集 | 新文件 L4 |
| F-5 observer 重入边界 | 生产仅改泵粒度；重入语义不变（嵌套泵仍每轮派生 `countOpening()`）。L7 断言无重入序 | 代码注释 `:804–807` |
| F-6 `pending()` 主判别 | 文件头注释明示「`pending()` = AC④(b) 主判别、时间负控为辅、不得以简化删除」 | 新文件头注 + L3 断言 2 |

---

## 6. 文件范围核对（ALLOW / DENY）

| Changed path | ALLOW entry | Purpose |
| --- | --- | --- |
| `packages/ws-replication/src/peer-connection.ts` | ALLOW §15 第 1 行 | `pumpOpens(only?)` + ≤ 窗口分支 `pumpOpens(controller)` + 注释（§7.1/§7.4） |
| `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` | ALLOW §15 第 2 行 | 唯一新增测试文件：9 个 `it` + 局部 helper |
| `wiki/raw/task_479_sa3_red_evidence.md` | Host-owned 交付工件（派发指定） | 红灯原始输出与稳定性证据 |
| `wiki/raw/task_479_sa3_implementation_notes.md` | Host-owned 交付工件（派发指定） | 本报告 |

DENY 核对（全部零 diff）：`ws-replication-issue478-open-window.test.ts`（金标，26/26 绿）、`peer-namespace.ts`、`hub-*.ts`、`types/defaults/validate/plugin/index/testing.ts`、`docs/adr/0036…`、`docs/protocols/instance-replication-v1.md`、`packages/ws-replication/AGENTS.md`、`README.md`、`CONTEXT.md`、`test/driver.ts`/`harness.ts`/`issue424-sharded-hub.ts`、其它 `test/*.test.ts`、`package.json`/`pnpm-lock.yaml`/`vitest.config.ts`。无 `git add/commit/push`。

---

## 7. 建议 commit message（供 Controller 选择；未执行）

```text
fix(ws-replication): restore ≤-window single-pass OPEN order (#479 D1)

- pumpOpens(only?): candidate set = [only] | full Map snapshot; guard,
  derived countOpening(), intent/state filter and the single startOpen()
  call site are shared by both forms
- openActiveTargets ≤-window branch pumps only the current controller, so
  already-targeted followers can no longer open ahead of earlier
  disconnected controllers (ADR 0036 amendment :97 "project one, start one")
- add ws-replication-issue479-open-window-lifecycle tests (L1–L7, L8a/L8b):
  Hub deny/release FIFO, queued-target no-open-timer, no-sink timeout
  recovery, removeTarget/lost exactly-once release, D1 red line, >-window
  registration order
- >-window two-phase branch, addTarget trigger, release facet, wire,
  public API and Hub side unchanged

Refs #479
Part of #476
```
