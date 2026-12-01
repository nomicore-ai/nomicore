# Issue #486 — SA1 架构与实现设计（bug / design，iteration 1）

> dispatch `sa-2a2dc5f1-aca9-4b39-b584-aa86e238b0fc`（role `mabf-sa1`，phase `design`，iteration 1——**原位文档修订轮**：逐条落实 SA8 B2/B7/B9 + SA2 m1–m7 及两者接受的观察；**零决策面变化、零 verdict 变化**，评审输入为只读）。
> 修订历史：iteration 0 `sa-d51aa9d6-bfdc-493c-801a-00e6d1d7b63a`（初稿 → SA2 `approve` 0 BLOCKER / 0 MAJOR / 7 MINOR；SA8 `clear` 0 hard-conflict / 0 evolution-required）→ **iteration 1 本轮**（finding → 落位映射见 §14）。
> Worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD
> `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`（== 权威 base：父 PR #485 head
> `spec/483-doc-runtime-payload-driven-union-build`；#482 交付 `a8c51f5` / `@nomicore/doc-runtime` 0.3.1 在祖先链上）。
> **本文件只做设计**：零生产代码、零可执行测试、零 ADR / docs / CONTEXT.md / vfsl / 下游改动；未 commit / push / 创建 PR / 调度其他 SA。
> 行号锚点 = 当前 HEAD 交付树（SA6 契约 §10.1 同口径）。

---

## 0. 一页看懂（决策总表）

| # | 决策 | 要点 | 章节 |
|---|---|---|---|
| K1 | **OQ-1 值合法性 seam** = 公共 `applyMutationAtBoundary` 合成边界 set（`{prefix:[],relPath:[],node:<成员值节点>,kind:'union'}` + `undefined` base + `{op:'set',value}`） | 语义 ≡ `validateSubtree`（S6 同一解释器 ⇒ parity 构造性成立）；`validateSubtree` 未从 `@nomicore/vfsl` 导出且 package `exports` 只有 `.`（深路径 import 不可行）；零新公共 API、vfsl 零 diff | §7.2 / §15 OQ-1 |
| K2 | **OQ-2 ValueSchema 线程化** = `detached-build.ts` 新增 @internal `BuildSite {node: StructureNode; valueNode: ValueSchema}`；`buildDetachedValue` 第 2 参改为 `BuildSite`（必填）；`rootBuildSite(derived)`（唯一 ROOT 别名守卫）供 `buildTopEntries` 内部起线程与 `prepareCommit` 死分支共用 | 不按路径猜测（union 段歧义）；`index.ts` 零 diff；`buildTopEntries` 签名不变 ⇒ materialize / replace / create / schema-replace(replace-root) / install-verify 零 diff | §7.3 |
| K3 | **D2 `buildUnion`** = 声明序首个按值合法成员 → 构造；无合法成员 → 首可构造（保旧）+ parity 锚 P1/P2；选中成员构造失败 → 直接返回该 issue（OQ-6 不跨成员重试）；判别式零读取 | 基线 D2 逐条落地 | §7.4 |
| K4 | **OQ-4 `rootEntries` 纳入同规**（ROOT 自身 union 的 `set([])` / materialize） | D2 原文「在 union 节点上的**全部**构造」+ AC3 字面覆盖 + (E3) HEAD 红；连带面 §10.4 | §7.5 / §15 OQ-4 |
| K5 | **D3(a) S7 终段/元素/目标位节点** = 新 @internal `resolveBuildSite(derived, site, relPath, proposedBoundary)` 双树伴走（union 位取声明序首个值合法成员 = D4 tie-break）；7 处 S7 构造点改用 `BuildSite`；**节点不再取自导航结果** | 兑现 ADR-0007 #237 条款 4(iii) | §7.6 |
| K6 | **D3(b)/(c) 导航解耦（OQ-3）** = `navigateLive` 重构为私有 `navigateSteps(…, terminal)`；`navigateLive` 行为逐字不变（`parentNav`/`arrayNav`/legacy `navigation`/`prepareCommit` 全部沿用）；新增 @internal **`navigateLiveForSet`**（最后一步不做视角匹配、**不读终点旧值**）替换 union 分支 set 的 `targetNav` | **不得直接删除终点导航**：AH-2(c)（R-14 中间步结构终态 → R-7 领域拒绝）依赖整条 relPath 的 hint 可容许性核；R-6/R-7/R-14 文案与 path 逐字不变 | §7.7 / §15 OQ-3 |
| K7 | **D6 回写目标钉死（OQ-7）** = `wiki/raw/task_doc-runtime-materialize-root_design.md` §4.4（D5）+ 决策总表 L46 + §4.3 L413 + 文末「发布后修订轮回写：issue #486」块；源注释 `extract.ts:436-442` D9① + `carrier.ts:18-19/37` + `detached-build.ts`/`materialize.ts` 头注 | 基线「提取设计记录 §4.4」是文件指针笔误（extract 记录 §4.4 是 ref 解析、§4.5.2 是提取 `walkUnion`——本票不改提取）；按内容唯一命中 materialize 记录 §4.4；**登记为冲突门禁裁决点，不改基线** | §12.5 / §15 OQ-7 |
| K8 | **OQ-12 E204/E205 对账**：(F) 的 E205 可达触发点（终点 `live===undefined` → `carrierOf(null)`）由 `navigateLiveForSet` **封闭**；E204 触达集不扩张于合法派生物——新增的仅是 builder 两树分歧防御 throw（手造派生物专属，#237 §7.3 L234 保留类；⑥ scratch 侧既有收编 = E201-D）；无 hint 终点 `resolveNode` 变体**未退役**——仍存于 `navigateLive` 循环后（调用点 `mutation-local` L481/L547/L571、`childNodeOf` L701；phase-1 之外可达、AH-2(a) 锁定），对 S5/S6 通过的输入不可达（§9.2 论证） | SA8 S4 no-conflict；B6/B7 | §9 |
| K9 | **A-6 扩容**：`CASES` +14（A/B1/C1/C1′/D-[]/D-[{}]/E1/E2/E3/D4-a/D4-b/F/F-bypass/OQ-5 族）；维度 2 helper `expectCarrierTopology` 对全部成功用例启用（整 ROOT，OQ-14）；链式/负控/绿锁进契约文件 | OQ-8/9/10/11/13/14/15 | §12.2–§12.4 |
| — | 版本 `@nomicore/doc-runtime` 0.3.1 → 0.3.2（patch）；消费方 `workspace:*`、`pnpm-lock.yaml` 仅 `link:` ⇒ 零 diff | AC7 | §11 |
| — | iteration 0 `requiresConflictRecheck = true`（残余裁决面 5 项）→ SA8 已裁决 **`clear`**（S1–S5 全部 no-conflict / implements-existing-decision；§16）；iteration 1 修订**零决策面变化** ⇒ 本轮 `requiresConflictRecheck = false`；SA8 实现轮绑定 B1–B12 / RB-a / RB-b 折入 §6 与 §12.4（SA3 门、SA4 清单仅凭本产物自足） | 基线不改 | §16 / §12.4 |

---

## 1. 任务类型、目标和非目标

### 1.1 任务类型：bug（#483 登记的缺陷家族，基线 §1 定性）

**症状**（SA6 §5 当前 HEAD 实测，3/3 确定性复现）：union 穿越路径上的**合法**写出现三种极性——
(i) 宽容构造 → **错误载体提交**（(B1)(C1)(E1)(E2)(E3)(D4-a/b)：`ok:true`、逻辑值正确、载体错；旧 A-6 两维全绿，只有新维度可见）；
(ii) 严格构造 → **F7 400 误拒**（(A)(D)）；
(iii) live 缺席 → **E205「内部错误」**（(F)）。
(B)(C) 的后续嵌套写是错误载体的**后果**（R-7 400；0.3.0 为 E204）。

**根因链**（承接 SA6 §8.1，本设计 §3 复述并钉到行）：D1 值驱动原则缺口——detached 构造节点由**旧 live 视角 / 声明序首可构造**决定，而非由 S6 已算出的 **proposed 边界值**决定；两处直接故障点（S7 终段节点取自 `navigateLive` 终点 `resolveNode`；`buildUnion` 首个结构可构造胜）+ 一处放大器（终点 `live===undefined` 放行后 `carrierOf(undefined)===null` 非哨兵 throw）。

**影响范围**：仅 `packages/doc-runtime`（构造层 S7 与 ② builder）；公共 API / wire / schema / 持久化 / 下游代码零变化；下游仅版本语义（0.3.2）。

**排除项**（基线 §5 / 票面「不在本票」）：#482 已加固的 R-6/R-7/R-12/R-13/R-14 语义变更（本设计 D3(c) 仅**保持**）；未被任何成员声明的键不进快照（D4 既有口径）；nomic-server 跨仓 e2e 翻转与依赖链升级；批量信封阶段 C 组合后的载体重选（§13.3 R-batch，登记 follow-up）；`prepareCommit` 死分支清理（§13.3）。

### 1.2 目标（可观察）

1. (A)–(F) 六场景在 HEAD 复现锚上全部转绿（SA6 §12.2 K1–K13）：`ok:true` + 恰 1 update + read-back ≡ proposed + **载体拓扑符合按值合法成员**。
2. (B1)/(C1) 成功后同 doc 的嵌套写 `set a.inner.v.q=2` / `set content.v.q=2` → `ok:true`（仓内「204」口径 = `{ok:true}` + 1 update + 单事务 + read-back；HTTP 映射属 nomic-server 跨仓，不在本票）。**登记口径限定为单操作链式**（逐操作 `applyValidatedMutation` 顺序调用）；批量信封 `{ops}` 内共享同一 union 边界的兄弟 set 组合形态**不在本声明内**（预存在残余 R-batch，§13.3；SA8 B10）。
3. `kind=target` / `set([])`（含 **ROOT 自身为 union** 的 `rootEntries` 形态，OQ-4 纳入）在同键异载体 union 上载体正确；(F-bypass) 整体 set 零翻转。
4. A-6 全矩阵 + issue-350/436/441 + #482 锚 AH-1…AH-5 零翻转；零 `it.fails`/skip/only/todo。
5. A-6 扩容落地（基线 §3 全部条目）；D6 回写 + D9① 注释修正；`docs/adr/` 零 diff；0.3.1 → 0.3.2。

### 1.3 非目标

- 不新增公共 API（`src/index.ts` 零 diff）；不新增稳定码；不改 `MutationIssue` / `ApplyValidatedMutationResult` 形状。
- 不改 vfsl（`packages/vfsl/**` 零 diff；`validateSubtree` 不导出）。
- 不改导航位语义（R-6/R-7/R-14 文案、path、无稳定码）。
- 不改 S5 提取（`walk`/`walkUnion`/`mergeUnionViews` 行为零变化；`extract.ts` 仅 D9① 注释）。
- 不改 S9（`install-verify.ts` 零 diff）。
- 不修 ADR（D5）；不改基线文件；不改 #483 正文；PR 不关闭 #483。

---

## 2. 当前行为与证据锚点

### 2.1 构造层（`packages/doc-runtime/src/detached-build.ts`，HEAD）

| 锚点 | 现状事实 | 设计后果 |
|---|---|---|
| `buildTopEntries(derived, snapshot)` L44-56 | ② 构造接缝；`makeRefResolver(derived)` 只解析结构 ref；**值树零消费** | 签名不变；内部线程化 `derived.values['ROOT']`（K2） |
| `rootEntries(node, snap, resolve)` L65-79 | ROOT 为 union 时「全 map 形联合逐成员试验，首个成功胜」（L72-73）；非 map/union 成员 → `throw Error` → E200（R2-M1） | OQ-4 纳入值驱动（K4）；throw 分支不变 |
| `buildDetachedValue(derived, node, value, path)` L86-93 | @internal；仅结构节点入参 | 第 2 参改 `BuildSite`（K2） |
| `buildValue` L95-132 | 八 kinds 分发；union → `buildUnion`（L129-130）；array 元素 `node.element`（L112） | 线程化 site；元素经 `elementBuildSite` |
| `buildUnion` L140-148 | **声明序纯结构试构造，首个成功即返回**（L142-145）；全拒 → F6 单 issue 附首真 issue（L147）；判别式零读取 | K3 重写：值驱动 + parity 回落 |
| `mapEntries` L156-173 | 按快照键迭代；未声明键 F7（L166） | 行为不变；子节点经 `childBuildSite` |
| `copyJsonDomain` L182-228 | leaf/plain 对任意 JSON 宽容（BigInt/Date/非有限数等六词拒绝） | 不变（OQ-6 的「构造失败」来源） |

### 2.2 导航层（`packages/doc-runtime/src/mutation.ts`，HEAD）

| 锚点 | 现状事实 | 设计后果 |
|---|---|---|
| `navigateLive` L514-553 | 逐步 `resolveNode(node, live, logical, resolve, path.slice(i))`（L529，hint = 剩余路径）；**末步返回 `resolveNode(node, live, logical, resolve)` 不传 hint（L552）= 旧视角首个匹配成员** | 重构为 `navigateSteps(…, terminal)`，`navigateLive` 行为逐字不变；新增 `navigateLiveForSet`（K6） |
| `carrierCompatible` L683-692 | `live === undefined ||` 放行（map/array/xml/leaf/plain） | **不改**（D3(b) 由终点不做视角匹配封闭；见 §9.2） |
| `probeUnion` L610-633 / `resolveNode` L639-658 / `matchesView` L568-577 / `admitsPath` L583-605 | R-6/R-12/R-13/R-14 实现；`UnionViewMismatchError` 仅 `resolveNode` 最外层抛（L652/L655） | **零 diff**（R-6/R-7 字节级保持） |
| `childNodeOf` L694-709 | 对**父节点**`resolveNode`（无 hint）后查字段；缺字段 → E204 | 零 diff |
| `prepareCommit` L424-479 | 仅 `set([])` 可达（`prepareMutation` L199-204 把一切非 `set([])` 路由到 `prepareLocalMutation`）；L439-478 非 root 分支为**死代码**，其中 L454/L476 调 `buildDetachedValue` | 因签名变更做**最小可编译修订**（§7.8）；清理另票 |

### 2.3 S7 编排（`packages/doc-runtime/src/mutation-local.ts`，HEAD）

| 分支 | 行 | 构造节点来源（HEAD） | 缺陷 |
|---|---|---|---|
| `case 'target'` | L290-291 | `descendStructureNode(derived, mutation.path)` → `buildDetachedValue(结构节点)` | 目标位为 union 时 `buildUnion` 首可构造 → (E1) |
| `case 'parent'/'record'` fast | L359-360 | 同上 | Record 值位 union 同族（本票顺带修复，D2 覆盖） |
| `case 'parent'/'record'` legacy | L386-387 | 同上 | 仅两树分歧可达 |
| `case 'array'` fast | L452-461 | `resolvedBoundary.element` | 元素 union 同族（D2 覆盖） |
| `case 'array'` legacy（union 数组目标） | L481 `navigation`；L496 `resolvedNode.element` | **导航选中数组成员**的 `element` | (D) |
| `case 'union'` array-* | L547 `arrayNav`；L560 `resolvedNode.element` | 导航选中数组成员 | 同 (D) 族 |
| `case 'union'` set | L571 `parentNav`；**L579-581 `targetNav`**；L582 `targetStep.node` | **终点 `resolveNode` 旧视角首个匹配成员** | (A)(B1)(C1)(D4)(F) |

### 2.4 共享构造器消费面（HEAD；`buildTopEntries` 6 处、`buildDetachedValue` 9 处）

`materialize.ts:136`（materializeRoot ②）、`replace.ts:127`（replaceRootContent）、`create-initial-document.ts:154`、`schema-replace.ts:237`（`replaceSchemaAndRoot` **replace-root（provided-root）分支** L232-238：validate → `buildTopEntries`）、`install-verify.ts:101`（⑥ scratch 构造）、`mutation.ts:433`（`set([])`）均调 `buildTopEntries(derived, snapshot)`——**签名不变 ⇒ 六处零 diff**。`buildDetachedValue` 7 处活跃（§2.3）+ 2 处死代码（§2.2）。

**keep-root 分支不是消费面、也不是连带面**：`schema-replace.ts` L222-230（`input.root.kind === 'keep-root'`）仅 `extractYjsSnapshot`（L226）+ `validateLogicalSnapshot`（L228）后直接 `ready`，**无任何构造**；该分支下 0.3.1 及之前提交的存量错误载体原样保留，属 **R-legacy 类**（§13.3），本票不扫描不修复（条款 4(iv)）。

### 2.5 规范权威（只读）

ADR-0007 #237 修订节条款 1（L71-81「构造正确的 detached Yjs 值」）、条款 2（L83-91 phase-1 含 carrier topology）、条款 4(iii)（L103-104「set 的目标位旧值不被读取」）、条款 5（L109-114 E203/E204/E205 分类表保持）、条款 6（L116-119 A-6 硬验收）、条款 7（L121-124 成本模型）；ADR-0003 §3（any-of；`discriminator` 非契约缓存；非方案 C）；ADR-0033/0034（union 容器/数组目标永久 legacy 双轨——本票不扩快 path）。

### 2.6 仓库事实

`@nomicore/vfsl` package `exports` 仅 `.`（`packages/vfsl/package.json`）⇒ 无深路径 import；`validateSubtree` 为 `validate.ts:768` 模块导出、`index.ts` 未导出（OQ-1 事实）；`applyMutationAtBoundary` 的 `plan.kind` 不被消费（`validate-patch.ts:929-1015` 仅按 `mutation.op`/`relPath`/`prefix`/`node`），`relPath.length===0` 时 `boundaryBase` 不被消费（L957-963）⇒ 可作单成员值合法性 oracle。两树对齐事实（`evaluate.ts`）：混合 union 的结构成员与值成员皆 `t.members.map(...)` 同序（L125/L318）⇒ **索引对齐**；全标量 union 结构侧折叠为 `leaf`（L123）、值侧仍 `union`；全字面量 union 值侧折叠为 `enum`（L316）；`YMap<T>` 值侧透明（L325）、`YPlainArray`/`YArray` 值侧 `array`（L326-329）；判别式两侧同源附加（L236/L320）——本票两侧均**不读**。

---

## 3. 根因（承接 SA6 §8，钉到设计构件）

| # | 根因 | 证据锚点 | 设计响应 |
|---|---|---|---|
| R-a | S7 终段/元素/目标位节点取自导航选中成员（旧 live 视角） | §2.3 全表；`mutation.ts:552` 末步不传 hint | K5：`resolveBuildSite` 双树伴走，节点与 live 解耦 |
| R-b | `buildUnion`（及 `rootEntries`）首个**结构可构造**成员胜；leaf/plain 对任意 JSON 宽容 | `detached-build.ts:140-148`、`:65-79`、`:182-228` | K3/K4：首个按值合法成员 + parity 回落 |
| R-c | 终点 `live===undefined` 进入视角匹配 → `walk(member, undefined)` → `carrierMismatchIssue` → `carrierOf(undefined)===null` → 非哨兵 `Error` → `prepareMutation` catch → E205 | `mutation.ts:683-692`、`extract.ts:436-442`、`carrier.ts:37`、`mutation.ts:219-229` | K6：set 终点不做视角匹配、不读旧值（D3(b) 被蕴含） |
| R-d（放大器） | S9 与旧 A-6 只比逻辑值 ⇒ 错误载体被 committed 并「合法化」；后续写落入 R-7 | `install-verify.ts:458-495`（productEqual 逻辑比较） | S9 不变（条款 5：不重过 schema）；**新维度 2** 使错误载体可观测（§12.3） |

---

## 4. Owner 要求落实

**Issue #486 comments = 0**（Host dispatch round-start 实读 `gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate` → `[]`；SA6 落盘前复读 `--jq length` → `0`；**本修订轮 dispatch 明示仍为零评论**）。**#483 comments = 0**。⇒ **不存在可映射的 Owner 评论反馈**（本轮评审输入 = SA2 §15 m1–m7 与 SA8 §8 B2/B7/B9，均为 SA 产物而非 Owner 评论；映射见 §14）；Owner 输入只有两处：① #486 正文 AC 九条（任务简报 `wiki/raw/task_issue-486.md` L34-44 逐字收录）；② owner 裁决基线 `wiki/raw/task_issue-483_design_baseline.md` §2 D1–D6 + §3 清单。

| Owner 输入 | 位置 | 要求 | 设计落实 |
|---|---|---|---|
| AC1 | 简报 L36 | (A)–(F) 达 #483「期望」；HEAD 复现锚转绿 | §12.2 K1–K13（契约文件显式 + A-6 `CASES`） |
| AC2 | L37 | (B)(C) 之后嵌套写 → 204 | K3/K5/K5′ 链式；G1/G2 证明嵌套写无需新导航语义；**登记口径限定单操作链式**，批量信封兄弟 set 形态排除（R-batch；SA8 B10） |
| AC3 | L38 | kind=target / `set([])` 载体正确（`buildUnion` 源头；整体 set 绕开亦同） | K3/K4（含 E3）；K13/G3 零翻转锁 |
| AC4 | L39 | 既有 A-6 + 350/436/441 + AH-1…AH-5 零翻转；零 fails/skip/only/todo | §12.4 门 3-5；导航函数零 diff |
| AC5 | L40 | A-6 扩容（新维度 + 清单） | §12.2–§12.3 |
| AC6 | L41 | §4.4 回写 + D9① 注释；`docs/adr/` 零 diff | §12.5 |
| AC7 | L42 | 0.3.1 → 0.3.2 | §11 |
| AC8 | L43 | doc-runtime 全绿（含 fatal/nested-path/carrier/public-surface）；根 typecheck/test；`diff --check` | §12.4 |
| AC9 | L44 | 测试纪律；零新公共 API；PR 不关闭 #483 | §12.1；§11 DENY |
| D1 | 基线 L26 | 构造节点由 payload 决定；旧视角只用于导航 | K2/K5/K6 |
| D2 | L28-32 | `buildUnion` 首个按值合法成员；回落首可构造 + parity 锚；判别式零读取；覆盖 `set([])`/kind=target「全部构造」；递归 | K3/K4；`buildValue` 递归天然覆盖嵌套 union |
| D3 | L34-38 | (a) 终段/元素/目标位由 proposed 驱动；(b) live 缺席短路；(c) 导航位保持 R-6/R-7 | K5（a）；K6（b 蕴含于「终点不做视角匹配」）；导航函数零 diff（c） |
| D4 | L40 | 值合法成员不唯一 → 声明序首个 | `pickUnionMember` 唯一实现；K11/K12 |
| D5 | L42 | 零 ADR 修订 | §11 DENY `docs/**` |
| D6 | L44 | 设计记录 §4.4 回写 + D9① 注释 | K7（OQ-7 钉死） |
| §3 清单 | L46-57 | 新维度 + 场景清单 | §12.2 表「基线 §3 条目 → 落位」 |

---

## 5. 复现和根因承接

| 上游事实 | 证据位置 | 设计响应 |
|---|---|---|
| (A)/(D) F7 400 误拒（oracle=true vs ok=false） | SA6 §5 行 (A)/(D-[])/(D-[{}])、附录 A | K5（终段/元素节点值驱动）→ K1/K6/K7 |
| (B1)/(C1)/(E1)/(E2)/(E3)/(D4) `ok:true` 但载体 plain/Y.Map 错位，旧 A-6 两维全绿 | SA6 §5、§9 CE4 | K3/K4/K5 → K2/K4/K8/K9/K11/K12；维度 2（§12.3）使其可观测 |
| (B2)/(C2) 嵌套写 R-7 400 是错误载体的**后果**（手造正确载体后 HEAD 已绿） | SA6 §6 G1/G2、§9 CE3 | 链式验收 K3/K5；导航不改（G1/G2 零翻转锁） |
| (F) E205：终点 live 缺席 → `carrierOf(undefined)===null` 非哨兵 throw | SA6 §5 (F)、§8.1 故障点 3、附录 A；`mutation.ts:683-692`/`extract.ts:436-442`/`carrier.ts:37` | K6（`navigateLiveForSet` 不读终点）→ K10 |
| (F-bypass) 整 content set 在 HEAD 已绿 | SA6 §5 (F-bypass)、§6 G3 | K13/G3 零翻转锁（D2 在该形态下选同成员） |
| 值合法成员集合 (A)={1} (B)={1} (C)={2} (D)={1} (F)={0} (D4)={1,2} | SA6 §9 CE1 | 与 §12.2 断言一致；D4 取首 |
| D2 parity：完整 proposed 校验通过 ⇒ 构造侧必有按值合法成员 | 基线 D2；SA6 §12.2 P1/P2 | §7.4 归纳论证 + helper 内 `legalCount>0` |
| base 全绿：typecheck exit 0、根 6084、doc-runtime 955、A-6 55、锚 14、350/436/441 96 | SA6 §4 | §12.4 门 0 复述为对照基线 |
| vitest 目录过滤运行的 4 条 `ws-replication-issue421-edge-factory-api.test-d.ts` TypeCheckError 为 base 同款噪声 | SA6 §4 噪声说明、OQ-13 | §12.4 门 3 登记；终判以根命令为准 |
| 根 `vitest.config.ts` include / `--conditions=nomicore-source` | SA6 §14 | §12.1 运行入口 |

**上游与源码矛盾**：SA6 §3 第 4 项写「`navigateLive` / `buildUnion` / `buildDetachedValue` 均 @internal、不进公共入口」与源码一致（`index.ts` L13-68 无此三名）；SA6 §10.1 把 `mutation-local.ts` `case 'array'` legacy 分支描述为「union 数组目标的元素节点取自旧视角」——经 `planMutationBoundary` 核对（`drillStep` 对字段位 union 节点不展开、`crossedUnion` 在下一步才置位），union 数组目标 `['items']` 的 plan 确为 `kind='array'`（SA6 附录 A 同款），落 `case 'array'` legacy 分支——**一致**。未发现矛盾。

---

## 6. SA8 约束落实

iteration 0 设计落盘时 #486 **尚无 SA8 产物**（dispatch：round start 即 SA6 首派）。SA8 冲突门禁已对 iteration 0 产出：`wiki/raw/task_issue-486_conflict_report.md`（verdict **`clear`**：0 hard-conflict / 0 evolution-required / 0 新 override）与 `wiki/raw/task_issue-486_relevant_decisions.md`（决策摘录 + 绑定约束 B1–B12 / RB-a / RB-b）。两文件为本轮**只读输入**。§16 五个残余裁决面 S1–S5 已全部裁决（no-conflict / implements-existing-decision）。下表为「决议或义务 → 设计位置 → 处理」的当前一致映射；实现轮核对项（B3/B4/B5/B6/B8/B11/B12、RB-a）的可执行门已折入 §12.4，SA3 门与 SA4 清单可仅凭本产物自足。

| 决议或义务 | 设计位置 | 处理方式 | 是否需要设计后冲突复查 |
|---|---|---|---|
| 基线 D1–D6（owner 裁决，不得矛盾；需修订先回 PR #485） | §4 表、§7 全部 | 逐条落地；**不改基线文件**；两处「解释而非修订」：OQ-4（D2「全部构造」含 `rootEntries`）、OQ-7（D6 文件指针按内容唯一命中） | 否（SA8 S1 no-conflict / S2 implements-existing-decision；PR #485 指针修正为 Host 非阻塞登记，B1） |
| **B1** D6 回写目标 = materialize-root 设计记录 + 源注释；不改 extract 记录 / 不改基线 | K7 / §12.5 / §11 DENY | 钉死 `task_doc-runtime-materialize-root_design.md` §4.4（D5）+ 决策总表 L46 + §4.3 L413 + 文末 R2.5 块；源注释 `extract.ts:436-442` D9① + `carrier.ts:18-19/37` + `detached-build.ts` / `materialize.ts` 头注 | 否 |
| ADR-0007 #237 条款 4(iii)（set 目标位旧值不读） | K6 | 本票**恢复合规**（终点不读 live） | 否 |
| ADR-0007 条款 1（构造正确的 detached Yjs 值）/ 条款 2（phase-1 carrier topology） | K3–K5 | 兑现；连带面（materialize 等）载体变为值驱动 | 否（S2：兑现而非变更；在范围内） |
| **B2** 连带面如实标注：`schema-replace.ts:237` 属 replace-root（provided-root）分支 | §2.4 / §7.5 / §10 | 已更正；keep-root 分支（L222-230）仅 extract + validate、无构造、非连带面；其存量错误载体属 R-legacy 类（§13.3） | 否 |
| **B3** 连带面可观察变化仅限载体；门 5 若翻转不得改锁测试、回设计 | §7.5 / §12.4 门 5 / §13.1 | 已写入门与风险 | 否 |
| ADR-0007 条款 5（E203/E204/E205 分类表保持）→ #237 §7.3 L229/L234/L235 | §9.2 | 分类表零变化；E205 可达触达集**只收窄**（(F) 可达触发点封闭）；E204 新增 throw 仅手造派生物可达、落在 L234「两树分歧」类；⑥ scratch 既有收编 = E201-D | 否（S4 no-conflict） |
| ADR-0007 条款 7 成本模型 | §7.9 | 每个 union 局部 ≤2× 常数；固定 schema 下渐近同阶（不主张任意嵌套深度全局 ≤2×） | 否 |
| ADR-0003 §3：any-of 不变；`discriminator` 零读取；非方案 C | K3 | 成员选择读 `derived.values` union 成员（值树），**不读** `discriminator`；派生表示/vfsl 零 diff | 否 |
| ADR-0033/0034 永久双轨 | §7.8 | 闸门零改动；S5/S6 零改动；仅 S7 构造节点来源变更 | 否 |
| #482 R1（零 ADR/规范/lockfile/vfsl/下游/公共面 diff） | §11 / §12.4 门 8 | 同款 DENY；`fatal.ts` 零 diff | 否 |
| #482 R2（INV-4 构造性保持：extract/mutation 零 `discriminator` 读取） | K3 | `detached-build.ts` 亦零读取（**B5**；门 8b） | 否 |
| #482 R5（E204 触达集只收窄；R-7 不可分离） | §9.2 | R-7 保留且调用点语义不变；E204 新增**手造专属**防御 throw；**B6** 新 throw 仅限 `detached-build.ts`（门 8b） | 否（S4） |
| #482 R8（公共面零变化） | §11 | `index.ts` 零 diff；新 @internal 导出不进入口 | 否 |
| #482 R9（vfsl 零改动、两树正交：**导航**不读 `derived.values`） | K3/K5 | vfsl 零 diff；**导航位仍只读结构树**（**B4**；`mutation.ts` 全文件零 `derived.values` 读取——死分支起点位经 `rootBuildSite` 取得）；S7 **构造节点选择**与 builder 消费值树——由 D2/D3 显式授权（「本票授权、非 #482 回归」） | 否（S3 implements-existing-decision） |
| #482 R10（双轨闸门不动；legacy S5/S6 零改动） | §7.8 | 保持（B11） | 否 |
| #482 R11（写槽映射零改动、无新稳定码） | §9 | `namespace-runtime/**` 等零 diff；无 `code` | 否 |
| #482 R12（文档回写范围）→ 基线 D6 扩展 | K7 | 回写目标 = materialize 设计记录 + 源注释；**extract 设计记录不改** | 否（S1） |
| #482 R13/R16（跨票登记、让渡如实登记） | §13.3 / §12.4 门 9 | **B10**（Host/Controller）：R-batch / R-legacy / R-dead 在 issue 评论登记并回填 ticket；AC2 登记文本限定单操作链式（§1.2 / §12.6） | 否 |
| #482 R14（验证门如实记录、零 fails/skip/only） | §12.4 | 门 0-9 | 否 |
| #482 R15（R-7 文案只陈述导航事实） | K6 | 文案零 diff | 否 |
| #482 R17（抛出点归属：`DerivedInvariantError` 文本不变） | K6/§9.2 | `navigateLive` 三处文本不变（共享循环体）；新增 throw 仅在 builder（新位置、手造专属；B6） | 否（S4） |
| #482 R18（哨兵形态；`navOrReject` 四处调用点） | K6 | 哨兵类零 diff；调用点由 4 处 `navigateLive` 变为 3 处 `navigateLive` + 1 处 `navigateLiveForSet`（同一 `navOrReject` 包装、同 prefix） | 否（S4） |
| #482 R6/R16（T1 让渡登记 (A)–(F)） | 全文 | **本票即 T1**；(A)–(F) 全部在此落地 | 否 |
| **B8** D2 回落保真（builder 首可构造 + F6 逐字；walker 取成员 0；不得跨成员重试） | §7.1 R-f / §7.4 / §12.4 门 8b | 已钉死；walker 回落的真实失败形态如实陈述为 E204（P1 不可达域） | 否（S5 no-conflict） |
| **B9** 回落登记（可检测两树分歧 → E204；不可检测 parity 违反 → 回落首可构造；与 #237 L234 关系；P1 全量强制；红-1 先证既有 40 条绿） | §7.4 / §12.2 P1 / §12.3 / §12.4 红-1 / §12.5 R2.5 | 已逐处写入 | 否 |
| **B11** 零 diff 集（tracked + untracked）+ `replace.ts` / `create-initial-document.ts` / `schema-replace.ts` 零 diff + 闸门 L329/L428 + S5/S6 零 diff + `buildTopEntries` 签名不变 | §11 / §12.4 门 8 | 完整命令集已写入 | 否 |
| **B12** 版本恰一行 0.3.2；lockfile 零 diff；消费方 `workspace:*` | §11 / §12.4 门 8 | 已写入 | 否 |
| **RB-a** 门 8 零 diff 集补 `docs/vfsl docs/protocols docs/integration packages/doc-runtime/src/fatal.ts` + `git status --short --untracked-files=all -- <同集>` | §12.4 门 8 | 已采纳 | — |
| **RB-b** ⑥ scratch → E201 变体 D，收编表四入口齐全 | §7.3 规则 2 / §9.2 | 已采纳（与 SA2 m6 同项） | — |
| SA6 §3 第 4-6 项（零新公共 API；零 ADR diff；跨仓不在本票） | §11/§1.3 | 遵守 | 否 |

---

## 7. 设计决策与主要备选方案

### 7.1 总览：一次构造、两棵树、三条规则

```
S3 planMutationBoundary ──▶ plan { prefix, relPath, node: ValueSchema(归一化), kind }
S4 navigateHops        ──▶ boundaryLive, boundaryNode(结构, 可为 ref/union)
S5 walk(boundaryNode, boundaryLive) ──▶ boundaryLogical            [零改动]
S6 applyMutationAtBoundary(plan, boundaryLogical, payload) ──▶ proposedBoundary  [零改动；parity 源]
S7a 导航（定位写入位 / 可容许性）                                   [语义零改动]
     union-set:  parentNav = navOrReject(navigateLive(…, relPath[:-1]))
                 admiss  = navOrReject(navigateLiveForSet(…, relPath))   ← 新：末步不视角匹配、不读旧值
     union-arr:  arrayNav = navOrReject(navigateLive(…, relPath))        → live Y.Array
     array-legacy: navigation = navOrReject(navigateLive(…, []))         → live Y.Array
S7b 构造位（新）  site = resolveBuildSite(derived, {node: boundaryNode, valueNode: plan.node}, relPath, proposedBoundary)
                     · 双树伴走：ref 两侧解析；union 位 = pickUnionMember(valueUnion, sub)（D4 首个值合法）
                     · 终点 = {node: StructureNode, valueNode: ValueSchema}
S7c 构造（改）    built = buildDetachedValue(derived, site, value, path)
                     · buildUnion：pickUnionMember → 首个值合法成员构造；无 → 首可构造（D2 回落）
S8 transactGuarded(commit)                                           [零改动]
S9 verifyPrepared                                                     [零改动；逻辑重投影]
```

三条规则（单一实现 `pickUnionMember`，builder 与 walker 共用）：
- **R-v（值合法）**：`valueLegal(member, v) := applyMutationAtBoundary(derived, {prefix:[], relPath:[], node: member, kind:'union'}, undefined, {op:'set', value: v}).ok`。
- **R-s（选择）**：`pickUnionMember(valueUnion, v) = min{ i : valueLegal(valueUnion.members[i], v) }`（声明序首个 = D4）；无 ⇒ `undefined`。
- **R-f（回落，D2）**：builder `undefined` → 声明序首个**可构造**成员（保旧）+ F6；walker `undefined` → 成员 0（SA8 B8 绑定）。两者在合法基线上不可达（P1 锚）。**「不以 E204 处理」只对 builder 回落分支成立**；walker 回落的真实失败形态是 E204（§7.4 如实陈述）。

### 7.2 K1 — OQ-1 裁决：值合法性 seam

**采纳**：公共 `applyMutationAtBoundary` 合成边界 set（§7.1 R-v）。

**依据**：① `validateSubtree` 未从 `@nomicore/vfsl` 导出（`index.ts` L142-160 导出列表无它），且 `exports` 仅 `.`，深路径 import 不可行（亦违反「禁止从 src 深路径 import」纪律）；② 新导出 `validateSubtree` = 新公共 API（AC9 禁止）+ vfsl diff（DENY）；③ `applyMutationAtBoundary` 的 set 分支在 `relPath.length===0` 时 `proposed = mutation.value` 直送 `validateBoundary → validateSubtree(derived.values, plan.node, rebuilt)`（`validate-patch.ts:957-963`、`:1018-1025`），`plan.kind` 不被消费，`boundaryBase` 不被读 ⇒ 语义**恰为**「成员值 schema 的 `validateSubtree`」；④ 与 S6 同一解释器、同一 `derived.values` ⇒ **parity 构造性成立**（S6 通过 ⇒ 所选成员集合非空，不可能因两套 oracle 口径不同而分歧）；⑤ issue 路径 `prefix=[]` ⇒ 成员内相对路径，不消费。

**成本**：每次 `valueLegal` = 一次成员子树解释（O(成员子树)）；每个 union 位 ≤ N 次（首个合法即停）；与 S6 `validateUnion` 三段算法（对全部成员 `contradicts` + `countIssues`）同阶。结果只读 `.ok`；预算耗尽/E100 形态均 `ok:false` ⇒ 视为「不合法」（手造派生物专属）。

**被否**：(a) vfsl 导出 `validateSubtree`（新公共 API）；(b) doc-runtime 自写值判别器（与 vfsl 漂移风险；违反「非方案 C」精神）；(c) 读 `discriminator` 跳转（ADR-0003 L23 + D2 零读取）。

### 7.3 K2 — OQ-2 裁决：ValueSchema 线程化（零新公共 API）

`detached-build.ts` 新增 @internal（不经 `index.ts`）：

```ts
export type BuildSite = { node: StructureNode; valueNode: ValueSchema };
export function buildDetachedValue(derived: DerivedSchema, site: BuildSite, value: unknown, path: Path): BuildResult; // 第 2 参改类型（必填）
export function rootBuildSite(derived: DerivedSchema): BuildSite;           // ROOT 起点位——唯一 ROOT 别名守卫；buildTopEntries 内部与 prepareCommit 死分支共用
export function resolveBuildSite(derived: DerivedSchema, site: BuildSite, relPath: Path, proposed: unknown): BuildSite; // 入口先 normalizeSite（含 relPath=[]）
export function childBuildSite(site: BuildSite, key: string): BuildSite;     // map/Record 单段下钻（两侧同步）
export function elementBuildSite(site: BuildSite): BuildSite;               // array 元素位
```

内部：`buildValue(site, v, path, resolve)` / `buildUnion(site, …)` / `mapEntries(site, …)` / `rootEntries(site, …)` 全部以 `BuildSite` 游走；`buildTopEntries(derived, snapshot)` **签名不变**，内部经 `rootBuildSite(derived)` 起线程：`{ node: rootStructureNode(derived), valueNode: derived.values['ROOT'] }`，`derived.values['ROOT']` 为 undefined → `DerivedInvariantError('值树缺少 ROOT 别名（手造派生物）')`（镜像 vfsl `descendValues` L487）。该守卫是包内**唯一**的 ROOT 别名诊断点；`mutation.ts prepareCommit` 死分支（§7.8）经同一 helper 取起点位，**不自行读取 `derived.values`**（`mutation.ts` 全文件零 `derived.values` 读取——SA8 B4 核对面干净）。

**双树伴走规则**（`normalizeSite` + 下钻；两树由同一 IR 派生，§2.6 对齐事实）：
1. ref：结构侧 `makeRefResolver(derived)`；值侧私有 `resolveValueRef(derived)`（`derived.values[name]` 链 + inFlight 环守卫，镜像 `makeRefResolver`）。
2. **入对表前先解包结构侧 `root`**：`normalizeSite` 对 `site.node`（含 ref 解析结果）为 `root` kind 时取 `.node`，两侧同步后再进入 kind 对表（镜像 HEAD `buildValue` L97-98 的嵌套 `root` 透传与 `resolveNode` L647 的 `.node` 解包；手造嵌套 `root` 专属）。允许 kind 对（结构, 值）：`(map,object)` `(array,array)` `(xml-fragment,xml)` `(leaf, scalar|enum|pattern|int|range|union)` `(plain,array)` `(union,union)`；其它组合 → `DerivedInvariantError('两树分歧: 构造位 kind 对不齐（结构 X / 值 Y）')`（手造派生物专属）。**收编通道四入口齐全**：real 侧 ② 三入口 `mutation.ts:220`、`materialize.ts:145`、`replace.ts:145` 均 `DerivedInvariantError` → **E204**（committed:false）；⑥ scratch 侧 `install-verify.ts:127-131` 把 `buildScratchInstall` 的任何异常收编为 **E201 变体 D**（既有通道，post-commit）——同一 `derived` 的两树分歧必先在 real 侧 ②（`materialize.ts:136`，先于 ⑥ `verifySnapshotIntact` L114）构造时抛出，⑥ 收编仅为对称防御（SA8 RB-b / SA2 m6）。
3. `union`：值侧必须 `union` 且 `members.length` 相等（`evaluate.ts` L125/L318 同序 map 保证），否则 `DerivedInvariantError('两树分歧: union 成员数不对齐')`；`i = pickUnionMember(valueUnion, v)`；`undefined` → walker 取 0 / builder 回落（R-f；walker 回落失败形态见 §7.4）。
4. `(leaf, union|enum)`：全标量/全字面量折叠（§2.6）——载体恒 plain，无需选成员；直接按结构 `leaf` 构造。
5. map/Record 下钻：结构 `fields.find(name)`，Record 形（`fields.length===1 && fields[0].name==='<key>'`）取槽；值侧同名字段（`optional` 解包）或 `<key>` 槽（`fields[0].name==='<key>'`）。结构查无字段 ⇒ `DerivedInvariantError`（与 `childNodeOf` L707 同类；S3/S6 已证路径合法 ⇒ 合法输入不可达）。
6. array：`.element` 两侧。

**`resolveBuildSite` 的入口归一化与 `proposed` 随段下钻**：入口**先**对起点 `normalizeSite`（规则 1-3）——起点为 union（或解 ref 后为 union）时即按 `proposed`（整个起点值）选成员，**`relPath=[]` 亦然**（array-legacy 分支 `elementBuildSite(resolveBuildSite(…, [], proposed))` 依赖此得到数组成员 site，§7.6；SA2 m4）；随后逐段下钻，每段先 `normalizeSite` 再按规则 5/6 取子位。`proposed` 随段下钻：对象键 → `Object.hasOwn ? obj[seg] : undefined`；数组下标 → `Number.isSafeInteger(seg) ? arr[seg] : undefined`（S6 已证中间容器在场；终点值 = 新值）。`proposed` 仅在 union 位被消费。

**被否**：(a) 按 `mutation.path` 查 `derived.index` 取值节点——index 按**语法路径**键控、union 段歧义（SA6 OQ-2 明示禁止）；(b) 新导出 vfsl `validateSubtree`；(c) `BuildSite` 作公共类型（AC9）；(d) 在 `mutation-local.ts` 内复制一套值树游走（与 builder 漂移——#88 单源纪律）。

### 7.4 K3 — D2 `buildUnion`：首个按值合法成员 + parity 回落

```ts
function buildUnion(site, v, path, resolve): BuildResult {
  const s = normalizeSite(site);                                   // (union, union) 已校验
  const i = pickUnionMember(derived, s.valueNode.members, v);      // R-v/R-s
  if (i !== undefined) {
    // D2/D4：声明序首个按值合法成员；OQ-6：构造失败直接返回该 issue（不跨成员重试）
    return buildValue(memberSite(s, i), v, path, resolve);
  }
  // D2 parity 回落（合法基线不可达——P1 锚）：首个可构造成员（保旧）+ F6 单 issue 附首真 issue
  let firstIssue; for (const j of indices) { const r = buildValue(memberSite(s, j), v, path, resolve); if (r.kind==='value') return r; if (firstIssue===undefined) firstIssue = r.issue; }
  return issue(path, `联合节点无可构造成员（…）：N 个成员的结构形状均不符（首个失败：…）`);   // 文案不变
}
```

- **判别式零读取**：`pickUnionMember` 只读 `members[i]`；`valueLegal` 经 `validateSubtree`——其内部「判别式缓存跳转仅加速静默接受、不改变任何输出」（`validate.ts:498-509`），属 vfsl 既有非契约加速，不是本票读取。
- **递归覆盖**（D2「被选成员内部的嵌套 union 同样值驱动」）：被选成员经 `buildValue` → 嵌套 union → `buildUnion`，天然成立（AH-4 嵌套 ref 成员同理由 `normalizeSite` 两侧解析）。
- **parity 论证（P1）**：设位置 p 的值 v 对值节点 U（union）合法（`validateSubtree(U, v)` 通过）⇒ any-of 接受扫描 ∃i `countIssues(members[i], v)===0` ⇔ `valueLegal(members[i], v)`（同一解释器）⇒ `pickUnionMember ≠ undefined`。归纳到嵌套位置：成员 i 合法 ⇒ 其每个在场字段值对字段值节点合法 ⇒ 嵌套 union 位同样非空。合法基线 + S6 通过 ⇒ 边界内每个 union 位满足前提。
- **walker 回落取成员 0（SA8 B8 绑定）及其真实失败形态**：D2 的「首可构造」在 walker（中间位、尚未构造）不可判定；取 0 保持 INV-8 声明序确定性。**如实陈述（SA2 m4 / SA8 B9）**：若成员 0 不声明下一段，`childBuildSite` / `elementBuildSite` 的结构查无 ⇒ `DerivedInvariantError`（规则 5）⇒ **E204**——走的是两树分歧诊断类的同一通道（#237 §7.3 L234），在合法基线上 P1 不可达。**本设计不对 walker 回落主张「不以 E204 处理」**：基线 D2 的「不以 E204 处理（S6/`buildUnion` 值树对齐一旦有隐差即 503 的代价过高）」只约束 **builder** 的 `undefined` 分支（回落首可构造 + F6 领域 issue，零写入、可重试）。可达行为零变化：walker 回落仅在手造派生物上进入，其失败形态与该类派生物的既有两树分歧处置（E204）同通道。终点构造仍经 `buildUnion` 的同款回落。**被否替代**「walker 改取声明序首个声明下一段的成员」：引入第二个成员选择规则（与 D4 / `pickUnionMember` 单源相悖），且只在 P1 不可达域有差异——不采纳；B8 亦绑定「walker 取成员 0」。
- **被否**：(a) 选中成员构造失败后尝试下一个值合法成员（重新引入「宽容构造选错载体」风险，且违反 D4 声明序；(F)-类场景下「下一合法成员」若构造成功其载体不可辩护）；(b) 无合法成员时 E204（基线 D2 明示否）；(c) 先构造全部成员再按值筛（成本 ×N 且构造成功集 ⊇ 合法集，无额外信息）。

### 7.5 K4 — OQ-4 裁决：`rootEntries` 纳入同规（ROOT 自身为 union）

**裁决：纳入。** 依据：① 基线 D2 原文「覆盖：(B)(E)、`set([])` 与 kind=target **在 union 节点上的全部构造**」——ROOT union 节点上的 `set([])` 构造字面在列；② #486 AC3「kind=target / `set([])` 在同键异载体 union 上载体正确」字面覆盖；③ (E3) HEAD 红（SA6 §5：`ok:true`、`v=plain`）；④ `rootEntries` 与 `buildUnion` 同族「首个成功成员胜」（`detached-build.ts:72-73`），不纳入则 D1 在 ROOT 位留洞。

**实现**：`rootEntries(site, snap, resolve)`：`n = normalizeSite(site)`；`map` → `mapEntries`；`union` → `i = pickUnionMember(...)`，`i≠undefined` → `rootEntries(memberSite(n,i))`（结果直接返回，含 issue——OQ-6 同款不重试）；`undefined` → 既有「逐成员首个成功」循环（D2 回落，R2-M1/R2-M2 文案与 throw 分支逐字不变）；非 map/union 成员 → 既有 `throw`（E200）。

**实现注记（SA4-m3）**：结构形态前置判定（R2-M1：`resolve` + 结构 `root` 解包后 kind ∉ {map, union} → 既有裸 `throw`）先于 `normalizeSite`，以保持手造派生物 E200/E206 既有通道（合法形态行为逐字不变）。

**连带面**（SA6 §10.4 / OQ-8）：`materializeRoot` / `replaceRootContent` / `createInitialDocument` / `replaceSchemaAndRoot` **replace-root（provided-root）分支**（`schema-replace.ts:232-238`，`buildTopEntries` L237）/ ⑥ scratch 在「同键异载体 union + 合法快照」输入上的载体由首可构造变为值驱动——**可观察行为变化（仅载体，逻辑值不变）**（SA8 B3：门 5 若翻转，不得改锁测试，回设计）。**keep-root 分支（L222-230）仅 extract + validate、无构造，不是连带面**；其下存量错误载体继续存在，属 R-legacy 类（§13.3）。全部为 validate-then-build 入口 ⇒ parity 成立；`verifySnapshotIntact`/`verifyInstall` 逻辑比较不受影响。覆盖证据：根门 `materialize-root*.test.ts` / `create-initial-document.test.ts` / `replace-root-content.test.ts` / `schema-replace-lifecycle-meta.test.ts` / `transaction-fatal-materialize-contract.test.ts` 零翻转（§12.4 门 5）。

### 7.6 K5 — D3(a)/D4：S7 终段 / 元素 / 目标位节点由 proposed 驱动

`mutation-local.ts` 七处构造点统一改为 **先 `resolveBuildSite` 得 `BuildSite`，再 `buildDetachedValue(derived, site, …)`**；**节点不再取自 `targetStep.node` / `resolvedNode.element` / `childNodeOf` 的导航结果**（导航结果仅用于写入位 live 与 array 性核）：

| 分支（HEAD 行） | site 来源 | 备注 |
|---|---|---|
| `case 'target'` L290-291 | `{ node: descendStructureNode(derived, mutation.path), valueNode: plan.node }` | relPath=[] ⇒ 边界即终点；`plan.node` 已归一化；目标位为 union 时由 `buildUnion` 值驱动 ⇒ (E1) |
| record/parent fast L359-360 | `childBuildSite({ node: resolvedBoundary, valueNode: plan.node }, key)` | 闸门已证 `(map, object)`、无 union 穿越；Record 值位 union 由 `buildUnion` 值驱动 |
| record/parent legacy L386-387 | 同上（`resolvedBoundary = resolve(boundaryNode)`） | 仅两树分歧可达 |
| array fast L452-461 | `elementBuildSite({ node: resolvedBoundary, valueNode: plan.node })` | 元素 union 值驱动 |
| array legacy L481-499 | `navigation` 保留（live 目标 + `resolvedNode.kind==='array'` E204 核）；`elementBuildSite(resolveBuildSite(derived, {node: boundaryNode, valueNode: plan.node}, [], applied.proposedBoundary))` | 边界 = 整个数组；`resolveBuildSite` **入口归一化**在 `relPath=[]` 下仍按**整个 proposed 数组**选值合法成员（§7.3）⇒ 得到数组成员 site ⇒ (D) `{y?}[]` |
| union array-* L547-565 | `arrayNav` 保留；`elementBuildSite(resolveBuildSite(…, plan.relPath, applied.proposedBoundary))` | 沿 relPath 穿越的 union 位逐个按 proposed 子值选成员 |
| union set L571-586 | `parentNav` 保留（写入位）；`targetNav` → `navigateLiveForSet`（K6，仅可容许性核）；`resolveBuildSite(…, plan.relPath, applied.proposedBoundary)` ⇒ `buildDetachedValue(derived, site, mutation.value, mutation.path)` | (A)(B1)(C1)(D4)(F)(OQ-5) 全族 |

**D4 tie-break** 由 `pickUnionMember` 唯一实现（声明序首个值合法）：K11（D4-a → `unknown` 叶 → plain）/ K12（D4-b → YMap → Y.Map）。

**OQ-5 裁决**（D3(b) 短路的「父位字段声明节点」来源）：**由 proposed 值合法成员决定，与 D3(a) 同一 walker**；导航只定位父位 live 容器（`parentNav`）。不存在独立「短路分支」——终点从不读 live，`live===undefined` 自然无害（D3(b) 被蕴含）。若父位 union 的导航视角成员 ≠ 值合法成员（如同 kind 两成员、仅后者声明合法载体），终段节点取值合法成员 ⇒ 正确载体（契约 K14 锚定）。

### 7.7 K6 — OQ-3 裁决：导航与构造节点解耦，R-6/R-7 字节级保持

**重构**（`mutation.ts`）：
```ts
export function navigateLive(rootMap, rootNode, logicalRoot, path, resolve): LiveStep {       // 签名/行为逐字不变
  return navigateSteps(rootMap, rootNode, logicalRoot, path, resolve, true);
}
/** @internal issue #486 D3(a)/(b)：set 终点的「写入位可容许性核」——逐步 resolveNode（含 hint：R-6/R-7/R-14
 *  语义、文案、path 与 navigateLive 逐字一致）与逐跳载体检查不变；最后一步不执行 parentLive.get(seg)、不做终点视角匹配
 *  （set 目标位旧值不读——ADR-0007 #237 条款 4(iii)）；仅返回终段**结构节点** `{ node: step.node }`
 *  （`navigateSteps` 在 readTerminal=false 下的 `live` 是末步**未推进**的父位载体，语义与本 seam 无关，故不返回），
 *  且**不用于构造**（构造节点由 resolveBuildSite 独立产出，K5；本函数只做可容许性核）。 */
export function navigateLiveForSet(rootMap, rootNode, logicalRoot, path, resolve): { node: StructureNode } {
  const step = navigateSteps(rootMap, rootNode, logicalRoot, path, resolve, false);
  return { node: step.node };
}
```
`navigateSteps(…, readTerminal: boolean)`：循环体逐字沿用 L524-550；仅当 `!readTerminal && i === path.length-1` 时跳过 `live = parentLive.get(seg)` / `logical = …` 两行（`node = childNodeOf(...)` 仍执行）；循环后 `readTerminal ? { live, node: resolveNode(node, live, logical, resolve) } : { live, node }`。`navigateLiveForSet` 只取该返回值的 `step.node` 并返回 `{ node: step.node }`——`readTerminal=false` 下的 `live` 是末步**未推进**的父位载体，不随返回面暴露；`navigateSteps` 内部返回形状不变。

**为何不能直接删除 `targetNav`**（被否方案 A）：AH-2(c)（#482 R-14）`set u.a.q=2` 的 R-7 领域拒绝发生在 `targetNav`（hint = `['a','q']`）**第 0 步的 union 节点**：`resolveNode(union, …, ['a','q'])` 内 `probeUnion` 对成员逐个 `admitsPath`——持有 `a` 的成员其 `a` 为叶终态、不容许剩余段 `q`，其余成员视角不匹配 ⇒ `admitting === undefined` ⇒ `UnionViewMismatchError`（`mutation.ts:655`；`resolveNode` 对非 union 节点直接返回 L648，`admitsPath` 仅在 `probeUnion` 内被调用，故不是「最后一步 on a map」）。`parentNav(['a'])` 本身成功（hint `['a']` 被叶位容许：`admitsPath` 对单段 hint 在子节点处 `i >= segs.length` 即真），若删去终点核，后续 `parentMap.set` 将对叶位 live（非 Y.Map）调用 Y.Map API ⇒ 事务内 TypeError（fatal/E205 族）**回归**。故保留整条 relPath 的可容许性核，仅去掉终点视角匹配与旧值读取。

**被否方案 B**：仅在 `live===undefined` 时短路终点 `resolveNode`（其余照旧）——仍读取目标位旧值（违背 4(iii) 字面）、多一次 O(终点) walk、且保留一个 S6 通过即不可达的 R-7 终点变体。

**分类保持**：`UnionViewMismatchError` 两处文案（L652/L655）零 diff；`navOrReject` 文案零 diff；三处 `DerivedInvariantError` 文本（L532/L543/L550）零 diff（共享循环体）；`probeUnion`/`admitsPath`/`matchesView`/`carrierCompatible`/`childNodeOf` 零 diff。

### 7.8 `mutation.ts` `prepareCommit` 死分支（最小可编译修订）

`prepareCommit` L439-478 仅在 `set([])` 之外才可达，而 `prepareMutation` L199-204 把一切非 `set([])` 路由到 `prepareLocalMutation` ⇒ **不可达**。`buildDetachedValue` 第 2 参类型变更后，L454/L476 两处改为：
```ts
const site = resolveBuildSite(derived, rootBuildSite(derived), mutation.path, proposed); // 起点 = builder 同款 ROOT 别名守卫（§7.3）；mutation.ts 不直接读 derived.values
// array 分支：resolve(site.node).kind !== 'array' → 既有 E204 文案不变；elementBuildSite(site)
// set 分支：buildDetachedValue(derived, site, mutation.value, mutation.path)
```
行为（若可达）与 D1 一致；ROOT 别名缺失走 builder 同款 `DerivedInvariantError` → 既有 E204 通道（`mutation.ts:220`，SA2 §10 观察：与 builder 同款守卫，不用 `!` 非空断言）；删除死分支另票（§13.3）。闸门 L329/L428 零改动（R10）。

### 7.9 成本模型（ADR-0007 条款 7）

| 路径 | HEAD | 设计后 | 结论 |
|---|---|---|---|
| 普通 set/delete（target / record / parent fast） | O(1)/O(新值) | `childBuildSite` O(1)；`buildUnion` 每成员 1 次 `valueLegal` + 1 次构造（**每个 union 局部** ≤2× 常数；固定 schema 下渐近同阶） | 同阶 |
| union 边界 | S5 O(boundary) + S6 O(N×boundary) + 导航 O(depth×boundary) | + walker 每 union 位 ≤N 次 `valueLegal`(子值) ≤ O(N×boundary) | 同阶 |
| union 数组目标 | 同上 | 同上（按整个 proposed 数组选成员） | 同阶 |
| `set([])` / materialize / replace / create | O(ROOT) 构造 | + 每 union 位 ≤N 次验证（**每个 union 局部** ≤2× 常数；固定 schema 下渐近同阶） | 同阶 |

不引入缓存、不引入状态机；`derived` 只读。**成本口径（SA10-m3）**：上表 ≤2× 常数一律指
**每个 union 局部**的成员选择成本（每成员 1 次值判定 + 1 次构造）；嵌套 union 会在后续层再次
验证其子树，因此**不主张**任意嵌套深度下整次构造相对旧构造的全局工作量比 ≤2×——全局仅主张
固定 derived schema 下渐近同阶（数据规模维度）。

### 7.10 D6 文档回写规格（OQ-7）

见 §12.5。

---

## 8. 接口、状态机和数据流

### 8.1 接口变化（全部 @internal，`index.ts` 零 diff）

| 符号 | 文件 | 变化 |
|---|---|---|
| `BuildSite`（类型） | detached-build.ts | 新增 export（包内） |
| `buildDetachedValue(derived, site, value, path)` | detached-build.ts | 第 2 参 `StructureNode` → `BuildSite`（必填） |
| `resolveBuildSite` / `childBuildSite` / `elementBuildSite` / `rootBuildSite` | detached-build.ts | 新增 export（包内）；`rootBuildSite` = 唯一 ROOT 别名守卫（builder 与 `prepareCommit` 死分支共用）；`normalizeSite` 入对表前解包结构侧 `root` |
| `buildTopEntries(derived, snapshot)` | detached-build.ts | **签名不变** |
| `plainObjectOf` / `recordSlotOf` / `declaredFieldOf` / `makeIssue` / `Path` / `Resolver` / `BuildIssue` | detached-build.ts | 不变 |
| `navigateLive(…)` | mutation.ts | 签名/行为不变（经 `navigateSteps`） |
| `navigateLiveForSet(…)` | mutation.ts | 新增 export（包内） |
| `UnionViewMismatchError` / `LiveStep` / `PreparedCommit` / `MutationIssue` 等 | mutation.ts | 不变 |
| `prepareLocalMutation` / `LocalPreparedResult` | mutation-local.ts | 不变 |
| 公共面（`index.ts` 全部导出、`ApplyValidatedMutationResult`、`MutationEnvelope`） | index.ts / mutation.ts | **零 diff** |

### 8.2 状态机

无新增状态机：`applyValidatedMutation` 仍为「同步 prepare（一切拒绝先于 live 写）→ 单 guarded transaction → 边界级验证」；不建 committed-generation / validity 缓存（条款 2）。detached 构造失败产物为未集成 doc 的垃圾（GC，INV-1）。

### 8.3 数据流路线（S3–S9，含两处新跳）

| 路线 | 触发者与输入 | 写入或创建点 | 转换与边界 | 存储或传输 | 读取或投影点 | 可观察结果 | 错误与清理 | 验收锚点 |
|---|---|---|---|---|---|---|---|---|
| S3 plan | `applyValidatedMutation(derived, doc, mutation)` | 无（纯函数） | vfsl `planMutationBoundary`：结构游走 → `{prefix, relPath, node(值), kind}` | — | `derived.structure/aliases/values` | plan 或领域 issue | 领域 ok:false 零写入 | 既有 |
| S4 hops | doc-runtime `navigateHops` | 无 | 逐跳载体/在场/越界 | live Y.Doc 只读 | — | boundaryLive/Node | 领域 issue（载体违规 / 中间容器缺失） | 既有 A-4 |
| S5 extract | `walk(boundaryNode, boundaryLive)` | 无 | 结构树 union 并集深合并（#482） | — | live | boundaryLogical | 载体错位 → 领域 issue | 既有 |
| S6 rebuild+validate | vfsl `applyMutationAtBoundary(plan, boundaryLogical, payload)` | 无 | relPath 域规则 + 拷贝重建 + `validateSubtree(plan.node)` | — | `derived.values` | **proposedBoundary**（parity 源） | 领域 issue（值域/path 指向 payload） | N1/N4/N5 |
| **S7a 导航** | `parentNav` / `arrayNav` / legacy `navigation`（`navigateLive`）+ **`navigateLiveForSet`** | 无 | R-6 偏好 + R-7/R-14 哨兵 + 逐跳载体 E204；**set 终点不读旧值** | live 只读 | live | 写入位 live（父 Y.Map / 目标 Y.Array）；可容许性 | `UnionViewMismatchError` → 领域 ok:false `path=[...prefix]`（文案不变）；两树分歧 E204 | AH-1…AH-5、AH-2(c) |
| **S7b 构造位（新）** | `resolveBuildSite(derived, {boundaryNode, plan.node}, relPath, proposedBoundary)`（入口先归一化，含 `relPath=[]`） | 无 | 双树伴走；union 位 `pickUnionMember`（R-v/R-s；D4）；walker 回落 = 成员 0 | — | `derived.aliases/values`（只读）+ proposedBoundary | `BuildSite{node, valueNode}` | 可检测两树分歧 → E204（手造专属；real 侧 ②）/ E201-D（⑥ scratch）；walker 回落失败形态 E204（P1 不可达） | K1–K12、K14、维度 2 |
| **S7c 构造（改）** | `buildDetachedValue(derived, site, value, path)` | detached Yjs 实例（未集成） | `buildUnion` 值驱动 + parity 回落；OQ-6 不重试 | 内存 | — | detached 值（正确载体） | 构造 issue → 领域 ok:false 零写入（F4/F5/F6/F7 文案不变） | K1–K13 |
| S8 commit | `transactGuarded(doc, commitPrepared)` | live Y.Doc 单事务 | 最小 edit | Y.Doc | observer | 恰 1 update | observer 抛错 loud（INV-5） | ev.count===1 |
| S9 verify | `verifyPrepared` / `verifyInstall` + `verifySnapshotIntact` | 无 | 安装事实核 + 边界重投影 `productEqual`（逻辑） | live 只读 | live | — | 偏离 E201-C / 无法运行 E201-D（不变） | 既有 fatal 套件 |
| ② 全量构造（`set([])`/materialize/replace/create/schema-replace/⑥） | `buildTopEntries(derived, snapshot)`（快照已过全量校验） | detached entries | `rootEntries`/`mapEntries`/`buildValue`/`buildUnion` 值驱动（K3/K4） | 内存 → ROOT Y.Map | — | 正确载体安装 | 构造 issue（E200 族 / 领域 issue 不变） | K9(E2)、E3、materialize 套件 |

---

## 9. 错误、恢复、并发和幂等

### 9.1 领域失败（零写入）分类——不变项

| 类 | 来源 | 文案/path | 变化 |
|---|---|---|---|
| S3 结构拒绝 / S4 载体违规 / 中间容器缺失 | vfsl / `navigateHops` | 不变 | 无 |
| S5 载体错位 | `walk` | 不变 | 无 |
| S6 值域拒绝（N1/N4/N5） | `applyMutationAtBoundary` | 不变（`联合成员 i/N：…`、`缺少必填字段`） | 无；**失败面不到达 `buildUnion`**（P2 外部证据） |
| R-7/R-14 导航拒绝 | `UnionViewMismatchError` → `navOrReject` | 不变（`换根导航未找到…`；无 `code`） | 调用点 4 → 3+1（§7.7），语义不变 |
| S7 构造 issue（F4 形状 / F5 域 / F6 无可构造 / F7 未声明键） | `detached-build.ts` | 不变 | **可达性收窄**：(A)/(D) 的 F7 误拒消失（正确成员构造成功）；OQ-6 场景（值合法但 JSON 域外，如 `unknown` 位 Date）仍 F5 响亮拒绝 |

### 9.2 OQ-12：E204/E205 触达集对账（设计后）

**E204（`DerivedInvariantError`，`prepareMutation` L220-226 收编）**

| 抛出点 | HEAD 可达性（合法派生物 + phase-1） | 设计后 | 备注 |
|---|---|---|---|
| `prepareMutation` L188 `derived.structure 非 root` | 手造 | 不变 | — |
| `navigateHops` L176/L230、`mapChildNode` L242 | 手造 / 两树分歧 | 不变 | hops 段无 union（S3 保证） |
| `descendStructureNode` L134/L150/L154/L158 | 两树分歧（target/record/parent 路径不含 union 穿越） | 不变 | — |
| `navigateLive` L532/L543/L550（共享循环体） | 中间跳载体不一致：phase-1 + S5 已核边界内载体 ⇒ 合法输入不可达 | 不变（`navigateLiveForSet` 同体） | 终点载体**不检查**（4(iii)） |
| `childNodeOf` L702/L707 | R-6 后「容许成员必声明路径」⇒ 不可达 | 不变 | — |
| `mutation-local` L276/L412/L486/L552（plan/结构两树分歧） | 手造 | 不变 | — |
| **新增** `detached-build.ts`：值树缺 ROOT 别名 / 两树 kind 对不齐 / union 成员数不对齐 / 值 ref 缺名或环 | 手造派生物专属（`evaluate` 产出恒对齐，§2.6） | **新增 throw 点，合法输入不可达** | 同 #237 §7.3 L234 保留类「手造派生物（…两树分歧）→ E204」（SA8 S4 no-conflict；**B6** 新 throw 仅限 `detached-build.ts`）。**可检测两树分歧形态一律 E204，不进 D2 回落**（§7.4 / R2.5，B9） |
| （收编通道，既有零 diff）real 侧 ② 三入口 `mutation.ts:220` / `materialize.ts:145` / `replace.ts:145`；⑥ scratch `install-verify.ts:127-131` | — | 不变 | real 侧 → **E204**（committed:false）；⑥ → **E201 变体 D**（post-commit，既有通道）。同一 `derived` 的两树分歧必先在 real 侧 ② 抛出（② `materialize.ts:136` 先于 ⑥ L114），⑥ 收编仅为对称防御——四入口收编表齐全（SA8 RB-b / SA2 m6） |

**E205（非 `DerivedInvariantError` 的意外异常，L228）**

| 抛出点 | HEAD 可达性 | 设计后 |
|---|---|---|
| `carrierMismatchIssue` null：**换根导航终点 `live===undefined` → `walk(member, undefined)`** | **(F) 可达**（合法基线、S5/S6 通过） | **(F) 可达触发点封闭**：set 终点不再视角匹配、不读旧值（`navigateLiveForSet`）；S5/S6 通过的输入上无其它路径以 `undefined` live 进入 union 视角匹配（父位缺席 ⇒ S6 `relNavigate` 先拒「中间容器缺失」；边界容器缺席 ⇒ 非法基线，phase-1 之外；hops 段缺席 ⇒ S4 先拒） |
| `carrierMismatchIssue` null 于 S5（边界容器缺席） | phase-1 外 | 不变 |
| `makeRefResolver` 缺名/环 | 手造 | 不变 |
| `mergeUnionViews` 不可达态 | 实现缺陷信号 | 不变 |
| 终点 `resolveNode` 无 hint 的 `UnionViewMismatchError`（「视角等于边界逻辑值」变体；R-7 文案同款） | 需「S5 接受/回退 ∧ 无成员视角 == logical」：单接受者时视角恒等 ⇒ 不可达；多接受者合并视角 ≠ 任一成员时，边界值必为键跨成员分布的非法值 ⇒ S6 对边界内写先拒 ⇒ 不可达；`undefined` live 时先于哨兵抛 Error（即 (F)） | **变体未退役**（SA8 B7 / SA2 m2）：`navigateLive` 循环后无 hint `resolveNode`（L552）代码路径**逐字保留**，仍经 `mutation-local.ts:481`（array-legacy `navigation`，path `[]`）/ `:547`（`arrayNav` 终点若为 union）/ `:571`（`parentNav` 终点若为 union）/ `mutation.ts:440/L465`（死代码）与 `childNodeOf` L701 被调用；**phase-1 之外可达且被 AH-2(a) 锁定**（非法基线 delete → `parentNav([])` → R-7）。其 **(F) 可达触发点由 `navigateLiveForSet`（set 终点不读旧值）封闭**——退役的只是 set 终点这一个调用点。S6 通过输入上的不可达论证不变：合并视角 = 接受者视角之并 **⊇ 任一合法成员视角**（= live 在场声明键全集，`walk` 只发在场键）⇒ 合法成员必为 `first`。**无 S6 通过的输入被重新分类；分类不变** |

结论：E205 可达触达集**只收窄**（(F) 可达触发点封闭；无 hint 终点变体保留且论证不变）；E204 新增项手造专属（⑥ 侧既有收编 E201-D）；分类表（条款 5）零变化（SA8 S4 no-conflict）。零翻转证据：`apply-validated-mutation-fatal-contract`（4）、`sa7-fatal-dynamic-verify`、`nested-path-repro`（2）、AH-1…AH-5（14，含 AH-2(a) phase-1 外变体锁）全绿。

### 9.3 恢复 / 重试 / 并发 / 幂等

全部决策在 live 写之前；失败 = `{ok:false, issues}` + 0 update + 字节不变；成功 = 单事务 + 恰 1 update；observer 异常 loud（INV-5）；无回滚、无补偿、无重试语义变化；并发：同步函数、`assertOutermostTransactionContext` 前置语境不变。detached 垃圾不集成任何 doc。

---

## 10. 调用方影响矩阵

| 调用方 | 当前处理 | 设计后处理 | 所需改动 | 证据 |
|---|---|---|---|---|
| `mutation-local.ts` target L291 / record-parent L360,L387 / array-fast L453 / array-legacy L496 / union-arr L560 / union-set L582 | 结构节点构造（union 处首可构造） | `BuildSite` 构造（值驱动） | 7 处改调用（§7.6 表） | §2.3 |
| `mutation.ts prepareCommit` L454/L476（死代码） | 同上 | 同上（D1 一致；起点位经 `rootBuildSite` 与 builder 同款守卫） | 最小可编译修订（§7.8）；`mutation.ts` 零 `derived.values` 读取 | `prepareMutation` L199-204 |
| `navigateLive` 调用方：`mutation-local` L481/L547/L571、`prepareCommit` L440/L465 | 视角匹配导航 | **逐字不变** | 无 | §7.7 |
| `navOrReject` 调用点 L481/L547/L571/L579 | 4 处 `navigateLive` | L481/L547/L571 `navigateLive` + L579 `navigateLiveForSet`（同包装、同 prefix） | 1 处换函数 | R18 对账 |
| `buildTopEntries` 调用方：`materialize.ts:136`、`replace.ts:127`、`create-initial-document.ts:154`、`schema-replace.ts:237`（**replace-root（provided-root）分支**）、`install-verify.ts:101`、`mutation.ts:433` | 首可构造 | 值驱动（**可观察载体变化**，逻辑不变；SA8 B3） | **零 diff**（签名不变） | §2.4；门 5 |
| `schema-replace.ts` **keep-root 分支**（L222-230） | 仅 extract + validate，**无构造** | 不变（**非连带面**；存量错误载体属 R-legacy 类） | 零 diff | §2.4 / §7.5；CONTEXT.md L18 |
| `install-verify.ts` `verifyBoundaryIntact`/`productEqual` | 逻辑重投影 | 不变（对正确/错误载体均通过；条款 5 不重过 schema） | 零 diff | L458-495 |
| `read.ts` / `window.ts`（schema-independent 读） | — | 不变 | 零 diff | ADR-0008/0016 |
| `packages/namespace-runtime/src/write.ts`（消费 `applyValidatedMutation`） | `!ok` 透传 issues；fatal 透传 | 成功面扩大（(A)(D)(F) 族）、(F) E205 可达触发点封闭；无新码/新通道 | **零 diff** | #482 R11 |
| `namespace-registry` / `apps/yjs-server` | `workspace:*` | 版本 0.3.2 语义 | 零 diff | AC7 |
| A-6 / #482 锚 / 350 / 436 / 441 / fatal / nested-path / public-surface 测试 | 既有断言 | 零翻转（A-6 追加 14 条 + 维度 2） | A-6 文件追加；其余零 diff | §12.4 |

---

## 11. 文件范围

### ALLOW LIST（闭集；实现与精确 staging 以此审计）

| 路径 | 预期改动 | 原因（正文对应） |
|---|---|---|
| `packages/doc-runtime/src/detached-build.ts` | 新增 `import type { ValueSchema }` + `import { applyMutationAtBoundary }`（`@nomicore/vfsl`）、`import { DerivedInvariantError }`（`./fatal.js`）；`BuildSite` 类型；`rootBuildSite(derived)`（唯一 ROOT 别名守卫）；`buildTopEntries` 内部经其起线程；`rootEntries(site,…)` 值驱动 + 回落；`buildDetachedValue(derived, site, …)`；`buildValue`/`buildUnion`/`mapEntries` 以 site 游走；新增 `resolveBuildSite`（入口先 `normalizeSite`，含 `relPath=[]`）/`childBuildSite`/`elementBuildSite` + 私有 `normalizeSite`（结构 `root` → `.node` 两侧同步、ref 两侧解析、kind 对表、成员数核）/`resolveValueRef`/`pickUnionMember`/`valueLegal`；头注 L1-20、L58-64、L81-84、L134-138 回写（D6） | K2/K3/K4/K5 |
| `packages/doc-runtime/src/mutation.ts` | `navigateLive` → `navigateSteps(…, readTerminal)` 重构（行为逐字不变）+ 新增 `navigateLiveForSet`；import 增 `resolveBuildSite` / `rootBuildSite`（`prepareCommit` 死分支用；**全文件零 `derived.values` 读取**）；`prepareCommit` L454/L476 最小修订；头注 L41-43 后追加 #486 注记 | K6/§7.8 |
| `packages/doc-runtime/src/mutation-local.ts` | import 调整（`BuildSite`、`resolveBuildSite`、`childBuildSite`、`elementBuildSite`、`navigateLiveForSet`）；§7.6 表 7 处构造点改 `BuildSite`；union-set 分支 `targetNav` → `navigateLiveForSet`；头注 L52-54 后追加 #486 D1/D3 注记 | K5/K6 |
| `packages/doc-runtime/src/extract.ts` | **仅注释**：`carrierMismatchIssue` L438-441 D9① 注释修正（§12.5 文本） | D6 |
| `packages/doc-runtime/src/carrier.ts` | **仅注释**：L18-25 docblock 与 L37 行注（§12.5 文本） | D6（OQ-7 同款注释） |
| `packages/doc-runtime/src/materialize.ts` | **仅注释**：L25-26 头注「首个成功成员胜」→ 值驱动 + parity 回落 | D6（源码内自洽） |
| `packages/doc-runtime/package.json` | L3 `"version": "0.3.1"` → `"0.3.2"` | AC7 |
| `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | **新建**：K1–K14 显式契约 + K3/K5/K5′ 链式 + K10 强化 + N1–N5 + G1–G3 + P2 | §12.2 |
| `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts` | **新建**（非 `.test.ts`，不被收集；`issue-436-array-fastpath-fixture.ts` 先例）：`expectCarrierTopology(derived, doc, proposed)` 双树伴走 helper（含 P1） | §12.3 |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | `CASES` 追加 14 条（§12.2 表）；成功分支追加 `expectCarrierTopology(derived, doc, mirrored.value)`；头注追加 #486 段；**既有 40 条语义与 15 条 A-1…A-5/A-7 零改动** | AC5/§12.3 |
| `wiki/raw/task_doc-runtime-materialize-root_design.md` | §4.4（D5）伪代码/正文改写；决策总表 L46 D5 行；§4.3 L413 行注；文末新增「R2.5 发布后修订轮回写：issue #486」块（§12.5） | D6/K7 |
| `wiki/raw/task_issue-486_design.md` | 本设计产物（含后续评审修订轮原位更新） | 流水线产物 |

### DENY LIST

| 路径 | 与任务的关系 | 禁止修改原因 |
|---|---|---|
| `wiki/raw/task_issue-483_design_baseline.md` | owner 裁决基线 D1–D6 | owner-owned 父 PR #485 内容；本流水线不能推送 PR #485；需修订须回父 PR（基线文首义务句）。本设计两处解释（OQ-4/OQ-7）已由 SA8 S1/S2 裁决 no-conflict / implements-existing-decision；基线 D6 / L8 指针笔误为 Host 非阻塞转达（B1），不改基线 |
| `docs/adr/**`、`docs/**`、`CONTEXT.md` | 规范权威 | D5 零 ADR 修订；无新域词（「按值合法成员」为基线内部构造规则词，ADR-0007 条款 1 已覆盖）；#482 同款 |
| `packages/doc-runtime/src/index.ts` | 公共入口 | 零新公共 API（AC9/R8） |
| `packages/doc-runtime/src/install-verify.ts` | S9 | `buildTopEntries` 签名不变；逻辑比较不受载体影响 |
| `packages/doc-runtime/src/read.ts`、`window.ts`、`xml-*.ts`、`tx-guard.ts`、`fatal.ts`、`resolve.ts` | 读面/基础设施 | 零关系；`fatal.ts` 零 diff（R1） |
| `packages/doc-runtime/src/replace.ts`、`create-initial-document.ts`、`schema-replace.ts` | `buildTopEntries` 消费方 | 签名不变 ⇒ 零 diff；行为变化经根门零翻转证据覆盖 |
| `packages/vfsl/**` | 值合法性解释器 | R9 vfsl 零 diff；`validateSubtree` 不导出 |
| `domains/**`（如 `domains/vfs3-assets/**`） | VFSL 源与生成物 | 零 VFSL 触碰（AC9 零新公共 API / D5）；本票不改任何 `schema.vfsl`、不重新生成（SA2 §12 观察） |
| `packages/namespace-runtime/**`、`packages/namespace-registry/**`、`apps/**` | 下游 | R11 写槽映射零改动 |
| `pnpm-lock.yaml`、根 `package.json`、`devEngines` | 环境 | 仅 `link:` 引用；pnpm 版本例外以仓外 wrapper 处理，无仓级 shim |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | 提取设计记录 | 其 §4.4 为 ref 解析、§4.5.2 为提取 `walkUnion`——本票不改提取；D6 目标按内容唯一命中 materialize 记录（OQ-7） |
| `wiki/raw/task_doc-runtime-materialize-root_relevant_decisions.md`、`…_conflict_report.md`、`wiki/raw/task_issue-482_*`、`wiki/raw/task_237_design.md` | 历史 SA8/设计证据 | 历史记录零改写（#482 R12 同款纪律） |
| `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts`、`issue-482-union-extract-deep-merge-contract.test.ts`、`issue-350-*`、`issue-436-*`、`issue-441-*`、`*fatal*`、`*nested-path*`、`public-surface-guard.test.ts`、`public-surface-type-guard.test-d.ts`、`materialize-root*.test.ts`、`create-initial-document.test.ts`、`replace-root-content.test.ts`、`schema-replace-lifecycle-meta.test.ts` | 零翻转锁 | 零翻转义务要求零 diff（改锚 = 翻转） |
| GitHub Issue #483 正文 / PR 关闭关键字 | 证据层 | 票面 AC9：PR 不关闭 #483、不改其正文 |

---

## 12. 验收与验证映射

### 12.1 契约纪律与运行入口（SA6 §12.1 同款）

- 断言只用外部行为：`applyValidatedMutation` 返回值、read-back（`extractYjsSnapshot` / `Y.Map.get` / `instanceof Y.Map|Y.Array`）、update 计数、`Y.encodeStateAsUpdate` 字节等价；**零源码 grep/字符串形状断言**（issue message `toContain` 属公共结果面，仅用于 R-7/域拒绝分类锚）；**零 mock 被测对象**（契约文件与 helper 不引入 `vi.mock`；A-6 既有三处 pass-through 计数包装零改动）；零 skip/only/todo/it.fails。
- 「204」仓内口径 = `{ok:true}` + 恰 1 update + 单事务 + read-back ≡ proposed + 载体拓扑通过。
- 运行命令（每个 `pnpm` 前置 `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`；定向 vitest 前置 `NODE_OPTIONS=--conditions=nomicore-source`）见 §12.4。
- 维度 2 helper 只消费 `DerivedSchema` 公共数据（`structure`/`aliases`/`values`）、`applyMutationAtBoundary`、`yjs` instanceof；**零 doc-runtime 内部 import、零 `discriminator` 读取**。

### 12.2 场景规格（K/N/G/P 编号承接 SA6 §12.2；新增 K5′、K14）

**Fixture（VFSL 文本，声明序按 #483 正文固定，OQ-10）：**

| 名 | 文本 |
|---|---|
| F-A | `type Content = { kind: "b"; v?: YMap<{ q: number }> } \| { kind: "a"; v?: string };` `type ROOT = { content: Content };` |
| F-B | `type Content = { kind: "x"; v: string } \| { kind: "y"; v: YMap<{ q: number }> };` `type ROOT = { a: { inner: Content } } \| { b: number };` |
| F-C（≥3） | `type M = { kind: "b"; w?: number } \| { kind: "b"; v?: string } \| { kind: "b"; v?: YMap<{ q: number }> };` `type ROOT = { content: M };` |
| F-C2（2 成员，OQ-15） | `type M = { kind: "b"; v?: string } \| { kind: "b"; v?: YMap<{ q: number }> };` `type ROOT = { content: M };` |
| F-D | `type ROOT = { items: { x?: number }[] \| { y?: number }[] };` |
| F-E | `type Content = { kind: "x"; v: string } \| { kind: "y"; v: YMap<{ q: number }> };` `type ROOT = { content: Content };` |
| F-E3（OQ-4） | `type ROOT = { content: { kind: "x"; v: string } } \| { content: { kind: "y"; v: YMap<{ q: number }> } };` |
| F-F | A-6 既有 `TEXT_482_CONTENT`（#483 契约 fixture） |
| F-D4a | `type U = { kind: "a"; v?: YMap<{ q: number }> } \| { kind: "b"; v?: unknown } \| { kind: "b"; v?: YMap<{ q: number }> };` `type ROOT = { u: U };` |
| F-D4b | `type U = { kind: "a"; v?: string } \| { kind: "b"; v?: YMap<{ q: number }> } \| { kind: "b"; v?: unknown };` `type ROOT = { u: U };` |
| F-OQ5（K14） | `type EnrichmentA = { status: "done"; at: number };` `type EnrichmentB = { status: "done"; at: number; tag: string };` `type Content = { kind: "image"; mediaId: string; enrichment?: EnrichmentA } \| { kind: "image"; mediaId: string; enrichment?: EnrichmentB };` `type ROOT = { content: Content };` |

**通用前置**：每用例先断言 seed 合法（`extractYjsSnapshot` ok + `validateLogicalSnapshot` ok；A-6 循环经 `expectValidBaseline` 强制，OQ-9）；成功面断言恰 1 update、read-back ≡ proposed、`expectCarrierTopology`；失败面断言 `ok:false`、0 update、`stateBytes` 不变。

| ID | fixture / seed / mutation | 修复后必须成立 | HEAD | 落位 |
|---|---|---|---|---|
| K1 | F-A；`{content:{kind:'a'}}`；`set ['content','v']='hello'` | `ok:true`；`content.v==='hello'`（`get` 为 string）；read-back `{content:{kind:'a',v:'hello'}}` | 红 F7 | 契约 + CASES |
| K2 | F-B；`{a:{inner:{kind:'x',v:'s'}}}`；`set ['a','inner']={kind:'y',v:{q:1}}` | `ok:true`；`a.inner.v instanceof Y.Map`；read-back 深等 | 红 plain | 契约 + CASES |
| K3 | K2 后同 doc：`set ['a','inner','v','q']=2` | `ok:true`；1 update；read-back `{a:{inner:{kind:'y',v:{q:2}}}}`；`v` 仍 Y.Map | 红 R-7 | 契约 |
| K4 | F-C；`{content:{kind:'b'}}`；`set ['content','v']={q:1}` | `ok:true`；`content.v instanceof Y.Map` | 红 plain | 契约 + CASES |
| K5 | K4 后同 doc：`set ['content','v','q']=2` | `ok:true`；1 update；read-back `{content:{kind:'b',v:{q:2}}}` | 红 R-7 | 契约 |
| K5′（OQ-15） | F-C2；同 K4→K5 | 同 K4/K5 | 红 plain / R-7 | 契约（C1′ 单 mutation 另入 CASES） |
| K6 | F-D；`{items:[]}`；`array-insert ['items'] 0 [{y:2}]` | `ok:true`；`items` 仍同一 Y.Array；`items.get(0) instanceof Y.Map` 且 `{y:2}`；read-back `{items:[{y:2}]}` | 红 F7 | 契约 + CASES |
| K7 | F-D；`{items:[{}]}`；同 mutation | `ok:true`；read-back `[{y:2},{}]`（**不得**断言 `[{y:2}]`） | 红 F7 | 契约 + CASES |
| K8 | F-E；`{content:{kind:'x',v:'s'}}`；`set ['content']={kind:'y',v:{q:1}}` | `ok:true`；`content.v instanceof Y.Map` | 红 plain | 契约 + CASES |
| K9 | F-E；同 seed；`set []={content:{kind:'y',v:{q:1}}}` | 同 K8 | 红 plain | 契约 + CASES |
| K9′（OQ-4） | F-E3；`{content:{kind:'x',v:'s'}}`；`set []={content:{kind:'y',v:{q:1}}}` | `ok:true`；`content.v instanceof Y.Map`；topology 通过 | 红 plain | CASES（E3）+ 契约 |
| K10 | F-F；`root482Content({kind:'image',mediaId:'x'})`；`set […,'content','enrichment']={status:'done',at:1}` | `ok:true`；**恰 1 update**；read-back 深等含 enrichment；`enrichment instanceof Y.Map`；不得 E205 / 不得 fatal | 红 E205 | 契约（显式计数/深等）+ CASES |
| K11 | F-D4a；`{u:{kind:'b'}}`；`set ['u','v']={q:1}` | `ok:true`；`u.v` **plain object**（`!(v instanceof Y.AbstractType)`，深等 `{q:1}`） | 红 Y.Map | 契约 + CASES |
| K12 | F-D4b；同 seed/mutation | `ok:true`；`u.v instanceof Y.Map` | 红 plain | 契约 + CASES |
| K13 / G3 | F-F；同 K10 seed；`set […,'content']={kind:'image',mediaId:'x',enrichment:{status:'done',at:1}}` | `ok:true`；1 update；`enrichment` Y.Map；深等 | 绿（零翻转锁） | 契约 + CASES |
| K14（OQ-5） | F-OQ5；`{content:{kind:'image',mediaId:'x'}}`；`set ['content','enrichment']={status:'done',at:1,tag:'t'}` | `ok:true`；`enrichment instanceof Y.Map` 且含 `tag`；read-back 深等 | 红 F7（导航选成员 0 `EnrichmentA` 缺 `tag`） | 契约 + CASES |
| N1 | F-A；`set ['content','v']={q:1}` | `ok:false`；0 update；字节不变 | 绿 | 契约 |
| N2 | F-C；`set ['content','v']='hello'` | `ok:true`；1 update；`content.v==='hello'`（plain string） | 绿 | 契约 |
| N3 | F-D（两 seed）；`array-insert [{x:2}]` | `ok:true`；1 update；read-back `[{x:2}]` / `[{x:2},{}]` | 绿 | 契约 |
| N4 | F-E；`set ['content']={kind:'z'}` | `ok:false`；0 update | 绿 | 契约 |
| N5 | F-F；`set […,'enrichment']={status:'failed',at:1}` | `ok:false`；0 update；issues 不得含 `DOCRT-E20x` | 绿 | 契约 |
| G1 | F-B 手造正确载体（materialize `{a:{inner:{kind:'x',v:'s'}}}` 后 `doc.transact` 置 `inner.set('kind','y'); inner.set('v', new Y.Map([['q',1]]))`）；仅 `set ['a','inner','v','q']=2` | `ok:true`；1 update；`v` 仍 Y.Map | 绿 | 契约 |
| G2 | F-C 手造正确载体（`content.set('v', new Y.Map([['q',1]]))`）；仅 `set ['content','v','q']=2` | `ok:true`；read-back `{content:{kind:'b',v:{q:2}}}` | 绿 | 契约 |
| P1 | helper 内：每个 union 位 `legalCount>0`（`validateLogicalSnapshot(proposed)` 已通过）——**对 A-6 全部成功用例强制**（既有 40 条 `CASES` 的成功分支 + 新 14 条；SA8 B9） | 断言消息含 D2 parity 语义 + 绝对路径 | 红-1 先在 HEAD 证既有 40 条维度 2 全绿；绿后 69 全绿 | helper |
| P2 | 失败面（N1/N4/N5）不到达 `buildUnion`：issue 为值域词、path 指向 payload、0 update；**不得**用 mock 强行进入回落分支 | 外部可观察 | 绿 | 契约 |

### 12.3 A-6 行为等价矩阵扩容（维度 2 helper 规格；SA6 §12.3 方法，本节钉死实现口径）

**维度 1（保持）**：既有 40 条 `CASES` + A-1…A-5/A-7 断言零改动；增量判定 ≡ 完整 proposed ROOT 全量校验；成功 = 1 update + snapshot ≡ mirrored；失败 = 0 update + 字节不变。

**维度 2（新增）**：成功分支追加 `expectCarrierTopology(derived, doc, mirrored.value)`（整 ROOT，OQ-14）；**对 A-6 全部成功用例启用**（既有 40 条 `CASES` 的成功分支 + 新 14 条——P1 `legalCount>0` 在每一条上强制，SA8 B9）；失败分支（0 update）不进入 helper。helper 算法（与 §7.3 规则 1-6 **同口径**；**本节门控 SA3 的 helper 实现——SA2 m1：缺值侧 `optional` 解包即首遇可选字段误报「两树分歧」**）：

1. 入口 `walkSite(site: BuildSite-like, live, proposed, absPath)`；起点 `(derived.structure (root→node), derived.values['ROOT'], doc.getMap('ROOT'), proposed, [])`。
2. ref：结构侧 `derived.aliases[name]`、值侧 `derived.values[name]`，visited 集合防手造环（合法派生物 E106 无环）。
3. kind 对齐：结构侧 `root` kind 先取 `.node`（两侧同步，§7.3 规则 2）；仅接受 §7.3 允许对；否则 `expect.fail('两树分歧 @path（结构 X / 值 Y）')`。
4. union：`legal = members.map((m,i)=>[i, valueLegal(m, proposedSub)]).filter(legal)`；**P1**：`expect(legal.length, 'D2 parity（完整 proposed 校验通过 ⇒ 构造侧必有按值合法成员）@path').toBeGreaterThan(0)`；取 `legal[0]`（D4）递归 `(memberS, memberV)`。**不读** `discriminator`。
5. `(leaf, union|enum)`：走 leaf 规则（无成员选择）。
6. map（含 Record）：`expect(live instanceof Y.Map, 'path：期望 Y.Map，实际 <族>')`；遍历 `live.keys()`：键须由所选成员封闭字段或 `<key>` 槽在**两侧同时**声明（否则 fail `'path.key 未由值合法成员声明'`）；**值侧字段先解包 `optional`**：`f.value.kind === 'optional' ? f.value.value : f.value`（`evaluate.ts:300` 对可选字段产出 `{kind:'optional', value}` 包装）——解包**后**再回到步骤 3 做 kind 对齐；**缺席字段由 `live.keys()` 自然跳过**（不迭代 proposed 独有键）；递归 `proposedSub[key]`。
7. array：`instanceof Y.Array`；逐下标 `element` 位递归 `proposedSub[i]`（长度须 == proposed 长度）。
8. xml-fragment：`instanceof Y.XmlFragment`。
9. leaf / plain：该位 live 整个 JSON 子树**不得含 `Y.AbstractType` 实例**（深扫 Array/plain object）；失败消息 `path：期望 <族>，实际 <族>`。
10. 失败消息一律带绝对路径 + 期望/实际载体族（红证据定位）。

**A-6 `CASES` 增补 14 条**（单 mutation；循环自动获得决策等价 + 1-update + snapshot 等价 + 维度 2）：(A) K1、(B1) K2、(C1) K4、(C1′) F-C2 `set ['content','v']={q:1}`、(D-`[]`) K6、(D-`[{}]`) K7、(E1) K8、(E2) K9、(E3) K9′、D4-a K11、D4-b K12、(F) K10、(F-bypass) K13、(OQ-5) K14。A-6 文件 55 → 69 tests。

**基线 §3 条目 → 落位**：

| 基线 §3 | 落位 |
|---|---|
| (A)(B)(C)(D)(E)(F) 各自期望 | K1、K2、K4、K6/K7、K8/K9/K9′、K10 |
| (B)(C) 之后嵌套写 → 204 | K3、K5、K5′（+ G1/G2） |
| (D) 两形态 `[]` / `[{}]` | K6、K7 |
| kind=target 与 `set([])` 同键异载体 union | K8、K9、K9′（+ K13） |
| (F) 恰 1 update、读回深等 | K10 显式 |
| D4 tie-break | K11、K12 |
| D2 parity 锚 | P1（+P2） |
| 既有维度保持 | 维度 1 + 门 3-5 |

### 12.4 TDD 顺序与验证门（SA3；全部如实记录输出；pnpm 前置 pin wrapper）

**红 → 绿顺序**：
1. **红-1**：新建 helper + 契约文件 + A-6 扩容（先于任何生产改动）。**先**在 HEAD 上跑门 2：**既有 40 条 `CASES` 在维度 2 下必须全绿**（成功分支逐条经 helper + P1；证明 helper 不伪报——SA8 B9）。**升级路径（必须写明）**：既有 40 条**任一**条在 HEAD 维度 2 为红 ⇒ **停止、不改生产、回设计**（SA1/SA2 裁定是 helper 规格缺陷——如 `optional` 解包缺失——还是既有用例锚定了缺陷载体；**不得放宽 helper、不得改既有 40 条语义**）。再跑门 1/2：契约文件 K1–K5′、K6–K12、K14 红（K13/N/G 绿）；A-6 新 14 条红（F-bypass 绿）。
2. **绿**：按 §11 ALLOW 顺序改生产（detached-build → mutation → mutation-local → 注释 → package.json），再运行门 1–8（门 8b 静态核对由 SA4 对最终 diff 执行）。
3. 文档回写（§12.5）与版本号在绿后同变更集交付。

| 门 | 命令 | 通过标准（base 对照：SA6 §4） |
|---|---|---|
| 0 | `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH pnpm install --frozen-lockfile --prefer-offline` | lockfile 零 diff；`pnpm v10.28.2` |
| 1 | `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | 全绿（≈25 tests）；红阶段记录红集 |
| 2 | `… vitest run packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | 69 tests 全绿（base 55） |
| 3 | `… vitest run packages/doc-runtime` | 全绿（base 43 files / 955 + 新增）；**噪声登记**：`packages/ws-replication/test/ws-replication-issue421-edge-factory-api.test-d.ts:94/115/305/343` 4 条 `TypeCheckError` 为 base 同款（目录过滤触发全局 typecheck），不计入本票红绿（OQ-13） |
| 4 | 零翻转套件逐文件：`issue-482-union-boundary-audit-anchors`（14）、`issue-350-*`（3 文件）、`issue-436-*`、`issue-441-*`、`apply-validated-mutation-fatal-contract`（4）、`apply-validated-mutation-nested-path-repro`（2）、`sa7-fatal-dynamic-verify`、`public-surface-guard`（6）、`public-surface-type-guard.test-d.ts` | 计数与 base 一致、全绿 |
| 5 | 连带面套件：`materialize-root.test.ts`、`materialize-root-rev2.test.ts`、`create-initial-document.test.ts`、`replace-root-content.test.ts`、`schema-replace-lifecycle-meta.test.ts`、`transaction-fatal-materialize-contract.test.ts`、`extract-union-trial.test.ts` | 全绿（K4 连带面零翻转）。**SA8 B3**：可观察变化仅限载体（逻辑值 / issue 文案 / 零写入 / 单事务 / 恰 1 update 不变）；任一翻转 ⇒ **不得修改零翻转锁测试**，停止并回设计（SA1/SA2 裁定该锁是否锚定缺陷行为） |
| 6 | `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH pnpm typecheck` | exit 0（15 个 tsc 项目） |
| 7 | `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH pnpm test` | 全绿、0 Type Errors（base 495 files / 6084；新增 = 门 1/2 增量） |
| 8 | 卫生 + 零 diff 集（SA8 B11 / B12 / RB-a；tracked + untracked 两查）：`git diff --check` exit 0；**零 diff 集** Z = `docs/adr docs/vfsl docs/protocols docs/integration CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/install-verify.ts packages/doc-runtime/src/fatal.ts packages/doc-runtime/src/replace.ts packages/doc-runtime/src/create-initial-document.ts packages/doc-runtime/src/schema-replace.ts`：`git diff --name-only -- Z` 为空 **且** `git status --short --untracked-files=all -- Z` 为空；`git diff --name-only -- packages/doc-runtime/src` 仅 `detached-build.ts` / `mutation.ts` / `mutation-local.ts` / `extract.ts` / `carrier.ts` / `materialize.ts`；`grep -rnE "\b(it|describe|test)\.(fails|skip|only|todo)\(" packages/doc-runtime/test/` 为空；`git status --porcelain --untracked-files=all` 仅 ALLOW 路径 + 流水线产物（无 `probe-*.mts`）；`packages/doc-runtime/package.json` 的 diff 恰一行 `"version": "0.3.1"` → `"0.3.2"`（**B12**）；`pnpm-lock.yaml` 零 diff、消费方三处（`namespace-runtime/package.json:22`、`namespace-registry/package.json:25`、`apps/yjs-server/package.json:20`）仍 `workspace:*`；`buildTopEntries` 签名行（`detached-build.ts` L44-45 `export function buildTopEntries(derived: DerivedSchema, snapshot: unknown)`）零 diff；`git diff -U0 packages/doc-runtime/src/mutation-local.ts` 不触闸门 L329/L428、`walk` 调用 L370/L472/L528、`navOrReject` L101-116、`descendStructureNode` L125-162（**B11**：闸门 / legacy S5/S6 零 diff；`buildTopEntries` 签名不变） | 全部成立 |
| 8b（SA4 静态核对；SA8 B4 / B5 / B6 / B8） | ① **B4 导航 seam 结构树-only**：`grep -n "derived\.values\|discriminator" packages/doc-runtime/src/mutation.ts packages/doc-runtime/src/extract.ts` 为空（HEAD 基线：两 token 在 doc-runtime src 仅 `extract.ts:167` 既有注释提及 `node.discriminator`，零代码读取；本票 `extract.ts` 仅 D9① 注释、不新增）；`matchesView` / `probeUnion` / `admitsPath` / `carrierCompatible` / `childNodeOf` 函数体零 diff；`navigateLive` 签名零 diff、循环体逐字迁入 `navigateSteps`。② **B5 值合法性委托 vfsl**：`valueLegal` 唯一实现 = `applyMutationAtBoundary`（`grep -n "applyMutationAtBoundary" packages/doc-runtime/src/detached-build.ts` ≥ 1 处调用）；`grep -n "validateSubtree\|discriminator" packages/doc-runtime/src/detached-build.ts packages/vfsl/src/index.ts` 为空（不自写判别器；`validateSubtree` 不导出；builder 零 `discriminator`）。③ **B6 E204 触达集不扩张**：`grep -rn "new DerivedInvariantError" packages/doc-runtime/src/` 相对 HEAD 基线（27 处 / 7 文件；`detached-build.ts` 0 处）**仅** `detached-build.ts` 新增；`navigateLive`→`navigateSteps` 迁移后 L532/L543/L550 三处文案逐字、`childNodeOf` L702/L707、`mutation-local` L276/L412/L486/L552 文案逐字；`grep -n "new UnionViewMismatchError" packages/doc-runtime/src/mutation.ts` 仅 `resolveNode` L652/L655 两处；`navOrReject` 捕获面（仅哨兵）零 diff；`prepareCommit` L440/L465 两处 `navigateLive` 调用不改道；`detached-build.ts` 零 `code:` 字段（无新稳定码）；`fatal.ts` 零 diff。④ **B8 D2 回落保真**：`buildUnion` 回落分支 = 声明序逐成员试构造、首个 `kind==='value'` 返回；F6 文案「联合节点无可构造成员（…）：N 个成员的结构形状均不符（首个失败：…）」逐字；选中成员构造失败**直接返回该 issue**（无「继续试下一值合法成员」循环）；walker 回落 = 成员 0 | 全部成立 |
| 9（SA9/SA10；Host 执行、SA4 核对） | PR 体不含 `Closes #483` / `Fixes #483`；`gh issue view 483 --json body` 与 round start 一致；**登记（SA8 B1 / B10）**：R-batch / R-legacy / R-dead 按 #482 R13/R16 纪律在 issue #486 评论登记并回填 ticket；AC2 登记文本限定**单操作链式**、排除批量信封兄弟 set 形态；向 PR #485 转达基线 D6 / L8 指针修正（「提取设计记录 §4.4」→「materialize-root 设计记录 §4.4」，非阻塞、不门禁 #486） | 成立 |

### 12.5 设计记录回写与源注释（D6 / OQ-7 钉死）

**目标文件**：`wiki/raw/task_doc-runtime-materialize-root_design.md`（唯一命中「`buildUnion` 构造试验 D5『首个成功成员胜』」的设计记录；基线「提取设计记录 §4.4」为指针笔误——extract 记录 §4.4 是 ref 解析、§4.5.2 是提取 `walkUnion`，本票不改提取，**不回写 extract 记录**）。

| 位置 | 回写内容 |
|---|---|
| §4.4「D5 union 构造试验语义」 | 伪代码替换为 §7.4 `buildUnion`；正文「首个构造成功者胜」→「声明序首个**按值合法**成员（值合法性 = vfsl validate 家族经 `derived.values`）；无合法成员 → 回落首个可构造 + parity 锚（① `validateLogicalSnapshot` 通过 ⇒ 必有按值合法成员；② 回落分支合法基线不可达）；判别式零读取不变；选中成员构造失败直接返回该 issue（不跨成员重试——§4.4 第 2 点『绝不 fallback 到最接近的其他成员』保持）」；试验成本段追加「每成员 1 次值判定 + 1 次构造；≤2× 为每个 union 局部口径，固定 schema 下渐近同阶，不主张任意嵌套深度全局 ≤2×」 |
| 决策总表 L46 D5 行 | 同步改写仲裁列 |
| §4.3 rootEntries 段 | 基线伪代码其后的行注保持**回落语义**（「回落分支：首个构造成功成员胜」），并在段前显式标记为**历史回落语义** + 前向指针 §4.4/R2.5（实际实现先按 proposed 值取声明序首个按值合法成员，仅 P1 不可达的回落域进入该逐成员循环） |
| 文末新增「R2.5 发布后修订轮回写：issue #486」块 | 镜像 extract 记录 R2.4 体例：触发 / 根因 / 修订位置表（§4.4 / §4.3 / D5 行 / 源注释）/ 「非新设计轮、非方案 C、ADR 零修订」声明 / 与 #482 R2.4 的关系（提取并集 vs 构造值驱动，无代码重叠）。**回落登记（SA8 B9——必须明示）**：「**可检测**的两树分歧形态（值树缺 ROOT 别名 / 构造位 kind 对不齐 / union 成员数不对齐 / 值 ref 缺名或环）→ `DerivedInvariantError` → **E204**（`normalizeSite`；手造派生物专属；与 #237 §7.3 L234『手造派生物（structure 非 root / ref 环 / 缺名 / 两树分歧）→ E204』同类，该类零变化）；**不可检测**的 parity 违反（S6 通过但构造侧 `pickUnionMember === undefined`——两树同源、同一解释器，合法基线上不可达）→ **回落首个可构造**（基线 D2 owner 裁决：E204 fatal 永久关写 ⇒ 503 代价过高）+ F6 文案不变 + parity 锚 P1（`legalCount > 0`，A-6 全部成功用例强制）/ P2。回落**不是**把既有 E204 入口改软：HEAD 从未计算值合法性，该状态从未归入 E204；可检测形态仍 E204；walker 侧回落取成员 0、其失败形态为 E204（§7.4）。」 |

**源注释文本**（行为零变化）：
- `extract.ts` L438-441：`// 不可达态（D9①）：walk 侧 undefined 由 D4 先行拦截（get()===undefined 视同缺席）、function/symbol 直接位 set 期即抛、AbstractType 第五类变体公共写入路径造不出——到达即实现/环境缺陷信号。` + `// issue #486 修正：换根导航**终点** live 缺席曾可到达此处（#483 (F) → E205）；自 #486 起 set 终点不做视角匹配（mutation.ts navigateLiveForSet 不读终点旧值），该入口已封闭。`
- `carrier.ts` L19：`- undefined：walk 的缺失检测先行（D4：get()===undefined 视同缺席），到不了载体判定；换根导航终点的 undefined 由 issue #486 D3(b)（navigateLiveForSet 不读终点旧值）封闭；` L37 行注同步。
- `detached-build.ts` 头注 L9-19 导出面表追加 `BuildSite` / `rootBuildSite` / `resolveBuildSite` / `childBuildSite` / `elementBuildSite`（@internal）；L58-64 rootEntries docblock、L81-84 buildValue、L134-138 buildUnion 改写。
- `materialize.ts` L25-26：「union 构造试验（D5/§4.4）：递归构造尝试、首个成功成员胜」→「声明序首个按值合法成员（issue #486；无合法成员回落首个成功 + parity 锚）」。

### 12.6 AC → 证据矩阵（#486 九条）

| # | AC | 证据 | 门 |
|---|---|---|---|
| 1 | (A)–(F) 达期望；HEAD 复现锚转绿 | K1–K12 红→绿（契约 + CASES + 维度 2）；SA6 §5 红证据 | 1/2 |
| 2 | (B)(C) 之后嵌套写 204——**登记口径 = 单操作链式**（逐操作 `applyValidatedMutation`）；**排除**批量信封 `{ops}` 兄弟 set 共享 union 边界形态（R-batch；SA8 B10） | K3/K5/K5′ 链式绿；G1/G2 零翻转（嵌套写无需新导航语义） | 1 |
| 3 | kind=target / `set([])` 载体正确（源头修复；整体 set 亦同） | K8/K9/K9′ 绿；K13/G3 零翻转；`buildUnion`/`rootEntries` 值驱动 | 1/2 |
| 4 | 既有 A-6 + 350/436/441 + AH-1…AH-5 零翻转；零 fails/skip/only/todo | 门 2（既有 40 条）、门 4、门 8 grep | 2/4/8 |
| 5 | A-6 扩容（新维度 + 清单） | §12.2/§12.3；CASES 55→69；helper P1 | 2 |
| 6 | §4.4 回写 + D9① 注释；`docs/adr/` 零 diff | §12.5；门 8 `git diff --name-only -- docs/adr` 空 | 8 |
| 7 | 0.3.1 → 0.3.2 | `package.json` L3；lockfile 零 diff | 8 |
| 8 | doc-runtime 全绿（fatal/nested-path/carrier/public-surface）；根 typecheck/test；`diff --check` | 门 3–7 | 3–7 |
| 9 | 测试纪律；零新公共 API；PR 不关闭 #483 | §12.1；门 8 `index.ts` 零 diff + public-surface 绿；门 9 | 8/9 |

---

## 13. 风险、回滚和残余问题

### 13.1 风险

| 风险 | 评估 | 缓解 |
|---|---|---|
| 维度 2 helper 对既有 40 条伪报（含 `optional` 包装误判为两树分歧） | CE8 代表集 10 条 before/after 均绿；既有 union 用例值合法成员唯一；helper 规格含值侧 `optional` 解包（§12.3 步骤 6，SA2 m1） | 红-1 阶段先在 HEAD 上跑既有 40 条维度 2（必须全绿）再改生产；**任一红 ⇒ 停止、回设计**（不放宽 helper、不改既有用例） |
| K4 连带面（materialize / replace / create / schema-replace replace-root）载体变化引发零翻转失败 | 全部 validate-then-build；差异仅在「先序成员可构造但值非法」的缺陷类 | 门 5 七套件 + 门 7 根门；**翻转时不得改锁测试，回设计**（SA8 B3） |
| 替换 set 终点视角匹配后 R-7 变体的分类漂移（无 hint 变体仍存于 `navigateLive` 循环后，phase-1 之外可达） | §9.2 论证 S6 通过即不可达（静态）；AH-2(a) 锁定 phase-1 外变体 | 门 4 AH-1…AH-5（含 AH-2(a)/(c)）+ 门 3 fatal/nested-path 零翻转；若出现翻转 ⇒ 回到被否方案 B 并升级设计 |
| `valueLegal` 成本 | **每个 union 局部** ≤2× 常数、固定 schema 下渐近同阶（不主张任意嵌套深度全局 ≤2×） | 条款 7 不变；无 benchmark 回归门（#237 Owner 2026-09-06 不扩） |
| 两树对齐假设（索引对齐、kind 对表）被手造派生物破坏 | `evaluate` 产出恒成立；手造 → E204（既有收编；⑥ scratch → E201-D） | builder 防御 throw + 门 8b B6 静态核对；SA8 S4 已对账 no-conflict |
| 批量信封阶段 C 组合后的载体重选 | **残余**（§13.3 R-batch） | 登记 follow-up；本票不加测试锁定 |

### 13.2 回滚

单变更集、单包（+ 一条设计记录 + 注释）；回滚 = revert 整个提交：生产改动限于 `detached-build.ts` / `mutation.ts` / `mutation-local.ts` 三文件 + 注释 + 版本号；无数据迁移、无持久化格式变化（已写入的错误载体存量文档见 §13.3 R-legacy）。

### 13.3 残余与 follow-up（不在本票实施；Host/Controller 在 issue 评论登记）

| # | 残余 | 说明 / 建议 |
|---|---|---|
| R-batch | **批量信封 `{ops}` 兄弟组合后的载体**：`composeBatchVerify` 在阶段 C 折迭兄弟足迹到 `proposedBoundary`，但 S7 构造位已在逐操作 prepare 中按**孤立** proposed 选定。可达示例：`U = {t:"a"; v?:YMap<{q}>} \| {t:"a"; v?:unknown; extra?:number}`，基线 `{t:'a'}`，batch `[set u.extra=1, set u.v={q:1}]`：op2 孤立 proposed 在成员 0 合法 ⇒ `v` 落 Y.Map；组合后仅成员 1 合法（叶）⇒ 逻辑值合法但载体违反值合法成员声明，后续 `set u.v.q=2` 落 R-7。顺序语义（两单操作）则落 plain。建议另票：阶段 C 组合后对 `verify.kind==='boundary'` 的 set 项**重算构造位并重建 detached 值**（或禁止 batch 内共享 union 边界的兄弟 set）。本票不登记测试（避免锁定缺陷）；**AC2 登记口径显式排除本形态**（SA8 B10；§1.2 / §12.6）；Host 按 #482 R13 在 issue 评论登记 |
| R-legacy | **存量错误载体文档**（0.3.1 及之前提交的 plain/Y.Map 错位；含 `replaceSchemaAndRoot` **keep-root 分支**（`schema-replace.ts` L222-230，仅 extract + validate、无构造）下原样保留的载体——SA8 B2）：phase-1 之外；嵌套写仍 R-7 400，修复路径 = 对该边界整体 set / replace-root（文案提示已在；D2 后整体 set 载体正确）。建议 follow-up：全量重装/迁移指引（跨仓 nomic-server e2e 同票）；Host 在 issue 评论登记（B10） |
| R-dead | `mutation.ts prepareCommit` 非根死分支（L439-478）清理 | 本票仅最小可编译修订；建议另票删除 |
| R-absent-intermediate | union 边界内**中间**容器缺席的嵌套 set（`set content.enrichment.summary`，enrichment 缺席）现为 S6 领域拒绝「中间容器缺失——不自动创建中间容器」（非 E205） | 已是正确分类；登记为 AH 外的已知语义，不改 |
| R-ctx | `CONTEXT.md` 是否登记「按值合法成员」 | 本票判定为 doc-runtime 内部构造规则（非跨模块域词），不改；SA2/SA8 如认为需登记另议 |

---

## 14. 评审修订映射

iteration 0 本节为空（round start 仅 SA6 首派，评审产物尚不存在）。**iteration 1** 评审输入：SA2 `wiki/raw/task_issue-486_sa2_review.md` §15（m1–m7 MINOR；§14 无 BLOCKER / MAJOR）+ §10/§12/§13 接受的观察 + §17 路由；SA8 `wiki/raw/task_issue-486_conflict_report.md` §8（B2 / B7 / B9 设计文本项；RB-a / RB-b 建议；B3 / B4 / B5 / B6 / B8 / B11 / B12 实现轮绑定）。**iteration 2** 评审输入：SA9 `wiki/raw/task_issue-486_sa9_standards_review.md` §3（0 BLOCKER / 1 MAJOR 为 B14 流程门，由 Controller 另派 SA8 关闭；m1–m5 MINOR）+ SA10 `wiki/raw/task_issue-486_sa10_spec_review.md` §7（0 BLOCKER / 0 MAJOR / m1–m3 MINOR）。两轮产物均**只读**；评审方已给出 Required change 的逐字口径——SA3 按其口径落实，不替换为自拟方案。

| Finding | 修订位置 | 处理结果 |
|---|---|---|
| **SA8 B2 / SA2 m3**（`schema-replace.ts:237` 误标 keep-root） | §2.4（新增 keep-root 段）、§7.5 连带面、§10 调用方矩阵（新增 keep-root 行）、§13.3 R-legacy、§6 B2 行、§0 K4/K8 | 已更正为 **replace-root（provided-root）分支**（L232-238）；明示 keep-root（L222-230）仅 extract + validate、无构造、不是连带面；其存量错误载体属 R-legacy 类 |
| **SA8 B7 / SA2 m2**（§9.2「变体随 `targetNav` 退役」失实） | §9.2 E205 表末行、E205 首行、结论行；§0 K8；§13.1 风险行；§15 OQ-12 | 已改写：(F) 可达触发点由 `navigateLiveForSet`（终点不读旧值）封闭；无 hint `resolveNode` 代码路径仍在 L481 / L547 / `childNodeOf` L701（+ L571 / `mutation.ts` L440/L465），phase-1 之外可达、AH-2(a) 锁定；合并视角 ⊇ 任一合法成员视角的不可达论证与分类均不变 |
| **SA8 B9**（R2.5 回落登记 / P1 全量 / 红-1 先证） | §12.5 R2.5 块（可检测两树分歧 → E204（`normalizeSite`）；不可检测 parity 违反 → 回落首可构造（D2，合法基线不可达）；与 #237 §7.3 L234 关系）；§12.2 P1 行 + §12.3 维度 2（P1 对既有 40 + 新 14 全部成功用例强制）；§12.4 红-1（先证既有 40 条 HEAD 维度 2 全绿）；§7.4 / §7.1 R-f | 已逐处写入；可检测形态不进回落、walker 回落失败形态如实为 E204 |
| **SA2 m1**（helper 规格漏值侧 `optional` 解包；门控 SA3） | §12.3 维度 2 步骤 6（+ 步骤 3 结构 `root` 解包） | 已增：`f.value.kind === 'optional' ? f.value.value : f.value` 后再做 kind 对齐；缺席字段由 `live.keys()` 自然跳过；§12.3 标注「门控 SA3 helper 实现」 |
| **SA2 m2**（= SA8 B7） | 同 B7 行 | 同 B7 |
| **SA2 m3**（= SA8 B2） | 同 B2 行 | 同 B2 |
| **SA2 m4**（walker 回落失败形态 / `resolveBuildSite` 起点归一化 / R2.5） | §7.3「入口归一化与 `proposed` 随段下钻」段（入口先 `normalizeSite`，`relPath=[]` 亦然；array-legacy `.element` 依赖此）；§7.6 array-legacy 行；§7.4 walker 回落 bullet；§7.1 R-f；§12.5 R2.5；附 A | 采「如实陈述」路线（B8 绑定 walker 取成员 0，不改回落规则）：失败形态 = `DerivedInvariantError` → E204（两树分歧类，P1 不可达）；「不以 E204 处理」限定于 builder 回落分支；被否替代「首个声明下一段的成员」已登记 |
| **SA2 m5**（§7.7「最后一步 on a map」措辞） | §7.7 被否方案 A 段 | 已改为「`targetNav` 在 **union 位（i=0）** 的带 hint `resolveNode(union, …, ['a','q'])`」；注明 `resolveNode` 对非 union 节点直接返回、`admitsPath` 仅在 `probeUnion` 内调用；实质论证不变 |
| **SA2 m6 / SA8 RB-b**（⑥ scratch 收编缺失） | §7.3 规则 2（四入口收编齐全）；§9.2 E204 表（新增「收编通道」行）；§8.3 S7b 行；§13.1 | 已补：⑥ scratch → **E201 变体 D**（`install-verify.ts:127-131` 既有通道，post-commit）；real 侧 ② 先于 ⑥ 构造，同一 derived 必先在 ② 抛 |
| **SA2 m7**（结构 `root` 未入规格） | §7.3 规则 2；§12.3 步骤 3；§8.1；§11 ALLOW | 已补：`normalizeSite` 对结构侧 `root` 取 `.node`（两侧同步）后再入 kind 对表（镜像 HEAD L97-98 / L647）；手造专属 |
| SA2 §10 观察：§7.8 `derived.values['ROOT']!` 与 builder 守卫不同款 | §7.3（新增 @internal `rootBuildSite(derived)`，唯一 ROOT 别名守卫）；§7.8；§8.1；§11 ALLOW；附 A | 已采：`prepareCommit` 死分支经 `rootBuildSite` 取起点位——与 builder **同款**守卫、无 `!` 断言；附带效果 `mutation.ts` 全文件零 `derived.values` 读取（B4 核对面更干净）。属 K2 @internal 集合内的实现细节，不改任何决策面 |
| SA2 §13 观察：红-1 升级路径未写明 | §12.4 红-1；§13.1 风险行 | 已写明：既有 40 条维度 2 任一红 ⇒ 停止、不改生产、回设计；不放宽 helper、不改既有用例 |
| SA2 §12 观察：DENY 补 `domains/**` | §11 DENY | 已补（`domains/vfs3-assets/**` 实存；零 VFSL 触碰） |
| SA8 RB-a：门 8 零 diff 集补集 + untracked 同集 | §12.4 门 8 | 已补 `docs/vfsl docs/protocols docs/integration packages/doc-runtime/src/fatal.ts`（并与 B11 集合对齐：`domains`、`replace.ts`、`create-initial-document.ts`、`schema-replace.ts`）+ `git status --short --untracked-files=all -- Z` |
| SA8 B10：AC2 登记限定单操作链式、排除批量形态 | §1.2 目标 2；§4 AC2 行；§12.6 AC2 行；§13.3 R-batch | 已写明 |
| SA8 B3（连带面仅载体；翻转不得改锁） | §6；§7.5；§12.4 门 5；§13.1 | 已折入 |
| SA8 B4 / B5 / B6 / B8（实现轮核对） | §12.4 门 8b（①–④，含 HEAD 基线 grep 口径）；§6 | 已折入为 SA4 静态核对清单 |
| SA8 B11 / B12（零 diff 集 / 版本） | §12.4 门 8；§6；§11 | 已折入 |
| SA8 B1（D6 回写目标；PR #485 指针修正 Host 非阻塞） | §12.5；§12.4 门 9；§6；§11 DENY | 已折入 |
| **SA4-m3**（实现顺序注记：结构形态前置判定先于 `normalizeSite`） | §7.5 实现段注记；`wiki/raw/task_doc-runtime-materialize-root_design.md` R2.5 块同句 | 已写入：`rootEntries` 对非 map/union 结构形态（`resolve` + 结构 `root` 解包后判定，R2-M1）走**既有裸 `throw`**（`materialize`/`replace` → E200；`schema-replace` 收编 → E206），先于 `normalizeSite` 双树对表；合法形态（map/union）行为零变化（文档-only，零决策变化） |
| **SA9-m1**（`navigateLiveForSet` 返回契约文档滞后） | §7.7 伪代码 + 段后说明；附 A `navigateLiveForSet` 注释 | 改为交付契约：`const step = navigateSteps(…, false); return { node: step.node }`；明示 `live` 为末步**未推进**的父位载体、故意不返回。文档-only，零决策面改动 |
| **SA9-m2**（`(plain, union)` 实际被接受 vs docblock/设计闭集） | `packages/doc-runtime/src/detached-build.ts` `normalizeSite`（取「收窄」低风险方案；设计闭集文本不变） | union 折叠收窄为 `structure.kind === 'leaf'`；`(plain,union)` 落入既有 `DerivedInvariantError`（`evaluate` 不可达、仅手造派生物）；合法派生行为逐字不变 |
| **SA9-m3**（回落循环 `continue` 跳过缺席成员） | `detached-build.ts` `buildUnion` / `rootEntries` 回落循环 | 删除 `continue`，统一经 `memberSite`（成员位缺席 → `DerivedInvariantError` 哨兵，不再退化为非哨兵 `TypeError` 或被其它成员接受） |
| **SA9-m4**（头注「六个调用方零 diff」过宽） | `detached-build.ts` `buildTopEntries` 头注 | 改为「六个调用表达式逐字不变；调用方文件的允许注释/导航改动不改任一调用表达式」 |
| **SA9-m5**（§4.3 伪代码与行注不一致） | materialize-root 设计 §4.3 `rootEntries` 段 | 标记为历史回落语义 + 前向指针 §4.4/R2.5；行注改回「回落分支：首个构造成功成员胜」 |
| **SA10-m1 / m2**（契约辅助断言缺口） | 测试文件 `issue-486-union-payload-driven-contract.test.ts`（设计 §12.2 口径不变） | 共同助手逐案显式 proposed + oracle 期望；P2 path 收紧为完整 payload 前缀（允许 payload 内后代） |
| **SA10-m3**（成本全局 ≤2× 措辞过度） | 本设计 §0 / §7.9 / §13.1 / §14；materialize-root 设计 §4.4 成本段 + R2.5 行 | 收窄为「**每个 union 局部**、固定 schema 下渐近同阶；不主张任意嵌套深度全局 ≤2×」。文档-only |
| Owner 评论 | §4 | **#486 comments = 0、#483 comments = 0（本修订轮 dispatch 明示）⇒ 无可映射的 Owner 评论反馈**；本轮全部 finding 来自 SA 产物 |

---

## 15. SA6 §15 开放点裁决（OQ-1…OQ-15）

| # | 开放点 | 裁决 | 理由 / 依据 | 落位 |
|---|---|---|---|---|
| OQ-1 | 值合法性 seam | **公共 `applyMutationAtBoundary` 合成边界 set** | `validateSubtree` 未导出且 `exports` 仅 `.`；relPath=[] 时 base 不读、kind 不消费；与 S6 同解释器 ⇒ parity 构造性 | §7.2 |
| OQ-2 | ValueSchema 线程化 | **@internal `BuildSite`**；`buildDetachedValue` 第 2 参必填 `BuildSite`；`buildTopEntries` 内部线程化；walker `resolveBuildSite` 以 `plan.node` + `proposedBoundary` 双树伴走 | 不按路径猜测；零公共 API；#88 单源纪律 | §7.3/§7.6 |
| OQ-3 | D3(a)/(c) 边界；`navigateLive` 单逻辑根如何服务两段 | **导航与构造节点解耦**：`navigateLive` 行为逐字不变；新增 `navigateLiveForSet`（末步不视角匹配、不读旧值）替换 union-set 的 `targetNav`；构造节点由 `resolveBuildSite` 独立产出 | AH-2(c) 证明终点可容许性核不可删；R-6/R-7/R-14 文案与 path 零 diff | §7.7 |
| OQ-4 | `rootEntries` 是否在 D2 范围 | **纳入** | D2「在 union 节点上的全部构造」+ AC3 字面 + (E3) HEAD 红；连带面为可观察载体变化（逻辑不变），门 5 覆盖；SA8 S2 裁决 implements-existing-decision（在范围内）；keep-root 分支非连带面（B2） | §7.5/§16 |
| OQ-5 | D3(b) 短路的父位字段节点来源 | **proposed 值合法成员**（与 D3(a) 同一 walker）；无独立短路分支（终点不读 live ⇒ 缺席无害） | D1 原则；K14 锚定同 kind 双成员形态 | §7.6/§12.2 K14 |
| OQ-6 | 值合法成员构造失败 | **直接返回该成员构造 issue，不跨成员重试** | materialize 记录 §4.4 第 2 点「绝不 fallback 到最接近的其他成员」；重试会复活宽容选错载体且违反 D4；parity 下正常不可达（`unknown` 位 Date 等仍 F5 响亮拒绝） | §7.4/§9.1 |
| OQ-7 | D6「§4.4」文件/行 | **`task_doc-runtime-materialize-root_design.md` §4.4 + 决策总表 L46 + §4.3 L413 + R2.5 回写块**；源注释 `extract.ts:436-442`、`carrier.ts:18-19/37`、`detached-build.ts` 头注、`materialize.ts:25-26` | 基线指针笔误（extract 记录 §4.4 = ref 解析）；按内容唯一命中；SA8 S1 裁决 no-conflict（PR #485 指针修正为 Host 非阻塞登记，B1） | §12.5/§16 |
| OQ-8 | A-6 扩容用例数/组织 | **`CASES` +14**（SA6 11 条 + E3 + C1′ + OQ-5 族），维度 2 对全部成功用例启用；链式/负控/绿锁/P2 进契约文件；SA3 记录最终计数（A-6 55→69；根 6084→+契约 ≈25 +14） | 基线 §3 全覆盖；CE8 + 既有 40 条 HEAD 维度 2 全绿 | §12.2/§12.4 |
| OQ-9 | D4 seed/payload 配对 | 固定 seed `{u:{kind:'b'}}` + `set u.v={q:1}`；`expectValidBaseline` 强制 | 探针早期误配实证 | §12.2 K11/K12 |
| OQ-10 | (A) 成员顺序是否固定 | **按 #483 正文固定（b 前 a 后），不互换、不加反向序锚** | 反向序 HEAD 已绿且 N2 已覆盖「叶合法成员落 plain」 | §12.2 |
| OQ-11 | P1 oracle 可执行形态 | **接受 `applyMutationAtBoundary` 合成边界 set 作 helper 的 `valueLegal`**（公共 vfsl API，非 mock 被测对象） | 与实现同一解释器 ⇒ 零漂移；测试内自写值判别有漂移风险 | §12.3 |
| OQ-12 | E204/E205 触达集 | **(F) E205 可达触发点封闭；E204 新增仅手造专属 builder 防御 throw（⑥ scratch 既有收编 = E201-D）；无 hint 终点变体保留于 `navigateLive` 循环后、对 S6 通过输入不可达（phase-1 之外可达，AH-2(a)）** | §9.2 对账表；SA8 S4 no-conflict（B6/B7） | §9.2/§16 |
| OQ-13 | 根门噪声 | **接受 SA6 建议**：定向运行登记「同命令 base 同 4 条 `ws-replication-issue421-edge-factory-api.test-d.ts:94/115/305/343` TypeCheckError」；终判以门 6/7 根命令为准 | 噪声在 base 同款且文件零触碰 | §12.4 门 3 |
| OQ-14 | 维度 2 范围 | **整 ROOT**（A-6 fixture 小；合法基线） | 覆盖最强；A-2/A-7 损坏面不在 CASES | §12.3 |
| OQ-15 | (C2′) 2 成员形态 | **纳入**：C1′ 单 mutation 入 `CASES`；链式 K5′ 入契约文件 | 预存在 R-11 家族同源同修，防止仅 ≥3 成员生效 | §12.2 |

---

## 16. 是否需要设计后 ADR 冲突复查

**iteration 0：是（`requiresConflictRecheck = true`）→ 已执行。** SA8 冲突门禁对 iteration 0 裁决 **`clear`**（`wiki/raw/task_issue-486_conflict_report.md` §9：0 hard-conflict / 0 evolution-required / 0 新 override；17 个对照项 = 5 个裁决面 + 12 个规范链项全部 no-conflict / implements-existing-decision）。五个残余裁决面的裁决结果如下（基线不改；若门禁判定需改基线，须回父 PR #485，本流水线不推送——本轮无此需要）：

| # | 裁决面 | SA8 裁决（iteration 0） | 本轮处置 |
|---|---|---|---|
| 1 | **OQ-7 D6 文件指针**：基线写「提取设计记录 §4.4」，设计回写 materialize 设计记录 §4.4 | **no-conflict**（S1）：内容唯一命中、非静默；不须回父 PR；PR #485 指针修正为 Host 非阻塞登记（B1） | 不变；门 9 登记 |
| 2 | **OQ-4 范围解释 + 连带面**：`rootEntries` 纳入 D2「全部构造」；公共入口可观察载体变化（逻辑值不变） | **implements-existing-decision**（S2）：条款 1/2 兑现、在范围内；keep-root 标签须更正（B2） | B2 已落实（§2.4 / §7.5 / §10）；B3 折入门 5 |
| 3 | **#482 R9 让渡**：S7 构造位与 builder 消费 `derived.values`；导航位仍只读结构树 | **implements-existing-decision**（S3）：「本票授权、非 #482 回归」；B4/B5 实现轮核对 | B4/B5 折入门 8b；`mutation.ts` 全文件零 `derived.values` |
| 4 | **#482 R5/R17/R18 对账**：新增 builder 两树分歧 throw 点；`navOrReject` 第四调用点换函数；(F) E205 可达触发点封闭 | **no-conflict**（S4）：E204 可达触达集不扩张、R-7 保留、E205 只收窄；§9.2 措辞须修正（B7）；B6 实现轮核对 | B7 已落实（§9.2）；B6 折入门 8b；⑥ 收编补全（RB-b） |
| 5 | **D2 回落「不以 E204 处理」vs fail-loud 惯例** | **no-conflict**（S5）：owner 裁决为权威（基线 D2）；无 ADR 条款要求该状态 E204；可检测两树分歧形态仍 E204（L234 类零变化）；无需 ADR 注记（D5）；B8/B9 | B8 钉死、B9 登记已落实（§7.4 / §12.5 / P1 / 红-1）；walker 回落失败形态如实为 E204 |

**iteration 1（本轮）：`requiresConflictRecheck = false`。** 理由：本轮为**纯文档原位修订**——逐条落实 SA2 m1–m7 与 SA8 B2/B7/B9 及两者接受的观察，内容为①事实标签更正（keep-root / replace-root）、②对账措辞与源码一致（无 hint 变体保留、⑥ E201-D 收编）、③规格完备化（`optional` 解包、结构 `root` 解包、`resolveBuildSite` 起点归一化）、④登记文本补全（R2.5 回落登记、AC2 单操作链式、DENY / 零 diff 集、门 8b）。**零公共 API / wire / schema / 持久化 / 状态机语义变化；零 ADR 冻结面触碰；零既有决策修订；零新生命周期所有权或失败语义。** 唯一新增符号 `rootBuildSite` 是 K2 @internal 集合内对「§7.8 与 builder 同款守卫」观察的实现细节（§14），不改任何接口、通道或分类。SA8 对**实现轮**的复核要求（其 §10 `requiresConflictRecheck: true`，对象 = 实际 diff：B3/B4/B5/B6/B8/B11/B12）不属于设计轮决策面，已全部折入 §12.4 门 8 / 8b 供 SA3 执行、SA4 核对。

---

## 附 A — 实现速查（SA3 直接可用的符号与行锚）

```ts
// detached-build.ts（@internal 新增/变更；不经 index.ts）
export type BuildSite = { node: StructureNode; valueNode: ValueSchema };
export function buildDetachedValue(derived: DerivedSchema, site: BuildSite, value: unknown, path: Path): BuildResult;
export function rootBuildSite(derived: DerivedSchema): BuildSite;            // {node: rootStructureNode(derived), valueNode: derived.values['ROOT']}；缺别名 → DerivedInvariantError（唯一守卫）
export function resolveBuildSite(derived: DerivedSchema, site: BuildSite, relPath: Path, proposed: unknown): BuildSite; // 入口先 normalizeSite（含 relPath=[]）
export function childBuildSite(site: BuildSite, key: string): BuildSite;
export function elementBuildSite(site: BuildSite): BuildSite;
// 私有：normalizeSite(derived, site)（结构 root → .node 两侧同步；ref 两侧解析；kind 对表；union 成员数核）/
//       resolveValueRef(derived) / pickUnionMember(derived, members, v): number|undefined /
//       valueLegal(derived, member, v): boolean  (= applyMutationAtBoundary(derived, {prefix:[],relPath:[],node:member,kind:'union'}, undefined, {op:'set',value:v}).ok)
//       walker 回落（pickUnionMember === undefined）= 成员 0；失败形态 DerivedInvariantError → E204（P1 不可达）

// mutation.ts（@internal 新增；navigateLive 行为不变；全文件零 derived.values 读取）
// navigateLiveForSet 仅返回终段结构节点 `{ node: step.node }`（readTerminal=false 的末步未推进 `live` 不返回）
export function navigateLiveForSet(rootMap: Y.Map<unknown>, rootNode: StructureNode, logicalRoot: unknown, path: Path, resolve: Resolver): { node: StructureNode };
// prepareCommit 死分支（L454/L476）：const site = resolveBuildSite(derived, rootBuildSite(derived), mutation.path, proposed);

// mutation-local.ts（七处构造点）
//  target:        buildDetachedValue(derived, { node: descendStructureNode(derived, mutation.path), valueNode: plan.node }, mutation.value, mutation.path)
//  record/parent: buildDetachedValue(derived, childBuildSite({ node: resolvedBoundary, valueNode: plan.node }, key), mutation.value, mutation.path)
//  array fast:    buildDetachedValue(derived, elementBuildSite({ node: resolvedBoundary, valueNode: plan.node }), values[i], [...mutation.path, index+i])
//  array legacy:  const site = resolveBuildSite(derived, { node: boundaryNode, valueNode: plan.node }, [], applied.proposedBoundary);
//                 … resolve(site.node).kind === 'array' 核（E204 文案不变）… elementBuildSite(site)
//  union array-*: const site = resolveBuildSite(derived, { node: boundaryNode, valueNode: plan.node }, plan.relPath, applied.proposedBoundary); elementBuildSite(site)
//  union set:     navOrReject(plan.prefix, () => navigateLiveForSet(rootLive, boundaryNode, boundaryLogical, plan.relPath, resolve));  // 仅可容许性核
//                 const site = resolveBuildSite(derived, { node: boundaryNode, valueNode: plan.node }, plan.relPath, applied.proposedBoundary);
//                 buildDetachedValue(derived, site, mutation.value, mutation.path)
```

环境例外（每个 pnpm 调用）：`PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`（`devEngines.packageManager=pnpm@10.28.2`；系统 pnpm v11.28.5 被 corepack 拒绝；仓外 wrapper；无仓级 shim、无 `package.json` 引擎改动）。
