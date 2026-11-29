# SA8 冲突门禁报告 — issue #478 实现期复审：Peer OPEN 在途窗口 `maxConcurrentOpensPerConnection`（ADR 0036 tracer bullet）

- dispatch：`sa-1cd6519f-9fab-4791-8066-d440ce97db95`（mabf-sa8，phase conflict-gate，iteration 0）
- 被审对象：**implementation** — worktree `/home/wangjian/nomicore-fix-issue-478` @ HEAD `d75bfff` 之上的**未提交改动**（13 个已跟踪文件 M + 1 个新测试文件 `??`；`git diff --stat` = 13 files, +128/−20）
- 上游证据：`wiki/raw/task_issue-478.md`（Issue body，14 checkbox）、`wiki/raw/task_478_sa6_acceptance_contract.md`（契约）、`wiki/raw/task_478_sa1_design.md`（设计）、`wiki/raw/task_478_sa2_review.md`（approve + M1–M9）、`wiki/raw/task_478_sa8_conflict_gate.md`（设计期 `clear`，2 项 evolution-required：R1 修订段强制 / R2(a)(b)(c) 文本精确性）、`wiki/raw/task_478_sa3_implementation_notes.md`（实现说明）
- 审查方式：SA8 只读裁决；全部结论基于 `git diff` / `git show HEAD:` / read / grep 的实际文本与代码事实；未修改任何被审对象或决策文档，未运行测试（红灯/绿灯与门结果属 SA4/SA7，本报告仅引用 SA3 自述）
- 审查日期：2026-11-29 基线

---

## 1. Reviewed subject

implementation（设计后 `requiresConflictRecheck: true` 的实现闭合复查）。本报告**原位反映当前被审对象**；设计期裁定见 `task_478_sa8_conflict_gate.md`（历史证据），本报告只核对其 (a)–(f) 待核对项是否闭合。

## 2. Inputs and decision set

### 2.1 实际变更集（`git status --porcelain`，排除 Host-owned `wiki/raw/`）

| 路径 | 设计 ALLOW（§13.1） | 改动形态 |
|---|---|---|
| `docs/adr/0036-peer-open-in-flight-window.md` | ✔ | 单 hunk 纯追加 `+12`（`:93–103`） |
| `docs/protocols/instance-replication-v1.md` | ✔ §7.1/§17/§24.5 | 4 hunk：`:178` 插入 2 行、`:587–589` 插入 4 行、`:613` 插入 1 行、`:1146` 替换 1 行 |
| `packages/ws-replication/AGENTS.md` | ✔ | `:15` 追加 1 行 |
| `src/types.ts` / `defaults.ts` / `validate.ts` / `plugin.ts` | ✔ | 各 1 hunk 纯追加（`types.ts:58–66`、`defaults.ts:35–36`、`validate.ts:159–160`、`plugin.ts:181` 行内 append） |
| `src/peer-connection.ts` | ✔ | `+81/−?`：facet `:155–158`、`addTarget` `:308–311`、`openActiveTargets` `:770–810`、`pumpOpens` `:812–833`、`countOpening` `:835–842` |
| `src/peer-namespace.ts` | ✔ | facet 声明 `:83–88`、删除 `onConnectionReady`（原 `:1323–1330`）、注释 `:2031`、`setState` 尾部 `:2225–2230` |
| `test/ws-replication-api.test-d.ts` / `issue299-ac-red` / `issue418-edge-session-split-contract` / `observer-red` | ✔ 金标维护 | 各 1 hunk 纯追加补键 |
| `test/ws-replication-issue478-open-window.test.ts`（新） | ✔ | 26 用例 |
| **DENY LIST 核对** | — | `hub-*.ts`、`index.ts`、`testing.ts`、`frame-io.ts`、`observer.ts`、`error-mapping.ts`、`packages/replication-protocol/**`、`test/driver.ts`/`harness.ts`/`issue424-*`、`CONTEXT.md`、其它 ADR、`package.json`：**全部零 diff**（`git diff --stat` 空） |

`git diff --check` 干净。

### 2.2 决策集（与设计期报告 §2.1 同集，状态未变）

ADR 0001–0036 全部 accepted（仅 ADR 0020 §9 被 0021 取代，与本任务无关）；`docs/protocols/instance-replication-v1.md`（ADR 0010 规范 wire contract，`:3`）；`CONTEXT.md:181–183`；`docs/AGENTS.md:5/:10/:13/:17`；`packages/ws-replication/AGENTS.md:14/:24/:28`。本审新增核对的先例：ADR 0010 `:363–410`（#254 修订节体例）、ADR 0009 `:132/:144/:153`、ADR 0008 `:133/:145`（`### issue #N 修订（…——日期）` 体例族）。

## 3. Decision analysis

| # | Decision | Clause | Subject behavior（实现） | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| 1 | **ADR 0036 D4-1「先把全部活跃 `disconnected \| failed` 投影 `targeted` 再泵」无条件句 + 后果「事件序登记」适用范围** | `0036:51`、`:89` | 文末 append-only「## 修订 / ### issue #478 实施修订（…——2026-11-29）」：可泵数 > 窗口两阶段；≤ 窗口保留单遍；「事件序登记仅适用于 > 窗口的重连」 | **evolution-required — 已闭合** | `0036:93–103`；`git diff` 单 hunk `@@ -89,3 +89,15 @@` 纯 `+`，`:1–91` 零删改；设计期 R1/R2(a)(b)(c) 逐项落地（§6） | — |
| 2 | ADR 0036 后果 ⑥ 硬门「≤4 OPEN 帧时序与事件序逐字不变」 | `0036:88` | `openActiveTargets` ≤ 窗口分支 = HEAD 单遍（每 controller 投影后泵一次，泵自 Map 头必命中刚投影者，§3.1）；⑥(a)(b)(c) 硬断言 | implements-existing-decision | `peer-connection.ts:801–809`；新测试 `:613–698`（SA3 M9 金标 `toEqual`） | — |
| 3 | ADR 0036 D1 配置键纪律 | `0036:31/:33/:35` | `ReplicationLimits` 必填 `readonly` 成员（doc 对齐 `maxConcurrentAssembliesPerConnection`）；缺省 4；`positiveSafeInteger`（`Number.isSafeInteger && > 0` → TypeError）；`LIMIT_KEYS` 行尾 append；Hub 不读、peer 不 clamp | implements-existing-decision | `types.ts:58–66`、`defaults.ts:35–36`（仍在 `Object.freeze` `:16–37`）、`validate.ts:24–26/:159–160`、`plugin.ts:181`；`grep maxConcurrentOpensPerConnection src/` 读取点仅 `peer-connection.ts:792/:828` | — |
| 4 | ADR 0036 D2 门控 `startOpen()` 本身；排队留 `targeted` 不武装 timer | `0036:39` | `startOpen()` 调用点恰 1 处（`pumpOpens` `:831`）；`armTimer('open')` 仍在 `startOpen` 内 `:352`；死代码 `onConnectionReady` 删除 | implements-existing-decision | `grep startOpen(` → peer 侧仅 `peer-connection.ts:831` + 定义 `peer-namespace.ts:348`；`peer-namespace.ts:349–352` | — |
| 5 | ADR 0036 D3 在途派生、释放单点 = `setState` 离开 `opening`、经 `PeerNamespaceHost` 新成员（内部） | `0036:43/:45` | `countOpening()` 派生（无计数器）；`setState` 尾部 `if (from === 'opening') this.host.requestOpenPump()`，顺序 = 写态 → observer → 通知，不受 `observerOn` 门控；`requestOpenPump(): void` 为 `PeerNamespaceHost` 成员，`index.ts`/`testing.ts` 零出现 | implements-existing-decision | `peer-connection.ts:835–842`、`peer-namespace.ts:2210–2231`（`:2230`）、`:83–88`、`peer-connection.ts:157`；`this.state =` 全文件唯一 `:2213` | — |
| 6 | ADR 0036 D4 泵 FIFO / 三触发点 / 守卫 `ready ∧ ¬goawayActive` / 离开 ready 无显式清零 | `0036:49/:52/:53/:55` | `pumpOpens` Map 快照序、每轮重新派生、守卫 `connStateValue !== 'ready' \|\| goawayActive → return`；触发点 ① `openActiveTargets` ② `addTarget :311` ③ `setState :2230`；无清零代码 | implements-existing-decision | `peer-connection.ts:825–833`、`:311` | — |
| 7 | ADR 0036 D5 缺省 4 无竞速 | `0036:57–67` | 缺省 4，不取 3 | no-conflict | `defaults.ts:36` | — |
| 8 | ADR 0036 D6 观测面与 wire 零变化 | `0036:71` | `observer.ts`/`frame-io.ts`/`error-mapping.ts`/`replication-protocol` 零 diff；`types.ts` 仅加 limits 成员；新代码只用既有边 `disconnected\|failed → targeted`、`targeted → opening`；无新事件型/字段/错误码/状态/边 | implements-existing-decision | §5 冻结面表逐项；`git diff --stat` DENY 文件空 | — |
| 9 | ADR 0036 后果「协议文档（实施 PR 同步）」 | `0036:84` | §7.1 `:178` 一句；§17 `:587–589` 独立条目 + `:613` 校验行 + 1008 登记；§24.5 `:1146` 改述；§15.1（`:471–523`）/§16（`:532–565`）零 hunk | implements-existing-decision | `git diff -U0` hunk 新文件行 `178 / 587 / 613 / 1146`，全部落在 §15.1/§16 范围外；`sed -n 469,565p \| grep maxConcurrentOpens\|478` 零匹配 | — |
| 10 | ADR 0036 后果「代码落点（公共配置面 append-only）」 | `0036:85/:90` | 4 文件 append；既有金标仅机械补键（`FROZEN_LIMITS` `:191`、`expectedLimitKeys` `:221–222`、observer-red literal `:811`、api.test-d 追加 `:445–447`），`toEqual`/精确集合语义不动；`src/index.ts` 零 diff | implements-existing-decision | 4 个测试 diff 均 1 hunk 纯 `+`；`HubSessionHostConfig.limits: ResolvedLimits`（`hub-session-host.ts:47`）随类型 append-only，全仓零手写全量字面量、`apps/yjs-server/src/index.ts:157` 展开 DEFAULT（与 #243/#244/#295 同口径） | — |
| 11 | ADR 0036 后果「包 AGENTS.md 边界行」 | `0036:86` | `:15` 置于 `:14` 准入条目之后；内容 = 门控 / 上界 / 缺省 4 = Edge + 锁步 / 派生 / 释放单点 / 守卫 + D1「Hub 校验携带不读、Edge 常数、peer 不 clamp」+ 排队不武装 timer | implements-existing-decision | `packages/ws-replication/AGENTS.md:15`；与 `:14`（准入有界）、`:18`（ADR 0032 Hub 缝）、`:24`（导出面）无矛盾 | — |
| 12 | ADR 0036 后果「CONTEXT.md Peer 条目（本 ADR 随附已改）」 | `0036:87` | 零 diff（不重复、不回退） | no-conflict | `CONTEXT.md:182–183` 已含键与 ADR 0036 | — |
| 13 | ADR 0036 后果「测试（实施 PR 硬门）」①–⑩ | `0036:88` | 新文件 26 用例（SA3 自述改前 16 红 / 10 绿 → 改后 26 绿）；C2 结构守卫深 import `MAX_CONCURRENT_OPEN_ADMISSIONS`（`:63`、`:946–952`） | implements-existing-decision | 新测试；零 `skip/only/todo/vi.mock/readFileSync`；⑩ real-transport 由包内全量回归覆盖（设计期 R3 同口径，非阻塞） | — |
| 14 | ADR 0036 后果「发布形态：minor、非 breaking」 | `0036:90` | `package.json` 零 diff（发版事务不在本变更集） | no-conflict | `git diff --stat -- package.json` 空 | — |
| 15 | **`docs/AGENTS.md:10`「Amend or supersede prior decisions explicitly」+ `:13`「代码行为变化时更新每个规范文档」** | `docs/AGENTS.md:10/:13` | 修订段 + 协议三处 + 包 AGENTS.md 与代码**同变更集**；体例 `### issue #478 实施修订（主题——日期）` 同 ADR 0010 `:363/:265/:279/:293/:306/:324/:333/:412` 先例族 | **evolution-required — 已闭合** | 同 #1；ADR 0010 `:363` 体例对照 | — |
| 16 | 协议写作纪律：单活文档、内联 issue 标注、零 wire 变化不升版本 | protocol `:3`；先例 `:516–520`（#254 注记） | `:178`/`:587–589`/`:613` 内联 `issue #478 / ADR 0036` 标注；无版本号变更；`addTarget` 为协议既有词汇（HEAD `:560/:978`）；`open timer（§18）` 交叉引用有效（`:630` `openTimeoutMs`） | implements-existing-decision | 协议 HEAD 文本 grep；`:625–630` | — |
| 17 | protocol §6 GOAWAY 后停止 OPEN | `:159` | 泵守卫 `!goawayActive`；`openActiveTargets` 入口 `:784` 原样 | no-conflict | `peer-connection.ts:784/:826` | — |
| 18 | protocol §7.1 重复 OPEN 合流 | `:176` | 每 controller 每 episode 恰一帧 OPEN（排队不重发） | no-conflict | `pumpOpens` 只对 `state === 'targeted'` 调 `startOpen` | — |
| 19 | protocol §17「不得运行时 clamp。」 | `:619`（HEAD `:612`） | 零 clamp；1008 登记同向；该行零 hunk | no-conflict | `git diff -U0` hunk `:613` 在其上方，`:619` 原文 | — |
| 20 | `packages/ws-replication/AGENTS.md` 边界 `:14` / 验证门 `:28` | `:14/:28` | 边界行对齐；root 门（M7）本地受环境限制未跑、交 CI（SA3 V7/V8） | no-conflict（门结果属 SA4/SA7） | SA3 §7 | — |
| 21 | ADR 0032：peer 侧不拆分；OPEN 准入为 edge 职责；A4.3 水位原值保留 | `0032:4/:22/:79/:113` | Hub 文件零 diff；`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 与 1008 语义不动；ADR 0032 文件零 diff | no-conflict | `hub-edge-host.ts:211/:315/:350`（HEAD 同）；`git diff --stat docs/adr/0032*` 空 | — |
| 22 | ADR 0010 #254：controller 经「namespace→连接宿主面（内部缝）」请求连接层动作；复活序列 | `0010:374`、`:383` | `requestOpenPump` 同模式同方向；复活序列「终态 → disconnected → ready → targeted → startOpen」逐 controller 保持（`openActiveTargets` 两分支均先投影 `targeted` 再 `startOpen`） | no-conflict | `peer-namespace.ts:83–88`；`peer-connection.ts:793–799/:805–808` | — |
| 23 | ADR 0012：limits 按字段合并、未知键拒绝；restart-only | `0012:17/:21` | `LIMIT_KEYS` append；新键经 `validateLimits` 四调用点自动校验 | no-conflict | `plugin.ts:181`；`validate.ts:159–160` | — |
| 24 | ADR 0023 服务对象冻结 | `0023:18` | `DEFAULT_REPLICATION_LIMITS` 仍 `Object.freeze` | no-conflict | `defaults.ts:16–37` | — |
| 25 | ADR 0024 `:78` / 0027 `:52` 0.x 版本惯例 | — | 公共类型 append-only 随 minor（发版事务） | no-conflict | #14 | — |
| 26 | Issue #478 body #1–#14 | Issue `:25–38` | #1–#13 由 SA3 逐条落地；#14 门结果见 SA3 §7（包 tsc exit 0 / 包内 1008 用例绿 / `git diff --check` 干净；root 门交 CI） | implements-existing-decision | SA3 §2–§7 | — |
| 27 | SA2 M4（§7.1 只含状态级词汇）/ M5（§17 独立于 ADR 0013 列表）/ M8（收窄显式登记） | SA2 `:224/:225/:228` | M4：`:178` 仅 `opening`/`targeted`/`addTarget` 序/open timer，无 controller/Registry/工厂名，Hub「不读取」只在 §17/§24.5 ✓；M5：`:587` 独立段首「连接级 OPEN 准入（issue #478 / ADR 0036）：」，位于分块列表（`:577–585`）之外、`:591` 段之前 ✓；M8：ADR `:97–101` 登记 D4-1 收窄并引用 Issue ⑥ ✓（checkbox #4 括注的 PR 描述引用 → Controller，§8 O2） | implements-existing-decision | 协议 `:178/:577–591`；ADR `:97–101` | — |
| 28 | SA6 契约 §6.4「本实现 PR 不修改 ADR 0036」 | 契约 `:443` | 实现按 SA8 设计期裁定修订 ADR（偏离契约成立） | —（契约无权威，`docs/AGENTS.md:5`） | 设计期报告 §4 | — |

裁决分布：**0 hard-conflict；2 evolution-required（#1、#15，同一修订段）均已在实现期闭合；20 implements-existing-decision；8 no-conflict。**

### 3.1 关键交叉核验：≤ 窗口分支与 HEAD 单遍的逐字等价（结构性依据）

- HEAD（`git show HEAD:packages/ws-replication/src/peer-connection.ts` `:765–777`）：按 Map 快照序，`targeted → startOpen()`；`disconnected|failed → setState('targeted') + startOpen()`。
- 实现 ≤ 窗口分支（`peer-connection.ts:801–809`）：`pumpable` = 活跃 ∧ `targeted|disconnected|failed` 的 Map 序快照；对每个 `c_i` 仅在 `disconnected|failed` 时投影 `targeted`，随后 `pumpOpens()`。泵自 Map 头扫描：`c_1..c_{i-1}` 已 `opening`（被 `state !== 'targeted'` 跳过），快照外无新增 `targeted`（循环只产生 `d|f → targeted`（均在快照内）与 `targeted → opening`），`countOpening() = i−1 < |pumpable| ≤ window` 必有槽 ⇒ 泵恰命中 `c_i`。于是 `setState('targeted')` 与 `startOpen()` 的调用次序、`channel-state-changed` 边沿与 HEAD 逐字相同。
- SA3 D1（投影条件写 `disconnected|failed` 而非设计伪代码 `!== 'targeted'`）：与 ADR 0036 `:51` 原文「先把全部活跃的 `disconnected | failed` controller 投影为 `targeted`」**逐字一致**，是对设计伪代码缺陷的修正，不是对 ADR 的偏离；修订段 `:99`「每个活跃 `disconnected | failed` controller 仍先投影 `targeted` 再 `startOpen()`」与代码一致。
- > 窗口分支（`:792–800`）：先把快照内全部 `d|f` 投影 `targeted`，再 `pumpOpens()` 一次 ⇒ ADR `:51`/`:89` 两阶段。
- ready 态 `addTarget`（`:308–311`）：新 controller 在 Map 尾、`targeted`；≤4 活跃 target 下 `countOpening() ≤ 3 < 4` ⇒ 泵同步命中并 `startOpen()`，与 HEAD 直接 `startOpen()` 同 tick 等价（⑥(b) 锁定）。

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| ADR 0036 D4-1 `:51` 无条件跨 controller 次序；后果 `:89` 登记适用范围 | ADR 0036 文末 append-only 修订节 `:93–103`（设计期裁定 R1 的合法载体；随实施 PR 合并 = Owner 经 PR 评审接受） | **未扩大**：仅 ≤ 窗口时的交错次序；D4 的 FIFO、三触发点、守卫、投影语义、D1–D3、D5–D6 与其余后果不变（`:97`、`:99`、`:103` 显式声明） | ≤ 窗口 = HEAD 逐字；> 窗口 = 两阶段；修订段与代码、协议同变更集 ✓（已落地） |

非 override 来源：SA6 契约 §6.4（`wiki/raw/` 证据，无权威）；实现方便；SA2/SA3 同意。

## 5. Frozen surfaces

| Surface | Must remain unchanged | Evidence | Actual result |
|---|---|---|---|
| wire 帧/字段/opcode/sequence | 不变 | ADR 0036 `:5/:71/:90`；protocol §3 | **不变**（`frame-io.ts`、`replication-protocol/**` 零 diff；OPEN 编码点 `peer-namespace.ts` OPEN 发送段零 hunk） |
| observer 事件型/字段/错误码/状态/状态边 | 不变 | ADR 0036 `:71`；protocol §23 | **不变**（`observer.ts` 零 diff；`types.ts` 仅加 `ReplicationLimits` 成员；新代码只用既有边；`setState` 迁移集不变） |
| protocol §15.1 / §16 | 零改动 | ADR 0036 `:84`；Issue #12 | **零 diff**（`-U0` hunk 行 `178/587/613/1146` ∉ `:471–565`；§15.1/§16 范围内 grep 新键零匹配） |
| Hub 侧行为、`MAX_CONCURRENT_OPEN_ADMISSIONS = 4`、1008 语义 | 不变 | ADR 0036 `:35`；ADR 0032 A4.3 `:79` | **不变**（`hub-*.ts` 零 diff；常数读取点仅 `hub-edge-host.ts:211/:315/:350`；新键在 Hub 侧零读取） |
| ADR 0032 决策 1–5、附录 A1–A4 | 不修改 | ADR 0036 `:84` | **零 diff** |
| `src/index.ts` / `src/testing.ts` 导出面 | 零新导出 | ADR 0032 `:112`；包 AGENTS `:24` | **零 diff**；`requestOpenPump`/`pumpOpens`/`PeerNamespaceHost`/`MAX_CONCURRENT_OPEN_ADMISSIONS` 零出现 |
| `DEFAULT_REPLICATION_LIMITS` 冻结性 | `Object.freeze` | ADR 0023 `:18`；issue418 C5b | 保持冻结；值 append-only（+1 键） |
| 既有金标 `FROZEN_LIMITS` / `expectedLimitKeys` / observer-red literal / api.test-d | 等号语义保留 | 契约 §8 / SA2 O9 | 仅机械补键（4 个 diff 均 1 hunk 纯 `+`，无删改） |
| `CONTEXT.md:182–183` | 不重复、不回退 | ADR 0036 `:87` | **零 diff** |
| ADR 0036 `:1–91` 既有决策文本 | 不删不改 | 设计期 R1；ADR 0010 修订节先例 | **零删改**（单 hunk 纯 `+12`，追加于 `:91` 之后） |
| `MAX_EARLY_FRAMES = 16`、pending 水位 | 原值 | ADR 0032 A4.3 `:79` | 不动 |
| protocol §17「不得运行时 clamp。」 | 原样 | Issue #12；ADR 0036 `:35` | `:619` 零 hunk |

## 6. Evolution requirements（实现后闭合核对）

| 项 | 设计期计划 | 实现落地 | 结论 |
|---|---|---|---|
| 修订文件 | ADR 0036 文末 append「## 修订」+「### issue #478 实施修订（…——实施日）」 | `:93`「## 修订」、`:95`「### issue #478 实施修订（决策 4「先投影全部再泵」按可泵 target 数分支收窄——2026-11-29）」 | ✓ 体例同 ADR 0010 `:363/:265/:279/:293/:306/:324/:333/:412`、ADR 0008 `:133/:145`（`### issue #N 修订（主题——日期）`族）；引用 Issue #478 与日期 ✓ |
| 新旧语义 | 旧：D4-1 无条件两阶段、`:89` 适用全部重连；新：仅 `\|pumpable\| > window` 两阶段，≤ 窗口 HEAD 单遍；D1–D3/5–6 不变 | `:97`（收窄 + 泵/派生/释放/FIFO/守卫不变）、`:99`（R2(a)：两分支投影语义不变，收窄的只是跨 controller 交错次序）、`:101`（R2(b)：显式解决 `:88` ⑥ vs `:89` 内部不相容，以 ⑥ 为准）、`:103`（不变面） | ✓ R2(a)(b)(c) 逐项落地 |
| 兼容与迁移 | ≤ 窗口 = HEAD 逐字；> 窗口 = ADR 登记；无 wire/持久化/迁移 | 代码 §3.1；`:101`「可观察变化严格小于无条件两阶段」 | ✓ |
| 失败语义 | 无新错误码/事件；配置错配 → 对端 1008 | 零新错误码；§17 `:589` 登记 1008；O7(b) 负控 | ✓ |
| 版本 | minor、非 breaking | `package.json` 零 diff（发版事务）；公共类型 append-only | ✓ |
| 验证 | ⑥(a)(b)(c) 硬断言；C3 七出口；包 `tsc -p` + 包内全量 + `git diff --check` | 新测试 26 用例；SA3 V3/V4/V6 自述绿（SA4/SA7 复核） | ✓ |
| 保持不变的冻结面 | 决策 1–3、5–6 与其余后果不变 | `:103`；ADR `:1–91` 零删改 | ✓ |
| 旧引用已更新 | — | ADR 0036 自身无指向 D4-1 的其它交叉引用；CONTEXT/ADR 0032/0010/0013 对 D4-1 无引用（grep）；协议 §24.5 改述后与 ADR 0032 A4.3 `:79` 原文（「定性为故障参数」）不矛盾——A4.3 未被修改且 ADR 0036 `:84` 明示不改 | ✓ |
| override 未扩大 | 仅 D4-1 次序 + `:89` 范围 | 修订段三段文本均未触及 D1–D3/5–6；代码未改 Hub/wire/公共面 | ✓ |

## 7. Hard conflicts

无。

## 8. Required actions

**无必须修改项。** verdict = clear，不存在「改实现即可」或「必须停」事项。

### 8.1 非阻塞观察（供 SA1/SA4/Controller 参考，不构成裁定）

- **O1（措辞精度）**：protocol §7.1 `:178`「任一在途 target 离开 `opening`（OPEN_OK / ERROR / 超时 / 移除 / 连接收口）即按序补位」——「连接收口」出口下泵被守卫（ADR 0036 `:55`）吸收，补位实际延后至下一次 ready 的 `openActiveTargets`（全部 controller 已投影 `disconnected`，按序重排，FIFO 语义仍成立）。与 ADR 不矛盾；若追求逐字精确可改为「（连接收口时补位延后至下一次 ready）」。可选。
- **O2（Controller / PR 描述，worktree 之外）**：SA2 M8 要求 PR 描述同时引用 Issue checkbox #4 括注的收窄裁定与 ⑥ 逐字证据；`Refs #476` / `Part of #476`，不 `Closes #476`；ADR 0036 修订段须在 PR 描述单列（设计期 R1 条件）。ADR 侧已登记（`:97–101`），PR 侧属 Controller 职责。
- **O3（ADR 0036 背景节行号漂移）**：`:15` `peer-connection.ts:765–774`（现 `:783–810`）、`:16` `:305–306`（现 `:308–311`）、`:45` `peer-namespace.ts:2213–2228`（现 `:2210–2231`）为实施前行号；背景节为历史时态，ADR 0010 等先例同样容忍行号漂移；修订段以名称（「决策 4 第 1 条」「测试（实施 PR 硬门）⑥」「事件序登记」）而非行号引用，稳健。不改。
- **O4（验证门）**：SA2 M7 root `pnpm typecheck` + `pnpm test` 本地受宿主安装限制未完整执行（SA3 V7/V8），交 CI 兜底——门结果属 SA4/SA7 复核范围；SA8 不运行测试、不作判定。
- **O5（设计文本）**：SA2 M6（§12 补 `HubSessionHostConfig.limits` 消费者行）属 SA1 设计产物修订，与本次 diff 无关；实现侧事实已核实（§3 #10）。

### 8.2 对总控六问的逐条裁定

| # | 问题 | 裁定 | 依据 |
|---|---|---|---|
| 1 | ADR 0036 修订段：append-only？准确登记 hybrid 收窄（决策 4 仅 > 窗口 + 后果节事件序仅 > 窗口）？引用 Issue #478 与日期？体例同 ADR 0010？正文与代码一致（无静默矛盾）？ | **全部 ✓**。单 hunk 纯 `+12` 于 `:91` 之后，`:1–91` 零删改；`:97` 收窄 + `:101`「事件序登记仅适用于 > 窗口的重连」；标题含 `issue #478` 与 `2026-11-29`；体例 `### issue #N … 修订（主题——日期）` 同 ADR 0010 `:363` 族。正文与代码的唯一张力（`:51`/`:89`）已被修订段显式消解，不属静默矛盾；其余决策 1–6 与代码逐条一致（§3 #3–#8） | §3 #1、§6 |
| 2 | 协议：§7.1 只含状态级词汇（M4）且强度恰当？§17 独立条目（M5）+ 上限表列（缺省 4 / ≥ 1 / Hub 携带不读）+ 校验块一行 + 「超过对端 edge 上界 ⇒ 必撞 1008」齐备？§24.5 改述为「协议 §7.1 已对 peer 立约，Edge 据约收口」？§15.1/§16 零 diff？ | **全部 ✓**。`:178` 词汇 = `opening`/`targeted`/`addTarget`（协议既有 `:560/:978`）/open timer（§18 `:630`），强度「不得超过」（规范性），无 controller/Registry/工厂名；`:587–589` 独立段首 + 条目含缺省 4、约束 ≥ 1、仅 peer 生效、Hub 校验携带不读、Edge 模块常数 4、不 clamp、必撞 `CONNECTION_POLICY_VIOLATION`（1008）、结构守卫锁步；`:613` 校验行；`:1146` 含「协议 §7.1 已对 peer 立约 `maxConcurrentOpensPerConnection`，Edge 据约收口」；§15.1/§16 零 hunk（`-U0` 行号核验） | §3 #9/#16/#17/#19、§5 |
| 3 | 包 AGENTS.md 边界行恰当且不与既有条款矛盾？ | **✓**。`:15` 承接 `:14`「admission bounded」并补齐 ADR 0036 `:86` 全部要素 + D1 Hub 不读/不 clamp + 排队不武装 timer；与 `:18`（ADR 0032 Hub 缝：Edge 上界仍模块常数）、`:24`（导出面：facet 内部）一致 | §3 #11 |
| 4 | 代码符合 ADR 0036 决策 1–6？Hub 校验携带不读（`hub-*.ts` 无 diff、常数未被读取）、peer 不 clamp、`ReplicationLimits` 必填成员与族纪律一致、无新公共面/facet 泄漏（`requestOpenPump` 内部、未进 `index.ts`）？ | **✓**。决策 1：`types/defaults/validate/plugin` 四文件 append，`positiveSafeInteger` 同族 helper；决策 2：`startOpen()` 唯一调用点 `:831`，timer 仍在 `startOpen` 内；决策 3：`countOpening` 派生 + `setState :2230` 单点 + `PeerNamespaceHost :88` 内部 facet；决策 4：FIFO/三触发点/守卫/无清零；决策 5：缺省 4；决策 6：零观测/wire 变化。`hub-*.ts` 零 diff；`MAX_CONCURRENT_OPEN_ADMISSIONS` 读取点仅 `hub-edge-host.ts:211/:315/:350`；新键 Hub 侧零读取；无 clamp 代码；`index.ts`/`testing.ts` 零 diff 且零出现 `requestOpenPump`/`PeerNamespaceHost` | §3 #3–#8、§5 |
| 5 | 是否出现新事件型/字段/错误码/状态边、wire 变化、Hub 行为变化？`≤4 target` 行为不变是否有结构性依据？ | **零出现；有结构性依据**。diff 逐项：`observer.ts`/`frame-io.ts`/`error-mapping.ts`/`replication-protocol`/`hub-*.ts` 零 diff；`types.ts` 仅 limits 成员；新代码只触发既有边 `disconnected\|failed → targeted`、`targeted → opening`。≤4 等价性：`openActiveTargets` ≤ 窗口分支逐 controller「投影后泵、泵必命中」（§3.1 证明）；`addTarget` ready 态 ≤4 时 `countOpening() ≤ 3 < 4` 泵同步命中；⑥(a)(b)(c) 硬断言锁定 | §3 #8、§3.1、§5 |
| 6 | 是否遗漏规范面同步（CONTEXT.md、ADR 0010/0013/0032 交叉引用、包 README、协议版本策略）？零 wire 变化是否不需版本升级？ | **无遗漏；不需升级**。`CONTEXT.md:182–183` 已含键（零 diff，不重复）；ADR 0010 `:383` 复活序列、ADR 0032 `:22/:79`、ADR 0013 配置表（chunked 键族）均无需改动且零 diff；`packages/ws-replication/README.md` 不列举 limits 键（同族键 `maxConcurrentAssembliesPerConnection` 在非 wiki `.md` 中仅见于协议与 ADR 0013/0022/0032/0036，新键已登记于协议/ADR 0036/CONTEXT/包 AGENTS.md 四处，覆盖对齐）；无 CHANGELOG 惯例；协议为 v1 单活文档（`:3`），零 wire 变化 ⇒ 无版本号变更（#254 注记 `:516–520` 同形态先例） | §3 #12/#14/#16/#21–#25 |

## 9. Verdict

**`clear`** —— 0 hard-conflict；设计期 2 项 evolution-required（ADR 0036 D4-1 次序句 + `:89` 登记范围收窄；`docs/AGENTS.md:10/:13` 显式同变更集修订义务）已在实现期**闭合**：修订段 append-only 落地且文本满足 R1/R2(a)(b)(c)，协议 §7.1/§17/§24.5 与包 AGENTS.md 与代码同变更集、语义一致，override 未扩大，§15.1/§16 与全部冻结面零 diff。其余 28 项为 implements-existing-decision / no-conflict。**无需修改实现、无需停。**

## 10. requiresConflictRecheck

**`false`**。实现后复查已闭合：(a) 修订段与代码、协议同变更集且文本与 R2 一致；(b) 协议实际 diff 与设计 §11.1–11.3 / SA2 M4/M5 一致，§15.1/§16 零 diff；(c) 公共配置面 append-only，金标仅机械补键；(d) `requestOpenPump` 不进公共面、Hub 侧零改动；(e) 修订未扩大；(f) ⑥(c) 硬断言存在（运行结果由 SA4/SA7 复核，不属冲突面）。剩余事项（O2 PR 描述、O4 CI root 门、O5 设计文本）均不在冲突门禁范围且不产生新决策面。
