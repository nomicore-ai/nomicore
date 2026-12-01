# 相关决议（Relevant Decisions）— issue #486（**实现轮冲突复审 · 终局 diff 复查配套**；原位更新）

> SA8（mabf-sa8）产出。当前轮：dispatch `sa-33866cfb-ce4d-4aa3-aa59-921499c29b74`（role `mabf-sa8`，phase `conflict-gate`，iteration 1）——**被审对象：implementation — 已提交交付 diff `c3ea4977ab5e05c7a501d36a794870a6ff7edebd..c20a36edaa1d762fe364e3a7a044ae68a35a7c42`**（两 commit `17b3237` + `c20a36e`）+ HEAD 文件内容；触发 = 前轮绑定 **B14**（门禁后生产改动重启实现轮复查；SA9-M1 登记该流程门缺口）。
> 前轮：dispatch `sa-fdc4f96f…`（实现轮 iteration 0，verdict `clear`、`requiresConflictRecheck: false`，对象 = SA3 iteration 0 工作树）；再前轮 `sa-887aae47…`（设计后门禁）。本轮按 B14 对最终 diff **全量重审**并逐条裁决门禁后改动 N-1…N-5。
> **当前 verdict：`clear`，`requiresConflictRecheck: false`（交付轮）；`c20a36e` 已放行交付**（冲突报告 §9 / §10）。
> 只摘录与绑定，不重写原义。§一–§三 行号 = 决策文本行号（不变）；§四 行号 = **base `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`**（实现前基线），§四-bis = **交付 HEAD `c20a36e`** 行锚，§四-ter = 门禁后增量行锚。
> 冲突报告：`wiki/raw/task_issue-486_conflict_report.md`（verdict / (a)–(h) 终局处置表 / N-1…N-5 裁决 / D-1 / 冻结面实际 diff / B14 刷新处置）。两文件为同一轮一致结论。
> **Issue #486 comments = 1**：本轮 `gh api` 实读 `7314137827`（`updated_at 2026-12-01T14:22:10Z`，MEMBER）= Controller「MABF 交付登记」（R-batch / R-legacy / R-dead / R-absent-intermediate / R-ctx + AC2 口径 + #485 指针转达 + D-1）⇒ **非 Owner 决策覆盖、无 Owner 反馈**；本轮不创建任何 override。

## 任务标识

- 任务：Issue #486（bug）— doc-runtime union 路径构造节点改由 payload 值驱动（#483 (A)–(F)：同键异载体 F7 误拒 / 错误载体提交 / absent optional E205）
- 被审对象：**implementation（终局 diff）** — 22 文件：生产 6 src（`detached-build.ts` / `mutation.ts` / `mutation-local.ts` / `extract.ts`（注释）/ `carrier.ts`（注释）/ `materialize.ts`（注释））+ `package.json` + 3 测试（A-6 +14 / 契约 25 / helper）+ materialize 设计记录 + 11 个 `wiki/raw/task_issue-486*.md` 流水线产物
- 上游输入：Host 简报 `wiki/raw/task_issue-486.md`（#486 正文 AC 九条）；owner 裁决基线 `wiki/raw/task_issue-483_design_baseline.md`（D1–D6）；SA6 契约；设计（803 行，含 iteration 1/2 修订）；SA2 review；SA4 review（m1–m6）；SA9 standards review（SA9-M1 MAJOR + m1–m5）；SA10 spec review（m1–m3）；SA3 实现报告 iteration 0/1/2；前两轮 SA8 产物
- Worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD `c20a36e…`（== 交付 commit；base = 父 PR #485 head `c3ea497`；#482 交付 `a8c51f5` / `@nomicore/doc-runtime` 0.3.1 在祖先链）
- 冲突基准：`docs/adr/` 全集 35 文件（0001–0036，无 0031）状态行核对：全部「已接受」；0007 仅 Runtime/open/read 条款由 0008 部分取代（与本票相关条款 1/2/4/5/6/7 不在被取代范围）；0003「取代同号联合表示单项草稿」为草案取代、非 ADR；**无整篇 superseded**。另：根 `CONTEXT.md`、`docs/vfsl/**`、`docs/protocols/**`、`docs/integration/**`、模块 `AGENTS.md`（doc-runtime / vfsl / namespace-runtime）、`docs/AGENTS.md`；经 ADR-0007 L114 纳入引用的 `wiki/raw/task_237_design.md` §7.3 错误分类表。**时效**：`git diff --name-only c3ea497..c20a36e -- docs CONTEXT.md` → 0 行。
- 工作区事实（本轮亲证）：HEAD = `c20a36e`；`git diff HEAD -- packages/doc-runtime/{src,test} packages/doc-runtime/package.json` → **空**（交付生产 / 测试路径与工作树逐字节相同）；`git status --porcelain --untracked-files=all` 仅 ` M wiki/raw/task_issue-486_dispatch.md`（Controller 派发日志，非生产）；无 untracked / staged / stash；零 diff 集 Z（§五 B11）在 `c3ea497..c20a36e` 与工作树 tracked + untracked 均 **0 行**。

## 一、决策集摘录（规范权威）

### ADR-0007 逻辑验证与 Yjs Runtime Bridge（`docs/adr/0007-logical-validation-and-yjs-runtime-bridge.md`，accepted）

- 关联点：本票全部五个裁决面的直接母法（构造正确性 / phase-1 载体前置 / set 目标位旧值不读 / E204-E205 分类保持 / 成本模型）。
- 核心条款：
  1. L25：`materializeRoot(derived, snapshot, doc)` 唯一公共物化入口；**内部先执行 `validateLogicalSnapshot`，再构造 detached Yjs 子树**；验证或构造失败零写入。
  2. L27：`applyValidatedMutation` …构造 detached 子树、单次 transaction；`set([])` 走完整 ROOT 清空与重装。
  3. L46：底层能力各自保留领域化结果联合；逻辑校验保留完整 issues；**Yjs 结构与路径/操作错误 fail-fast**。
  4. L54：零写入承诺覆盖所有验证失败和 detached 构造失败；observer no-rollback。
  5. L58（后果）：**「YArray 与 plain array 的逻辑值相同，但实际 Yjs 载体仍被严格区分」**——载体是契约面，不只是实现细节。
  6. L71–81 **#237 条款 1**：普通非空路径 mutation = 沿 live carrier 与 derived structure 导航 → 定位最近必要语义边界 → 边界级校验 → **构造正确的 detached Yjs 值** → 单事务最小 edit → 边界级验证。
  7. L83–91 **条款 2（phase-1 前置）**：mutation 前 committed ROOT 已符合 active schema = **logical values 符合值语义 ∧ carrier topology 符合 YArray / YMap / plain / leaf 声明**；**合法性建立点 = create 全量校验、SCHEMA write/replaceSchema 全量校验、`set([])` 整体替换的 proposed 全量校验**；归纳维持；不引入 committed-generation / validity 缓存状态机。
  8. L93–96 条款 3：`set([])` 条款保持。
  9. L98–107 **条款 4（损坏条款）**：(i) 导航逐跳载体违规响亮拒绝；(ii) 边界内部既存非法仍响亮拒绝；**(iii) set 的目标位旧值不被读取——set 是整值替换，目标位既存非法由本次合法写入整值修复而非拒绝**；(iv) 触达面外既存非法不再被发现（声明的语义让渡）。
  10. L109–114 **条款 5**：零写入 / no-rollback / 禁 write-then-undo 保持；**「E203/E204/E205 分类与错误分类表按 SA1 设计 §7.3 保持」**（纳入引用 `wiki/raw/task_237_design.md` §7.3）。
  11. L116–119 条款 6：A-6 行为等价矩阵硬验收保持。
  12. L121–124 **条款 7（成本模型）**：普通非空路径写成本 ≈ O(path depth + boundary size)；union 边界按边界规模；`set([])` / 顶层退化位 O(ROOT)；owned update 最小化。
  13. L126–159 ADR 0033 / 0034 注记：union 数组目标 / union 容器目标「按本节原文逐字保持」；注记先例均因触达面或校验语义**明文变化**而加。
- 对本任务：条款 4(iii) 在 HEAD 被违反（`mutation.ts:552` 终点 `resolveNode(node, live, logical)` 读旧视角）⇒ 本票**恢复合规**；条款 1「正确」+ 条款 2「carrier topology 属于符合 schema」⇒ 连带面载体值驱动是兑现而非变更；条款 5 ⇒ 分类表文本零变化、E204 触达集只收窄。

### #237 SA1 设计 §7.2 L222 / §7.3 错误分类表（`wiki/raw/task_237_design.md`；经 ADR-0007 L114 纳入引用）

- L222：导航仲裁与 `walkUnion` 纪律一致；**一切 live 状态异常 = 领域 issue**。
- L229：导航载体违规 → ok:false（领域）；**「E204 保留给手造派生物（结构/值树畸形）」**。
- L234：手造派生物（structure 非 root / ref 环 / 缺名 / **两树分歧**）→ E204 pre-commit-internal（committed:false）。
- L235：信封/value 读取面意外异常 → E205 ok:false。
- 性质：`wiki/raw/` 非规范，但 ADR-0007 L114 明文以该表为「保持」对象 ⇒ 分类边是 ADR 引用契约。
- 对本任务：新增 builder `DerivedInvariantError` throw 点必须落在 L234「两树分歧」类且合法派生物不可达，方不构成 R5「新增 E204 入口」。

### ADR-0003 求值器与派生 schema（`docs/adr/0003-evaluator-derived-schema.md`，accepted）

- L18：ROOT 必须 map 形（E310/E311）。
- L22：联合 = 分支列表；匹配语义 **any-of**（重叠成员不构成错误）；路径存在性任一成员出现即存在。
- L23：`discriminator` 为派生**非契约缓存**；**「缓存的缺失/存在不得改变任何可观测行为（含错误输出）」**。
- L24：no-match 诊断报失败距离最小成员（**平局按声明序**）。
- L27：ref 按名引用不内联展开（派生形状）。
- L38（被否）：**联合方案 C（字段并集超集）——语义错误，非取舍**。
- L46：派生 schema 形状变更须走设计修订流程。
- 对本任务：vfsl 零 diff ⇒ any-of / 派生形状原样；D4 声明序 tie-break 与 L24/INV-8 同向；`pickUnionMember` 只读 `members[i]`、`valueLegal` 经 vfsl 公共接缝（其内部判别式缓存 `validate.ts:498-509` 为「仅加速静默接受、不改变任何输出」的既有非契约加速）；选单一成员而非字段并集 ⇒ 非方案 C。

### ADR-0033 / ADR-0034（accepted）— 永久双轨与 union 边界归属

- 0033 L19–23：fast path 闸门（kind=`array` ∧ 值节点 `array`）；**union 数组目标永久回退全量边界路径**；规划层完全不动。L28：fast path 逐新值过 element 子 schema + `buildDetachedValue` 逐值构造。L59：union 穿越的数组写边界提取语义不动。
- 0034 L18–21：Record set/delete 逐 entry fast path；闸门 = map 位非 union；**L21「Record 值位是 union 不影响 fast path：entry 是整值替换，validateValue 对新值做 union 判别即可，不读旧值」**。L59：union map 位 / union 穿越 legacy 不动。
- 对本任务：闸门 `mutation-local.ts:329/428` 与 legacy S5/S6 零 diff ⇒ 本票不扩快 path；fast path F4 构造位仅换节点来源（`BuildSite`），元素/值位 union 时 `buildUnion` 值驱动——与 0034 L21 同构。

### ADR-0008（accepted；#482 相关决议摘录）

- L85–93：普通、可预期、零写入的失败使用领域化结果联合；`DocRuntimeFatalError` branded；**任何 internal fatal 永久关闭写能力、保留读**。
- 对本任务：E204 是 fatal ⇒ 永久关写；基线 D2「不以 E204 处理」的代价论证（503 过高）以此为背景。

### 规范文档（CONTEXT.md / docs/AGENTS.md）

- `CONTEXT.md` L18：`replaceSchema` 提供 `root` 时原样送入 `validateLogicalSnapshot` 与 detached 构造（`buildTopEntries`）——未声明键一律响亮拒绝（**本票不变**：`mapEntries` F7 逐字不变）。
- L118：创建与受控写入负责建立并维持数据不变量——ordinary 写以 phase-1 前置归纳维持（mutation 前 committed ROOT 合法（logical values + **carrier topology**）+ 本次写保持其触达边界合法 ⇒ 写后全局合法）。
- L144：判别联合只有看到判别字段才知道按哪个变体验；**union 容器目标仍走整体验证**。
- L153（ADR-0026）：批量信封各操作仍是最小 edit。
- L202：导航路径与语义边界内的非法数据（**不含被 set 整值替换的目标位旧值——该位由合法写入修复**）仍会被响亮拒绝；合法性重建与 carrier 覆盖面审计已登记 follow-up。
- `docs/AGENTS.md` L5：`wiki/raw/` 非规范契约；L10：显式 amend / supersede；L13：**代码行为变化时更新所述契约变化的规范文档**。
- 对本任务：无任何规范文档陈述「构造期成员选择规则」；L118/L202 所述契约在本票被**恢复**而非改变 ⇒ 零规范 diff 成立（冲突报告 #N10）。

### 模块 AGENTS 契约

- `packages/doc-runtime/AGENTS.md` L10：写支持恰公共 mutation 操作、校验失败零写入；L11：detached 构造后单事务安装，post-write invariant failure is fatal；L14：**公共 API 只经 `src/index.ts`，public-surface guard 逐导出记账**；L18：改 mutation 契约时跑根 `pnpm typecheck` / `pnpm test`。
- `packages/vfsl/AGENTS.md` Boundaries：**保持 carrier 结构与值语义分离，不得加入 Yjs 运行时关注点**；公共 API 只经 `src/index.ts`；两树分歧属 trusted-domain 畸形 → `InternalError`（ADR-0016 先例）。
- 对本任务：`packages/vfsl/**` 零 diff；值合法性判定**委托** vfsl 公共接缝（doc-runtime 不重写值语义解释器）⇒ 分层保持。

## 二、Owner 权威输入（#486 正文 AC + 基线 D1–D6；无 Owner 评论）

| 编号 | 内容 | 位置 | 性质 |
|---|---|---|---|
| D1 | 值驱动原则：detached 构造节点由 S6 proposed 边界值决定；旧 live 视角只用于导航 | 基线 L26 | 原则裁决 |
| D2 | `buildUnion` 成员选择 = 首个按值合法成员（声明序）；值合法性用值树（vfsl validate 家族，`derived.values`；doc-runtime S6 已消费，非新依赖）；**找不到 → 回落首个可构造 + parity 锚，不以 E204 处理（503 代价过高）**；判别式零读取；**覆盖 (B)(E)、`set([])` 与 kind=target 在 union 节点上的全部构造；递归** | L28-32 | 算法裁决 + 范围 + 回落裁决 |
| D3 | (a) set 目标位 / 终段字段 / 数组元素节点 = proposed 按值合法成员的对应节点，不读旧视角（兑现 4(iii)）；(b) live 缺席短路；(c) 导航位保持 #482 R-6/R-7；覆盖 (A)(C)(D)(F) | L34-38 | 算法裁决 |
| D4 | 按值合法成员不唯一 → 声明序首个 | L40 | tie-break |
| D5 | **ADR 零修订**；ADR-0007 不加注记（与 #482 同一裁量） | L42 | 零 ADR 约束 |
| D6 | 文档回写「提取设计记录 **§4.4**（`buildUnion` 构造试验 D5『首个成功成员胜』）」→ 按值合法 + parity 回落；`carrierMismatchIssue` D9① 注释修正 | L44 | 回写目标（**文件指针与内容描述不一致——OQ-7**） |
| §1 缺陷表 L17 | `buildUnion` 首个构造成功成员胜：违反 ADR-0007「构造正确的 detached Yjs 值」；**`materializeRoot`「先 validate 再构造」下按非合法成员载体构造** | L17 | 根因定性（点名 materializeRoot） |
| §1 重要推论 L22 | 「绕开 = 对边界整体 set」对 (B)/(E) 不成立——`set([])` 走 `buildTopEntries` → ROOT union → 同样首可构造 | L22 | 范围推论 |
| 文首义务句 L3 | 基线不得矛盾；**若 SA1 发现基线需修订，先回本 PR 改基线、再实现** | L3 | 流程约束 |
| AC1–AC9 | (A)–(F) 转绿；嵌套写 204；**kind=target / `set([])` 载体正确（`buildUnion` 源头修复；(F) 整体 set 绕开亦同）**；零翻转；A-6 扩容；§4.4 回写 + D9① 注释 + `docs/adr/` 零 diff；0.3.1 → 0.3.2；全绿；测试纪律 + 零新公共 API + PR 不关闭 #483 | 简报 L36-44 | 验收 |

## 三、上游 SA8 决议继承（#482 冲突报告 §I + `_relevant_decisions.md` R1–R18；本票相关者与其**范围界定**）

| # | 原文要点（`task_issue-482_relevant_decisions.md` 行） | 对 #486 的效力 | 范围界定（本轮裁定） |
|---|---|---|---|
| R1 | 零 ADR / 规范 / lockfile / vfsl / 下游 / 公共面 diff（L120） | **继承**（基线 D5 + AC6/AC9 同款） | 全效力 |
| R2 | INV-4 构造性保持：`extract.ts` / `mutation.ts` 零 `discriminator` 读取（L121） | **继承并扩展** | 本票新增义务：`detached-build.ts` 亦零读取（设计 §6 R2 行已承诺） |
| R5 | E204 触达集只收窄不扩张；R-7 不可分离；E204 仅保留给手造派生物 / 两树分歧 + `resolve` 抛错 + 死路径（L124） | **继承** | 「入口」= 可达输入类；新增诊断点若仅手造派生物可达且落在 L229/L234 既定类 ⇒ 非新增入口（冲突报告 S4） |
| R8 | 公共面零变化：`index.ts` 零 diff（L127） | **继承** | 全效力 |
| R9 | vfsl 零改动、两树正交：…零 diff；**不读 `derived.values`（D10）——`admitsPath` 只读结构树**（L128） | **部分继承** | 约束对象 = 导航 seam（`admitsPath` / `probeUnion` / `resolveNode` / `matchesView` / `navigateLive` / `childNodeOf`）；**不覆盖构造 seam**。构造位读值树由基线 D2 L29 / D3(a) 显式授权（冲突报告 S3） |
| R10 | 双轨闸门不动；legacy S5/S6 零改动（L129） | **继承** | 全效力 |
| R11 | 写槽映射零改动；无新稳定码（L130） | **继承** | 全效力 |
| R12 | 文档回写范围：仅设计记录 + 源码头注；不触规范文档（L131） | **继承（目标由 D6 扩展）** | 回写目标 = materialize-root 设计记录 + 源注释（OQ-7 裁定） |
| R13/R16 | 跨票登记义务（门 8，Host 登记）；让渡族如实登记（L132/L135） | **继承** | 本票 R-batch / R-legacy / R-dead 残余须按同纪律登记 |
| R14 | 验证门如实记录；零 fails/skip/only（L133） | **继承** | 全效力 |
| R15 | R-7 / R-14 文案只陈述导航事实，不含「非法」（L134） | **继承** | 文案零 diff |
| R17 | 抛出点归属不变：`UnionViewMismatchError` 仅 `resolveNode` 最外层；`navigateLive` / `childNodeOf` 既有 `DerivedInvariantError` 不改道；`prepareCommit` L440/L465 不改道（L136） | **继承** | 新增 builder throw 点不在 R17 列举的既有抛出点集合内（新位置、新文件）⇒ 需对账而非违反 |
| R18 | 哨兵形态；`navOrReject` 只捕获哨兵、其余上抛；四处调用点（L137） | **继承（实质）** | 实质 = 全部 union 分支导航经同一包装、哨兵专属捕获；第四调用点换函数（`navigateLiveForSet`）仍在包装内 |
| §五 红线 2 | 「不读 `node.discriminator`、不读 `derived.values`」（L142） | **范围同 R9/D10** | 导航/提取 seam |
| §五 红线 5 | 「不改 … `buildUnion` / `mapEntries` / `buildDetachedValue` 输入语义」（L145） | **#482 PR 范围红线，非永久约束** | #482 设计 L47 明示「不改 `buildUnion` / `mapEntries` / `buildDetachedValue` 输入语义、**不做值驱动的终段成员选择（T1）**」——即把该变更让渡给 T1（= #483 → #486）；基线 D2 为 #486 修改三者的权威 |

- #482 设计 L524（被否方案表）：「让**提取器**读值树按值选成员——违反 D10 两树正交纪律与 ADR-0007 分层（结构树提取器不得消费值语义）；且重做 validate」。⇒ 否决对象 = 提取器；本票 `extract.ts` 仅注释、`walk`/`walkUnion` 零行为变化 ⇒ 不触该否决。
- 提取设计记录 D10（`task_doc-runtime-extract-yjs-snapshot_design.md` L35）：「**提取器**零消费 `derived.values` / `derived.index` / `derived.aliasDocs`」——D10 的约束对象 = 提取器。

## 四、代码事实（**base `c3ea497`** 实现前基线，设计后门禁亲证；确认现状，不替代决策文本）

> 下列行号为 **base** 行号（实现前的对照基线）。交付 HEAD 行锚见 §四-bis；门禁后增量见 §四-ter。

- `packages/doc-runtime/src/detached-build.ts`：`buildTopEntries(derived, snapshot)` L44-56（签名；`makeRefResolver` 只解结构 ref；**值树零消费**）；`rootEntries` L65-79（ROOT union「首个成功成员胜」L72-73；非 map/union 成员 `throw Error` L78 → E200/E204 既有收编）；`buildDetachedValue(derived, node: StructureNode, value, path)` L86-93（@internal，`index.ts` 不导出）；`buildValue` L95-132（union → `buildUnion` L129-130；array 元素 `node.element` L112）；`buildUnion` L140-148（**声明序纯结构试构造，首个成功即返回** L142-145；全拒 → F6 单 issue 附首真 issue L147；零 `discriminator` 读取）；`mapEntries` L156-173（快照键迭代；未声明键 F7 L166）；`copyJsonDomain` L182-228（leaf/plain 对任意 JSON 宽容）。
- `buildTopEntries` 六处调用：`materialize.ts:136`、`replace.ts:127`、`create-initial-document.ts:154`、`schema-replace.ts:237`（**replace-root / provided-root 分支**——keep-root 分支 L222-230 仅 extract + validate、**无构造**）、`install-verify.ts:101`（⑥ scratch）、`mutation.ts:433`（`set([])`）。
- `buildDetachedValue` 九处调用：`mutation-local.ts` L291（target）/ L360（record fast）/ L387（record legacy）/ L453（array fast）/ L496（array legacy）/ L560（union array）/ L582（union set）+ `mutation.ts` L454/L476（`prepareCommit` 死分支——`prepareMutation` L199-204 把一切非 `set([])` 路由到 `prepareLocalMutation`）。
- `packages/doc-runtime/src/mutation.ts`：`prepareMutation` catch L219-229（`DerivedInvariantError` → E204 fatal；其余 → E205 `ok:false`）；`navigateLive` L514-553（中间步 L529 传 hint；**末步 L552 `resolveNode(node, live, logical, resolve)` 不传 hint = 读旧视角**）；`UnionViewMismatchError extends DerivedInvariantError` L560-565；`matchesView` L568-577；`admitsPath` L583-605（只读结构树）；`probeUnion` L610-633（零 throw）；`resolveNode` L639-658（哨兵仅 L652 无 hint / L655 无容许）；`carrierCompatible` L683-692（`live === undefined ||` 放行）；`childNodeOf` L694-709（L701 无 hint `resolveNode`；L702/L707 `DerivedInvariantError`）。
- `packages/doc-runtime/src/mutation-local.ts`：`navOrReject` L101-116（仅捕获 `UnionViewMismatchError` → `failIssue([...prefix], …)`，无 `code`；其余 `throw err`）；`descendStructureNode` L125-162；fast path 闸门 L329 / L428；S7 四处 `navOrReject` 调用 L481 / L547 / L571 / L579；S5 `walk` L370 / L472 / L528。
- `packages/doc-runtime/src/index.ts` L13-68：无 `buildTopEntries` / `buildDetachedValue` / `navigateLive` / `UnionViewMismatchError` / `DerivedInvariantError` 导出；`replace-root-content.test.ts:669` 断言公共导出不含 `buildTopEntries`。
- `packages/doc-runtime/src/fatal.ts` L43-52：`DerivedInvariantError`「仅由『合规调用者不可达』的手造派生物诊断点抛出」。`materialize.ts:145-153` / `replace.ts:145-148` 的 `DerivedInvariantError` 收编文案均为 `DOCRT-E204`。
- `packages/doc-runtime/src/install-verify.ts` L458-495：边界重投影核 = `walk(structureNode, live)` + `productEqual(…, proposedBoundary)`（**逻辑比较**；union 分支 any-of 逐成员 L239-245）⇒ 载体正确与否不影响 S9。
- `packages/vfsl/src/index.ts`：导出 `validateLogicalSnapshot`（L108）、`planMutationBoundary` / `applyMutationAtBoundary` / `applyElementwise*`（L137-146）；**`validateSubtree` 未导出**（`validate.ts:768` 模块导出）；`packages/vfsl/package.json` `exports` 仅 `"."`。
- `packages/vfsl/src/validate-patch.ts`：`applyMutationAtBoundary` L929-1015（set 分支 L944-964：`relPath.length===0` ⇒ `proposed = mutation.value`、`boundaryBase` 不读、`plan.kind` 不消费）；`validateBoundary` L1018-1025 → `validateSubtree(derived.values, plan.node, rebuilt)`；`descendValues` L484-487（值树缺 ROOT 别名 → `InternalError`）。
- `packages/vfsl/src/validate.ts`：`validateValue` 入口 `resolveValues(node, ctx)`（ref 分发前解析）⇒ `valueLegal` 对 ref 成员直接可用；`validateUnion` L492-509（ref 成员先解析 L494；**段 0 判别式缓存「仅加速静默接受，不改变任何输出」**）；`validateSubtree` L768。
- `packages/vfsl/src/evaluate.ts`（两树对齐事实）：L123 全标量联合 → 结构 `leaf`；L125 / L318 `t.members.map(...)` 同序；L316 全字面量 → 值侧 `enum`；L320 判别式两侧同源附加；L325 `YMap` 值侧透明；L326-329 `YArray` / `YPlainArray` 值侧 `array`。
- 版本 / 消费：`packages/doc-runtime/package.json` `"version": "0.3.1"`；消费方 `namespace-runtime/package.json:22`、`namespace-registry/package.json:25`、`apps/yjs-server/package.json:20` 均 `workspace:*`；`pnpm-lock.yaml` 对 doc-runtime 仅 `link:`（L34 / L224 / L258）。
- 设计记录：「首个成功成员胜 / 首个构造成功者胜」在 `wiki/raw/` 仅命中 `task_doc-runtime-materialize-root_design.md`（L46 决策表 D5、L413 §4.3 rootEntries 伪码、L454 §4.4 buildUnion 伪码）与历史评审文件；`task_doc-runtime-extract-yjs-snapshot_design.md` §4.4 = 「结构树 ref 解析（D8）」、§4.5.2 = 提交层仲裁（R2.4 #482）、文末 R2.4 节 L801——**无 `buildUnion` 文本**。基线 L8 亦写「extract 设计记录 §4.4（`buildUnion` 构造试验）」（同一指针笔误）。

## 四-bis、交付 HEAD `c20a36e` 行锚与代码事实（本轮亲证；与 SA3 iteration 2 §I2 一致）

- `packages/doc-runtime/src/detached-build.ts`（633 行）：import L37-43（新增 `applyMutationAtBoundary` 公共值 + `ValueSchema` 类型 + `./fatal.js`；无 vfsl 深路径、无 `validateSubtree`）；`BuildSite` L65；`rootBuildSite` L99-107（L102 既有裸 `Error('derived.structure 非 root（手造派生物）')` 逐字；L105 `DerivedInvariantError('值树缺少 ROOT 别名（手造派生物）')`）；`buildTopEntries` L113-125（签名行 L113 与 base L44 逐字；L116-119 既有裸 throw 逐字；L122 `rootEntries(derived, rootBuildSite(derived), …)`；头注 L111-112 = SA9-m4 措辞「六个调用表达式逐字不变」）；`rootEntries` L136-168（**D-1**：L147-151 结构形态前置判定 + 裸 `Error('ROOT 结构节点非 map 形（手造派生物）')` 逐字 → L152 `normalizeSite`；L155-156 `pickUnionMember` → 递归；**L158-164 回落循环直接 `memberSite(n, j)`（SA9-m3，无 `continue`）**；L165 ROOT 回落文案逐字；L167 尾 throw 逐字）；`buildDetachedValue(derived, site, value, path)` L177-184；`buildValue` L186-228；`buildUnion` L239-257（L247-248 选中即返回、不重试；**L250-255 回落循环直接 `memberSite(site, j)`（SA9-m3）**；L256 F6 逐字）；`mapEntries` L267-295（F7 逐字；L288 新 `DerivedInvariantError`）；`makeValueRefResolver` L301-321（L307 环 / L315 缺名）；`normalizeSite` L338-384（L345 root 解包；L347 optional 解包；docblock L333-337 闭集 `(leaf, scalar|enum|pattern|int|range|union)` `(plain,array)` `(union,union)`；**L363-367 union 折叠收窄为 `structure.kind === 'leaf'`（SA9-m2，`(plain, union)` → L383）**；L375 成员数；L383 kind 对）；`memberSite` L387-394（L391 `DerivedInvariantError`，前轮已存在、文案不变）；`pickUnionMember` L398-404；`valueLegal` L410-417；`resolveUnionSite` L422-435（L432 `i ?? 0`）；`resolveBuildSite` L446-477；`childBuildSite` L480-490；`elementBuildSite` L493-497。`new DerivedInvariantError` 15 处；`code:` 0 处；`discriminator` 0 处；`derived.values` 代码读取仅 L104 / L314。
- `packages/doc-runtime/src/mutation.ts`（1067 行）：`prepareMutation` 路由 L203-226 与 base 逐字；E204/E205 收编 L228-236 文案逐字；`prepareCommit` L432-490（L441 `buildTopEntries(derived, proposed)` 不变；L448 / L477 `navigateLive(rootMap, rootStructureNode(derived), …)` 保留；L462 / L487 `resolveBuildSite(derived, rootBuildSite(derived), …)` 死分支最小修订）；`navigateLive` L531-537（签名逐字节 = base L514-520；委托 `navigateSteps(…, true)`）；**`navigateLiveForSet` L549-558（SA4-m1：`const step = navigateSteps(…, false); return { node: step.node };`，声明类型 `{ node: StructureNode }` 与实际一致）**；`navigateSteps` L562-612（`readStep` L580 恒真门控 L588-591 / L598-601；三处 `DerivedInvariantError` 文案 L584 / L597 / L606 逐字 = base L532 / L543 / L550；终段三元 L608-610）；`UnionViewMismatchError` L618-623 IDENTICAL（抛出仅 L710 / L713）；`matchesView` L626 / `admitsPath` L641 / `probeUnion` L668 / `resolveNode` L697-716 / `carrierCompatible` L741 / `childNodeOf` L752-767（L760 / L765 文案逐字）全部 IDENTICAL（末 hunk 止于 L610）。全文件 `derived.values` / `discriminator` 0 命中。
- `packages/doc-runtime/src/mutation-local.ts`（645 行）：`navOrReject` L110-125 IDENTICAL；`descendStructureNode` L134-171 零 diff；12 条 `DerivedInvariantError` 文本 IDENTICAL；闸门 L340 / L449 IDENTICAL；S5 `walk` L386 / L494 / L556、S6 `applyMutationAtBoundary` 调用行 L296 / L392 / L499 / L567 IDENTICAL；7 处构造点 = L302（target `{ node: targetNode, valueNode: plan.node }`）/ L371-376（record fast `childBuildSite`）/ L403-408（record legacy）/ L475-480（array fast `elementBuildSite`）/ L515-517 + L524（array legacy `elementBuildSite(resolveBuildSite(…, [], proposedBoundary))`）/ L586-588 + L593（union array `plan.relPath`）/ L615（`navOrReject(…, navigateLiveForSet …)`，仅消费 `.kind` / `.issues`）+ L617-623（union set `resolveBuildSite`）。
- `packages/doc-runtime/src/schema-replace.ts`（零 diff）：L255-268 `DerivedInvariantError` → E204；L269-279 其余 → E206；`packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts` L640-680 注入路径 δ 锁「`structure.node=42` → E206」（DENY 路径，零 diff；`packages/namespace-runtime` 全树 0 行）。
- 测试面：`issue-237-path-localized-validation-red.test.ts` +74/−0（14 条 `CASES` + 成功分支 L648 `expectCarrierTopology`；删除行 0）；`issue-486-carrier-topology-helper.ts`（289 行；仅 import `vitest` / `yjs` / `@nomicore/vfsl` 公共面；L204-212 P1 `legal.length > 0`；L213 D4 `legal[0]`；L243 `continue`（SA4-m2））；`issue-486-union-payload-driven-contract.test.ts`（569 行 / 25 tests；仅 import `../src/index.js` 公共面 + `@nomicore/vfsl` 公共面 + helper；新增 `expectProposedOracle`（SA10-m1）；P2 `issue.path` 完整 `payloadPath` 前缀（SA10-m2）；零 `vi.mock` / `readFileSync` / `.only` / `.skip` / `.todo` / `it.fails`）。
- 版本：`packages/doc-runtime/package.json:3` `"version": "0.3.2"`（numstat `1 1`，恰一行）；`pnpm-lock.yaml` 零 diff（doc-runtime 仅 `link:` L34 / L224 / L258）；消费方三处 `workspace:*`。
- `evaluate.ts`（`packages/vfsl`，零 diff）可达性事实：结构 `plain` 仅由 `YPlainArray` 产出（L140；`terminalOf` L225），其值侧恒 `{kind:'array'}`（L327-328）⇒ 合法派生物不存在 `(plain, union)`；union 两侧成员以 `t.members.map(…)` 同序稠密产出（L125 / L318）⇒ 合法派生物成员数组无空洞。

## 四-ter、门禁后增量行锚（前轮被审工作树 → `17b3237` → `c20a36e`；裁决见冲突报告 §3.2）

| # | 文件 / 行（`c20a36e`） | 增量 | 来源 |
|---|---|---|---|
| N-1 | `mutation.ts:549-558` | `navigateLiveForSet` 返回 `{ node: step.node }`（原裸 `LiveStep`，携带末步未推进的父位 `live`）；docblock 改写 | SA4-m1 / SA3 I1-1（`17b3237`） |
| N-2(i) | `detached-build.ts:358-371`（docblock L360-362） | `normalizeSite` union 折叠收窄为 `structure.kind === 'leaf'`；`(plain, union)` → L383 `DerivedInvariantError` | SA9-m2 / SA3 I2-1（`c20a36e`） |
| N-2(ii) | `detached-build.ts:158-164` / `:250-255` | 两处回落循环 `continue` → `memberSite(n\|site, j)`（既有抛出点 L391） | SA9-m3（`c20a36e`） |
| N-2(iii) | `detached-build.ts:111-112` | 头注「六个调用表达式逐字不变」 | SA9-m4（`c20a36e`） |
| N-3 | `issue-486-union-payload-driven-contract.test.ts`（+77/−19） | `expectProposedOracle` 逐案 proposed 全量 oracle；P2 `issue.path` 完整前缀 | SA10-m1/m2（`c20a36e`） |
| N-4 | `task_issue-486_design.md` §7.7 / 附 A / §7.9 / §13.1 / §14；`task_doc-runtime-materialize-root_design.md` §4.3 L403-408 + L420 / §4.4 L508-514 / R2.5 L1038-1051 | `navigateLiveForSet` 契约文本；§4.3 历史标记 + 前向指针；成本措辞收窄为「每个 union 局部、固定 schema 下渐近同阶」 | SA9-m1/m5、SA10-m3（`c20a36e`） |
| N-5 | `issue-486-carrier-topology-helper.ts:243` | `walkSite` map 分支 `return` → `continue` | SA4-m2 / SA3 I1-1（`17b3237`） |


## 五、绑定约束与终局处置（B 编号与冲突报告 §8 一致；处置 = 本轮在最终 diff 上的核对结果）

| # | 约束 | 依据 | **终局 diff 处置**（证据见冲突报告 §3.1 / §3.2 / §四-bis） | 交付轮效力 |
|---|---|---|---|---|
| B1 | **D6 回写目标钉死 materialize-root 设计记录**（§4.4 D5 / L46 / §4.3 L413 / 文末 R2.5 块）+ 源注释（`extract.ts` D9① / `carrier.ts` / `detached-build.ts` 头注 / `materialize.ts` 头注）；**不改** `task_doc-runtime-extract-yjs-snapshot_design.md`；基线文件不改；PR #485 指针修正为 Host 非阻塞登记动作 | 基线 D6 L44 + L3；内容唯一命中；DENY LIST | ✅ 回写 + 四处注释落入交付 diff；§4.3 历史标记 + 前向指针（SA9-m5）使记录内部自洽；extract 记录 / 基线 / #482 / #237 产物零 diff（I-7 ⑤）。指针修正文本**已由登记评论 `7314137827` 转达**；#485 侧落笔 = Host 非阻塞 | 回写闭合；#485 落笔非阻塞 |
| B2 | 连带面如实标注（`schema-replace.ts:237` = replace-root 分支；keep-root 非连带面） | 代码事实 §四；CONTEXT.md L18 | ✅ 设计 iteration 1 已更正；`schema-replace.ts` 零 diff | 已闭合 |
| B3 | **连带面可观察变化仅限载体**；门 5 若翻转**不得修改零翻转锁测试**，须回设计 | ADR-0007 L25 / L58；基线 D1 | ✅ 零翻转锁全部零 diff（含 SA7 δ）；`gate4-zeroflip` 21 files / 312 tests ✓、`gate7` 496 / 6123 ✓（SA3 iteration 2，日志晚于最后源码编辑）；唯一被改既有测试 = A-6 扩容（删除行 0）；N-2 两处新 E204 入口未翻转任何锁 | 常驻 |
| B4 | **导航 seam 结构树-only**（零 `derived.values` / 零 `discriminator`；`navigateLive` 签名与行为逐字不变） | #482 R9 / R2 / D10；基线 D3(c) | ✅ `mutation.ts` / `mutation-local.ts` 0 命中；七导航函数 + `prepareMutation` + `commitPrepared` + `navOrReject` IDENTICAL；`navigateLive` 签名逐字节 = base，`readTerminal=true` 下循环体 32/32 行逐字节 = base（规范化比对；N-1 后复核） | 常驻 |
| B5 | **值合法性委托 vfsl**（`valueLegal` = 公共 `applyMutationAtBoundary`；`validateSubtree` 不导出；builder 零 `discriminator`） | 基线 D2 L29；ADR-0007 分层；vfsl AGENTS；ADR-0003 L23 | ✅ `detached-build.ts:410-417`；`validateSubtree` / `InternalError` 0 命中；vfsl 零 diff | 常驻 |
| B6 | **E204 触达集不扩张**（新增 throw 仅 `detached-build.ts`；既有文本 / 通道零 diff；哨兵仅 `resolveNode`；`navOrReject` 不变；`prepareCommit` 不改道；无新码） | ADR-0007 条款 5 → #237 §7.3 L229/L234；#482 R5 / R17 / R18 / R11 | ✅ 7 基线文件计数逐文件相同、全部 throw 文案逐字；唯一新增文件 `detached-build.ts`（15 处，含 walker 下钻 O-1）；**门禁后新增两处 E204 入口（N-2(i) `(plain,union)` → L383 / N-2(ii) 稀疏成员 → `memberSite` L391）均仅手造派生物可达、落 L234「两树分歧」既定类、复用既有抛出点 ⇒ 非新入口类，合法派生物 E204 可达集零变化**；D-1 保持既有裸 throw 通道（E200 / E206 / E201-D） | 常驻 |
| B7 | §9.2 措辞修正 | 代码事实 §四；R17 | ✅ 设计 iteration 1 已修正；实现与修正后语义一致（`navigateLive` 循环后无 hint `resolveNode` 保留） | 已闭合 |
| B8 | **D2 回落保真**（声明序首个可构造 + F6 逐字；不跨成员重试；walker 取成员 0） | 基线 D2 L30；设计 §7.4 | ✅ `buildUnion` L247-256 / `rootEntries` L155-165 / `resolveUnionSite` L432；N-2(ii) 只改手造稀疏形态的失败形态，合法派生物回落 = 首可构造 + F6 逐字不变 | 常驻 |
| B9 | **回落登记**（R2.5 明示两类处置 + 与 L234 关系；P1 对 A-6 全部成功用例强制；红-1 先证） | 基线 D2 L30 + §3 L57；#482 R16 | ✅ R2.5 块逐项（materialize 记录 L1027-1051，含 SA4-m3 实现注记）；helper P1 + A-6 全量 40+14（`gate2` 69/69）；红-1 日志 55 passed（iteration 0） | 已闭合 |
| B10 | **残余登记**（R-batch / R-legacy / R-dead 评论 + 回填；AC2 限定单操作链式） | #482 R13 / R16；ADR-0026 CONTEXT L153 | **已执行**：登记评论 `7314137827`（本轮 `gh api` 实读）含 R-batch / R-legacy / R-dead + R-absent-intermediate / R-ctx + AC2 口径限定。建议刷新评论 commit 指针 `17b3237` → `c20a36e`（非阻塞，非决策面） | 已执行；指针刷新非阻塞 |
| B11 | **零 diff 集**（tracked + untracked）；`replace.ts` / `create-initial-document.ts` / `schema-replace.ts` 零 diff；闸门 / S5·S6 零 diff；`buildTopEntries` 签名不变 | 基线 D5；AC6/AC9；#482 R1 / R8 / R10 | ✅ Z 集（本轮扩展至 `docs` 全树 + `read.ts` / `window.ts` / `tx-guard.ts` / `resolve.ts` / `xml-*.ts` / `doc-runtime/AGENTS.md` / `tsconfig.json`）tracked + untracked **0 行**；三文件零 diff；闸门 L340/L449 + S5/S6 调用行 IDENTICAL；签名行逐字 | 常驻 |
| B12 | **版本**恰一行 0.3.2；lockfile 零 diff；消费方 `workspace:*` | AC7；基线 §4 L67 | ✅ | 已闭合 |
| **B13** | **文本对齐（非阻塞）**：设计 §7.5 L304「`n = normalizeSite(site)`」→ 对齐实现序「先既有结构形态前置判定（R2-M1 裸 throw 通道逐字保留），再 `normalizeSite`」；SA3 §8 D-1 已登记 | 冲突报告 D-1 ②③ | ✅ 已写入设计 §7.5 L306 + materialize 记录 R2.5 L1049-1051（SA4-m3，`17b3237`） | 已闭合 |
| **B14** | **交付 diff 恒等 + 门禁后改动重启复查**：交付 commit 的生产路径必须与被审 diff 逐字节相同；任何门禁后生产改动（含 SA4/SA9 要求的修订）⇒ 重启实现轮冲突复查 | 前轮冲突报告 §8；AC5；SA9-M1 | ✅ **已满足并闭合于 `c20a36e`**：本轮被审对象 = 已提交 `c3ea497..c20a36e` 全量（含最终 `mutation.ts` / `detached-build.ts` blob）；HEAD = `c20a36e`，生产 / 测试路径 `git diff HEAD` 空；门禁后改动 N-1…N-5 逐条裁决 0 hard-conflict / 0 evolution-required；自 `c20a36e` 后零生产改动 | **已闭合**（常驻规则保留） |
| **B-PR** | PR 体不含 `Closes #483` / `Fixes #483`；SA3 §9 建议 commit message 可采纳（0 命中） | AC9；设计 L625 门 9 | 两条 commit message 关键字 0 命中（均 `Refs #483（不关闭）`）⇒ 可采纳；PR 体由 Host 开 PR 时自检，SA9 核对 | Host 执行 |

## 六、不可越界项（红线；交付后沿用）

1. 不改任何 `docs/adr/**`、`docs/vfsl/**`、`CONTEXT.md`、`docs/protocols/**`、`docs/integration/**`（B11；D5）。
2. 不读 `node.discriminator`（含 `detached-build.ts`）；导航 seam 不读 `derived.values`（B4）；不改派生表示 / any-of / `drillStep` / `validateSubtree` 导出面（B5 / B11）。
3. 不改 E201/E203/E204/E205（及 schema-replace E206）分类表文本与边定义、`committed` 语义；不在合法派生物可达面新增 E204；既有抛出点不改道——**含**「ROOT 结构节点非 map 形」裸 throw（E200 / E206 / E201-D）与 SA7 δ 锁（D-1；O-3 预存在不对称不在本票对齐）（B6）。
4. 不改公共导出、`MutationIssue` / `ApplyValidatedMutationResult` 形状、稳定码集合（B6 / B11）。
5. 不改 fast path 闸门、legacy S5/S6、S9（`install-verify.ts`）、`fatal.ts`、`read.ts` / `window.ts` / `xml-*.ts` / `tx-guard.ts` / `resolve.ts`（B11）。
6. 不改基线文件、不改 #483 正文、不改 `task_doc-runtime-extract-yjs-snapshot_design.md`、不改 #482 / #237 历史 SA8 产物（B1）。
7. 不把 D2 回落扩展为跨成员重试；不把回落用于任何合法可达输入（P1 强制）（B8 / B9）。
8. 不改 `pnpm-lock.yaml`、根 `package.json`、`devEngines`；pnpm 一律 `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`（B11 / B12）。
9. 不改任何零翻转锁测试（设计 DENY L512 全列，含 `packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts`）（B3 / D-1 ④）。
10. `c20a36e` 之后任何生产改动 ⇒ 重启实现轮冲突复查（B14 常驻规则；`c20a36e` 本身已放行）；PR 不关闭 #483（B-PR）。
