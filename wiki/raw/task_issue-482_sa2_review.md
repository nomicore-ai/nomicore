# SA2 设计攻击评审 — issue #482（iteration 1 复评）

- dispatch `sa-8d7328a1-8ab3-4806-a0b6-452bdbadc1aa`（role `mabf-sa2`，phase `design-review`，iteration 1）
- Worktree `/home/wangjian/nomicore-fix-issue-482`，HEAD `6517fa4`（== `origin/main`）；本评审只读源码 / 测试 / ADR / SA8 产物，未运行测试、未改任何生产 / 测试 / 设计文件。原位更新 iteration 0 评审产物（`sa-a065e6e8…`）。
- 评审日期 2026-12-01。

## 1. Reviewed inputs

| 输入 | 路径 | 状态 |
|---|---|---|
| SA1 设计 iteration 1（829 行；§15 修订映射） | `wiki/raw/task_issue-482_design.md` | 已读全文 |
| 任务简报（票面「What to build」/ 裁决①–⑤ / AC / 范围边界） | `wiki/raw/task_issue-482.md` | 已读 |
| SA6 契约（32 用例；fixture `CONTENT_TEXT` 声明序 text→image→system→other） | `wiki/raw/task_issue-482_sa6_contract.md`、`packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts` | 已读 |
| A-6 等价矩阵（工作区含 7 个 #482 增补） | `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | 已读 |
| SA8 冲突报告（clear；RA1–RA3 必须；§3.1 两极性；§9 要求 `requiresConflictRecheck=true`）与 relevant_decisions（R1–R14） | `wiki/raw/task_issue-482_conflict_report.md`、`wiki/raw/task_issue-482_relevant_decisions.md` | 已读 |
| 上一轮 SA2 产物（reject：M-1 / M-2 + m-1…m-8） | `wiki/raw/task_issue-482_sa2_review.md`（iteration 0） | 本次修订输入 |
| HEAD 源码：`mutation.ts`（:109 `Path`、:173-226 prepareMutation、:236-320 批量、:420-475 prepareCommit、:510-605 navigateLive/resolveNode/childNodeOf）、`mutation-local.ts`（:305/:404 闸门、:448-569 四处 navigateLive）、`extract.ts`（:91-226 walk/walkUnion/trialMember）、`resolve.ts`、`fatal.ts:48-52`、`detached-build.ts:120-173`；vfsl `evaluate.ts:85-134` | `packages/doc-runtime/src/*`、`packages/vfsl/src/*` | 已读 |
| 设计记录行锚（§4.3 全景表：248 Record / 250 xml-fragment / **253 union**） | `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md:247-254` | 已核 |
| HEAD `it.fails/skip/only/todo` grep（`packages/doc-runtime/test/` 整目录） | 只读 grep | **空**（门 2 前提成立） |

## 2. Verdict：**approve**（0 BLOCKER，0 MAJOR，2 MINOR）

iteration 0 的两项 MAJOR 均已闭环：M-1 四项子要求 (a)(b)(c)(d) 经伪代码逐行推演成立（§6.3）；M-2 的「不在本票加固、扩范围让渡 T1」裁定**可接受**（§6.4 给出逐条检验）。本轮未发现新 BLOCKER / MAJOR；两项 MINOR（N-1 残留「后续嵌套写 E204」旧表述、N-2 AH-5(b) 不是 R-13 的区分性锚）均为文本 / 测试规格修正，不阻断实施。

`requiresConflictRecheck = true`：与 SA8 R5 / R6「实现后核对」绑定及设计 §16 一致；本轮 N-1 进一步修正了 SA8 将复核的失败语义事实（T1(B)(C) 残余在 #482 后是 R-7 400 而非 E204——触达集比设计所述**更窄**）。

---

## 3. 上一轮 Finding 闭环状态

| Finding | 要求 | 修订位置 | 闭环核验 | 状态 |
|---|---|---|---|---|
| **M-1(a)** | 递归非抛出；仅最外层抛哨兵 | §7.6.3 `probeUnion`（:373-391）/ `resolveNode`（:394-405）；§7.6.2 前提①；§10.2 R-12；§13.2 AH-4 | 对 `mutation.ts:547-563` 逐行比对：HEAD `:557` 在循环内递归且 `:562` 抛出；新 `probeUnion` 对 `ref(Inner)` 成员递归得 `{first:undefined, admitting:undefined}` 后**无 throw 路径**，外层 `for…of` 自然进入下一成员（S-1：`{kind:"c"}` 成员被尝试并选中）。`probeUnion` 自身不调用 `resolveNode`；全仓 `navigateLive` 活跃调用方仅 `mutation-local.ts:456/520/542/549` 四处（`:436/:461` 在 #237 后死代码），均经 `navOrReject`；`childNodeOf:597` 内部 `resolveNode` 只见非 union 节点（直返，不到抛出点）；批量分支（`mutation.ts:309-316`）复用 `prepareLocalMutation` → 同样被捕获并 fail-closed。哨兵若逃逸 → `instanceof DerivedInvariantError` → E204 安全默认（`mutation.ts:216`） | **closed** |
| **M-1(b)** | `hint = 剩余路径` + 数值段 / 更深路径消歧；不改变 HEAD 成功输入的成员选择 | §7.6.3 `admitsPath`（:353-368）+ `navigateLive` 循环（:408-413）；§10.2 R-13；§13.2 AH-5(a)(b)；A-6 增补 5 | S-2 推演：hint `[0,'y']` → `{x?}[]` 匹配但 `admitsPath(element,['y'],1)` false → `{y?}[]` 容许 → 选中 → `childNodeOf({y?},'y')` 命中。「不改变成员选择」证明：HEAD 成功 ⇒ 每步首个视角匹配成员声明下一段**且**其后路径在其子树可导航 ⇒ `admitsPath` 为真 ⇒ `admitting === first`；`admitsPath` 对 map 的 Record 优先 / 精确字段规则与 `childNodeOf:599-602` 同款，union 步之后 `childNodeOf` 不再因缺字段 E204。`hint` 前缀单调（容许更长 ⇒ 容许更短）⇒ `:542` 父位导航（`relPath.slice(0,-1)`）不会在 `:549` 目标导航可成功时误拒 | **closed**（但 AH-5(b) 示例不具区分性 → N-2） |
| **M-1(c)** | R-7 文案只陈述导航事实 | §7.6.3 `resolveNode` 两处 message（:401/:404）；`navOrReject`（:428）；§9 | 两文案均为「换根导航未找到「视角等于边界逻辑值[且子树可容许剩余路径 …]」的联合成员——无法定位写入位，零写入；可改为对该边界整体 set」，无「基线非法」断言；对 P6b（非法基线）与 R-14（合法基线）均为真；整体 set 恢复路径对两者都成立（`buildUnion` payload 驱动） | **closed** |
| **M-1(d)** | §10.2 补行；§13.2 补锚；引理补前提 | §10.2 R-12 / R-13 / R-14；§13.2 AH-4 / AH-5(a)(b) / AH-2(c)；§7.6.2 前提① + (v) | 三行齐备（可达输入 / HEAD / 仅提取修复 / 覆盖 / 裁决 / 锚）；AH-4 对照用例（`set content.x='q'` → S6 拒绝非 E204）成立：proposed `{kind:'c',z:'v',x:'q'}` 对 A/B 判别不匹配、对 C 未知字段 | **closed** |
| **M-2** | 扩 R-8/T1 范围含成员字段整值 set（S-3）并登记；或本 PR 修 | §1.1 排除项、§3 根因 3、§7.6.4 类 3/4、§7.6.5、§10.2 R-8 (A)–(D)、§10.5 T1 (A)–(E)、§13.3 门 8、§14.3 | 裁定接受（§6.4）。残留：§3/§7.6.4/§7.6.5/§10.5(B)(C)/§14.1 的「后续嵌套写 E204」是 iteration 0（`preferKey` 单段）下的残余描述，在 iteration 1 的 `admitsPath` 全路径规则下已变为 R-7 400 → N-1（MINOR） | **closed**（文本残留 → N-1） |
| m-1 | 门 2 grep 范围 | §13.3 门 2 | 扩为 `packages/doc-runtime/test/` 整目录；本人只读 grep HEAD 为空 | **closed** |
| m-2 | `prepareCommit` 死代码措辞；设计记录 union 行号 | §2.2、§7.6.3 调用点事实、§9、§11、§7.8（行 253） | `mutation.ts:195-200` 非空路径全走局部管线、`:428-432` replace-root 早返 ⇒ `:434-475` 不可达；设计记录 253 行经本人核验为 union 行（248 Record、250 xml-fragment）——SA1 对我 I-4 的校正正确 | **closed** |
| m-3 | lockfile 零 diff 门；base 对照机制；登记门 | §13.3 门 6 / 门 4 / 门 8；E9 | 门 6 含 `pnpm-lock.yaml`；门 4 写明 `.worktrees/base-6517fa4` 同命令对照与清理；门 8 实现报告附原文 → Host/Controller 登记 → 回填链接 → SA4 核对 | **closed** |
| m-4 | §4.5.4 终止性注记 | §7.8 A 表 §4.5.4 行 | 注记写明出口 1 递归与 `mergeUnionViews` 递归的终止依据（成员图无环 E106 + live 数组有限长度 + 快照深度） | **closed** |
| m-5 | E10 可证伪 | §13.1 E10 ①②③ | 三条 grep + 允许位置白名单（D5 被否栏 / §4.5.3 第 3 点 / R2.4 节）+ 禁区（行 16、§4.5.2 伪代码） | **closed** |
| m-6 | B17 登记 | §14.1「脏数据可观测变化」行；§7.8 §10 行 | 已登记为 ok:true（有损短路）→ E100 结构化返回 | **closed** |
| m-7 | `it` 计数与门 2 预期 | §12 ALLOW、§13.2 A 表、门 2 | 14 = AR-1(2)+AR-2+AR-3+AH-1+AH-3+AH-2(a)+(b)+(c)+AH-4+AH-5(2)+AD-13+AX-1；955 = 936 + 14 + 5；A-6 55/55 = 50 + 5 | **closed** |
| m-8 | 子类 `name` | §7.6.3 构造器 | `fatal.ts:51` 基类置 `'DerivedInvariantError'`，子类覆写必要且已写入 | **closed** |
| 观察 5 / 6 | `extract.ts:88-89` 陈旧 docblock；`extract-union-trial.test.ts:27-28` | §2.1、§7.8 B、E10 ③、§12 ALLOW | 纳入 K6 回写；`read.ts` 不 import extract 已核 | **closed** |

---

## 4. 需求覆盖

| Requirement（票面 AC / 裁决） | Design section | Assessment |
|---|---|---|
| 提取无损 / 嵌套两序 / 仲裁零翻转 / INV-4 补锚（AC 提取语义 4 条） | §7.1–§7.4（本轮零改动） | ✅ iteration 0 §6.1 独立核验成立，本轮复核未变 |
| 原 6 场景 + `set kind="system"` 400 + A-6 零 `it.fails`（AC 下游回归） | §13.1 E5–E7；A-6 +5 | ✅ |
| 三处消费面逐一列可达输入 + 覆盖/盲区（AC 审计 1） | §10.2 R-1…R-14（14 行，五类盲区） | ✅ 本轮补 R-12 / R-13 / R-14 后表完整；R-6(c) 与 AH-2(b) 的 HEAD 预期经 fixture 核验**正确**（`text` = members[0] 视角 `{kind:'other'}` 匹配但不声明 `rawType` → HEAD E204） |
| 每个盲区有裁决（AC 审计 2：加固+锚 / 显式让渡 / 另立 ticket + 评论登记） | §10.2 裁决列；§10.3；§10.5；门 8 | ✅ Ⅰ 让渡 R-4；Ⅱ/Ⅴ 加固 R-7；Ⅲ 加固 R-6；Ⅳ T1 + 登记。R-8 整族含 S-3 / SA8 两极性 / 数组元素变体 |
| 合法 union 边界 mutate 成功、不再 E201/E204 fatal（What to build L20） | §1.2 目标 6、§7.6、§7.6.4 类 0/1 | ✅ 合法基线导航 fatal 全消除（P1/P3/P6b/S-1/S-2/R-14）；T1 家族残余为 400 误拒 / 错误载体提交（非 fatal），且 HEAD 同款——范围在 §1.1 显式声明 |
| 文档回写含非方案 C 澄清；`extract.ts` 头注 | §7.8 A/B/C；E10 | ✅ |
| 版本 0.3.1；零 ADR 改动 | §12 / §13.1 E11–E12 / 门 6 | ✅ 零 diff 集 = RA1 全集 + lockfile + vfsl + 下游 + `index.ts` + `fatal.ts` |
| 验证门 | §13.3 门 1–8 | ✅ 可执行（门 2 目录级 grep、门 4 base worktree、门 6 零 diff 集、门 8 登记） |
| 范围边界 / 跨仓 | §7.7 / §10.3 / §14.3 | ✅ 未静默扩大：本轮修订只动 K5 seam 与审计文本，非目标 §1.3 增「不做值驱动的终段成员选择（T1）」 |

## 5. Owner评论覆盖

| Comment ID | Updated at | Design section | Assessment |
|---|---|---|---|
| 7302861101（MEMBER） | 2026-12-01T06:25:47Z | §4 全表 17 行（裁决①–⑤ / 范围边界 / AC 四组 / 验证门 / 备选 / Hub 侧 / Proposed AC 3、5） | ✅ 未退化：Comment ID 与 `updated_at` 每行在位；裁决⑤（审计并入本票）由 §10 兑现；「另立 ticket 并在 issue 评论登记」由门 8 兑现 |

## 6. 上游事实与SA8约束

| Fact or constraint | Design response | Assessment |
|---|---|---|
| SA6：契约 32 用例 HEAD 15 红；A-6 6 红；受裁决修订 `extract-union-trial` | §5 / §7.3 / §12 ALLOW | ✅ 不变 |
| SA8 RA1（零 diff 集扩全集）| 门 6 / E12 | ✅ |
| SA8 RA2（R-7 不可分离；R-6 可分离由 SA2 裁） | §10.4 | ✅ 本评审维持 iteration 0 §8 立场：R-6 不退回让渡 |
| SA8 RA3 / R6（两极性登记） | §7.6.4 类 3/4、§7.6.5、§10.2 R-8/R-11、§10.5 T1(A)(C)(E)、E17 | ✅ 已登记并裁定让渡；**残余事实描述需修正**（N-1：#482 后后续嵌套写为 R-7 400） |
| SA8 RA4–RA7（建议） | §6 R10 出处校正、§7.9 RA5 措辞、§7.8 B RA6、R2.4 交叉引用 RA7 | ✅ |
| SA8 §9：`requiresConflictRecheck` 须为 true | §16 | ✅ 本评审同判 true |
| ADR-0007 #237 条款 4(ii)/(iii)/(iv)、条款 5 错误分类表 | §6 / §9 | ✅ R-7 使 E204 触达集只收窄；两树分歧（`resolve` 抛错、载体不一致、非 union 缺字段）仍 E204；本轮 N-1 表明收窄幅度大于设计所述 |
| doc-runtime AGENTS：公共面只经 `index.ts`；mutation 契约变更跑根 typecheck/test | §0 / §12 / 门 3-4 | ✅ `UnionViewMismatchError` 从 `mutation.ts` `export`（供 mutation-local `instanceof`）但不经 `index.ts`；public-surface guard 只枚举 index 命名空间 |

### 6.1 `requiresConflictRecheck` 取值

**true 恰当**。理由：(a) SA8 R5 / R6 为「实现后核对」绑定，§16(a)(b)(c) 列出的待核面（E204 触达集、R-7 无稳定码 / `path=[...plan.prefix]` / 零 update、R-6 选择器家族、`declaresKey→admitsPath` 规则变更、R-14 新归类）均需对照实现核对；(b) 本轮 N-1 修正了失败语义事实（更窄），正是 SA8 复核时要确认的；(c) 零 ADR / 规范 diff 与 INV-4 不触发新检查。

### 6.2 `probeUnion` 新行为面核验

| 面 | 结论 |
|---|---|
| 「无匹配」由 throw 改为返回 `{first:undefined, admitting:undefined}` | 唯一消费方 `resolveNode`（唯一抛出点）：`hint===undefined` → `first` 为空抛哨兵；`hint` 设定 → `admitting` 为空抛哨兵。四处活跃调用方经 `navOrReject` → `ok:false`；死路径 `prepareCommit` 若逃逸 → E204 安全默认 |
| fast path / 非 union 路径 | 闸门（`mutation-local.ts:305/:404`）零改动；`resolveNode` 对非 union 节点在调用 `probeUnion` **之前**直返（:397），不新增视角校验 ⇒ 非 union 路径行为逐字同 HEAD；`path.slice(i)` 每步一次小分配 |
| `first` 在提前 `break` 时的正确性 | `admitting ⊆ 匹配` ⇒ break 前 `first` 必已赋值；声明序首个匹配语义与 HEAD 同 |
| 递归成本 | `admitsPath` 纯结构、`some` 短路、segs 严格缩短；`probeUnion` 对嵌套 union 菱形最坏指数于嵌套层（§14.1 已登记；与 `walk` 同级）；有 hint 时可能比 HEAD 多走「匹配但不容许」的成员（每步 ≤ m） |
| B17 throwing getter 的新暴露 | 无：S5 的新 `walkUnion` 已对全部成员 `walk`，S7 `matchesView` 重复同一 walk 不会首次触发新 getter |
| `admitsPath` 终态种类 | `leaf/plain/xml-fragment → false` ⇒ 被 hint 选中的成员不会在后续步触发「穿越不可下钻」E204；R-14 由哨兵归类 |

### 6.3 M-1 四项子要求逐条推演（对 HEAD 源码）

- **(a) S-1**（`Content = Inner | C`，`Inner = A | B`，live `{kind:'c',z:'v'}`，`set content.z='w'`）：S5 并集 = C 视角；`probeUnion(Content)`：`ref(Inner)` → `probeUnion(Inner)` → A/B 视角 `{kind:'c'}` ≠ → `{∅,∅}` → 外层继续 → C 匹配且 `admitsPath(C,['z'])` 真 → 选中 → `childNodeOf(C,'z')` 命中 leaf → ok:true。HEAD `:557` 递归内 `:562` 抛出 → E204（红）。✅ **(b) S-2**：见 §3 M-1(b)。✅ **(c)** 文案无基线断言。✅ **(d)** 行 / 锚 / 前提齐备。✅

### 6.4 M-2 裁定（不在本票加固、扩范围让渡 T1）——**可接受**

| 检验项 | 结论 | 依据 |
|---|---|---|
| 是否真的「不新增 fatal」 | **是** | ① 提取修复唯一新 fatal 路径 P6b（HEAD 400 → 仅提取 E204）被 R-7 收回为 400；② R-6 新入口（类 3）把 HEAD 即时 E204 变为提交，其「后续嵌套写」在 iteration 1 规则下为 **R-7 400 而非 E204**（leaf 成员匹配但不容许下钻；YMap 成员因载体错位不匹配视角）——比设计所述更轻；③ 类 4（S-3 F7 400）与 HEAD 逐字同；④ B17 getter → E100 结构化 `ok:false`，非 namespace fatal；⑤ HEAD 成功输入零改变（§3 M-1(b) 证明） |
| 与 AC「每个盲区有裁决」相容 | **相容** | 「另立 ticket + 在本 issue 评论登记」是票面明列的三种裁决之一；R-8 整族 + R-11 + RA3 两极性 + 数组元素变体全部落入 T1 正文（§10.5 可直接取用） |
| 与「合法 union 边界 mutate 成功」相容 | **相容（须按 §1.1 范围声明理解）** | 票面 L20 的核心是「不再触发 E201/E204 fatal」；S-3 是同键异载体 schema 上的合法写 **400 误拒**，HEAD 同款、与 #482 根因无关、非 fatal；§1.1 / §1.2 目标 6 / §7.6.5 残余风险 / §14.3 均显式声明；绕开路径（整体 set）成立 |
| 正确修法须值驱动、半修引入双事实源 | **成立** | `detached-build.ts:126-128` leaf/plain 对任意 JSON 宽容 ⇒ 纯结构判据不可区分同键异载体；「构造侧 union 化」半修会形成导航 / 构造两套成员选择；值驱动需扩 A-6 等价矩阵（§10.5 修法方向已写） |
| T1 登记可执行 | **可执行（过程门）** | 门 8：实现报告附 §10.3 原文 + §10.5 正文 + 跨仓清单 → Host/Controller 发帖并另立 ticket → 回填链接 / 票号 → SA4 核对可查；SA3 无发帖权限的事实已如实登记 |
| 是否仍须本 PR 修 | **否** | 预存在、正交、非 fatal、修法超 PR 体量；强行纳入会改变 ADR-0007 条款 1 的实现语义且缺独立等价矩阵。**但 T1 正文须以 #482 后的真实行为描述残余**（N-1） |

---

## 7. 设计内部一致性

| # | 检查 | 结论 |
|---|---|---|
| I-1 | `walkUnion` / `mergeUnionViews` 与 §7.8 回写表、§9、§11 一致 | ✅ 本轮零改动 |
| I-2 | §7.6.3 伪代码 ↔ HEAD `mutation.ts:547-605` 签名 / 调用方 | ✅ `resolveNode` 增可选 `hint`；`navigateLive` / `childNodeOf` 签名不变；`childNodeOf:597` 内部调用不到抛出点 |
| I-3 | 四处 `navigateLive` 调用 ↔ `navOrReject`；array legacy prefix = 完整路径 | ✅ `:456/:520/:542/:549` |
| I-4 | §7.6.2 引理前提① + (v) ↔ §7.6.1 五种形态 ↔ §10.2 R-6/R-12/R-13/R-14 | ✅ 一致 |
| I-5 | §7.6.4 类 3 / §7.6.5 残余 / §10.5 T1(B)(C) / §14.1「后续嵌套写 E204」 | ⚠️ **N-1**：iteration 0 `preferKey` 单段规则下的残余描述未随 `admitsPath` 全路径规则重算；#482 后为 R-7 400 |
| I-6 | §7.6.3 / §7.9 对「更深路径」的论证示例 `{a?:{x}}[] \| {a?:{y}}[]` + `set u.0.a.y` | ⚠️ **N-2**：两成员视角不同（`[{a:{}}]` vs `[{a:{y:1}}]`）→ 仅提取修复即消歧，示例不区分「全路径 hint」与「只取下一段」；AH-5(b) 同理不锚 R-13 |
| I-7 | ALLOW/DENY ↔ 新增锚文件 14 `it` + A-6 +5 ↔ 门 2 预期 955 | ✅ 一致；DENY 冻结契约文件、`index.ts`、`fatal.ts`、vfsl、下游、lockfile、规范全集 |
| I-8 | 0.3.1 / 零 ADR / Owner 评论表 | ✅ 未退化（§4 / §12 / E11–E12） |
| I-9 | §0 把 `admitsPath` / `probeUnion` 标为 `@internal`，§12 标为私有 | 观察：§12 精确（仅 `UnionViewMismatchError` export）；§0 措辞略松，不影响实施 |
| I-10 | §7.8 C 头注行列 R-6/R-7/R-12/R-13 漏 R-14 | 观察：可在 SA3 落笔时补齐 |

## 8. 状态机与并发攻击

同步 API、无新状态；R-7 拒绝先于任何 live 写（S7 在 S8 事务外）；`probeUnion` / `admitsPath` 只读、`walk` 试验产物丢弃。本轮新增推演：

| ID | Initial state | Trigger | Expected behavior | Design gap | Required revision |
|---|---|---|---|---|---|
| S-7 | 合法基线；union 步首个匹配成员声明下一段但其子树不容许更后段；后位成员容许 | 多段路径 set | ok:true（HEAD E204） | 无（类 1） | — |
| S-8 | 类 3 错误载体提交后（live `v` 为 plain、按值合法成员为 YMap） | 后续 `set content.v.q=2` | HEAD E204；**#482 后 R-7 400**（leaf 成员不容许下钻；YMap 成员 `walk` 载体错位不匹配） | 文本误述为 E204 → N-1 | 修正 §7.6.4/§7.6.5/§10.5/§14.1 文本 |
| S-9 | 父位导航（`relPath.slice(0,-1)`）先于目标导航执行 | 目标路径可容许 | 父位不误拒 | 无（hint 前缀单调） | — |
| S-10 | 批量信封共享 union 边界 | 逐操作 prepare | 单操作哨兵 → 聚合 fail-closed 零写入 | 无（`mutation.ts:309-317`） | — |

## 9. 错误与恢复攻击

| ID | Failure | Current design behavior | Risk | Required revision |
|---|---|---|---|---|
| E-1 | 合并不可达态 | throw → E100 / E205 / E201-D | 不变 ✅ | — |
| E-2 | R-7 / R-14 哨兵 | `{ok:false}`、`path=[...plan.prefix]`、事实文案、零 update；恢复 = 整体 set（payload 驱动 `buildUnion`） | ✅ 对 P6b / R-14 文案均为真 | — |
| E-3 | 哨兵逃逸（不可达） | `instanceof DerivedInvariantError` → E204 | 安全默认 ✅ | — |
| E-4 | T1(B)(C) 残余分类 | 设计写「E204」，实际 R-7 400 | 文本与实际不符 → N-1 | 同 N-1 |
| E-5 | 回滚 | revert 整 PR；R-6 可单独 revert、R-7 不可 | ✅ | — |

## 10. 契约影响审查

| API or contract | Missing or weak caller handling | Evidence | Required revision |
|---|---|---|---|
| `resolveNode(node, live, logical, resolve, hint?)` | 无：可选参数向下兼容；死路径 `prepareCommit:446` 不传 hint 行为不变 | `mutation.ts:446/521/544/557/597` | — |
| `navigateLive` 内部 hint 传递 | 四处调用方签名不变，仅内部每步 `path.slice(i)` | `mutation.ts:520-544` | — |
| `UnionViewMismatchError`（mutation.ts export，不经 index） | `mutation-local.ts` 需 import；public-surface guard 不枚举 | §12 | — |
| `DerivedInvariantError` 基类 | 不动（DENY `fatal.ts`） | `fatal.ts:48-52` | — |
| `resolve` 抛错通道 | `resolve.ts` 抛 `DerivedInvariantError`（→ E204）；extract.ts 另有抛 `Error` 的同名实现（→ E205）——引理 (vi) 已覆盖两通道 | `resolve.ts:25/33`；`extract.ts:243/251` | — |
| namespace-runtime 写槽 | R-7 经 `!result.ok` 透传；不置 `state.fatal` | §11 | — |

## 11. 架构一致性与惯例审查

### 责任归属
| Behavior | Expected owner | Design location | Assessment |
|---|---|---|---|
| 并集深合并 | `extract.ts` `walkUnion` | §7.1/§7.2 | ✅ |
| 导航成员消歧（结构可容许性） | `mutation.ts` `resolveNode`/`probeUnion`/`admitsPath` | §7.6.3 | ✅ 与 vfsl `drillStep`「任一成员出现即存在」同向；Record 优先规则与 `childNodeOf` 同款 |
| 领域拒绝转换 | `mutation-local.ts` S7 `navOrReject` | §7.6.3 | ✅ 复用既有 S5/S6 领域失败出口 |
| 值裁决 | vfsl（零改动） | §7.5 | ✅ |

### 相似能力对照
| Similar capability | Existing implementation | Proposed design | Consistent or divergent | Reason |
|---|---|---|---|---|
| 私有 `renderPath` | `install-verify.ts:18` 私有重定义先例 | mutation.ts 私有 6 行 | 一致 | — |
| 崩溃边界 / 哨兵 | `DerivedInvariantError` 子类 → E204 | `UnionViewMismatchError` 子类 → S7 捕获 | 一致 | — |
| vfsl `drillStep` union 展开 | 不提前失败（`validate-patch.ts:166-169`） | `probeUnion` 非抛出 | 一致（iteration 0 为发散，已修） | M-1(a) |

### 单一事实源 / 生命周期 / 平行机制
无第二事实源、无生命周期变化、无平行通道。R-6 只决定沿哪个成员下钻，不复制 validate。

## 12. 文件范围审查

| Path or scope issue | Evidence | Required revision |
|---|---|---|
| ALLOW 覆盖 §7 全部写入点（extract.ts / mutation.ts / mutation-local.ts / package.json / 锚文件 / A-6 / 设计记录 / 本设计） | §12 | — |
| DENY 封闭且与正文一致（含 `fatal.ts`、`index.ts`、契约文件、`task_237_design.md`） | §12；§7.8 RA7 注记落 R2.4 节 | — |
| follow-up（T1）不掩盖本任务必要项 | §7.6.5 四条理由 + §6.4 裁定 | — |

## 13. 验收设计审查

| Requirement or risk | Proposed evidence | Gap | Required revision |
|---|---|---|---|
| E1–E7（契约 + A-6 +5） | 55/55；oracle 以全量 proposed 校验为基 | ✅ 五个增补的 seed 均为合法 base、oracle 均为 ok（逐条核） | — |
| E8/E9 审计 + 裁决 | §10.2 14 行；门 8 登记 | ✅ | — |
| E10 三条 grep | 允许位置白名单 | ✅ 可证伪 | — |
| E11/E12 版本 / 零 diff | 单行 diff / 零 diff 集 | ✅ | — |
| E13 AD-13 / E14 AX-1 | 并集 `putSnapshotKey` / 非方案 C | ✅ | — |
| E15 锚 AH-1/AH-2(a)(b)(c)/AH-3/AH-4/AH-5 | HEAD 预期逐条核验 | AH-2(b) HEAD 红成立（`text` 成员视角匹配、不声明 `rawType`）；AH-2(c) 为 R-7 400（m2 因载体错位不匹配视角，仅 m1 匹配且 `a` 为 YLeaf）；**AH-5(b) 不区分 R-13** → N-2 | N-2 |
| E16 / E17 | 不测不可达 / 类 3 不锚 | ✅ | — |
| 门 2 计数 955 / 目录级 grep | 936 + 14 + 5 | ✅ | — |
| 门 4 base worktree 同命令 | `.worktrees/base-6517fa4` | ✅ 机制明确 | — |

## 14. Required revisions

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance |
|---|---|---|---|---|---|
| **N-1** | MINOR | §3 根因 3(ii) L110「后续嵌套写 E204」；§7.6.4 类 3 裁决列 L445「后续 `set content.v.q` → E204 … 残余 = 后续嵌套写 E204」；§7.6.5 L459「错误载体提交（后续嵌套写 E204）」；§10.5 T1 (B) L620「随后 `set a.inner.v.q = 2` → E204」、(C) L621「随后 `set content.v.q = 2` → E204」；§14.1 L769 同句 | 该残余是 iteration 0 `preferKey` 单段规则下的推论（选中 leaf 成员后下一步「穿越不可下钻」）。iteration 1 的 `hint = 剩余路径` + R-7 下推演：`set content.v.q=2` 时 leaf 成员（`v?: string`）视角匹配但 `admitsPath(v→q)` 为假；YMap 成员 `walk` 对 plain `v` 载体错位 → 不匹配 → `admitting === undefined` → 哨兵 → **ok:false 400**（HEAD 为 E204）。设计正文把 #482 后的残余误记为 fatal，与 §7.6.5 理由 4「不新增 fatal 入口」自相矛盾；T1 正文（门 8 登记物）复现不可复现 | 五处改为「后续嵌套写 → R-7 领域拒绝（ok:false，HEAD 为 E204）；恢复 = 对该边界整体 set」；T1 (B)(C) 注明「#482 后该后续写为 400 文案『…子树可容许剩余路径…』；HEAD 为 E204」；§3 根因 3(ii) 的「后续嵌套写 E204」限定为 HEAD 描述 | `grep -n "后续嵌套写 E204" wiki/raw/task_issue-482_design.md` 命中行均带「HEAD」限定；T1 正文 (B)(C) 含「R-7」或「400」；§7.6.4 类 3 裁决列无「E204」作为 #482 后结局 |
| **N-2** | MINOR | §13.2 AH-5(b) L729（`{ a?: { x: number } }[] \| { a?: { y: number } }[]` + `[{a:{y:1}}]` + `set u.0.a.y=2`，「含 R-13 绿」）；§7.6.3 L418 与 §7.9 L521 用同一示例论证「全路径 hint 优于只取下一段」 | 该示例两成员视角不同（m1 `[{a:{}}]`、m2 `[{a:{y:1}}]`）→ S5 并集 = m2 视角 → S7 仅 m2 匹配 → **仅提取修复即绿**，hint 不参与；它既不锚 R-13，也不能证否「只取下一段」的最小修 | AH-5(b) 改为同视角深路径：`type ROOT = { u: { a?: { x?: number } }[] \| { a?: { y?: number } }[] }`，seed `{u:[{a:{}}]}`，`set u.0.a.y=1`（两视角皆 `[{a:{}}]`；HEAD E204；仅提取修复仍 E204；含 R-13 绿；在「只取下一段」规则下 `a` 段两成员皆声明 → 选 m1 → `childNodeOf({x?},'y')` E204）。§7.6.3 / §7.9 示例同步替换；门 2 计数不变 | AH-5(b) 新用例 HEAD 红、含 R-13 绿；代码审查确认其在单段偏好规则下必红 |

## 15. Non-blocking observations

1. **O-1 `admitsPath` 的 `'root'` 分支**：落入 `default → false`。合法派生物下不可达（`probeUnion` 先解包 root；union 成员经 `resolve` 不会是 root），SA3 可防御性加 `case 'root': return admitsPath(current.node, segs, i, resolve)`，非必需。
2. **O-2 §7.6.1 (e) 括注**「`walk` 不软拒，`other` 成员视角亦为 `{kind:'other'}`」措辞不精确：结构接受的是 `system`（`text?` 可选），`other` 因缺 `rawType` 软拒；HEAD 红的真正原因是 members[0] `text` 视角 `{kind:'other'}` 匹配但不声明 `rawType`。结局与锚正确，可在落笔时顺带改准。
3. **O-3 R-7 文案中的剩余路径**为边界相对路径（`renderPath(hint)`），而 `issues[0].path` 为绝对 `[...plan.prefix]`；文案已标「剩余路径」，可接受。
4. **O-4** §0 把 `admitsPath` / `probeUnion` 标为 `@internal`，§12 为私有（仅 `UnionViewMismatchError` export）——以 §12 为准；§7.8 C 头注行可补 R-14。
5. **O-5 「不新增 fatal」的更强结论**：本轮推演表明 E204 触达集比设计所述收窄更多（T1(B)(C) 后续写亦归 R-7）；SA8 实现后核对时应以此为准。

## 16. 是否需要设计后 ADR 冲突复查

`requiresConflictRecheck = true`（§6.1）。N-1 / N-2 为文本与测试规格修正，不新增契约面；设计 §16 (a)–(g) 的待核面与 SA8 R5 / R6 绑定一致。
