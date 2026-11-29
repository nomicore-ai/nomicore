# Issue #478 SA4 实现审查 — Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`（implementation-review，iteration 0）

- 评审者：SA4（Red Team，reviewGroup `rg-478-impl-iter0` 成员 A，dispatch `sa-6a15ee8d-71ec-43c6-812a-a13ef951810b`）
- 评审对象：worktree `/home/wangjian/nomicore-fix-issue-478` 的**未提交改动**（HEAD `d75bfff`；`git status` 13 个 M + 1 个新测试文件）
- 审查方式：只读静态审查（read/grep/`git diff`/`git diff --check`/源码与测试逐行对照；读取 SA3 留在 `/tmp/sa3-478-*.log` 的原始红/绿日志核对时间线与内容）。未运行测试、未启动服务、未改任何实现/测试/设计文件。
- 结论：**approve**（0 BLOCKER / 0 MAJOR；4 项 MINOR + 若干非阻塞观察）

---

## 1. Reviewed inputs

| 输入 | 状态 | 用途 |
| --- | --- | --- |
| `wiki/raw/task_issue-478.md` | 已读 | Owner 要求（14 checkbox，0 评论） |
| `wiki/raw/task_478_sa6_acceptance_contract.md` | 已读（651 行） | 验收契约 C1–C14、O1–O11 |
| `wiki/raw/task_478_sa1_design.md` | 已读（613 行） | 批准设计（O1 hybrid、D1–D4、§13 ALLOW/DENY、§14 测试设计） |
| `wiki/raw/task_478_sa2_review.md` | 已读（248 行） | M1–M9 强制吸收项、N1–N5、SM/ER 攻击表 |
| `wiki/raw/task_478_sa8_conflict_gate.md` | 已读（159 行） | clear；R1/R2（ADR 0036 修订段） |
| `wiki/raw/task_478_sa3_red_evidence.md` / `task_478_sa3_implementation_notes.md` | 已读 | 红灯/金标/门证据、偏离登记 D1–D6 |
| `git diff`（13 文件）+ 新测试文件（1600 行） | 已读 | 评审主体 |
| `docs/adr/0036-peer-open-in-flight-window.md`、`docs/protocols/instance-replication-v1.md`、`packages/ws-replication/AGENTS.md` | 已读 | 规范落点核对 |
| 源码旁证：`hub-edge-host.ts`、`hub-namespace.ts`、`plugin.ts`、`test/driver.ts`、`vitest.config.ts`、`.github/workflows/ci.yml`、`package.json` | 已读相关段 | 不变面 / 缝 / 门核对 |
| `/tmp/sa3-478-red-case10.log`、`-red-all.log`、`-green-all.log`、`-green-final.log`、`-package-final.log`（只读） | 已读 | 红灯证据真实性（mtime vs 源码 mtime） |

---

## 2. Verdict

**`approve`**。实现忠实落实批准设计（含 SA8 裁定的 ADR 0036 修订段）与 Issue 14 项 checkbox；机制（派生在途 / `pumpOpens()` 唯一门 / `setState` 释放单点 / 三触发点 / 守卫 / FIFO）、O1 hybrid、配置键纪律、不变面、金标维护、文档同步均经源码逐行核实成立；新测试 26 例全部为外部行为断言，红灯证据经原始日志与文件 mtime 交叉核对为**先于实现**采集、非事后填充。无 BLOCKER / MAJOR。

MINOR（不阻断）：F1 `> 窗口`两阶段 `disconnected→targeted` 前移序未被测试锁定（SA2 N-建议）；F2 设计文件未按 SA2/SA8 要求原位吸收（§7.5 伪代码仍为会双发 OPEN 的字面形；§7.1 降级路径未按 R1 删除）；F3 红灯采集于测试文件的 11:40 版本，最终文件（11:46:40）中 C3-ERROR 由 ns4 改 ns3 后未重采红灯（断言未弱化，已核对）；F4 ⑨-b 仅断言 `TypeError` 型别、未锚消息。

---

## 3. 上游要求落实

| Requirement or finding | Implementation evidence | Assessment |
| --- | --- | --- |
| Issue #1 新键按 limits 键族纪律（成员/缺省 4/TypeError/白名单/Hub 携带不读/不 clamp） | `types.ts:58–66`（必填 `readonly … number; // 4`，doc 含「仅 peer 侧生效 / Hub 携带不读 / 零 clamp / 超上界 ⇒ 1008」）；`defaults.ts:35–36`（`Object.freeze` 内）；`validate.ts:159–160`（`positiveSafeInteger`）；`plugin.ts:181`（`LIMIT_KEYS` 末尾 append）；peer 侧无 `Math.min`/clamp；Hub 侧零改动 | ✅ |
| Issue #2 结构守卫 缺省 ≤ `MAX_CONCURRENT_OPEN_ADMISSIONS` | 测试 `:946–953`（深 import `../src/hub-edge-host.js`，`toBe(4)` 自检 + `toBeLessThanOrEqual`）；`hub-edge-host.ts:211` 未动 | ✅ |
| Issue #3 在途派生 / 门控 `startOpen()` / `from==='opening'` facet / 7 出口恰一次 | `peer-connection.ts:836–842` `countOpening()`（遍历 `state==='opening'`，无计数器）；`startOpen()` 调用点全仓唯一 `peer-connection.ts:831`；`peer-namespace.ts:2230` `if (from === 'opening') this.host.requestOpenPump()`；facet `:83–88`（不进 `src/index.ts`） | ✅（§4、§8 详证） |
| Issue #4 FIFO 泵 / 三触发点 / 守卫 / 离开 ready 无显式清零 | Map 插入序快照 `:827`；触发点 1 `onHelloAck :535 → openActiveTargets :783–810`、2 `addTarget :308–311`、3 `setState :2230`；守卫 `:826`；无清零代码（派生随 `disconnected` 投影归零） | ✅；「先把全部…再泵」在 ≤ 窗口被 O1 收窄——已由 ADR 0036 修订段 `:93–103` 登记（SA8 R1/R2） |
| Issue #5 用例 ⑩ 改前必红 / 改后必绿 | 测试 `:312–443`（重连形态 + 首次 burst 变体）；红灯 `/tmp/sa3-478-red-all.log`（11:40，源码首改 11:40:59）五面 = blocked / `{1008,'protocol-error'}` / `CONNECTION_POLICY_VIOLATION` / 7×OPEN / 7×disconnected；绿灯 `-green-final.log`、`-package-final.log` | ✅ |
| Issue #6 用例 ①（10 target，opening ≤4，其余 targeted，同 tick OPEN ≤4） | 测试 `:449–524` | ✅ |
| Issue #7 用例 ②（逐个放行按 addTarget 序泵） | 测试 `:530–604`（`t→o` 序列 = ns1..ns10 各一次、`peakOpening ≤ 4`、ns(i+4) 补位） | ✅ |
| Issue #8 用例 ⑥（≤4 逐字不变） | 测试 `:613–676` 金标 + `:679–798`（(a) fresh / (b) ready 态 add / (c) ≤4 重连首 8 条交错序）；金标采集于改前（`-red-case10.log` 11:38 绿） | ✅ |
| Issue #9 用例 ⑧（设 2 → 恰 2；设 10 → 10 全 opening） | 测试 `:804–872`，`boot` 不传 `createHub` ⇒ 缺省 listen 单体 Hub（O3） | ✅ |
| Issue #10 用例 ⑨（TypeError；插件路径） | 测试 `:937–1027`（⑨-a/b/c）+ C1-4 `:1029–1043` | ✅ |
| Issue #11 观测面零变化 | `src/index.ts`、`src/testing.ts`、`observer.ts`、`types.ts` 事件/错误码面零 diff；测试 C11 `:1520–1599` | ✅ |
| Issue #12 协议文档同步 | 协议 `:178`（§7.1）、`:587–589`（§17 独立条目）、`:613`（校验块）、`:1146`（§24.5）；hunk 头 `@@ -175 / -582 / -604 / -1136` 均不在 §15.1(469–520)/§16(530–548)；AGENTS.md `:15` | ✅ |
| Issue #13 测试纪律 | 零 `skip/only/todo`、零 `vi.mock`、零 `readFileSync`（grep 零匹配）；唯一源码引用 = 导出常量深 import；`vi.fn()` 仅用于 `provideNomicoreRegistry` 宿主缝桩（issue299 先例） | ✅ |
| Issue #14 包 typecheck + 包内全量 + `git diff --check` | SA3 V3/V4（`tsc -p` exit 0；102 文件/1008 用例，`-package-final.log` 11:57 晚于全部源码 mtime）；`git diff --check` 本评审复跑 exit 0 | ✅（root 门见 §11） |
| SA2 M1–M9 | M1 泵 doc `:812–824`（嵌套泵措辞 + 派生/快照不变量）；M2 `:1238–1252`（不 await removeTarget）；M3 `bootWindowed :1056–1083` 钉 `random/backoff`，timeout 行 `:1181–1189`；M4 协议 `:178` 状态级词汇；M5 `:587–589` 独立于分块列表；M6 实现说明 §3 核实（仓内无全量字面量）；M7 说明 §7 V7/V8 如实登记；M8 ADR `:95–101` 引用 Issue ⑥；M9 金标 `:613–676` 改前冻结 | ✅（M1 可选用例未加——M1 自身为可选） |
| SA8 R1/R2（ADR 0036 修订段） | `docs/adr/0036-…:93–103` append-only；R2(a)「两分支均保持现状投影语义不变」`:99`；R2(b) 显式写明 ⑥ 硬门 vs 事件序登记的内部不相容、以 ⑥ 为准 `:101`；R2(c) 日期 `:95` | ✅ |

---

## 4. 设计落实审查（含 dispatch 项 1/2 逐项判定）

| Design decision | Implementation location | Assessment | Finding |
| --- | --- | --- | --- |
| **D-派生**：在途 = `state==='opening'` 数，无独立计数器 | `peer-connection.ts:836–842`；全 `src/` 无 `openInFlight`/`inFlightOpen` 类字段（grep） | ✅ 真派生；`this.state` 唯一写点 `peer-namespace.ts:2213`（全 `src/` `.state =` 直赋仅 hub-edge/round-engine/hub-namespace 自身，不涉 peer controller） | — |
| **D-唯一门**：`pumpOpens()` 是 `startOpen()` 唯一调用点 | 全仓 `*.ts` grep `startOpen\b`：peer 侧调用点仅 `peer-connection.ts:831`；定义 `peer-namespace.ts:348`；`hub-namespace.ts:358` 为 Hub 通道同名方法（无关）；`onConnectionReady` 已删除（`packages/` 内零引用，注释 `:2031` 已去引用） | ✅ 死代码删除彻底 | — |
| **D-守卫** `connState==='ready' && !goawayActive` | `:826` | ✅ 与 `openActiveTargets :784` 的 `goawayActive` 早退叠加 | — |
| **D-FIFO** = Map 插入序 | `:827` `[...this.controllers.values()]` 快照；`controllers.set` 仅 `:307`（新 controller），无 delete/重插 | ✅ | — |
| **D-每轮重新派生（TOCTOU）** | `:828` 每次迭代 `countOpening()`；检查与 `startOpen()` 之间零 await；嵌套泵（observer → `addTarget/removeTarget/stop`）改变状态后下一轮重新派生 | ✅ | — |
| **D-释放单点** `setState` `from==='opening'`，写态 → observer → notify | `peer-namespace.ts:2210–2231`（`:2213` 写态 → `:2215–2224` observer → `:2230` notify）；不受 `observerOn` 门控 | ✅ O2 顺序成立 | — |
| **D-恰一次** | 同态早退 `:2211` + 唯一写点 ⇒ 一次 `opening` episode 恰一次 `from==='opening'` | ✅ | — |
| **D-7 出口覆盖**（结构性，全部经 `setState`） | OPEN_OK：`onOpenOk :444`（mode 0 → `bootstrapping`）/ `:475`（mode 1 → `reconciling`，经 `openSessionAndStartRound`）；ns ERROR：`onErrorFrame :1134` → `finalize :1990`；open 超时：`onTimerFired :2404` → `finalize :1990`；removeTarget：`removeTarget :1173`（→ `closing`）/`:1187`（CLOSE 未上线 → `closed`）；连接失联：`onConnectionLost :1274`；GOAWAY 静默：`onConnectionQuiesce :1293`；fatal：`onConnectionFatal :1304`（经 Quiesce）；stop：`onConnectionStopped :1323`；另覆盖 `onCloseRequest :1052`、`onIdentityChanged :1111`、本地 open 失败 `finalize('failed','open-failed'|'replication-disabled')` | ✅ 7 出口 + 附加出口均恰一次 | — |
| **D-泵重入（M1）良性** | 推演：外层泵迭代 i 调 `startOpen()` → `setState('opening')` → observer → `removeTarget(该 ns)` → `closing` → notify → 嵌套泵（count 重派生 = 0）→ 从 Map 头启动下一 `targeted`（不可能重复启动已 `opening` 者，`:829` 过滤）→ 返回外层 `armTimer('open')`（作用于 closing 控制器——HEAD 既有隐患，SA2 SM-4/N5）→ 外层下一轮重派生 count 后继续/退出。窗口不变量：每轮 `countOpening()` 严格 < limit 才 `startOpen`，`startOpen` 同步前缀必使 count +1 ⇒ 峰值 ≤ limit。递归深度受 limit/队列长度有界 | ✅ 良性；措辞已按 M1 修正 | — |
| **D-排队不烧 timer** | `armTimer('open')` 仅在 `startOpen :352`；排队者不进 `startOpen` | ✅（C3-timeout 恰 1 事件侧证） | — |
| **O1 hybrid 判定输入** | `openActiveTargets :785–791` 一次快照 `pumpable` = `active ∧ state ∈ {targeted, disconnected, failed}`；`:792` `pumpable.length > limits.maxConcurrentOpensPerConnection` 分支；同一同步段、零 await ⇒ 无 TOCTOU | ✅ 与 SA2 判定 1 一致（比契约 `activeCount` 更精确） | — |
| **O1 ≤ 窗口 = HEAD 单遍**（fresh / ready add / 重连） | `:801–809`：逐 controller「投影（仅 `disconnected|failed`）→ 泵」。等价性：投影后泵从 Map 头扫描，`c_i` 之前的活跃 `targeted` 必已处理为 `opening`（被 `:829` 跳过），`count = i−1 < |pumpable| ≤ window` ⇒ 必命中 `c_i`；事件序 `c_i d→t, c_i t→o` 逐 controller 交错 = HEAD `:767–776`。fresh connect（全 `targeted`）：首轮泵即按序开窗，后续迭代因 D1 修正不再把已 `opening` 者投影回 `targeted`。ready 态 `addTarget`：`:308–311` 泵从 Map 头扫，前序皆非 `targeted`（不变量：ready 态存在 queued `targeted` ⟹ count == window）⇒ 新 controller 同步 `t→o` + 恰 1 OPEN = HEAD `:305–306` | ✅ 三路径逐字（⑥(a)(b)(c) 硬断言绿；改前亦绿） | — |
| **O1 > 窗口 = ADR 两阶段** | `:793–799` 先把 `pumpable` 中 `disconnected|failed` 全部投影 `targeted`，再 `pumpOpens()` 一次 | ✅ | F1（MINOR：测试未锁定 `d→t` 前移序） |
| **D1 偏离（≤ 窗口投影条件写 `state∈{disconnected,failed}` 而非设计伪码 `state!=='targeted'`）** | `:805`。设计 §7.5 伪码在 fresh connect（`pumpable` 全 `targeted`、首轮泵已开窗）下会把已 `opening` 者投影回 `targeted` → 重复 OPEN；实现按语义合同收窄，HEAD 顺序逐字保持 | ✅ 偏离成立且必要；已登记（SA3 说明 §5 D1） | F2（设计文本未同步） |
| **D2 偏离（C3-ERROR 断言 ns3 而非契约 §5.3 的 ns4）** | 测试 `:1157–1167`。窗口 2、ns1 仍 `opening` ⇒ FIFO 队首 = ns3；契约该行与其自身 FIFO 语义矛盾 | ✅ 按规范语义，不弱化 | — |
| **D3 偏离（⑩ 重连形态分批建立 7 live 前置）** | 测试 `:324–343`：改前 HEAD 7 个一次性 addTarget 首连即 1008，无法到达「重连」前置；分批后红灯落在重连 burst 入口 | ✅ 合理；红灯五面与契约 §5.5 一致 | — |
| **D4 偏离（C3-GOAWAY / C3-stop 用 listen 拓扑）** | `:1305`、`:1360`：控制段改前改后皆绿 | ✅ | — |
| **D5/D6** | ⑧-N=2 改前红按 SA6 契约（非 dispatch 括注）；docs 改动均在 ALLOW | ✅ | — |

---

## 5. 架构一致性与惯例

### 责任归属

| Behavior | Expected owner | Actual location | Assessment |
| --- | --- | --- | --- |
| 在途计数 / FIFO 队列 / 泵 | 连接层（持有 controller Map 与连接态） | `PeerConnectionImpl.pumpOpens/countOpening` | ✅ 未复制 controller 状态机 |
| 释放通知 | controller `setState` 单点（事实所有者） | `peer-namespace.ts:2230` | ✅ 不新增第二事实源 |
| 门控 | `startOpen()` 调用点收口 | 泵唯一调用 `:831` | ✅ |
| 配置键 | `limits` 键族 | `types/defaults/validate/plugin` | ✅ 与 #243/#244/#295 五键同款 |

### 相似能力对照

| Similar capability | Existing implementation | Actual implementation | Consistent or divergent | Reason |
| --- | --- | --- | --- | --- |
| Hub 侧 OPEN 准入上界 | `MAX_CONCURRENT_OPEN_ADMISSIONS` + `pendingOpenCount` 计数器（`hub-edge-host.ts:211/:289/:315`） | peer 侧派生计数 + 可配置键 | 一致（ADR 决策 3 显式否决计数器；Hub 不改） | 两端语义不同 |
| 同族连接级并发键（#244） | 必填成员 + DEFAULT + `positiveSafeInteger` + `LIMIT_KEYS` + 金标补键 | 同款 | 一致 | 键族先例 |
| controller→连接层内部 facet（#254） | `PeerNamespaceHost.requestConnectionRecovery`（`:82`） | `requestOpenPump`（`:88`）同体例、同实现者 `peer-connection.ts:157` | 一致 | 既有内部通知面形态 |

### 单一事实源

| Fact | Authoritative source | Derived state | Drift risk |
| --- | --- | --- | --- |
| 在途数 | controller `state` | `countOpening()` 每轮派生 | 无计数器漂移面；`state` 仍为公共可变字段（SA2 N5，本票不动） |
| 队列序 | `controllers` Map 插入序 | 泵扫描 | 无（无 delete/重插） |
| 连接态 / GOAWAY | `connStateValue` / `goawayActive` | 泵守卫 | 无 |

### 生命周期对称性

| Start or acquire | Stop or release | Failure recovery | Assessment |
| --- | --- | --- | --- |
| `startOpen()` 占槽（+ open timer） | 任一 `setState` 离开 `opening`（7+ 出口结构性覆盖） | 连接收口投影归零；下次 ready 从空窗起步；open-timeout 走 #254 恢复轨道 | ✅ 对称 |
| queued `targeted`（零 timer/零 lease） | `removeTarget(targeted)` 本地 `closed`（`from≠opening` 不通知、槽位不变）；收口投影 `disconnected` | 重连按 Map 序重排 | ✅ |

### 平行机制检查

| Candidate duplicate | Existing path | Actual path | Disposition |
| --- | --- | --- | --- |
| 独立 `openInFlight` 计数器 | 派生计数 | 无 | ✅ 已否决 |
| 第二套 `startOpen` 入口 | `onConnectionReady` 死代码 | 删除 | ✅ |
| 新测试缝 | `wrapHubRegistry`/`createHub`/`injectHub`/`advanceMs` | 文件内闭包 gate/recorder/edgeShim；`src/` 零新导出 | ✅ 零新缝 |
| 旁路收口清零逻辑 | 派生随投影归零 | 无显式清零 | ✅ |

---

## 6. 文件范围审查

| Changed path | ALLOW entry | Purpose | Assessment |
| --- | --- | --- | --- |
| `packages/ws-replication/src/types.ts` | ✔ | `ReplicationLimits` +1 必填成员 + doc | ✅ append-only |
| `packages/ws-replication/src/defaults.ts` | ✔ | 缺省 4（仍 `Object.freeze`） | ✅ |
| `packages/ws-replication/src/validate.ts` | ✔ | `positiveSafeInteger` 追加 | ✅ |
| `packages/ws-replication/src/plugin.ts` | ✔ | `LIMIT_KEYS` 末尾 append（hub/peer config + override 共用） | ✅ |
| `packages/ws-replication/src/peer-connection.ts` | ✔ | facet `:155–157`；`addTarget :308–311`；`openActiveTargets :783–810`；`pumpOpens :825–833`；`countOpening :836–842` | ✅ |
| `packages/ws-replication/src/peer-namespace.ts` | ✔ | facet 声明 `:83–88`；`setState :2225–2230`；删除 `onConnectionReady`；注释 `:2031` | ✅ |
| `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts`（新） | ✔ | 26 用例 | ✅ |
| `test/ws-replication-issue418-edge-session-split-contract.test.ts` | ✔ 金标维护 | `FROZEN_LIMITS :191` +1 键；C5b `toEqual` 不动 | ✅ 纯机械 |
| `test/ws-replication-issue299-ac-red.test.ts` | ✔ 金标维护 | `expectedLimitKeys :221–222` +1 键；`Object.keys(...).sort()` 精确集合 `toEqual` 不动 | ✅ 纯机械（未改「至少包含」） |
| `test/ws-replication-observer-red.test.ts` | ✔ 金标维护 | `limits` literal `:811` +1 键；断言零改动 | ✅ |
| `test/ws-replication-api.test-d.ts` | ✔ 可选 | `:444–447` 追加 2 条 `toEqualTypeOf<number>()`；既有不删 | ✅ |
| `docs/protocols/instance-replication-v1.md` | ✔ §7.1/§17/§24.5 | 4 hunk 全在允许节；§15.1/§16 零 hunk | ✅ |
| `packages/ws-replication/AGENTS.md` | ✔ | `:15` 边界行（含「Queued targets stay `targeted` without arming an open timer」） | ✅ |
| `docs/adr/0036-peer-open-in-flight-window.md` | ✔（SA8 R1 强制） | 文末 append-only `## 修订` | ✅ 原文 `:1–91` 零改动 |

DENY 核对：`hub-*.ts`、`src/index.ts`、`src/testing.ts`、`observer.ts`、`frame-io.ts`、`backpressure.ts`、`liveness.ts`、`update-transfer.ts`、`error-mapping.ts`、`packages/replication-protocol/**`、`test/driver.ts`、`test/harness.ts`、`test/issue424-sharded-hub.ts`、`issue447-async-seam.ts`、`issue450-flow-seam.ts`、`CONTEXT.md`、其它 ADR —— `git status` 零触碰。临时物：`packages/ws-replication/test` 无 `zz-/probe/debug/scratch` 文件；`node_modules` 软链为 gitignored 脚手架（非交付）。无越界。

---

## 7. 契约连锁审查

| Contract | Caller | Actual handling | Risk | Finding |
| --- | --- | --- | --- | --- |
| `ReplicationLimits` +1 必填（公共类型，`index.ts:67`） | 全部宿主入口为 `Readonly<Partial<ReplicationLimits>>`（`types.ts:160/:204`、`plugin.ts:103–163`、`apps/yjs-server/src/config.ts:49`、`apps/yjs-server/src/index.ts:100`） | 零破坏 | 无 | — |
| `ResolvedLimits`（空扩展）全量字面量消费者 | 全仓 grep：测试侧 `QUEUE_LIMITS/D4_LIMITS` 均经 `resolveLimits({...})`（spread 合并）；`issue420-shim-hub.ts` 赋 `DEFAULT_REPLICATION_LIMITS`；仓内无手写全量 `ResolvedLimits` 字面量；`HubSessionHostConfig.limits` 由组合根 resolve+validate 注入（`hub-session-host.ts:47`） | 零破坏（与 SA3 `tsc -p` 13 包全绿一致） | 外部宿主手写全量字面量 = 编译期 append-only 变化（ADR `:90` minor） | — |
| `validateLimits` 四调用点（peer `:108`、`hub-connection.ts:78`、`hub-edge-host.ts:791`、`plugin.ts:608`） | 新键自动校验并携带；Hub 不读 | ✅ O7(a) 行为负控锁定 | 无 | — |
| `PeerNamespaceHost` +1 必填 facet | 唯一实现者 `peer-connection.ts:136–181`；无测试构造该接口（grep） | ✅ | 无 | — |
| `PeerNamespaceController.onConnectionReady` 删除 | `packages/` 内零调用者 | ✅ | 无 | — |
| observer 事件面 | 零新增；`observer-red.test.ts:1225–1232` 白名单不改；C11 字段集断言 | ✅ | 无 | — |
| wire | OPEN 编码点 `peer-namespace.ts:410–416` 不动；⑥(a) 帧序金标逐项相等 | ✅ | 无 | — |
| Hub 行为 | `MAX_CONCURRENT_OPEN_ADMISSIONS=4`、`pendingOpenCount` 判定 `:315–317`、CLOSE pending 缓冲 `:379–381` 不动；O7(b) 锁定 peer 发 10 OPEN + 1008（不 clamp） | ✅ | 无 | — |
| `apps/yjs-server` 配置文件 allowlist `LIMIT_KEYS`（`config.ts:144–156`） | 不含新键（亦不含 5 个分块族键） | 家族级滞后（SA2 N3） | 低 | 观察 N-O3 |
| 既有 15 个 `channel-state-changed` 断言文件 | 零个断言 `from:'disconnected'`（SA2 grep）；包内全量 1008 绿 | ✅ 零翻转 | 无 | — |

---

## 8. 错误、恢复与并发

| ID | Initial state | Trigger | Expected behavior | Design gap | Required revision |
| --- | --- | --- | --- | --- | --- |
| SM-1 | ready；window=2；ns1/ns2 opening，ns3–5 targeted | ns1 OPEN_OK（mode 0） | `opening→bootstrapping`（observer）→ notify → 泵 → ns3 `t→o` 恰一次 | 无 | — |
| SM-2 | 同上 | ns1 open timer due | `finalize :1989 clearAllTimers → :1990 setState('failed')` → notify → 泵启动 ns3（武装 timer）→ `:1995 emitNamespaceFailed` → `:1999 settleCloseMemo` → `:2404` 返回后 `:2409–2411 requestConnectionRecovery` → `onNamespaceRecoveryRequested :1187`（ready ⇒ 执行）→ detach-close → `onTemporaryFailure('namespace-recovery') :1113 setState('backoff')` → `:1114–1116 onConnectionLost` ⇒ ns3 `opening→disconnected`（timer 清）；ns3 续体 epoch 门 `:361` 零 wire | 无；C3-timeout 断言恰 1 事件 + backoff + 零 opening + 重连首 tick 2 OPEN | — |
| SM-3 | 同上 | observer 在 `opening→bootstrapping` 回调内同步 `addTarget(ns6)` | 嵌套泵：count=1<2 → ns3 opening；回外层再泵 → 满窗 no-op；FIFO 保持 | 无（M1 措辞已修正） | — |
| SM-4 | 同上 | observer 在 `t→o` 回调内同步 `removeTarget(该 ns)` | `opening→closing` → 嵌套泵 → 下一排队者 opening；外层 `armTimer('open')` 作用于 closing 控制器 | HEAD 既有隐患（`addTarget→startOpen` 同样暴露），窗口不变量不受影响 | 观察（SA2 N5） |
| SM-5 | ready；满窗 | `addTarget(ns5)` | `targeted`（Map 尾、无 timer）；任一离开 `opening` 后补位 | 无（C4-1） | — |
| SM-7 | ready；window=2 | `removeTarget(opening ns)` | `clearAllTimers → closing`（notify → 补位）→ CLOSE 上线 → Hub 侧 session `isOpenAborted` 中止 open（`hub-namespace.ts:391`）→ CLOSE_OK → `closed`；承诺经 `settleCloseMemo` 结算 | 无（M2 已吸收：测试不 await） | — |
| SM-8 | ready；window=2；5 target | `closePeerSide(1006)` | `onTemporaryFailure :1113 setState('backoff')` 先于 `:1114` 循环；每次 `opening→disconnected` 通知被守卫吸收；重连首 tick 2 OPEN | 无 | — |
| SM-9 | ready；满窗 | GOAWAY RESTARTING | `goawayActive=true :628` 先于 `quiesceControllersLite :658`；queued `targeted→disconnected`；drain 窗零新 opening | 无。**附带修正**：`goaway-received` observer 回调内同步 `addTarget` 在 HEAD 会立即 `startOpen`（违反协议 §6「GOAWAY 后停止 OPEN」），新守卫 `:826` 吸收之 | — |
| SM-10 | ready；满窗 | Hub 1008 close | `enterBlocked :1083 setState('blocked')` 先于 `:1092` 循环；零 stranded；`addTarget(existing)` → `requestRebuild` → 重连首 tick ≤ 窗口 | 无 | — |
| SM-11 | handshaking→ready | `connection-state-changed{to:'ready'}` 回调内 `addTarget(new)` | 嵌套泵先开 new；`openActiveTargets` 再按序处理既有者（窗口满者排队——比 HEAD 的 5 OPEN burst 更安全） | 无 | — |
| SM-12/13 | 队头持续 no-sink / mode 1 `opening` 无 timer 窗口 | — | 饥饿放大 / 槽位久占 | HEAD 既有、窗口放大（SA2 N1/N2 已登记 follow-up） | 观察 |

ER：新键非法值 → `positiveSafeInteger` 构造期 `TypeError`（⑨-b 六值 × 双入口）；跨端错配 → 对端 1008 → `blocked`（O7(b)）；泵同步前缀零 try/catch（未引入静默吞错；`armTimer` 的 timer seam throw 传播面为 SA2 N4 理论项）。

---

## 9. 测试质量审查

| Test | Behavior asserted | Runner entry | Weakening or gap | Finding |
| --- | --- | --- | --- | --- |
| ⑩ 重连形态 `:312–405` | 事故五面（ready / 零 close / 零 ERROR / 4 OPEN / 4 opening+3 targeted）→ 逐个放行 → 7 live；`t→o` 序列 ns1..ns7 各一次；`peakOpening ≤ 4` | `vitest run packages/ws-replication/test`（CI 按磁盘枚举自动分片） | 未锁定「7 个 `d→t` 先于首个 `t→o`」两阶段序（SA2 N-建议） | F1（MINOR） |
| ⑩ 变体 `:407–443` | 首次 ready burst 五面 | 同上 | — | — |
| ① `:449–524` | 首 tick 4 opening / 6 targeted / 0 disconnected|failed / 4 OPEN；gate 保持后不再增；`peakOpening ≤ 4`；前 4 个 `t→o` = ns1..ns4 | 同上 | — | — |
| ② `:530–604` | ns(i+4) 补位各恰一次；`t→o` = ns1..ns10；全程 ≤4；全 live、零 ERROR | 同上 | — | — |
| ⑥(a) `:679–720` | `peerToHub`/`hubToPeer` kind 全序列 + 16 条 channel 边沿 + OPEN 时序（4 OPEN 早于首 OPEN_OK、序 = addTarget 序）逐项 `toEqual` 改前金标 | 同上 | 金标于改前冻结（`-red-case10.log` 11:38 / `-red-all.log` 11:40 中 ⑥(a) 绿；源码首改 11:40:59）；与 SA6 §5.8 基线一致 | — |
| ⑥(b) `:722–740` | ready 态 add 第 4 个：同步 `opening` + 恰 1 OPEN | 同上 | 无 try/finally（无 gate/资源） | — |
| ⑥(c) `:742–798` | 重连首 8 条 = 逐 controller 交错；wire2 4 OPEN；零 ERROR | 同上 | — | — |
| ⑧ N=2 / N=10 `:804–872` | 首 tick 恰 2 / 恰 10 opening、targeted 8 / 0、OPEN 2 / 10、ready、零 ERROR；放行后全 live | 同上；listen 单体 Hub（O3） | — | — |
| ⑨-a / C1-1 `:937–944` | 缺省 4 + frozen | 同上 | — | — |
| C2 `:946–953` | 常数自检 4 + 缺省 ≤ 常数（导出常量深 import，唯一允许的源码引用） | 同上 | — | — |
| ⑨-b `:955–986` | 0/-1/1.5/NaN/Infinity/'4' × hub/peer 入口 `TypeError`；1/4/10 接纳 | 同上 | 仅断言异常型别，未锚 `maxConcurrentOpensPerConnection` 消息（改前红灯证明无其它 TypeError 源） | F4（MINOR） |
| ⑨-c `:988–1027` | hub 插件构造接纳（`validateHubConfig :427` 在构造期执行 ⇒ 断言有效）；peer 插件真实 `apply` → ready；非法值 `apply` 抛 `TypeError` 且服务 `/unavailable/` | 同上 | — | — |
| C1-4 `:1029–1043` | Hub 两入口接纳并携带 | 同上 | — | — |
| C3-OPEN_OK/ERROR/timeout/removeTarget/lost/GOAWAY/fatal/stop `:1099–1372` | 每出口：初始 2 opening；释放 → FIFO 队首 `t→o` 恰一次 / 零 opening 残留 / backoff 零新 opening / 重连首 tick ≤2 / 恰 1 个 `open-timeout` + 1 个 `namespace-recovery` 退避 | 同上 | C3-ERROR 断言 ns3（D2，契约 ns4 为笔误）；C3-timeout 口径与 O5 一致；M2/M3 已吸收 | — |
| C4-1 `:1378–1418` | 满窗 addTarget 留 targeted、OPEN 不增；放行后 ns5 `t→o` 恰一次 | 同上 | — | — |
| O7(a) `:1446–1491` | Hub `limits=1` 下 2 个同 tick OPEN 均接纳（`closes=[]`、零 ERROR、authorize ×2、`namespaces={A,B}`） | 同上 | — | — |
| O7(b) `:1493–1514` | peer `limits=10` 对 edge Hub → 10 OPEN + `CONNECTION_POLICY_VIOLATION` + `{1008,'protocol-error'}` + blocked（不 clamp） | 同上 | — | — |
| C11 `:1520–1599` | channel 字段集 / 帧型别集 / OPEN 字段集 / 状态集均在既有冻结面 | 同上 | — | — |

纪律核查：零 `skip/only/todo`、零 `vi.mock`、零 `readFileSync`（grep 零匹配）；只用既有缝（`boot/createHub/wrapHubRegistry/limits/peerObserver/advanceMs/waitFor:'none'/start:false/settle/settleUntil/injectHub/closePeerSide/closeHubSide/createMemoryDuplexTransport`）；gate 为文件内 Proxy（O8 形状，`open` 键于 `args[1]`，与 `hub-namespace.ts:385` 调用形状 `(localOwner, namespaceId)` 一致；每次调用新入队 ⇒ 重连重新武装）。

红灯证据真实性（dispatch 项 5）：`/tmp/sa3-478-red-all.log` mtime 11:40、`-red-case10.log` 11:38；源码 mtime `types.ts` 11:40:59 … `peer-namespace.ts` 11:41:48 ⇒ **红灯与 ⑥(a) 金标采集均先于任何源码改动**；红灯摘要（16 红 / 10 绿、逐用例失败消息）与说明 §2 表逐项一致，且与 SA6 独立 §3.1/§5.8 观察吻合；`-green-final.log` 26/26、`-package-final.log`（11:57，晚于 `peer-connection.ts` 11:47:46 最终 mtime）102 文件/1008 用例全绿。测试文件最终 mtime 11:46:40 晚于红灯运行：差异为 C3-ERROR 由 ns4 改 ns3（D2）等——比对红灯日志中的断言消息与最终文件，断言强度未弱化（见 F3）。

---

## 10. Required revisions

无 BLOCKER / MAJOR。

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance | Suggested routing |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | MINOR | 测试 `:394–400`（⑩ 仅断言 `t→o` 序列 + `peakOpening`）；ADR 0036 修订段 `:97` 把两阶段定为 `> 窗口` 的规范行为 | `> 窗口`两阶段「全部 `disconnected→targeted` 先于首个 `t→o`」无测试锁定；若未来把 `> 窗口`误改单遍，⑩/①/② 仍绿而 ADR 文本静默失配（SA2 N-建议） | ⑩ 在 wire2 ready 后追加 `edgeChannelSequence(edges.slice(0, INCIDENT_TARGET_COUNT), labelOf)` `toEqual(['ns1:disconnected>targeted', …, 'ns7:disconnected>targeted'])`（与 ⑥(c) 对称锁定 hybrid 分支边界） | 该断言在实现后绿；若把 `> 窗口`分支改为单遍则红 | implementation（测试加固，可随后续 PR） |
| F2 | MINOR | `wiki/raw/task_478_sa1_design.md` §7.5 伪码 `if c.state !== 'targeted': c.setState('targeted')`（会双发 OPEN，SA3 D1 已证）；§7.1 `:197` 仍保留「降级路径 = PR 描述登记 + follow-up」（SA8 R1 要求废除）；§16「评审修订映射」为空 | 设计文本未按 SA2 M1–M9 / SA8 R1 原位吸收；实现偏离已在 SA3 说明 §5 登记且有理由，不影响实现正确性 | SA1 原位更新设计：§7.5 投影条件改为 `state ∈ {disconnected, failed}`；删除 §7.1 降级路径句（引用 SA8 R1）；§16 登记 M1–M9 → 落点 | 设计文本与实现/ADR 修订段一致 | design |
| F3 | MINOR | `-red-all.log`（11:40）中 C3-ERROR 标题「ns4 补位恰一次」；最终测试 `:1133/:1157–1167` 为 ns3（D2）；测试文件 mtime 11:46:40 | 最终测试文件版本的红灯未重采（C3-ERROR 的红灯由首断言 `['opening','opening']` 确定，结论不变；已核对各断言消息未弱化） | PR 描述如实登记「红灯采集于 11:40 版本；D2 修订后未重采，首断言红灯原因不变」 | PR 红灯记录与最终文件差异可追溯 | acceptance-contract（PR 记录） |
| F4 | MINOR | 测试 `:966–973` `toThrow(TypeError)` | 未锚消息，若未来出现其它 `TypeError` 源会误绿 | 可选：`toThrow(/maxConcurrentOpensPerConnection/)`（`validate.ts:24–26` 消息含键名） | — | implementation（可选） |

---

## 11. 后续动态验证项

| Risk | Driver | Expected observation | Failure condition |
| --- | --- | --- | --- |
| root `pnpm typecheck`（15 个 `tsc -p`，含 `apps/yjs-server`）与 root `pnpm test` 未在本地执行（SA3 V7/V8 如实登记：pnpm 版本钉死 + 宿主缺 `domains/*`、`ws`/`yjs` 依赖） | CI root 门（`.github/workflows/ci.yml`：typecheck job + `vitest run --typecheck.only` + 6 片 × Node 20/24） | 全绿；新测试文件由磁盘枚举自动入片 | 任一红 ⇒ 回 SA3/Controller（本评审静态核对：仓内 `ResolvedLimits` 全量字面量零处、`apps/yjs-server` 全为 `Partial`，预期绿） |
| `vitest run --typecheck.only`（`*.test-d.ts`，`tsconfig.typecheck.json`）本地未留档 | CI typecheck job | `ws-replication-api.test-d.ts:444–447` 两条 `toEqualTypeOf<number>()` 通过 | 红 ⇒ 修类型断言 |
| N2：mode 1 OPEN_OK 后 `opening` 无 timer 窗口；`tryOpenReplicationSession` 返回 false ⇒ 永久占槽（HEAD 既有，窗口放大） | 本地探针：mode 1 + session-open 失败 + 排队 target | 观察后续 queued target 是否永不 `t→o` | 若成立 ⇒ follow-up（SA2 N2 已登记） |
| N1：队头持续 no-sink + #254 整连接恢复 ⇒ 尾部饥饿放大 | 本地探针：window < n，Map 头 no-sink | 每次 timer due → 尾部被启动随即投影 disconnected | follow-up（SA2 N1 已登记） |
| 观察者重入（M1 可选用例） | observer 在 `t→o` 回调内 `removeTarget` 该 ns | 下一排队者 `t→o` 恰一次、`peakOpening ≤ window` | 若红 ⇒ 实现缺陷（静态推演为良性） |
| real-transport 动态同构（ADR 0036 `:88` ⑩） | 包内既有 real-transport 族（`-package-final.log` 含 `issue243-real-transport`、`sa7-r1-transport-auth` 绿） | 零翻转 | — |

---

## 12. Non-blocking observations

| ID | Observation | Suggested disposition |
| --- | --- | --- |
| N-O1 | 附带修正：`goaway-received` observer 回调内同步 `addTarget` 在 HEAD 会立即 `startOpen`（违反协议 §6「GOAWAY 后停止 OPEN」）；新守卫 `peer-connection.ts:826` 吸收之。属更小可观察变化，无需登记为行为变化 | 可在 PR 描述一句登记 |
| N-O2 | `countOpening()` 每次 `pumpOpens` 迭代 O(n)，≤ 窗口分支每 controller 泵一次 ⇒ 每 ready O(n·window)；n ≤ 数百时可忽略 | 无需动作 |
| N-O3 | `apps/yjs-server/src/config.ts:144–156` 文件配置 allowlist 不含新键（亦不含 #243/#244/#295 五键）——家族级 follow-up（SA2 N3） | 另票 |
| N-O4 | N4：`finalize` 内 `setState :1990` → notify → 泵 → `startOpen` → `armTimer` 若 timer seam throw，会跳过 `:1995–2000` 的 `namespace-failed`/`settleCloseMemo`/`cleanupResources`。实现**未**加静默 catch（正确）；属宿主 seam 契约的理论面 | 保持；不加 catch |
| N-O5 | `.github/ci/test-durations.json` 未登记新文件——仅影响分片均衡，不影响正确性（`scripts/ci-test-shard.mjs:10`） | 无需动作 |
| N-O6 | 协议 §7.1 `:178` 把「连接收口」列为触发补位的释放出口；实现中收口期补位被守卫吸收（§6 GOAWAY 后停止 OPEN）。语义为「释放即按序补位，受 §6 约束」，可读 | 可选措辞微调 |
| N-O7 | SA3 说明 §3 M1：可选的「observer 内 removeTarget」用例未加；窗口不变量由 C3-removeTarget + ② + 7 出口释放敏感性间接覆盖 | 可选加固 |

---

## 13. 逐项判定汇总（dispatch 1–8）

| # | 审查项 | 判定 |
| --- | --- | --- |
| 1 | 机制正确性（派生计数 / 唯一门 / 守卫 / FIFO / TOCTOU / 释放单点 7 出口恰一次 / 泵重入） | ✅ 全部成立（§4、§8） |
| 2 | O1 hybrid（判定输入；≤4 三路径事件序与改前一致） | ✅ 快照 `pumpable` vs 窗口；fresh / ready add / 重连逐字（⑥(a)(b)(c)） |
| 3 | 不变面（wire / Hub / 公共面 / ≤4 行为） | ✅ `hub-*.ts`、`index.ts`、`testing.ts` 零 diff；`MAX_CONCURRENT_OPEN_ADMISSIONS` 仅测试读取；零新事件/错误码/状态/边 |
| 4 | 配置键纪律（types/defaults/validate/plugin；Hub 携带不读；peer 不 clamp；结构守卫在测试） | ✅ |
| 5 | 测试质量（外部行为 / 零 grep / 零 skip / 零 mock / 既有缝；用例齐全；M9 金标改前采集；红灯真实；timeout 口径；⑧-N=10 listen） | ✅（F1/F3/F4 MINOR） |
| 6 | 金标维护越界 | ✅ 4 文件纯机械补键，`toEqual`/精确集合语义不变 |
| 7 | 文档同步（§7.1/§17/§24.5、AGENTS.md、ADR 修订段；§15.1/§16 零 diff） | ✅（F2 为设计文件维护项，路由 design） |
| 8 | 偏离登记 / 临时物 / 门证据诚实性 | ✅ D1–D6 已登记有理由；无探针残留；`git diff --check` 本评审复跑干净；root 门未跑的声明诚实并交 CI |
