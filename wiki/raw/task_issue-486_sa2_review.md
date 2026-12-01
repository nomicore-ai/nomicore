# Issue #486 — SA2 设计攻击评审（design-review，iteration 0）

> dispatch `sa-f7976ca0-4ca2-4929-b165-dc8119621761`（role `mabf-sa2`，phase `design-review`，iteration 0；reviewGroup `rg-486-design-iter0`）。
> Worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`（== 父 PR #485 head）。
> 被审对象：`wiki/raw/task_issue-486_design.md`（SA1 iteration 0，739 行，`requiresConflictRecheck = true`，§16 五个残余裁决面）。
> 方法：只读——逐节读设计 + 对照 SA6 契约 + owner 基线 D1–D6 + 源码（doc-runtime `detached-build.ts` / `mutation.ts` / `mutation-local.ts` / `extract.ts` / `carrier.ts` / `install-verify.ts` / `materialize.ts` / `replace.ts` / `create-initial-document.ts` / `schema-replace.ts` / `index.ts`；vfsl `validate-patch.ts` / `validate.ts` / `evaluate.ts` / `shapes.ts` / `index.ts` / `package.json`）+ 既有测试（A-6、#482 锚、materialize/replace/create 套件）+ ADR-0007 条款文本（经 SA8 决议摘录核对）。**未运行测试、未启动服务、未创建进程、未修改任何被审对象 / 生产代码 / 测试。** 所有源码行号 = 当前 HEAD 交付树。
> 唯一可写产物 = 本文件。未 `git add/commit/push`、未建 PR、未调度其他 SA。

---

## 1. Reviewed inputs

| 输入 | 状态 | 用途 |
|---|---|---|
| `wiki/raw/task_issue-486.md`（Host 简报 + #486 正文 AC 九条） | 已读 | 需求覆盖基准 |
| `wiki/raw/task_issue-483_design_baseline.md`（owner 裁决 D1–D6 / §3 / §5） | 已读 | 不得矛盾的权威基线 |
| `wiki/raw/task_issue-486_sa6_contract.md`（SA6 契约，approve） | 已读 | K/N/G/P 场景、§8.2 缺陷归属、OQ-1…15、维度 2 方法 |
| `wiki/raw/task_issue-486_design.md`（SA1 设计，被审） | 全读 739 行 | 评审对象 |
| `wiki/raw/task_issue-486_dispatch.md` | 已读 | round-start 事实（零评论、base、pnpm 例外） |
| `wiki/raw/task_issue-486_conflict_report.md` + `_relevant_decisions.md`（SA8，本轮并行产出，落盘于本评审撰写期间） | 已读（**在本评审独立得出 §15 m2/m3/m6 之后才读**） | 仅作交叉核对；本评审结论不依赖 SA8 |
| 源码与测试（见头注） | 已读 | 证据核验 |

**缺失输入**：无 `_sa3_*` / `_sa4_*` / `_sa7_*`（流水线未到）。#486 与 #483 均**零评论**（SA6 §2 实读、dispatch 明示）。

---

## 2. Verdict

**`approve`** —— 零 BLOCKER、零 MAJOR；7 条 MINOR（§15，全部可证伪、已路由；其中 m1（helper 规格漏 `optional` 解包）与 m4（walker 回落失败形态与 D2「不以 E204 处理」叙述不一致）为 SA8 产物**未覆盖**的新发现，须并入 SA8 已要求的设计原位文本修订轮）。

核心结论（源码亲证，详见 §6）：
- K1 值合法性 seam 与 S6 **同一解释器**：`applyMutationAtBoundary` set 分支在 `relPath=[]` 时 `proposed = mutation.value` 直送 `validateSubtree(derived.values, plan.node, …)`（`validate-patch.ts:957-963`、`:1018-1025`），`plan.kind` 零消费、`boundaryBase` 零读取；`validateUnion` 接受 ⇔ ∃ 候选 `countIssues === 0`（`validate.ts:511-522`）⇒ `pickUnionMember ≠ undefined`——**P1 parity 构造性成立**。
- K5 七处 S7 构造点 + 2 处死代码 = 源码中 `buildDetachedValue` 全部 9 处调用（grep 亲证）；`buildTopEntries` 6 处调用全部 validate-then-build（`materialize.ts:130→136`、`replace.ts:122→127`、`create-initial-document.ts:150→154`、`schema-replace.ts:236→237`、`install-verify.ts:101` 入参已过校验、`mutation.ts:214→216→433`）。
- K6 `navigateSteps(…, readTerminal=true)` 路径与 `navigateLive` L524-552 语句逐字同；`navigateLiveForSet` 保留每一步带 hint 的 `resolveNode`（含末步 hint `[seg]`）⇒ AH-2(c) 的 R-7 在 union 步（i=0）`admitting === undefined` 即触发（本轮按 `documentWithRoot`→`createInitialDocument` 首可构造 ⇒ `a` 为 plain 逐步推演），**删除终点核确会使 `parentMap.set` 对 plain 调 Y.Map API**——被否方案 A 的论证成立。
- K8 新增 builder 两树分歧 throw 仅手造派生物可达：按 IR 类型穷举 `evaluate` 产出对（`evaluate.ts:85-144`、`:280-336`；`shapes.ts:565` E304 保证 `YLeaf` 实参标量形）全部落在 §7.3 允许对表内。
- E205 (F) 族是 S5/S6 通过输入上**唯一**以 `undefined` live 进入 union 视角匹配的链（`navigateLive` 每一步的 `live` 都是 S4/S6 已证在场的容器；`walk` 对缺席字段 `continue`，`extract.ts:125-126`），随 `navigateLiveForSet` 封闭。

---

## 3. 需求覆盖

| Requirement | Design section | Assessment |
|---|---|---|
| AC1 (A)–(F) 达 #483「期望」；HEAD 复现锚转绿 | §12.2 K1–K12；§12.6 行 1 | 覆盖。K1(A)/K4(C1)/K6·K7(D)/K10(F) 为决策等价红→绿；K2/K8/K9/K11/K12 为维度 2 红→绿 |
| AC2 (B)(C) 之后嵌套写 → 204 | K3/K5/K5′ 链式 + G1/G2 绿锁；§12.1 仓内「204」口径 | 覆盖；SA8 B10 要求登记文本限定单操作链式（R-batch 排除）——本评审同意（§15 观察） |
| AC3 kind=target / `set([])` 载体正确（源头修复；整体 set 亦同） | K3（`buildUnion`）/ K4（`rootEntries`）/ K8·K9·K9′ / K13·G3 零翻转锁 | 覆盖；(E3) ROOT-union 形态经 OQ-4 纳入 |
| AC4 既有 A-6 + 350/436/441 + AH-1…AH-5 零翻转；零 fails/skip/only/todo | §12.4 门 2/4/8；导航函数零 diff | 覆盖；门 8 grep 纪律命令与 SA6 §12.1 同款 |
| AC5 A-6 扩容（新维度 + 基线 §3 清单） | §12.2 `CASES` +14、§12.3 helper 规格、§12.3「基线 §3 条目 → 落位」表 | 覆盖基线 §3 全部 7 条；helper 规格有一处遗漏（§15 m1） |
| AC6 §4.4 回写 + D9① 注释修正；`docs/adr/` 零 diff | K7 / §12.5；门 8 `git diff --name-only -- docs/adr` | 覆盖；回写目标按内容唯一命中（§16 面 1） |
| AC7 0.3.1 → 0.3.2 | §11；门 8 | 覆盖；`pnpm-lock.yaml` 对 doc-runtime 仅 `link:`（L34/L224/L258）⇒ 零 diff 成立 |
| AC8 doc-runtime 全绿（fatal/nested-path/carrier/public-surface）；根 typecheck/test；`diff --check` | §12.4 门 3–8 | 覆盖；门 3 整包运行天然含 carrier（A-4）与各 guard 文件 |
| AC9 测试纪律；零新公共 API；PR 不关闭 #483 | §12.1；§11 DENY `index.ts`；门 8/9 | 覆盖；`index.ts` L13-53 亲证不含任何新符号 |
| D1 值驱动原则 | K2/K5/K6 | 落实；导航 seam 仍结构树-only |
| D2 `buildUnion` 首个按值合法 + 回落 + parity 锚 + 判别式零读 + 全部构造 + 递归 | K3/K4；R-v/R-s/R-f；P1/P2 | 落实；OQ-4「全部构造」解释有基线字面与 AC3 双重依据 |
| D3 (a) proposed 驱动 /(b) live 缺席短路 /(c) 导航位保持 | K5 / K6（蕴含）/ `navigateLive` 零 diff | 落实；(b) 被蕴含而非独立分支——是 (a)「不读旧视角」的直接推论，K10（live 缺席 + 视角成员一致）与 K14（live 缺席 + 视角成员 ≠ 值合法成员）两极性均有锚 |
| D4 声明序首个 | `pickUnionMember` 唯一实现；K11/K12 | 落实；与 `validateUnion` 段 2「候选按声明序首个零 issue」同序 |
| D5 零 ADR | §11 DENY | 落实 |
| D6 回写 | K7 / §12.5 | 落实（文件指针裁决见 §16） |
| 不在本票 ①：R-6/R-7/R-12–14 语义变更 | `navigateLive` 逐字不变；`navigateLiveForSet` 保留每步 hint 核 | **未越界**：被移除的仅是 set 终点的无 hint 视角匹配——`mutation.ts:527-528` 注释明示该终点「沿 HEAD 语义，R-8 / T1」，#482 已把它让渡 T1（= 本票） |
| 不在本票 ②：未声明键不进快照 | S5 零行为变化 | 未越界 |
| 不在本票 ③：跨仓 e2e | 「204」仓内口径 | 未越界 |

**目标/非目标未被静默扩大**：K4 连带面、K14 新锚、三处额外源注释、`prepareCommit` 死分支最小修订均在正文 / ALLOW 显式登记（§11、§12.5）。

---

## 4. Owner 评论覆盖

**Issue #486 comments = 0；Issue #483 comments = 0。** Host dispatch round-start 实读 `gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate` → `[]`；SA6 落盘前复读 `--jq length` → `0`；SA8 决议摘录同口径。**不存在可映射的 Owner 评论反馈。** Owner 输入仅两处：① #486 正文 AC 九条（简报 L36-44）；② 基线 §2 D1–D6 + §3 清单。两者在 §3 逐条映射。

| Comment ID | Updated at | Design section | Assessment |
|---|---|---|---|
| （无） | — | §4「Owner 要求落实」表 | 零评论已显式登记；无需映射 |

---

## 5. 上游事实与 SA8 约束

| Fact or constraint | Design response | Assessment |
|---|---|---|
| SA6 §5 HEAD 红证据：(A)/(D) F7 误拒、(B1)/(C1)/(E1)/(E2)/(E3)/(D4) 错载体提交（旧 A-6 两维绿）、(B2)/(C2) R-7、(F) E205 | §1.1 三极性 + §5 复现承接表 | 一致；(B1) 实际走 `case 'target'`（path `['a','inner']` 无 union 穿越，`drillStep` 对字段位 ref 不置 `crossedUnion`）——设计 K 表以 K3（`buildUnion`）修之，与 SA6 §8.2「D2 必需」一致 |
| SA6 §8.2 缺陷归属（D2 / D3(a) / D3(b) / OQ-4） | K3/K4/K5/K6 逐项落位（§6 表） | 覆盖 |
| SA6 §6 负控 N1–N5、绿锁 G1–G3 | §12.2 N1–N5 / G1–G3 / K13 | 覆盖；G1 手造正确载体经 `materializeRoot` + `doc.transact` 置换（fixture 构造，非 mock） |
| SA6 §10.4 连带面（OQ-8） | §7.5 + 门 5 七套件 | 覆盖；标签有一处失实（§15 m3） |
| SA6 OQ-1…OQ-15 | §15 逐条裁决 | 全部裁决；OQ-10（不加反向序锚）与 OQ-14（整 ROOT）为合理裁量 |
| #482 R5/R17/R18（E204 触达集 / 抛出点归属 / 哨兵调用点） | §9.2 对账表；§16 面 4 | 结论正确（E205 只收窄、E204 可达集不扩张、R18 4→3+1 同包装）；对账表**措辞**有一处失实（§15 m2） |
| #482 R9（导航不读 `derived.values`） | 导航函数零 diff；构造 seam 读值树由 D2/D3 授权 | 一致（§16 面 3） |
| ADR-0007 #237 条款 4(iii) | K6：set 终点不 `get`、不视角匹配、不 `resolveNode` | 恢复合规；末 hop 的**容器**核保留（条款 4(i)），终点自身不核（4(iii)） |
| ADR-0007 条款 1/2（构造正确 / phase-1 含 carrier topology） | K3–K5 + 维度 2 | 兑现 |
| ADR-0003 L22/L23/L24/L38（any-of / 判别式非契约 / 平局声明序 / 非方案 C） | `pickUnionMember` 只读 `members[i]`；单成员选择；`valueLegal` 经 vfsl | 一致；`validateUnion` 段 0 判别式跳转「仅加速静默接受、不改变任何输出」（`validate.ts:498-509`）属 vfsl 内部，非本票读取 |
| ADR-0033/0034 永久双轨 | 闸门 `mutation-local.ts:329/428` 零 diff；legacy S5/S6 零 diff | 一致；fast path 仅换构造节点来源 |
| 零新公共 API（AC9 / R8） | `index.ts` 零 diff；新符号均模块级 @internal | 一致（`index.ts` L13-53 亲证） |
| 零 ADR diff（D5） | §11 DENY；门 8 | 一致 |
| pnpm 10.28.2 例外 | 门 0/6/7 前置 pin wrapper | 一致 |

---

## 6. K1–K9 逐项独立核验

### K1 / OQ-1 —— 值合法性 seam = 公共 `applyMutationAtBoundary` 合成边界 set
- **事实核验**：`validateSubtree` 为 `validate.ts:768` 模块导出、`index.ts` L108-146 未导出；`packages/vfsl/package.json` `exports` 仅 `"."`。`applyMutationAtBoundary` set 分支（`validate-patch.ts:944-964`）在 `plan.relPath.length === 0` 时 `proposed = mutation.value`，`boundaryBase` 不读；`validateBoundary`（`:1018-1025`）= `validateSubtree(derived.values, plan.node, rebuilt)`；`plan.kind` 全程不消费。`validateValue` 入口 `resolveValues`（`validate.ts:558`）⇒ `ref` 成员直接可用。
- **parity**：S6 = `interpret(values, plan.node, proposed)` → `validateUnion`（`:493-537`）接受 ⇔ ∃ i：`!contradicts` ∧ `countIssues(members[i]) === 0`。`valueLegal(m_i, v)` = `interpret(values, m_i, v).ok` ⇔ `countIssues(m_i, v) === 0`（同一 `validateValue`，发射 sink 计数 vs 收集）。S6 接受 ⇒ 其接受成员 `countIssues === 0` ⇒ `pickUnionMember ≠ undefined`。**归纳到嵌套 union 位**（成员合法 ⇒ 其在场字段值合法 ⇒ 嵌套 `validateUnion` 接受）成立。预算/截断：`valueLegal` 用新鲜 ctx（预算 ≥ S6 内共享 ctx 的剩余）；`ok` 不受 100 条上限影响。**结论：K1 语义等价于基线 D2「值合法性用值树判定（vfsl validate 家族）」，parity 构造性成立。**
- **被否方案**：导出 `validateSubtree`（新公共 API + vfsl diff）、自写判别器（漂移 + 方案 C 精神）、读 `discriminator`（L23）——否决理由均成立。
- **成本**：每 union 位 ≤ N 次 `valueLegal` + 1 次构造，与 S6 `validateUnion` 三段算法同阶；条款 7 不变。

### K2 / OQ-2 —— `BuildSite {node, valueNode}` 线程化
- `buildTopEntries(derived, snapshot)` 签名不变 ⇒ 六处调用零 diff（亲证）；`buildDetachedValue` 第 2 参改 `BuildSite` ⇒ 9 处调用全部在包内（7 活跃 + 2 死），typecheck 兜底。
- 零新公共 API：`BuildSite` / `resolveBuildSite` / `childBuildSite` / `elementBuildSite` / `navigateLiveForSet` 均不经 `index.ts`；`public-surface-guard.test.ts` 零改动即可全绿。
- **两树对齐事实**（`evaluate.ts` 亲证）：union 成员两侧均 `t.members.map(...)` 同序（L125 / L318）⇒ 索引对齐；全标量联合结构 `leaf`（L123）vs 值 `enum`（L316）/`union`（L318）；`YMap` 值侧透明（L325）；`YArray`/`YPlainArray` 值侧 `array`（L326-329）；`YLeaf` 实参 E304 强制标量形（`shapes.ts:565`）⇒ `(leaf, object)` 不出现。**§7.3 允许对表对 `evaluate` 全部产出完备**（穷举见 §9 错误攻击）。
- **按 IR 类型枚举**：primitive/literal/pattern/int/range→`(leaf, scalar|enum|pattern|int|range)`；object/record→`(map, object)`；array→`(array, array)`；ref→两侧同解；union→`(leaf, enum|union)` 或 `(union, union)`；YMap→`(map|union, object|union)`；YArray→`(array, array)`；YXmlFragment→`(xml-fragment, xml)`；YLeaf→`(leaf, …)`；YPlainArray→`(plain, array)`。**无遗漏。**
- **被否方案**：按 `mutation.path` 查 `derived.index`（union 段歧义，SA6 OQ-2 明禁）——成立。
- **待钉死（§15 m4）**：`resolveBuildSite` 在 `relPath=[]` 且起点为 union 时**必须**先 `normalizeSite` 选成员（array-legacy 分支 `elementBuildSite(resolveBuildSite(…, [], proposed))` 依赖此得到数组成员 site），设计正文未显式写出。

### K3 / D2 —— `buildUnion` 首个按值合法成员 + parity 回落；OQ-6 不跨成员重试
- R-v/R-s/R-f 与基线 D2 逐条对应；F6 文案不变。
- **OQ-6 不重试**：S6 通过 ⇒ 选中成员值合法；构造失败只能是 JSON 域（`copyJsonDomain` 六词：bigint/非有限数/undefined 数组元素/非 plain 对象/function/symbol/内嵌 Y 类型）或形状（两树分歧）。JSON 域违规对**一切**值合法成员同样成立（叶位同一 `copyJsonDomain`；形状合法的成员必覆盖 v 的全部键）⇒ 重试不会救活、只会把精确 F5 换成 F6「首个失败」。`unknown` 位 Date 仍 F5 响亮拒绝（与 HEAD 同）。**裁决成立。**
- **递归覆盖**：被选成员经 `buildValue` → 嵌套 union → `buildUnion`，天然成立。
- **回落**：builder `undefined` → 声明序首个可构造（保旧）+ F6；P1/P2 锚定不可达。**成立。**

### K4 / OQ-4 —— `rootEntries` 纳入同规 + 连带面
- **依据**：基线 D2 L32「覆盖 … `set([])` 与 kind=target 在 union 节点上的**全部**构造」字面含 ROOT union；AC3「`set([])` 在同键异载体 union 上载体正确」字面覆盖；(E3) HEAD 红（`rootEntries` L72-73「首个成功成员胜」同族）。基线 §1 L17 已把 `materializeRoot`「先 validate 再构造下按非合法成员载体构造」列为同一缺陷。**纳入是忠实读法，非扩大。**
- **parity 于连带面**：六处 `buildTopEntries` 调用全部 validate-then-build（亲证，见 §2）⇒ P1 在 materialize/replace/create/schema-replace/⑥/`set([])` 全部成立。
- **零翻转**：既有 fixture（`materialize-root.test.ts:311-326` text/file、`materialize-root-rev2.test.ts:614/616`、#482 `TEXT_482_CONTENT`、AH-1/3/4/5、#482 嵌套三形态）逐个推演：首可构造成员与首个值合法成员**一致**（先序成员对合法快照要么字面量/必填不符、要么 F7 未声明键）⇒ 预期零翻转；门 5 七套件 + 门 7 根门兜底。
- **标签失实**：`schema-replace.ts:237` 在 **replace-root 分支**（L233-238）；keep-root（L224-231）仅 extract + validate、**无构造**——§2.4 / §7.5「(keep-root)」须更正（§15 m3）。

### K5 / D3(a)/D4 —— 七处 S7 构造点改 `resolveBuildSite`
| 分支（HEAD 行） | HEAD 节点来源 | 设计后 | 覆盖用例 | 核验 |
|---|---|---|---|---|
| target L290-291 | `descendStructureNode` → `buildDetachedValue`（union → 首可构造） | `{descendStructureNode, plan.node}` 直送 → `buildUnion` 值驱动 | (B1)(E1) | ✓ (B1) 实为 target 路径（无 union 穿越），K3 修 |
| record/parent fast L359-360 | `descendStructureNode(path)` | `childBuildSite({resolvedBoundary, plan.node}, key)` | 值位 union 同族 | ✓ S3 `drillStep` 已证键被声明 |
| record/parent legacy L386-387 | 同上 | 同上 | 两树分歧 | ✓ |
| array fast L453 | `resolvedBoundary.element` | `elementBuildSite({resolvedBoundary, plan.node})` | 元素 union | ✓ |
| array legacy L481-499 | `navigation` → `resolvedNode.element`（旧视角数组成员） | `navigation` 保留（live 目标 + array 核）；`elementBuildSite(resolveBuildSite(…, [], proposed))` 按**整个 proposed 数组**选成员 | (D) | ✓ 与 S6「整个 proposed 数组对 `plan.node`=union 校验」一致 |
| union array-* L547-565 | `arrayNav` → `resolvedNode.element` | `arrayNav` 保留；`elementBuildSite(resolveBuildSite(…, relPath, proposed))` | 同 (D) 族 | ✓ |
| union set L571-586 | `targetNav` → `targetStep.node`（终点旧视角） | `parentNav` 保留；`navigateLiveForSet` 仅可容许性；`resolveBuildSite(…, relPath, proposed)` | (A)(C1)(D4)(F)(K14) | ✓ |

- **逐步推演**（按 HEAD 源码 + 设计）：(A) `navigateLiveForSet(['v'])` 的 admitting 成员 = m0（视角盲匹配，`walk` 不核字面量值）但节点被弃用；`resolveBuildSite` 选 m1 ⇒ leaf ⇒ `'hello'`。(C1) admitting m1、值合法 m2 ⇒ YMap ⇒ `Y.Map`。(F) 终点 `enrichment` live 缺席 ⇒ 不读；walker Content→image→`enrichment` ref→Enrichment union ⇒ `buildUnion`→done ⇒ `Y.Map`。(D4-a) admitting m0、值合法 [1,2] ⇒ m1 `unknown` leaf ⇒ plain；D4-b ⇒ m1 YMap ⇒ `Y.Map`。**全部与 §12.2 断言一致。**
- **D4 读法**：`min{i : valueLegal(m_i)}` = 声明序首个值合法 = 基线 D2/D4 字面；与 `validateUnion` 段 2 接受序相同（候选按声明序首个零 issue）。**正确读法。**
- **OQ-5 裁决**：父位字段声明节点取自 proposed 值合法成员（与 D3(a) 同一 walker），无独立「短路分支」——D3(b)「目标位 `live === undefined` 时不进入视角匹配」被「终点从不视角匹配」**蕴含**（超集，方向一致）。**live-absent 极性未被遗漏**：K10（缺席 + 视角成员 == 值合法成员）与 K14（缺席 + 视角成员 ≠ 值合法成员，HEAD 红 F7）两极性均有锚。
- **覆盖完整性**：源码中不存在第七类「以旧视角选成员用于构造」的来源（`childNodeOf`/`descendStructureNode`/`mapChildNode` 仅定位；`resolveNode` 仅导航）。**SA6 §8.2 归属表全部落位。**

### K6 / OQ-3 —— 导航解耦；`navigateLive` 字节级保持
- `navigateSteps(…, true)`：循环体 L524-550 逐字沿用 + 循环后 `resolveNode(node, live, logical, resolve)` ⇒ 与 `navigateLive` 同语句序列。
- `navigateLiveForSet`：末步仍执行 `resolveNode(node, live, logical, resolve, [seg])`（**与 HEAD 末步 in-loop 调用相同的 hint**）+ 容器载体核 + `childNodeOf`（`resolved` 已为 map ⇒ 内部 `resolveNode` 立即返回，零视角匹配）；仅跳过 `live = parentLive.get(seg)` / `logical = …` 与循环后终点 `resolveNode`。**R-6/R-7/R-14 的每一步分类、文案（`mutation.ts:652/655`）、`path`（`navOrReject` 同 `plan.prefix`）零变化。**
- **AH-2(c) 推演**（anchors `:328-349`，fixture `LEAF_TERMINAL`，`documentWithRoot` 经 `createInitialDocument` 首可构造 ⇒ `a` 为 plain）：`parentNav(['a'])` 单段 hint 被 m0 的叶位容许（`admitsPath(leaf, segs, 1)` ⇒ `i >= segs.length` ⇒ true）⇒ 返回 `live` = plain；`targetNav(['a','q'])` 在 **union 步（i=0）** `resolveNode(union, …, ['a','q'])`：m0 `admitsPath(['a','q'])` 叶位不容许 `q`、m1 非视角匹配 ⇒ `admitting === undefined` ⇒ R-7。`navigateLiveForSet(['a','q'])` 同步同 hint ⇒ **同一 R-7**。删除终点核 ⇒ `parentMap` = plain ⇒ `commit.parent.set` TypeError ⇒ fatal 回归。**被否方案 A 的论证成立**（措辞「最后一步的 `resolveNode(map, …)`」不准，见 §15 m5）。被否方案 B（仅 `live===undefined` 短路）仍读旧值、且保留一个 S6 通过即不可达的 R-7 变体——否决成立。
- **设计自述「`carrierCompatible` 不改」**：`live === undefined ||` 放行句保留；由终点不视角匹配封闭 (F) 入口——与基线 D6「由 D3(b) 短路而非 D4 拦截」一致。

### K7 / OQ-7 —— D6 回写目标
- grep 亲证：`task_doc-runtime-materialize-root_design.md` L46（D5 决策行）「首个成功成员胜」、L413（§4.3 `rootEntries`）「首个成功成员胜（实证 T12）」、L454（§4.4 `buildUnion`）「首个构造成功者胜」；`task_doc-runtime-extract-yjs-snapshot_design.md` §4.4 = 「结构树 ref 解析（D8）」（L338）、§4.5 = 「union 试验语义（D5）」**提取侧**（L366，#482 R2.4 已修订）。
- 基线 D6 括注「`buildUnion` 构造试验 D5『首个成功成员胜』」是**内容锚**，唯一命中 materialize 记录 §4.4；基线 L8 同一指针笔误。**按内容命中正确**；设计五处显式登记、不改基线——处置得当（§16 面 1）。
- 回写清单（§4.4 伪码/正文、L46、§4.3 L413、R2.5 块）与源注释文本（`extract.ts:438-441`、`carrier.ts:19/37`、`detached-build.ts` 头注、`materialize.ts:25-26`）均与 HEAD 现注释逐行对应（亲证）。

### K8 / OQ-12 —— E204/E205 触达集对账
- **E205 (F) 族消失——已证**：`undefined` live 进入 `matchesView`→`walk(member, undefined)`→`carrierMismatchIssue`→`carrierOf(undefined)===null`→`throw Error` 的唯一 S5/S6 可达入口是 `navigateLive` **循环后**终点 `resolveNode`（`live` = 终点旧值）。循环内每一步的 `live` 是该步容器：i=0 为 `boundaryLive`（S4 `navigateHops` 对 hops 段缺席即拒；prefix 为空时恒 ROOT Y.Map），i≥1 为前一容器 `.get(seg)`（S6 `relNavigate` 对中间容器缺席先拒「中间容器缺失」）；`arrayNav`/`parentNav` 终点亦为 S6 已证在场容器。S5 `walk` 对缺席字段 `continue`（`extract.ts:125-126`）⇒ 边界内 absent optional union 字段不触发。**无其它入口。**
- **E204 新增 throw 仅手造派生物可达——已证**：见 K2 的 IR 穷举；`derived.values['ROOT']` 缺失由 E310 + `evaluate` 保证不出现（vfsl `descendValues:487` 同款 `InternalError`）。各入口收编：`mutation.ts:220` / `materialize.ts:149` / `replace.ts:145` 均 `DerivedInvariantError` → **E204**；⑥ scratch（`install-verify.ts:127-131`）→ **E201 变体 D**（设计 §7.3 未列，§15 m6）。
- **R-7 终点无 hint 变体「S5/S6 通过即不可达」——论证成立**：phase-1 合法基线上，边界 live 对某成员 M 合法 ⇒ M 是 S5 `trialMember` 接受者 ⇒ 合并视角 = ∪ 接受者视角 ⊇ M 视角 = live 全部在场键（walk 只发在场声明键）⇒ 合并视角 = live 键集 = M 视角 ⇒ M 视角匹配 ⇒ 无 hint `resolveNode` 必得 `first`。多接受者合并视角 ≠ 任一成员视角 ⇔ 键跨成员分布 ⇔ 非法值 ⇔ S6 先拒。**成立。**
- **对账表措辞失实**（§15 m2）：「变体随 `targetNav` 退役」——变体本身仍在 `navigateLive` 循环后 `resolveNode`，经 `parentNav`（L571，**AH-2(a)** 非法基线 delete → R-7 即此变体，anchors `:284-312` 亲证）、`arrayNav`（L547）、array-legacy `navigation`（L481）与死代码 `prepareCommit`（L440/L465）**保留且可达（phase-1 之外）**；退役的只是 set 终点这一个调用点。

### K9 —— A-6 扩容
- `CASES` +14（含 E3 / C1′ / OQ-5 族）、维度 2 对全部成功用例启用（整 ROOT）、链式/负控/绿锁/P2 进契约文件——基线 §3 七条全部落位。
- 红证据分类正确：K2/K4/K8/K9/K9′/K11/K12/K14 在 HEAD 的红**仅由维度 2 观测**（维度 1 决策等价 + 快照等价均绿）——SA6 CE4 已证 helper 原型对此敏感。
- 既有 40 条在 HEAD 维度 2 全绿的前置核（红-1 阶段）是正确的零伪报保险；本评审逐条推演 #482 嵌套 rect/circle-first、a-first 数组、AH-3 两种声明序、AH-4、AH-5 等代表形态，值合法成员与首可构造成员一致 ⇒ 预期全绿。

---

## 7. 设计内部一致性

| 检查项 | 结果 |
|---|---|
| 正文 ↔ 伪代码 ↔ 接口表（§8.1）↔ 附 A | 一致：`BuildSite` / `resolveBuildSite` / `childBuildSite` / `elementBuildSite` / `navigateLiveForSet` 签名三处同形；`buildTopEntries` 签名不变三处同述 |
| §7.4 R-f「终点构造仍经 `buildUnion` 的同款回落」 | **对可达形态成立**：`kind='union'` 恒有 `relPath.length ≥ 1`（`boundaryAt ≤ full.length-1`）⇒ union-set 终点 union 经 `childBuildSite` 到达后仍交 `buildDetachedValue`→`buildUnion`；target 分支直送 union site；`relPath=[]` 的 walker 调用只在 array-legacy（终点为数组成员，元素 union 另经 `buildUnion`）。但**正文未显式写出 walker 起点归一化**（§15 m4） |
| §7.4 R-f「walker 取 0 … 不以 E204 处理」 | 成员 0 若不声明下一段 ⇒ `DerivedInvariantError`（§7.3 规则 5）⇒ **E204**——与「不以 E204 处理」字面不符（P1 不可达域，§15 m4） |
| §9.2 ↔ §7.7 ↔ 代码 | 「变体随 targetNav 退役」与保留的 `navigateLive` 循环后 `resolveNode` 不符（§15 m2） |
| §2.4/§7.5/§10「(keep-root)」 ↔ `schema-replace.ts` | 失实（§15 m3） |
| §12.3 helper 规格 ↔ §7.3 规则 5 | helper 侧漏 `optional` 解包（§15 m1） |
| §12.2 K 表 ↔ SA6 §12.2 | K 编号承接一致；新增 K5′/K9′/K14 有 OQ 依据 |
| §12.4 门 ↔ §12.6 AC 矩阵 ↔ AC 八/九条 | 九条全部有门；门 1–9 命令与 SA6 §12.1 同口径 |
| §13.3 R-batch 示例 | 本轮核：HEAD 下 op2 孤立 proposed 首可构造 = 成员 0 ⇒ 同一错误载体 ⇒ **预存在类、非本票引入**；登记而不加锁测试正确 |
| 死引用 / 旧 API | 未发现；行号锚点与 HEAD 逐一相符（§6 各表） |

---

## 8. 状态机与并发攻击

| ID | Initial state | Trigger | Expected behavior | Design gap | Required revision |
|---|---|---|---|---|---|
| SM-1 | 合法基线，union 边界 set，目标位 live 缺席 | `applyValidatedMutation` | `ok:true` + 1 update + 正确载体 | 无（终点不读 live；K10/K14） | — |
| SM-2 | 合法基线，union 边界 set，目标位 live 为错误载体（存量 R-legacy） | set 整值 | 4(iii)：不读旧载体，合法写入修复 | 无（HEAD A-7 锚同款；`navigateLiveForSet` 末步仅核**父容器**） | — |
| SM-3 | 合法基线，批量信封兄弟 set 共享 union 边界 | `{ops}` | 阶段 C 组合后逻辑合法；载体按孤立 proposed 选 | **预存在残余**（HEAD 同款）；设计登记 R-batch、不加锁测试 | 登记（Host/Controller）；AC2 登记文本限定单操作 |
| SM-4 | 事务内 observer 抛错 | S8 commit | loud 传播（INV-5） | 无变化（§9.3） | — |
| SM-5 | 并发调用 | 同步函数 + `assertOutermostTransactionContext` | 不变 | 无变化 | — |
| SM-6 | 一切拒绝先于 live 写 | S3–S7 任一失败 | 零 update + 字节不变 | 新增决策（`pickUnionMember`/`resolveBuildSite`/`navigateLiveForSet`）均在 prepare 期、事务外 | — |

无新增状态机、无缓存、无 committed-generation（§8.2）；detached 失败产物不集成任何 doc。

---

## 9. 错误与恢复攻击

| ID | Failure | Current design behavior | Risk | Required revision |
|---|---|---|---|---|
| ER-1 | 值合法成员构造失败（JSON 域：`unknown` 位 Date/bigint/NaN/内嵌 Y 类型） | 直接返回该成员 F5（OQ-6 不重试） | 无——与 HEAD 同为 F5；重试只会降级为 F6 | — |
| ER-2 | 无值合法成员（parity 违反） | builder 回落首可构造 + F6；walker 成员 0 | P1 不可达；**walker 回落的真实失败形态是 E204**（成员 0 缺段）而非「不以 E204 处理」 | §15 m4：如实陈述或改 walker 回落为「首个声明下一段的成员」 |
| ER-3 | 两树分歧（kind 对 / 成员数 / ROOT 别名 / 值 ref） | `DerivedInvariantError` → 各入口 E204；⑥ → E201-D | 手造专属；可达集不扩张 | §15 m6：补 ⑥ 收编分类 |
| ER-4 | R-7/R-14 导航拒绝 | `UnionViewMismatchError` → `navOrReject` → `ok:false` 无码 | 文案/path 零变化；AH-2(a)(c) 锁 | — |
| ER-5 | 非法 payload（N1/N4/N5） | S6 拒绝，不到达 S7 | P2 外部证据（path 指向 payload、0 update） | — |
| ER-6 | 静默伪成功 | 维度 2 使错载体可观测；S9 逻辑比较不受影响 | 无 | — |

正常路径不变量（决策等价 / 1 update / 零写入 / 字节不变）无 fallback 掩盖。

---

## 10. 契约影响审查

| API or contract | Missing or weak caller handling | Evidence | Required revision |
|---|---|---|---|
| `buildDetachedValue` 第 2 参类型变更 | 9 处调用全部改 `BuildSite`（§7.6 表 + §7.8 死分支） | grep 亲证 9 处 | — |
| `buildTopEntries` 行为变化（值驱动） | 六处调用零 diff；validate-then-build 全部成立 | §2 亲证 | — |
| `navOrReject` 四处调用点 | L579 换 `navigateLiveForSet`，同包装同 prefix | `mutation-local.ts:101-116/579` | — |
| `prepareCommit` 死分支 | 最小可编译修订；`derived.values['ROOT']!` 非空断言与 builder 守卫不同款 | `mutation.ts:438-478` | 观察：改用同款 `DerivedInvariantError` 守卫（§15） |
| `install-verify.ts` ⑥ / `verifyPrepared` | 零 diff；逻辑比较 | `install-verify.ts:100-109/458-495` | — |
| `namespace-runtime/write.ts` | `!ok` 透传、fatal 透传；零 diff | #482 R11 | — |
| 公共面（`index.ts`、`MutationIssue`、`ApplyValidatedMutationResult`） | 零 diff | `index.ts:13-53` | — |
| 测试消费面（A-6 `vi.mock` 三处 pass-through 计数） | helper 的 `valueLegal` 经真实 `applyMutationAtBoundary`，不计入 `fullLogicalValidate` 计数 ⇒ A-1 三计数锚不受扰 | `issue-237-…:56-87` | — |

---

## 11. 架构一致性与惯例审查

### 责任归属
| Behavior | Expected owner | Design location | Assessment |
|---|---|---|---|
| 成员选择 / 值合法性 / 两树伴走 | 构造层（`detached-build.ts`，issue #88 单源） | K2/K3/K5 | ✓ |
| 终点不读旧值的导航 | 导航层（`mutation.ts`） | K6 | ✓ 共享循环体，非复制 |
| S7 编排 | `mutation-local.ts` | §7.6 | ✓ |
| 值语义解释 | vfsl（委托，不重写） | K1 | ✓ 分层保持 |

### 相似能力对照
| Similar capability | Existing implementation | Proposed design | Consistent or divergent | Reason |
|---|---|---|---|---|
| 结构 ref 解析 | `makeRefResolver`（`resolve.ts`） | 新私有 `resolveValueRef`（值树 `derived.values[name]` + 环守卫） | 一致（镜像） | 不同树，无复用可能 |
| 值树下钻 | vfsl `descendValues`（按语法路径，未导出） | `resolveBuildSite`（双树伴走 + proposed） | 有意分歧 | 语法路径对 union 段歧义（SA6 OQ-2 明禁） |
| 结构可容许性 | `admitsPath`/`probeUnion`（结构树-only） | 保留用于导航；构造位改 proposed | 一致 | D1 导航/构造分离 |
| 非测试 helper 文件 | `issue-436-array-fastpath-fixture.ts` | `issue-486-carrier-topology-helper.ts` | 一致 | vitest include 不收集 |
| 值合法性 oracle | 无（HEAD 从未计算） | 公共 `applyMutationAtBoundary` 合成 plan | 新能力，经公共接缝 | 零新 API |

### 单一事实源
| Fact | Authoritative source | Derived state | Drift risk |
|---|---|---|---|
| 「声明序首个值合法成员」 | `pickUnionMember`（walker + builder 共用） | 测试 helper 独立重实现 `valueLegal`（**有意的测试侧独立 oracle**） | 可接受：helper 漂移会在 A-6 全量上暴露 |
| 导航语义 | `navigateSteps` 共享循环体 | `navigateLive` / `navigateLiveForSet` 两个薄包装 | 无（同体） |

### 生命周期对称性
无新增 register/dispose、start/stop、subscribe、后台任务；detached 构造失败产物为 GC 垃圾（INV-1）。✓

### 平行机制检查
| Candidate duplicate | Existing path | Proposed path | Disposition |
|---|---|---|---|
| 第二套导航函数 | `navigateLive` | `navigateLiveForSet` | 非平行：同一循环体、仅终点读取策略不同；由 ADR-0007 4(iii) 要求 |
| 第二套值判别器 | vfsl `validateSubtree` | 无（委托公共接缝） | 未创建 ✓ |
| 第二套 ROOT 构造 | `buildTopEntries` | 无（签名不变、内部线程化） | 未创建 ✓ |

**架构偏离仅以「改动更少」解释的情况**：未发现。

---

## 12. 文件范围审查

| Path or scope issue | Evidence | Required revision |
|---|---|---|
| ALLOW 闭集：3 源码 + 3 注释 + `package.json` + 2 新测试 + A-6 + 1 设计记录 + 本设计 | §11 | 充分且最小：`install-verify.ts`/`replace.ts`/`create-initial-document.ts`/`schema-replace.ts` 因签名不变无需进 ALLOW ✓ |
| `extract.ts`/`carrier.ts`/`materialize.ts` 仅注释 | AC6 字面只点名 `carrierMismatchIssue` D9①；设计扩至 3 处「D6 相邻」注释 | 可接受（非静默、列于 ALLOW、避免源注释失真）；SA8 B1 同款 |
| DENY 与正文不冲突 | `docs/**`、`index.ts`、`install-verify.ts`、vfsl、下游、lockfile、extract 记录、历史 SA8 产物、零翻转锁测试 | ✓ |
| `domains/**` 未显式列入 DENY | ALLOW 闭集隐含 | 观察：可补一行（零 VFSL 触碰） |
| 门 8 零 diff 集 | 缺 `docs/vfsl docs/protocols docs/integration packages/doc-runtime/src/fatal.ts` 与 `git status --untracked-files=all` 同集 | 观察：采纳 SA8 RB-a |
| follow-up 未掩盖本任务必要项 | R-batch/R-legacy/R-dead/R-absent-intermediate/R-ctx 均为预存在或另票类 | ✓ |

---

## 13. 验收设计审查

| Requirement or risk | Proposed evidence | Gap | Required revision |
|---|---|---|---|
| 红 → 绿可证伪 | 红-1 先于任何生产改动；红集逐 K 列明（F7 / plain / Y.Map / R-7 / E205） | 无 | — |
| 维度 2 helper 规格 | §12.3 步骤 1–10 | **漏值侧 `optional` 解包**（SA6 §12.3 有、§7.3 规则 5 有）——按字实现首个 optional 字段即 `expect.fail('两树分歧')` | §15 m1 |
| 维度 2 union 对齐 / `valueLegal` | 索引对齐（`evaluate.ts:125/318`）+ 公共 seam | 无 | — |
| enum-vs-union 折叠 | `(leaf, union\|enum)` 走 leaf 规则 | 无；**修正了 SA6 的 `(union, enum)` 假设**（`typeCls === 'scalar'` 时结构侧已折叠 `leaf`，`evaluate.ts:123/316`） | — |
| 既有 40 条零伪报 | 红-1 在 HEAD 全量跑维度 2 必须 | 若红的升级路径未写明 | 观察：写明「任一红 ⇒ 停止、回设计」 |
| 零翻转锁 | 门 2/4/5/7 | 连带面若翻转不得改锁（SA8 B3） | 同意 B3 |
| 连带面标签 | §7.5 | keep-root 失实 | §15 m3 |
| 测试入口 | 根 `vitest.config.ts` include 覆盖 `packages/doc-runtime/test/*.test.ts`；helper `.ts` 不收集 | 无 | — |
| 测试纪律 | 零源码 grep、零 mock 被测对象、`issue.message toContain` 仅 R-7/域拒分类 | 无 | — |
| AC 九条 → 门 | §12.6 | 全覆盖 | — |

---

## 14. Required revisions（阻断：BLOCKER / MAJOR）

**无。**

---

## 15. Non-blocking observations（MINOR findings——可证伪、已路由；不阻断 `approve`，建议并入 SA8 已要求的设计原位文本修订轮）

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance | Route |
|---|---|---|---|---|---|---|
| **SA2-m1** | MINOR | 设计 §12.3 步骤 1–10 vs. §7.3 规则 5「值侧同名字段（`optional` 解包）」vs. SA6 §12.3「`optional`：值侧解包」 | 维度 2 helper 规格未写值侧字段 `optional` 包装解包；`valueOf(object)` 对可选字段产出 `{kind:'optional', value}`（`evaluate.ts:300`）⇒ 字面实现首个可选字段即 `(X, optional)` 不在允许对 ⇒ `expect.fail('两树分歧')` | §12.3 增一步：「map/Record 下钻：值侧字段 `f.value.kind==='optional' ? f.value.value : f.value` 后再入 kind 对齐；字段缺席由 `live.keys()` 自然跳过」 | 红-1「既有 40 条维度 2 全绿」仍为前置门；helper 与 §7.3 规则 5 同口径 | SA1（文本修订）/ SA3 |
| **SA2-m2** | MINOR | 设计 §9.2 E205 表末行「变体随 `targetNav` 退役」；`mutation.ts:552`（循环后无 hint `resolveNode`）经 `mutation-local.ts:571`（parentNav）、`:547`（arrayNav）、`:481`（array-legacy `navigation`）、`mutation.ts:440/465`（死代码）保留；anchors `:284-312` AH-2(a)（非法基线 delete → `parentNav([])` → 无 hint `resolveNode` → R-7） | 无 hint R-7 变体**未退役**：set 终点调用点移除，但变体本身仍在 `navigateLive` 循环后，对 phase-1 之外基线可达且被 AH-2(a) 锁定；SA8 R5/R17/R18 对账若按此表述会误判触达集收缩 | 改写为：「变体保留于 `navigateLive` 循环后 `resolveNode`（调用点 parentNav/arrayNav/array-legacy/死代码），逐字不变；set 终点调用点由 `navigateLiveForSet` 封闭；S5/S6 通过输入上不可达（合并视角 = 接受者视角之并 ⊇ 任一合法成员视角 ⇒ 必得 `first`），phase-1 之外可达（AH-2(a)）」 | 对账表与代码一致；AH-2(a) 仍在门 4 | SA1（文本）/ SA8（对账输入） |
| **SA2-m3** | MINOR | 设计 §2.4 L103、§7.5 L292、§10「`replaceSchemaAndRoot`(keep-root)」；`schema-replace.ts:224-231`（keep-root：extract + validate，无 `buildTopEntries`）vs `:233-238`（replace-root：validate → `buildTopEntries`） | `schema-replace.ts:237` 属 replace-root 分支；keep-root 不构造、不是连带面 | 标签改「`replaceSchemaAndRoot` replace-root 分支」；补一句 keep-root 存量错误载体属 R-legacy | 文本修正；门 5 套件不变 | SA1（文本；= SA8 B2） |
| **SA2-m4** | MINOR | 设计 §7.1 R-f「walker `undefined` → 成员 0」、§7.4「保持…『不以 E204 处理』…终点构造仍经 `buildUnion` 的同款回落」、§7.3 规则 5「结构查无字段 ⇒ `DerivedInvariantError`」；§7.6 array-legacy 行依赖 `resolveBuildSite(…, [], proposed)` 返回**数组成员** site | (a) walker 回落成员 0 若不声明下一段 ⇒ E204，与「不以 E204 处理」字面不符（P1 不可达域）；(b) 正文未显式写出「`resolveBuildSite` 先对起点 `normalizeSite`（含 `relPath=[]`）」——array-legacy 的 `.element` 依赖此；(c) SA8 B9 要求 R2.5 登记「不可检测 parity 违反 → 回落首可构造」，对 walker 不真 | §7.3 增「`resolveBuildSite` 入口先 `normalizeSite`（union 位按 proposed 选成员，`relPath=[]` 亦然）」；§7.4 R-f 改为「walker 回落 = 成员 0；其失败形态为 E204（两树分歧类，P1 不可达）」或改 walker 回落为「声明序首个声明下一段的成员」；R2.5 登记同步 | §7.1/§7.3/§7.4/附 A 四处一致；可达行为零变化 | SA1（文本）/ SA8（B9 登记） |
| **SA2-m5** | MINOR | 设计 §7.7 L328「R-7 领域拒绝发生在 `targetNav` 最后一步的 `resolveNode(map, …, hint=['a','q'])`」；`resolveNode` 对非 union 节点直接返回（`mutation.ts:646-648`），`admitsPath` 仅在 `probeUnion` 内调用；AH-2(c) 实际 throw 点 = i=0 的 union 节点 | 措辞不准（「最后一步」「map」）；实质论证（单段 hint 被叶位容许 ⇒ 删终点核 ⇒ TypeError）正确 | 改为「`targetNav` 在 union 位（i=0）的带 hint `resolveNode(union, …, ['a','q'])`」 | 文本修正；AH-2(c) 绿 | SA1（文本） |
| **SA2-m6** | MINOR | 设计 §7.3 规则 2「各入口既有 E204 收编：`mutation.ts:220`、`materialize.ts:145`、`replace.ts:145`」、§9.2 E204 表；`install-verify.ts:127-131`（`buildScratchInstall` 异常 → `e201D`，committed:true） | ⑥ scratch 侧对同一 `DerivedInvariantError` 的收编是 E201 变体 D（post-commit），不是 E204；收编表不完整 | §7.3/§9.2 补「⑥ scratch → E201 变体 D（既有通道；real 侧 ② 先于 ⑥ 构造，同一 derived 必先在 ② 抛）」 | 收编表四入口齐全（= SA8 RB-b） | SA1（文本） |
| **SA2-m7** | MINOR | 设计 §7.3 规则 2 允许对表无 `root`；`detached-build.ts:97-98` 现 `buildValue` 对嵌套 `root` 透传；`mutation.ts:647` `resolveNode` 解包 `root` | `normalizeSite` 规格对结构侧 `root`（手造嵌套）未写；site 化重写后可能从「E200 路径」漂为「两树分歧 E204」（均 fatal，手造专属） | §7.3 规则 2 增「结构 `root` → `.node`（两侧）后再入对表」 | 规格完备；手造专属 | SA1（文本） |

**其它观察（不构成 finding）**：
- §7.8 死分支 `derived.values['ROOT']!` 非空断言与 builder 的 `DerivedInvariantError('值树缺少 ROOT 别名')` 守卫不同款——建议同款（死代码，零行为影响）。
- §12.4 红-1 未写明「既有 40 条维度 2 任一红 ⇒ 停止、回设计」的升级路径（隐含）。
- DENY 可补 `domains/**`（零 VFSL 触碰）；门 8 零 diff 集可补 `docs/vfsl docs/protocols docs/integration packages/doc-runtime/src/fatal.ts` + `git status --untracked-files=all` 同集（SA8 RB-a）。
- AC2「嵌套写 204」登记文本应显式限定单操作链式（R-batch 排除）（SA8 B10）。
- D6 回写范围扩至三处「D6 相邻」源注释（`carrier.ts` / `detached-build.ts` 头注 / `materialize.ts` 头注）：非静默、列于 ALLOW、避免源注释在修复后失真——**认可**。

---

## 16. 设计 §16 五项残余裁决面——独立背书

| # | 裁决面 | 独立核验 | 背书 |
|---|---|---|---|
| 1 | **OQ-7 D6 文件指针** | 「首个构造成功者胜」在 `wiki/raw/` 唯一命中 materialize 记录 §4.4（L445/L454）+ L46 + §4.3 L413；extract 记录 §4.4 = ref 解析、§4.5 = 提取侧 D5（#482 R2.4 已修）。基线括注是内容锚；基线 L8 同一指针笔误。设计五处显式登记、不改基线、不改 extract 记录 | **背书**。若 Owner 坚持字面指针，最小补充是 extract 记录 §4.5（非 §4.4）一行前向指针——由 SA8/Host 裁量，不门禁 #486 |
| 2 | **OQ-4 范围 + 连带面可观察变化** | D2「全部构造」+ AC3 字面 + (E3) HEAD 红 + 基线 §1 L17 点名 `materializeRoot`；六处 `buildTopEntries` 调用全部 validate-then-build ⇒ P1 成立；变化仅载体、逻辑值不变；ADR-0007 条款 1「构造正确」+ 条款 2「carrier topology 属于符合 schema」+ L58「载体被严格区分」⇒ 兑现而非变更 | **背书**（附 m3 标签更正） |
| 3 | **#482 R9 两树正交让渡** | R9/D10/红线 2 的约束对象是导航 seam（`admitsPath` 等）与提取器；本票导航函数零 diff、`extract.ts` 仅注释；值树消费全部落在构造 seam，由基线 D2 L29 / D3(a) 显式授权；#482 设计 L47 把「值驱动的终段成员选择」让渡 T1 | **背书**：「本票授权、非 #482 回归」 |
| 4 | **#482 R5/R17/R18 对账** | E205 (F) 族消失（§6 K8 已证唯一入口）；E204 新增 throw 仅手造派生物（IR 穷举）；R17 既有抛出点文本/通道零 diff、新 throw 在新文件新位置；R18 4→3+1 同包装同 prefix | **背书结论**（E205 只收窄、E204 可达集不扩张、R-7 保留）；**对账表措辞须按 m2 修正**（变体未退役，仅 set 终点调用点封闭） |
| 5 | **D2 回落「不以 E204 处理」vs fail-loud** | 基线 D2 为 owner 显式权衡（E204 fatal 永久关写 ⇒ 503 代价）；无 ADR 条款要求该状态 E204；可检测两树分歧形态仍 E204（#237 §7.3 L234 类零变化）；P1/P2 锚定不可达；无需 ADR 注记（D5） | **背书**；**但 walker 回落的真实失败形态是 E204**，须在 §7.4 与 R2.5 登记如实陈述（m4），否则「不以 E204 处理」的登记对 walker 不真 |

---

## 17. 路由建议

- **Controller**：`approve`，进入 SA3；将 §15 m1–m7 并入 SA8 已要求的设计原位文本修订轮（B2/B7/B9 同批；m1 与 m4 为 SA8 产物未覆盖的新项，**m1 直接影响 SA3 的 helper 实现**，须在 SA3 开工前落稿）。
- **SA1**：原位修订 §7.3（m4 起点归一化 + m6/m7 收编与 `root`）、§7.4（m4）、§7.5/§2.4/§10（m3）、§7.7（m5）、§9.2（m2/m6）、§12.3（m1）、§12.4（红-1 升级路径）。
- **SA3**：按修订后 §12.3 实现 helper（务必含 `optional` 解包）；红-1 先在 HEAD 跑既有 40 条维度 2；门 0–9 全部如实记录。
- **SA4**：核对 B4/B5/B6/B11（导航 seam 零值树读取、`detached-build.ts` 零 `discriminator`、新 throw 仅 `detached-build.ts`、零 diff 集 tracked + untracked）。
- **Host/Controller 登记**：R-batch / R-legacy / R-dead；AC2 限定单操作链式；PR #485 指针修正转达；PR 不含 `Closes #483`。

`requiresConflictRecheck = false`（本评审未发现需要重新执行 ADR 冲突检查的新风险；全部 finding 为规格完备性与文本准确性）。
