# Issue #479 SA4 实现评审 — OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036 D1 最小修复）

- dispatch：`sa-a8ccee40-bc39-453f-9bb6-068f5bdec3c2`（mabf-sa4，phase implementation-review，iteration 0，reviewGroup `rg-479-impl-iter0` 成员 A）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`（= PR #477 head；#478 已由 PR #480 合入）
- 评审对象：未提交改动 = `packages/ws-replication/src/peer-connection.ts`（M，22+/8−）+ 未跟踪新测试 `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（1356 行 / 9 `it`）
- 评审方式：只读。**未修改任何实现 / 测试 / 工件**；按派发第 5 点「可自行只读复跑取证」在当前工作区复跑了包级门与根 typecheck（§9.4，复跑前后 `git status --porcelain` 改动集逐字一致）。红灯复现需改写生产文件或建临时 worktree，超出 SA4 边界，改以 SA3 原始日志取证 + HEAD 源码静态逐行推演交叉核验（§9.3）。

---

## 1. Reviewed inputs

| 输入 | 状态 | 用途 |
| --- | --- | --- |
| `wiki/raw/task_issue-479.md`（9 条 AC；评论 0 条） | 已读 | Owner 要求 |
| `wiki/raw/task_479_dispatch.md` | 已读 | 基线 / 依赖 / 派发序 |
| `wiki/raw/task_479_sa1_design.md`（iteration 1，695 行） | 已读全文 | 批准设计（§7 / §8 / §9 / §10 / §15 / §20） |
| `wiki/raw/task_479_sa6_acceptance_contract.md`（586 行） | 已读全文 | 契约 §7 / §9.1 / §9.3 |
| `wiki/raw/task_479_sa2_review.md`（272 行） | 已读全文 | F-1 MAJOR 验收条件；F-2…F-6 |
| `wiki/raw/task_479_sa3_implementation_notes.md`、`task_479_sa3_red_evidence.md` | 已读全文 | SA3 证据（含 D-1…D-4 偏离登记） |
| `docs/adr/0036-peer-open-in-flight-window.md:85–105`、`packages/ws-replication/AGENTS.md:15` | 已读 | 规范基准（修订段 `:97–101`） |
| `git diff packages/ws-replication/src/peer-connection.ts`（全文）；`git show HEAD:…/peer-connection.ts:783–842`（修复前） | 已读 | 生产 diff 与 D1 机制交叉核验 |
| `packages/ws-replication/src/peer-connection.ts:300–320,760–869,1105–1140,1245–1280`；`src/peer-namespace.ts:344–360,1160–1195,1250–1278,2208–2232` | 已读 | 不变量 / 释放单点 / 失联投影 |
| 新测试文件全文 `:1–1356` | 已读 | 测试质量 |
| `test/driver.ts:489–560`、`test/harness.ts:236–270`、`test/issue424-sharded-hub.ts:424–492`、`vitest.config.ts`、`packages/ws-replication/tsconfig.json`、`tsconfig.base.json`、根 `package.json` | 已读 | 既有缝 / runner 入口 / 根门 |
| `/tmp/task479-red-run{1..5}.log`、`/tmp/task479-{green-run1,green-run-final,gate478,gate478-final,gate15,gate15-final,real-transport,real-transport-final,full-package,full-package-final,full-package-final2}.log`（只读） | 已读 | SA3 原始日志取证与时间线 |
| `wiki/raw/task_479_sa8_conflict_gate.md` | 未读全文（SA8 实现后门禁为同组并行派发，dispatch 第 8 行） | 以其 §10 (a)–(f) 经设计 §20 转述的核对项为约束 |

---

## 2. Verdict

**`approve`**（0 BLOCKER / 0 MAJOR / 6 MINOR，见 §12）。

- 生产 diff 严格落在 ALLOW LIST 且与设计 §7.1 伪码逐字对应：功能改动 3 处（签名 `:837`、`candidates` 一行 `:840`、≤ 窗口分支调用传参 `:811`）+ 注释同步；`> 窗口` 两阶段 `:794–802`、`addTarget` 触发点 `:311`、释放 facet `:157`、`countOpening :850–856`、守卫 `:838`、`peer-namespace.ts`、`hub-*.ts`、导出面 **零 diff**；四条机制不变量全部成立（§4.2）。
- 红灯证据真实：RUN3/4/5 恰 L7 红，失败 = `toEqual` 序列差（非 fixture / 超时 / 入口），实际序 = 从 HEAD 源码静态推演得到的 D1 逐字迹；L3 3/3 绿 ⇒ SA2 F-1 验收条件成立（§9.3）。
- 9 个 `it` 全部为外部行为断言，与设计 §8 阈值 / 取样时点逐字一致；D-1…D-4 四个测试侧偏离均合法、无一放宽断言（§9.5）。
- 回归门在当前工作区复跑全部一致：新文件 9/9、#478 26/26、`channel-state-changed` 文件全绿、全包 103/1017、real-transport 4/8、包 tsc 0、根 typecheck 15 个 tsc 0、`git diff --check` 干净（§9.4）。
- 根 `pnpm test`（AC-8）仍未在实现阶段执行（SA3 按派发边界交 final-verification）——列入 §11 硬性动态验证项，不构成本阶段 MAJOR（CI 为权威门，PR 尚未创建）。

---

## 3. 上游要求落实

| Requirement or finding | Implementation evidence | Assessment |
| --- | --- | --- |
| AC-1 用例③：Hub ns ERROR 拒答 → 槽位释放、下一个排队 target 按序 `startOpen` | L1 `:552–636`：真实 `authorize:{deny:['*']}` + `edgeShim`；5×`ERROR{NAMESPACE_UNAUTHORIZED}` 均带 `namespaceId` 且序 = `ids`（`:578–586`）；精确 10 边释放→补位序（`:598–612`）；每 target `releaseEdgesOf === ['failed']`（`:620–624`）；`peakOpening ≤ 2`；连接 `ready`、零 close | **落实** |
| AC-2 用例④：满窗 `addTarget` → 立即 `targeted`、不发 OPEN、不武装 open timer；FIFO 位于既有等待者之后 | L2 `:642–735`：ns5 `targeted` / OPEN 仍 2 / ns5 `t>o === 0`（`:664–675`）；释放 ns1→ns3、ns2→ns4、ns3→ns5 各恰一次、ns5 不是补位者（`:677–713`）；`openingEdgesOf === [ns1..ns5]`。L3 `:741–856`：`pending(B) === pending(A)` 主判别（`:772–777`） | **落实** |
| AC-3 用例⑤：≥5 活跃 target 断线（temporary failure → backoff）重连首 tick OPEN ≤ 上界、无上一代残留槽位 | L6 重连段 `:1128–1162`：`closePeerSide(1006)` → `backoff` → 重连首 tick OPEN **恰 2**、states `[o,o,t,t,t]`、gen2 精确 7 边；另由既有 ⑩ / C3-lost 回归（门 3） | **落实**（设计判定「只回归 + L6 强化」） |
| AC-4 no-sink：零 wire 应答 → open 超时释放 → `NAMESPACE_TIMEOUT` → failed / 恢复轨道；不死锁、不新增超时 | L4 `:862–976`：`makeNoSinkHub`（`:253–310`，真实 `createHubReplicationEdge` + `resolveSessionSink: () => undefined`）；`hubKinds === ['HELLO_ACK']`（`:884–886`）；5001 后恰 1 `open-timeout` ∈ in-flight、恰 1 `namespace-recovery`、`backoff`、全 `disconnected`、`opening === 0`；peer→hub 零 ERROR；事件型精确 4 型（`:928–937`）；重连 wire2 `[HELLO, OPEN, OPEN]`（`:962–966`） | **落实** |
| AC-5 `removeTarget`（→closing）与失联（→disconnected）恰一次释放 / 归零、无重复释放与计数漂移 | L5 `:982–1061`：`releaseEdgesOf(ns1) === ['closing']`、ns3 队首补位恰 1、ns4/ns5 仍 targeted、ns1 不复活、全程 `peakOpening ≤ 2`。L6 `:1067–1186`：ns1/ns2 `releaseEdgesOf === ['disconnected']`、`opening === 0`、`lostBoundaryIndex` 切分后 `to==='opening'` 恰 0 / `from==='opening'` 恰 2（`:1113–1125`）、无旧代重复（`:1165–1181`） | **落实** |
| AC-6 事件序登记核实：15 文件零翻转；`d→t` 前移仅 > 窗口 | L7 `:1192–1240`（≤ 窗口混合 = HEAD 序，红线）；L8a/L8b `:1246–1355`（> 窗口两阶段登记序）；门 4 `Test Files 15 passed (15)`（SA3 日志 + 本次复跑 §9.4） | **落实** |
| AC-7 real-transport 全绿（回归门） | 门 6：4 文件 / 8 用例（SA3 日志 + 本次复跑） | **落实** |
| AC-8 根 `pnpm typecheck` / `pnpm test` 全绿 | 根 typecheck：本次 SA4 复跑 15 个 `tsc -p` 全 exit 0（§9.4，补充证据）；根 `pnpm test`：**实现阶段未执行**（SA3 §4 残余表；派发边界交 final-verification） | **typecheck 落实；test 待 SA7/CI**（§11-1） |
| AC-9 纪律同 #478；`git diff --check` 干净；PR 不关闭 #476 | §9.2 逐项 grep 核实；`git diff --check` exit 0；SA3 建议 commit message 用 `Part of #476`（PR 未创建） | **落实**（PR 描述为后续项，§11-3） |
| SA2 F-1（MAJOR）验收：修订后 §8.3 在 HEAD 上 L3 连续 3 次绿；累计 5001 时 A/B `backoff`、`open-timeout` 恰 1 归 in-flight、`pending` 相等、4999 零 failure | L3 夹具 `random: () => 0.999` ×2 + `SLOW_BACKOFF`（`:744–759`）；红灯 RUN3/4/5 L3 ✓×3（`/tmp/task479-red-run{3,4,5}.log` 第 7 行）；断言集合 `:762–850` 与 F-1 验收逐项对应 | **落实**（版本溯源注记见 N-1） |
| SA2 F-2 门 4 硬红线 | 设计 §10.1 门 4；SA3 日志判定行 `Test Files 15 passed (15)` / `Tests 216 passed (216)` | **落实** |
| SA2 F-3 L6 机器判定分界 | `lostBoundaryIndex :427–432` + `:1113–1125` | **落实** |
| SA2 F-4 L4 事件型精确集 | `observerTypes :418–420` + `:928–937` 精确 `toEqual` 4 型 + C11 字段集 `:939–952` | **落实**（期望集字面量 = 设计列出的 4 型） |
| SA2 F-5 observer 重入边界措辞 | 生产注释 `:804–807` / `:828–835` 与设计 §7.3 一致；L7 断言无重入序 | **落实** |
| SA2 F-6 `pending()` 主判别登记 | 文件头 `:22–26` + L3 注释 `:771` | **落实** |
| SA8 门禁 §10 (a)–(f)（经设计 §20 转述） | (a) ADR `:97` ↔ 代码 `:803–812` ↔ L7 `:1204–1211` 三方一致；(b) §4.2；(c) §6；(d) §9；(e) 注释与代码一致；(f) 门 4 | **一致**（正式 ADR 轴结论由 SA8 实现后门禁出具） |

---

## 4. 设计落实审查

### 4.1 设计决策 ↔ 实现

| Design decision | Implementation location | Assessment | Finding |
| --- | --- | --- | --- |
| §7.1 `pumpOpens(only?: PeerNamespaceController)`；候选集 = `[only]` 或全 Map 快照；守卫 / `countOpening()` / `intent/state` 过滤 / `startOpen()` 调用点两种形态共用 | `peer-connection.ts:837`（签名）、`:838`（守卫首行零改）、`:840`（`const candidates = only === undefined ? [...this.controllers.values()] : [only];`）、`:841–846`（循环体逐字同 HEAD，仅迭代源改为 `candidates`） | **逐字对应**（`git diff` 仅此一处新增语句） | — |
| §7.1 ≤ 窗口分支 `this.pumpOpens(controller)` | `:803–812`，调用在 `:811`；投影半步 `:808–810` 零改 | **对应** | — |
| §7.3 `> 窗口` 两阶段分支不变 | `:794–802`：`git diff` 零 hunk；`this.pumpOpens()` `:800` 省略 `only` | **零改** | — |
| §7.3 `addTarget` 触发点不变 | `:311` `this.pumpOpens()`（`git diff` 零 hunk） | **零改** | — |
| §7.3 释放 facet 不变 | `:157` `requestOpenPump: () => this.pumpOpens()`；`peer-namespace.ts:2230` 零改 | **零改** | — |
| §7.4 注释同步 ①（`:802–804` 行内注释改写） | `:804–807`：改为「`pumpable` 是循环前快照；observer 同步回调可形成同 tick 嵌套泵…本分支启动半步只作用于当前 controller」 | **一致**（原 D1 缺陷意图已移除） | — |
| §7.4 注释同步 ②（`pumpOpens` doc 追加 D1 段） | `:828–835` | **一致** | — |
| §7.4 注释同步 ③（`openActiveTargets` doc 建议行） | `:774–778`（已采纳） | **一致** | — |
| §8 测试设计 L1–L8b | 新测试文件（§9） | **一致**，D-1…D-4 合法偏离 | — |
| §11 文档不需改 | `docs/`、`CONTEXT.md`、包 `AGENTS.md` 零 diff（`git status`） | **一致** | — |

### 4.2 四条机制不变量（SA6 §9.1-4 / AGENTS.md:15）实测

| 不变量 | 证据（本次 grep / read） | 结论 |
| --- | --- | --- |
| 在途派生自 `state==='opening'`，无计数器 | `countOpening :850–856` 零改；`src/` 无新增计数字段（diff 仅 `peer-connection.ts` 两 hunk） | ✓ |
| `startOpen()` 唯一调用点 = 连接层泵 | `grep -rn "startOpen()" packages/ws-replication/src/` → 实际调用仅 `peer-connection.ts:845`（其余为注释与 `peer-namespace.ts:348` 定义）；`only` 形态未产生第二调用点 | ✓ |
| 释放单点 = `setState` 离开 `opening`（`from==='opening'` 恰一次） | `peer-namespace.ts:2211`（同态早退）/`:2213`（唯一写点）/`:2230`（唯一通知）零改；`grep "this.state = "` 恰 1 处 | ✓ |
| 泵守卫 / 三触发点 / FIFO = Map 序 / 排队零 open timer | 守卫 `:838` 零改；触发点 `:535→openActiveTargets`、`:311`、`:157` 数量与位置不变；`controllers.set` 唯一插入 `:307`、无 delete；`armTimer('open')` 唯一 `peer-namespace.ts:352` | ✓ |

`pumpOpens(` 调用点全集（本次 grep）：`:157`（facet，省略 `only`）、`:311`（addTarget，省略）、`:800`（> 窗口，省略）、`:811`（≤ 窗口，传 `controller`）——与设计 §14 调用方矩阵逐行一致。

---

## 5. 架构一致性与惯例

### 责任归属

| Behavior | Expected owner | Actual location | Assessment |
| --- | --- | --- | --- |
| 连接级 OPEN 在途泵 / 窗口 / FIFO | `PeerConnectionImpl`（持有 controller Map 与连接态） | `pumpOpens` 循环体 `:841–846` | ✓ Owner 不变，粒度参数化而非拆方法 |
| controller 状态迁移 / 释放通知 | `PeerNamespaceController.setState` | `peer-namespace.ts:2210–2231` 零改 | ✓ |
| OPEN 帧出站 / open timer | `startOpen` | `peer-namespace.ts:348–352` 零改 | ✓ |

### 相似能力对照

| Similar capability | Existing implementation | Actual implementation | Consistent or divergent | Reason |
| --- | --- | --- | --- | --- |
| 连接级 OPEN 泵 | `pumpOpens`（唯一） | 同一方法增可选形参；备选 B/C/D 被设计 §7.2 有理由否决 | 一致 | 最小 diff；避免第二 `startOpen()` 入口 |
| per-ns Hub `registry.open` gate | `ws-replication-issue478-open-window.test.ts:176–236` `makeOpenGate` | 同形复制到新文件 `:192–242`（不导出） | 一致 | DENY 禁改 #478 文件；零新 fixture 文件 |
| 宿主侧 edge facade 装配 | `makeShardedReplicationFacade`（`issue424-sharded-hub.ts:424–492`，adopt 形态） | `edgeShim :245–246` 复用；`makeNoSinkHub :253–310` 同形状（真实 `createHubReplicationEdge` + 公共类型） | 一致 | `boot` 经 `createHub` 注入（`driver.ts:516`），`dial` 走 `hub.accept`（`:535`）→ 无需 `acceptTrusted` |
| 事件重放 helper（labels / 序列化 / 峰值） | #478 `:95–174` | 同形复制 `:79–156` | 一致 | — |

### 单一事实源

| Fact | Authoritative source | Derived state | Drift risk |
| --- | --- | --- | --- |
| 在途 OPEN 数 | `state==='opening'` 派生 | 无新字段 | 零 |
| controller 次序 | `controllers` Map 插入序 | `pumpable` / `candidates` 快照 | 零（无 delete/重插） |
| 测试标签 `ns<i>` | `addTarget` 序（`makeLabels`） | — | 零（每 `it` 独立建标签） |

### 生命周期对称性

无新增 acquire / start / subscribe / timer；`pumpOpens(only)` 不持有资源；测试侧 gate 在 `finally` 中 `releaseAll()`（L2/L5/L6/L7/L8a/L8b），L3 `finally` 释放 A/B 两组。✓

### 平行机制检查

| Candidate duplicate | Existing path | Actual path | Disposition |
| --- | --- | --- | --- |
| 第二 `startOpen()` 入口 / 第二计数器 / 第二泵 | `pumpOpens` / `countOpening` | 无 | 不采用 ✓ |
| 新 fixture 文件 / 新 driver 缝 / 新导出 | `driver.ts` / `harness.ts` / `issue424-sharded-hub.ts` / `src/index.ts` / `src/testing.ts` | 全部零 diff；新文件零 `export` | 不新增 ✓ |

---

## 6. 文件范围审查

| Changed path | ALLOW entry | Purpose | Assessment |
| --- | --- | --- | --- |
| `packages/ws-replication/src/peer-connection.ts`（M，22+/8−） | 设计 §15 ALLOW 第 1 行 | `pumpOpens(only?)` + ≤ 窗口分支传参 + 三处注释 | ✓ 恰为 ALLOW |
| `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（新，1356 行） | 设计 §15 ALLOW 第 2 行 | 9 个 `it` + 文件内 helper | ✓ 恰为 ALLOW |
| `wiki/raw/task_479_sa3_*.md`、`task_479_dispatch.md` 等 | Host-owned 工件 | 证据 / 派发日志 | ✓ 非仓库 diff 面 |

DENY 核对（`git status --porcelain -- packages/ws-replication/src packages/ws-replication/test docs packages/ws-replication/AGENTS.md CONTEXT.md package.json pnpm-lock.yaml vitest.config.ts`）：仅上表两文件。`git diff --quiet HEAD -- …issue478-open-window.test.ts` → 与 HEAD 逐字相同（金标零改动）。`git diff --check` exit 0；新文件无 BOM（首 3 字节 `2f 2a 2a`）、以 `\n` 结尾、零 CR、零尾随空白。**无范围越界。**

---

## 7. 契约连锁审查

| Contract | Caller | Actual handling | Risk | Finding |
| --- | --- | --- | --- | --- |
| `pumpOpens()` 三处省略形参调用（`:157`、`:311`、`:800`） | facet / `addTarget` / `> 窗口` | `only === undefined` → `[...values()]`，循环体逐字同 HEAD | 零 | — |
| `pumpOpens(controller)`（`:811`） | `openActiveTargets` ≤ 分支 | `[only]` 单元素候选；守卫 / 窗口 / 过滤共用；非 `targeted` 即 no-op | 零 | — |
| `PeerNamespaceController.startOpen()` | 唯一调用点 `:845` | 自带 `intent/state` 守卫（`peer-namespace.ts:349`） | 零 | — |
| `channel-state-changed` 消费者 | observer | 仅「≤ 窗口 + 混合 d/t 重连」的跨 controller 相对次序恢复 Map 序（= #478 前基线）；`> 窗口` 前移登记序不变（L8a/L8b） | 可观察变化 = 回归 ADR `:97`，已由 L7 钉死 | — |
| Hub 侧 / wire / 公共导出 / 配置键 | — | `hub-*.ts`、`src/index.ts`、`src/testing.ts`、`types.ts`、`plugin.ts` 零 diff | 零 | — |
| 测试 driver 缝 | `boot` / `createHub` / `wrapHubRegistry` / `limits` / `peerObserver` / `random` / `backoff` / `advanceMs` | 只用既有缝（`driver.ts:516–556`）；`makeNoSinkHub` 经 `createHub` 注入点装配 | 零新缝 | — |
| `@nomicore/namespace-registry/testing` `RegistryTestScheduler.pending()` | L3 读数 | 经 `boot` 既有 `timer: peerNode.scheduler` 注入（`driver.ts:547`） | 零（设计 §8.0 裁定） | — |

---

## 8. 错误、恢复与并发

| 场景 | 推演（修复后代码 `:803–812` / `:837–847`） | 与 HEAD / 设计对照 |
| --- | --- | --- |
| SM-A ≤ 窗口混合 `[ns1 d, ns2 d, ns3 t, ns4 t]`（L7） | iter1 `ns1 d>t` → `pumpOpens(ns1)` → `ns1 t>o`；iter2 `ns2 d>t` → `ns2 t>o`；iter3/4 `ns3/ns4 t>o` | = ADR `:97` 单遍序 = L7 期望 ✓（HEAD 全 Map 泵则得红灯实际序，见 §9.3） |
| SM-B fresh connect 全 `targeted` ≤ 窗口（⑥(a)） | 逐 controller 一泵，4 次 `startOpen()` 同一同步段按序 | 边沿与 OPEN 帧序与 HEAD 相同（门 3 26/26 证实） |
| SM-C 全 `disconnected` ≤ 窗口（⑥(c)） | HEAD 全 Map 泵本就只命中当前 controller | 逐字相同 |
| SM-D observer 在 `ns1 d>t` 发射段重入 `addTarget` | 嵌套 `:311` 全 Map 泵可先把已 `targeted` 的后继者置 `opening`；外层对已 `opening` 者 `pumpOpens(c)` no-op（`:808` 不再投影） | 与 HEAD 语义相同、与 `d75bfff` 不全等——设计 §7.3 F-5 / O-1 家族 follow-up 已登记，非本票 |
| SM-E observer 在 `t>o` 发射段重入 `stop()` / `removeTarget()` | 后续 controller 非 d/f 不投影；`pumpOpens(c)` 被守卫 `:838` 或 state 过滤吸收 | 与 HEAD 相同 |
| SM-F `pumpOpens(only)` 时窗口已满（嵌套占用） | `countOpening() >= 窗口` → `return`；当前 controller 留 `targeted`，由释放 facet 补位 | 窗口仍被尊重（每轮重新派生） |
| SM-G `failed` 控制器（≤ 分支） | `failed → targeted → startOpen()` | 同 HEAD |
| SM-H 收口期释放通知 | `onTemporaryFailure :1124 setState('backoff')` 先于 `:1125–1127` 循环 → facet 泵被守卫吸收 | 零改；L6 `lostBoundaryIndex` 据此成立 |
| 错误路径 | `pumpOpens(only)` 无新错误路径；no-op 条件与全扫形态对该 controller 的处置完全一致 | 无静默 fallback |
| 回滚 | revert `peer-connection.ts` 单文件 → L7 回红、其余 8 例与 26 it 不受影响 | 无数据 / wire / 持久化迁移 |

静态无法确认的运行风险：无新增（见 §11 仅列流程性动态项）。

---

## 9. 测试质量审查

### 9.1 逐 `it` 审查

| Test | Behavior asserted | Runner entry | Weakening or gap | Finding |
| --- | --- | --- | --- | --- |
| L1 `:552–636` | 5×ns ERROR（code / `namespaceId` 序）、5×`remote-error`、OPEN 序、精确 10 边释放→补位、每 target `t>o`/`o>failed` 各 1、`peak ≤ 2`、终态 5×failed、连接 ready 零 close | `vitest.config.ts` include `packages/*/test/**/*.test.ts`；根 `pnpm test` = `vitest run --typecheck` | 无（设计唯一退化路径未触发，精确串成立） | — |
| L2 `:642–735` | ns5 立即 `targeted`、零新 OPEN、`t>o === 0`；释放 ns1→ns3、ns2→ns4、ns3→ns5 各恰 1；`openingEdgesOf === [ns1..ns5]`；`peak ≤ 2`；最终全 live | 同上 | 无 | — |
| L3 `:741–856` | `pending(B) === pending(A)`（主判别）；4999：零 failure / states 不变 / ready / `pending` 仍相等；5001：各恰 1 `open-timeout` ∈ {ns1,ns2}、恰 1 `namespace-recovery`、`backoff`、全 `disconnected`、`opening === 0` | 同上 | 无。`pending()` 非恒真：步骤 4 证明 open timer 确实武装修 peer scheduler（否则 5001 不会恰 1 timeout）；若排队 target 被武装，B 比 A 多 3 | — |
| L4 `:862–976` | `hubKinds === ['HELLO_ACK']`（精确）、`[o,o,t]`、2 OPEN、ready、零 close；5001：`backoff` / 全 `disconnected` / `opening 0` / 恰 1 timeout / 恰 1 recovery / 零 peer→hub ERROR；事件型精确 4 型；C11 字段集；重连 wire2 `[HELLO,OPEN,OPEN]` 精确 | 同上 | 无（F-4 精确相等，期望集字面量 = 设计 4 型） | N-4（timeout 出口无显式 `releaseEdgesOf` 边断言，与设计一致） |
| L5 `:982–1061` | `releaseEdgesOf(ns1) === ['closing']`、ns3 队首补位恰 1、ns4/ns5 仍 targeted、`peak ≤ 2`；放行后 ns1 终态、其余全 live、ns1 不复活；ns2..ns5 `t>o === 1`、释放边 ≤ 1 | 同上 | `≤ 1` 为设计原文（「至多 1」）；此时它们已 live 且 `t>o === 1`，实际恒为 1 | — |
| L6 `:1067–1186` | ns1/ns2 `releaseEdgesOf === ['disconnected']`、`opening 0`、全 disconnected、`peak ≤ 2`；wire0 零新 OPEN；分界后 `to==='opening'` 恰 0 / `from==='opening'` 恰 2；重连首 tick OPEN 恰 2、states 精确、gen2 精确 7 边；无旧代重复 | 同上 | 无（D-1 修正后断言集与设计 §8.6 步骤 3 / SA6 §7.5 一致） | — |
| L7 `:1192–1240` | gen2 精确 6 边 `toEqual`（红线）、states 4×opening、`peak ≤ 4`、wire2 OPEN 序 `[ns1..ns4]`、放行后全 live、零 hub 错误帧、零 close、`openingEdgesOf === [ns1..ns4]` | 同上 | 无；红线为纯序列 `toEqual`，对顺序差敏感 | — |
| L8a `:1246–1301` | gen2 精确 11 边（7×`d>t` 全先于 4×`t>o`）、states `[o×4,t×3]`、`openingEdgesOf === [ns1..4]`、放行后 7 全 live、零 close/ERROR | 同上 | 无 | — |
| L8b `:1303–1355` | gen2 精确 7 边、`lastProjection < firstOpening`、states、放行后全 live、零 close/ERROR | 同上 | `lastProjection < firstOpening` 在精确 `toEqual` 之后冗余（无害，显式登记语义） | N-5 |

### 9.2 测试纪律（AC-9 / 设计 §8.0 / §16）grep 核实

| 项 | 结果 |
| --- | --- |
| `it(` / `describe(` 计数 | 9 / 8（与 SA3 一致） |
| `.skip\| .only\| .todo\|xit(\|xdescribe(` | 零命中 |
| `vi.` | 仅文件头注释 `:18` 一处文字；无 `vi.mock` 调用 |
| `readFileSync\|readFile(\|process.env\|setTimeout\|setInterval\|sleep(\|execSync\|spawn` | 零命中（零源码 grep、零 env、零 real timer） |
| `from '../src` | 零命中（零源码深 import；连结构守卫例外都未使用） |
| `^\s*export` | 零命中（零新导出） |
| `random: () => 0.999` | 3 处（L3 A/B `:748,:756`、L4 `:869`）⇒ 设计 §18.3 评审项 `>= 2` 成立 |
| `it` 超时 | L1/L2/L5/L7/L8a/L8b = 20_000；L3/L4/L6 = 30_000（= 设计 §16） |
| 文件头 F-6 登记 | `:22–26` 明示 `pending()` 主判别 / 时间负控为辅 / 不得以「简化」删除 |
| 卫生 | 无 BOM、`\n` 结尾、零 CR、零尾随空白；`git diff --no-index --check /dev/null <新文件>` 零 whitespace 报告 |
| runner 触发 | `vitest.config.ts:16` `include: ['packages/*/test/**/*.test.ts', …]` 匹配；`packages/ws-replication/tsconfig.json` `include: ["src/**/*.ts", "test/**/*.ts"]` ⇒ 包 tsc / 根 typecheck 覆盖新文件 |
| fixture 隔离 / 清理 | 每 `it` 独立 `boot`（独立 node / registry / scheduler）；`finally` 中 `gate.releaseAll()` + `settle()`；与 #478 文件同款惯例（#478 仅 C3-stop 调 `run.peer.stop()`） |

### 9.3 红灯证据真实性（派发第 2 点）

**取证源**：`wiki/raw/task_479_sa3_red_evidence.md` + SA3 原始日志 `/tmp/task479-red-run{3,4,5}.log`（只读）。

| 检查 | 结果 |
| --- | --- |
| 失败类型 | RUN5 日志第 19 行起：`AssertionError: L7 D1 红线：≤ 窗口混合重连序｜states=[ns1:opening, ns2:opening, ns3:opening, ns4:opening]｜edges=[…]：expected […] to deeply equal […]`，栈帧 `…test.ts:1204:9`（= 当前文件 `.toEqual([` 行）。**不是** `settleUntil 预算耗尽`、不是 vitest 超时、不是 import / 入口错误 |
| 序列差逐字 | Received `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]` vs Expected `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`（diff 块：`- ns2 d>t, - ns2 t>o` 位于 `ns3/ns4 t>o` 之后 `+`）——纯跨 controller 顺序差；`states` 全 `opening` ⇒ fixture 到达预期冻结态、无越窗 / 无状态错误 |
| 与 HEAD 源码交叉核验 | `git show HEAD:…/peer-connection.ts` 的 ≤ 分支为「投影一个 → `this.pumpOpens()` 全 Map 泵」：iter1 `ns1 d>t` 后全 Map 泵依次命中 `ns1 t`、`ns3 t`、`ns4 t`，iter2 才投影 `ns2`。静态推演 = Received 序列**逐字**。反之修复后代码（`pumpOpens(controller)`）静态推演 = Expected 序列。红灯实际序只能由未修复代码产生 ⇒ 红灯运行时生产代码确为未修复态（与 SA3 §6 声明一致） |
| 连续 3 次稳定 | RUN3/4/5 三份日志 `diff`（剔除 Duration / 每测试毫秒数）**完全一致**：`Tests 1 failed \| 8 passed (9)`，仅 L7 ×；L1–L6、L8a/L8b ✓×3 |
| L1–L6 / L8 绿的理由 | 与设计 §9 红因归类逐条一致：L1(5>2)、L2(4>2)、L4(3>2)、L5(5>2)、L6(两代 5>2)、L8a/L8b(7>4) 均走 `> 窗口` 两阶段 / `addTarget` / facet 三处零改动路径；L3-A 虽走 ≤ 分支但全 `targeted`（无混合 d/t）。本次读源码确认各夹具 target 数 / 窗口参数与该表一致 |
| SA2 F-1 验收条件 | 红灯 RUN3/4/5 中 L3 ✓×3（`backoff` / 恰 1 timeout 归 in-flight / `pending` 相等 / 4999 零 failure 均为 L3 内断言，绿即全部成立）⇒ **「HEAD 上 L3 绿」成立**，§9 步骤 3「恰 L7 红」满足 |
| 时间线（日志 mtime） | red-run3 13:33:18 → red-run4 13:33:23 → red-run5 13:33:24 → green-run1 13:33:47 → gate478 13:33:53 → gate15 13:34:06 → … → 测试文件终版 13:36:14 → full-package-final 13:37:24 → green-run-final 13:37:32 → 生产文件终版 13:37:53 → full-package-final2 13:39:02 / gate478-final 13:39:10 / gate15-final 13:39:18 / real-transport-final 13:39:29。红灯先于首个绿灯与生产文件修改 ✓；最终生产内容之后有全包（含新文件 9/9）/ #478 / 15 文件 / real-transport 复跑 ✓ |
| RUN1/RUN2 处置 | SA3 如实登记为测试侧夹具缺陷（L6 快照、L8 gate 单次 `releaseAll`、设计 §8.6 断言 4 矛盾），只改测试不改生产；RUN3 起才计入证据 ✓ |

**结论**：红灯证据真实、稳定、红因 = D1 序列差。唯一溯源注记：红灯运行针对的是 13:33 的测试文件版本，终版文件 mtime 13:36:14 晚于红灯（SA3 称其后仅「注释 / 超时调整」）；L7 断言文本与行号经栈帧逐字核实未变，故红线证据成立；F-1「L3 绿」的证据对应 13:33 版本（N-1，§11-2 建议闭环动作）。

### 9.4 回归门可复核性（派发第 5 点）— 本次在当前工作区只读复跑

命令形态 = SA3 / 设计 §10.1（`NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/{vitest,tsc}`，不经 pnpm）。

| 门 | SA3 声称 | SA4 复跑（2026-11-29 13:42–13:50） | 一致 |
| --- | --- | --- | --- |
| 包 tsc | exit 0 | `tsc -p packages/ws-replication/tsconfig.json` → **exit 0** | ✓ |
| 新文件 | 9/9 | `Tests 9 passed (9)`（185ms） | ✓ |
| #478 金标 | 26/26 | `Tests 26 passed (26)` | ✓ |
| `channel-state-changed` 文件 | `Test Files 15 passed (15)` / 216 | SA3 `-final` 日志判定行逐字核实 = `15 passed (15)` / `216 passed (216)`。SA4 以 `grep -l channel-state-changed` 动态生成清单复跑 → 清单现含 **16** 个文件（新 479 文件自身含该字面量），`Test Files 16 passed (16)` / `Tests 225 passed (225)`（= 216 + 9） | ✓（N-3） |
| 全包 | 103 / 1017 | `Test Files 103 passed (103)` / `Tests 1017 passed (1017)`（58.21s；新文件行 ✓ 9 tests） | ✓ |
| real-transport | 4 / 8 | `Test Files 4 passed (4)` / `Tests 8 passed (8)` | ✓ |
| `git diff --check` / 改动集 | 干净 / 两文件 | exit 0；复跑前后 `git status --porcelain` 逐字一致（仅 ALLOW 两文件 + Host-owned wiki） | ✓ |
| 根 typecheck（AC-8 补充） | 实现阶段未跑 | 按根 `package.json` `typecheck` 脚本逐项 `tsc -p`（vfsl、vfsl-protocol、vfsl-codegen、persistence、dsh-persistence、doc-runtime、namespace-runtime、clock、instance、namespace-registry、namespace-api、namespace-diagnostic-log、replication-protocol、ws-replication、apps/yjs-server）→ **15/15 exit 0** | 补充证据 |
| 根 `pnpm test`（AC-8） | 实现阶段未跑（SA3 交 final-verification） | **未复跑**（全仓 ~6000 用例；本机 pnpm 版本门为已知环境项，CI 权威） | §11-1 |

### 9.5 测试侧偏离判定（派发第 4 点）

| # | 设计原文 | 实现 | 判定 |
| --- | --- | --- | --- |
| D-1 | §8.6 断言 4 `edgeCount(ns3,'targeted','opening') === 1` | `=== 0`（`:1170–1173`）+ 补 `edgeCount(ns3,'disconnected','targeted') === 1`（`:1174–1177`） | **合法**。窗口 2 + 5 target 两代首 tick 只开 ns1/ns2（同设计 §8.6 断言 3 精确序 + SA6 §7.5「新一代每 target `t→o` 恰 1（ns1/ns2）」），ns3 从未 opening，`=== 1` 不可满足 = 设计自相矛盾；`=== 0` 更严且 `d>t === 1` 保住「无旧代重复投影」敏感性。未降低 AC 覆盖 |
| D-2 | §8.8 `gate.releaseAll()` → 7 live | `gate.disarm(); gate.releaseAll();`（`:1289–1290`、`:1343–1344`） | **合法**。`releaseAll` 只结算当前挂起 waiter；> 窗口下 ns5..ns7 的 `registry.open` 在其后才入队会永久挂起。`disarm` 后放行全部，断言集不变（SA3 RUN1 日志 6848 字节显示 L8a/L8b 曾 `settleUntil` 耗尽，与该归因一致） |
| D-3 | §8.6 断言 4 前置数据 | 重连后重算 `allEdges`（`:1165`） | **合法**，fixture 修正 |
| D-4 | §8.3 夹具行未列 `peerObserver` | A/B 各加独立 recorder（`:750,:758`） | **合法**，断言 3/4 必需；阈值 / 取样点逐字未动 |

四项均为测试侧、未改生产、未放宽任何断言；SA3 已如实登记。**接受。**

### 9.6 AC 映射（派发第 6 点）

| Issue AC | 覆盖 it / 门 | 未覆盖面 |
| --- | --- | --- |
| ① 用例③ | L1 | 无 |
| ② 用例④ | L2（a）、L3（b） | 无 |
| ③ 用例⑤ | L6 重连段 + 既有 ⑩ / C3-lost（门 3） | 无 |
| ④ no-sink | L4 | 无 |
| ⑤ removeTarget / 失联 | L5、L6 | 无 |
| ⑥ 事件序登记 | L7（≤ 无前移）、L8a/L8b（> 前移）、门 4 | 无 |
| ⑦ real-transport | 门 6 | 无（不要求新增） |
| ⑧ 根门 | 根 typecheck ✓（本次补充）；根 `pnpm test` / CI 待 SA7 | **待执行**（§11-1） |
| ⑨ 纪律 / `diff --check` / PR 不关闭 #476 | §9.2、§6、SA3 commit 草案 `Part of #476` | PR 描述待创建（§11-3） |

未发现未覆盖的 AC 行为面；唯一开口 = AC-8 的根 `pnpm test` 执行证据（流程性，非实现缺陷）。

---

## 10. Required revisions

无 BLOCKER / MAJOR。（MINOR 见 §12，不阻断 approve。）

---

## 11. 后续动态验证项

| # | Risk | Driver | Expected observation | Failure condition |
| --- | --- | --- | --- | --- |
| 1 | AC-8 根 `pnpm test`（`vitest run --typecheck`，含新文件 9 it 与 `Type Errors: no errors`）尚未在实现阶段执行 | CI（pnpm@10.28.2）或 SA7 本机 `corepack pnpm@10.28.2 test` | 全绿；新文件 9/9 | 任何红；`ws-replication` 相关任何失败 |
| 2 | 红灯证据对应 13:33 测试文件版本（N-1）；F-1「终版 §8.3 在 HEAD 上 L3 绿」未对终版文件重采 | SA7 / CI 基线：在未修复生产（HEAD `c3e1408` 的 `peer-connection.ts`）上跑**终版**新文件（临时 worktree 或 CI 基线分支，用后清理） | `Tests 1 failed \| 8 passed (9)`，仅 L7，签名 = D1 序列差；L3 ✓ | L3 或其它红 / L7 绿 |
| 3 | PR 描述纪律（设计 §16 (i)–(iii)、门禁 O1/O2） | Controller 建 PR 时核对 | `Refs #479` + `Part of #476`（非 `Closes`）；登记 D1 现象 / 根因 / 修复形态 / L7 红绿、#478 SA8 等价论证覆盖缺口、不宣称 ≤ 窗口存在 `d→t` 前移、O-1 家族 follow-up、CI 根门退出码 | `Closes #476`；宣称 ≤ 窗口前移 |
| 4 | 门 4 清单漂移（N-3） | 后续维护者 | 显式 15 文件清单（设计 §10.1）或 grep 时排除 479 文件；判定行文件数与清单一致 | `passWithNoTests: true` 下清单失配静默通过 |
| 5 | SA8 实现后冲突门禁 (a)–(f) 正式结论 | SA8（dispatch 第 8 行） | clear | 任何 hard-conflict |

---

## 12. Non-blocking observations

| ID | Severity | Evidence | Problem | Suggested change |
| --- | --- | --- | --- | --- |
| N-1 | MINOR | 测试文件 mtime 13:36:14 > 红灯 RUN3/4/5（13:33:18–24）与 green-run1（13:33:47）；SA3 §3「最终内容复跑（注释 / 超时调整后）」；L7 栈帧 `:1204:9` 与终版行号 / 消息逐字一致 | 红灯证据对应当前文件的前一版本；若 L3 在 13:33–13:36 间有实质改动，F-1 验收严格说只对旧版本成立（无证据表明有实质改动；终版 L3 夹具与设计逐字一致） | §11-2：SA7 用终版文件在未修复生产上重采一次红灯，闭环 F-1 |
| N-2 | MINOR | SA3 §4 残余表；dispatch 第 6 行 | AC-8 根门在实现阶段未执行（按派发边界交 final-verification） | §11-1：合并前 CI 根门 exit 0 必须记录 |
| N-3 | MINOR | 本次 `grep -l channel-state-changed packages/ws-replication/test/*.test.ts` → 16（含 `…issue479…`）；SA3 / 设计用显式 15 文件清单 | 新文件自身含该字面量，按 grep 重新生成「15 文件」清单会得到 16；判定行 `15 passed (15)` 与 grep 口径不再自洽 | 门 4 清单保持显式命名，或在注释中说明「15 = 本票前既有金标文件」 |
| N-4 | MINOR | L3 步骤 4 `:810–850`、L4 步骤 2 `:902–925` | open-timeout 出口（含 no-sink）无显式 `releaseEdgesOf(ns) === ['failed']` 恰一次边断言；仅由 `opening === 0` + 恰 1 timeout 事件 + 全 `disconnected` 间接覆盖。与设计 §8.3/§8.4 一致（SA6 §7.5 把重放边断言只分给 L5/L6） | 可选强化：补 `releaseEdgesOf(edges, labelOf, <timeout ns>) toEqual ['failed']` |
| N-5 | MINOR | L8b `:1324–1331` | `lastProjection < firstOpening` 在精确 `toEqual` 7 边之后冗余 | 保留无害（显式登记语义）；或在注释标明「冗余显式化」 |
| N-6 | MINOR | `makeNoSinkHub :276–309` 未实现 `acceptTrusted` | `HubReplication.acceptTrusted` 为可选成员（SA2 §3 已核），`boot` 只走 `accept`（`driver.ts:535`）；包 tsc 0 错 | 无需改；若后续 driver 改用 `acceptTrusted` 需同步补齐 |

---

## 复核指引（给 Controller / SA8）

- 本评审未发现 SA1 §20 / SA8 门禁 §10 (a)–(f) 之外的新 ADR 冲突风险；修复 = 代码向 ADR 0036 `:97` 修订段回归，无需 ADR / 协议 / AGENTS / CONTEXT 变更。
- 实现可进入 SA8 实现后冲突门禁与 SA7 动态终验；§11-1（根 `pnpm test` / CI）与 §11-3（PR 描述）是合并前硬项，§11-2 为 F-1 的溯源闭环建议。
- 本评审未修改任何实现 / 测试 / 工件；复跑均为只读命令，worktree 改动集在复跑前后逐字一致。
