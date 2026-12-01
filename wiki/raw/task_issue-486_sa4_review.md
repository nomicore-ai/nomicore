# SA4 实现后红队审查 — issue #486（bug）：doc-runtime union 构造节点改由 payload 值驱动

> dispatch `sa-3671c0bc-7c5b-42a1-81e0-431122c8efa8`（role `mabf-sa4`，phase `implementation-review`，iteration 0）。
> Worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`。
> 被审对象 = **工作树未提交变更集**（`git diff` 9 个 tracked + 2 个 untracked 测试文件），非 HEAD。
> 纯静态审查：零修改、零测试运行、零服务/后台进程；pnpm 未被本 SA4 调用（门证据以 SA3 留存的 `/tmp/sa3-gate*.log` 日志逐项核对）。
> **Issue #486 comments = 0、#483 comments = 0**（SA6 §2 / 设计 §4 / SA8 / SA3 报告四方实读一致；本 dispatch 亦明示零评论）⇒ **不存在可映射的 Owner 评论反馈**；Owner 输入仅两处：① #486 正文 AC 九条（简报 L36-44）；② owner 裁决基线 `task_issue-483_design_baseline.md` D1–D6 + §3 清单。

---

## 1. Reviewed inputs

| 输入 | 状态 | 用途 |
|---|---|---|
| `wiki/raw/task_issue-486.md` | 读 | 任务简报 + AC 九条 |
| `wiki/raw/task_issue-486_design.md`（iteration 1，787 行） | 读 | 唯一实现依据：K1–K9 / §7 / §9.2 / §11 ALLOW·DENY / §12.2–§12.5 / 附 A |
| `wiki/raw/task_issue-486_sa6_contract.md` | 读 | 红灯契约 §5 / §6 / §12.2（K/N/G/P）/ §12.3 维度 2 规格 |
| `wiki/raw/task_issue-486_sa2_review.md` | 读 | m1–m7（MINOR）与 §17 路由（SA4 核对项 B4/B5/B6/B11） |
| `wiki/raw/task_issue-486_relevant_decisions.md` + `_conflict_report.md` | 读 | SA8 `clear`；实现轮绑定 B1–B12 / RB-a / RB-b |
| `wiki/raw/task_issue-486_sa3_impl.md` | 读 | SA3 实现报告（§3 变更清单 / §6 门证据 / §8 偏差 D-1…D-5） |
| 源码（工作树 + HEAD 对照） | 读 | `detached-build.ts` / `mutation.ts` / `mutation-local.ts` / `extract.ts` / `carrier.ts` / `materialize.ts` / `resolve.ts` / `schema-replace.ts` / vfsl `evaluate.ts`·`validate.ts`·`validate-patch.ts`·`resolve.ts` |
| 测试（工作树） | 读 | `issue-486-union-payload-driven-contract.test.ts`（新）/ `issue-486-carrier-topology-helper.ts`（新）/ `issue-237-path-localized-validation-red.test.ts`（diff）/ `runtime-replace-schema-sa7-dynamic.test.ts:640-699`（δ 锁，只读） |
| 门日志 `/tmp/sa3-gate{0,1,2,3,45,4,5,6,7,8}*.log` | 读 | 红/绿/base 等价/根门数字核对 |
| 缺失 | — | 无（`_sa4_review.md` 为本产物；无既有 SA4 产物需原位更新） |

---

## 2. Verdict

**`approve`** — 0 BLOCKER / 0 MAJOR / 6 MINOR（全部不阻断，见 §12 与 §10）。`requiresConflictRecheck = false`（实现未引入任何新 ADR 冲突面；唯一登记偏差 D-1 保持既有通道，零决策面变化）。

---

## 3. 上游要求落实

| Requirement or finding | Implementation evidence | Assessment |
|---|---|---|
| AC1 (A)–(F) 转绿 | 契约 K1–K12/K14 红→绿（`/tmp/sa3-gate1-red-contract.log` 15 failed → `gate1-green-final.log` 25 passed）；A-6 +14 中 13 条 HEAD 红（`gate2-red-a6.log` 13 failed / 56 passed）→ 69 passed | ✅ |
| AC2 (B)(C) 后嵌套写 → 204（仓内口径） | K3/K5/K5′ 链式（`applyAndExpectSuccess` 两次：`ok:true` + 1 update + read-back + topology）；G1/G2 绿锁；登记口径限定单操作链式（R-batch 排除，SA3 §7 / 设计 §13.3） | ✅ |
| AC3 kind=target / `set([])` / ROOT union 载体正确 | `case 'target'` 走 `buildDetachedValue({node, valueNode: plan.node})`（mutation-local L302）→ `buildUnion` 值驱动；`set([])` 经 `buildTopEntries`→`mapEntries`→`buildUnion`；ROOT union 经 `rootEntries` 值驱动（detached-build L154）；K8/K9/K9′/K13 绿 | ✅ |
| AC4 零翻转 + 零 fails/skip/only/todo | 锁测试文件零 diff（`git status -- packages/doc-runtime/test/` 仅 A-6 + 两新文件）；grep 空；门 4（13 files/162）+ 门 5（7 files/136）绿且无锁修改 | ✅ |
| AC5 A-6 扩容 + 维度 2 + P1/P2 | `CASES` +14（与设计 §12.3 清单逐条对应）；成功分支 `expectCarrierTopology(derived, doc, mirrored.value)`（A-6 L647-649）；helper 内 P1 `legal.length > 0`（helper L209-212）；契约 P2 | ✅ |
| AC6 §4.4 回写 + D9① 注释 + `docs/adr/` 零 diff | 设计记录 D5 行 / §4.3 L413 / §4.4 / 文末 R2.5 块；`extract.ts` L439-443、`carrier.ts` L20/L38-40、`materialize.ts` L25-27 仅注释；`docs/adr` 空 | ✅ |
| AC7 0.3.1 → 0.3.2 | `package.json` 恰一行；lockfile 零 diff；消费方三处 `workspace:*` | ✅ |
| AC8 全绿 + `diff --check` | 门 3（44 files/994，噪声 base 同款）/ 门 6（无 `error TS`）/ 门 7（496 files/6123，`Type Errors no errors`，无 ELIFECYCLE）；`git diff --check` exit 0（本 SA4 复核） | ✅ |
| AC9 测试纪律 + 零新公共 API | `index.ts` 零 diff（grep 无 `BuildSite`/`resolveBuildSite`/`navigateLiveForSet`…）；新测试零 `vi.mock`、零 `readFileSync`、零源码字符串断言；契约仅 `toMatch` issue message（公共结果面，设计 §12.1 允许） | ✅ |
| 基线 D1 值驱动 | `resolveBuildSite` 以 `applied.proposedBoundary` 选成员；导航结果仅用于写入位（mutation-local L612-623） | ✅ |
| 基线 D2 `buildUnion` + parity 回落 + 判别式零读 | detached-build L240-258；`grep discriminator detached-build.ts` 空 | ✅ |
| 基线 D3 (a)(b)(c) | (a) 七处构造点改 `BuildSite`；(b) `navigateLiveForSet` 终点不读旧值；(c) `matchesView`/`probeUnion`/`admitsPath`/`resolveNode`/`carrierCompatible`/`childNodeOf` 零 diff | ✅ |
| 基线 D4 声明序首个 | `pickUnionMember` 唯一实现（L398-405），builder / walker / helper 三处共用同口径 | ✅ |
| 基线 D5 / D6 | `docs/**`、`CONTEXT.md` 零 diff / 回写目标 = materialize-root 记录（OQ-7 钉死） | ✅ |
| SA2 m1–m7 | m1 helper `unwrapOptional`（L135-137）+ builder `valueChildOf`（L327-334）/ `normalizeSite` L349-350；m2 无 hint 变体保留（mutation.ts L606-607 仅 `readTerminal` 分支）；m3 `schema-replace.ts` 零 diff；m4 入口 `resolveUnionSite`（L454）+ walker `i ?? 0`（L432）；m5 终步仍执行带 hint `resolveNode` 与 `childNodeOf`（L577/L591/L600）；m6 `install-verify.ts` 零 diff；m7 结构 `root` 解包（L146-147 / L345-346） | ✅ |
| SA8 B1–B12 / RB-a / RB-b | 见 §4 逐条裁定 | ✅ |
| Owner 评论 | **零评论**（见文首） | 无可映射项 |

---

## 4. 设计落实审查

| Design decision | Implementation location | Assessment | Finding |
|---|---|---|---|
| **K1** 值合法性 seam = 公共 `applyMutationAtBoundary` 合成边界 set（`prefix:[] relPath:[] node:member kind:'union'` + `undefined` base + `{op:'set',value}`） | `detached-build.ts:410-417 valueLegal`；helper `valueLegal` 同口径（helper L91-98）。vfsl 侧核实：`validate-patch.ts` set 分支 `relPath.length===0 ⇒ proposed = mutation.value`、`boundaryBase` 不读、`plan.kind` 不消费 → `validateBoundary → validateSubtree(derived.values, plan.node, …)`；`validateValue` 入口 `resolveValues` 解 ref（`validate.ts:558`）⇒ ref 成员直接可用 | ✅ 语义恰为成员值 schema 子树校验；与 S6 同一解释器 ⇒ parity 构造性成立 | — |
| **K2** `BuildSite {node, valueNode}` 线程化；`buildDetachedValue` 第 2 参必填；`rootBuildSite` 唯一 ROOT 别名守卫；`buildTopEntries` 签名不变 | L65 类型；L99-106 `rootBuildSite`（`derived.structure.kind!=='root'` → 既有裸 `Error` 文案；`values['ROOT']` 缺 → `DerivedInvariantError`）；L112 签名逐字不变（`git diff` 无 `-export function buildTopEntries` 行）；L121 内部 `rootBuildSite(derived)` 起线程 | ✅ 六个 `buildTopEntries` 调用方文件零 diff | — |
| **K2 双树伴走规则 1-6** | `normalizeSite` L341-384：结构 `root` 解包（L345-346）→ 两侧 ref 解析（L347-350，值侧 `optional` 解包）→ kind 对表（`(map,object)` `(array,array)` `(xml-fragment,xml)` `(leaf|plain, scalar|enum|pattern|int|range|union)` `(plain,array)` `(union,union)`）→ union 成员数核（L369-371）；`valueChildOf` L327-334（`<key>` 槽优先 / 按名 / optional 解包）；`elementBuildSite` L493-497 | ✅ 对 `evaluate.ts` 产出形态逐项核对（§5 相似能力对照）：两侧 `t.members.map(...)` 同序（L125/L318）；全标量 → 结构 `leaf`（L123）而值侧 `enum`/`union`（L313-320）；`YMap` 值侧透明（L325）；`YPlainArray` → `(plain, array)`（L139-140/L327-328）；Record 两侧 `<key>`（L112/L309）；可选字段值侧 `{kind:'optional'}`（L300）。**合法派生物不存在落在表外的 kind 对**（`(union, enum)` 不可达：全字面量 ⇒ 全标量 ⇒ `typeCls` 折叠为 `scalar` ⇒ 结构 `leaf`，`resolve.ts:161-174 fold`） | — |
| **K2 `resolveBuildSite` 入口归一化（含 `relPath=[]`）+ `proposed` 随段下钻** | L446-477：入口 `resolveUnionSite`（L454，循环归约嵌套 union）；map 段 `childBuildSite` + `Object.hasOwn` 取子值；array 段 `elementBuildSite` + `value[seg]`；不可下钻终态 → `DerivedInvariantError` | ✅ array-legacy `elementBuildSite(resolveBuildSite(…, [], proposedBoundary))` 依赖入口归一化得到数组成员位（mutation-local L515-517） | — |
| **K3** `buildUnion`：声明序首个值合法成员 → 构造；无 → 首可构造 + F6；选中失败直接返回（OQ-6） | L240-258：`i = pickUnionMember(...)`；`i !== undefined` → `return buildValue(memberSite(site, i), …)`（无重试循环）；回落循环按声明序、首个 `kind==='value'` 返回；F6 文案逐字（`${site.node.members.length} 个成员的结构形状均不符（首个失败：…）`） | ✅ | — |
| **K4** `rootEntries` 纳入同规 | L135-167：`pickUnionMember` → `rootEntries(memberSite(n, i))` 直接返回（含 issue）；`undefined` → 既有「逐成员首个成功」循环（R2-M2 文案逐字，仅 `n.members.length` → `n.node.members.length` 同值）；非 map/union → 既有裸 `throw Error('ROOT 结构节点非 map 形（手造派生物）')` | ✅（含 D-1 顺序调整，裁定见 §4.1） | MINOR-3（文档锚） |
| **K5** 七处构造点改 `BuildSite`；节点不再取自导航结果 | mutation-local：target L302 `{node: descendStructureNode(…), valueNode: plan.node}`；record/parent fast L373 / legacy L405 `childBuildSite({node: resolvedBoundary, valueNode: plan.node}, key)`（闸门 L340 已证 `plan.node.kind==='object'` ∧ `resolvedBoundary.kind==='map'`；`descendValues` 保证 `plan.node` 非 ref/非 optional）；array fast L477 `elementBuildSite`（闸门 L449）；array legacy L515-517 `elementBuildSite(resolveBuildSite(…, [], proposedBoundary))`；union array-* L586-588 `elementBuildSite(resolveBuildSite(…, plan.relPath, proposedBoundary))`；union set L617-623 `resolveBuildSite(…, plan.relPath, proposedBoundary)` + `buildDetachedValue(site)`。`targetStep.node` / `resolvedNode.element` 不再进入构造 | ✅ | — |
| **K6** `navigateLive` → `navigateSteps(…, readTerminal)`；新增 `navigateLiveForSet`；替换 union-set `targetNav` | mutation.ts L531-538 `navigateLive` 签名逐字不变 → `navigateSteps(…, true)`；L548-558 `navigateLiveForSet` → `navigateSteps(…, false)`；L560-608 共享循环体：`readStep = readTerminal || i !== path.length - 1`（L579）仅门控 L586-589 / L597-600 的 `live`/`logical` 两行读取；`resolveNode(…, path.slice(i))`（L577）、`childNodeOf(...)`（L591）、`node = resolved.element`（L600）照旧；终段三元 L606-608。mutation-local L615 `navOrReject(plan.prefix, () => navigateLiveForSet(...))`，结果值不用于构造 | ✅ 行为逐字等价（见 §7 契约连锁）；AH-2(c) R-14 可容许性核保留（带 hint `resolveNode` 仍在） | MINOR-1（返回形） |
| **§7.8 `prepareCommit` 死分支最小修订** | mutation.ts L461-466（array）/ L487-488（set）：`resolveBuildSite(derived, rootBuildSite(derived), mutation.path, proposed)`；两处 `navigateLive(rootMap, rootStructureNode(derived), …)`（L448 / L477）保留不改道；E204 文案 `'array mutation 目标结构节点非 array'` 逐字 | ✅ 死分支（`prepareMutation` 把非 `set([])` 路由 `prepareLocalMutation`） | — |
| **§7.10 / §12.5 D6 回写** | 设计记录：决策总表 D5 行、§4.3 L413 行注、§4.4 伪代码 + 三点同异 + 成本段、文末 R2.5 块（含 B9 回落登记：可检测 → E204 / 不可检测 parity 违反 → 回落首可构造 / walker 取成员 0 失败形态 E204 / P1·P2 / 与 #237 §7.3 L234 关系 / 非 ADR 修订声明）。源注释：`extract.ts` D9①、`carrier.ts` L20 + L38-40、`materialize.ts` L25-27、`detached-build.ts` 头注 L9-20 | ✅ 与设计 §12.5 文本语义一致；仅改 ALLOW 内文件 | — |
| **§12.3 维度 2 helper** | `issue-486-carrier-topology-helper.ts`：入口 `(derived.structure, derived.values['ROOT'], doc.getMap('ROOT'), proposed, [])`（L283-289）；ref 两侧 + visited（L100-132）；`optional` 解包（L135-137）；结构 `root` 解包（L179）；kind 对表（L157-168）；union 成员数核 + P1 `legal.length > 0`（L199-212）+ `legal[0]`（L213）；map 含 Record `<key>` 槽两侧同时声明（L223-247）；array 长度核（L249-261）；xml（L263-268）；leaf/plain `firstYCarrier === null`（L270-275）；失败消息带绝对路径 + 载体族 | ✅ 零 doc-runtime 内部 import（仅 `vitest`/`yjs`/`@nomicore/vfsl`）；零 `discriminator`；文件名不匹配 `*.test.ts`（根 `vitest.config.ts` include），不被收集；`packages/doc-runtime/tsconfig.json` include `test/**/*.ts` ⇒ 根 typecheck 覆盖 | MINOR-2（`return` vs `continue`，死路径） |
| **§12.2 K/N/G/P 映射** | 契约文件 25 tests = K1,K2,K3,K4,K5,K5′,K6,K7,K8,K9,K9′,K10,K11,K12,K13,K14（16）+ N1–N5（5）+ G1–G3（3）+ P2（1）；A-6 +14 = (A)(B1)(C1)(C1′)(D-[])(D-[{}])(E1)(E2)(E3)(D4-a)(D4-b)(F)(F-bypass)(OQ-5) | ✅ 与 SA6 §12.2 / 设计 §12.2 表逐行对应；fixture 文本与设计固定文本一致（OQ-10 声明序不互换） | — |
| **K8 E204/E205 对账** | 新 throw 全在 `detached-build.ts`（15 处）；`navigateLive` 三处文案逐字；`UnionViewMismatchError` 仅 `resolveNode` L708/L711；(F) 入口封闭 | ✅（B6 裁定见 §4.1） | — |

### 4.1 对唯一登记偏差 **D-1（`rootEntries` 结构形态前置判定先于 `normalizeSite`）的裁定：**接受（sound、minimal、无合法基线空洞）

- **事实核**：HEAD `rootEntries` 对 `resolve(node)` 非 map/union 直接裸 `throw Error('ROOT 结构节点非 map 形（手造派生物）')`；`schema-replace.ts:176-179` docblock 明文「`buildTopEntries` 的『ROOT 结构节点非 map 形』裸 throw **不在此列（E204）**→ E206」，并由 DENY 路径 `packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts:642-685`（注入 `structure: {kind:'root', node: 42}` + 真实 `derived.values`）锁定 `cause.message` 含 `DOCRT-E206`。SA3 首次根门实测该测试 1 failed（`/tmp/sa3-gate7-roottest.log` L199/L794/L811-813：`1 failed | 6122 passed`），与报告 D-1 自述一致（**诚实登记**）。
- **若按设计 §7.5 字面「先 `normalizeSite`」**：`resolve(42)` 原样返回 42（`resolve.ts:17-38` 仅 `cur.kind==='ref'` 入环）→ `switch(undefined)` 无命中 → `DerivedInvariantError('两树分歧: 构造位 kind 对不齐（结构 undefined / 值 object）')` → 被 schema-replace ① catch 的 sentinel 分支收编为 **E204** ⇒ 改变既有通道，违反设计自身硬约束（§6 R17 / B6「既有 throw 文案/通道逐字不变」+ B11 DENY）。设计 §7.5 字面顺序与其硬约束自相矛盾，SA3 以硬约束为准。
- **合法性**：`evaluate.ts` 对合法模块恒产出 ROOT 结构 = `map`（object/record/`YMap<…>` 内联）或 `union`（`YMap<union>` / union of map-form，E304/E309/E310 保证），故前置判定对**合法基线恒不触发**，流程照常进入 `normalizeSite` → 值驱动；D2/OQ-4 覆盖面无空洞（K9′/E3 绿即证）。前置判定额外做了 `while (structure.kind === 'root')` 解包，与设计 §7.3 规则 2（m7）同向。
- **最小性**：单处守卫、文案逐字、仅调整顺序；`normalizeSite` 与双树对表逻辑不变；真实两树分歧（ROOT 别名缺失 / kind 对不齐 / 成员数 / 值 ref）仍 E204（R2.5 登记成立）。R2-M1「非 map/union 成员 → E200」在值驱动分支与回落循环的递归 `rootEntries` 中同样保持。
- **结论**：D-1 不改任何决策面、不改 E20x 分类表、不扩 E204 可达集；**接受**。残余仅为文档锚：设计 §7.5 / 记录 R2.5 未提及该顺序细节（MINOR-3）。

### 4.2 SA8 设计阶段绑定逐条裁定（实现轮核对实际 diff）

| 绑定 | 核对命令/证据（本 SA4 亲证） | 裁定 |
|---|---|---|
| **B4** 导航 seam 结构树-only；`navigateLive` 签名/行为逐字不变；`matchesView`/`probeUnion`/`admitsPath`/`carrierCompatible`/`childNodeOf` 零 diff | `grep -n "derived\.values\|discriminator" mutation.ts extract.ts` → 仅 `extract.ts:167` 既有注释（HEAD 同条）；`git diff -U0 mutation.ts` hunk 仅 L43-58（头注/import）、L450-489（prepareCommit 死分支）、L512-608（navigateLive 重构）；`matchesView` L624 / `admitsPath` L639 / `probeUnion` L666 / `resolveNode` L695 / `carrierCompatible` L739 / `childNodeOf` L750 均在最后 hunk 之后 ⇒ 零 diff；`navigateLive` 五参数签名逐字；`readTerminal=true` 时 `readStep` 恒真 ⇒ 循环体与 HEAD 逐字等价、终段 `resolveNode(node, live, logical, resolve)` 不变；`derived.values` 的唯一读取点 `rootBuildSite` 在 `detached-build.ts`（设计 §7.3 明示） | **✓ 成立** |
| **B5** 值合法性委托 vfsl；不自写判别器；`validateSubtree` 不导出；builder 零 `discriminator` | `applyMutationAtBoundary` 在 `detached-build.ts` L39 import / L411 唯一调用；`grep validateSubtree\|discriminator detached-build.ts packages/vfsl/src/index.ts` 空；vfsl 零 diff | **✓ 成立** |
| **B6** E204 触达集不扩张：新 `DerivedInvariantError` 仅 `detached-build.ts`；既有抛出点文案/通道零 diff；`UnionViewMismatchError` 仅 `resolveNode` 两处；`navOrReject` 捕获面不变；`prepareCommit` 两处 `navigateLive` 不改道；无新 `code`；`fatal.ts` 零 diff | HEAD 基线 27 处/7 文件 → 工作树 7 个基线文件计数逐文件相同（1/1/12/9/1/2/1）+ `detached-build.ts` 15 处；三处 `validated …` 文案逐字（L582/L595/L604）；`childNodeOf` L758 文案逐字；`new UnionViewMismatchError` = 2（L708/L711，均在 `resolveNode`）；`navOrReject` L110-125 无 hunk；L448 / L477 `navigateLive(rootMap, rootStructureNode(derived), …)` 保留；`grep "code:" detached-build.ts` 空；`fatal.ts` 不在 status | **✓ 成立** |
| **B8** D2 回落保真：builder 首可构造 + F6 逐字；不跨成员重试；walker 取成员 0 | L240-258 回落循环 + F6 逐字；`i !== undefined` 分支 `return buildValue(memberSite(site, i), …)` 无重试；`resolveUnionSite` L432 `i ?? 0`；`rootEntries` F6 文案逐字 | **✓ 成立** |
| **B11** 零 diff 集（tracked + untracked）空；`replace.ts`/`create-initial-document.ts`/`schema-replace.ts` 零 diff；闸门 L329/L428（工作树 L340/L449）、S5 `walk` 调用、`navOrReject`、`descendStructureNode` 零 diff；`buildTopEntries` 签名不变 | `git diff --name-only -- Z` 与 `git status --short --untracked-files=all -- Z` 均空（Z 含 `docs/adr docs/vfsl docs/protocols docs/integration CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps index.ts install-verify.ts fatal.ts replace.ts create-initial-document.ts schema-replace.ts`）；`git diff --name-only -- packages/doc-runtime/src` 恰 6 文件；mutation-local hunks 不触 L110-171 / L340 / L386 / L449 / L494 / L556；L112 签名逐字 | **✓ 成立** |
| **B12** 版本恰一行；lockfile 零 diff；消费方 `workspace:*` | `git diff packages/doc-runtime/package.json` = `- "version": "0.3.1"` / `+ "version": "0.3.2"` 唯一 hunk；`pnpm-lock.yaml` 不在 status；`namespace-runtime/package.json:22`、`namespace-registry/package.json:25`、`apps/yjs-server/package.json:20` 均 `workspace:*` | **✓ 成立** |
| （附）B3 连带面仅载体、锁不改 | 门 5 七套件绿（`/tmp/sa3-gate45-final.log`），锁文件零 diff | ✓ |
| （附）B9 R2.5 登记 + P1 全量 + 红-1 | R2.5 块含四类可检测形态 → E204 / 不可检测 → 回落；P1 对 A-6 全部成功用例（`mirrored.kind==='ok'` 分支）；`/tmp/sa3-gate2-red1-proof.log` 55 passed（HEAD 生产 + helper） | ✓ |
| （附）RB-a / RB-b | 门 8 日志含 Z 集双查（`/tmp/sa3-gate8-final.log`）；`install-verify.ts` 零 diff（⑥ → E201-D 既有通道） | ✓ |

---

## 5. 架构一致性与惯例

### 责任归属

| Behavior | Expected owner | Actual location | Assessment |
|---|---|---|---|
| 值合法性判定 | vfsl（值语义解释器） | 委托公共 `applyMutationAtBoundary`（doc-runtime 零自写判别器） | ✅ 分层保持（vfsl AGENTS「carrier 与值语义分离」；doc-runtime 只消费结果 `.ok`） |
| 构造位（双树伴走、成员选择） | doc-runtime 构造 seam（`detached-build.ts`） | `resolveBuildSite` / `pickUnionMember` / `normalizeSite` 全在 builder 单源 | ✅ S7 不复制第二套值树游走（#88 单源纪律；被否 (d)） |
| 导航 / 可容许性核 | doc-runtime 导航 seam（`mutation.ts`） | `navigateSteps` 共享循环体；结构树-only | ✅ |
| 写入位 / 事务安装 | `mutation-local.ts` / `mutation.ts`（未变） | 构造位仅换节点来源，commit/facts 形态不变 | ✅ |
| 维度 2 oracle | 测试侧公共 seam | helper 仅消费 `DerivedSchema` 公共数据 + vfsl 公共 API + yjs instanceof | ✅ 不进生产代码 |

### 相似能力对照

| Similar capability | Existing implementation | Actual implementation | Consistent or divergent | Reason |
|---|---|---|---|---|
| 结构 ref 解析（环守卫先于 memo） | `resolve.ts makeRefResolver` | 值侧镜像 `makeValueRefResolver`（L304-325：inFlight 先于 memo、缺名/环 → `DerivedInvariantError`） | 一致 | 两树同构；不复制结构侧 resolver 到 vfsl |
| `descendStructureNode` / `mapChildNode`（结构下钻 + `<key>` 回退） | `mutation-local.ts:134-171/244-252` | `childBuildSite`（`recordSlotOf`/`declaredFieldOf` + `valueChildOf`） | 一致（Record 槽优先 → 按名） | 两侧同步，缺声明 → E204 与既有同类 |
| `descendValues`（vfsl 值树游标归一化：非 ref / 非 optional） | `validate-patch.ts:484-…` | `normalizeSite` 值侧 ref 解析 + optional 解包 | 一致 | 同一归一化口径 ⇒ `plan.node` 与 site 可互换 |
| `childNodeOf`（导航侧父节点解包后查字段） | `mutation.ts:750-…` | 构造侧 `childBuildSite`（不读 live） | 有意分离 | D1：导航定位 / 构造按值 |

### 单一事实源

| Fact | Authoritative source | Derived state | Drift risk |
|---|---|---|---|
| 成员选择规则（D4 首个值合法） | `pickUnionMember`（builder/walker 共用） | 测试 helper 独立实现同口径（`legal[0]`） | 低：helper 是验收 oracle，刻意不复用生产代码（零内部 import）；口径漂移会使 A-6 维度 2 变红而非静默 |
| ROOT 别名守卫 | `rootBuildSite` | `prepareCommit` 死分支经同一 helper | 无（唯一守卫，无 `!` 断言散落） |
| 值合法性 | vfsl `validateSubtree` 经公共 seam | 无第二判别器 | 无 |

### 生命周期对称性

| Start or acquire | Stop or release | Failure recovery | Assessment |
|---|---|---|---|
| detached 构造（纯内存、未集成） | 失败产物 GC（INV-1） | 构造 issue → `ok:false` 零写入；两树分歧 → E204（手造专属） | ✅ 无新资源/监听器/事务 |
| `applyValidatedMutation` 单 guarded transaction | — | 一切拒绝先于 live 写 | ✅ 不变（S7 决策全在事务外） |

### 平行机制检查

| Candidate duplicate | Existing path | Actual path | Disposition |
|---|---|---|---|
| 第二套值判别器 | vfsl | 无（委托） | 无重复 |
| 第二套 ROOT 守卫 / `derived.values` 读取点 | `rootBuildSite` | `mutation.ts` 零读取（grep 证） | 无重复 |
| 第二套 ref 解析器 | `makeRefResolver`（结构） | 值侧镜像（不同树，必要） | 合理 |
| 只服务单一 Issue 的通用抽象 | — | `BuildSite` 为构造 seam 通用类型（K2） | 合理 |

---

## 6. 文件范围审查

| Changed path | ALLOW entry（设计 §11） | Purpose | Assessment |
|---|---|---|---|
| `packages/doc-runtime/src/detached-build.ts`（+366/−42） | ✅ 第 1 行 | K2/K3/K4/K5 | ✅ 仅 @internal 新增/变更；头注回写 |
| `packages/doc-runtime/src/mutation.ts`（+68/−12） | ✅ 第 2 行 | K6 + §7.8 | ✅ 全文件零 `derived.values` |
| `packages/doc-runtime/src/mutation-local.ts`（+54/−13） | ✅ 第 3 行 | K5/K6 | ✅ 闸门 / `walk` / `navOrReject` / `descendStructureNode` 零 diff |
| `packages/doc-runtime/src/extract.ts`（+5/−2） | ✅ 第 4 行（仅注释） | D6 | ✅ 纯注释（diff 仅 `//` 行） |
| `packages/doc-runtime/src/carrier.ts`（+4/−1） | ✅ 第 5 行（仅注释） | D6 | ✅ 纯注释 |
| `packages/doc-runtime/src/materialize.ts`（+3/−2） | ✅ 第 6 行（仅注释） | D6 | ✅ 纯注释 |
| `packages/doc-runtime/package.json`（+1/−1） | ✅ 第 7 行 | AC7 | ✅ 恰一行 |
| `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts`（新，511 行） | ✅ 第 8 行 | §12.2 | ✅ |
| `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts`（新，289 行） | ✅ 第 9 行（非 `.test.ts`） | §12.3 | ✅ 不被收集 |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`（+74/−0） | ✅ 第 10 行 | A-6 +14 + 维度 2 | ✅ **零删除行**（`git diff -U0 … \| grep -c '^-[^-]'` = 0）⇒ 既有 40 条 + A-1…A-5/A-7 逐字不变 |
| `wiki/raw/task_doc-runtime-materialize-root_design.md`（+85/−26） | ✅ 第 11 行 | D6/K7 | ✅ 未改写其它历史 SA 产物（`task_doc-runtime-materialize-root_relevant_decisions.md` / `_conflict_report.md` / `task_issue-482_*` / `task_237_design.md` 均不在 status） |
| `wiki/raw/task_issue-486_sa3_impl.md`（新） | ✅ 第 12 行 | 流水线产物 | ✅ |
| 其余 untracked `wiki/raw/task_issue-486*.md`（简报/设计/契约/评审/冲突/决策/dispatch） | 流水线产物 | Host/上游 SA 产物 | ✅ 非 SA3 改动 |

- **DENY 全部零 diff**：`docs/**`、`CONTEXT.md`、`packages/vfsl/**`、`index.ts`、`install-verify.ts`、`fatal.ts`、`replace.ts`、`create-initial-document.ts`、`schema-replace.ts`、`read.ts`/`window.ts`/`xml-*.ts`/`tx-guard.ts`/`resolve.ts`、`pnpm-lock.yaml`、根 `package.json`、`domains/**`、`namespace-runtime/**`、`namespace-registry/**`、`apps/**`、全部零翻转锁测试、owner 基线、extract 设计记录、#482/#237 历史产物 —— 本 SA4 以 `git status --porcelain -uall` 全集核对：**无越界**。
- 无 `probe-*.mts` / 临时物残留；`git stash list` 空（SA3 D-4 的 stash 已 pop 干净）。
- `git diff --check` exit 0（本 SA4 复核）。
- ALLOW 中「`extract.ts` 仅 D9① 注释」等「未修改路径」项：无不一致。

---

## 7. 契约连锁审查

| Contract | Caller | Actual handling | Risk | Finding |
|---|---|---|---|---|
| `buildDetachedValue(derived, site: BuildSite, value, path)`（第 2 参类型变更，@internal） | mutation-local 7 处 + mutation.ts 2 处（死分支） | 全部改传 `BuildSite`；`tsc -p packages/doc-runtime`（门 6）绿 | 无（包内闭集） | — |
| `buildTopEntries(derived, snapshot)` 签名不变 | `materialize.ts:136` / `replace.ts:127` / `create-initial-document.ts:154` / `schema-replace.ts:237`（replace-root 分支）/ `install-verify.ts:101` / `mutation.ts:441` | 零 diff；可观察变化仅载体（K4/OQ-4，SA8 B3） | 低：门 5 七套件 + 根门零翻转 | — |
| `navigateLive` 签名/行为 | mutation-local L503 / L575 / L604；mutation.ts L448 / L477 | 逐字不变（`readTerminal=true`） | 无 | — |
| `navOrReject` 第四调用点换 `navigateLiveForSet` | mutation-local L615 | 同包装、同 `plan.prefix`；哨兵捕获面不变 | 无（R18 实质保持） | — |
| `navigateLiveForSet` 返回形 | 仅 mutation-local L615；结果 `.value` 未被解构使用 | 声明 `{ node }`，实际返回 `LiveStep`（含父位 `live`） | 无运行时风险；字段语义误导 | MINOR-1 |
| `UnionViewMismatchError` → R-7 领域拒绝（path=`[...prefix]`，无 `code`） | `write.ts`（`!ok` 透传） | 不变 | 无 | — |
| `DerivedInvariantError` → E204 / 裸 `Error` → E200·E206 | `mutation.ts:220` / `materialize.ts:145` / `replace.ts:145` / `schema-replace.ts:256-275` / `install-verify.ts` ⑥ | 新 sentinel throw 仅手造派生物可达；非 map 形 ROOT 仍裸 `Error`（D-1） | 无（B6） | — |
| (F) E205 入口 | `prepareMutation` catch → E205 `ok:false` | `navigateLiveForSet` 终点不读 live ⇒ `carrierMismatchIssue(null)` 不可达于 S5/S6 通过输入；K10 显式 `try/catch` 断言不 fatal + `ok:true` | 无（只收窄） | — |
| 批量信封 `{ops}` 共享 union 边界的兄弟 set | `composeBatchVerify` 阶段 C | **预存在残余 R-batch**，本票不修不锁（设计 §13.3；SA8 B10 Host 登记） | 低（已如实登记，AC2 口径限定） | — |
| `MutationIssue` / `ApplyValidatedMutationResult` 形状、稳定码 | 公共面 | 零 diff；新 throw 无 `code` | 无 | — |

---

## 8. 错误、恢复与并发

- **失败语义零写入**：`pickUnionMember` / `resolveBuildSite` / `buildDetachedValue` / `navigateLiveForSet` 全部在 S7 构造期、`transactGuarded` 之前；构造 issue → `failIssue` 领域 `ok:false`；sentinel → E204；非 sentinel → E205。分类与 HEAD 一致。
- **不跨成员重试**（OQ-6 / B8）：选中成员构造失败直接返回其 issue（F4/F5/F6/F7 文案不变）；无 write-then-undo。
- **回落分支**：builder `undefined` → 首可构造（P1 不可达域，不强制进入；P2 仅外部可观察）；walker `i ?? 0` → 成员 0 → 其失败形态 E204（设计 §7.4 如实陈述，R2.5 已登记）。
- **`valueLegal` 的 `.ok` 口径**：`wrapApply` 收编任何异常为 `VFSL-E100` → `ok:false` → 视为不合法（预算耗尽/手造派生物专属）；S6 刚以同一解释器通过整边界校验 ⇒ 成员子树校验不会超出同一预算量级。
- **并发/幂等**：同步纯函数、`derived` 只读、无缓存/状态机；`makeValueRefResolver` memo 为调用局部。
- 静态无法确认者列入 §11（无新增并发面）。

---

## 9. 测试质量审查

| Test | Behavior asserted | Runner entry | Weakening or gap | Finding |
|---|---|---|---|---|
| 契约 K1–K14（16） | `ok:true` + 恰 1 update + read-back ≡ proposed + `expectCarrierTopology` + 逐用例载体 instanceof（K10 另加 `try/catch` 不 fatal、显式 1 update、深等） | 根 `vitest.config.ts` include `packages/*/test/**/*.test.ts` ⇒ 根 `pnpm test` 与目录过滤均收集（门 1 / 门 7） | 无 skip/only/todo/fails；红证据：HEAD 15 failed（`gate1-red-contract.log`）⇒ 断言对实现敏感（非空真） | — |
| 契约 N1–N5（5）+ P2（1） | `ok:false` + 0 update + 字节不变；issue 值域词 + path 指向 payload + 不含 `DOCRT-E20x` | 同上 | HEAD 绿（零翻转）；`toMatch` 仅 issue message（公共结果面，设计 §12.1 允许） | — |
| 契约 G1–G3（3） | 手造正确载体后嵌套写 `ok:true` + topology | 同上 | HEAD 绿锁 | — |
| A-6 `CASES` +14 | 循环自动：决策等价 + 1 update + snapshot ≡ mirrored + 维度 2 + P1 | 既有文件 | HEAD 13 红 / (F-bypass) 绿（`gate2-red-a6.log`）⇒ 维度 2 对错误载体敏感（CE4 复现） | — |
| A-6 既有 40 条 + A-1…A-5/A-7 | 零改动（diff 零删除行）；成功分支新增 topology + P1 | 既有文件 | 红-1 证明：HEAD 生产 + helper 55 passed（`gate2-red1-proof.log` 21:33，早于首个绿日志 21:39；「生产未改」依 SA3 自述，静态不可独立复核——但既有 40 条在最终 helper + 最终生产下亦全绿，且其 HEAD/修复后产物逐字节同（零翻转）⇒ 红-1 性质传递成立）⇒ helper 不伪报 | — |
| helper `expectCarrierTopology` | 整 ROOT 双树伴走；P1 消息含「D2 parity」+ 绝对路径 | 非 `.test.ts`（不收集）；doc-runtime tsconfig include `test/**/*.ts` ⇒ 根 typecheck 覆盖 | 零内部 import、零 mock、零源码读取 | MINOR-2 |
| 零翻转锁（issue-350/436/441、issue-482-*、public-surface-*、materialize-root*、create-initial-document、replace-root-content、schema-replace-lifecycle-meta、fatal/nested-path） | — | 门 4（13 files/162）+ 门 4 补充（type-guard 14）+ 门 5（7 files/136） | **文件零 diff**（本 SA4 以 status 核对） | — |
| SA7 δ 锁 `runtime-replace-schema-sa7-dynamic.test.ts:643`（DENY） | `structure.node=42` → E206 透传 | 根门 | 首次根门 1 failed → D-1 修复后 11/11 绿；锁文件零 diff（未被修改以迁就实现） | — |
| 新测试纪律 | `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` 空；新文件零 `vi.mock`/`readFileSync` | — | — | — |

**可证伪性结论**：若回退 `pickUnionMember` 为首可构造 ⇒ K1/K6/K7/K11/K12/K14 红；若回退 `navigateLiveForSet` ⇒ K10 红（E205）；若构造位改回取导航节点 ⇒ K1/K4/K11/K12 红；若 `rootEntries` 不纳入 ⇒ K9′ 红；若 helper 失敏 ⇒ 13 条 A-6 新用例与契约载体断言在 HEAD 上不会红——均已由红日志证伪。

---

## 10. Required revisions

**无 BLOCKER / MAJOR。** 下表为 MINOR（不阻断 `approve`；路由建议供 Controller 决定是否随本变更集顺手处理）。

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance | Suggested routing |
|---|---|---|---|---|---|---|
| **SA4-m1** | MINOR | `mutation.ts:548-558` 声明返回 `{ node: StructureNode }`，实际 `return navigateSteps(...)` 返回 `LiveStep {live, node}`（L143），且 `readTerminal=false` 时 `live` 为**父位** live（终步未推进）；docblock 称「返回 `{ node }` 仅为同形」 | 运行时对象携带语义误导的 `live` 字段（当前唯一调用点 L615 未消费 `.value`，零行为影响） | 返回 `{ node: step.node }` 或将返回类型改为 `LiveStep` 并在 docblock 注明 `live` 为父位 | 类型/注释与实际一致；门 1–7 不变 | implementation |
| **SA4-m2** | MINOR | helper `walkSite` map 分支 L242-243：`if (childLive === undefined) return;` | `return` 终止整条 walk（剩余兄弟键不再检查），语义应为 `continue`；合法基线不可达（builder 不写 `undefined`、extract 视同缺席） | 改为 `continue` | 无行为变化；门 2 不变 | implementation |
| **SA4-m3** | MINOR | 设计 §7.5「`n = normalizeSite(site)`」字面顺序 vs 实现 `detached-build.ts:146-151` 前置判定；设计记录 R2.5 块未提及该顺序；SA3 报告 D-1 与代码 docblock 已登记 | 设计/记录读者可能误以为 `structure.node=42` 类手造派生物会落 E204（实为既有 E200/E206 裸 throw） | 设计 §7.5 增一句实现注记「结构形态前置判定（R2-M1）先于 `normalizeSite`，保持 E200/E206 既有通道」；R2.5 可选同句 | 文本一致；零代码变化 | design |
| **SA4-m4** | MINOR（观察） | helper L164/L186-195 接受 `(union, enum)` 并取结构首成员；builder `normalizeSite` L369-375 对 `(union, enum)` 抛 `DerivedInvariantError` | 两侧对同一（不可达）形态的防御姿态不一致；`evaluate` 下不可达（全字面量 ⇒ 全标量 ⇒ 结构 `leaf`） | 可选：helper 注释标明「防御性，evaluate 不可达」或与 builder 同拒 | 无 | implementation |
| **SA4-m5** | MINOR（观察） | SA3 D-4：门 3 base 等价使用 `git stash push -u` / `pop` | 临时操作工作树状态；已 pop（`git stash list` 空）、文件齐全 | 无（后续以 `git worktree` 或只读导出替代 stash 更稳） | — | — |
| **SA4-m6** | MINOR（观察） | 设计附 A 私有名 `resolveValueRef(derived)` vs 实现 `makeValueRefResolver(derived)` | 私有命名差异，非契约 | 无 | — | — |

---

## 11. 后续动态验证项

| Risk | Driver | Expected observation | Failure condition |
|---|---|---|---|
| D-1 前置判定后的 SA7 δ 通道及其它手造派生物 E200/E204/E206 分级 | SA7 动态终验（根门） | `runtime-replace-schema-sa7-dynamic` 11/11；`materialize-root*` / `replace-root-content` 手造分支文案不变 | 任一 E20x 分级漂移 ⇒ 回 SA3（不得改 DENY 锁） |
| 根 `pnpm test` 数字可复现（496 files / 6123 tests / 0 Type Errors） | SA7 根门复跑 | 与 `/tmp/sa3-gate7-roottest-final.log` 一致 | 文件/用例数不等或出现 `ELIFECYCLE` |
| 目录过滤 vitest 的 4 条 `ws-replication-issue421-edge-factory-api.test-d.ts:94/115/305/343` TypeCheckError 仍为 base 同款噪声 | 任意目录过滤运行 | 同文件同 4 行；根门 0 Type Errors | 出现第 5 条或 doc-runtime/vfsl 文件的 TypeCheckError |
| K4 连带面载体变化（materialize/replace/create/replace-root）在下游 e2e 的可观察性 | 跨仓 nomic-server e2e（不在本票） | 仅载体变化、逻辑值不变 | 下游出现载体断言翻转 ⇒ 回设计（B3） |
| R-batch（批量信封共享 union 边界的兄弟 set） | Host 登记 + 另票 | 已登记于 issue 评论 | 未登记 ⇒ AC2 过度声明 |
| `valueLegal` 成本（每 union 位 ≤N 次成员子树校验） | 既有成本门（无 benchmark 回归门） | 同阶（设计 §7.9） | 大文档 union 写出现数量级回归 |

---

## 12. Non-blocking observations

- **门证据真实性核对（本 SA4 逐日志）**：门 1 红 15 failed/10 passed → 绿 25；门 2 红-1 55（HEAD + helper）→ 红 13/56 → 绿 69；门 3 base（stash）43/955 + 4 噪声 → 终 44/994 + **同 4 条**（同文件同行同文案）；门 4 13 files/162 + type-guard 14；门 5 7 files/136（合并复跑 20/298）；门 6 无 `error TS`；门 7 **496 files / 6123 tests / `Type Errors no errors` / 无 ELIFECYCLE**（6084 + 25 + 14 = 6123；495 + 1 = 496）；首次根门 1 failed（SA7 δ）如实保留在 `gate7-roottest.log`。噪声文件位于 DENY `packages/ws-replication/**`（零 diff）⇒ 「base 同款」成立；终态根门 0 Type Errors ⇒ 非隐藏失败。
- `normalizeSite` 接受 `(plain, union)`（设计表外）：`evaluate` 下 `plain` 结构恒配 `array` 值（YPlainArray），该额外接受项不可达且无害。
- 设计记录 §4.3 伪代码仍为 HEAD 形态（仅 L413 行注更新）——与设计 §12.5 规格（仅行注）一致。
- `detached-build.ts` 头注、`materialize.ts`、`extract.ts`、`carrier.ts` 注释与实现语义一致（D6 源码内自洽）。
