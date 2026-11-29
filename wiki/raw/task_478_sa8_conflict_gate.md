# SA8 冲突门禁报告 — issue #478 设计后复审：Peer OPEN 在途窗口 `maxConcurrentOpensPerConnection`（tracer bullet，ADR 0036）

- dispatch：`sa-4097c289-bcff-4656-860f-45be94a8eef7`（mabf-sa8，phase conflict-gate，iteration 0）
- 被审对象：**design** — `wiki/raw/task_478_sa1_design.md`（613 行，下称「设计」，引用格式 §n / `:line`）
- 需求源：`wiki/raw/task_issue-478.md`（Issue #478 body，0 评论，下称「Issue」，checkbox 编号 #1–#14）
- 上游契约：`wiki/raw/task_478_sa6_acceptance_contract.md`（下称「契约」；`wiki/raw/` 产物按 `docs/AGENTS.md:5` 为证据而非规范）
- worktree HEAD：`d75bfff`（= `spec/476-peer-open-in-flight-window`；ADR 0036 在树内，生产实现未开始；`git status` 仅 Host-owned 未跟踪文件）
- 审查日期：2026-11-29 基线；SA8 只读裁决，未改动任何被审文件或决策文档，未运行测试

---

## 1. Reviewed subject

design（设计后复审）。无 SA2 review（iteration 0）；无既有 478 SA8 产物。

## 2. Inputs and decision set

### 2.1 决策集（全量读取，状态核对）

| 编号 | 标题 | 状态 | 相关度 | 本审引用条款 |
|---|---|---|---|---|
| ADR 0036 | Peer 侧 OPEN 在途窗口 | 已接受（`:5`；实施由后续 spec 承接） | **核心决策契约** | D1 `:31/:33/:35`；D2 `:39`；D3 `:43/:45`；D4 `:49/:51/:55`；D5 `:57–67`；D6 `:71`；后果 `:84–91` |
| ADR 0032 | Edge/SessionHost 拆分 | 已接受（`:4`「peer 侧不拆分」） | 高（边界） | D2 `:18`；D3 `:22`；A4.3 `:79`；后果 `:112–113` |
| ADR 0010 | Hub/Peer Y.Doc 复制 | 已接受（含 #134/#133/#161/#172/#238/#237/#254/#282/#0018 修订节） | 中（先例） | #254 修订节 `:363–410`（`:374` `requestConnectionRecovery` 内部缝；`:406–410` 同任务协议文本修订 + SA8 clear） |
| ADR 0012 | 实例身份与 plugin 所有权 | 已接受 | 中 | `:17` limits 按字段合并/未知键拒绝；`:21` limits restart-only |
| ADR 0023 | proxy 可消费冻结服务面 | 已接受 | 低 | `:18` 服务对象冻结字面量（不涉 `ReplicationLimits`） |
| ADR 0024 / 0027 | readData 形状 | 已接受 | 低（版本先例） | 0024 `:78` / 0027 `:52`：0.x 无跨 minor 稳定承诺，变更随 minor bump |
| ADR 0013 / 0022 | 分块传输 | 已接受 | 低 | 配置表为 chunked 键族；本键非 chunked，无需登记 |
| 其余 ADR 0001–0035 | — | 已接受；仅 0020 §9 被 0021 取代（与本任务无关） | 无 | — |
| protocol | `docs/protocols/instance-replication-v1.md` | 已接受（`:3`，ADR 0010 的规范 wire contract） | **核心规范** | §3 `:63`；§6 `:159`；§7.1 `:161–176`；§15.1 `:469–520`；§16 `:530–551`；§17 `:564–612`；§22 `:688`；§24.5 `:1130–1139`；内联登记体例 `:116/:202/:236/:516–520/:580/:629` |
| CONTEXT.md | 词表 | — | 中 | `:182–183`（Peer 条目已由 spec 分支更新） |
| docs/AGENTS.md | 文档纪律 | — | **核心纪律** | `:5`；`:10`；`:13`；`:17` |
| packages/ws-replication/AGENTS.md | 包边界 | — | 高 | `:5`；`:14`；`:17`；`:23`；`:27` |
| 源码（仅确认当前事实，不替代决策文本） | — | — | — | `peer-namespace.ts:51–103`（`PeerNamespaceHost`，`:82` `requestConnectionRecovery`）、`:1324/:2034`（`onConnectionReady` 零调用者）；`peer-connection.ts:154`（唯一 host 实现）、`:306/:770/:773`（三处 `startOpen()`）、`:765–777`（HEAD 单遍 `openActiveTargets`）；`hub-edge-host.ts:211/:315/:350`；`plugin.ts:181`（`LIMIT_KEYS` 16 键）；`types.ts:23–58`（`ReplicationLimits` 16 键）；`src/index.ts:27/:67`（导出 `DEFAULT_REPLICATION_LIMITS`/`ReplicationLimits`；`PeerNamespaceHost`/`PeerNamespaceController`/`MAX_CONCURRENT_OPEN_ADMISSIONS` 零导出） |
| git 历史 | — | — | 先例 | `d7098ed`（fix #254 / PR #259）：**同一提交**落地 ADR 0010 #254 修订节 + protocol 修订 + `peer-connection.ts`/`peer-namespace.ts`/`types.ts` 实现；`d75bfff` 是唯一触及 ADR 0036 的提交（spec），尚无修订段 |

### 2.2 设计声称的事实复核

设计 §2/§5/§7 全部 `file:line` 抽检一致（`:765–777` 单遍交错；`:306/:770/:773` 三处直接 `startOpen()`；`onConnectionReady` 仅定义 `:1324` + 注释 `:2034`；`requestConnectionRecovery` 唯一实现 `peer-connection.ts:154`；`MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 在 `:211`、判定 `:315/:350`；`LIMIT_KEYS` 16 键；公共面不含内部符号）。契约 §3 的根因链与设计 §3 一致，SA8 不重判。

## 3. Decision analysis

| # | Decision | Clause | Subject behavior（设计） | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| 1 | ADR 0036 D4-1「先投影全部再泵」无条件句 + 后果「事件序登记」 | `0036:51`、`:89` | §7.1/§7.5 O1 hybrid：`|pumpable| ≤ window` 保留 HEAD 单遍「投影一个、启动一个」；`> window` 两阶段；§11.4 append-only 修订段登记收窄 | **evolution-required** | ADR 文本被收窄（非原样落实）；但 ADR `:88` ⑥ 硬门「≤4 事件序逐字不变」与 `:89`「≤4 仅 `t→o` 之后不变」对 ≤4 重连**内部不相容**（§4 详证）；hybrid 是同时满足二者的唯一形态且可观察变化严格更小；修订计划完整（§6） | 修订段必须随同 PR 落地（R1、R2） |
| 2 | ADR 0036 后果 ⑥ 硬门「≤4 OPEN 帧时序与事件序逐字不变」 | `0036:88` | §7.1 升级为硬断言：⑥(a) fresh / (b) ready 态 add / (c) ≤4 重连首 8 条事件逐字（§14.2） | implements-existing-decision | 设计 §7.1 `:198`、§14.2 `:493–497`；兑现 ADR 硬门并修正其与 `:89` 的内部张力 | — |
| 3 | ADR 0036 D1 配置键纪律（缺省 4 / ≥1 / 零 clamp / `LIMIT_KEYS` append-only / 仅 peer 生效 / Hub 携带不读 / 无跨字段链） | `0036:31/:33/:35` | §7.2 逐字落实；Hub 零改动；C2 结构守卫锁步 | implements-existing-decision | 设计 §7.2 `:200–212`；`types.ts:24–57` 既有 16 键同体例 | — |
| 4 | ADR 0036 D2 门控 `startOpen()` 本身；排队留 `targeted`；不武装 open timer；§16 边不变 | `0036:39` | §7.4 `startOpen()` 唯一门 = `pumpOpens()`；`armTimer('open')` 仍在 `startOpen` 内 | implements-existing-decision | 设计 §7.4 `:222–246`；§10 状态机文本行 | — |
| 5 | ADR 0036 D3 在途派生、释放单点 = `setState` 离开 `opening`、经 `PeerNamespaceHost` 新成员（内部接口）通知 | `0036:43/:45` | §7.3 `requestOpenPump()` facet；`setState` 尾部 `from === 'opening'` 通知；无计数器 | implements-existing-decision | 设计 §7.3 `:214–220`；`peer-namespace.ts:51–103` 既有 facet 模式（`:82` `requestConnectionRecovery`） | — |
| 6 | ADR 0036 D4 泵 FIFO / 触发点恰三处 / 守卫 `ready ∧ ¬goawayActive` / 离开 ready 无显式清零 | `0036:49/:55` | §7.4/§7.5：Map 插入序；触发点 1–3；守卫同款；派生归零 | implements-existing-decision | 设计 §7.4 `:242`、§7.5 `:262–272` | — |
| 7 | ADR 0036 D5 缺省 4 无竞速论证 | `0036:57–67` | §3 不取 3 | no-conflict | 设计 `:146` | — |
| 8 | ADR 0036 D6 观测面与 wire 零变化 | `0036:71` | §10 隔离证明；无新事件型/字段/错误码/状态边 | no-conflict | 设计 §10 `:339–349` | — |
| 9 | ADR 0036 后果「协议文档（实施 PR 同步）」：§7.1 一句 / §17 表 + 校验行 + 1008 登记 / §24.5 改述 / §15.1–§16 零改动 | `0036:84` | §11.1–11.3、§11.6 精确落点 | implements-existing-decision | 设计 `:355–387`；§24.5「或 peer 配置错配」尾句与 D1 `:35`「宿主配置错误 → 1008 → blocked」同向 | — |
| 10 | ADR 0036 后果「代码落点（公共配置面 append-only）」 | `0036:85` | §7.2、§13.1 ALLOW；`*.test-d.ts` 零改动（可选追加） | implements-existing-decision | 设计 `:410`、`:431` | — |
| 11 | ADR 0036 后果「包 AGENTS.md 边界行」 | `0036:86` | §11.5（英文版，内容对齐 + D1 Hub 不读） | implements-existing-decision | 设计 `:381–383` | — |
| 12 | ADR 0036 后果「CONTEXT.md Peer 条目（本 ADR 随附已改）」 | `0036:87` | DENY（不重复、不回退） | no-conflict | `CONTEXT.md:182–183` 已含；设计 `:448` | — |
| 13 | ADR 0036 后果「测试（实施 PR 硬门）」①–⑩ | `0036:88` | §14 映射 ①②③④⑤⑥⑦⑧⑨；⑩「real-transport 动态同构（既有 real-transport 测试族）」未显式映射 | implements-existing-decision（⑩ 由包内全量回归覆盖） | 设计 §14.3；§13.1/§15.1 包内全量 | 建议补一行显式映射（R3，非阻塞） |
| 14 | ADR 0036 后果「发布形态：minor、非 breaking」 | `0036:90` | §12「append-only；minor 发布」；§15.3 回滚 | no-conflict | ADR 0024 `:78` / 0027 `:52` 0.x 版本惯例 | — |
| 15 | ADR 0032：peer 侧不拆分；缝词汇；OPEN 准入管线为 edge 规范职责 | `0032:4/:113`、`:18`、`:22` | facet 为 peer 内部 controller→连接层通知；Hub 缝零触及 | no-conflict | 设计 §7.3、§13.2 DENY `:440–441` | — |
| 16 | ADR 0032 A4.3 OPEN/pending 水位原值保留、定性为故障参数 | `0032:79` | `MAX_CONCURRENT_OPEN_ADMISSIONS = 4` 不动、1008 语义不动；§24.5 改述依 ADR 0036 `:84`「不修改其决策 1–5 与附录 A1–A4」 | no-conflict | 设计 `:165`、`:209`、`:440`、`:447` | — |
| 17 | ADR 0010 #254 修订节：controller 经「namespace→连接宿主面（`requestConnectionRecovery`，内部缝）」请求连接层动作 | `0010:374` | `requestOpenPump()` 同模式同方向 | no-conflict（模式一致） | `peer-namespace.ts:82`；设计 §7.3 | — |
| 18 | ADR 0012：limits 按字段合并、未知键拒绝；limits restart-only | `0012:17/:21` | `LIMIT_KEYS` append；新键经 `requestRebuild('config-change')` 轨道 restart-only | no-conflict | 设计 §7.2 `:208`；`plugin.ts:181` | — |
| 19 | ADR 0023 服务对象冻结 | `0023:18` | `DEFAULT_REPLICATION_LIMITS` 仍 `Object.freeze`；服务对象不触及 | no-conflict | 设计 `:206` | — |
| 20 | **docs/AGENTS.md「Amend or supersede prior decisions explicitly instead of silently contradicting them」+「代码行为变化时更新每个规范文档」** | `docs/AGENTS.md:10`、`:13` | §7.1 `:196–197` 与 §11.4：本 PR 内 append-only 修订段；契约 §6.4 `:443` 建议「不在本 PR 改 ADR、PR 描述登记、另票」 | **evolution-required**（登记形态裁定：设计正确；契约 §6.4 形态不合规） | 修订节体例先例：ADR 0010 `:228/:265/:279/:293/:306/:324/:333/:363/:412/:440`、ADR 0009 `:132/:144/:153`、ADR 0011 `:154`、ADR 0024 `:154`、ADR 0006 `:75/:114/:167/:207/:219/:242`；同变更集先例 `d7098ed`；PR 描述非 ADR 修订、另票留下 ADR≠代码窗口 | R1：废除 §7.1 降级路径；修订段为强制项 |
| 21 | 协议文档写作纪律与版本策略：单活文档、内联 issue 标注、零 wire 变化不升版本 | protocol `:3`、`:63`、`:91`、`:116/:202/:236/:580/:629/:516–520` | §11.1–11.3 内联新增/改述，无版本号变更、无新帧/字段 | implements-existing-decision | ADR 0036 `:84` 明示；#254 注记 `:516–520` 同形态先例 | — |
| 22 | protocol §6 GOAWAY 后停止 OPEN | `:159` | 泵守卫 `!goawayActive`；C3-GOAWAY 用例 | no-conflict | 设计 §7.4 `:233`、§14.2 C3 | — |
| 23 | protocol §7.1 重复 OPEN 合流 | `:176` | 每 controller 每 episode 恰一帧 OPEN；排队不重发 | no-conflict | ADR 0036 `:67`；设计 §10 wire 行 | — |
| 24 | protocol §17「不得运行时 clamp」 | `:612` | 零 clamp；1008 登记同向 | no-conflict | 设计 `:365` | — |
| 25 | packages/ws-replication/AGENTS.md 边界 `:14`「Keep admission bounded across … ready … windows」；验证门 `:27` | `:14/:27` | §11.5 边界行；§7.6 O10 包门 + 建议 root 门 | no-conflict | 设计 `:286`、`:570` | — |
| 26 | Issue #478 body（需求源） | Issue `:19`、`:25–38` | §4 Owner 要求 14 项逐条映射 | implements-existing-decision（#1–#14） | 设计 `:113–130` | — |
| 27 | 契约 §6.4「本实现 PR 不修改 ADR 0036」 | 契约 `:443` | 设计 §7.1 明示偏离 | 契约无 override 权威（`docs/AGENTS.md:5`：`wiki/raw/` 为证据非规范）；其建议与 `docs/AGENTS.md:10/:13` 冲突 → 设计偏离**成立** | — | 设计在 §16 评审修订映射登记 SA8 裁定（R1） |

裁决分布：**0 hard-conflict；2 evolution-required（#1、#20，同一修订段闭合）；17 implements-existing-decision；8 no-conflict。**

### 3.1 关键交叉核验：ADR 0036 `:88` ⑥ 与 `:51`/`:89` 对 ≤4 重连的内部不相容

- `:51`：「`onHelloAck → openActiveTargets()`：先把全部活跃的 `disconnected | failed` controller 投影为 `targeted`（现状语义不变），再泵」——无条件次序。
- `:88` ⑥（「测试（实施 PR 硬门）」）：「负控：≤4 target 的 peer OPEN 帧时序与事件序逐字不变」。
- `:89`（「事件序登记（append-only 范围内的有序变化）」）：「多 target 重连时 … `disconnected → targeted` 边沿整体前移到首个 `targeted → opening` 之前（原为逐 controller 交错）；≤4 target 的 peer **仅** `targeted → opening` 之后的边沿不变」。

HEAD（`peer-connection.ts:767–776`）≤4 重连事件序：`ns1 d→t, ns1 t→o, ns2 d→t, ns2 t→o, …`；按 `:51` 两阶段：`ns1 d→t, ns2 d→t, ns3 d→t, ns1 t→o, …`。两者 `channel-state-changed` 序列不同 ⇒ `:51`/`:89` 对 ≤4 重连**必然**违反 `:88` ⑥ 字面。ADR 0036 自身对同一场景给出两个不相容陈述；Issue body `:19`「≤4 target 的 peer 行为逐字不变」与 checkbox ⑥ `:32` 逐字继承 `:88` ⑥，而 checkbox #4 `:28` 又逐字继承 `:51`——需求源同样两侧并载，未显式以一方覆盖另一方。

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| ADR 0036 D4-1 `:51`「先把全部活跃 `disconnected \| failed` controller 投影为 `targeted`，再泵」的**无条件跨 controller 次序**；后果 `:89` 事件序登记的**适用范围** | **ADR 0036 文末 append-only 修订节**（= 「新 ADR 修订」在本仓的既定载体：ADR 0010 #254/#237/#282、ADR 0009 #131/#134/#228、ADR 0011 #228、ADR 0024 #359 amendment；随实施 PR 合并 = Owner 经 PR 评审接受，PR 描述须单列——设计 §15.1 步骤 6 已要求） | 仅「可泵 target 数 ≤ 窗口」时的跨 controller 交错次序。D4 的 FIFO、三触发点、守卫、「现状投影语义不变」（每个活跃 `disconnected \| failed` 仍先投影 `targeted` 再 `startOpen`）全部保持；D1–D3、D5–D6 与其余后果不变 | ≤ 窗口：HEAD 单遍逐字（⑥(a)(b)(c) 硬断言）；> 窗口：两阶段如 `:51`/`:89`；**修订段必须与代码、协议修订同 PR 落地**（R1） |

**不构成 override 的来源**：契约 §6.4（`wiki/raw/` 证据，无权威）；Issue body（两侧并载，未显式覆盖 D4-1）；SA2/SA6 同意；实现方便。SA8 不替 Owner 或 SA1 创建 override——上表仅裁定「修订段」为合法修订载体及其边界。

## 5. Frozen surfaces

| Surface | Must remain unchanged | Evidence | Actual result（设计） |
|---|---|---|---|
| wire 帧/字段/opcode/sequence 语义 | 不变 | ADR 0036 `:5/:71/:90`；protocol §3 `:47–63`、§5 `:91` | 不变（§10；`frame-io.ts`、`replication-protocol` DENY） |
| observer 事件型/字段/错误码/状态/状态边 | 不变 | ADR 0036 `:71`；protocol §23（append-only，`:718`） | 不变（§10；`observer.ts` DENY；既有金标不改即绿） |
| protocol §15.1 / §16 状态机文本 | 零改动 | ADR 0036 `:84` | 零改动（§11.6；DENY `:446`） |
| Hub 侧行为、`MAX_CONCURRENT_OPEN_ADMISSIONS = 4`、1008 语义 | 不变 | ADR 0036 `:35`；ADR 0032 A4.3 `:79`；protocol §24.5 水位原值 | 不变（§10；Hub 文件全 DENY） |
| ADR 0032 决策 1–5、附录 A1–A4 | 不修改 | ADR 0036 `:84` | 不触碰（DENY `:447`） |
| `src/index.ts` / `src/testing.ts` 导出面 | 零新导出 | ADR 0032 `:112`（发布面 append-only）；issue418 C5a | 零改动（`ReplicationLimits` 新成员落在已导出类型内，不新增导出符号；`requestOpenPump`/`MAX_CONCURRENT_OPEN_ADMISSIONS` 不进 index） |
| `DEFAULT_REPLICATION_LIMITS` 冻结性 | `Object.freeze` | ADR 0023 `:18` 纪律；issue418 C5b `toEqual` | 保持冻结；值 append-only（+1 键） |
| 既有金标 `FROZEN_LIMITS` / `expectedLimitKeys` / observer-red literal | 等号语义保留 | 契约 §8 / 设计 §14.4 O9 | 仅机械补键，`toEqual`/精确集合不改 |
| `CONTEXT.md:182–183` | 不重复、不回退 | ADR 0036 `:87` | 零改动（DENY） |
| ADR 0036 D1–D3、D5–D6 | 不变 | — | 不变；D4-1 次序句经修订段收窄（evolution-required） |
| `MAX_EARLY_FRAMES = 16`、pending 水位 | 原值 | ADR 0032 A4.3 `:79` | 不动 |

## 6. Evolution requirements

修订计划完整性核对（设计 §7.1、§11.4、§13.1、§15.1、§17）：

| 项 | 计划内容 | 结论 |
|---|---|---|
| 修订文件 | `docs/adr/0036-peer-open-in-flight-window.md` 文末 append「## 修订」+「### issue #478 实施修订（…——实施日）」（§11.4、§13.1） | ✓ |
| 新旧语义 | 旧：D4-1 无条件两阶段、`:89` 登记适用全部重连；新：仅 `|pumpable| > window` 两阶段，≤ 窗口保留 HEAD 单遍；D1–D3/5–6 不变 | ✓（建议补「现状投影语义不变」在两分支均保持的一句，R2） |
| 兼容与迁移 | ≤ 窗口 = HEAD 逐字节/逐事件；> 窗口 = ADR 登记；无 wire/持久化/迁移 | ✓ |
| 失败语义 | 无新错误码/事件；配置错配 → 对端 1008 → `blocked`（D1 `:35`） | ✓ |
| 版本 | minor、非 breaking（ADR 0036 `:90`；0.x 惯例） | ✓ |
| 验证 | ⑥(a)(b)(c) 硬断言；C3 七出口；包 `tsc -p` + 包内全量 + `git diff --check` | ✓ |
| 保持不变的冻结面 | 决策 1–3、5–6 与其余后果不变（§11.4 文本） | ✓ |

计划完整 → 可 `clear`，`requiresConflictRecheck: true`。**但**：设计 §7.1 `:197` 提供的「降级路径 = PR 描述登记 + 同 PR 开 follow-up issue」不在 evolution 合规形态内（见 R1）。

## 7. Hard conflicts

无。全部对照项均可由既有决策兑现或经完整修订计划闭合；不存在无合法 override 的不相容。

## 8. Required actions

> 全部为「**改设计即可**」（设计文本/登记形态），不要求 Owner 另行裁示、不要求新 ADR、不要求停。

- **R1（必须）— 废除 §7.1 降级路径，修订段升格为强制交付项。** 设计 §7.1 `:197`「若 SA8/Owner 仍倾向另票，降级路径 = PR 描述登记 + 同 PR 开 follow-up issue」与 `docs/AGENTS.md:10`（「Amend or supersede prior decisions explicitly instead of silently contradicting them」）、`:13`（「When code behavior changes, update every normative document whose stated contract changed」）不相容：PR 描述不是 ADR 修订载体；另票/后续修订会在合并树上留下 ADR `:51`/`:89` ≠ 代码的静默矛盾窗口。先例 `d7098ed`（ADR 0010 #254 修订节 + protocol + 实现同提交）与 ADR 0010 `:363–410` 体例要求修订段与实现同变更集。**处置**：删除该降级路径或改写为「SA8 裁定：不采用；修订段为本 PR 强制项」；§13.1 ALLOW 中 ADR 0036 行从「文末 append 修订节」改为明确「必改」；§15.2 风险行「ADR 修订与契约 §6.4 不一致」的缓解改为引用本报告裁定。
- **R2（必须）— 补全 §11.4 修订段文本的两处精确性。** (a) 显式写明 D4-1「现状语义不变」的投影语义在两分支均保持——每个活跃 `disconnected | failed` controller 仍先投影 `targeted` 再 `startOpen()`，收窄的只是 ≤ 窗口时**跨 controller** 的交错次序；(b) 显式写明本修订解决 ADR 0036 `:88` ⑥（硬门）与 `:89`（登记）对 ≤4 重连的内部不相容，以 ⑥ 为准（硬门 > 描述性登记，且与 D2 `:39`、D6 `:71` 最小可观察变化的意图同向）。修订段将成为规范文本，须自足可审。(c) 标题占位「实施日」在实施 PR 填入实际日期。
- **R3（建议，非阻塞）— §14.3 补一行映射 ADR 0036 `:88` ⑩「real-transport 动态同构（既有 real-transport 测试族）」→ 包内全量回归（§13.1 / §15.1 步骤 6）。** 该项为既有测试族回归，Issue 未单列，设计以全量回归覆盖但未显式登记。

### 8.1 非阻塞观察（供 SA1/实现参考，不构成裁定）

- §11.3 §24.5 改述在 ADR 0036 `:84` 规定短语之外追加「或 peer 配置错配 = 响亮收口」尾句，与 D1 `:35` 同向；ADR 0032 A4.3 `:79` 文本无需改动（ADR 0036 `:84` 明示「不修改其决策 1–5 与附录 A1–A4」）。
- ADR 0036 `:45` 把 fatal 出口列为 `→ disconnected`，设计 §2.3 把 fatal（经 Quiesce）与 stop（`→ closed`）分列；二者皆经 `setState`，释放面结构覆盖不受影响。
- `pumpable` 含已处 `targeted` 的活跃 controller（非 ready 期 `addTarget` 产物），与 D4 `:49`「`state === 'targeted'` 可泵」一致。

## 9. Verdict

**`clear`** —— 0 hard-conflict；1 项 evolution-required（ADR 0036 D4-1 次序句 + `:89` 登记范围收窄）已有完整 append-only 修订计划（设计 §11.4）并以同 PR 落地为条件；其余 25 项为 implements-existing-decision / no-conflict。SA6 契约 §6.4「不改 ADR」建议无规范权威且与 `docs/AGENTS.md:10/:13` 相悖，设计偏离成立。**可进入实现**，前提是 R1/R2 纳入设计文本（改设计即可，无需停、无需 Owner 另裁）。

### 9.1 对总控七问的逐条裁定

| # | 问题 | 裁定 | 依据 |
|---|---|---|---|
| 1 | ADR 0036 修订形态：append-only 修订段 vs 另立 ADR/另票 vs 不登记 | **修订段 = 仓库纪律的正确登记形态**（`docs/AGENTS.md:10/:13`；体例先例 ADR 0010 `:363` 等十余处、ADR 0009/0011/0024；同变更集先例 `d7098ed`）。**不应另立 ADR**（单条款次序收窄、解决 ADR 自身内部张力，非独立架构决策；新 ADR 先例均为取代或多条款修订，如 0018→0010、0021→0020、0024→0016）。**不应另票**（`:13` 同变更集义务；另票留下静默矛盾窗口）。**不登记 = 静默矛盾**（ADR `:51`/`:89` 与代码不一致），届时 verdict 应为 reject。契约 §6.4 的「PR 描述登记」形态不合规 | `docs/AGENTS.md:5/:10/:13`；ADR 0010 `:363–410`；`d7098ed` |
| 2 | 决策 4 收窄是否越权 | **clear（以修订段为条件）**。收窄**不改变已批准的设计意图**：窗口、门控 `startOpen()`、派生计数、释放单点、FIFO、三触发点、守卫、观测面/wire 零变化全部原样；被收窄的仅是「先投影全部再泵」的跨 controller 交错次序——且该收窄是让 ADR 自身 `:88` ⑥ 硬门可满足的**唯一**形态，可观察变化严格小于 ADR 登记。它**不是**「tracer bullet 免登记的实现自由度」（改变了已接受决策文本 ⇒ evolution-required，须修订段登记）；它**不需要** Owner 另行裁示或新 ADR（修订段经 PR 合并即为 ADR 修订权威，PR 描述须单列）。若不登记 ⇒ reject（非「必须停」） | ADR 0036 `:39/:51/:71/:88/:89`；§3.1 交叉核验 |
| 3 | Issue ⑥ 与 ADR 后果节优先级 | **Issue ⑥ ≡ ADR 0036 `:88` ⑥（「实施 PR 硬门」）> ADR 0036 `:89`（自标「事件序登记（append-only 范围内的有序变化）」，为描述性登记而非行为要求）**；并与 D2 `:39`「全部既有状态语义不变」、D6 `:71` 零观测变化同向。SA1 hybrid 在不违反任一硬约束下最小化可观察变化：**确认**——≤ 窗口 = HEAD 逐字节/逐事件；> 窗口 = `:51`/`:89`；两分支终态恒等、wire 帧序不变。要求修订段显式写明此优先级（R2b） | ADR 0036 `:39/:51/:71/:88/:89`；Issue `:19/:28/:32` |
| 4 | 协议文档改动合规 | **合规**。单活文档 + 内联 issue 标注 + 零 wire 变化不升版本是 protocol 既定纪律（`:3/:63/:91`；#254 注记 `:516–520`、#295 `:580/:629` 等先例）；§7.1 新句使用 §7.1/§16 既有词汇（`opening`/`targeted` 已见 `:176`、`:533–534`），Issue checkbox #12 逐字要求，ADR 0036 `:84` 明示；§17 落点/体例对齐 `:575–583` 与校验块 `:601–607`，`:612` 不动；§24.5 改述依 `:84`，「或 peer 配置错配」与 D1 `:35` 同向；§15.1/§16 零改动 = `:84`。`docs/AGENTS.md:13`「措辞不得预造实现行为」满足：同变更集实现 | protocol `:3/:63/:91/:116/:516–520/:564–612/:1130–1139`；ADR 0036 `:84` |
| 5 | 公共面与配置面 | **无冲突**。`ReplicationLimits` 新必填成员 = ADR 0036 `:85`「公共配置面 append-only」明示落点，与既有 16 键（#243/#244/#295）同体例（`types.ts:24–57`）；`Partial<ReplicationLimits>` 覆盖入口不受影响，仅测试侧完整 literal 机械补键；minor 非 breaking（`:90`；ADR 0024 `:78`/0027 `:52` 0.x 惯例）；ADR 0012 `:17` 未知键拒绝经 `LIMIT_KEYS` append 保持，`:21` restart-only 经 config-change 重建轨道保持；ADR 0023 服务对象冻结不触及；`DEFAULT_REPLICATION_LIMITS` 仍 `Object.freeze`。Hub「校验并携带不读取」+ 缺省 4 齐平 + 结构守卫 = ADR 0036 `:33/:35` **显式登记**的跨端耦合（有测试锁 C2），不是隐式耦合；Hub 改读本键已明示另票（`:35`） | ADR 0036 `:31/:33/:35/:85/:90`；ADR 0012 `:17/:21`；`types.ts:23–58`；`plugin.ts:181` |
| 6 | 架构边界 | **一致**。ADR 0032 辖 **Hub 侧** edge/session 缝（`:18` 词汇、`:22` OPEN 准入为 edge 职责），peer 侧明示不拆分（`:4`、`:113`）。`PeerNamespaceHost`（`peer-namespace.ts:51–103`）是既有 controller→连接层内部 facet 接口，同模式已承载 `requestConnectionRecovery`（#254，ADR 0010 `:374` 登记为「内部缝」）、`tryBeginInboundAssembly`（#244）、`connectionFatal`；ADR 0036 D3 `:45` 明示「经 `PeerNamespaceHost` 新增成员通知连接层泵一次（内部接口，不在公共面）」。Hub 缝零触及 ⇒ 不存在会话层关注点漏进边缘层；不进 `src/index.ts` | ADR 0032 `:4/:18/:22/:113`；ADR 0036 `:45`；ADR 0010 `:374` |
| 7 | 是否遗漏既有立约 | **无遗漏**。全量 ADR + protocol + CONTEXT 检索：「peer 每连接 OPEN 并发」仅见于 ADR 0036（契约本体）、ADR 0032 A4.3 `:79`（水位原值保留——不动，ADR 0036 `:84` 明示不改 A1–A4）、protocol §24.5 `:1139`（依 `:84` 改述）。protocol §6 `:159`（GOAWAY 停 OPEN）由守卫承接；§7.1 `:176` 不受影响；§22 互通矩阵无需新项（无新代际/capability）；CONTEXT `:182–183` 已更新；ADR 0013/0022 配置表为 chunked 键族不涉；`onConnectionReady` 不在任何规范文档出现（删除无契约影响）；ADR 0010 `:383` 复活序列「终态 → disconnected → 新代 ready → targeted → startOpen」逐 controller 保持 | 见 §3 行 15–25 |

## 10. requiresConflictRecheck

**`true`**。待实现核对项：(a) ADR 0036 修订段与代码、协议修订同 PR 落地且文本与 R2 一致（`docs/AGENTS.md:10/:13`）；(b) protocol §7.1/§17/§24.5 实际 diff 与 §11.1–11.3 逐字一致、§15.1/§16 零 diff；(c) 公共配置面 append-only（`ReplicationLimits` 成员、`DEFAULT_REPLICATION_LIMITS` 新值、`LIMIT_KEYS` append）与既有金标仅机械补键；(d) `PeerNamespaceHost.requestOpenPump` 不进公共面、Hub 侧零改动；(e) 修订未扩大（D1–D3/5–6 不变）；(f) ⑥(c) 硬断言在实现后仍绿。
