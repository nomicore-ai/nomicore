# #483 设计基座：doc-runtime union 路径构造节点改由 payload 值驱动

状态：**owner 裁决基线**（2026-12-01）。本文件是 `spec/483-doc-runtime-payload-driven-union-build` 集成分支的设计起点。SA1 在同支产出完整设计（`task_issue-483_sa1_design.md`），**不得与本基线矛盾**；若 SA1 发现基线需修订，先回本 PR 改基线、再实现。

- 源报告：#483（bug report，**不改动**；正文 (A)–(F)、RA3 两极性为证据层）
- 前置：#482 / PR #484（`@nomicore/doc-runtime` 0.3.1；其设计 artifact §10.2 R-8/R-11/R-15 登记了本票的预存在缺口）
- 规范权威：ADR-0007 issue #237 修订节（尤其条款 4(iii)、条款 6）；ADR-0003 §3；ADR-0033/0034（union 容器留在 legacy 全量边界路径）
- 历史证据（非规范）：`wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` §4.4（`buildUnion` 构造试验）、`wiki/raw/task_issue-482_design.md` §10

## 1. 定性

**根因家族**：union 穿越路径上，detached 构造所用的结构节点**不是由 payload 值决定**，而由旧 live 值视角 / 声明序首可构造决定。两处独立缺陷、一个共同原则缺口：

| 缺陷 | 位置 | 机理 | 违反 |
|---|---|---|---|
| **S7 终段 / 元素 / 目标位节点取自导航选中成员** | `mutation.ts` `navigateLive` → 终点 `resolveNode`（`matchesView` 按**旧值**视角匹配，R-6 `admitsPath` 偏好）；`mutation-local.ts` S7 以该节点 `buildDetachedValue` | 结构树 leaf / plain 对任意 JSON 宽容，纯结构判据分不开「同键异载体」成员；set 目标位读旧视角 | ADR-0007 #237 条款 4(iii)「set 的目标位旧值不被读取——set 是整值替换」 |
| **`buildUnion` 首个构造成功成员胜** | `detached-build.ts` `buildUnion`（doc-runtime，**非 vfsl**）；`buildDetachedValue` 在 union 节点（`buildValue` case `'union'`）与 `buildTopEntries`（`set([])`）均经它 | 「无软拒概念——必填性是值域概念归①校验」，成员 x（`v: string` leaf）对 `{kind:'y', v:{q:1}}` 构造成功 → x 胜 → `v` 落成 plain | ADR-0007「构造正确的 detached Yjs 值」；`materializeRoot`「先 validate 再构造」下按非合法成员载体构造 |
| **live 缺席极性** | S7 目标位 `navigateLive` 末步 `live === undefined` → 终点 `resolveNode(union, undefined)` → `carrierCompatible(map, undefined) === true` 放行 → `walk(member, undefined)` → `carrierOf(undefined) === null` → 非哨兵 `Error` → E205 | 目标位缺席 ⇒ 无成员可按视角选中，终点解析未回落 payload 驱动 | 合法写被以「内部错误」拒绝；`carrierMismatchIssue` D9① 注释「undefined 被 D4 先行拦截」对换根导航终点不成立 |

与 #482 的关系：#482 修 S5 提取（快照有损），根因无关、修法不重叠。#482 R-6 `admitsPath` 使 (C)（≥3 重叠成员）从 HEAD 的 E204 零写入 fatal 变为按首容许成员（leaf）构造的**错误载体提交**（R16 新入口）；(B) 的后续嵌套写从 E204 变为 R-7 领域拒绝 400。本票**不含** #482 已加固的 R-6/R-7/R-12/R-13/R-14 的语义变更。

**重要推论**：#483 登记的「绕开 = 对边界整体 set」对 (B)/(E) **不成立**——`set([])` 走 `buildTopEntries` → ROOT union → `buildUnion` → 同样首可构造；kind=target 在 union 节点亦经 `buildUnion`。不修 `buildUnion`，绕开路径本身也是坏的。

## 2. 裁决（owner 已确认）

**D1 值驱动原则。** detached 构造所用的结构节点由 **payload（S6 已算出的 proposed 边界值）** 决定；旧 live 值视角只用于**导航**（定位写入位），不用于**选择构造节点**。

**D2 R-1：`buildUnion` 成员选择 = 首个按值合法成员（声明序）。**
- 值合法性用值树判定（vfsl validate 家族，`derived.values`）；doc-runtime S6 已消费该家族，非新依赖。
- **找不到按值合法成员** → 回落**首个可构造**（保旧）+ **parity 锚**（测试锚定 invariant：① `validateLogicalSnapshot` 通过 ⇒ `buildUnion` 必有按值合法成员）。不以 E204 处理——S6/`buildUnion` 值树对齐一旦有隐差即 503 的代价过高。
- 判别式（`node.discriminator`）零读取，与提取侧 INV-4 同纪律。
- 覆盖：(B)(E)、`set([])` 与 kind=target 在 union 节点上的全部构造。递归：被选成员内部的嵌套 union 同样经 `buildValue` → `buildUnion` 值驱动。

**D3 R-2：S7 终段 / 元素 / 目标位节点由 proposed 值驱动。**
- (a) **set 目标位 / 终段字段 / 数组元素**的节点 = 对 **proposed 边界值**按值合法成员的对应字段 / 元素节点；**不读旧视角**（兑现条款 4(iii)）。
- (b) **live 缺席短路**：目标位 `live === undefined` 时不进入视角匹配，直接以父位字段声明的节点 `buildDetachedValue`（该节点为 union 则走 D2 的 `buildUnion` 值驱动）——与 kind=target 路径对称。
- (c) **导航位（非终段的 union 穿越位）保持** #482 R-6/R-7 语义（`admitsPath` 偏好 + `UnionViewMismatchError` 领域拒绝）；R-6 的「首个容许成员」仅用于定位写入位，**不再决定终段构造节点**。
- 覆盖：(A)(C)(D)(F)。(B)(C) 的后续嵌套写随之从 R-7 400 恢复为 204。

**D4 tie-break。** 按值合法成员不唯一（重叠成员对同一 payload 都合法但载体不同）→ 取**声明序首个**。与 `buildUnion` 既有声明序（INV-8）、ADR-0003「平局按声明序」一致。此时任一合法成员的载体皆可辩护——缺陷只在选到**不合法**成员。

**D5 ADR：零修订。** 权威链 = ADR-0007 #237 条款 4(iii)（本票恢复合规）+「构造正确的 detached Yjs 值」+ `materializeRoot` validate-then-build；ADR-0003 不触碰；ADR-0033/0034 明文 union 容器留 legacy 路径，本票不扩快 path。ADR-0007 **不加**修订注记（与 #482 同一裁量：无明文契约变化）。

**D6 文档回写。** 提取设计记录 **§4.4**（`buildUnion` 构造试验 D5「首个成功成员胜」）→ 按值合法 + parity 回落；`carrierMismatchIssue` D9① 注释修正（undefined 对换根导航终点可达，由 D3(b) 短路而非 D4 拦截）。

## 3. A-6 行为等价矩阵扩容（独立；SA6 设计方法）

- **既有维度保持**：合法基线上增量判定 ≡ 完整 proposed ROOT 全量校验（28 场景 + issue-350/436/441 + #482 锚 AH-1…AH-5 零翻转）。
- **成功面新增维度**：最终状态 ≡ proposed ∧ **载体拓扑符合按值合法成员**。断言方法由 SA6 定（候选：按值合法成员的结构树走 live 无载体错位 / 定点 `instanceof Y.Map|Y.Array|plain`）；A-6 此前只比逻辑值，这是新维度。
- **场景清单**（每条 ≥1 用例）：
  - (A)(B)(C)(D)(E)(F) 各自期望（见 #483 正文）；
  - (B)(C) 之后的嵌套写（`set ….v.q = 2` / `set content.v.q = 2`）→ 204；
  - (D) 同视角两形态：live `[]` 与 `[{}]`；
  - kind=target 与 `set([])` 在同键异载体 union 上的构造（绕开路径自身修复）；
  - (F) 恰 1 update、读回深等；
  - D4 重叠成员 tie-break（声明序）；
  - D2 parity 锚（① 通过 ⇒ 必有按值合法成员；回落分支不可达于合法基线）。

## 4. 验收标准（票面 AC 的来源）

- [ ] (A)–(F) 全部达到 #483 正文「期望」列；HEAD 复现锚转绿。
- [ ] (B)(C) 之后的嵌套写 204（#482 后为 R-7 400、HEAD 为 E204）。
- [ ] kind=target / `set([])` 在同键异载体 union 上载体正确（`buildUnion` 源头修复）。
- [ ] 既有 A-6 全矩阵 + issue-350/436/441 + #482 锚零翻转；零 `it.fails` / skip / only。
- [ ] D4 tie-break 用例、D2 parity 锚落地。
- [ ] 设计记录 §4.4 回写 + `carrierMismatchIssue` D9① 注释修正；`docs/adr/` 零 diff。
- [ ] `@nomicore/doc-runtime` 0.3.1 → 0.3.2（patch；仓内消费方均 `workspace:*`，无需重 pin）。
- [ ] doc-runtime 测试全绿（含 fatal、nested-path、carrier、public-surface guards）；根 `pnpm typecheck` 与 `pnpm test` 全绿；`git diff --check` 干净。

## 5. 不在票内

- #482 已加固的 R-6/R-7/R-12/R-13/R-14 语义变更（D3(c) 仅保持）。
- 未被任何成员声明的键不进快照（D4 既有口径，pre-existing）。
- 跨仓：nomic-server Hub 级 e2e 翻转与依赖链升级。
