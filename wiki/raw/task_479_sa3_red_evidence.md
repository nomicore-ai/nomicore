# Issue #479 SA3 红灯证据 — L7 D1 红线在未修复生产代码上的原始输出

- dispatch：`sa-7c73476e-0f8d-42cd-a5c5-e3b91a74d782`（mabf-sa3，phase implementation，iteration 0）
- worktree：`/home/wangjian/nomicore-fix-issue-479`，分支 `mabf/issue-479`，HEAD `c3e1408`
- 被测交付测试（唯一新文件）：`packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts`（9 个 `it`：L1、L2、L3、L4、L5、L6、L7、L8a、L8b）
- 红灯运行时的生产代码状态：**零改动**（`git status --porcelain` 仅本新测试文件 + Host-owned `wiki/raw/*` untracked；`git diff` 为空）。修复是在红灯证据采集完成后才落盘的（见 `task_479_sa3_implementation_notes.md`）。
- 运行命令（全部包级、不经 pnpm、零版本门）：

```bash
NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run \
  packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts \
  --typecheck.enabled=false
```

- 运行日志：`/tmp/task479-red-run1.log` … `/tmp/task479-red-run5.log`（worktree 外临时物，不构成交付；关键原文已抄录于本文件）。

---

## 1. 结论

1. **有效红灯运行 = RUN3 / RUN4 / RUN5**：三次连续运行结果完全一致 —— `Tests 1 failed | 8 passed (9)`，**恰 L7 红**，L1–L6、L8a/L8b 全绿。
2. 红灯签名与 SA6 §17.2 / 设计 §8.7「唯一可接受签名」逐字同形：实际序 =
   `[ns1 d>t, ns1 t>o, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o]`，期望序 =
   `[ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]`（纯顺序差；states 全部 `opening`、`settleUntil` 无预算耗尽、wire 数正确 ⇒ 红因 = D1 序列差，不是 fixture/超时/入口）。
3. **L3 在三次有效红灯运行中均绿**（含 `advanceMs` 的 4999 / 5001 数值窗口与 `pending(B)===pending(A)` 主判别）——设计 §9 步骤 3 的 F-1 验收项成立。
4. RUN1 / RUN2 为**测试侧夹具缺陷**的修正过程（未改断言语义、未改生产代码）；其失败不计入红灯证据，已如实登记于 §4。

---

## 2. 9 个 it 在未修复代码上的逐项结果（RUN3/4/5 一致）

| # | `it` | 未修复代码结果 | 说明 |
| --- | --- | --- | --- |
| L1 | Hub 真实拒答（ns ERROR）释放槽位，FIFO 补位 | ✅ 绿 | 5 > 窗口 2 ⇒ 走 `> 窗口` 两阶段分支（D1 面之外）；释放补位走 facet 全 Map 泵（未改） |
| L2 | 满窗 addTarget 排在既有等待者之后（FIFO 位置） | ✅ 绿 | 4 > 窗口 2 ⇒ 两阶段；`addTarget` 触发点全 Map 泵（未改） |
| L3 | 排队期不武装 open timer | ✅ 绿 | A 走 ≤ 分支但全 `targeted`（无混合 d/t，顺序不变）；B 走 > 窗口两阶段；断言集合/阈值/取样点均不依赖 D1 修复 |
| L4 | no-sink 零应答 → 既有 open 超时释放 → 恢复轨道 | ✅ 绿 | 3 > 窗口 2 ⇒ 两阶段 |
| L5 | removeTarget 于 opening 期恰一次释放 | ✅ 绿 | 5 > 窗口 2 ⇒ 两阶段；释放补位走 facet（未改） |
| L6 | 连接失联恰一次释放 + 重连空窗 | ✅ 绿 | 两代首 tick 均 5 > 窗口 2 ⇒ 两阶段；失联投影走 `setState` 释放单点（未改） |
| **L7** | **≤ 窗口混合 `disconnected + targeted` 重连序（D1 红线）** | ❌ **红** | **唯一红**：4 = 窗口 4 ⇒ 单遍分支 + 每轮全 Map 泵 ⇒ 已 `targeted` 的 ns3/ns4 抢在尚未投影的 ns2 之前 opening |
| L8a | > 窗口、全 disconnected 登记序 | ✅ 绿 | 7 > 窗口 4 ⇒ 两阶段（分支未改） |
| L8b | > 窗口、混合 d/t 登记序 | ✅ 绿 | 7 > 窗口 4 ⇒ 两阶段（分支未改） |

通用结果行（RUN3/4/5 逐字相同）：

```text
 Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
```

---

## 3. L7 失败断言原文（RUN5，`/tmp/task479-red-run5.log`）

```text
 FAIL  packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts > issue #479 L7：≤ 窗口混合 disconnected+targeted 重连序 = HEAD / ADR 0036 修订段序 > L7（D1 红线）：修复前红于序列差；修复后 = [ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]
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

 ❯ packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts:1204:9
    1202|         sequence,
    1203|         `L7 D1 红线：≤ 窗口混合重连序｜${statesLabel(run, ids, labelOf)}｜edges=[$…
    1204|       ).toEqual([
       |         ^
    1205|         'ns1:disconnected>targeted',
    1206|         'ns1:targeted>opening',

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
```

对照判定：

- 实际 6 项 = SA6 §17.2 探针 P1 在 HEAD 上的 6 项前缀同形（`…, ns3 t>o, ns4 t>o, ns2 d>t, ns2 t>o`）；
- 期望 6 项 = 基线 `d75bfff` / ADR 0036 修订段 `:97`「投影一个、启动一个」单遍序；
- `states=[ns1:opening, ns2:opening, ns3:opening, ns4:opening]`（4 个全部 in-flight、峰值 4）⇒ 无越窗/无 1008/无状态错误，红因仅为**跨 controller 的相对顺序**（D1）；
- `settleUntil` 未耗尽（否则会抛 `settleUntil 预算耗尽`），wire2 建立、gate 冻结仍为 6 条边 ⇒ 非 fixture / 非超时 / 非入口。

---

## 4. 连续 3 次稳定性证据（有效红灯运行 RUN3/4/5）

| 运行 | 命令 | 耗时 | 结果 | 失败集合 |
| --- | --- | --- | --- | --- |
| RUN3 | 同上（未修复 HEAD，9 it 全量） | 1.30s（tests 196ms） | `Tests 1 failed \| 8 passed (9)` | **仅 L7** |
| RUN4 | 同上 | 1.31s（tests 195ms） | `Tests 1 failed \| 8 passed (9)` | **仅 L7** |
| RUN5 | 同上 | 1.31s（tests 194ms） | `Tests 1 failed \| 8 passed (9)` | **仅 L7** |

三次 L7 失败消息逐字相同（`edges=` 实际序相同、states 相同）；三次 L1–L6、L8a/L8b 全部 ✓。

### 4.1 有效红灯采集前的测试侧缺陷修正（如实登记；未改断言语义 / 未改生产）

| 运行 | 失败集合 | 归类 | 处置 |
| --- | --- | --- | --- |
| RUN1 | L6、L7、L8a、L8b（4 failed） | **测试侧夹具缺陷**：① L6 的 `edges` 快照在重连前采集，断言 4 读取旧快照；② L8a/L8b 单次 `gate.releaseAll()` 只结算**当前挂起**的 4 个 OPEN，> 窗口场景下后续补位（ns5..ns7）的 `registry.open` 在同一次调用之后才入队 ⇒ 永久挂起（`settleUntil` 预算耗尽） | 只改测试：L6 在重连后重算全量边列表；L8a/L8b 改为 `gate.disarm(); gate.releaseAll();`（= 放行全部，含后续补位）。断言集合/阈值/语义不变 |
| RUN2 | L6、L7（2 failed） | **设计 §8.6 断言 4 的内部矛盾（测试侧）**：设计写 `edgeCount(ns3,'targeted','opening') === 1`，但同一设计 §8.6 断言 3 已要求第二代首 tick `states=[opening,opening,targeted,targeted,targeted]` 且 `openingEdgesOf(gen2) === [ns1, ns2]`（窗口 2），即 ns3 两代都从未 opening；SA6 §7.5 亦明示「新一代每 target `t→o` 恰 1（ns1/ns2），无旧代重复边」 | 只改测试：按 SA6 §7.5 与设计 §9「任一其它红灯 = 测试缺陷，改测试不改生产」收口为 `ns3 t>o === 0` + `ns3 d>t === 1`（保「无旧代重复投影」敏感性）。生产代码零改动 |
| RUN3/4/5 | 仅 L7 | **生产缺陷 D1**（唯一有效红灯） | 采集证据后按设计 §7.1 落最小修复 |

> 原始日志：`/tmp/task479-red-run1.log`（4 failed）、`/tmp/task479-red-run2.log`（2 failed）、`/tmp/task479-red-run3|4|5.log`（各 1 failed = L7）。

---

## 5. 「L1–L6、L8a/L8b 为何现状绿」的判定依据

判定口径 = 修复前生产代码的**分支可达性**（不是「断言写松」）：

| 用例 | 场景可泵 target 数 vs 窗口 | 命中的生产分支 | 与 D1 的关系 |
| --- | --- | --- | --- |
| L1 | 5 vs 2 → `pumpable.length > window` | `openActiveTargets` > 窗口两阶段（`peer-connection.ts:794–801`，本票零改动） | D1 只存在于 ≤ 窗口单遍分支；5 个 OPEN 全部被拒（`authorize:{deny:['*']}`），首 tick 两阶段后由释放 facet 全 Map 泵逐个补位 |
| L2 | 4 vs 2 → > 窗口 | 同上（`addTarget` 触发点 `:311` 全 Map 泵零改动） | ns5 在窗口满时 `targeted`；释放后由 release facet 全 Map 泵按 Map 序补位（补位本就必须扫整张队列） |
| L3 | A: 2 vs 2 → ≤ 窗口；B: 5 vs 2 → > 窗口 | A 走单遍分支，但 A 的 2 个 controller **全为 `targeted`**（fresh connect，无 `disconnected` 混合）⇒ 修复前后边沿序列相同（仅 `ns1 t>o, ns2 t>o`）；B 走两阶段 | D1 触发条件 = 「≤ 窗口 **且** 集合同时含 `disconnected\|failed` 与 `targeted`」；L3 两个夹具都不满足。另：L3 的断言（`pending()` 相等、4999 零 failure、5001 恰 1 timeout）不依赖跨 controller 顺序 |
| L4 | 3 vs 2 → > 窗口（两代均然） | 两阶段 + open timer 超时释放 + #254 恢复轨道（零改动） | no-sink 零应答路径与 D1 无交集；重连首 tick 仍两阶段 |
| L5 | 5 vs 2 → > 窗口 | 两阶段；`removeTarget` 释放单点 `setState` + facet 全 Map 泵（零改动） | 释放补位不经 ≤ 窗口单遍分支 |
| L6 | 两代 5 vs 2 → > 窗口 | 两阶段；失联投影 `onConnectionLost`（零改动） | 第二代 5 个 `disconnected` > 窗口 2 ⇒ 两阶段；D1 的混合场景（`disconnected` + `targeted` 且总数 ≤ 窗口）不出现 |
| L8a | 7 vs 4 → > 窗口 | 两阶段 | ADR `:101` 登记序仅适用 > 窗口；本票零改动 |
| L8b | 7 vs 4 → > 窗口（3 个 disconnected + 4 个 backoff 期 `targeted`） | 两阶段 | 虽是混合 d/t，但 7 > 4 ⇒ 两阶段，与 D1（≤ 窗口）无交集 |

补充结构依据（SA8 门禁 §3.2 的同一矩阵，本次运行实测复核）：

- 全 `targeted`（fresh connect）与全 `disconnected`（≤ 窗口重连）场景，修复前后边沿序列相同（前者首轮全 Map 泵一次开满 = 逐个泵，后者原全 Map 泵本就只命中当前 controller）；
- > 窗口两阶段分支、`addTarget` 触发点、释放 facet 三处调用 `pumpOpens()`（省略 `only`）在修复中零改动；
- 因此不满足「≤ 窗口 **且** 混合 d/t」的 8 个用例在修复前均为绿，唯一红点必然是 L7。

---

## 6. 红灯阶段的边界证明

- 红灯采集期间生产代码零改动：`git diff -- packages/ws-replication/src/peer-connection.ts` 为空；`git status --porcelain` 仅 `?? packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts` + Host-owned `?? wiki/raw/*`。
- 测试纪律复核（新文件）：零 `skip/only/todo`、零 `vi.mock`、零 `readFileSync`/源码 grep、零 `process.env`、零 real sleep；只用既有 driver 缝（`boot` / `createHub` / `wrapHubRegistry` / `limits` / `peerObserver` / `random` / `backoff` / `advanceMs` / `settle` / `settleUntil`）；零新导出 / 零新 fixture 文件 / 零新生产缝。
- 红灯 → 修复 → 9/9 绿的转绿证据见 `wiki/raw/task_479_sa3_implementation_notes.md` §3。
