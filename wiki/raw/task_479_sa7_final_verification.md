# Issue #479 SA7 动态终验 — OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036 D1 最小修复）

- dispatch：`sa-151a53b1-4e99-41b4-af67-3b52366bf7af`（mabf-sa7，phase final-verification，iteration 0）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `29ba5a9`（base `c3e1408` = PR #477 head；`git log c3e1408..29ba5a9` 恰 1 提交）
- 验证对象：`packages/ws-replication/src/peer-connection.ts`（+22/−8：`pumpOpens(only?)` + `openActiveTargets` ≤ 窗口逐 controller 泵）+ `packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（1356 行 / 9 `it`：L1、L2、L3、L4、L5、L6、L7、L8a、L8b）
- 取证时间窗：2026-11-29 13:48:10 – 14:08 (+08:00)；全部命令在 worktree 根执行，日志留 `/tmp/sa7-479-root/`（worktree 外，非交付）
- 边界声明：**未修改任何生产 / 测试文件**；HEAD 未动、未 commit / push；唯一产出 = 本文件。临时物（一次性 revert worktree、临时探针测试）已按 §12 清理并有删除后复跑证据。
- 上游输入（只消费）：`task_479_sa6_acceptance_contract.md`、`task_479_sa4_review.md`（approve）、`task_479_sa3_red_evidence.md`、`task_479_sa3_implementation_notes.md`、`task_479_sa8_conflict_gate_impl.md`（clear）、`task_479_sa1_design.md`；规范 `docs/adr/0036-peer-open-in-flight-window.md`（决策 1–6 + 修订段 `:93–103`）。

---

## 0. 结论摘要

**verdict: approve**（残余风险见 §16，均非本票实现缺陷）。

| # | 必做取证 | 结果（原始计数） | 判定 |
| --- | --- | --- | --- |
| 1 | 根门（AC⑧） | 根 `pnpm typecheck` **exit 0**（15 个 `tsc -p`，28s）。根 `pnpm test` 首跑 **exit 1**：`Test Files 8 failed \| 485 passed (493)`、`Tests 28 failed \| 5998 passed (6026)`、`Type Errors no errors`——8 个失败文件逐条归类为**环境项**（DSH 宿主 PATH 前置 `deepseek-harness/node_modules/.bin/pnpm` = 11.28.5，被测 CLI 子进程撞 `packageManager 10.28.2` 版本门；与 `ws-replication` 零交集、文件零 diff）；`PATH=/usr/local/bin:$PATH` 下 8 文件 **8/8 文件、76/76 用例绿**，全量根 `pnpm test` 复跑 **exit 0：`Test Files 493 passed (493)`、`Tests 6026 passed (6026)`、`Type Errors no errors`**（含新文件 `9 tests`） | **通过**（AC⑧：钉定 pnpm 10.28.2 下两门 exit 0） |
| 2 | 红灯独立复演 | 一次性 worktree `.worktrees/sa7-479-revert`@`29ba5a9` + 反向补丁（blob `1e4ec02` = `c3e1408` 逐字节）；**3/3 运行 `Tests 1 failed \| 8 passed (9)`、恰 L7 红**；失败 = `:1204:9` 的 `toEqual` 序列差（Received `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]` vs Expected `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`），`states` 4×`opening`，**0 条 `settleUntil 预算耗尽`、0 条超时**；L3 在未修复代码上 3/3 绿（闭合 SA4 N-1/§11-2） | **通过** |
| 3 | AC 逐条动态复核 | HEAD 上新文件 **9/9**；临时探针捕获原始中间值：L1 `5×NAMESPACE_UNAUTHORIZED`（ns 序 = OPEN 序）、10 边释放→补位精确序、`peak=2`、连接 `ready`；L2 ns5 `targeted`/零新 OPEN/`ns5 t>o=0`，释放后 `ns3→ns4→ns5` 各 1 次；L3 `pending(A)=3 === pending(B)=3`、4999 `2===2`、5001 各恰 1 `open-timeout`（归 in-flight）；L4 hub→peer `[HELLO_ACK]`、恰 1 timeout + 1 recovery、重连首 tick `[HELLO, OPEN, OPEN]`；L5 `opening→closing` 恰 1、ns3 补位 1、ns1 不复活；L6 `opening→disconnected` 各恰 1、`opening=0`、分界后 `to:opening=0 / from:opening=2`、重连首 tick OPEN `=2`；L7 = ADR `:97` 序、`peak=4`、wire2 OPEN `[ns1..ns4]`；L8a 7×`d>t` 先于 4×`t>o`；L8b `lastProjection=2 < firstOpening=3` | **通过** |
| 4 | 事件序零翻转 | `channel-state-changed` 测试文件 = **16**（15 既有 + 新文件）；全量 **`Test Files 16 passed (16)` / `Tests 225 passed (225)`**（= 216 + 9） | **通过，零翻转** |
| 5 | 金标与不变量 | #478 **26/26 ×3**；real-transport **4 文件 / 8 用例**；包全量 **103 文件 / 1017 用例**；运行时 `MAX_CONCURRENT_OPEN_ADMISSIONS = 4`、`DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection = 4`（frozen、`≤` 锁步、`validateLimits` 接受缺省 / 拒绝 0）；`controller.startOpen()` 文本调用点恰 **1**（`peer-connection.ts:845`）；`src/index.ts`/`src/testing.ts`/`hub-*.ts`/`replication-protocol/**` 等冻结面 `git diff --stat c3e1408..29ba5a9` **0 行** | **通过** |
| 6 | 卫生 | revert worktree `remove --force` + `prune`、`.worktrees/` 已 `rmdir`（启动前即不存在）；探针文件已删并复跑 9/9；`git diff \| grep -c SA7-DATAFLOW` = 0；`git status --porcelain` = 仅 ` M wiki/raw/task_479_dispatch.md`（Host-owned 派发日志，派发前已存在的修改）+ 本报告 | **通过** |

---

## 1. Inputs

| 输入 | 状态 | 用途 |
| --- | --- | --- |
| `wiki/raw/task_issue-479.md`（9 条 AC） | 已读（经 SA6 §6 转述与派发第 3/5 点逐条对照） | Owner 要求 |
| `wiki/raw/task_479_dispatch.md` | 已读；工作树 `M` 为 Controller 追加的第 9 行派发记录 | 基线 / 边界 |
| `docs/adr/0036-peer-open-in-flight-window.md`（全文 103 行） | 已读 | 规范：决策 2/3/4、修订段 `:97–101` |
| `wiki/raw/task_479_sa6_acceptance_contract.md`（全文） | 已读 | 契约 §7 L1–L8 / §9.1 不变量 / §17.3 根门环境项先例 |
| `wiki/raw/task_479_sa4_review.md`（全文） | 已读 | SA4 approve；§11 动态验证项 1–5 |
| `wiki/raw/task_479_sa3_red_evidence.md`、`task_479_sa3_implementation_notes.md`、`task_479_sa8_conflict_gate_impl.md` | 已读 | 红灯声称 / 改动集 / 冻结面（本报告独立复演，不引用其结论作判据） |
| 生产代码 `peer-connection.ts:770–856`、`peer-connection.ts:1242–1248`、`peer-namespace.ts`（grep 定位） | 已读 | 数据流跳点 / 不变量 |
| 新测试文件全文 `:1–1356`、`test/harness.ts:250–268`、`test/driver.ts:489–621` | 已读 | 断言面 / `settle`·`settleUntil`·`advanceMs` 口径 |
| 根 `package.json` scripts、`vitest.config.ts`、`.gitignore`、`.agents/WORKTREES.md` | 已读 | 根门命令 / runner 发现 / worktree 纪律 |

---

## 2. Runtime environment

| 项 | 值 |
| --- | --- |
| Node | `v24.13.0`；`nproc` = 4 |
| pnpm（钉定） | `/usr/local/bin/pnpm` → corepack `../lib/node_modules/corepack/dist/pnpm.js`，解析 **`10.28.2`** = `packageManager` |
| PATH 上的 `pnpm`（默认） | `which -a pnpm` 首位 = `/home/wangjian/deepseek-harness/node_modules/.bin/pnpm`（DSH 宿主自带 **11.28.5**），末位才是 `/usr/local/bin/pnpm` |
| vitest / tsc / tsx | `node_modules/.bin/{vitest,tsc,tsx}`（本 worktree 真实安装，`.pnpm` 67 项；`.bin` 4 个） |
| 依赖安装 | 主 worktree 已装（Controller）；revert worktree 用 `/usr/local/bin/pnpm install --frozen-lockfile --offline`（646ms，exit 0） |
| git | HEAD `29ba5a9`；启动时 `git status --porcelain` = ` M wiki/raw/task_479_dispatch.md`（预存在）；`.worktrees/` 不存在；`git worktree list` 6 项（无 479 临时项） |
| 日志目录 | `/tmp/sa7-479-root/`（worktree 外） |

---

## 3. 根门（AC⑧ 硬门）

### 3.1 根 `pnpm typecheck`

```bash
cd /home/wangjian/nomicore-fix-issue-479 && /usr/local/bin/pnpm typecheck
```

- 时间：13:48:10 → 13:48:38；**exit 0**。
- 脚本 = 15 个 `tsc -p` 以 `&&` 串联（`node -e` 计数 = 15：vfsl、vfsl-protocol、vfsl-codegen、persistence、dsh-persistence、doc-runtime、namespace-runtime、clock、instance、namespace-registry、namespace-api、namespace-diagnostic-log、replication-protocol、ws-replication、apps/yjs-server）；`&&` 短路 + exit 0 ⇒ 15/15 全部 exit 0。
- 日志原文（4 行，无任何诊断）：`> nomicore@0.1.0 typecheck /home/wangjian/nomicore-fix-issue-479` / `> tsc -p packages/vfsl/tsconfig.json && … && tsc -p apps/yjs-server/tsconfig.json`。

### 3.2 根 `pnpm test` 首跑（exit 1）

```bash
cd /home/wangjian/nomicore-fix-issue-479 && /usr/local/bin/pnpm test   # = NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck
```

- 时间：13:48:38 → 13:55:58（439.08s）；**exit 1**。
- 判定行原文：

```text
 Test Files  8 failed | 485 passed (493)
      Tests  28 failed | 5998 passed (6026)
Type Errors  no errors
```

- 8 个失败文件（全部 `❯ … (N tests | M failed)` 行原文）：

| 文件 | failed/tests | 失败用例共性 |
| --- | --- | --- |
| `packages/vfsl-codegen/test/generate-union-member-docs.test.ts` | 3 / 33 | `pnpm generate --check` / CLI `--check` 退出 1 |
| `packages/vfsl-codegen/test/generate-semicolon-free.test.ts` | 2 / 12 | `spawnSync('pnpm', …)` 退出 1 |
| `packages/vfsl-codegen/test/generate-cli-check.test.ts` | 8 / 8 | `runPnpm` → `spawnSync('pnpm', …)` `expected 1 to be +0` |
| `packages/dsh-persistence/test/dsh-probe-cli.test.ts` | 6 / 7 | `childProcess.spawn('pnpm', ['exec','tsx',…])` 非 0 退出 |
| `packages/vfsl-codegen/test/generate-alias-collision-guard.test.ts` | 1 / 4 | `spawnSync('pnpm', ['generate', …])` |
| `packages/dsh-persistence/test/dsh-file-probe-determinism.test.ts` | 1 / 2 | `spawn('pnpm', ['exec','tsx',…])` `CLI run 1 应以 0 退出: expected 1 to be +0` |
| `packages/vfsl-codegen/test/generate-error-message-tail.test.ts` | 1 / 4 | `spawnSync('pnpm', ['generate', …])` |
| `packages/vfsl/test/schema-check-cli.test.ts` | 6 / 6 | `spawnSync('pnpm', ['schema:check', …])` `expected 1 to be +0` |

- 共性（grep 核实）：8 个文件全部在测试内部以 **PATH 裸名 `pnpm`** 派生子进程（`spawnSync('pnpm'…)` ×6 处、`childProcess.spawn('pnpm'…)` ×2 处），不经 `/usr/local/bin/pnpm`；这 8 个文件在 `c3e1408..29ba5a9` **零 diff**（`git diff --name-only` 仅 `peer-connection.ts` + 新测试 + `wiki/raw/*`）。

### 3.3 环境项根因复现（原始输出）

```bash
which -a pnpm          # /home/wangjian/deepseek-harness/node_modules/.bin/pnpm  … /usr/local/bin/pnpm
cd /home/wangjian/nomicore-fix-issue-479
pnpm generate --check; echo "exit=$?"            # PATH pnpm = 11.28.5
/usr/local/bin/pnpm generate --check; echo "exit=$?"   # 钉定 10.28.2
```

```text
# A) PATH pnpm（宿主自带 11.28.5）
[ERROR] This project is configured to use 10.28.2 of pnpm. Your current pnpm is v11.28.5
Corepack invoked pnpm with this version, and pnpm does not switch versions when running under corepack.
Align the "packageManager" field in package.json with "devEngines.packageManager", or invoke pnpm directly (without corepack) …
exit=1
# B) /usr/local/bin/pnpm（corepack → 10.28.2）
> nomicore@0.1.0 generate /home/wangjian/nomicore-fix-issue-479
> NODE_OPTIONS=--conditions=nomicore-source tsx packages/vfsl-codegen/src/cli.ts --check
exit=0
```

**归类**：根 `pnpm test` 首跑的 28 条红全部是 **pnpm 版本门环境项**——DSH 宿主把 `deepseek-harness/node_modules/.bin` 前置到 PATH，被测 CLI 子进程解析到的 `pnpm` 是 11.28.5 而非钉定 10.28.2；与 #479 改动、与 `packages/ws-replication` **零交集**（同一现象在 SA6 §17.3 以 `--pm-on-fail=ignore` wrapper 归类过，本次在钉定 pnpm 环境下以 PATH 修正独立复证）。

### 3.4 8 文件 PATH 修正复跑

```bash
PATH=/usr/local/bin:$PATH NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run \
  <上述 8 文件> --typecheck.enabled=false
```

- 时间：13:56:43 → 13:57:03；**exit 0**；原文：` Test Files  8 passed (8)` / `      Tests  76 passed (76)`；8 行 `✓ …test.ts (N tests)` 与 §3.2 表逐文件对应（8/7/33/6/12/2/4/4）。

### 3.5 全量根 `pnpm test` PATH 修正复跑（exit 0）

```bash
PATH=/usr/local/bin:$PATH /usr/local/bin/pnpm test     # 根命令与子进程 pnpm 均解析 10.28.2
```

- 时间：13:57:11 → 14:04:27（435.07s）；**exit 0**；原文：

```text
 Test Files  493 passed (493)
      Tests  6026 passed (6026)
Type Errors  no errors
```

- 关键行：`✓ packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts (9 tests) 185ms`；`packages/ws-replication/test/` 下 `✓ … .test.ts (` 行 **103** 条；real-transport：`sa7-issue171 (4 tests)`、`sa7-issue170 (2 tests)`、`issue287 (1 test)`、`issue243 (1 test)` = 8；`FAIL|×` 计数 **0**；§3.2 的 8 个 CLI 文件全部 `✓`。

**AC⑧ 判定**：在钉定 pnpm 10.28.2（根命令 + 子进程）下，根 `pnpm typecheck` 与根 `pnpm test` **均 exit 0**。首跑 exit 1 的 28 条红逐条归为环境项，可复现命令与原始输出见 §3.2–3.3。本会话**不宣称 CI 已绿**（§16 R1）。

---

## 4. 红灯真实性独立复演（不依赖 SA3 报告）

### 4.1 一次性 worktree 与还原补丁

```bash
cd /home/wangjian/nomicore-fix-issue-479
git worktree add --detach .worktrees/sa7-479-revert 29ba5a9
git diff 29ba5a9 c3e1408 -- packages/ws-replication/src/peer-connection.ts > /tmp/sa7-479-root/revert-peer-connection.patch
git -C .worktrees/sa7-479-revert apply --check … && git -C .worktrees/sa7-479-revert apply …
cd .worktrees/sa7-479-revert && PATH=/usr/local/bin:$PATH /usr/local/bin/pnpm install --frozen-lockfile --offline   # exit 0, 646ms
```

- 补丁 = `29ba5a9 → c3e1408` 的生产 diff 反向（60 行、3 hunk：`@@ -772,10 +772,8 @@`、`@@ -801,14 +799,13 @@`、`@@ -824,21 +821,10 @@`），**功能行恰三处**：

```diff
-      this.pumpOpens(controller);
+      this.pumpOpens();
-  private pumpOpens(only?: PeerNamespaceController): void {
+  private pumpOpens(): void {
-    const candidates = only === undefined ? [...this.controllers.values()] : [only];
-    for (const controller of candidates) {
+    for (const controller of [...this.controllers.values()]) {
```

- 还原后 `git hash-object` = `1e4ec02` = `git rev-parse c3e1408:…peer-connection.ts`（**与改前文件逐字节相同**）；worktree `git status --porcelain` = 仅 ` M packages/ws-replication/src/peer-connection.ts`（新测试文件 = HEAD 终版，零改动）。

### 4.2 运行与原始断言输出

```bash
cd .worktrees/sa7-479-revert && NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run \
  packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts --typecheck.enabled=false   # ×3
```

| 运行 | 时间 | 判定行 | 失败集合 |
| --- | --- | --- | --- |
| RUN1 | 13:57:36–13:57:38 | ` Test Files  1 failed (1)` / `      Tests  1 failed \| 8 passed (9)` | 仅 L7 |
| RUN2 | 13:57:38–13:57:39 | 同上 | 仅 L7 |
| RUN3 | 13:57:39–13:57:41 | 同上 | 仅 L7 |

RUN1 逐用例原文：`✓ L1 … 32ms`、`✓ L2 … 31ms`、`✓ L3 … 20ms`、`✓ L4 … 5ms`、`✓ L5 … 14ms`、`✓ L6 … 15ms`、`× L7（D1 红线）… 31ms`、`✓ L8a … 19ms`、`✓ L8b … 24ms`。

L7 失败块原文（RUN1，`replay-red-run1.log`）：

```text
 FAIL  …ws-replication-issue479-open-window-lifecycle.test.ts > issue #479 L7：≤ 窗口混合 disconnected+targeted 重连序 = HEAD / ADR 0036 修订段序 > L7（D1 红线）…
AssertionError: L7 D1 红线：≤ 窗口混合重连序｜states=[ns1:opening, ns2:opening, ns3:opening, ns4:opening]｜edges=[ns1:disconnected>targeted, ns1:targeted>opening, ns3:targeted>opening, ns4:targeted>opening, ns2:disconnected>targeted, ns2:targeted>opening]: expected [ 'ns1:disconnected>targeted', …(5) ] to deeply equal [ 'ns1:disconnected>targeted', …(5) ]
- Expected
+ Received
  [
    "ns1:disconnected>targeted",
    "ns1:targeted>opening",
-   "ns2:disconnected>targeted",
-   "ns2:targeted>opening",
    "ns3:targeted>opening",
    "ns4:targeted>opening",
+   "ns2:disconnected>targeted",
+   "ns2:targeted>opening",
  ]
 ❯ …test.ts:1204:9
```

- 签名判定：失败类型 = `toEqual` 序列差（栈帧 `:1204:9` = L7 的 `toEqual([`）；`states` 全 `opening`（fixture 到达冻结态、峰值 4、无越窗/1008）；三份日志 `settleUntil 预算耗尽` **0** 条、`Test timed out` **0** 条 ⇒ **不是 fixture / 超时 / 入口**。
- 稳定性：三份日志剔除 Duration / 每测试毫秒后 `diff` 仅 `Start at` 一行不同。
- 附带闭合：**L3 在未修复生产上 3/3 绿**（终版测试文件）⇒ SA4 §11-2 / N-1「F-1 对终版文件重采」闭环。
- 其余 8 例在未修复代码上绿的结构原因与 SA3 §5 一致（L1 5>2、L2 4>2、L4 3>2、L5 5>2、L6 两代 5>2、L8 7>4 走 `> 窗口` 两阶段 / `addTarget` / facet 零改动路径；L3-A 全 `targeted` 无混合 d/t）。

---

## 5. AC 逐条动态复核（HEAD `29ba5a9`；原始中间值来自 §12 临时探针，绿来自测试断言）

### 5.1 AC③ L1 — Hub 真实拒答 → 槽位释放 → FIFO 补位；连接保持 ready

夹具：真实 `createHubReplicationEdge`（edge shim）+ `authorize:{deny:['*']}`、窗口 2、5 target。

| 观测点 | 原始值 | 判定 |
| --- | --- | --- |
| 连接 | `conn=ready`、`peerSideCloseInfo=null`（零 close） | ✓ 不因拒答断连接 |
| hub→peer ERROR | `errorCodes=[NAMESPACE_UNAUTHORIZED ×5]`，`errorNs=[ns1,ns2,ns3,ns4,ns5]`（每帧带 `namespaceId` = 零连接级 ERROR；序 = OPEN 到达序） | ✓ |
| peer→hub OPEN 序 | `[ns1,ns2,ns3,ns4,ns5]` | ✓ |
| channel 边沿（ready 后） | `[ns1 t>o, ns2 t>o, ns1 o>failed, ns3 t>o, ns2 o>failed, ns4 t>o, ns3 o>failed, ns5 t>o, ns4 o>failed, ns5 o>failed]`（10 边，每次释放紧邻其补位） | ✓ |
| 每 Episode | `release=[ns1>failed, …, ns5>failed]`（各恰一次）；`failedRemote=5`；`peak=2` | ✓ 无重复释放、无漂移 |
| 终态 | 5×`failed`，连接 `ready` | ✓ |

### 5.2 AC④ L2 / L3 — 满窗 addTarget：立即 `targeted`、零 OPEN、排队期不 burn `openTimeoutMs`、FIFO 位于既有等待者之后

**L2**（窗口 2、4 target + 满 window 时 add ns5）：

| 步骤 | 原始值 |
| --- | --- |
| 首 tick | `[ns1:opening, ns2:opening, ns3:targeted, ns4:targeted]` |
| `addTarget(ns5)` 后 | `added=targeted`、`opens=2`（零新 OPEN）、`ns5 t>o=0` |
| 放行 ns1 | `ns3 t>o=1`、`ns5 t>o=0`、states `[ns1:live, ns2:opening, ns3:opening, ns4:targeted, ns5:targeted]` |
| 放行 ns2 | `ns4 t>o=1`、`ns5 t>o=0` |
| 放行 ns3 | `ns5 t>o=1` |
| 全程 | `openingSeq=[ns1,ns2,ns3,ns4,ns5]`、`peak=2` |

**L3**（A = 2 in-flight；B = 2 in-flight + 3 queued；`random 0.999`、`SLOW_BACKOFF`；注入 scheduler `pending()`）：

| 取样点 | A | B | 判定 |
| --- | --- | --- | --- |
| t0 | `pendingA=3`（2 open timer + 1 reset check）、states `[o,o]` | `pendingB=3`、states `[o,o,t,t,t]` | **相等** ⇒ 3 个排队 target 零 open timer |
| +4999 | `pendingA=2`、`failedA=0`、`conn=ready` | `pendingB=2`、`failedB=0`、`conn=ready` | 相等、零 failure（`openTimeoutMs=5000` 未到期；3→2 = 两组共享的一次性 `armResetCheck` 500ms timer 已触发，`peer-connection.ts:1242–1248` 回调内置 `resetHandle=undefined` 不重武装） |
| +5001 | `timeoutsA=[ns1]`、`recoveryA=1`、`conn=backoff`、`opening=0` | `timeoutsB=[ns1]`（归 in-flight，非 ns3–ns5）、`recoveryB=1`、`conn=backoff`、states 全 `disconnected`、`opening=0` | 恰 1 `open-timeout` + 恰 1 `namespace-recovery`；排队 target 未被误判为「Hub 不应答」 |

### 5.3 AC⑤ L5 / L6 — 恰一次释放、无重复释放、无计数漂移、重连首 tick OPEN == 窗口

**L5**（`removeTarget` 于 opening 期，窗口 2、5 target）：

| 步骤 | 原始值 |
| --- | --- |
| 首 tick | `[o,o,t,t,t]` |
| `removeTarget(ns1)`（不 await）+ settle | `ns1=closed`、`releaseNs1=[closing]`（恰一次）、`ns3 t>o=1`（队首补位）、states `[ns1:closed, ns2:opening, ns3:opening, ns4:targeted, ns5:targeted]`、`peak=2` |
| 放行全部后 | `ns1=closed`（不复活、非 live）、`ns1 t>o=1`（全程恰一次）、`peak=2`、`[closed, live, live, live, live]` |

**L6**（`closePeerSide(1006)` 失联 → backoff → 重连）：

| 步骤 | 原始值 |
| --- | --- |
| 首代 | `opensFirstGen=2`、`[o,o,t,t,t]` |
| 失联后 | `releaseNs1=[disconnected]`、`releaseNs2=[disconnected]`（各恰一次）、`opening=0`、全 `disconnected`、`peak=2`、`opensWire0After=2`（backoff 期零新 OPEN）、`boundary=6`（peer `to:backoff` 索引）、分界后 `to:opening=0` / `from:opening=2`（两在途各释放一次、收口期泵被守卫吸收） |
| 重连首 tick | `opensWire1=2`（**恰 = 窗口 2**，无上一代残留）、`[o,o,t,t,t]`、gen2 边沿 `[ns1..ns5 d>t, ns1 t>o, ns2 t>o]`（> 窗口两阶段） |
| 两代合并重放 | `ns1 t>o=2`（两代各一）、`ns3 t>o=0`、`ns3 d>t=1`、`ns1 opening>disconnected=1`（无旧代重复） |

⑩（7 active / 窗口 4）与 C3-lost（5 / 窗口 2）回归：#478 文件 26/26 ×3（§5.6）。

### 5.4 no-sink L4 — 零 wire 应答 → 既有 `openTimeoutMs` 释放 → `NAMESPACE_TIMEOUT` 恢复轨道；不死锁、不新增超时

夹具：真实 `createHubReplicationEdge` + `resolveSessionSink: () => undefined`、窗口 2、3 target、`random 0.999`。

| 步骤 | 原始值 | 判定 |
| --- | --- | --- |
| 首 tick | `hubKinds=[HELLO_ACK]`（零 OPEN_OK / ERROR / GOAWAY）、states `[o,o,t]`、`opens=2`、`conn=ready` | ✓ |
| +5001 | `conn=backoff`、全 `disconnected`、`opening=0`、`timeouts=[ns1]`（恰 1）、`recovery=1`（恰 1）、`peerErrorFrames=0`（零新 wire）、`observerTypes=[channel-state-changed, connection-backoff-scheduled, connection-state-changed, namespace-failed]`（精确 4 型，无新事件型） | ✓ 既有超时、既有恢复轨道 |
| +200 重连 | `wires=2`、`peerKinds2=[HELLO, OPEN_NAMESPACE, OPEN_NAMESPACE]`（首 tick 恰 = 窗口）、`hubKinds2=[HELLO_ACK]`、states `[o,o,t]` | ✓ 无死锁 / 无缩窗 |

### 5.5 L7（D1 红线）/ L8a / L8b — 事件序登记边界

| 用例 | 场景 | 原始 gen2 边沿 | 其它 |
| --- | --- | --- | --- |
| **L7** | 4 = 窗口 4、混合 `[ns1 d, ns2 d, ns3 t, ns4 t]` | `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`（= ADR `:97` 单遍「投影一个、启动一个」） | states 4×`opening`、`peak=4`、wire2 OPEN 序 `[ns1,ns2,ns3,ns4]`；§4 已证同文件同断言在还原代码上红 |
| **L8a** | 7 > 窗口 4、全 `disconnected` | `[ns1..ns7 d>t, ns1..ns4 t>o]`（`d→t` 整体前移） | states `[o×4, t×3]`、`peak=4`、wire2 OPEN `[ns1..ns4]` |
| **L8b** | 7 > 4、混合（3 d + 4 t） | `[ns1..ns3 d>t, ns1..ns4 t>o]` | `lastProjection=2 < firstOpening=3`、states `[o×4, t×3]`、`peak=4` |

⇒ `disconnected→targeted` 前移**仅出现在 > 窗口**（L8a/L8b/L6 gen2），≤ 窗口保持单遍交错（L7）——与 ADR 0036 `:97–101` 一致。

### 5.6 稳定性（键控随机 / 时序断言）

| 对象 | 运行 | 结果 | 日志一致性 |
| --- | --- | --- | --- |
| 新文件 9 `it` | 14:04:42–14:04:47 ×3 | `Tests 9 passed (9)` ×3 | 三份剔除时长后 `diff` 为空 |
| #478 26 `it` | 14:04:47–14:04:52 ×3 | `Tests 26 passed (26)` ×3 | 三份剔除时长后 `diff` 为空 |
| 另：根 `pnpm test` 全量 1 次（§3.5）+ 探针删除后复跑 1 次（§12）+ 16 文件 / 全包各 1 次 | — | 全绿 | — |

⇒ 合计新文件 **6 次**、#478 **4 次**连续绿，**无 flake**。`random` 在 L3/L4 取 `0.999`（退避 delay ≈ 4.995ms，5001 取样落在「超时已触发、重拨未到期」窗口），其余 `() => 0`；全部时序经 `settle`（300 microtask）/ `settleUntil`（≤3000 轮）/ `advanceMs` 虚拟时钟，零 real sleep。

---

## 6. 事件序零翻转独立复核

- 清单（`grep channel-state-changed`，`packages/ws-replication/test/*.test.ts`）= **16** 文件：15 既有（`ac3-bootstrap`、`ac4-reconcile`、`issue244-ac-red`、`issue254-ac-red`、`issue254-timeout-recovery`、`issue418-edge-session-split-structure`、`issue418-pending-window-matrix`、`issue420-session-host-round`、`issue422-listen-false`、`issue423-observer-emission-split`、`issue423-sa7-dynamic`、`issue451-gamma-observability-anchor`、`issue478-open-window`、`observer-red`、`sa4-f1-f2-f3-red`）+ 新文件 `issue479-open-window-lifecycle`。
- 运行：`vitest run <16 文件> --typecheck.enabled=false`，14:04:52–14:05:00，exit 0；原文 **` Test Files  16 passed (16)` / `      Tests  225 passed (225)`**（= 15 文件 216 + 新文件 9；逐文件 `✓ … (N tests)`：26/32/9/5/5/14/21/9/10/6/25/3/5/42/4/9）。
- **零翻转**：无任一既有金标文件红；唯一含 `disconnected>targeted` 断言的既有金标 #478 ⑥(c)（全 `disconnected`、≤ 窗口）保持绿。

---

## 7. 金标与不变量动态核对

| 项 | 命令 / 证据 | 结果 |
| --- | --- | --- |
| #478 26 it | §5.6 ×3 | 26/26 |
| real-transport | `vitest run issue243/issue287/sa7-issue170/sa7-issue171-real-transport`（14:05:00–14:05:08） | ` Test Files  4 passed (4)` / `      Tests  8 passed (8)` |
| 包全量 | `vitest run packages/ws-replication/test`（14:05:08–14:06:06，57.58s） | ` Test Files  103 passed (103)` / `      Tests  1017 passed (1017)` |
| 常量 / 缺省 | `tsx -e "import {MAX_CONCURRENT_OPEN_ADMISSIONS} … DEFAULT_REPLICATION_LIMITS … validateLimits"` | `{"MAX_CONCURRENT_OPEN_ADMISSIONS":4,"DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection":4,"DEFAULT.maxConcurrentAssembliesPerConnection":4,"locked":true,"frozen":true,"validateDefaultOk":"ok","reject0":"TypeError: maxConcurrentOpensPerConnection: maxConcurrentOpensPerConnection 必须为正有限安全整数"}` |
| `startOpen()` 唯一调用点 | `grep '\.startOpen('` in `packages/ws-replication/src` | peer 侧实际调用恰 **1** 处 `peer-connection.ts:845`（`hub-session.ts:98 created.startOpen(message)` 为 Hub 侧同名方法）；`armTimer('open')` 唯一 `peer-namespace.ts:352`；`this.state = ` 在 `peer-namespace.ts` 唯一 `:2213` |
| `pumpOpens(` 调用形态 | grep | `:157` facet（省略 `only`）、`:311` addTarget（省略）、`:800` > 窗口（省略）、`:811` ≤ 窗口（`controller`）；签名 `:837 private pumpOpens(only?: PeerNamespaceController)` |
| 冻结面零 diff | `git diff --stat c3e1408..29ba5a9 -- src/index.ts src/testing.ts 'src/hub-*.ts' packages/replication-protocol src/peer-namespace.ts src/{defaults,types,validate,plugin}.ts test/ws-replication-issue478-open-window.test.ts test/{driver,harness}.ts docs CONTEXT.md packages/ws-replication/AGENTS.md package.json pnpm-lock.yaml vitest.config.ts` | **0 行**；`git diff --name-only c3e1408..29ba5a9` = `peer-connection.ts`、新测试、10 个 `wiki/raw/*`；`git diff --check c3e1408..29ba5a9` exit 0 |

---

## 8. Changed Data Flow Verification

设计声明的唯一改变路线（SA1 §7.1 / ADR `:97`）：`onHelloAck → openActiveTargets()` 的 **≤ 窗口单遍分支**，由「投影一个 → 全 Map 泵」改为「投影一个 → `pumpOpens(controller)` 只启动当前 controller」；`pumpOpens` 候选集二元（`[only]` / 全 Map 快照），守卫、`countOpening()` 派生、`intent/state` 过滤、`startOpen()` 调用点共用同一段循环体。

| Route | Design change | Runtime driver | Observed hops（HEAD 探针 / 断言） | Expected result | Actual result | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| R1 ready 入口 → `openActiveTargets` ≤ 分支（混合 `[ns1 d, ns2 d, ns3 t, ns4 t]`、窗口 4） | 启动半步粒度 = 当前 controller | L7（`bootMixedReconnect{4,2,2}`） | ① `onHelloAck` → `openActiveTargets`（`pumpable.length=4 ≤ 4` 走 ≤ 分支）；② iter1 `ns1 setState('targeted')` ⇒ 边 `ns1 d>t` → `pumpOpens(ns1)`：`candidates=[ns1]`、`countOpening()=0<4`、`state==='targeted'` ⇒ `startOpen()` ⇒ 边 `ns1 t>o`；③ iter2 `ns2 d>t` → `ns2 t>o`；④ iter3/4 `ns3 t>o`、`ns4 t>o`（零投影）；⑤ OPEN 帧出站序 = `[ns1,ns2,ns3,ns4]` | 序列 = ADR `:97` 单遍；OPEN 序 = Map 序 | `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`；wire2 `[ns1..ns4]`；`peak=4` | ✓（还原代码上同断言红，§4） |
| R2 `pumpOpens(only)` 守卫 / 派生计数共用 | 两种形态同一段代码 | L7 + 静态 grep | `:838` 守卫首行、`:842 countOpening() >= 窗口 → return`、`:843 intent/state` 过滤、`:845 startOpen()` 在 `for (const controller of candidates)` 内 | 无第二调用点 / 无第二计数器 | `startOpen()` 调用点恰 1；`countOpening` 零 diff | ✓ |

## 9. Preserved Data Flow Verification

| Route | Preserved invariant | Runtime driver | Baseline observation（`c3e1408` 形态 = 既有金标 / #478） | Current observation（HEAD） | Verdict |
| --- | --- | --- | --- | --- | --- |
| fresh connect ≤ 窗口、全 `targeted`（⑥(a)） | 16 条 channel 边沿 / OPEN 帧字节 / kind 序逐字 | #478 26 it ×3 | 金标绿 | 26/26 ×3 | ✓ |
| ready 态 `addTarget`（触发点 2，⑥(b)/C4-1/L2） | `:311 pumpOpens()` 全 Map、新 controller 位于 Map 尾 | L2 + #478 | ns5 `targeted`、零新 OPEN；补位序 ns3→ns4→ns5 | 同 | ✓ |
| 释放补位 facet（触发点 3，`:157` 全 Map） | 离开 `opening` → `requestOpenPump` → 按 Map 序补位 | L1/L2/L5 | 释放边与补位边相邻且前者先行 | 10 边精确序 / `ns3 t>o=1` / ns3 队首 | ✓ |
| > 窗口两阶段（`:794–802` 零 hunk） | 先全部 `d>t` 再泵至窗口 | ⑩ / L6 gen2 / L8a / L8b | 登记序 | `[5×d>t, ns1 t>o, ns2 t>o]`、`[7×d>t, 4×t>o]`、`[3×d>t, 4×t>o]` | ✓ |
| ≤ 窗口全 `disconnected` 重连（⑥(c)） | 逐 controller 交错 `d>t / t>o` | #478 ⑥(c) | 金标绿 | 26/26 ×3 | ✓ |
| Hub 侧行为 / wire | 拒答帧 = ns ERROR 带 `namespaceId`；no-sink 零 wire；无新帧型 / 错误码 | L1 / L4 | — | 5×`NAMESPACE_UNAUTHORIZED`；hub→peer `[HELLO_ACK]`；`hub-*.ts`/`replication-protocol/**` 零 diff | ✓ |
| 观测面 | 无新事件型 / 字段；`channel-state-changed` 字段集不变 | L4 | 4 型 | `observerTypes` 精确 4 型；字段集 `['connectionId','from','namespaceId','side','to','type']`（断言绿） | ✓ |
| 配置键族 | 缺省 4 / `≥1` 校验 / `LIMIT_KEYS` / Hub 携带不读 / peer 不 clamp | `tsx` 运行时打印 + #478 C1/C2/⑨/O7 | — | `4 / 4 / locked / frozen / TypeError on 0`；26/26 | ✓ |
| no-sink 释放路径（ADR 决策 5） | 零 wire 应答 → 既有 `openTimeoutMs` → `failed` → `requestConnectionRecovery`；不新增超时 | L4 | — | 恰 1 `open-timeout` + 1 `namespace-recovery`；重连首 tick = 窗口 | ✓ |

## 10. State Machine Verification

| Initial state | Trigger | Expected transitions | Observed transitions | Forbidden transitions absent | Verdict |
| --- | --- | --- | --- | --- | --- |
| `targeted`（5 个，窗口 2） | Hub `authorize deny` | `t→o`（≤2 并发）→ `o→failed`，逐个补位 | `[t>o×2, o>failed, t>o, o>failed, t>o, o>failed, t>o, o>failed, o>failed]`；`peak=2` | 第 5 个 OPEN 触发 1008 / 连接 close / 二次 `t>o` / stranded `targeted` | ✓ |
| `targeted`（5 个，窗口 2） | `removeTarget(ns1)` 于 opening | `o→closing→closed`，ns3 `t→o` | `releaseNs1=[closing]`；`ns1=closed`；`ns3 t>o=1`；终态 `[closed, live×4]` | ns1 复活 / 重复释放边 | ✓ |
| `opening×2 + targeted×3` | `closePeerSide(1006)` | `o→disconnected`×2；连接 `backoff`；零新 `t→o` | `releaseNs1/2=[disconnected]`；分界后 `to:opening=0`、`from:opening=2`；`opening=0` | 失联后 opening 残留 / 收口期新 OPEN | ✓ |
| `backoff`（5 个 `disconnected`，窗口 2） | 重连 ready | 5×`d>t` → `ns1/ns2 t>o`（首 tick OPEN = 2） | `opensWire1=2`；gen2 `[5×d>t, ns1 t>o, ns2 t>o]`；`ns3 t>o=0`、`ns3 d>t=1` | 首 tick ≠ 窗口（残留 / 缩窗）/ 旧代重复边 | ✓ |
| `backoff`（混合 `[d,d,t,t]`，窗口 4） | 重连 ready | 单遍 `d>t,t>o` 交错（L7） | `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]` | `d>t` 整体前移（≤ 窗口）/ 后继者抢跑 | ✓ |
| `opening×2 + targeted×1`（no-sink） | open timer 到期 | `o→failed`（恰 1）→ 全 `disconnected` + `backoff{namespace-recovery}` → 重连首 tick `o×2 + t` | `timeouts=[ns1]`、`recovery=1`、`[HELLO, OPEN, OPEN]` | 每 target 各一 timeout / 新 wire 应答 / 新事件型 / 死锁 | ✓ |
| `targeted`（排队，窗口满） | 时间推进 4999 | 无 timer、无 failure、`pending` 与对照组相等 | `3===3 → 2===2`、`failed=0`、`ready` | 排队 target 武装 open timer | ✓ |

## 11. Error and Cleanup Flow

- **错误分类**：Hub 拒答 → `namespace-failed{remote-error}` ×5（L1）；open 超时（含 no-sink）→ `namespace-failed{open-timeout}` 恰 1 + `connection-backoff-scheduled{namespace-recovery}` 恰 1（L3/L4）；连接失联 → `opening→disconnected` 各恰 1（L6）。无伪成功、无新增错误码。
- **资源释放**：每个 opening episode 恰一次 `opening→*`（L1 `failed`、L5 `closing`、L6 `disconnected`、L3/L4 `failed`），`opening` 残留恒 0；`peakOpening` 恒 ≤ 窗口（2/4）。
- **恢复 / 重连不复活旧路径**：L5 ns1 不复活；L6 两代重放 `ns1 t>o=2`（两代各一）、`ns3 d>t=1`（无旧代重复投影）；L4 重连首 tick 恰 = 窗口（无残留 / 无缩窗）；收口期释放通知的泵全部被 `ready ∧ ¬goawayActive` 守卫吸收（分界后 `to:opening=0`）。
- **测试侧清理**：每个 `it` 在 `finally` 中 `gate.releaseAll()` + `settle()`；根 `pnpm test` 无 `Errors`（unhandled）行。
- **本阶段清理**：见 §12 / §14 #17–18。

## 12. Temporary Diagnostics

| 临时物 | 用途 | 添加 | 删除 | 删除后验证 |
| --- | --- | --- | --- | --- |
| `packages/ws-replication/test/zz-sa7-479-probe.test.ts`（672 行；helper 自新测试文件 `:28–547` 原样复制；9 个 `it` 仅 `console.log('[SA7-DATAFLOW] {step,…}')`，无断言改动、无生产改动） | 捕获 `pending()`、`peakOpening`、边沿序列、wire kind 等断言未打印的中间值 | 14:06:5x 写入；14:06:59–14:07:00 运行 `Tests 9 passed (9)`，9 条 `[SA7-DATAFLOW]` JSON（§5 原始值来源） | 14:07:1x `rm --`（`readlink -f` 校验为预期绝对路径）；`ls test \| grep -c zz-sa7` = 0 | 复跑新文件 14:07:14–14:07:16 `Tests 9 passed (9)`（结果不变）；`git diff \| grep -c SA7-DATAFLOW` = 0；untracked（排除 `wiki/raw/`）= 0 |
| `.worktrees/sa7-479-revert`（detached `29ba5a9` + 反向补丁 + 离线安装 `node_modules`） | 红灯独立复演（§4） | 13:57:2x | 14:08 `git worktree remove --force`（`readlink -f` 校验）→ `git worktree prune` → `rmdir .worktrees` | `git worktree list` 无该路径；主 worktree `git status --porcelain` 仅 Host-owned wiki |
| `/tmp/sa7-479-root/*.log`、`revert-peer-connection.patch` | 日志 / 补丁 | — | 保留（worktree 外，非交付；不进 artifactPaths） | — |

探针日志只含 route / step / 计数 / 标签序列，无 secret、无 live 对象序列化、无 Y.Doc dump、无控制流改变。

## 13. Dynamic Evidence Matrix

| Source | Requirement or risk | Driver | Expected | Actual | Evidence | Result | Suggested routing |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SA6 §7.7 / SA4 §11-1 | AC⑧ 根 `pnpm typecheck` / `pnpm test` exit 0 | `/usr/local/bin/pnpm typecheck`；`pnpm test`（PATH 修正） | 两门 exit 0 | typecheck 0（15 tsc）；test 0（493/493、6026/6026、Type Errors no errors） | §3.1 / §3.5 | pass | Controller 记录 CI 根门退出码（本会话 PATH 环境项见 §3.2–3.3） |
| SA4 §11-2 / N-1 | 终版测试文件在未修复生产上恰 L7 红、L3 绿 | revert worktree ×3 | `1 failed \| 8 passed`，仅 L7，序列差 | 一致；L3 ✓×3；0 预算耗尽 / 0 超时 | §4 | pass | — |
| SA6 §7.1（AC③） | Hub 真实拒答 → 释放 → FIFO 补位；连接 ready | L1 + 探针 | 5×`NAMESPACE_UNAUTHORIZED`、10 边序、`peak ≤2`、ready | 一致 | §5.1 | pass | — |
| SA6 §7.2（AC④） | 满窗 addTarget 立即 `targeted`、零 OPEN、`pending` 相等、FIFO 位于既有等待者之后 | L2 / L3 + 探针 | 见契约 | `3===3`、`2===2`、`ns5 t>o=0` 直至第三次释放；`openingSeq=[ns1..ns5]` | §5.2 | pass | — |
| SA6 §7.3 / §7.5（AC⑤） | removeTarget / 失联恰一次释放、无漂移、重连首 tick = 窗口 | L5 / L6 + 探针；⑩ / C3-lost 回归 | 见契约 | `release=[closing]` / `[disconnected]`；`opensWire1=2`；`peak=2` | §5.3 | pass | — |
| SA6 §7.4（no-sink） | 零 wire 应答 → 既有超时释放 → 恢复轨道；不死锁、不新增超时 | L4 + 探针 | `[HELLO_ACK]`、1 timeout + 1 recovery、首 tick 2 | 一致；4 型精确 | §5.4 | pass | — |
| Design §7.1 / ADR `:97` | ≤ 窗口混合重连单遍序（D1） | L7（+ 还原红灯） | `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]` | 一致 | §5.5 / §4 | pass | — |
| ADR `:101` / SA6 §7.6 | `d→t` 前移仅 > 窗口 | L8a / L8b / L6 gen2 | 两阶段序 | 一致 | §5.5 | pass | — |
| SA6 §7.8 / SA4 门 4 | 15 既有 `channel-state-changed` 文件零翻转 | 16 文件全量 | 全绿 | 16/16、225/225 | §6 | pass | — |
| SA6 §7.7（AC⑦） | real-transport 4/8 | 聚焦运行 | 绿 | 4/4、8/8 | §7 | pass | — |
| SA6 §9.1 | #478 26 it / 包全量 / 常量 / 唯一调用点 / 冻结面 | ×3 / 全包 / `tsx` / grep / `git diff` | 见 §7 | 一致 | §7 | pass | — |
| SA6 §12 | 稳定性无 flake | 新文件 ×3 + #478 ×3 | 全绿一致 | 一致 | §5.6 | pass | — |

## 14. Commands and Evidence（汇总）

| # | 命令（worktree 根；`V=./node_modules/.bin/vitest`，均带 `NODE_OPTIONS=--conditions=nomicore-source`） | 时间 (+08:00) | 结果 | 日志（`/tmp/sa7-479-root/`） |
| --- | --- | --- | --- | --- |
| 1 | `/usr/local/bin/pnpm typecheck` | 13:48:10–13:48:38 | exit 0（15 tsc） | `typecheck.log` |
| 2 | `/usr/local/bin/pnpm test`（首跑，默认 PATH） | 13:48:38–13:55:58 | **exit 1**；8 failed/485 passed (493)；28 failed/5998 passed (6026)；Type Errors no errors | `test.log` |
| 3 | `which -a pnpm`；`pnpm --version`；`pnpm generate --check`（PATH） | ~13:56 | 11.28.5；exit 1 版本门 | `pnpm-path-probe.err`、`gen-check-pathpnpm.err` |
| 4 | `/usr/local/bin/pnpm generate --check` | ~13:56 | exit 0 | `gen-check-pinned.out` |
| 5 | `PATH=/usr/local/bin:$PATH V run <8 CLI 文件> --typecheck.enabled=false` | 13:56:43–13:57:03 | exit 0；8/8；76/76 | `rerun-8cli-pathfix.log` |
| 6 | `PATH=/usr/local/bin:$PATH /usr/local/bin/pnpm test`（全量复跑） | 13:57:11–14:04:27 | **exit 0**；493/493；6026/6026；Type Errors no errors | `test2-pathfix.log` |
| 7 | `git worktree add --detach .worktrees/sa7-479-revert 29ba5a9`；`git apply` 反向补丁；`pnpm install --frozen-lockfile --offline` | 13:57:2x–13:57:30 | blob `1e4ec02` = c3e1408；install 646ms | `revert-peer-connection.patch`、`revert-install.log` |
| 8 | revert worktree：`V run <新文件> --typecheck.enabled=false` ×3 | 13:57:36–13:57:41 | exit 1 ×3；1 failed/8 passed；仅 L7 | `replay-red-run{1,2,3}.log` |
| 9 | HEAD：`V run <新文件>` ×3 | 14:04:42–14:04:47 | 9/9 ×3 | `head-new-run{1,2,3}.log` |
| 10 | HEAD：`V run ws-replication-issue478-open-window.test.ts` ×3 | 14:04:47–14:04:52 | 26/26 ×3 | `head-478-run{1,2,3}.log` |
| 11 | HEAD：`V run <16 个 channel-state-changed 文件>` | 14:04:52–14:05:00 | 16/16；225/225 | `head-csc16.log` |
| 12 | HEAD：`V run <4 real-transport 文件>` | 14:05:00–14:05:08 | 4/4；8/8 | `head-real-transport.log` |
| 13 | HEAD：`V run packages/ws-replication/test` | 14:05:08–14:06:06 | 103/103；1017/1017 | `head-full-package.log` |
| 14 | 探针 `zz-sa7-479-probe.test.ts` 运行 | 14:06:59–14:07:00 | 9/9；`[SA7-DATAFLOW]` ×9 | `probe-run.log` |
| 15 | 探针删除后复跑新文件 | 14:07:14–14:07:16 | 9/9 | `head-new-postprobe.log` |
| 16 | `tsx -e` 打印 `MAX_CONCURRENT_OPEN_ADMISSIONS` / `DEFAULT_REPLICATION_LIMITS` / `validateLimits` | ~14:08 | `4 / 4 / locked / frozen / ok / TypeError` | 会话输出（§7） |
| 17 | `git worktree remove --force` + `git worktree prune` + `rmdir .worktrees` | ~14:08 | list 无 sa7-479-revert | — |
| 18 | `git status --porcelain`；`git diff \| grep -c SA7-DATAFLOW`；`git ls-files --others --exclude-standard` | ~14:08 | 仅 ` M wiki/raw/task_479_dispatch.md`（+ 本报告）；0；0（排除 wiki/raw） | — |

## 15. Deviations

| # | 偏离 | 处置 |
| --- | --- | --- |
| D-1 | 根 `pnpm test` 首跑 exit 1（28 红 / 8 文件） | 未放行、未绕过：逐文件归类为 DSH 宿主 PATH 前置 pnpm 11.28.5 的版本门环境项（可复现命令 + 原始 stderr，§3.3），并以 `PATH=/usr/local/bin:$PATH` 对 8 文件与全量根门复跑 → exit 0（§3.4–3.5）。两次运行的 pnpm 根命令均为钉定 `/usr/local/bin/pnpm` 10.28.2 |
| D-2 | 使用临时探针测试文件捕获断言未打印的中间值 | Skill「动态日志协议」允许；文件只打印 `[SA7-DATAFLOW]`，已删除并复跑、`git diff` 零残留（§12）；不进 artifactPaths |
| D-3 | 红灯复演用 `git worktree add --detach 29ba5a9` + 反向补丁 `git diff 29ba5a9 c3e1408 -- peer-connection.ts`（含注释回退） | 功能行恰为派发要求的三处（§4.1 diff 原文），文件与 `c3e1408` 逐字节相同；测试文件保持 HEAD 终版 |
| D-4 | Skill 固定输出名 `task_<slug>_sa7_report.md` vs 派发唯一产出 `task_479_sa7_final_verification.md` | 按派发：仅写本文件 |
| D-5 | 启动时工作树已有 ` M wiki/raw/task_479_dispatch.md`（Controller 第 9 行派发记录） | Host-owned，未触碰；卫生项按「除 Host-owned wiki 外干净」判定 |

## 16. 残余风险

| ID | 风险 | 性质 | 处置 |
| --- | --- | --- | --- |
| R1 | **CI 根门退出码未在本会话取得**：本机默认 PATH 下 8 个 CLI 子进程测试文件必红（宿主 pnpm 11.28.5 版本门），仅 `PATH` 修正后 exit 0 | 环境（非 #479、非 ws-replication） | Controller 在 PR 记录 CI（pnpm@10.28.2 可解析为 `pnpm`）根门退出码；SA7 不宣称 CI 已绿 |
| R2 | L3 `pending()` 取样值 3→2（两组同步） | 已解释：一次性 `armResetCheck` 500ms timer（`peer-connection.ts:1242–1248`）在 4999 前触发且不重武装；断言为 A/B 相等而非绝对值 | 无需处置 |
| R3 | L1 精确 10 边串、L4 精确 4 型集为测试侧强冻结（SA8 R2） | 未来经批准的观测发射 / 微任务交错变更会翻转它们 | 届时随变更同步更新并在 PR 注明（L1 退化只允许契约 §7.1 的序关系断言） |
| R4 | O-1 家族（observer 重入 `addTarget` 时嵌套全 Map 泵先启动后继者）、N1（no-sink 队头 + 整连接恢复尾部饥饿）、N2（mode-1 OPEN_OK 后无 open timer 的槽位占用） | 既有 HEAD 风险，本票零改动、未放大 | 另票（设计 §18.2 R6–R8） |
| R5 | real-transport 族不覆盖 ≥5 target 窗口的真实网络时序 | AC⑦ 只要求回归门（8/8 绿） | follow-up 观察 |
| R6 | 首跑 / 复跑两份根门日志均在 `/tmp/sa7-479-root/`（worktree 外） | 非交付；关键判定行已抄录于 §3 | 保留供 Controller 复核 |

## 17. Verdict

**approve**。

- 设计声明改变的数据流（≤ 窗口混合 d/t 重连的投影/启动交错）按设计变化：L7 在 HEAD 绿、在还原代码上 3/3 红于纯序列差（独立复演，不依赖 SA3 报告）。
- 设计声明保持的数据流全部不变：#478 26/26 ×3、`channel-state-changed` 16 文件 225/225 零翻转、real-transport 8/8、包全量 103/1017、根 `pnpm test` 6026/6026（含 `Type Errors: no errors`）；Hub 侧 / wire / 导出面 / 配置键 / 常量零 diff。
- 状态机：每 opening episode 恰一次释放、`peakOpening` ≤ 窗口、失联后 `opening=0` 且零新 opening、重连首 tick OPEN 恰 = 窗口、no-sink 走既有超时 + 恢复轨道；禁止转换（越窗 / 重复释放 / 复活 / 新事件型 / 1008）未出现。
- 错误与清理：拒答 / 超时 / 失联 / removeTarget 四类出口均到达 quiescence；临时探针与一次性 worktree 已清理并有删除后复跑证据。
- AC⑧ 根门在钉定 pnpm 10.28.2 下 exit 0；首跑 28 红逐条为环境项（§3），CI 退出码由 Controller 记录（§16 R1）。
