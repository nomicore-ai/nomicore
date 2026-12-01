# 相关决议（Relevant Decisions）— issue #482（设计 iteration 1 + 实现轮冲突门禁配套）

> SA8（mabf-sa8）产出。**当前被审对象：implementation**（dispatch `sa-13b4a444-a05f-43bd-b011-eea798340194`，phase `conflict-gate`，iteration 1；对 HEAD `6517fa4` 上未提交 diff 的复查）——实现轮逐条核对见 **§六**；设计轮 dispatch `sa-27232c80-04ab-4b6f-b467-69322b095947`（iteration 1）。
> 只摘录与绑定，不重写原义；行号 = 本 worktree 文件行号（§三 为设计轮 HEAD 行号；§六 为交付树行号），按编号回查原文。
> 冲突报告：`wiki/raw/task_issue-482_conflict_report.md`（§I = 实现轮当前结论；§1–§10 = 设计轮记录）。两文件为**当前一致结论**（原位更新，不堆叠历史 iteration 作为当前结论）。

## 任务标识

- 任务：Issue #482（bug）— `extractYjsSnapshot` union 提取改为接受成员视角深合并（修 keep-root 误判 / union 边界 fatal）+ mutation-local 边界快照消费面审计
- 被审对象：**当前 = 未提交 worktree diff**（SA3 iteration 0：`extract.ts` / `mutation.ts` / `mutation-local.ts` / `package.json` 0.3.1 / 三测试文件 / 设计记录 R2.4 回写）；上游设计 = `wiki/raw/task_issue-482_design.md`（SA1 **iteration 1**：K1–K8；审计裁决 R-1…R-14；导航加固 R-6 / R-7 / R-12 / R-13 / R-14；`probeUnion` / `admitsPath` 规格）
- 上游：`wiki/raw/task_issue-482.md`（Host brief；票面「裁决」节 owner 2026-12-01 确认为权威）、Owner 评论 `7302861101`（`updated_at 2026-12-01T06:25:47Z`，`welltop-jim-wang`，`MEMBER`；AC 3 路线 = INV-4 保持、零 ADR diff）、`wiki/raw/task_issue-482_sa6_contract.md`（verdict approve）、`wiki/raw/task_issue-482_sa3_impl.md`（实现报告）、`wiki/raw/task_issue-482_dispatch.md`；SA2 review `wiki/raw/task_issue-482_sa2_review.md`（**现为 iteration 1 复评：approve，0 BLOCKER / 0 MAJOR / 2 MINOR N-1 / N-2**；设计轮所记「仍为 iteration 0 内容」已过时）
- Worktree：`/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482`，HEAD `6517fa4aa803d90badcf457b74caba719dc15689`（== `origin/main`）
- 冲突基准：`docs/adr/` 全集 **35 个文件（0001–0036，无 0031）逐个核对状态行**：全部「已接受」（0015 / 0035 为「提议」；0007 的 Runtime/open/read 条款由 0008 部分取代；无整篇 superseded）+ 根 `CONTEXT.md` + `docs/vfsl/**` + `docs/protocols/**` + `docs/integration/**` + 模块 `AGENTS.md`（doc-runtime / vfsl / namespace-runtime）+ `docs/AGENTS.md`——**实现轮零 diff，决策集与设计轮完全相同**
- 工作区事实（实现轮亲证）：零 diff 命令 `git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` 输出为空，且 `git status --short --untracked-files=all -- <同集>` 为空；staged 为空；生产源码 diff 仅 `extract.ts` / `mutation.ts` / `mutation-local.ts` / `package.json`（恰一行版本）

## 一、决策集摘录（规范权威）

### ADR-0003 求值器与派生 schema（`docs/adr/0003-evaluator-derived-schema.md`，accepted）

- 关联点：K4（INV-4 构造性保持 / 「非方案 C」/ 零 ADR diff）的直接母法；`admitsPath` 对 union 的 any-of 结构展开的依据。
- 核心条款：
  1. L22：基础表示 `{ kind: 'union'; members: StructureNode[] }`；**匹配语义 any-of**（重叠成员不构成错误）；**路径存在性为任一成员出现即存在**。
  2. L23：判别式检测为派生**非契约缓存** `discriminator`；**「缓存的缺失/存在不得改变任何可观测行为（含错误输出）」**。
  3. L24：no-match 诊断报失败距离最小的成员，消息标注「联合成员 i/N」。
  4. L38（被否方案）：**「联合方案 C（字段并集超集）：丢失互斥信息，接受不属于任何成员的数据——语义错误，非取舍」**。
  5. L46：派生 schema 形状变更须走设计修订流程（公共契约）。
- 对本任务：#482 不改派生表示、不改 any-of、validate.ts 零改动；「并集」只发生在 extract 投影层 ⇒ 条款 1–3 原样、不是 L38 方案 C。`admitsPath`（设计 §7.6.3）union 分支「任一成员可容许」是 L22「路径存在性任一成员出现即存在」在 doc-runtime 导航侧的只读镜像（与 vfsl `drillStep` L166–169 同构），不是对条款 1 的修改。

### ADR-0007 逻辑验证与 Yjs Runtime Bridge（`docs/adr/0007-…md`，accepted；含 #237 修订节与 0033/0034 注记）

- 关联点：extract 职责、validated mutation 管线、损坏条款、fatal 分类——设计 §6 / §7.5 / §7.6 / §9 / §10 的直接约束。
- 核心条款：
  1. L24：`extractYjsSnapshot(derived, doc)`：只读取固定 ROOT，**严格验证实际 Yjs 载体并提取普通逻辑 ROOT**；首个结构错误立即停止。
  2. L27：`applyValidatedMutation`：……构造 detached 子树、单次 transaction；返回后重新提取并与 proposed 校验；**偏离属于已提交 fatal，不回滚**。
  3. L46：底层能力各自保留领域化结果联合；逻辑校验保留完整 issues，**Yjs 结构与路径/操作错误 fail-fast**。
  4. L54：**零写入承诺覆盖所有验证失败和 detached 构造失败**；observer no-rollback。
  5. L71–81 **条款 1**：普通非空路径 mutation = **沿 live carrier 与 derived structure 导航**（逐跳局部载体检查）→ 定位最近必要语义边界 → 只把该边界投影为局部 logical 值 → detached 重建 → 边界级校验 → **构造正确的 detached Yjs 值** → 单事务最小 edit → 只验证受影响边界。**导航语义**：确定路径下钻，无真值语义、无路由、无执行；写意图（mutation path）是导航输入。
  6. L83–91 条款 2：phase-1 前置假设；不引入 committed-generation / validity 缓存状态机。
  7. L98–107 **条款 4（损坏条款）**：(i) 导航逐跳载体违规响亮拒绝（ok:false、零写入）；(ii) 被提取/重建/校验的边界内部既存载体/值域非法仍响亮拒绝；(iii) set 目标位旧值不读；(iv) 触达面外既存非法不再被发现（**声明的语义让渡；合法性重建另票，ADR-0010 follow-up**）。
  8. L109–114 **条款 5**：零写入 / no-rollback / **禁 write-then-undo**保持；边界级偏离 → E201-C；校验无法运行 → E201-D；**「E203/E204/E205 分类与错误分类表按 SA1 设计 §7.3 保持」**（纳入引用 `wiki/raw/task_237_design.md` §7.3 表）。
  9. L116–124 条款 6 / 7：A-6 行为等价矩阵硬验收；成本模型。
  10. L126–159 ADR 0033 / 0034 注记：注记先例均因「触达面 / 校验语义明文变化」而加；「union 数组目标……按本节原文逐字保持」；「union 容器目标……按本节原文逐字保持」。

### #237 SA1 设计 §7.2 L222 / §7.3 错误分类表（`wiki/raw/task_237_design.md` L222 / L226–237；经 ADR-0007 条款 5 纳入引用）

- L222：「导航仲裁与 `walkUnion` 纪律一致（声明序、载体前置、必填软拒、成员 0 回退）；**一切 live 状态异常 = 领域 issue**。」
- L226：结构守卫拒绝（未知字段/终态/段型）→ ok:false。L229：导航载体违规 → **ok:false（领域）**；「**E204 保留给手造派生物（结构/值树畸形）**」。L230：边界提取 issue → ok:false。
- L234：手造派生物（structure 非 root / ref 环 / 缺名 / 两树分歧）→ **E204 pre-commit-internal（committed:false）**。
- L235：信封/value 读取面意外异常 → E205。L236：observer 抛错 → E203 committed:true。L237：S9 边界偏离 / 验证未能运行 → E201-C/D。
- 性质：文件属 `wiki/raw/`（非规范），但 ADR-0007 L114 明文把 §7.3 表作为「保持」对象 ⇒ 表中分类是 ADR 引用契约。
- 对本任务：R-7（union 无匹配 / 无容许匹配）与 R-14（全部视角匹配成员为 `YLeaf` / `YPlainArray` 终态）都是把 HEAD 落错边的「live 状态异常」移回 L222 既定边；分类表**文本与边定义零变化**，E204 触达集只收窄。

### ADR-0008 NamespaceRuntime（`docs/adr/0008-…md`，accepted）

- L69：ROOT write 按 ADR 0007 validated mutation 管线；L85–93：**普通、可预期且零写入的失败使用领域化结果联合**；`DocRuntimeFatalError` branded（committed / phase）；任何 internal fatal 永久关闭写能力、保留读。

### ADR-0010（accepted）#237 修订节 L333–361

- L343–347：后续普通业务写按路径级/边界级校验：导航路径与语义边界内的非法数据**仍会被响亮拒绝**；触达面外不再被发现。
- L349–361 follow-up：(a) **合法性重建机制另票**（含 carrier topology——T1 让渡族的先例登记位）；(b) carrier validation 覆盖面审计。

### ADR-0033 / ADR-0034（accepted）— 永久双轨与 union 边界归属

- 0033 L19–23：fast path 闸门；**「union 数组目标（`A[] | B[]`）……永久回退既有全量边界路径。双轨是有意保留」**；「规划层完全不动」。L59：union 穿越的数组写边界提取语义不动。
- 0034 L20：map 位为 union → 回退 legacy 全量路径（永久双轨）。L59：union map 位、union 穿越的写 legacy 路径不动。
- 对本任务：`admitsPath` 的 array 分支只服务**穿越** union 持有数组（R-13，kind=`union` 边界）；闸门代码（`mutation-local.ts:305/404`）与 legacy S5/S6 零改动。

### vfsl `drillStep`（`packages/vfsl/src/validate-patch.ts` L126–190；代码事实，ADR-0003 L22 的实现）

- L138–152 map：精确字段优先、未中则 `<key>` Record 槽放行；L153–158 array：整数非负下标 → `element`；**L166–169 union：`for (const m of n.members) expand(m)`——「任一成员出现即存在（ADR 0003 §3）」**；L172 leaf / plain / xml-fragment / root 终态不接纳。
- L341：`drill.out.size === 0` 才拒绝（全成员皆不容许）；L197–203 `structureRejectMessage` 对 leaf / plain / xml-fragment 终态 → 领域拒绝「路径不存在」。
- 对本任务：设计 `admitsPath` 与之同构（冲突报告 §3.2）；R-14 边界 = 「plan 按 any-of 全成员结构放行 + 导航按值成员视角拒绝」的预存在不对称，本票未扩大。

### 规范文档（vfsl / CONTEXT / protocols / integration）

- `docs/vfsl/v1-spec.md` L210–213：对象形联合**键空间为各成员字段键集之并集（封闭）**；字段匹配校验属语义层。
- `docs/vfsl/schema-authoring-guide.md` L193：联合对象的键空间是所有成员字段的并集，但具体值仍须完整匹配其中一个成员。
- `CONTEXT.md` L144（判别联合只有看到判别字段才知道按哪个变体验；union 容器目标仍走整体验证）；L150（校验失败 → 400 且文档不变）；L163–167（判别联合 / 封闭对象）；L202（边界内非法**仍会被响亮拒绝**，触达面外不再发现；合法性重建与 carrier 覆盖面审计已登记 follow-up）。
- `docs/integration/hub-peer-deployment.md` L169：keep-root——保留的旧 root 必须通过新 schema 校验；兼容演进不带 `root` 即成功。
- `docs/protocols/instance-replication-v1.md`：无 extract / E204 / 导航条款。
- `docs/AGENTS.md` L5：`wiki/raw/` 非规范契约；L10：显式 amend / supersede；L13：代码行为变化时更新所述契约变化的规范文档。

### 模块 AGENTS 契约

- `packages/doc-runtime/AGENTS.md` L9–14：读 schema 无关；写支持恰公共 mutation 操作、校验失败零写入；**post-write invariant failure is fatal, not a recoverable validation result**；**公共 API 只经 `src/index.ts`，public-surface guard 逐导出记账**。L18：改动 mutation 契约时跑根 `pnpm typecheck` / `pnpm test`。
- `packages/vfsl/AGENTS.md` L12：**保持 carrier 结构与值语义分离，不得加入 Yjs 运行时关注点**；L14：稳定错误码 / issue 顺序 / path 报告是兼容行为。
- `packages/namespace-runtime/AGENTS.md`：ordinary validation failures zero-write；internal fatal 永久关闭写、保留读。
- `packages/doc-runtime/src/fatal.ts` L43–52（代码事实）：`DerivedInvariantError` 文档语义 = **仅由「合规调用者不可达」的手造派生物诊断点抛出**；基类零 diff（设计 DENY）。

## 二、Owner 权威输入（票面「裁决」节 + 评论 `7302861101`）

| 编号 | 内容 | 性质 |
|---|---|---|
| 裁决① | 方案 = 键空间并集提取，不读判别式；试验全部成员、不在首个接受处短路；`node.discriminator` 对提取器死数据（INV-4）；ADR-0003 §3 零触碰；**本票不改任何 ADR** | 方向裁决 + 零 ADR diff 约束 |
| 裁决② | 深合并（Y.Map 投影递归 / Y.Array 按下标 / 标量·XML 取首）；写入经 `putSnapshotKey`（D13） | 算法裁决 |
| 裁决③ | 仲裁出口不变（全拒 → 声明序首真 issue；全软拒 → 回退成员 0）；合并只作用于「≥1 成员接受」路径 | 冻结面 |
| 裁决④ | 文档回写**非 ADR**；回写须明示非方案 C；**ADR-0007 不加修订注记** | 非规范回写授权 |
| 裁决⑤ | mutation-local 消费面审计并入本票：三处消费逐一列可达分歧清单并逐项裁决 | 范围扩展 |
| 范围边界 | 未被任何成员声明的键仍不进快照（D4，pre-existing，本票不修）；版本 patch 0.3.0 → 0.3.1、无需重 pin；跨仓 follow-ups 不在本票 | 让渡 + 范围 |
| AC | 提取语义 4 条 / 下游回归 3 条 / 审计 2 条（**每个盲区：加固 + 回归锚，或显式让渡；超出 PR 体量另立 ticket 并在 issue 评论登记**）/ 文档与发布 3 条（含零 ADR diff）/ 验证门 | 验收；**审计 AC 第 2 条是 SA1「不加固、扩范围让渡 T1」裁定的权威路径** |
| 评论「Proposed AC 3」 | INV-4 保持，或显式修订 ADR-0003——二选一不得静默 | 设计选「保持」 |
| 评论「Proposed AC 5」 | 「namespace-runtime 重 pin」 | 与票面「无需重 pin」不一致——**票面为准**；跨仓依赖链升级属 follow-up |

## 三、代码事实（iteration 1 亲证，确认现状，不替代决策文本）

- `packages/doc-runtime/src/extract.ts`：全文件**无任何 `discriminator` 读取**（唯一出现 L158 注释）；`walkUnion` L160–177（L169 首接受者胜）；L88–89 docblock 陈旧（RA6，K6 回写修正）。
- `packages/doc-runtime/src/mutation.ts`：`prepareMutation` 唯一 catch L215–225；`prepareCommit` L420–475 的 `navigateLive` 调用 L436 / L461 为 #237 后死路径；**`navigateLive` L510–545**（L520 循环；L522 / L535 载体不一致 → `DerivedInvariantError`；**L543「validated path 穿越不可下钻结构终态」**）；**`resolveNode` L547–563**（声明序首匹配；L557 递归在循环内；**L562 抛「validated union 无 live/logical 匹配成员」**）；`childNodeOf` L590–605（L598–601 Record 槽优先；L604 缺字段抛）。
- `packages/doc-runtime/src/mutation-local.ts`：S7 `navigateLive` **四处** L456（array legacy，空路径终点解析）/ L520（array）/ L542（父位）/ L549（目标位）；L458 / L522「array 目标结构节点非 array（两树分歧）」→ E204 保持；fast-path 闸门 L305 / L404。
- `packages/vfsl/src/validate-patch.ts`：`drillStep` L126–190（见 §一）；L341 `out.size === 0` 拒绝。`evaluate.ts` L130–140：`YLeaf → {kind:'leaf'}`、`YPlainArray → {kind:'plain'}`、全标量联合 → leaf。`derived.ts` L26–33 `StructureNode` 联合（root / map / array / xml-fragment / leaf / plain / union / ref）。
- `packages/doc-runtime/src/detached-build.ts` L126–128：leaf / plain 对任意 JSON 宽容（`copyJsonDomain`）；L140–148 `buildUnion` 首可构造成员胜（判别式零读取）。
- `packages/doc-runtime/src/index.ts`：`UnionViewMismatchError` / `probeUnion` / `admitsPath` / `mergeUnionViews` / `navOrReject` / `navigateLive` / `DerivedInvariantError` **零命中**（公共面零新导出的设计主张与 HEAD 事实一致）。
- `packages/namespace-runtime/src/write.ts` L186–208：throw（`DocRuntimeFatalError`）→ `rejectWithWriteFatal`；`!result.ok` → `{ok:false, issues}` 领域拒绝透传。映射代码零改动。
- 既有锚：`issue-350-batch-shared-boundary.test.ts` L265–276 注释记录「全可选重叠联合 `set u.label` 单操作路径 E204 fatal 为既有行为」（R-6(a) 同一事实）；`runtime-replace-schema-sa7-dynamic.test.ts` L335–380 仅锁手造环 → E204。
- 版本：`packages/doc-runtime/package.json` `0.3.0`（实现轮 → `0.3.1`）。

## 四、实现轮必须遵守的绑定约束（R 编号与冲突报告一致；R1–R14 沿用、R15–R18 本轮新增）

| # | 约束 | 依据 | 违反后果 |
|---|---|---|---|
| R1 | **零 ADR / 规范 / lockfile / vfsl / 下游 / 公共面 diff**：`git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` 为空（设计 §13.3 门 6） | 票面 AC「零 ADR 改动」+ 裁决④；设计 DENY；冲突报告 §6（无 evolution-required） | 任一 diff ⇒ 实现后复查 `reject`（除非同变更集补完整修订计划） |
| R2 | **INV-4 构造性保持**：`walkUnion` / `mergeUnionViews` / `trialMember` / `admitsPath` / `probeUnion` 的输入只有结构树（`node.members` / `fields` / `element` / `kind`）+ `live` + `path` + `resolve`；全 `extract.ts` / `mutation.ts` 保持零 `discriminator` 读取；契约 F 组绿 | ADR-0003 L23；裁决① | 读取判别式 ⇒ 与 ADR-0003 §3 缓存条款冲突 |
| R3 | **非方案 C**：派生表示与 `@nomicore/vfsl` any-of 零改动（`validate.ts` / `validate-patch.ts` 零 diff）；并集只发生在 extract 投影；`validateLogicalSnapshot` 仍是唯一互斥裁决位 | ADR-0003 L22 / L38；v1-spec L210–213 | 改 validate 或派生形状 ⇒ 方案 C 复活 |
| R4 | **仲裁出口 2/3 逐字不变**；合并只作用于出口 1；单接受者直接返回 | 裁决③；契约 E 组；ADR-0007 L46 | 非法数据仲裁翻转 ⇒ 契约红 |
| R5 | **E204 触达集只收窄不扩张；R-7 不可分离**；R-14 归位：union 位「无匹配」/「无容许匹配」/「全部匹配成员为终态」⇒ 领域拒绝 `ok:false` 零写入（无稳定码，`path=[...plan.prefix]`）；E204 仅保留给手造派生物 / 两树分歧（R-9 五处：载体不一致 ×2、非 map、array 目标非 array ×2）+ `resolve` 抛错 + 死路径 | ADR-0007 条款 5；#237 §7.3 L222/L229/L234；ADR-0010 L345–347；CONTEXT L202 | 移除 R-7 或新增 E204 入口 ⇒ 实现后复查 `conflict` |
| R6 | **R-6 选择器家族让渡登记（两极性 + RA3 类 3）**：SA1 裁定不加固、扩范围让渡 T1；T1 正文 (A)–(E) 须含 S-3（F7 400 误拒）、≥3 成员错误载体提交（本票新进入点 (C)，HEAD 为 E204 零写入）、内层 union 整值 set、数组元素构造、`buildUnion` 宽容；随门 8 在 issue 评论登记 | ADR-0007 条款 1「构造正确的 detached Yjs 值」既有缺口；票面 AC「审计」第 2 条；ADR-0010 follow-up (a) 先例 | 未登记 ⇒ 审计 AC 未兑现 + 未声明行为变化面 |
| R7 | **R-4 让渡措辞不得扩大**：仅「未被任何**结构接受**成员声明的键」不进快照（D4 既有口径）；§10.3 原文落 issue 评论 | ADR-0007 条款 4(iv)；ADR-0010 follow-up (a)；票面范围边界 | 扩大让渡 ⇒ 与条款 4(ii) 相悖 |
| R8 | **公共面零变化**：`src/index.ts` 零 diff；`UnionViewMismatchError` / `admitsPath` / `probeUnion` / `mergeUnionViews` / `navOrReject` 均包内；`ExtractIssue` / `MutationIssue` 形状 / `ApplyValidatedMutationResult` 联合不变 | doc-runtime AGENTS L14；ADR-0007 L46 | 新导出 ⇒ 公共契约变更 ⇒ evolution-required |
| R9 | **vfsl 零改动、两树正交**：`validateLogicalSnapshot` / `validateSubtree` / `planMutationBoundary` / `drillStep` / `applyMutationAtBoundary` 零 diff；不读 `derived.values`（D10）——`admitsPath` 只读结构树 | vfsl AGENTS L12；ADR-0007 分层 | 跨层 ⇒ 边界冲突 |
| R10 | **双轨闸门不动**：fast path（0033 / 0034）闸门代码零改动；legacy S5/S6 零改动；只在 S7 导航 seam 加固；两树分歧（R-9）仍 E204 | ADR-0033 L19–23；ADR-0034 L20 | 闸门变化 ⇒ 与永久双轨相悖 |
| R11 | **写槽映射零改动**：`packages/namespace-runtime/**` / `namespace-registry` / `apps/**` 零 diff；R-7 / R-14 拒绝经 `!result.ok` 通道透传；不得新增稳定码 | ADR-0008 L85–93 | 新码 / 新通道 ⇒ 错误码稳定性破坏 |
| R12 | **文档回写范围**：仅 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` + 源码头注；含「非方案 C」澄清；含 RA7 #237 L222 交叉引用注记（不改 #237 文件）；历史评审记录节零改写 | 裁决④；`docs/AGENTS.md` L5 | 回写触碰规范文档 ⇒ 违反 R1 |
| R13 | **跨票登记义务（门 8，Host/Controller 登记）**：T1（R-8 + R-11 + R6 全部极性与 (C)）另立 ticket 并在 issue 评论登记、ticket 号回填；D4 让渡声明（§10.3）贴入 issue 评论；跨仓 follow-ups 在 issue 评论登记、不在本仓实施；SA4 核对链接可查 | AC「审计」第 2 条；票面范围边界 | 缺登记 ⇒ AC 未兑现 |
| R14 | **验证门 1–8** 全部如实记录；根 `pnpm test` 噪声与 base 同命令对照；A-6 零 `it.fails`/skip/only（整个 test 目录 grep 为空）；`git diff --check` 干净 | 票面「验证门」；doc-runtime AGENTS L18 | — |
| **R15** | **R-7 / R-14 文案纪律**：两处 `UnionViewMismatchError` 文案只陈述导航事实（「换根导航未找到『视角等于边界逻辑值[且子树可容许剩余路径 …]』的联合成员」），**不含「非法」字样**（AH-2(a) 非法基线 / AH-2(c) 合法基线共用同一文案）；恢复提示「可改为对该边界整体 set（kind=target）」 | ADR-0007 条款 4(i) 领域拒绝形态；#237 §7.3 L222；SA2 M-1(c) | 文案断言基线非法 ⇒ 对 R-14 合法基线为假（与事实不符的领域拒绝） |
| **R16** | **T1(C) 作为本票新进入点必须显式登记**：T1 正文与 issue 评论须明示「(C) ≥3 成员形态 HEAD 为 E204 零写入，含 #482 R-6 后转为错误载体提交（逻辑值正确、载体相对按值合法成员错误、后续嵌套写 E204）」；不得把 (C) 描述为预存在 | 冲突报告 #23（让渡族中唯一的本修复新引入可观察行为）；票面 AC 审计 | 把 (C) 误记为预存在 ⇒ 让渡登记失实 |
| **R17** | **抛出点归属不变**：`UnionViewMismatchError` 仅在 `resolveNode` 最外层两处抛出（hint 无匹配 / 无容许匹配）；`probeUnion` / `admitsPath` / `matchesView` 内零 throw（`resolve` 抛错原样透传）；`navigateLive` L522 / L535 / L543 与 `childNodeOf` L596 / L604 的既有 `DerivedInvariantError` **不改道**（其中 L543 / L604 在新 `resolveNode` 下对合法派生物不可达，但保持文本与通道）；`prepareCommit` L436 / L461 不改道 | ADR-0007 L114 → #237 §7.3；冲突报告 #24 / RA10 | 新增抛出点或改道既有抛出点 ⇒ E204 触达集不可审计 |
| **R18** | **哨兵类形态**：`UnionViewMismatchError extends DerivedInvariantError`；`this.name = 'UnionViewMismatchError'` 覆写（m-8）；`navOrReject` 只对该子类转领域拒绝，其余异常原样上抛（安全默认：漏接调用点仍落 E204）；四处调用点（`:456/:520/:542/:549`）逐一改道 | ADR-0008 领域/fatal 双通道；`fatal.ts` 基类不动 | 捕获过宽 ⇒ 两树分歧被误降为 400（E204 触达集违规收窄） |

## 五、不可越界项（红线）

1. 不改任何 `docs/adr/**`、`docs/vfsl/**`、`CONTEXT.md`、`docs/protocols/**`、`docs/integration/**`（R1）。
2. 不读 `node.discriminator`、不读 `derived.values`、不改派生表示 / any-of / `drillStep`（R2 / R3 / R9）。
3. 不改 E201/E203/E204/E205 分类表文本与边定义、`committed` 语义；E204 不得新增任何「live 状态异常」入口；既有 `DerivedInvariantError` 抛出点不改道（R5 / R15 / R17）。
4. 不改公共导出、`ExtractIssue` / `MutationIssue` 形状、稳定码集合（R8 / R11）。
5. 不改 fast path 闸门、legacy S5/S6、`buildUnion` / `mapEntries` / `buildDetachedValue` 输入语义、`install-verify` / `schema-replace` / `read` / `fatal.ts`（R10；设计 DENY LIST）。
6. 不做通用未知键检查、不修 D4 遗留键、不把 R-4 让渡扩大为「跳过已入快照键的校验」（R7）。
7. 不移除 R-7（R5）；不在未登记 T1(C) 的情况下交付 R-6 新进入点（R6 / R16）；不把 (C) 误记为预存在（R16）。
8. 不改 `pnpm-lock.yaml`、`packages/ws-replication/**`、SA6 契约文件断言面（设计 DENY LIST / R1 / R14）。

## 六、实现轮绑定核对（implementation；dispatch `sa-13b4a444-…`；交付树行号）

> 逐条核对结果：**R1–R18 与 RA10 全部成立**；本轮新增 RA11–RA14 均为**建议（非阻塞）**；无 evolution-required、无 hard-conflict、无 override。verdict `clear`，`requiresConflictRecheck: false`（冲突报告 §I.10）。

| # | 约束 | 交付事实（本轮亲证） | 状态 |
|---|---|---|---|
| R1 | 零 ADR / 规范 / lockfile / vfsl / 下游 / 公共面 diff | R1 命令在交付树输出为空；`--untracked-files=all` status 亦为空；`docs/adr/**` 无新文件、ADR-0007 无注记 | ✅ |
| R2 | INV-4 构造性保持 | `extract.ts` 唯一 `discriminator` 出现 = L167 注释；`mutation.ts` 零命中；`walkUnion` L169–192 / `mergeUnionViews` L214–249 / `admitsPath` L583–605 / `probeUnion` L610–633 输入只有结构树 + live + path + resolve | ✅ |
| R3 | 非方案 C | `packages/vfsl/**` 零 diff；`validate.ts` / `validate-patch.ts` 零 diff；并集只在 `walkUnion` 出口 1（L185–187）；头注 L14–15 + 设计记录 §4.5.3 第 4 点明示 | ✅ |
| R4 | 仲裁出口 2/3 逐字不变 | L188（出口 2）/ L189–191（出口 3）与 HEAD 逐字同；`accepted.length === 1 ? accepted[0] : mergeUnionViews(...)` | ✅ |
| R5 | E204 触达集只收窄；R-7 不可分离 | `UnionViewMismatchError` 仅 `resolveNode` L652 / L655；四处活跃调用点经 `navOrReject` → ok:false；两树分歧抛出点全部不变；`prepareCommit` L440/L465 不改道；对账见冲突报告 §I.4 | ✅ |
| R6 / R16 | T1 让渡登记（两极性 + (C) 新进入点） | SA3 §9.2：(A)–(E) 在位；RA3 两极性在位；(C) 明示「HEAD 为 E204 零写入」+「本票新进入点」，未记为预存在；(B)(C) 后续嵌套写按真实行为写为 400（N-1 修正）| ✅（登记动作归 Host；措辞瑕疵 RA11） |
| R7 | D4 让渡措辞不扩大 | SA3 §9.1 = 设计 §10.3 原文（仅「未被任何**结构接受**成员声明的键」） | ✅ |
| R8 | 公共面零变化 | `src/index.ts` 零 diff；`UnionViewMismatchError` 仅 `mutation.ts` 模块级 export（包内）；public-surface guard 两文件零 diff | ✅ |
| R9 | vfsl 零改动 / 两树正交 | `packages/vfsl/**` 零 diff；`admitsPath` 不读 `derived.values`（mutation.ts `.values` 命中均为 `mutation.values` 信封字段） | ✅ |
| R10 | 双轨闸门不动 | 闸门 `mutation-local.ts` L329 / L428 零改动；S5 `walk` L370 / L472 / L528 与 S6 零改动 | ✅ |
| R11 | 写槽映射零改动 | `packages/namespace-runtime/**` / `namespace-registry` / `apps` 零 diff；`navOrReject` → `failIssue` 无 `code` | ✅ |
| R12 | 文档回写范围 | 仅设计记录 + 源码头注；R2.4 节为文末追加，历史评审节零改写；RA7 交叉引用在位；`task_237_design.md` 零 diff | ✅ |
| R13 | 跨票登记义务 | 门 8 文本就绪（SA3 §9）；登记与 ticket 回填归 Host/Controller；SA4 核对 | ⏳ 沿袭（非冲突） |
| R14 | 验证门如实 | SA3 §7 逐门登记；`it.fails/skip/only/todo` grep 本轮代为执行为空；`git diff --check` 干净 | ✅（门 1–4 数字由 SA4 核） |
| R15 | R-7 / R-14 文案纪律 | L652 / L655 文案只陈述导航事实，无「非法」；`navOrReject` 追加「无法定位写入位，零写入；可改为对该边界整体 set（kind=target）」 | ✅ |
| R17 | 抛出点归属不变 | `probeUnion` / `admitsPath` / `matchesView` 零 `throw`；`navigateLive` L532/L543/L550、`childNodeOf` L702/L707 及 mutation-local 全部既有 `DerivedInvariantError` 文本不变 | ✅ |
| R18 | 哨兵类形态 | `extends DerivedInvariantError`（L560）；`this.name` 覆写（L563）；`navOrReject` 仅 `instanceof UnionViewMismatchError`（L108），其余 `throw err`（L114）；四处调用点 L481/L547/L571/L579 | ✅ |
| RA10 | (i)–(iv) | (i) 仅最外层两处；(ii) 无「非法」；(iii) name 覆写；(iv) 四处改道 + `prepareCommit` 不改道 | ✅ |
| **RA11** | **建议**：门 8 T1 文本 (B)/(C)「S6/R-7」→「S7 R-7（文案含『子树可容许剩余路径』；S6 按值通过）」；并注明设计文件五处「E204」为 iteration 0 残留 | SA8 独立推演（冲突报告 §I.3 (h)）；R16 如实要求 | 非阻塞 |
| **RA12** | **建议**：`extract.ts` `mergeUnionViews` docblock（L204 / L211 / L213）「E100」补注内部调用方路由（S5 / `matchesView` → 既有 E205 ok:false；verify → E201-D） | 设计 §7.2 L277 / §9 L557 已正确；源码注释省略 | 非阻塞 |
| **RA13** | **建议**：门 6 追加 `git status --short --untracked-files=all -- <零 diff 集>`（`git diff` 不覆盖 untracked）；本轮代为执行为空 | 冲突报告 §I.3 (h) | 非阻塞 |
| **RA14** | **建议（非义务）**：门 8 R2.4 发布说明加一行 m-6（后位成员 throwing getter：HEAD ok:true 有损 → E100；B17 既有归类；设计记录 §10 R2.4 (c) 已登记） | 无 ADR / 票面条款要求；仅为 issue 可发现性 | 非阻塞 |

### 六.1 不可达态路由（dispatch (g) 的精确表述）

`mergeUnionViews` 的两个 `throw`（L217 投影族分歧 / L223 数组长度分歧）从**单一 live 载体构造性不可达**（按载体归纳：Y.Map ⇒ 全部接受视角为对象；Y.Array ⇒ 等长数组；Y.XmlFragment ⇒ 字符串；plain ⇒ `copyPlainValue(live)` 与节点无关逐字节同值）。若触发：`extractYjsSnapshot` 顶层 catch → **E100**；经 mutation-local S5 / `matchesView` 到达 → `prepareMutation` catch → **既有 E205 `ok:false` 零写入**；`verifyBoundaryIntact` 内 → **E201-D**。与 `carrierOf null` / `union 无成员` 既有不可达态同通道；**任何路径都不是 E204、无新稳定码**。
