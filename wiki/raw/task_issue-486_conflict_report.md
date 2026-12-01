# SA8 冲突报告 — issue #486（**实现轮冲突复审**，iteration 0；原位更新）

> dispatch `sa-fdc4f96f-4451-4e39-aace-25f16873aae1`（role `mabf-sa8`，phase `conflict-gate`，iteration 0）。
> 被审对象：**implementation** — worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`（== 父 PR #485 head）上的**未提交变更集**（`git diff` 9 个 tracked 文件 + 2 个 untracked 测试文件；`git status --porcelain --untracked-files=all` 见 §2.3），对照 `wiki/raw/task_issue-486_sa3_impl.md`（SA3 iteration 0）。
> 本轮 = 设计后门禁（前 dispatch `sa-887aae47…`，verdict `clear`、`requiresConflictRecheck: true`）所登记的 §10 (a)–(h) 实现轮核对 + SA3 登记的唯一偏差 D-1 裁决。
> **当前 verdict：`clear`，`requiresConflictRecheck: false`**（§9 / §10）。配套：`wiki/raw/task_issue-486_relevant_decisions.md`（决策摘录 + 绑定约束 B1–B14 的实现轮处置）。
> 本轮只读被审对象：未改任何代码 / 测试 / 设计 / 决策文档；**未运行测试**（零翻转与绿证据 = 读取 SA3 门 4/5/7 日志并核对其 mtime 晚于最后一次源码编辑，§2.4）；未派发其他 SA。
> **Issue #486 comments = 0**（SA6 §2、SA1 iteration 1、SA3 §首 三方实读 `gh api …/issues/486/comments --paginate` → `[]`；本 dispatch 明示零评论）⇒ **无可映射的 Owner 评论反馈**。Owner 输入仅两处：#486 正文 AC 九条 + 基线 D1–D6。本轮不创建任何 override。

---

## 1. Reviewed subject

**implementation**（设计后门禁明确要求的实现轮复查；对象 = 实际 working-tree diff）。逐项兑现设计后门禁 §10 登记的 (a)–(h)，并裁决 SA3 §8 D-1（`rootEntries` 结构形态前置判定先于 `normalizeSite`）是否为 D2 可达集的可接受收窄还是与基线 D2 / ADR-0007 冲突。只裁 ADR / 规范 / 架构边界相容性；不评设计优劣（SA2）、实现质量（SA4/SA7）、测试充分性。

**Owner 评论映射**：#486 零评论（见文首）。不存在 Owner 评论覆盖；D2 回落为基线自带 owner 裁决（非 SA8 代创）。

## 2. Inputs and decision set

### 2.1 被审输入
- `wiki/raw/task_issue-486_sa3_impl.md`（210 行，逐节读）：§3 变更清单、§6 门 0–8b 证据、§6.1/§6.2 静态核对、§6.3 红→绿、§8 偏差 D-1…D-5、§9 建议 commit message。
- `wiki/raw/task_issue-486_design.md`（iteration 1，787 行）：§7.3 规则 1-6、§7.4/§7.5/§7.6/§7.7/§7.8、§11 ALLOW/DENY（L496-513）、§12.4 门 8/8b（L624）、§13.3 R-batch/R-legacy/R-dead（L681-683）、§14。
- 实际 diff：`git diff`（9 文件，+660/−99）+ untracked 2 测试文件；HEAD 基线对照用 `git show HEAD:<path>`。
- SA3 临时日志（只读 corroborate，不入仓）：`/tmp/sa3-gate45-final.log`、`/tmp/sa3-gate6-typecheck-final.log`、`/tmp/sa3-gate7-roottest-final.log`、`/tmp/sa3-gate8-final.log`、`/tmp/sa3-gate1-green-final.log`、`/tmp/sa3-gate2-green-final.log`、`/tmp/sa3-gate2-red1-proof.log`。

### 2.2 决策集（与设计后门禁同一集合；状态核对未变）
`docs/adr/**` 35 文件全部「已接受」（0007 仅 Runtime/open/read 条款由 0008 部分取代；本票相关条款 1/2/4/5/6/7 不在取代范围；无整篇 superseded）；根 `CONTEXT.md`；`docs/vfsl/**`、`docs/protocols/**`、`docs/integration/**`、`docs/AGENTS.md`；`packages/doc-runtime/AGENTS.md`、`packages/vfsl/AGENTS.md`、`packages/namespace-runtime/AGENTS.md`；经 ADR-0007 L114 纳入引用的 `wiki/raw/task_237_design.md` §7.3；上游 SA8 决议 `task_issue-482_conflict_report.md` §I / `_relevant_decisions.md` R1–R18；owner 基线 `task_issue-483_design_baseline.md` D1–D6。摘录见 `_relevant_decisions.md` §一–§四。

### 2.3 工作区事实（本轮亲证）
`git status --porcelain --untracked-files=all`：
- tracked 修改 9：`packages/doc-runtime/package.json`、`src/{carrier,detached-build,extract,materialize,mutation-local,mutation}.ts`、`test/issue-237-path-localized-validation-red.test.ts`、`wiki/raw/task_doc-runtime-materialize-root_design.md`。
- untracked（非 wiki/raw）2：`packages/doc-runtime/test/issue-486-carrier-topology-helper.ts`、`packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts`。
- untracked（流水线产物）8：`wiki/raw/task_issue-486*.md`。
⇒ 与 SA3 §3 清单逐路径一致；**无 ALLOW 范围外路径**。

### 2.4 证据时效性
最后一次源码编辑 `detached-build.ts` mtime 2026-12-01 21:49:45；SA3 终态日志 `gate45-final` 21:50:21 / `gate6-typecheck-final` 21:50:27 / `gate1/2-green-final` 21:51 / `gate7-roottest-final` 21:57:31 / `gate8-final` 21:57:41 ⇒ 日志晚于全部源码编辑。SA8 未自行运行任何测试。

## 3. Decision analysis

> 分类：`no-conflict` / `implements-existing-decision` / `evolution-required` / `hard-conflict`。I-1…I-8 = 设计后门禁 §10 (a)–(h) 的实现轮处置；D-1 = SA3 登记偏差裁决；O-1…O-3 = 实现轮新观察面。

### 3.1 (a)–(h) 处置表

| # | 核对面 | Decision / Clause | Subject behavior（实际 diff） | Classification | Evidence（本轮亲证） | Required action |
|---|---|---|---|---|---|---|
| **I-1 (a)** | 失败语义 | ADR-0007 条款 5 L109-114 → #237 §7.3 L229/L234/L235；#482 R5 / R17 / R18；基线 D2 L30；B6 | 新增 `DerivedInvariantError` 仅 `detached-build.ts`；既有抛出点文本 / 通道零 diff；`UnionViewMismatchError` 仍仅 `resolveNode` 最外层；`navOrReject` 捕获面零 diff；`prepareCommit` 不改道；(F) E205 族物理封闭；零翻转 | **implements-existing-decision**（E204 可达集不扩张、E205 只收窄、哨兵 / 包装实质不变） | ① `new DerivedInvariantError` 计数：HEAD 27 处 / 7 文件 → 现状 42 处 / 8 文件；7 个基线文件**逐文件相同**（create-initial 1 / materialize 1 / mutation-local 12 / mutation 9 / replace 1 / resolve 2 / schema-replace 1），唯一新增文件 = `detached-build.ts`（15 处：L105 值树缺 ROOT / L291 map 缺声明字段 / L310 值 ref 环 / L318 值 ref 缺名 / L375 成员数 / L383 kind 对 / L391 成员越界 / L458 / L467 / L474 / L481 / L482 / L487 / L494 / L495 walker 下钻两树分歧）；② `mutation-local.ts` 12 条 `new DerivedInvariantError` 行 **IDENTICAL**（diff 空）；③ `mutation.ts` `navigateSteps` 与 HEAD `navigateLive` 函数体 diff = `readStep` 守卫（`readTerminal=true` 时恒真）+ 终段三元，三处文案 L582 / L595 / L604 与 HEAD L532 / L543 / L550 **逐字相同**；`childNodeOf`（L758 / L763）函数体 **IDENTICAL**；④ `UnionViewMismatchError` 类 **IDENTICAL**；`new UnionViewMismatchError` 全 src 仅 `mutation.ts:708/711`（均在 `resolveNode`，函数体 **IDENTICAL**）；⑤ `navOrReject` 函数体 **IDENTICAL**（仅捕获哨兵、其余 `throw err`）；调用点 4 = L503 / L575 / L604（`navigateLive`）+ L615（`navigateLiveForSet`，仍在包装内）；`targetNav.value` 零消费（L615-616 仅 `.kind`）；⑥ `prepareCommit`：L440 `set([])` → `buildTopEntries` 不变；L448 / L477 `navigateLive(rootMap, rootStructureNode(derived), …)` 两处保留；`prepareMutation` 路由段（L203-226）与 HEAD L195-218 **IDENTICAL**（非 `set([])` 一律 `prepareLocalMutation` ⇒ 死分支仍不可达）；E204 / E205 收编文案 `mutation.ts:232/236` 逐字相同；⑦ (F) 链封闭：`readTerminal=false` 末步跳过 `live = parentLive.get(seg)` / `logical` 与终点 `resolveNode`；末步 `resolveNode(…, path.slice(i))` 必带非空 hint（走 R-6/R-7 可容许分支，不走 `hint===undefined` 终点分支）；`childNodeOf(resolved, seg, parentLive, parentLogical)` 内 `resolveNode(B, …)` 对非 union 节点直接返回 ⇒ `matchesView(…, live===undefined)` → `walk(member, undefined)` → `carrierOf(null)` → E205 链（HEAD `extract.ts:436-447` + `mutation.ts` 终点）**物理不可达**；⑧ 零翻转：`apply-validated-mutation-fatal-contract`(4) / `apply-validated-mutation-nested-path-repro`(2) / `sa7-fatal-dynamic-verify`(8) / `issue-482-union-boundary-audit-anchors`(14，AH-1…AH-5 全部 23 处锚在此文件) 四文件 `git status` 干净 + SA3 `gate45-final` 全 ✓（20 files / 298 tests / 0 Type Errors） | — |
| **I-2 (b)** | 导航 / 构造 seam 分离 | #482 R9 / R2 / D10；ADR-0007 L22-23 分层；ADR-0003 L23；基线 D2 L29 / D3(a)；vfsl AGENTS；B4 / B5 | 导航函数零 `derived.values` / 零 `discriminator`；`valueLegal` 委托 vfsl；`detached-build.ts` 零 `discriminator` | **no-conflict**（#482 R9 不回归；分层保持） | ① `grep -n "derived\.values\|discriminator"`：`mutation.ts` → **0 命中**；`mutation-local.ts` → **0 命中**；`extract.ts` → 仅 L167 既有注释（HEAD 同一条）；② `matchesView` / `admitsPath` / `probeUnion` / `resolveNode` / `carrierCompatible` / `childNodeOf` / `logicalValuesEqual` 七函数 HEAD vs 现状 **IDENTICAL**；③ `detached-build.ts`：`discriminator` → 0；`validateSubtree` / `InternalError` → 0；import 仅 `applyMutationAtBoundary`（公共值）+ 类型自 `@nomicore/vfsl`；`packages/vfsl/src/index.ts` 无 `validateSubtree` 导出；④ `valueLegal` L410-417 = `applyMutationAtBoundary(derived, { prefix: [], relPath: [], node: member, kind: 'union' }, undefined, { op: 'set', value: v }).ok`（设计 §7.1 R-v 逐字）；⑤ `derived.values` 在 doc-runtime src 的代码读取仅 `detached-build.ts:104`（`rootBuildSite` ROOT 别名守卫）与 `:317`（值 ref 解析器）——构造 seam，基线 D2/D3(a) 授权（设计后门禁 S3） | — |
| **I-3 (c)** | 公共 API / 模块边界 | doc-runtime AGENTS L14；#482 R8 / R11；AC9；issue #88 单源；B11 | `index.ts` 零 diff；`buildTopEntries` 签名不变；调用方零 diff；无新 `code` | **no-conflict** | ① `git diff --stat -- packages/doc-runtime/src/index.ts` 空；`index.ts` 无 `BuildSite` / `resolveBuildSite` / `rootBuildSite` / `childBuildSite` / `elementBuildSite` / `navigateLiveForSet`；② 签名行 HEAD L44 / 现状 L112 均 `export function buildTopEntries(derived: DerivedSchema, snapshot: unknown):`；③ 六调用方：`replace.ts` / `create-initial-document.ts` / `schema-replace.ts` / `install-verify.ts` **零 diff**；`materialize.ts` diff 仅 L22-28 头注（D6；ALLOW 第 6 行），调用 L137 未动；`mutation.ts` diff 为 K6/§7.8（ALLOW 第 2 行），调用 L441 `buildTopEntries(derived, proposed)` 未动——**如实更正**：设计后门禁 §10 (c)「六处调用方文件零 diff」措辞偏宽，绑定 B11 原文钉的是 `replace.ts` / `create-initial-document.ts` / `schema-replace.ts` 三文件（成立）+ 签名不变（成立）+ 调用行逐字（成立）；④ 三个 src 文件 diff 新增行 `grep "\bcode\s*:"` → 0；新增 `DOCRT-E*` 字串 → 0；⑤ `public-surface-guard.test.ts`(6) 与 `replace-root-content.test.ts` G6 锁（L664-673「公共导出不含 `buildTopEntries`」）零 diff + 绿；新契约测试仅 import `../src/index.js` 公共面 + `@nomicore/vfsl` 公共面 + helper；⑥ import 图：`detached-build.ts` → `fatal.ts`（`fatal.ts` 仅 import `yjs`）单向，无环 | — |
| **I-4 (d)** | fast path 闸门 / legacy S5·S6 / S9 / `fatal.ts` | ADR-0033 L19-23；ADR-0034 L20-21；#482 R10；B11 | 零 diff | **no-conflict** | ① 闸门两行 `plan.node.kind === 'object' && resolvedBoundary.kind === 'map'`（L340）/ `plan.node.kind === 'array' && resolvedBoundary.kind === 'array'`（L449）与 HEAD **IDENTICAL**；② S5 `walk(boundaryNode, boundaryLive, [], resolve)` ×3（L386 / L494 / L556）与 S6 `applyMutationAtBoundary(derived, plan, …)` 调用行 **IDENTICAL**（diff hunk 仅覆盖注释头 / import / 7 处构造点）；③ `install-verify.ts` / `fatal.ts` tracked + untracked 零 diff；④ fast path F4 仅换构造节点来源（hunk L370-377 / L474-480 仅替换 `buildDetachedValue` 第二参）；F1-F3 / F5 行零 diff | — |
| **I-5 (e)** | 连带面可观察变化仅载体 | ADR-0007 L25 / L58；条款 2 L83-91；基线 D1；设计 §13.1；B3 | 门 5 零翻转证据成立；零翻转锁测试零编辑 | **implements-existing-decision**（条款 1「正确」+ 条款 2 载体合法性兑现） | ① 门 5 七文件 `materialize-root`(59) / `materialize-root-rev2`(23) / `create-initial-document`(9) / `replace-root-content`(13) / `schema-replace-lifecycle-meta`(8) / `transaction-fatal-materialize-contract`(16) / `extract-union-trial`(8) = 136 tests：`git status` 全部干净 + `gate45-final` 全 ✓（与门 4 合并 20 files / 298 tests / 0 Type Errors）；② 唯一被修改的测试 = A-6 `issue-237-path-localized-validation-red.test.ts`（+74 / −0：**纯新增**——14 条 `CASES`、fixture 常量、成功分支 `expectCarrierTopology` 调用、头注；既有 40 条 `CASES` 与 A-1…A-5 / A-7 断言零删改）；DENY L512 列出的全部零翻转锁文件零 diff；③ S9 `verify` 输入零变化（target 分支 `structureNode: targetNode` L312；其余 `boundaryNode`；`proposedBoundary` = S6 输出）；④ 可观察差 = 载体（SA3 §6.3 红→绿表：(A)/(D) F7 → `ok:true`；(B)/(C)/(E)/(D4) plain ↔ Y.Map 对调；(F) E205 → `ok:true` + 恰 1 update） | — |
| **I-6 (f)** | D2 回落保真 + R2.5 登记 + P1 全量 | 基线 D2 L28-32 / D4 L40；#237 §7.3 L234；#482 R16；B8 / B9 | 回落分支保真、不跨成员重试；R2.5 块明示两类处置；P1 对全部成功用例强制 | **implements-existing-decision** | ① `buildUnion` L248-259：`i = pickUnionMember(...)`，`i !== undefined` → **直接** `return buildValue(memberSite(site, i), …)`（选中成员失败即返回其 issue，无重试循环）；回落 = 声明序 `for j` 首个 `kind==='value'` 返回；F6 文案逐字（仅 `node.` → `site.node.` 变量名，渲染文本相同）；② `rootEntries` L154-166 同形；ROOT 回落文案逐字（同款变量名差）；③ walker `resolveUnionSite` L431-432 `i ?? 0` = 成员 0；④ R2.5 块（materialize 记录 diff L1017+）：「可检测两树分歧（值树缺 ROOT 别名 / kind 对不齐 / 成员数 / 值 ref 缺名或环）→ E204（`normalizeSite` / `rootBuildSite` / 值 ref 解析器）…与 #237 §7.3 L234 同类，该类零变化；不可检测 parity 违反 → 回落首个可构造（基线 D2 owner 裁决）+ F6 不变 + P1（`legalCount > 0`）/ P2；walker 回落取成员 0、失败形态 E204」——B9 逐项 ✓；⑤ P1 全量：helper L204-212 每个 union 位 `legal.length > 0`；A-6 成功分支对**全部** `CASES`（既有 40 + 新 14）调用 `expectCarrierTopology(derived, doc, mirrored.value)`；SA3 红-1 先证日志 `gate2-red1-proof`：55 passed（helper + 既有 40 条在 HEAD 生产下维度 2 + P1 全绿 ⇒ helper 不伪报） | — |
| **I-7 (g)** | 零 ADR / 规范 / lockfile / vfsl / 下游 diff；0.3.2 恰一行 | 基线 D5 L42 / §4 L67；AC6 / AC7；#482 R1；B11 / B12 | 可执行证据（tracked + untracked） | **implements-existing-decision** | ① 本轮执行 Z = `docs CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/AGENTS.md packages/doc-runtime/tsconfig.json packages/doc-runtime/src/{index,install-verify,fatal,replace,create-initial-document,schema-replace,read,window,tx-guard,resolve,xml-parse,xml-serialize}.ts`：`git diff --name-only -- Z` → **0 行**；`git status --short --untracked-files=all -- Z` → **0 行**；`git diff --cached --name-only -- Z` → 0 行；② 全树 tracked diff = 9 文件（全部 ALLOW）；untracked 非 wiki/raw = 2 新测试（ALLOW 第 8/9 行）；③ `package.json` diff 恰 `-"version": "0.3.1"` / `+"version": "0.3.2"`；`pnpm-lock.yaml` 零 diff，doc-runtime 仅 `link:`（L34 / L224 / L258）；消费方 `namespace-runtime:22` / `namespace-registry:25` / `apps/yjs-server:20` 均 `workspace:*`；根 `package.json` / `packageManager` 零 diff；④ B1：`task_doc-runtime-extract-yjs-snapshot_design.md` / `task_issue-483_design_baseline.md` / `task_237_design.md` / `task_issue-482_*` 零 diff | — |
| **I-8 (h)** | 登记与交付形态可采纳性 | #482 R13 / R16；AC2 / AC9；基线 L3；设计 §13.3 / §12.4 门 9；B1 / B10 | R-batch / R-legacy / R-dead 登记文本就绪；ticket 回填就绪；PR #485 指针转达文本就绪；建议 commit message 不含 `Closes #483` | **no-conflict**（Host/Controller 动作，**裁决可采纳**） | ① 登记文本：设计 §13.3 L681（R-batch，含可达示例 + 建议 + 「本票不登记测试」）/ L682（R-legacy，含 keep-root 存量）/ L683（R-dead）；AC2 口径限定单操作链式、排除批量信封兄弟 set（L50 / L136 / L649）；SA3 §7 列明 Host/Controller 执行项；② ticket 回填：D6/K7 回写目标 materialize 记录 §4.4 / D5 行 / §4.3 L413 / R2.5 块**已落入 diff**；③ PR #485 指针修正文本就绪（设计 L625：「提取设计记录 §4.4」→「materialize-root 设计记录 §4.4」；非阻塞）；④ SA3 §9 建议 commit message `fix(#486): …` 十行，`grep "Closes\|Fixes\|#483"` → **0 命中** ⇒ 可采纳；PR 体检（不含 `Closes #483` / `Fixes #483`）为 Host 执行、SA4/SA9 核对（设计 L625 门 9） | Host 执行 B1 / B10（§8） |

### 3.2 SA3 登记偏差 D-1 裁决

| # | 裁决面 | Decision / Clause | Subject behavior | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| **D-1** | `rootEntries` 结构形态前置判定先于 `normalizeSite`（相对设计 §7.5 L304 字面「`n = normalizeSite(site)`」的顺序调整）——是 D2 可达集的可接受收窄，还是与基线 D2 / ADR-0007 冲突 | 基线 **D2** L28-32（「覆盖 … **在 union 节点上的**全部构造」）；ADR-0003 L18（ROOT 必须 map 形 E310/E311）；ADR-0007 **条款 5** L109-114 → #237 §7.3 L229/L234（分类与边定义保持；E204 可达集不扩张）；#482 **R5 / R17**（既有抛出点不改道）；B6（既有 throw 文案 / 通道零 diff）；设计 §11 DENY L508（`packages/namespace-runtime/**` 禁改）+ 硬约束「既有 throw 文案 / 通道逐字不变」 | `rootEntries` L146-150：`resolve(site.node)` + 嵌套 `root` 解包后 kind ∉ {map, union} → 裸 `throw new Error('ROOT 结构节点非 map 形（手造派生物）')`（文案逐字 = HEAD L78），**然后** L151 `normalizeSite` 双树对表。合法派生物（`structure.node` 恒 map / union）两序等价；仅手造派生物（ROOT 结构节点非 map/union 且值树完整）分歧：设计字面序 → `DerivedInvariantError` → E204；实现序 → HEAD 既有裸 throw → E200（materialize / replace）/ E206（schema-replace）/ E201-D（scratch） | **no-conflict**（且相对 R17 / B6 为 **implements-existing-decision**）；**不是 D2 可达集的收窄** | ① **D2 可达集零变化**：D2 约束对象 = union 节点上的成员选择（基线 D2 L29「首个按值合法成员」、L32「在 union 节点上的全部构造」）；前置判定的定义域 = ROOT 结构节点（ref 解析 + root 解包后）kind ∉ {map, union}——该域内**不存在 union 节点**，D2 无可施对象；合法派生物上前置判定恒不触发 ⇒ `normalizeSite` / `pickUnionMember` / 回落的可达集与设计字面序**逐输入相同**；② **与设计自身硬约束一致**：设计 §7.5 L304 同句要求「R2-M1/R2-M2 文案与 throw 分支逐字不变」「非 map/union 成员 → 既有 `throw`（E200）」——字面序会让 `normalizeSite` 先于该 throw 抛出 `DerivedInvariantError`，自相矛盾；实现序消解该矛盾；③ **与 ADR-0007 条款 5 / R5 一致**：设计字面序会把 HEAD 分类为 E200 / E206 的手造输入类**重分类为 E204**（E204 可达集扩张 + 通道改道）；实现序保持既有分类，E204 可达集不扩张；④ **DENY 锁**：`packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts:640-695` 注入路径 δ 锁定「`structure.node=42` 手造派生物 → 裸 throw → **DOCRT-E206**」（`schema-replace.ts:255-279`：`DerivedInvariantError` → E204，其余 → E206）；该文件在 DENY 路径不得修改；SA3 首次门 7 实测该锁翻转 → 调整顺序后 11/11 绿、门 7 496 files / 6123 tests 全绿；⑤ `rootBuildSite`（值树缺 ROOT 别名 → E204）仍先于前置判定（`buildTopEntries` L121 实参求值先于 `rootEntries` 体内判定）——与设计 §7.3「唯一 ROOT 别名守卫」一致，B6 明文允许 | **B13**（设计 §7.5 L304 顺序措辞对齐实现；文本项、非阻塞） |

### 3.3 实现轮新观察面（非冲突，登记）

| # | 观察 | Classification | 说明 |
|---|---|---|---|
| O-1 | `resolveBuildSite` 新增 walker 下钻诊断（`DerivedInvariantError` L458 / L467 / L474 / L481 / L482 / L487 / L494 / L495） | **no-conflict** | 可达前提 = `relPath` 段型 / 结构 kinds 与值树不对齐 ⇒ 仅手造派生物（`planMutationBoundary` 与 `evaluate` 同一 IR）；#237 L234「两树分歧」类；设计 §7.4「walker 回落失败形态 = E204」已登记；B6 ②「仅 `detached-build.ts`」成立 |
| O-2 | `rootEntries` 现对嵌套 `root`（`structure.node` 为 `root` kind）解包后继续（HEAD L66 不解包 → 落「非 map 形」裸 throw → E200 / E206） | **no-conflict** | 设计 iteration 1 §7.3 规则 2（SA2 m7）明文：「镜像 HEAD `buildValue` L97-98 的嵌套 `root` 透传与 `resolveNode` L647 的 `.node` 解包；手造嵌套 `root` 专属」；合法派生物 `evaluate` 恒产出 `root → node`，不可达；无 ADR / CONTEXT 条款、无锁测试；本票使 ROOT 位与既有透传语义对齐 |
| O-3 | **预存在**分类不对称：「ROOT 结构节点非 map 形」裸 throw → E200（materialize / replace）/ E206（schema-replace），而 #237 §7.3 L234 把手造派生物归 E204 | **no-conflict**（预存在、#486 零变化） | HEAD 既有状态（schema-replace 设计 rev2 评审项 5 / SA8 裁决 C 两级 fatal 制：非哨兵未知异常 → E206），由 SA7 δ 锁锁定；#486 经 D-1 **保持**；不在本票范围；任何未来对齐须另票并重裁 SA7 δ——本票不登记动作 |

### 3.4 裁决分布

| 分类 | 数量 | 项 |
|---|---|---|
| implements-existing-decision | 4 | I-1 (a)、I-5 (e)、I-6 (f)、I-7 (g) |
| no-conflict | 8 | I-2 (b)、I-3 (c)、I-4 (d)、I-8 (h)、D-1、O-1、O-2、O-3 |
| evolution-required | 0 | — |
| hard-conflict | 0 | — |

合计 12 个对照项（(a)–(h) 8 项 + D-1 + O-1…O-3）。

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| 仓内 fail-loud 惯例（`fatal.ts` L44；非 ADR） | 基线 D2 L30（owner 裁决）——**沿用设计后门禁 §4，范围未扩大** | 仅 builder `pickUnionMember === undefined` 的合法派生物不可达态 | 实现核对：回落 = 声明序首个可构造 + F6 逐字；不跨成员重试；walker 取成员 0；可检测形态仍 E204（I-6 ✓） |
| #482 R9 / D10「不读 `derived.values`」 | **非 override**（约束对象 = 导航 / 提取 seam） | 导航 / 提取 | 实现核对：`mutation.ts` / `mutation-local.ts` 零值树读取、七导航函数 IDENTICAL（I-2 ✓） |
| #482 §五 红线 5「不改 `buildUnion` / `mapEntries` / `buildDetachedValue` 输入语义」 | **非 override**（#482 PR 范围红线；让渡 T1） | 本票 | `buildTopEntries` 签名不变、`index.ts` 零 diff（I-3 ✓） |
| 设计 §7.5 L304「`n = normalizeSite(site)`」字面顺序 | **非 override**：`wiki/raw/` 非规范；设计同句硬约束「throw 分支逐字不变」优先；B6 / R17 / R5 / DENY 一致 | 仅手造派生物（ROOT 结构节点非 map/union） | D-1 no-conflict；B13 文本对齐（非阻塞） |

本轮无需新 override；**Owner 升级：不需要**。

## 5. Frozen surfaces（实际 diff 逐项核对）

| Surface | Must remain unchanged | Evidence | Actual result（实际 diff） |
|---|---|---|---|
| wire 字段 / 事件成员 / 复制协议 | 零变化 | ADR-0010/0013/0022/0032；`docs/protocols/**` | **零 diff**（Z 集 0 行）；commit 形态不变（`commitPrepared` L498-517 零 diff） |
| 派生 schema 形状 / `StructureNode` / `ValueSchema` / any-of / `drillStep` / vfsl 导出面 | 零变化 | ADR-0003 L22-23/L46；vfsl AGENTS | `packages/vfsl/**` **零 diff**；`validateSubtree` 未导出；`BuildSite` 为 doc-runtime 包内类型（I-2 / I-3） |
| ADR 全集 / `CONTEXT.md` / `docs/**` | 零 diff | D5；AC6 | **零 diff**（tracked + untracked；I-7） |
| `MutationIssue` / `ApplyValidatedMutationResult` / `MutationEnvelope` 形状与稳定码集合 | 零变化 | ADR-0007 L38/L46；ADR-0025/0026 | **零 diff**；新增 throw 无 `code`；无新 `DOCRT-E*`（I-3） |
| 公共导出集（`src/index.ts`） | 零变化 | doc-runtime AGENTS L14；#482 R8 | **零 diff**；G6 锁 + public-surface-guard 绿（I-3） |
| fatal 分类表（E201-C/D、E203、E204、E205、E206；`committed` 语义） | 文本与边定义零变化 | ADR-0007 L109-114 → #237 §7.3 | `fatal.ts` 零 diff；E204/E205 收编文案逐字；E204 可达集不扩张（新增诊断仅手造派生物、L234 类）；E205 只收窄（(F) 族封闭）；E200 / E206 / E201-D 既有裸 throw 通道经 D-1 保持（I-1 / D-1） |
| `DerivedInvariantError` 基类 / `UnionViewMismatchError` 哨兵 / `navOrReject` 捕获面 | 零变化 | #482 R17 / R18 | 哨兵类 + 抛出点 IDENTICAL；`navOrReject` IDENTICAL；第四调用点仍在包装内（I-1） |
| R-7 / R-14 文案 | 逐字不变、不含「非法」 | #482 R15 | `resolveNode` IDENTICAL ⇒ 文案零 diff |
| 零写入 / 禁 write-then-undo | 一切拒绝先于 live 写 | ADR-0007 L54/L109-110 | 全部新决策在 S7 构造期 / 事务外；`navigateLiveForSet` 只读不写 |
| 写槽映射 / `NSRT-*` / `NAMESPACE-*` | 零改动 | ADR-0008 L85-93；#482 R11 | `namespace-runtime/**` / `namespace-registry/**` / `apps/**` **零 diff**（含 SA7 δ 锁文件） |
| fast path 闸门 / legacy S5·S6 / S9 | 零改动 | ADR-0033 L19-23；ADR-0034 L20；#482 R10 | 闸门两行 IDENTICAL；S5/S6 调用行 IDENTICAL；`install-verify.ts` 零 diff（I-4） |
| 仲裁出口 / `walkUnion` / `mergeUnionViews` | 逐字不变 | #482 R4 | `extract.ts` 仅 D9① 注释（diff L436-447 注释块；`throw new Error('载体判定不可达态…')` 行零 diff） |
| `buildTopEntries(derived, snapshot)` 签名 / 六调用行 | 不变 / 逐字 | issue #88 单源 | 签名行逐字；六调用行逐字；四文件零 diff（I-3） |
| 零翻转锁测试（设计 DENY L512 全列） | 零 diff | 零翻转义务 | **全部零 diff**（I-1 / I-5） |
| `pnpm-lock.yaml` / 下游 pin / 根 `package.json` / `devEngines` | 零 diff | AC7 | **零 diff**；0.3.2 恰一行（I-7） |
| 基线 / #483 正文 / extract 设计记录 / #237 / #482 历史产物 | 不改 | 基线 L3；AC9；B1 | **零 diff**（I-7 ④） |

## 6. Evolution requirements

**无。** 零 ADR / 零规范 diff 主张在实际 diff 上成立（I-7）；ADR-0007 不加注记仍正确（可达集收窄 + 不可达诊断点 + 载体值驱动兑现条款 1/2；D-1 保持既有分类）；`docs/AGENTS.md` L13 义务不触发；被修订的非代码文件只有 `wiki/raw/task_doc-runtime-materialize-root_design.md`（D6 授权）与源码注释。

## 7. Hard conflicts

**无。**

## 8. Required actions（交付轮剩余绑定；B 编号与 `_relevant_decisions.md` §五一致）

> B3 / B4 / B5 / B6 / B8 / B11 / B12 在本 diff 上**已核闭合**（§3.1），作为交付轮的**常驻约束**保留（交付 diff 若偏离即重启复查）。B2 / B7 / B9 设计文本项已在设计 iteration 1 落实（SA1 §14）并经本轮核对（B9 见 I-6 ④）。

| # | 类型 | 内容 | 依据 | 状态 |
|---|---|---|---|---|
| **B1** | Host 动作（可采纳） | D6 回写已落 materialize 记录 + 源注释（I-7 ④ / I-8 ②）；**不改** extract 记录 / 基线 ✓；向 PR #485 转达指针修正（非阻塞） | S1；D6 | 待 Host 执行 |
| **B10** | Host/Controller 动作（可采纳） | R-batch / R-legacy / R-dead 在 issue #486 评论登记 + ticket 回填；AC2 登记口径限定单操作链式、排除批量信封兄弟 set | N12(a)；#482 R13/R16 | 文本就绪（I-8 ①）；待执行 |
| **B13** | 文本（非阻塞） | 设计 §7.5 L304「`n = normalizeSite(site)`」→ 对齐为实现序：「先既有结构形态前置判定（R2-M1 既有裸 throw 通道逐字保留：E200 / E206 / E201-D），再 `normalizeSite` 双树对表」；SA3 §8 D-1 已登记，SA1/Host 可在下一次文本轮原位对齐，不门禁交付 | D-1 ② ③ | 待文本对齐 |
| **B14** | 绑定（交付轮） | **交付 diff 恒等**：交付 commit 的生产路径（6 个 src 文件 + `package.json`）必须与本次被审 working-tree diff **逐字节相同**；两份 untracked 测试文件必须随 commit 纳入（否则 A-6 `expectCarrierTopology` import 断裂、门 2 红）；任何门禁后生产改动（含 SA4/SA7 要求的修订）→ 重启实现轮冲突复查 | 本报告 §2.3；AC5 | 交付轮核对 |
| **B-PR** | Host 动作（可采纳） | PR 体不含 `Closes #483` / `Fixes #483`；建议 commit message（SA3 §9）可采纳 | AC9；设计 L625 门 9 | 待 Host 执行；SA4/SA9 核对 |

**Owner 升级：不需要。设计修订轮：不需要**（B13 为非阻塞文本对齐）。若 SA4 / SA7 另有阻断以其产物为准（任何生产改动受 B14 约束）。

## 9. Verdict

**`clear`** — 0 hard-conflict；0 evolution-required；0 新 override。设计后门禁 §10 (a)–(h) 逐项在实际 diff 上闭合：(a) 失败语义 implements-existing-decision（新增 `DerivedInvariantError` 仅 `detached-build.ts`、7 个基线文件计数逐文件相同、`navigateLive` / `childNodeOf` / `mutation-local` 文本与通道逐字、哨兵仍仅 `resolveNode`、`navOrReject` IDENTICAL、`prepareCommit` 不改道、(F) E205 链物理封闭、fatal / nested-path / AH-1…AH-5 零翻转且锁文件零 diff）；(b) no-conflict（导航 seam 零值树 / 零判别式、七导航函数 IDENTICAL、`valueLegal` 委托 vfsl 公共接缝、builder 零 `discriminator`）；(c) no-conflict（`index.ts` 零 diff、签名不变、六调用行逐字、无新 `code`、无环）；(d) no-conflict（闸门 / S5·S6 / S9 / `fatal.ts` 零 diff）；(e) implements-existing-decision（门 5 七文件 136 tests 零翻转、零锁编辑、仅载体可观察）；(f) implements-existing-decision（回落保真不重试、R2.5 块逐项、P1 全量 40+14）；(g) implements-existing-decision（Z 集 tracked + untracked 0 行、0.3.2 恰一行、lockfile 中性）；(h) no-conflict（登记 / 回填 / 指针转达 / commit message 全部可采纳）。**偏差 D-1 = no-conflict**：不是 D2 可达集的收窄（定义域内无 union 节点、合法派生物两序等价），而是对 ADR-0007 条款 5 / #482 R5·R17 / B6 / 设计 DENY 与设计自身硬约束的兑现（设计字面序会扩张 E204 可达集并翻转 SA7 δ 锁）；留一处非阻塞文本对齐 B13。新观察面 O-1…O-3 均 no-conflict。

## 10. requiresConflictRecheck

**`false`**（交付轮）—— 实现后复查已闭合：公共 API / wire / schema / 持久化 / 状态机 / 生命周期 / 失败语义 / 正式 override 均已在实际 diff 上核对，无待实现项；(h) 与 B1 / B10 / B-PR 为 Host/Controller 执行动作（本轮已裁可采纳，SA4/SA9 核对），不构成决策面；B13 为非规范文本对齐。
**条件性重启**（常驻规则，非待办）：交付 commit 的生产路径偏离本次被审 diff（B14）、SA4/SA7 要求触及冻结面的修订、或 SA4/SA9 发现新决策面 ⇒ 重新派发实现轮冲突复查。
