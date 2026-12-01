# SA8 冲突报告 — issue #486（**实现轮冲突复审 · 终局 diff 复查**，iteration 1；原位更新）

> dispatch `sa-33866cfb-ce4d-4aa3-aa59-921499c29b74`（role `mabf-sa8`，phase `conflict-gate`，iteration 1）。
> 被审对象：**implementation — 已提交的交付 diff `c3ea4977ab5e05c7a501d36a794870a6ff7edebd..c20a36edaa1d762fe364e3a7a044ae68a35a7c42`**（branch `mabf/issue-486`，两 commit：`17b3237` + `c20a36e`；base = 父 PR #485 head `c3ea497`），对照最终文件内容。
> 触发：本报告前轮登记的绑定 **B14**（前轮 §8：任何门禁后生产改动——含 SA4/SA9 要求的修订——重启实现轮冲突复查）；SA9 以 **SA9-M1（MAJOR）** 登记该流程门缺口（`wiki/raw/task_issue-486_sa9_standards_review.md:32-43`）并明示「no-conflict 结果即可闭合、不改代码」。前轮（iteration 0，dispatch `sa-fdc4f96f…`）审查对象为 SA3 iteration 0 的工作树；其后 SA3 iteration 1（SA4-m1/m2/m3，随 `17b3237` 入库）与 iteration 2（SA9-m1–m5 / SA10-m1–m3，`c20a36e`）改动了生产路径 ⇒ 本轮按 B14 **对最终 diff 全量重审**，不沿用前轮结论。
> **当前 verdict：`clear`，`requiresConflictRecheck: false`（交付轮）**（§9 / §10）。**`c20a36e` 已放行交付**（§10）。配套：`wiki/raw/task_issue-486_relevant_decisions.md`（决策摘录 + 绑定 B1–B14 终局处置）。
> 本轮只读被审对象：未改任何代码 / 测试 / 设计 / 决策文档 / 其他评审产物；**未运行测试**（零翻转与绿证据 = 读取 SA3 iteration 2 日志 `/tmp/sa3-i2-*.log` 并核对其 mtime 晚于最后一次源码编辑、早于 commit，§2.4）；未派发其他 SA；未 commit / push。
> **Issue #486 comments = 1**：本轮以 `gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate` 实读唯一评论 `7314137827`（`updated_at 2026-12-01T14:22:10Z`，MEMBER）= Controller「MABF 交付登记（#486 / round 1）」——内容为 R-batch / R-legacy / R-dead / R-absent-intermediate / R-ctx 残余登记 + AC2 口径限定 + 父 PR #485 指针修正转达 + D-1 偏差如实登记；**非 Owner 决策覆盖**（无任何条款改写 / 废止 / 新裁决）⇒ 本轮不创建任何 override。Owner 输入仍仅两处：#486 正文 AC 九条 + 基线 D1–D6。

---

## 1. Reviewed subject

**implementation（终局 diff）**。任务：(1) 在 `c3ea497..c20a36e` 上逐项重验前轮 §10 (a)–(h)；(2) 对前轮之后的门禁后改动逐条裁决（触及失败语义或冻结面）：`mutation.ts` `navigateLiveForSet` 返回面、`detached-build.ts` `normalizeSite` union 折叠收窄 / 两处回落循环改 `memberSite` / 头注措辞、契约测试 proposed oracle + P2 path 收紧、两处 doc-only 修订；(3) 刷新 B14 处置；(4) 给出交付轮 `requiresConflictRecheck` 与 `c20a36e` 放行结论。只裁 ADR / 规范 / 架构边界相容性；不评设计优劣（SA2）、实现质量（SA4/SA7）、测试充分性（SA10）。

**Owner 评论映射**：无 Owner 反馈（见文首）；不存在 Owner 评论覆盖；D2 回落仍为基线自带 owner 裁决（非 SA8 代创）。

## 2. Inputs and decision set

### 2.1 被审输入
- 交付 diff：`git diff c3ea497..c20a36e`（22 文件：生产 6 src + `package.json` + 3 测试 + materialize 设计记录 + 11 个 `wiki/raw/task_issue-486*.md` 流水线产物）+ HEAD 文件内容（`detached-build.ts` 633 行 / `mutation.ts` 1067 行 / `mutation-local.ts` 645 行）。
- 门禁后增量：`git diff 17b3237..c20a36e`（8 文件 numstat：`detached-build.ts` +12/−12、契约测试 +77/−19、`task_doc-runtime-materialize-root_design.md` +15/−6、`task_issue-486_design.md` +25/−12、`dispatch` +70/−0、`sa10` +163/−0、`sa3_impl` +121/−0、`sa9` +123/−0）与 `17b3237` 相对 SA3 iteration 0 工作树的增量（`mutation.ts` 返回面、helper `continue`、设计 §7.5 / R2.5 注记，见 SA3 I1-1）。
- 评审链：`task_issue-486_sa9_standards_review.md`（reject，唯一 MAJOR = SA9-M1；m1–m5）、`task_issue-486_sa10_spec_review.md`（approve；m1–m3）、`task_issue-486_sa4_review.md`（approve；m1–m6）、`task_issue-486_sa3_impl.md`（iteration 0/1/2）、`task_issue-486_design.md`（803 行；§7.3 规则 1-6 L266-272 / §7.4 L278-298 / §7.5 L300-306 / §7.7 / §7.9 / §13.1 L677 / §14）、`task_doc-runtime-materialize-root_design.md`（§4.3 L400-450 / §4.4 L452-516 / R2.5 L1027-1069）、前轮 SA8 两产物。
- 日志（只读 corroborate，不入仓）：`/tmp/sa3-i2-gate{1-contract,2-a6matrix,3-docruntime,3-base,4-zeroflip,6-typecheck,7-roottest}.log`。

### 2.2 决策集（与前两轮同一集合；本轮复核未变）
`docs/adr/**` 35 文件全部「已接受」（0007 仅 Runtime/open/read 条款由 0008 部分取代；本票相关条款 1/2/4/5/6/7 不在取代范围；无整篇 superseded）；根 `CONTEXT.md`；`docs/vfsl/**`、`docs/protocols/**`、`docs/integration/**`、`docs/AGENTS.md`；`packages/doc-runtime/AGENTS.md`、`packages/vfsl/AGENTS.md`、`packages/namespace-runtime/AGENTS.md`；经 ADR-0007 L114 纳入引用的 `wiki/raw/task_237_design.md` §7.3 错误分类表（L229 / L234 / L235）；上游 SA8 决议 `task_issue-482_conflict_report.md` §I / `_relevant_decisions.md` R1–R18；owner 基线 `task_issue-483_design_baseline.md` D1–D6。**时效核对**：`git diff --name-only c3ea497..c20a36e -- docs CONTEXT.md` → 0 行 ⇒ 决策文本相对前轮零变化。摘录见 `_relevant_decisions.md` §一–§四。

### 2.3 工作区事实（本轮亲证）
- `git rev-parse HEAD` = `c20a36edaa1d762fe364e3a7a044ae68a35a7c42`；`git merge-base HEAD c3ea497` = `c3ea497`（线性两 commit）。
- `git diff --stat HEAD -- packages/doc-runtime/src packages/doc-runtime/test packages/doc-runtime/package.json` → **空** ⇒ 交付生产路径与工作树逐字节相同；`git status --porcelain --untracked-files=all` 仅 1 行 ` M wiki/raw/task_issue-486_dispatch.md`（Controller 派发日志 +20 行，非生产、非被审对象）；无 untracked、无 staged、`git stash list` 空。
- 全树变更 = 22 文件（§2.1），与设计 §11 ALLOW 逐路径一致；**无 ALLOW 范围外路径**。

### 2.4 证据时效性
最后一次源码编辑：`detached-build.ts` 22:38:52、契约测试 22:39:21、`mutation.ts` 22:11:32、helper 22:11:34（2026-12-01 +08:00）。SA3 iteration 2 日志：`gate4-zeroflip` 22:41:01 → `gate3-docruntime` 22:41:42 → `gate3-base` 22:42:10 → `gate1` 22:42:43 → `gate2` 22:42:45 → `gate6` 22:42:20 → `gate7-roottest` 22:49:46 → `gate3-docruntime-retry` 22:50:31 ⇒ **全部晚于最后一次源码编辑、早于 commit `c20a36e`（22:52:35）**。commit 后无任何生产路径改动（§2.3）。SA8 未自行运行任何测试。

## 3. Decision analysis

> 分类：`no-conflict` / `implements-existing-decision` / `evolution-required` / `hard-conflict`。I-1…I-8 = 前轮 §10 (a)–(h) 在**最终 diff** 上的处置；N-1…N-5 = 门禁后改动裁决；D-1 = SA3 登记偏差（不变）；O-1…O-5 = 观察面。

### 3.1 (a)–(h) 处置表（对照 `c3ea497..c20a36e`）

| # | 核对面 | Decision / Clause | Subject behavior（最终 diff） | Classification | Evidence（本轮亲证，HEAD = `c20a36e`） | Required action |
|---|------|---|---|---|---|
| **I-1 (a)** | 失败语义 | ADR-0007 条款 5 L109-114 → #237 §7.3 L229/L234/L235；#482 R5 / R17 / R18；基线 D2 L30；B6 | 新增 `DerivedInvariantError` 仅 `detached-build.ts`；既有抛出点文本 / 通道零 diff；`UnionViewMismatchError` 仍仅 `resolveNode`；`navOrReject` 捕获面零 diff；`prepareCommit` 不改道；(F) E205 族物理封闭；零翻转 | **implements-existing-decision**（门禁后两处新 E204 入口仍属 L234 既定类、仅手造可达，见 N-2） | ① `new DerivedInvariantError` 计数：base 27 处 / 7 文件 → HEAD 42 处 / 8 文件；7 个基线文件**逐文件相同**（create-initial 1 / materialize 1 / mutation-local 12 / mutation 9 / replace 1 / resolve 2 / schema-replace 1）；唯一新增文件 `detached-build.ts` 15 处（L105 / L288 / L307 / L315 / L375 / L383 / L391 / L458 / L467 / L474 / L481 / L482 / L487 / L494 / L495）；② 7 个基线文件全部 `throw`/`UnionViewMismatchError` 相关行文本 diff（忽略行号）= 空，唯一差异为 `mutation-local.ts` import 行追加 `navigateLiveForSet`（非 throw）；`mutation.ts` 9 条 `DerivedInvariantError` 文案 base L188-707 ↔ HEAD L196-765 **逐字相同**（含导航三条 L584 / L597 / L606 = base L532 / L543 / L550；`childNodeOf` L760 / L765 = base L702 / L707）；③ `git diff -U0` hunk 边界：`mutation.ts` 末 hunk 止于 HEAD L610 ⇒ L611 起（`UnionViewMismatchError` L618 / `matchesView` L626 / `admitsPath` L641 / `probeUnion` L668 / `resolveNode` L697 / `carrierCompatible` L741 / `childNodeOf` L752）**逐字节 = base**；L59–L457（`LiveStep` L143 / `prepareMutation` L185 含 E204/E205 收编 L228-236）逐字节 = base；`commitPrepared` L498-517 IDENTICAL（Python 抽取）；Python 函数体抽取比对：七导航函数 + `UnionViewMismatchError` + `prepareMutation` + `commitPrepared` **IDENTICAL**；④ `new UnionViewMismatchError` 全 src 仅 `mutation.ts:710/713`（均在 `resolveNode`）；⑤ `navOrReject` L110-125 IDENTICAL（仅捕获哨兵 → `failIssue([...prefix])`，其余 `throw err`）；调用点 4 = L503 / L575 / L604（`navigateLive`）+ L615（`navigateLiveForSet`，仍在包装内）；`targetNav` 仅消费 `.kind` / `.issues`（L616），`.value` 零消费；⑥ `prepareCommit` L432-490：L441 `buildTopEntries(derived, proposed)` 不变；L448 / L477 `navigateLive(rootMap, rootStructureNode(derived), …)` 两处保留；`prepareMutation` 路由段 IDENTICAL（非 `set([])` 一律 `prepareLocalMutation` ⇒ 死分支仍不可达）；⑦ (F) 链封闭（`navigateSteps` L562-612）：`readTerminal=false` 末步跳过 `live = parentLive.get(seg)` / `logical`（L588-591）与终点 `resolveNode`（L608-610）；`childNodeOf(resolved, seg, parentLive, parentLogical, …)` 只在**父位**做无 hint `resolveNode`（L752-767）⇒ 终点 `live===undefined` 不再进入 `matchesView` → `carrierMismatchIssue(null)` | — |
| **I-2 (b)** | 导航 / 构造 seam 分离 | #482 R9 / R2 / D10；ADR-0007 L22-23 分层；ADR-0003 L23；基线 D2 L29 / D3(a)；vfsl AGENTS；B4 / B5 | 导航函数零 `derived.values` / 零 `discriminator`；`valueLegal` 委托 vfsl；`detached-build.ts` 零 `discriminator` | **no-conflict** | ① `grep "derived\.values\|discriminator"`：`mutation.ts` 0 / `mutation-local.ts` 0 / `extract.ts` 仅 L167 既有注释（base 同条）；② 七导航函数 IDENTICAL（I-1 ③）；`mutation.ts` 全文件零 `derived.values`（ROOT 起点经 `rootBuildSite`）；③ `detached-build.ts`：`discriminator` 0 / `validateSubtree` 0 / `InternalError` 0；import 仅 `yjs` + `@nomicore/vfsl` 公共面（`applyMutationAtBoundary` 值 + 类型）+ 包内 `carrier.js` / `resolve.js` / `xml-parse.js` / `fatal.js`；`packages/vfsl/**` 在范围内 0 行 diff；④ `valueLegal` L410-417 = `applyMutationAtBoundary(derived, { prefix: [], relPath: [], node: member, kind: 'union' }, undefined, { op: 'set', value: v }).ok`（设计 §7.1 R-v 逐字）；⑤ `derived.values` 代码读取仅 `detached-build.ts:104`（`rootBuildSite` ROOT 别名守卫）与 `:314`（值 ref 解析器）——构造 seam，基线 D2/D3(a) 授权 | — |
| **I-3 (c)** | 公共 API / 模块边界 | doc-runtime AGENTS L14；#482 R8 / R11；AC9；issue #88 单源；B11 | `index.ts` 零 diff；`buildTopEntries` 签名不变；六调用表达式逐字；无新 `code` | **no-conflict** | ① `index.ts` 在 Z 集 0 行 diff；`export` 计数 base 19 = HEAD 19；无 `BuildSite` / `resolveBuildSite` / `rootBuildSite` / `childBuildSite` / `elementBuildSite` / `navigateLiveForSet` / `buildTopEntries` 任一导出；② 签名行 base L44 = HEAD L113 `export function buildTopEntries(derived: DerivedSchema, snapshot: unknown):`；③ 六调用表达式文本多重集 base ↔ HEAD **IDENTICAL**（`create-initial-document.ts:154` / `install-verify.ts:101` / `materialize.ts:136→137` / `mutation.ts:433→441` / `replace.ts:127` / `schema-replace.ts:237`；仅 materialize / mutation 因注释与导航改动行号平移，表达式逐字）；`buildDetachedValue` 第 2 参 `node: StructureNode` → `site: BuildSite` 为包内 @internal（`index.ts` 不导出）；④ 三个 src 文件 diff 新增行 `DOCRT-E*` / `\bcode\s*:` → 0；⑤ `public-surface-guard.test.ts`(6) 与 `public-surface-type-guard.test-d.ts`(14) 零 diff + 绿（`gate4` ✓）；新测试仅 import `../src/index.js` 公共面 + `@nomicore/vfsl` 公共面 + helper；⑥ import 图：`detached-build.ts` → `fatal.ts`（仅 import `yjs`）单向，无环 | — |
| **I-4 (d)** | fast path 闸门 / legacy S5·S6 / S9 / `fatal.ts` | ADR-0033 L19-23；ADR-0034 L20-21；#482 R10；B11 | 零 diff | **no-conflict** | ① 闸门两行 L340 `plan.node.kind === 'object' && resolvedBoundary.kind === 'map'` / L449 `plan.node.kind === 'array' && resolvedBoundary.kind === 'array'`（base L329 / L428）位于 hunk 之外 ⇒ 逐字节相同；② S5 `walk(boundaryNode, boundaryLive, [], resolve)` L386 / L494 / L556 与 S6 `applyMutationAtBoundary(derived, plan, …)` L296 / L392 / L499 / L567 调用行均在 hunk 之外 ⇒ IDENTICAL；`mutation-local.ts` 14 个 hunk 全部落在头注 / import / 7 处构造点 + 注释；③ `install-verify.ts` / `fatal.ts` 在 Z 集 0 行 diff（tracked + untracked）；④ fast path F4 仅换构造节点来源（hunk L452 注释 + L455 `elementBuildSite(...)`）；F1-F3 / F5 行零 diff | — |
| **I-5 (e)** | 连带面可观察变化仅载体 | ADR-0007 L25 / L58；条款 2 L83-91；基线 D1；设计 §13.1；B3 | 门 5 零翻转证据成立；零翻转锁测试零编辑 | **implements-existing-decision**（条款 1「正确」+ 条款 2 载体合法性兑现） | ① `git diff --name-status c3ea497..c20a36e -- packages/*/test` 恰 3 文件：A-6 `issue-237-path-localized-validation-red.test.ts`（M；删除行 = **0**，纯新增 74 行）+ 两新文件；DENY 列出的零翻转锁（`materialize-root`(59) / `-rev2`(23) / `create-initial-document`(9) / `replace-root-content`(13) / `schema-replace-lifecycle-meta`(8) / `transaction-fatal-materialize-contract`(16) / `extract-union-trial`(8) / `apply-validated-mutation-fatal-contract`(4) / `nested-path-repro`(2) / `sa7-fatal-dynamic-verify`(8) / issue-350/436/441/482 / public-surface）全部 0 diff；SA7 δ 锁 `packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts` 零 diff（`packages/namespace-runtime` 全树 0 行）；② `gate4-zeroflip`（22:41:01）21 files / **312 tests** 全 ✓ + `Type Errors no errors`；`gate7-roottest`（22:49:46）**496 files / 6123 tests** + `Type Errors no errors`、无 ELIFECYCLE；③ S9 `verify` 输入零变化（`install-verify.ts` 零 diff）；④ 可观察差 = 载体（契约 25 + A-6 维度 2）；N-2 两处新 E204 入口未翻转任何锁（手造稀疏 / `(plain,union)` 无锁覆盖且合法基线不可达） | — |
| **I-6 (f)** | D2 回落保真 + R2.5 登记 + P1 全量 | 基线 D2 L28-32 / D4 L40；#237 §7.3 L234；#482 R16；B8 / B9 | 回落分支保真、不跨成员重试；R2.5 块明示两类处置；P1 对全部成功用例强制 | **implements-existing-decision** | ① `buildUnion` L239-257：L247 `pickUnionMember` → `i !== undefined` **直接** `return buildValue(memberSite(site, i), …)`（无重试）；回落 L250-255 声明序 `for j` 首个 `kind==='value'` 返回；F6 文案 L256 逐字（仅 `site.node.` 变量名）；② `rootEntries` L136-168 同形（L155-156 选中即返回；L158-164 回落；ROOT 回落文案 L165 逐字；尾 throw L167 逐字）；③ walker `resolveUnionSite` L432 `i ?? 0`；④ R2.5 块（materialize 记录 L1027-1051）：可检测两树分歧 → E204（`normalizeSite` / `rootBuildSite` / 值 ref 解析器；与 #237 L234 同类）+ 不可检测 parity 违反 → 回落首可构造 + F6 + P1/P2 + walker 取成员 0 失败形态 E204 + SA4-m3 实现注记（结构形态前置判定先于 `normalizeSite`）——B9 逐项 ✓；⑤ P1 全量：helper L204-212 `legal.length > 0`（消息含「D2 parity」）、L213 `legal[0]`（D4）；A-6 L648 成功分支对**全部** `CASES`（40 + 14）调用 `expectCarrierTopology`；`gate2` 69/69 ✓ | — |
| **I-7 (g)** | 零 ADR / 规范 / lockfile / vfsl / 下游 diff；0.3.2 恰一行 | 基线 D5 L42 / §4 L67；AC6 / AC7；#482 R1；B11 / B12 | 可执行证据（tracked + untracked） | **implements-existing-decision** | ① Z = `docs CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/AGENTS.md packages/doc-runtime/tsconfig.json packages/doc-runtime/src/{index,install-verify,fatal,replace,create-initial-document,schema-replace,read,window,tx-guard,resolve,xml-parse,xml-serialize}.ts`：`git diff --name-only c3ea497..c20a36e -- Z` → **0 行**；`git diff --name-only HEAD -- Z` → 0 行；`git status --short --untracked-files=all -- Z` → 0 行；`git diff --cached` 空；② 全树 22 文件全部 ALLOW；③ `package.json` numstat `1 1`：恰 `-"version": "0.3.1"` / `+"version": "0.3.2"`；`pnpm-lock.yaml` / 根 `package.json` 0 行；doc-runtime 在 lockfile 仅 `link:`（L34 / L224 / L258）；消费方 `namespace-runtime:22` / `namespace-registry:25` / `apps/yjs-server:20` 均 `workspace:*`；④ `git diff --check c3ea497..c20a36e` exit 0；⑤ B1：extract 设计记录 / 基线 / `task_237_design.md` / `task_issue-482_*` / materialize 记录的历史 SA8 产物 0 diff | — |
| **I-8 (h)** | 登记与交付形态可采纳性 | #482 R13 / R16；AC2 / AC9；基线 L3；设计 §13.3 / §12.4 门 9；B1 / B10 / B-PR | 登记**已执行**；PR 关键词项可采纳 | **no-conflict**（Host/Controller 动作，裁决可采纳） | ① 登记评论 `7314137827` 实读：R-batch（含可达示例 + 「本票不登记测试」）/ R-legacy（含 keep-root 存量）/ R-dead / R-absent-intermediate / R-ctx 五项 + AC2 口径限定单操作链式、排除批量信封兄弟 set + 父 PR #485 指针修正转达 + D-1 如实登记 ⇒ B10 / B1 文本项已兑现（评论指针仍写 `17b3237`，建议 Host 刷新为 `c20a36e`，非阻塞）；② 两条 commit message：`grep -i "closes\|fixes\|resolves"` → 0 命中；均含 `Refs #483（不关闭）`（`17b3237` 正文「修复 #483 登记的三极性缺陷」为描述句、非关闭关键字）⇒ B-PR 可采纳；PR 体体检仍为 Host 执行 | Host：登记评论指针刷新（非阻塞） |

### 3.2 门禁后改动裁决（前轮之后；每项触及失败语义或冻结面）

| # | 改动 | Decision / Clause | 可达性分析 | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| **N-1** | `mutation.ts` L549-558 `navigateLiveForSet`：`return navigateSteps(…, false)`（裸 `LiveStep`，携带末步**未推进**的父位 `live`）→ `const step = …; return { node: step.node }`（SA4-m1 / SA3 I1-1，随 `17b3237` 入库；SA9-M1 点名的「最终 `mutation.ts` blob」） | #482 R17 / R18（哨兵归属与捕获面）；ADR-0007 条款 4(iii) L98-107（set 不读目标位旧值）；B4（`navigateLive` 签名/行为逐字不变）；B6 | 纯返回面收窄：声明类型 `{ node: StructureNode }` 与实际对象一致；唯一调用点 `mutation-local.ts:615-616` 只消费 `.kind` / `.issues` ⇒ **运行时行为零变化**；`navigateLive`（`readTerminal=true`）循环体与终点返回逐字节 = base | **no-conflict** | ① `navigateLive` 签名 L531-537 与 base L514-520 **逐字节相同**；② `navigateSteps` L562-612 在 `readTerminal=true` 下：`readStep = true \|\| …` 恒真 ⇒ 两处 `if (readStep) {…}` 恒执行；去掉 3 行注释 + `readStep` 常量 + 守卫括号 + 终段三元后的规范化循环体与 base `navigateLive` 循环体 **32/32 行逐字节相同**（Python 规范化比对）；③ 三条导航 `DerivedInvariantError` 文案 L584 / L597 / L606 逐字 = base L532 / L543 / L550；无分类移动、无抛出点改道；④ `navOrReject` IDENTICAL；`UnionViewMismatchError` 仍仅 L710 / L713；⑤ `gate1` 契约 25/25（含 K10——本 seam 唯一调用链）✓ | — |
| **N-2(i)** | `detached-build.ts` `normalizeSite` L358-371：union 折叠由 `(leaf\|plain, union)` 收窄为 `(structure.kind === 'leaf' && value.kind === 'union')` ⇒ 手造 `(plain, union)` 对由「接受（`copyJsonDomain` 静默构造 plain JSON）」改为落 L383 `DerivedInvariantError('两树分歧: 构造位 kind 对不齐（结构 plain / 值 union）')` → E204（SA9-m2 / SA3 I2-1 #2） | ADR-0007 条款 5 → #237 §7.3 L234（手造派生物「两树分歧」→ E204 pre-commit-internal）；#482 R5（E204 触达集只收窄不扩张；「入口」= 可达输入类，前轮 S4 口径）；R2.5（可检测两树分歧仍为 invariant error）；设计 §7.3 规则 2 L268 闭集（`(leaf, …\|union)` `(plain,array)`；其它组合 → `DerivedInvariantError`）；设计 §13.1 L677（「两树对齐假设（索引对齐、kind 对表）被手造派生物破坏 → 手造 → E204（既有收编）」）；条款 5 文体纪律（分类表文本 / 边定义 / 码集零变化；不改道既有抛出点） | **合法派生物不可达**：结构 `plain` 仅由 `YPlainArray` 产出（`evaluate.ts:140`、`terminalOf` L225），其值侧恒 `{kind:'array'}`（L327-328）⇒ `evaluate` 产物不存在 `(plain, union)`；仅手造派生物 / 手造 ref 链可达。相对 base：该手造子形态原为「静默接受 / 领域 issue」；相对设计闭集：**设计早已规定为 E204**，前轮被审实现少做了一个闭集项（SA4 §12 观察、SA9-m2） | **implements-existing-decision**（补齐 L234「两树分歧 → E204」在该手造子形态上的兑现；**非新 E204 入口类**：仅手造可达 + L234 既定类，与前轮 S4 / I-1 同一判据） | ① docblock L333-337 闭集文本在 `17b3237`↔`c20a36e` 间 IDENTICAL（代码向 docblock / 设计 §7.3 对齐，非文本扩面）；② 同一哨兵类、同一文案 L383、同一通道（`mutation.ts:228-236` → E204 / `materialize.ts` / `replace.ts` → E204 / `schema-replace.ts` → E204 / ⑥ scratch → E201-D），`fatal.ts` 零 diff；③ 无既有 throw 改道（L383 为前轮已存在的抛出点，仅到达条件收窄）；④ `gate4` 312/312、`gate7` 6123/6123 零翻转（无锁覆盖该手造形态）；⑤ D-1 顺序不变（L147-151 前置判定先于 L152 `normalizeSite`）⇒ SA7 δ 锁（`structure.node=42` → E206）保持 | — |
| **N-2(ii)** | `detached-build.ts` 两处回落循环（`rootEntries` L158-164 / `buildUnion` L250-255）：`if (member === undefined \|\| memberValue === undefined) continue;` → 直接 `memberSite(n\|site, j)`（SA9-m3 / SA3 I2-1 #3）⇒ 手造**稀疏**成员数组（两侧等长、含空洞）在无值合法成员的回落域由「静默跳过 / 全跳后 `firstIssue!.message` 非哨兵 `TypeError`」改为 `memberSite` L391 `DerivedInvariantError('两树分歧: 构造位 union 成员索引越界（j）')` → E204 | 同上 L234 / R5 / R2.5 / 设计 §13.1「索引对齐」行；基线 D2 L30（回落 = 首可构造，不以 E204 处理——约束对象 = **合法派生物**的 `pickUnionMember === undefined`）；R2-M1「不跳过」纪律（materialize 记录 §4.3「R2-M1 定谳：不存在跳过分支」）；设计 §7.4 L289 伪码 `buildValue(memberSite(s, j), …)`；#482 R17（不改道既有抛出点） | 回落循环本身在合法基线 **P1 不可达**（①/S6 通过 ⇒ ∃ 值合法成员）；循环内 `normalizeSite` L374 已要求两侧等长、`evaluate` 以 `t.members.map(…)` 产出稠密数组（L125 / L318）⇒ `members[j] === undefined` 仅手造稀疏数组可达。相对 base：base 循环 `for (const member of node.members)` 遇空洞 → `resolve(undefined)` 读 `cur.kind` → 非哨兵 `TypeError` → E205 / E206（L235 类，误分级）；相对前轮被审实现：静默 `continue`（可能让其它成员胜出或退化 `TypeError`）。现统一为 L234 既定类 | **implements-existing-decision**（恢复设计 §7.4 / 记录 §4.4 伪码指定的 `memberSite` 路径；复用**既有** `memberSite` 抛出点与文案，非新抛出点；D2 回落语义零变化——合法派生物回落 = 首可构造 + F6 逐字 L256 / L165） | ① `memberSite` L387-394 IDENTICAL 于前轮（文案 / 哨兵不变）；② 两循环其余行（声明序、首个 `ok`/`value` 即返回、`firstIssue` 首真、F6 / ROOT 回落文案）零 diff；③ 零翻转（`gate4` / `gate7`）；④ 残余（SA3 I2-6 如实登记）：**零成员**手造 union（两侧 `length === 0`）绕过循环体，仍在 `firstIssue!.message` 处非哨兵 `TypeError`——**base 同款**（`for…of` 空数组同样不迭代），#486 零变化，见 O-5 | — |
| **N-2(iii)** | `detached-build.ts` L111-112 `buildTopEntries` 头注：「六个调用方零 diff」→「六个调用表达式逐字不变；`materialize.ts`/`mutation.ts` 的允许注释/导航改动不改任一调用表达式」（SA9-m4） | 前轮 I-3 ③「如实更正」 | doc-only，与 I-3 ③ 事实一致 | **no-conflict** | 调用表达式多重集 IDENTICAL（I-3 ③） | — |
| **N-3** | `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts`（+77/−19，SA10-m1/m2）：新增 `expectProposedOracle(derived, proposed, expectedOk)`（`validateLogicalSnapshot(proposed)` = 该案 oracle 期望；成功案 `true`、N1/N4/N5/P2 `false`）；`expectValueDomainIssues` 的 `issue.path` 由 `>= payloadPath.length - 1` 收紧为完整 `payloadPath` 前缀 | AC9 测试纪律；设计 §12.2 / SA6 契约 §12.2；公共面边界（doc-runtime AGENTS L14） | 测试-only；断言只增强（收紧）；零 `vi.mock` / `readFileSync` / 源码字符串断言；import 仅 `../src/index.js` 公共面 + `@nomicore/vfsl` 公共面 + helper；**无规范主张、无公共面移动、无 skip/only/todo/it.fails** | **no-conflict** | ① import 行零变化（`validateLogicalSnapshot` 原已 import）；② `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` → 0；③ `gate1` 25/25 ✓ | — |
| **N-4** | doc-only：(α) `task_issue-486_design.md` §7.7 `navigateLiveForSet` 伪码 / docblock / 附 A 对齐交付契约 `{ node: step.node }`（SA9-m1）；(β) materialize 记录 §4.3 `rootEntries` 段加「历史说明 + 前向指针 §4.4 / R2.5」、L420 行注改回「回落分支：首个构造成功成员胜」（SA9-m5）；(γ) 两份记录成本措辞由全局「≤2× 常数」收窄为「每个 union 局部 ≤2×；固定 schema 下渐近同阶，不主张任意嵌套深度全局 ≤2×」（SA10-m3）；(δ) 设计 §14 追加 iteration 2 映射行 | ADR-0007 条款 7 L121-124（成本**模型** = 渐近阶：O(path depth + boundary size) / union 边界按边界规模 / O(ROOT) / owned update 最小化）；§4.4 / R2.5 一致性；`docs/AGENTS.md` L5（`wiki/raw/` 非规范） | (α) 文档与 N-1 交付源码逐字一致；(β) §4.3 伪码为旧签名示意，标记历史 + 前向指针后，§4.3 / §4.4 / R2.5 三处**不再互相矛盾**（§4.4 L461-469 伪码 `pickUnionMember` → `memberSite(s, i)` → 回落 `memberSite(s, j)` = 交付实现）；(γ) 收窄后**不再超出条款 7 所证**：条款 7 仅主张渐近阶，原「全局 ≤2×」为过度主张，现明示嵌套 union 逐层复验、不主张全局常数 | **no-conflict**（`wiki/raw/` 非规范；零 ADR / CONTEXT diff；记录与实现自洽） | `git diff 17b3237..c20a36e` 两文件均为 markdown 文本；R2.5 块 L1038-1051 文本与交付实现一致 | — |
| **N-5** | `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts:243`：`walkSite` map 分支 `if (childLive === undefined) return;` → `continue`（SA4-m2 / SA3 I1-1，随 `17b3237` 入库；dispatch 未列但属门禁后改动） | AC5 / 设计 §12.3（helper = 验收 oracle；合法基线不可达） | 测试-only；`undefined` 视同缺席时仅跳过当前键 | **no-conflict** | helper 在 `c20a36e` 零 diff；`gate2` 69/69 ✓；零内部 import | — |

### 3.3 SA3 登记偏差 D-1（不变）

| # | 裁决面 | Decision / Clause | Subject behavior | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| **D-1** | `rootEntries` 结构形态前置判定先于 `normalizeSite` | 基线 D2 L28-32；ADR-0003 L18；ADR-0007 条款 5 → #237 L229/L234；#482 R5 / R17；B6；设计 §11 DENY（`packages/namespace-runtime/**` 禁改） | L147-151 `resolve(site.node)` + 结构 `root` 解包后 kind ∉ {map, union} → 裸 `throw new Error('ROOT 结构节点非 map 形（手造派生物）')`（文案逐字），**然后** L152 `normalizeSite`。相对前轮零变化；N-2(i) 收窄发生在 `normalizeSite` 内 ⇒ 不触及该通道 | **no-conflict**（且相对 R17 / B6 为 implements-existing-decision） | ① D2 可达集零变化（前置判定定义域 = ROOT 结构节点非 map/union，域内无 union 节点）；② SA7 δ 锁 `runtime-replace-schema-sa7-dynamic.test.ts:640-680`（`structure.node=42` → E206）零 diff + `gate7` 6123/6123 ✓；③ B13 文本对齐**已闭合**：SA4-m3 将实现注记写入设计 §7.5 L306 + materialize 记录 R2.5 L1049-1051（随 `17b3237` 入库） | — |

### 3.4 观察面（非冲突，登记）

| # | 观察 | Classification | 说明 |
|---|---|---|---|
| O-1 | `resolveBuildSite` walker 下钻诊断（L458 / L467 / L474 / L481 / L482 / L487 / L494 / L495） | **no-conflict** | 前轮已裁；最终 diff 零变化；仅手造派生物可达（`planMutationBoundary` 与 `evaluate` 同一 IR）；#237 L234「两树分歧」类；设计 §7.4 已登记 walker 回落失败形态 E204 |
| O-2 | `rootEntries` 对嵌套 `root` 解包（L148 / L345） | **no-conflict** | 前轮已裁；设计 §7.3 规则 2 明文；手造专属 |
| O-3 | 预存在不对称：「ROOT 结构节点非 map 形」裸 throw → E200 / E206，而 #237 L234 把手造派生物归 E204 | **no-conflict**（预存在、#486 零变化） | HEAD 既有两级 fatal 制（SA7 δ 锁）；#486 经 D-1 保持；不在本票范围 |
| O-4 | R2.5 块「可检测两树分歧形态」括号枚举（ROOT 别名缺 / kind 对不齐 / 成员数不对齐 / 值 ref 缺名或环）未字面列出 N-2(ii) 的「成员位缺席 / 索引越界」与 O-1 的 walker 下钻段型诊断 | **no-conflict**（文本完整性，非阻塞） | 该枚举为举例式；设计 §13.1 L677「索引对齐」行已登记「手造 → E204（既有收编）」；`memberSite` 抛出点与文案前轮已裁（O-1 同类）。可选：下次文本轮在 R2.5 括号内补「成员位缺席 / 下钻段型不齐」一词 |
| O-5 | 预存在：**零成员**手造 union（两侧 `length === 0`）在回落分支 `firstIssue!.message` 处非哨兵 `TypeError`（→ E205 / E206） | **no-conflict**（预存在、#486 零变化） | base `for (const member of node.members)` 对空数组同样不迭代 → 同一 `TypeError`；SA3 I2-6 如实登记且故意不扩面（追加守卫 = 新 E204 抛出点，超出门禁后改动授权）；空 union 不可由 `parseVfsl` / `evaluate` 产出；任何对齐须另票并重裁 SA7 δ——本票不登记动作 |

### 3.5 裁决分布

| 分类 | 数量 | 项 |
|---|---|---|
| implements-existing-decision | 6 | I-1 (a)、I-5 (e)、I-6 (f)、I-7 (g)、N-2(i)、N-2(ii) |
| no-conflict | 15 | I-2 (b)、I-3 (c)、I-4 (d)、I-8 (h)、N-1、N-2(iii)、N-3、N-4、N-5、D-1、O-1、O-2、O-3、O-4、O-5 |
| evolution-required | 0 | — |
| hard-conflict | 0 | — |

合计 21 个对照项：(a)–(h) 8 + N-1…N-5（N-2 拆 i/ii/iii 共 7）+ D-1 + O-1…O-5。

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| 仓内 fail-loud 惯例（`fatal.ts` L44；非 ADR） | 基线 D2 L30（owner 裁决）——范围未扩大 | 仅 builder `pickUnionMember === undefined` 的合法派生物不可达态 | 实现核对：回落 = 声明序首个可构造 + F6 逐字；不跨成员重试；walker 取成员 0；可检测形态仍 E204（I-6 / N-2 ✓） |
| #482 R9 / D10「不读 `derived.values`」 | **非 override**（约束对象 = 导航 / 提取 seam） | 导航 / 提取 | `mutation.ts` / `mutation-local.ts` 零值树读取、七导航函数 IDENTICAL（I-2 ✓） |
| #482 §五 红线 5「不改 `buildUnion` / `mapEntries` / `buildDetachedValue` 输入语义」 | **非 override**（#482 PR 范围红线；让渡 T1） | 本票 | `buildTopEntries` 签名不变、`index.ts` 零 diff（I-3 ✓） |

本轮无需新 override；**Owner 升级：不需要**。Controller 登记评论 `7314137827` 为交付登记，非 override 权威来源。

## 5. Frozen surfaces（最终 diff 逐项核对）

| Surface | Must remain unchanged | Evidence | Actual result（`c3ea497..c20a36e`） |
|---|---|---|---|
| wire 字段 / 事件成员 / 复制协议 | 零变化 | ADR-0010/0013/0022/0032；`docs/protocols/**` | **零 diff**（Z 集 0 行）；commit 形态不变（`commitPrepared` IDENTICAL） |
| 派生 schema 形状 / `StructureNode` / `ValueSchema` / any-of / `drillStep` / vfsl 导出面 | 零变化 | ADR-0003 L22-23/L46；vfsl AGENTS | `packages/vfsl/**` **零 diff**；`validateSubtree` 未导出；`BuildSite` 为包内类型（I-2 / I-3） |
| ADR 全集 / `CONTEXT.md` / `docs/**` | 零 diff | D5；AC6 | **零 diff**（tracked + untracked；I-7） |
| `MutationIssue` / `ApplyValidatedMutationResult` / `MutationEnvelope` 形状与稳定码集合 | 零变化 | ADR-0007 L38/L46；ADR-0025/0026 | **零 diff**；新增 throw 无 `code`；无新 `DOCRT-E*`（I-3） |
| 公共导出集（`src/index.ts`） | 零变化 | doc-runtime AGENTS L14；#482 R8 | **零 diff**（19 = 19）；G6 锁 + public-surface-guard 绿（I-3） |
| fatal 分类表（E201-C/D、E203、E204、E205、E206；`committed` 语义） | 文本与边定义零变化 | ADR-0007 L109-114 → #237 §7.3 | `fatal.ts` 零 diff；E204/E205 收编文案逐字（`prepareMutation` IDENTICAL）；**E204 可达集（合法派生物）零变化**：N-2 两处新入口仅手造可达、落 L234 既定类；E205 只收窄（(F) 族封闭 + N-2(ii) 把手造稀疏形态由误落 L235 的 `TypeError` 收回 L234）；E200 / E206 / E201-D 既有裸 throw 通道经 D-1 保持（I-1 / N-2 / D-1） |
| `DerivedInvariantError` 基类 / `UnionViewMismatchError` 哨兵 / `navOrReject` 捕获面 | 零变化 | #482 R17 / R18 | 哨兵类 + 抛出点 IDENTICAL；`navOrReject` IDENTICAL；第四调用点仍在包装内，返回面收窄不改捕获面（I-1 / N-1） |
| `navigateLive` 签名与行为 | 逐字不变 | B4；#482 R17 | 签名逐字节相同；`readTerminal=true` 下循环体 32/32 行逐字节相同（N-1） |
| R-7 / R-14 文案 | 逐字不变、不含「非法」 | #482 R15 | `resolveNode` IDENTICAL ⇒ 文案零 diff |
| 零写入 / 禁 write-then-undo | 一切拒绝先于 live 写 | ADR-0007 L54/L109-110 | 全部新决策在 S7 构造期 / 事务外；N-2 两处哨兵在回落循环内抛出，仍在 `transactGuarded` 之前 |
| D2 回落语义（合法派生物） | 首可构造 + F6 逐字；不以 E204 处理 | 基线 D2 L30；B8 | 回落分支对合法派生物 P1 不可达；F6 / ROOT 回落文案逐字；N-2(ii) 只改手造稀疏形态的失败形态（I-6 / N-2） |
| 写槽映射 / `NSRT-*` / `NAMESPACE-*` | 零改动 | ADR-0008 L85-93；#482 R11 | `namespace-runtime/**` / `namespace-registry/**` / `apps/**` **零 diff**（含 SA7 δ 锁文件） |
| fast path 闸门 / legacy S5·S6 / S9 | 零改动 | ADR-0033 L19-23；ADR-0034 L20；#482 R10 | 闸门两行 / S5 / S6 调用行 IDENTICAL；`install-verify.ts` 零 diff（I-4） |
| 仲裁出口 / `walkUnion` / `mergeUnionViews` | 逐字不变 | #482 R4 | `extract.ts` 仅 D9① 注释（`carrier.ts` 仅 `return null;` 注释位移，语句不变） |
| `buildTopEntries(derived, snapshot)` 签名 / 六调用表达式 | 不变 / 逐字 | issue #88 单源 | 签名行逐字；六调用表达式多重集 IDENTICAL（I-3） |
| 零翻转锁测试（设计 DENY 全列 + SA7 δ） | 零 diff | 零翻转义务 | **全部零 diff**；`gate4` 21/312、`gate7` 496/6123 全绿（I-5） |
| `pnpm-lock.yaml` / 下游 pin / 根 `package.json` / `devEngines` | 零 diff | AC7 | **零 diff**；0.3.2 恰一行（I-7） |
| 基线 / #483 正文 / extract 设计记录 / #237 / #482 历史产物 | 不改 | 基线 L3；AC9；B1 | **零 diff**（I-7 ⑤） |

## 6. Evolution requirements

**无。** 零 ADR / 零规范 diff 主张在最终 diff 上成立（I-7）；ADR-0007 不加注记仍正确（N-2 两处新 E204 入口为 L234 既定类在手造子形态上的补齐，分类表文本 / 边定义零变化；载体值驱动兑现条款 1/2；D-1 保持既有分类）；`docs/AGENTS.md` L13 义务不触发；被修订的非代码文件只有 `wiki/raw/task_doc-runtime-materialize-root_design.md`（D6 授权）与源码注释 / docblock。

## 7. Hard conflicts

**无。**

## 8. Required actions（终局；B 编号与 `_relevant_decisions.md` §五一致）

> B3 / B4 / B5 / B6 / B8 / B11 / B12 在最终 diff 上**已核闭合**（§3.1），作为交付的**常驻约束**记录。B2 / B7 / B9 / B13 已闭合。本轮无新增绑定。

| # | 类型 | 内容 | 依据 | 状态 |
|---|---|---|---|---|
| **B1** | Host 动作 | D6 回写已落 materialize 记录 + 源注释；**不改** extract 记录 / 基线 ✓；PR #485 指针修正文本已由登记评论 `7314137827` 转达 | S1；D6 | 回写闭合；#485 侧落笔为 Host 非阻塞事项 |
| **B10** | Host/Controller 动作 | R-batch / R-legacy / R-dead（+ R-absent-intermediate / R-ctx）已在 issue #486 评论登记；AC2 口径限定单操作链式 | N12(a)；#482 R13/R16 | **已执行**；建议刷新评论中的 commit 指针 `17b3237` → `c20a36e`（非阻塞，非决策面） |
| **B13** | 文本 | 设计 §7.5 实现注记 + R2.5 同句 | D-1 | **已闭合**（SA4-m3，`17b3237`） |
| **B14** | 绑定（交付轮） | **交付 diff 恒等 + 门禁后改动重启复查** | 前轮 §8；AC5；SA9-M1 | **已满足并闭合于 `c20a36e`**：① 本轮审查对象 = 已提交的 `c3ea497..c20a36e` 全量（含 SA9-M1 点名的最终 `mutation.ts` blob 与 `detached-build.ts` iteration-2 blob）；② HEAD = `c20a36e`，生产路径（6 src + `package.json`）与测试路径在工作树**逐字节 = HEAD**（`git diff HEAD -- …` 空），即与本次被审对象逐字节相同；③ 自 `c20a36e` 后**无任何门禁后生产改动**（`git status` 仅 Controller 派发日志）；④ 门禁后改动 N-1…N-5 逐条裁决 = no-conflict / implements-existing-decision，0 hard-conflict、0 evolution-required。**常驻规则**：`c20a36e` 之后任何生产改动（含评审要求的修订）⇒ 再启实现轮冲突复查 |
| **B-PR** | Host 动作（可采纳） | PR 体不含 `Closes #483` / `Fixes #483`；两条 commit message 可采纳（关键字 0 命中，均 `Refs #483（不关闭）`） | AC9；设计门 9 | 待 Host 开 PR；SA9 核对 |

**Owner 升级：不需要。设计修订轮：不需要。**

## 9. Verdict

**`clear`** — 0 hard-conflict；0 evolution-required；0 新 override。前轮 §10 (a)–(h) 在最终 diff `c3ea497..c20a36e` 上逐项闭合：(a) implements-existing-decision（`DerivedInvariantError` 新增仅 `detached-build.ts` 15 处、7 基线文件计数逐文件相同、全部既有 throw 文案逐字、七导航函数 + `prepareMutation` + `commitPrepared` + `navOrReject` IDENTICAL、哨兵仅 `resolveNode`、`prepareCommit` 不改道、(F) 链封闭）；(b) no-conflict；(c) no-conflict（`index.ts` 零 diff、签名与六调用表达式逐字）；(d) no-conflict；(e) implements-existing-decision（零翻转锁零编辑，`gate4` 21/312、`gate7` 496/6123）；(f) implements-existing-decision；(g) implements-existing-decision（Z 集 tracked + untracked 0 行、0.3.2 恰一行、`diff --check` 干净）；(h) no-conflict（登记已执行、commit message 可采纳）。

**门禁后改动**：N-1（`navigateLiveForSet` → `{ node: step.node }`）no-conflict——`navigateLive` 签名逐字节相同、`readTerminal=true` 循环体 32/32 行逐字节相同、无分类移动、唯一调用点零 `.value` 消费；**N-2(i)(ii) 两处新 E204 入口 = implements-existing-decision，留在授权触碰集内、无需另立登记**——均仅手造派生物可达（`evaluate` 产出 `(plain ⇔ array)`、成员数组稠密；回落域合法基线 P1 不可达），均落 ADR-0007 条款 5 → #237 §7.3 L234「两树分歧」既定类，复用既有哨兵与既有抛出点（`normalizeSite` L383 / `memberSite` L391 文案不变），与 R5（判据与前轮 S4 / I-1 同一）、R17/R18（不改道）、R2.5（可检测分歧仍为 invariant error）、设计 §7.3 闭集 / §7.4 伪码 / §13.1「索引对齐 → E204」、条款 5 文体纪律一致；相对 base 的一处修正方向是把手造稀疏形态从误落 L235 的 `TypeError` 收回 L234。N-2(iii) / N-3 / N-4 / N-5 no-conflict。D-1 no-conflict（B13 已闭合）。O-1…O-5 均 no-conflict。

## 10. requiresConflictRecheck

**`false`（交付轮）** — 实现后复查已在**最终已提交 diff** 上闭合：公共 API / wire / schema / 持久化 / 状态机 / 生命周期 / 失败语义 / 正式 override 均已逐项核对，无待实现项；B14 已满足（§8）；B1 / B10 / B-PR 为 Host/Controller 执行动作（已裁可采纳），不构成决策面；O-4 为可选文本补全。

**放行结论**：**`c20a36edaa1d762fe364e3a7a044ae68a35a7c42` 已放行交付（cleared for delivery）**，并关闭 SA9-M1（无需改代码）。
**条件性重启**（常驻规则，非待办）：`c20a36e` 之后的任何生产改动（含 SA4/SA7/SA9/SA10 要求的修订）、触及冻结面的修订、或 SA9 发现新决策面 ⇒ 重新派发实现轮冲突复查。
