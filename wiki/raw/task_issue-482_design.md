# SA1 设计 — issue #482：union 提取改为接受成员视角深合并（修复 keep-root 误判 / union 边界 fatal）+ mutation-local 边界快照消费面审计

- 任务：**bug**（dispatch `sa-5da6a784-b96f-478e-8cba-8f756b7b052a`，role `mabf-sa1`，phase `design`，**iteration 2——文档闭环轮**：原位修订 iteration 1，逐条闭环实现轮评审的 MINOR（SA4 O-1 / SA2 N-1 / SA8 RA11）；iteration 1 闭环的是 SA2 设计评审 M-1 / M-2 + m-1…m-8 与 SA8 设计轮 RA1–RA10。本文件只描述当前一致设计，无历史方案残留）
- Worktree：`/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482`，HEAD `6517fa4aa803d90badcf457b74caba719dc15689`（== `origin/main`）；实现 = 未提交 worktree diff（SA3 iteration 0；SA4 实现审查 approve，0 BLOCKER / 0 MAJOR / 5 MINOR）
- 输入（全部已读）：任务简报 `wiki/raw/task_issue-482.md`（Host-owned 只读；票面「裁决」节 owner 2026-12-01 确认为权威）；Owner 评论 `7302861101`（`updated_at 2026-12-01T06:25:47Z`，`welltop-jim-wang`，`MEMBER`；转换 ticket 前原始 body 存档）；SA6 验收契约 `wiki/raw/task_issue-482_sa6_contract.md`（approve；契约文件 32 用例 HEAD 15 红/17 绿；A-6 矩阵 7 个 #482 增补 HEAD 6 红/44 绿；`extract-union-trial.test.ts` 受裁决修订 1 红）；SA2 设计评审 `wiki/raw/task_issue-482_sa2_review.md`（**iteration 1 复评：approve，0 BLOCKER / 0 MAJOR / 2 MINOR N-1 / N-2**；iteration 0 为 reject：M-1 / M-2 + m-1…m-8）；SA8 冲突报告 `wiki/raw/task_issue-482_conflict_report.md`（**当前结论 §I 实现轮：clear，`requiresConflictRecheck: false`；RA11–RA14 建议**；设计轮记录 §1–§10：RA1–RA3 必须、RA4–RA7 建议）与 `wiki/raw/task_issue-482_relevant_decisions.md`（绑定约束 R1–R18 + §六 实现轮核对）；SA3 实现报告 `wiki/raw/task_issue-482_sa3_impl.md`（§9.2 门 8 T1 登记文本）；SA4 实现审查 `wiki/raw/task_issue-482_sa4_review.md`（§10 O-1…O-5；§11 V-1…V-6；§8 末行 O-1 静态推演）；dispatch log `wiki/raw/task_issue-482_dispatch.md`
- 状态：**iteration 2 设计定稿（文档闭环）**。**本轮零代码 / 零测试 / 零规范文档 / 零 ADR 改动——唯一写入文件 = 本设计 artifact（原位修订）**。实现轮后的设计事实：K1–K8 已由 SA3 落地、SA2 iteration 1 approve、SA8 实现轮 clear；本轮修订 = (1) 审计表补登 R-15（SA4 O-1：预存在 absent-optional-union 字段整值 set → E205，HEAD 同款，显式让渡 T1(F)）；(2) T1(B)(C) 后续嵌套写残余措辞同步为 #482 真实行为（SA2 N-1：S7 R-7 400，HEAD 为 E204）；(3) §10.5 T1 正文重写为可逐字立票文本（SA8 RA11：阶段标签 S7 R-7；(A)–(F)）。修订映射见 §15.4（iteration 2）与 §15.1–15.3（iteration 0–1 记录）。

---

## 0. 一页看懂（决策总表）

| # | 决策 | 一句话 | 落位 |
|---|---|---|---|
| K1 | `walkUnion` **试验全部成员**（不在首个接受处短路），**≥1 成员结构接受 → 深合并全部接受成员的快照视角**；出口 2（全拒 → 声明序首真 issue）/ 出口 3（全软拒 → 回退成员 0）**逐字不变** | 被选中成员曾决定快照键集 ⇒ 首个接受者胜在合法数据上有损；owner 裁决 ①②③ | §7.1 |
| K2 | 深合并规则：同键各视角均为对象 → 递归合并；均为数组 → 按下标逐元素合并（长度不等/类型分歧 = 不可达态 → throw → `DOCRT-E100`）；标量 / XML 字符串 / null → 取首个（各视角按构造恒等）；合并键写入一律 `putSnapshotKey`（D13）；单接受者直接返回其视角（与 HEAD 逐字节同输出） | 同一 live 载体 ⇒ 各视角投影族恒同；不可达态必须 loud | §7.2 |
| K3 | **Record 形成员参与并集、无 carve-out** | 裁决 ① 无条件；v1-spec L210–213 联合键空间 = 成员字段键集之并集；carve-out 会在混合场景复现丢键且与契约 E-0 / 裁决①冲突 | §7.3 |
| K4 | `node.discriminator` 对提取器保持死数据（INV-4 构造性成立）；**零 ADR diff**；ADR-0007 不加修订注记；本修复**不是** ADR-0003 被否的「联合方案 C」 | 派生表示与 any-of 匹配不变，只有投影层改为并集视角；互斥仍由 `validateLogicalSnapshot` 按值裁决 | §7.5 / §16 |
| K5 | 审计裁决（裁决⑤）：三处消费面逐一列可达输入 → R-1…R-15（§10）。**需代码加固的只有导航 seam 两项**：R-6 换根导航「按剩余路径容许性偏好成员」（非抛出探测 `probeUnion` + 结构路径可容许性 `admitsPath`，覆盖同视角歧义 / 嵌套 union ref 成员 / 数值段步入 union 数组）、R-7「无匹配 / 无容许匹配」由 E204 fatal 改为领域拒绝零写入（哨兵 `UnionViewMismatchError`）。**终段构造节点非值驱动家族**（成员字段整值 set F7 误拒 / 错误载体提交 / 内层 union 整值 set / 数组元素构造 / `buildUnion` 宽容 / **成员内 absent optional union 型字段整值 set → E205**）**不在本票加固**，扩范围另立 T1 + issue 评论登记（M-2 / RA3 裁定；R-15 为 iteration 2 补登的预存在盲区，SA4 O-1） | 快照无损后仍残留的「快照 ≠ live 结构事实」与「导航选中成员 ≠ 按值合法成员」归为五类（§10.1）：两类加固、一类归类、两类让渡/另票 | §10 / §7.6 |
| K6 | 文档回写（非 ADR）：设计记录 D5 / §4.5.2 / §4.5.3（含第 3 点重写）/ §4.5.4 终止性注记 / §6 B11 + 新增 B19–B21 / INV 表 / D11 / D13 / §4.3 union 行（**行 253**）/ §4.9 / §4.10 / §5 注记 / §10 / §11 + 新增「R2.4 #482 回写」节（含 #237 设计记录 L222 交叉引用注记）；`extract.ts` 头注同步并修正 :88-89 陈旧 docblock | 沿 R2.3「仅设计文档回写，非新设计轮」先例 | §7.8 |
| K7 | `@nomicore/doc-runtime` 0.3.0 → **0.3.1**（patch）；仓内消费方均 `workspace:*`（lockfile 为 `link:`）→ 零重 pin、零 lockfile 变更；跨仓 follow-ups 不在本票 | 票面「版本」/「跨仓 Follow-ups」 | §12 / §14.3 |
| K8 | 验证门 1–8：doc-runtime `tsc` + 目录测试全绿；根 `pnpm typecheck`；根 `pnpm test`（以 `.worktrees/` 基线 worktree 同命令对照 `ws-replication` test-d 噪声）；`git diff --check`；零 diff 集 = `docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts`；可选下游复核；**登记门**（实现报告附让渡原文 + T1 正文，由 Host 登记并回填链接） | 票面「验证门」+ SA6 §15.4 + SA8 RA1 + SA2 m-1/m-3 | §13.3 |

**公共面零变化**：不改 `src/index.ts` 导出、不改任何公共签名 / 返回形状 / throw 通道 / 同步性；新符号 `mergeUnionViews`（extract.ts 私有）、`UnionViewMismatchError` / `admitsPath` / `probeUnion`（mutation.ts `@internal`，不经 index.ts）、`navOrReject`（mutation-local.ts 私有）。

---

## 1. 任务类型、目标和非目标

### 1.1 任务类型：bug

- **症状**：（a）SCHEMA 写 keep-root 对**合法**存量 ROOT 报 `缺少必填字段 "rawType"` / `联合成员 2/4：…缺少必填字段 "reason"` → 400 `NAMESPACE_ROOT_INVALID`，同 id 同文本重提亦 400；（b）合法 union 边界 mutate `set content`（整体）→ `DOCRT-E201` committed:true、`set content.rawType` → `DOCRT-E204`，namespace 随即 fatal（mutate + schema 两写槽 503）；（c）`set content.kind="system"`（于 other 数据之上）被接受落盘 → active schema 下非法数据。
- **触发条件**：union 真实成员的声明序**不在首位**，且靠前成员的必填字段集 ⊆ 当前数据在场键集（典型：仅 `kind` 必填的成员、嵌套 union 中 `done.summary?` 可选的成员）。
- **影响范围**：`extractYjsSnapshot` 的全部消费方（§11）——keep-root（`schema-replace.ts:224-230`）、`set([])` legacy 全量管线（`mutation.ts:201-214`）、mutation-local 三处边界快照消费（`mutation-local.ts:346/448/501`）、换根导航（`mutation.ts:510-605`，活跃调用方仅 mutation-local S7 四处）、写后核验（`install-verify.ts:487/494`、`:142-164`）。
- **排除项**（不在本票修）：未被**任何**接受成员声明的键不进快照（D4 既有口径；票面「范围边界」）；**union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员而非 payload 值驱动**的整个家族——成员字段整值 set 的 F7 400 误拒、同键异载体错误载体提交（含 R-6 新转化的 ≥3 成员形态）、内层 union 整值 set 成员切换、union 数组目标元素构造、`buildUnion` leaf/plain 宽容（§10.2 R-8 / R-11，§10.5 T1 另票）；**成员内 absent optional union 型字段整值 set → E205 `ok:false`「内部错误」**（live 缺席 ⇒ 无成员可按视角选中，终点未回落 payload 驱动 `buildUnion`；预存在、HEAD 同款——§10.2 R-15，T1(F)）；nomic-server Hub e2e `it.fails` 翻转与 `@nomicore/namespace-runtime` 依赖链升级（跨仓）。

### 1.2 目标（可观察）

1. `extractYjsSnapshot` 对任一在 active schema 下合法的 union 值产出**无损**快照：真实成员全部在场字段在快照中；键集与 `readLogicalValueAtPath` 读回投影一致（值域差异仍按 D9 拒绝）。
2. 嵌套同名异形字段（`dims:{w,h} | dims:{radius}`）与嵌套异形数组元素（`items:{x}[] | items:{y}[]`）在**两种声明序**下投影相同且无损。
3. 非法数据仲裁零翻转：全拒 → 声明序首真 issue；全软拒 → 回退成员 0（契约 E 组 HEAD 即绿）。
4. INV-4 保持并补锚（契约 F 组）。
5. 原 6 场景全绿；`set content.kind="system"` → 400 零写入；A-6 等价矩阵零 `it.fails`/skip/only。
6. 审计：三处消费面逐项裁决（§10），每个盲区有「加固 + 回归锚 / 显式让渡 / 另立 ticket + issue 评论登记」；**合法基线上的导航 fatal**（同视角歧义、嵌套 union ref 成员、数值段步入 union 数组）全部消除。

### 1.3 非目标

- 不读判别式（`node.discriminator`）、不让提取器读值树（D10）、不做通用未知键检查、不修 D4 遗留键、不改 `validateLogicalSnapshot` / `planMutationBoundary` / `applyMutationAtBoundary`（vfsl 零改动）、不改 `buildUnion` / `mapEntries` / `buildDetachedValue` 输入语义、不做值驱动的终段成员选择（T1）、不改 ADR / CONTEXT / 规范文档、不改公共 API、不改版本策略（patch）。

---

## 2. 当前行为与证据锚点

### 2.1 提取器（`packages/doc-runtime/src/extract.ts`，HEAD）

| 锚 | 事实 |
|---|---|
| `extract.ts:160-177` `walkUnion` | 成员声明序循环；`if (t.accept) return {kind:'value', snapshot:t.snapshot}`（:169）——**首个接受者胜**；`firstIssue` 跨试验保留（:170）；全拒有真 issue → 返回（:172）；无成员 → throw（:174，E100）；全软拒 → `walk(resolve(members[0]), …)`（:176） |
| `extract.ts:187-226` `trialMember` | map 形成员先 `carrierOf(live) === 'Y.Map'` 前置判定（:193-196，拒 + 真 issue）；Record 形（单字段 `'<key>'`）试验 = 直接 `walk`（:199-204）；封闭 map 成员逐字段：缺席且 `!optional` → `softReject`，不中断（:210-212）；字段递归出 issue → 立即硬拒（:214-215）；`putSnapshotKey` 写成员快照（:216）；`softReject` → `{accept:false}`（:218）；其余形态试验 = 直接 `walk`（:223-225） |
| `extract.ts:91-152` `walk` | 封闭 map 按字段声明序、缺席跳过（D4，:116-125）；Record 按 `keys()` 插入序（:104-115）；array 按下标（:127-137）；`putSnapshotKey`（:341-343，defineProperty 四描述符，D13） |
| `extract.ts:1-18` 头注；`:88-89` docblock | :9-11 明文「首个接受者胜」；**:88-89「read.ts 的 readLogicalValueAtPath 终点转换复用本遍历器」为陈旧注释**（ADR-0008 后 `read.ts` 不 import `walk`；SA6 §9.3 / SA8 RA6）——K6 头注回写时一并修正 |

### 2.2 下游消费方（HEAD）

| 锚 | 事实 |
|---|---|
| `schema-replace.ts:224-230` | keep-root：`extractYjsSnapshot(derived, doc)` → `validateLogicalSnapshot(derived, ex.snapshot)`；issues 透传 → 400 零写入；ROOT 零修改 |
| `mutation.ts:195-200` | `set([])` 是唯一全量形态；**其余全部非空路径走 `prepareLocalMutation` 局部管线**（#237 后分叉点） |
| `mutation.ts:201-214` | `set([])` legacy：extract → 全量校验 → `cloneJson` → `applyToJson` → 全量校验 → `prepareCommit`（:420-475）→ 单事务 → `verifyInstall` + `verifySnapshotIntact` |
| `mutation.ts:215-225` | `prepareMutation` 唯一 catch：`DerivedInvariantError` → `DOCRT-E204`（零写入）；其余 → `DOCRT-E205` |
| `mutation.ts:420-475` `prepareCommit` | :428-432 `set([])` → `replace-root` 早返（`buildTopEntries`，payload 驱动）；:434-475 的 `navigateLive` / `resolveNode` / `childNodeOf` 分支**在 #237 后为死代码**（非空路径已在 :196-199 分叉到局部管线）——不是活跃的 E204 入口（SA2 I-2 / SA8 #8 同判） |
| `mutation.ts:510-545` `navigateLive` | 循环 :520-543：每步先 `resolveNode(node, live, logical, resolve)`（:521），map 位 `childNodeOf`（:530）、array 位取 `resolved.element`（:539）；终点 `node: resolveNode(...)`（:544） |
| `mutation.ts:547-563` `resolveNode` | union 位按声明序取**首个**「载体相容 ∧ `walk(candidate)` 无 issue ∧ `logicalValuesEqual(trial.snapshot, logical)`」成员；**成员递归（:557）在循环内抛出**——嵌套 union（ref→union 别名成员）无匹配时在递归内 throw，外层其余成员永不尝试；无匹配 → `throw DerivedInvariantError('validated union 无 live/logical 匹配成员')`（:562）。循环体先 `carrierCompatible(candidate, live)`（:579-587：**`live === undefined` 恒放行**）再 `walk(candidate, live)`——**终点 live 缺席且节点为 union 时，`walk(member, undefined)` 在 :562 的 E204 分支之前就抛 `Error`**（见下两行；O-1 / R-15） |
| `mutation.ts:590-605` `childNodeOf` | 对已解析节点再 `resolveNode`（非 union 时恒直返）；Record 槽优先否则精确字段；皆无 → `throw DerivedInvariantError('validated map child 缺少结构字段（key）')` |
| `extract.ts:106-107` + `:427-444` `walk` map 分支 / `mismatch` / `carrierMismatchIssue`；`carrier.ts:26-38` `carrierOf` | `walk` 对非 Y.Map 载体 → `mismatch` → `carrierMismatchIssue`；`carrierOf(undefined)` 返回 **null** → `throw new Error('载体判定不可达态（carrierOf 返回 null）')`（非 `DerivedInvariantError`；注释 D9① 假设「undefined 被 D4 先行拦截、到不了载体判定」——**该假设只对提取入口成立，换根导航终点 live 缺席时不成立**）；HEAD 与交付树逐字同 |
| `mutation-local.ts:305 / :404` | fast-path 闸门：`plan.node.kind === 'object' ∧ resolvedBoundary.kind === 'map'`（record/parent）、`plan.node.kind === 'array' ∧ resolvedBoundary.kind === 'array'`（array）；不满足 → legacy |
| `mutation-local.ts:344-346` | parent/record 的 legacy S5 `walk(boundaryNode, boundaryLive, [], resolve)`——**仅两树分歧可达**；:344 注释「代码与 HEAD 逐字一致」为 #237 实施期注释（非 ADR 条款，RA4） |
| `mutation-local.ts:448-469` | union 数组目标（`A[] \| B[]`）legacy：S5 `walk` → S6 → `navigateLive(boundaryLive, boundaryNode, walked.snapshot, [], resolve)`（:456，**空路径 → 终点解析无 hint**）→ 元素构造节点 = 选中数组成员的 `element`（:469） |
| `mutation-local.ts:501-569` | union 穿越（R1）：S5 `walk` 得 `boundaryLogical` → S6 `applyMutationAtBoundary` → S7 `navigateLive`（:520 array、:542 父位、:549 目标位）→ `buildDetachedValue(derived, targetStep.node, …)`（:550，**构造节点来自导航选中成员的字段声明**） |
| `validate-patch.ts:742-825` `planMutationBoundary` | `drillStep`（:126-190）在**步骤展开 union 节点**时置 `crossedUnion`（:189；union 展开为「任一成员出现即存在」，**不提前失败**，:166-169）→ 规则 1 优先：`boundaryAt` = 首个穿越下标，kind=`union`；否则 set → kind=`target`；array-* → `array`；delete → `parent`/`record` |
| `validate-patch.ts:929-1015` `applyMutationAtBoundary` | 域规则 → `rebuildAlong` 拷贝式重建 → `validateBoundary`（:1018-1025，`validateSubtree(plan.node)` 值树按值裁决，issue 按 prefix rebase） |
| `install-verify.ts:465-500` `verifyBoundaryIntact` | 安装事实核 + 重投影核：`walk(structureNode, live, [], resolve)`（:487）→ `productEqual(structureNode, walked, proposedBoundary)`（:494） |
| `install-verify.ts:122-169` `verifySnapshotIntact` | scratch 侧 `buildTopEntries`（经 `buildUnion`）→ 双侧 `extractYjsSnapshot` → `productEqual` |
| `install-verify.ts:182-252` `productEqual` | map 全键集 + 逐共有键递归（封闭 map 未声明键按值深等兜底 :201-204）；union 分支 any-of（:238-250） |
| `detached-build.ts:140-148` `buildUnion` / `:156-173` `mapEntries` | 首个**可构造**成员胜（leaf/plain 构造对任意 JSON 宽容，:126-128）；`mapEntries` 对非对象 payload → `shapeIssue`（:157-158）；按快照键迭代，未声明键 → F7 issue（:166） |
| `validate.ts:493-537` `validateUnion` / `:640-696` `validateObject` | any-of 按值（判别式缓存仅加速静默接受 :498-509）；封闭对象：缺必填（:680）/ 未知字段（:687）响亮；Record 形逐键校验（:656-667） |
| 规范 | `docs/vfsl/v1-spec.md:210-213`：「T 为对象形联合时，键空间为各成员字段键集之**并集**（封闭）……写入值与命中成员的字段匹配校验属语义层（validateLogicalSnapshot），方言层仅冻结键空间的并集封闭」；`docs/vfsl/schema-authoring-guide.md:193`；`docs/adr/0003…:22-24`（any-of + 判别式缓存条款）、`:38`（被否「联合方案 C」）；`docs/adr/0007…:24 / :27 / :98-114`（#237 修订节条款 1–5；L114 引入 `wiki/raw/task_237_design.md` §7.3 表） |
| 设计记录 | `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`：§4.3 全景表 **union 行 = 行 253**（行 248 为 Record 行、250 为 xml-fragment 行）；D5 行 30；D11 行 36；D13 行 38；INV-4 行 105；INV-8 行 109；§4.5.4 行 422；§4.9 行 550；§4.10 行 562；B11 行 612；B17 行 618 |

### 2.3 设计期只读探测与评审复现（HEAD `6517fa4`）

iteration 0 用临时 vitest 文件（已删除）对公共接缝做 6 组探测（P1–P6b）；iteration 1 新增 S-1 / S-2 / S-3 为 SA2 评审 §7 给出的复现，本设计按 `mutation.ts` / `mutation-local.ts` / `detached-build.ts` / `evaluate.ts` 逐行核对（未运行）。iteration 2 新增 **O-1 行**：SA4 实现审查 §8 末行的静态推演，本设计对 **HEAD**（`git show HEAD:…`）与**交付树**两侧逐行独立核对（未运行），结论与 SA4 一致。结果仅作设计依据，不是验收。

| # | 场景 | HEAD 结果 | 含义 |
|---|---|---|---|
| P1 | `type ROOT = { u: { a: string } \| Record<string, string> }`（**封闭成员在前**），合法 base `{u:{a:'x'}}`，`set u.k = 'y'` | **throw `DOCRT-E204`（validated map child 缺少结构字段（k））** | 合法 union 边界 mutate fatal。live 仅含封闭声明键时两成员视角**相同**，仅提取修复不改变被选成员 → 需 R-6（§10 R-6） |
| P2 | 同上但 Record 成员在前 | `{ok:true}` | 对照（#441 NA5 只覆盖此序） |
| P3 | `{ content: { kind:"a"; x?: string } \| { kind:"b"; y?: string } }`，合法 base `{content:{kind:'b'}}`，`set content.y = 'v'` | **throw `DOCRT-E204`（缺少结构字段（y））** | 全可选兄弟成员同视角歧义——#350 SA3 已记录为既有行为；需 R-6 |
| P4 | `{ items: { x: number }[] \| { y: number }[] }`（x 在前），合法 base `{items:[{y:1}]}`，`array-insert` `{y:2}` | `{ok:false, issues:[联合成员 2/2：缺少必填字段 "y" @ [items,0,y]]}` | 合法写被误拒——由提取修复顺带修复（§10 R-3） |
| P5 | `set([])` 整体重装（含 `other` 数据） | `{ok:false, issues:[联合成员 3/3：缺少必填字段 "rawType"]]}` | `set([])` legacy 管线同源有损（与 keep-root 同机理） |
| P6b | 非法基线（raw 注入 `text` 到 other 数据：键跨成员分布），`delete content.text` | `{ok:false, issues:[联合成员 3/3：缺少必填字段 "rawType"]]}` | HEAD 因残缺视角「侥幸」被 S6 拒绝；**仅提取修复后**该路径变为 S6 通过 → S7 无匹配成员 → E204（零写入）——需 R-7 把它归类为领域拒绝 |
| S-1 | `type Inner = { kind:"a"; x?: string } \| { kind:"b"; y?: string }; type Content = Inner \| { kind:"c"; z: string }`，合法 live `{content:{kind:'c', z:'v'}}`，`set content.z = 'w'` | **throw `DOCRT-E204`**（`resolveNode` 对成员 `ref(Inner)` 递归（:557）→ a/b 皆不匹配 → 递归内 throw（:562）→ `{kind:"c"}` 成员从未被尝试） | 合法基线 fatal（SA2 M-1(i)）→ R-12 加固：非抛出探测 |
| S-2 | `type ROOT = { u: { x?: number }[] \| { y?: number }[] }`，合法 live `{u:[{}]}`，`set u.0.y = 1` | **throw `DOCRT-E204`**（两成员视角皆 `[{}]` → 首匹配 `{x?}[]` → `childNodeOf({x?},'y')` 缺字段） | 合法基线 fatal（SA2 M-1(ii)）→ R-13 加固：hint = 剩余路径 |
| S-3 | `type Content = { kind:"b"; v?: YMap<{ q: number }> } \| { kind:"a"; v?: string }; type ROOT = { content: Content }`，合法 live `{content:{kind:'a'}}`，`set content.v = 'hello'` | **`{ok:false}`（F7：detached 构造 `buildDetachedValue(YMap,'hello')` → shapeIssue）** | S6 按值通过（成员 a）；S7 首个匹配且声明 `v` 的成员为 b → 构造节点取自导航选中成员 → 合法写 400 误拒（SA2 M-2）；HEAD 与 iteration 0 设计同 → **T1（扩范围）** |
| O-1 | 契约 fixture（声明序 text → image → system → other），**合法** live `{content:{kind:'image', mediaId:'x'}}`（`enrichment?` 缺席），`set content.enrichment = {status:'done', at:1}` | **`{ok:false, issues:[{message:'DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」', path:[]}]}`**，零 update，非 fatal | plan kind=`union`、relPath `['enrichment']`；S5 `{kind:'image',mediaId:'x'}`、S6 按值通过；S7 目标位 `navigateLive(['enrichment'])` 末步 live = `undefined` → 终点 `resolveNode(Enrichment union, undefined, undefined)` → 首成员 `carrierCompatible(map, undefined) === true` → `walk(member, undefined)` → `carrierMismatchIssue` → `carrierOf(undefined) === null` → `throw Error`（先于 E204 分支）。**HEAD 与交付树逐字同**（HEAD 循环体同一 `walk`；交付树 `matchesView` 为其逐字搬迁，`navOrReject` 只捕获哨兵）→ 预存在、#482 既不引入也不修复；live 缺席 ⇒ 无成员可按视角选中，正确行为 = 回落 payload 驱动 `buildUnion` → **R-15 显式让渡 T1(F)**（SA4 §8 / §10 O-1；动态确认 SA4 V-1） |

---

## 3. 根因（承接 SA6 §8，补充导航层与构造层根因）

1. **提取层（最深）**：`walkUnion` 把「成员选择」当作加速/报错定位手段（设计记录 §4.5.3 第 3 点），但被选中成员**同时决定输出快照的键集**；成员试验只按字段在场判定（不读判别式值——INV-4 正确且必须保持），声明序靠前成员的必填字段 ⊆ 在场键集时先「接受」，真实成员独有字段被静默丢弃。嵌套同名异形字段（内层 walk 对缺字段是 D4 跳过而非软拒）使浅合并也不够——损失下沉一层。
2. **导航层（审计发现，预存在）**：`resolveNode` 取「首个视角等于边界逻辑值」的成员，且 (a) 成员递归在循环内抛出——嵌套 union（ref→union 别名成员，`evaluate.ts:94-98` 具名 union 别名成员保持 `{kind:'ref'}`）无匹配时提前终止，外层其余成员永不尝试（S-1）；(b) 选择不参考写意图——多个成员视角相同（全可选兄弟 / `Record | 封闭` 仅含封闭键 / union 数组元素全可选）且只有后位成员声明目标路径时，选中前位成员 → `childNodeOf` 缺字段 → E204（P1 / P3 / S-2）；(c) 非法基线（键跨成员分布）下并集视角不属任何单一成员 → 无匹配 → E204。三者都是**数据态 / 写意图**问题而非「两树分歧」，却走 fatal 通道。
3. **构造层（审计发现，预存在，本票不修；SA2 M-2 / SA8 RA3）**：union 路径下 set 终段 / 数组元素的**构造节点取自导航选中成员的字段声明**（`mutation-local.ts:549-550` / `:456-469`），而非 payload 值驱动。选中成员 ≠ 按值合法成员时：(i) 首声明成员构造严格（YMap 节点收字符串 payload）→ F7 400 误拒（S-3，2 成员即可达）；(ii) 首声明成员 leaf/plain 宽容 → 按错误载体提交（plain 落在需 Y.Map 的成员下；HEAD 对 2 成员同键异载体已有同款；≥3 成员形态 HEAD 为 E204，含 R-6 后转为提交）。**该错误载体提交之后的后续嵌套写**（`set content.v.q`）：**HEAD 为 E204**（选中 leaf 成员 → 下一步「穿越不可下钻结构终态」）；**#482 全路径 `hint`/`admitsPath` 规则下为 S7 R-7 领域拒绝**（leaf 成员视角匹配但不容许剩余路径、YMap 成员因载体错位不匹配视角 → `admitting === undefined` → 哨兵 → `ok:false` 400，零写入）——是领域拒绝而非 fatal（SA2 N-1；SA8 §I.3(h) 独立推演同判）；(iii) 内层 union 整值 set 成员切换时按旧值匹配成员构造；(iv) union 数组目标元素构造节点取首个匹配数组成员的 `element`；(v) `buildUnion` 首可构造成员在 leaf/plain 宽容下的载体歧义；(vi) **live 缺席的 union 型终点**（成员内 absent optional union 字段整值 set）：无成员可按视角选中，`carrierCompatible(…, undefined)` 放行后 `walk(member, undefined)` 落入 `carrierOf(undefined) === null` → `throw Error` → E205 `ok:false`「内部错误」——合法写被拒、零写入、非 fatal、HEAD 同款；正确行为 = 回落 payload 驱动 `buildUnion`（与 kind=target 路径对称；R-15 / T1(F)，SA4 O-1）。结构树 leaf/plain 对任意 JSON 宽容 ⇒ 纯结构判据无法区分，正确修法需值驱动选择 → T1（§10.5）。

---

## 4. Owner要求落实

| Comment ID | Updated at | Requirement（票面裁决节 / 评论原文） | Design section |
|---|---|---|---|
| 7302861101 | 2026-12-01T06:25:47Z | 裁决①：方案 = 键空间并集提取，不读判别式；试验全部成员、不在首个接受处短路；`node.discriminator` 死数据（INV-4）；零 ADR 改动 | §7.1 / §7.4 / §7.5 / §16 |
| 7302861101 | 2026-12-01T06:25:47Z | 裁决②：合并必须是深合并（Y.Map 投影对象递归 / Y.Array 投影按下标 / 标量·XML 取首）；写入经 `putSnapshotKey`（D13） | §7.2 |
| 7302861101 | 2026-12-01T06:25:47Z | 裁决③：仲裁出口不变（全拒 → 声明序首真 issue；全软拒 → 回退成员 0）；合并只作用于 ≥1 接受路径 | §7.1 出口 2/3 |
| 7302861101 | 2026-12-01T06:25:47Z | 裁决④：文档回写非 ADR（设计记录 D5 / §4.5.2 / §4.5.3 含第 3 点 / §6 B11 / INV 表 + `extract.ts` 头注）；明示非 ADR-0003 方案 C；ADR-0007 不加修订注记 | §7.5 / §7.8 |
| 7302861101 | 2026-12-01T06:25:47Z | 裁决⑤：mutation-local 消费面审计并入本票（边界重建 / 目标导航 / 写后核验；可达分歧清单与逐项裁决） | §10（R-1…R-15；R-15 为 iteration 2 补登） |
| 7302861101 | 2026-12-01T06:25:47Z | 范围边界：未被任何成员声明的键仍不进快照（D4，本票不修）；`set kind="system"` 被拦不是通用未知键检查 | §7.7 / §10 R-4 |
| 7302861101 | 2026-12-01T06:25:47Z | 范围边界：版本 patch 0.3.0 → 0.3.1，无需重 pin；跨仓 follow-ups（nomic-server e2e 翻转、namespace-runtime 依赖链）不在本票 | §12 / §14.3 |
| 7302861101 | 2026-12-01T06:25:47Z | AC「提取语义」4 条（无损 / 嵌套两序 / 仲裁零翻转 / INV-4 补锚） | §13.1 E1–E4 |
| 7302861101 | 2026-12-01T06:25:47Z | AC「下游回归」3 条（原 6 场景 / `set kind="system"` 400 零写入 / A-6 增补零 `it.fails`） | §13.1 E5–E7 |
| 7302861101 | 2026-12-01T06:25:47Z | AC「mutation-local 消费面审计」2 条（逐一列可达输入 + 覆盖/盲区；每个盲区裁决：加固 + 回归锚，或显式让渡；超出 PR 体量另立 ticket 并在 issue 评论登记） | §10 / §13.1 E8–E9 / §13.3 门 8；**「每个盲区有裁决」的闭环含 iteration 2 补登的 R-15（absent optional union 字段 E205 → 显式让渡 T1(F)）** |
| 7302861101 | 2026-12-01T06:25:47Z | AC「文档与发布」3 条（回写含非方案 C 澄清 / 版本 / 零 ADR diff） | §7.8 / §12 / §13.1 E10–E12 |
| 7302861101 | 2026-12-01T06:25:47Z | AC「验证门」：doc-runtime 全绿（含 fatal、nested-path、carrier、public-surface guards）；根 typecheck/test；`git diff --check` | §13.3 |
| 7302861101 | 2026-12-01T06:25:47Z | 评论「备选：判别式主选」——与 ADR-0003 §3 冲突、需先修 ADR、不作首选 | §7.9（被否） |
| 7302861101 | 2026-12-01T06:25:47Z | 评论「Hub 侧无干净独立修法：修复请落在本包」 | §11（namespace-runtime 零改动） |
| 7302861101 | 2026-12-01T06:25:47Z | 评论 Proposed AC 3：INV-4 保持，或显式修订 ADR——二选一不得静默 → 本设计选「保持」（构造性） | §7.4 / §16 |
| 7302861101 | 2026-12-01T06:25:47Z | 评论 Proposed AC 5「namespace-runtime 重 pin」——与票面「无需重 pin」不一致，**票面为准**（仓内 `workspace:*`；SA8 #19 同判） | §12 / §14.3 |

---

## 5. 复现和根因承接

| 上游事实 | 证据位置 | 设计响应 |
|---|---|---|
| 契约 32 用例 HEAD 15 红/17 绿；A-6 HEAD 6 红/44 绿；参考修复（并集 + 深合并）下 32/32、50/50、doc-runtime 936/936、下游 1208/1208 | SA6 §5.2 / §5.3 / §9.2 / §13 | 采用同一方向（K1/K2）；参考修复不是交付，本设计给出完整规格与边界裁决（§7.1–7.2） |
| 根因链 step 1–9（首个接受者胜 / 在场判定 / 键集 = 成员声明 / keep-root 直消 / mutation-local 三处复用 / E201·E204 / 校验绕过 / 嵌套异形 / 放大因素） | SA6 §8 | §3 根因 1 逐条承接；step 5 的三处消费面在 §10 逐一裁决 |
| 读面无损反证（`readLogicalValueAtPath` 不复用 walk） | SA6 §9.3；`read.ts` 头注 | AC 1 的「键集 ≡ 读回投影」由契约 G 组锚定；read.ts 零改动 |
| 受裁决修订：`extract-union-trial.test.ts` 对象成员在前旧期望 `{a:'x'}` → `{a:'x',k:'y'}` | SA6 §12.3；工作区 diff 已落 | §7.3 结论：Record 成员参与并集、无 carve-out → 修订成立且不再回退 |
| SA6 §10.2 审计输入表（三处消费面可达输入 / 覆盖 / 盲区） | SA6 §10.2 | §10 以其为输入，补充 HEAD 探测 P1–P6b / S-1–S-3 与导航/构造层根因，给出 R-1…R-15（R-15 为 iteration 2 自 SA4 O-1 补登） |
| SA6 §15 第 1–4 点（Record carve-out / 三处裁决 / 深合并细节 / 根 `pnpm test` 门） | SA6 §15 | ① §7.3；② §10；③ §7.2；④ §13.3 门 4 |
| SA2 M-1：iteration 0 `resolveNode` 伪代码递归内提前抛出 + 字符串 `preferKey` 在数值段丢失 + R-7 文案断言基线非法 | SA2 §6.2 I-1、§7 S-1/S-2、§8 E-2、§13 | §7.6 重写：`probeUnion` 非抛出探测 + `admitsPath` 剩余路径容许性（覆盖数值段与更深路径）+ 事实文案；§10.2 R-12/R-13；§13.2 AH-4/AH-5 |
| SA2 M-2：union 穿越下**成员字段**整值 set 的构造节点取自旧值匹配成员 → F7 400 误拒（S-3） | SA2 §7 S-3、§13 | §7.6.5 裁定让渡：R-8/T1 范围扩为「union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员（非 payload 值驱动）」整族；§10.2 R-8 / §10.5 T1 正文含 S-3 复现；§13.3 门 8 登记 |
| SA2 m-1…m-8 | SA2 §13 | §15 逐条映射 |
| SA8 冲突报告（设计轮 §1–§10）：0 hard-conflict / 0 evolution-required；RA1 零 diff 集、RA2 R-7 不可分离、RA3 R-6 载体歧义两极性登记、RA4–RA7 建议、RA10 实现轮绑定；**实现轮复查 §I：`clear`、`requiresConflictRecheck: false`**，RA11–RA14 建议 | SA8 §3 / §8 / §10 / §I | §6（R1–R18 落实）、§7.6（行为变化面第三类）、§10.2 R-8/R-11、§10.4、§10.5、§13.3 门 6、§16（iteration 2 改为「否」） |
| SA8 §3.1 独立推演：≥3 重叠成员 / 同键异类型 / 首声明成员 leaf 或 plain → R-6 把 HEAD E204 转为错误载体提交 | SA8 §3.1 | §7.6.4 行为变化面第 3 类如实登记；§7.6.5 裁定不加固（理由）；T1(C) |
| **SA4 O-1**（实现轮 MINOR）：预存在「union 成员内 absent optional union 型字段整值 set → E205 `ok:false`」未被审计表登记；路由 design → T1(F) | SA4 §8 末行静态推演、§10 O-1、§11 V-1 | §2.2 新增锚行（`carrierCompatible` undefined 放行 / `carrierMismatchIssue` null throw）、§2.3 O-1 行（HEAD 与交付树两侧独立逐行核对，结论同 SA4）、§3 根因 3(vi)、§10.1 类 Ⅳ、§10.2 新增 **R-15**、§10.5 T1 **(F)**、§13.1 E18、§14.1、§15.4 |
| **SA2 N-1**（设计 iteration 1 MINOR）：设计五处「后续嵌套写 E204」为 iteration 0 `preferKey` 单段规则下的推论残留；#482 全路径 `hint`/`admitsPath` 规则下 T1(B)(C) 的后续嵌套写为 **S7 R-7 领域拒绝 400**（HEAD 为 E204） | SA2 §14 N-1、§8 S-8、§9 E-4；SA8 §I.3(h)(i)① 独立推演同判；SA3 §9.2 报告层已修正 | §3 根因 3(ii)、§7.6.4 类 3、§7.6.5 残余风险、§10.2 R-8 裁决列、§10.5 (B)(C)、§14.1 风险行——六处同步为「S7 R-7 400（HEAD 为 E204）」；本设计按交付树 `mutation.ts` / `mutation-local.ts` 独立复算（§15.4） |
| **SA8 RA11**（实现轮建议）：门 8 T1 登记文本 (B)(C) 标签「S6/R-7」应为 **S7 R-7**（S6 按值通过）；登记文本须可逐字立票 | SA8 §I.9 RA11、§I.3(h)；SA3 §9.2 | §10.5 重写为可逐字立票正文：(A)–(F)、管线记号（S7 = R-7 拒绝点）、逐例期望/实际（HEAD / #482 后）、RA3 两极性、(C) 显式「#482 R-6 新引入入口」、绕开、修法方向；§13.3 门 8 指明以 §10.5 iteration 2 为准 |

---

## 6. SA8约束落实

| 决议或义务（SA8 relevant_decisions 编号） | 设计位置 | 处理方式 | 是否需要设计后冲突复查 |
|---|---|---|---|
| ADR-0003 §3（L22–24）：联合 any-of；判别式缓存缺失/存在不得改变任何可观测行为——**R2** | §7.1 / §7.4 | 新 `walkUnion` 只读 `node.members`，不触 `node.discriminator`（构造性 INV-4，契约 F 组锚定）；全 `extract.ts` 保持零 `discriminator` 读取 | 否 |
| ADR-0003 被否方案「联合方案 C（字段并集超集）」（L38）；派生表示不变（L46）——**R3** | §7.5 | 派生表示（`{kind:'union', members}`）与 validate any-of 匹配不变；仅提取投影改为并集视角；互斥由 validate 按值裁决——不是方案 C | 否 |
| ADR-0007 L24：`extractYjsSnapshot` 只读固定 ROOT、严格验证载体、首个结构错误即停 | §7.1 | 载体验证与 fail-fast 不变；合并只发生在**全部成员试验完成且 ≥1 接受**之后（软拒不是结构错误，不触发 fail-fast） | 否 |
| ADR-0007 #237 修订节条款 1（L71–81：边界投影为局部 logical 值；构造正确的 detached Yjs 值）/ 条款 4(ii)（L98–107：边界内既存非法响亮拒绝）/ 4(iii)（set 目标位旧值不读）/ 4(iv)（触达面外让渡） | §10 / §7.6 | 投影无损化是条款 1 的兑现；R-7 把「边界内非法基线 / 结构不可导航」从 E204 归位为条款 4(ii) 的响亮拒绝；R-4 的 D4 遗留键按条款 4(iv) 风格显式让渡；条款 1「构造正确的 detached Yjs 值」的既有缺口（构造节点非值驱动）以 T1 另票、不在本票扩大 | 否 |
| ADR-0007 条款 5（L109–114）：E203/E204/E205 分类与错误分类表（经 L114 引入 `task_237_design.md` §7.3 表：L222「一切 live 状态异常 = 领域 issue」、L229「E204 保留给手造派生物」、L234）——**R5** | §7.6 / §9 / §10.4 | R-7 使 E204 触达集**只收窄**（union 无匹配 / 无容许匹配 → 领域拒绝）；两树分歧仍 E204；**R-7 不可分离**（§10.4：移除会把 P6b 类从 HEAD 的 400 新转化为 E204，与表相悖） | 实现后核对（R5） |
| ADR-0007 / 0033 / 0034：fast path 永久双轨；「不做什么」范围声明——**R10**（RA4 出处校正） | §10 | fast path 闸门零改动；legacy 轨仅 S7 导航 seam 加固（R-6/R-7），S5/S6 零改动。**出处校正**：「legacy 代码与 HEAD 逐字一致」是 `mutation-local.ts:344` 的 #237 实施期注释与 #237 设计记录的说法，**不是** ADR-0033/0034 原文；两 ADR 原文是「永久双轨（闸门）」与「不做什么（本 ADR 不改这些路径）」范围声明，不构成对 legacy 轨 S7 的永久冻结 | 否 |
| ADR-0007 L54 / L109–110：「零写入 / observer no-rollback / 禁 write-then-undo」 | §9 | R-7 拒绝发生在任何 live 写之前（S7 在 S8 事务外）；E201-C/E204 分类不削弱 | 否 |
| ADR-0007 条款 4(iv) + ADR-0010 follow-up (a)「合法性重建另票」——**R7** | §7.7 / §10.3 | R-4 让渡措辞仅限「未被任何**结构接受**成员声明的键」；不借让渡跳过已入快照键的值校验 | 否 |
| ADR-0008 L85–93：领域结果联合 / branded fatal；写槽映射零改动——**R11** | §9 / §11 | `packages/namespace-runtime/**` 零 diff；R-7 拒绝经 `!result.ok` 通道透传；无新稳定码 | 否 |
| doc-runtime AGENTS L9–14 / L18：公共 API 只经 `src/index.ts`；public-surface guard；mutation 契约变更跑根 typecheck/test——**R8 / R14** | §12 / §13.3 | `index.ts` 零改动；新符号皆包内；门 3/4 | 否 |
| vfsl AGENTS L12：两树分离、不得加入 Yjs 关注点——**R9** | §1.3 / §12 | `packages/vfsl/**` 零改动；不读 `derived.values`（D10） | 否 |
| 零 ADR / 规范 diff：`docs/adr/**`、`docs/vfsl/**`、`CONTEXT.md`、`docs/protocols/**`、`docs/integration/**`——**R1（RA1）** | §12 DENY / §13.3 门 6 / §13.1 E12 | 验证门从仅 `docs/adr` 扩为全集 + `pnpm-lock.yaml` + vfsl / 下游 / `index.ts` / `fatal.ts` 零 diff | 否 |
| 文档回写范围仅 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` + 源码头注；含「非方案 C」澄清——**R12** | §7.8 | 历史评审记录节零改写；#237 设计记录 L222 不改文件，仅在 R2.4 节加交叉引用注记（RA7） | 否 |
| 跨票登记义务：T1（R-8 + R-11 + R-15 + R6 全部极性与 (C)）另立 ticket 并在 issue 评论登记；D4 让渡声明与跨仓 follow-ups 贴入 issue 评论——**R13** | §10.3 / §10.5 / §13.3 门 8 | SA3 无发帖权限 → 实现报告附原文，由 Host/Controller 登记并回填链接（m-3）；**iteration 2：§10.5 重写为可逐字立票正文（含 (F)、S7 R-7 标签），登记以该文本为准** | 否 |
| **R6**：R-6 行为变化面须如实声明两个极性（宽容构造 → 错误载体提交；严格构造 → F7 400 误拒），并入 T1 / R-11 登记或加固 | §7.6.4 / §7.6.5 / §10.2 R-8 / R-11 / §10.5 | 裁定**不加固、扩范围让渡 T1**；两极性 + 数组元素变体 + R-14 一并登记；**iteration 2 补 live 缺席极性（R-15 / T1(F)）并把后续嵌套写残余改记为 S7 R-7 400（HEAD 为 E204）** | 实现后核对（R6）——SA8 实现轮已核 ✅ |
| **RA11**（实现轮建议）：门 8 T1 登记文本 (B)(C) 的「S6/R-7」应为「S7 R-7（`ok:false`，文案含『子树可容许剩余路径』；S6 按值通过）」；设计五处「后续嵌套写 E204」为 iteration 0 残留 | §10.5 / §3 / §7.6.4 / §7.6.5 / §10.2 R-8 / §14.1 | 本轮**直接修正设计文本**（不再以「登记文本为准」豁免残留）；§10.5 标签统一为 S7 R-7 | 否 |

---

## 7. 设计决策与主要备选方案

### 7.1 K1：`walkUnion` 新算法（`extract.ts:154-177` 替换）

```ts
/**
 * union 提交层仲裁（§4.5.2 唯一权威，恒两结局；issue #482 修订）：
 * 1. 试验全部成员、不在首个接受处短路；≥1 成员结构接受 → 深合并全部接受成员的快照视角
 *    （mergeUnionViews；单接受者直接返回其视角）。快照键空间 = 联合键空间（v1-spec §物化：
 *    成员字段键集之并集）的在场部分——合法数据恒无损（真实成员必接受）。
 * 2. 全拒且有真 issue → 声明序首个真 issue（不变）。
 * 3. 全软拒 → 回退成员 0 提交提取（不变；合并只作用于出口 1）。
 * 判别式（node.discriminator）零读取（D5/INV-4，构造性保证）。
 */
function walkUnion(node, live, path, resolve): WalkResult {
  let firstIssue: ExtractIssue | undefined;   // 声明序首个真 issue（跨试验保留，与 HEAD 同）
  const accepted: unknown[] = [];             // #482：全部结构接受成员的快照视角（成员声明序）
  for (const member of node.members) {        // 成员声明序（§4.9）——不再短路
    const t = trialMember(resolve(member), live, path, resolve);
    if (t.accept) { accepted.push(t.snapshot); continue; }   // 软拒 = 不进 accepted；硬拒 = firstIssue 候选
    if (t.issue !== undefined && firstIssue === undefined) firstIssue = t.issue;
  }
  if (accepted.length > 0) {                  // 出口 1（≥1 接受）
    return { kind: 'value', snapshot: accepted.length === 1 ? accepted[0] : mergeUnionViews(accepted, path) };
  }
  if (firstIssue !== undefined) return { kind: 'issue', issue: firstIssue };   // 出口 2（逐字不变）
  const first = node.members[0];
  if (first === undefined) throw new Error('union 无成员（手造派生物）');        // → 崩溃边界 E100（不变）
  return walk(resolve(first), live, path, resolve);                            // 出口 3（逐字不变）
}
```

**`trialMember` 零改动**（`extract.ts:187-226`）。软拒/硬拒分类的保留方式：`trialMember` 三结局类型与判定逻辑不变；消费侧由「首个 accept 即返回」改为「accept → 收集视角；硬拒（携 issue）→ firstIssue 候选；软拒（无 issue）→ 既不收集也不报错」。因此：

- 全拒 + 有真 issue：`firstIssue` 仍是**声明序**首个真 issue（软拒不遮蔽硬拒的发现，与 HEAD 同）。
- 全软拒：`accepted` 空、`firstIssue` undefined → 回退成员 0。
- 混合（有接受、有硬拒/软拒）：出口 1，只合并接受者视角——与 HEAD「有接受即出口 1」的出口选择一致，仅输出从「首个接受者视角」变为「接受者视角并集」。

**无损性论证**（owner 裁决 ③）：合法 union 值在真实成员 M* 下结构接受（必填全在场、载体无错位、值域合法）⇒ `accepted ≥ 1`；M* 的视角 = live 在场键集（封闭成员：未知键在合法数据下不存在；Record 成员：键集即在场集）；其他接受者视角 ⊆ 在场键集 ⇒ 合并 = 在场键集 = `readLogicalValueAtPath` 投影键集（逐层归纳：嵌套 union / 封闭对象 / Record / 数组同理）。

**复杂度**：每 union 全成员试验，取消接受短路；最坏 `m^深度` 上界与 §4.10 既有登记同级（深度 ≤ `MAX_TYPE_NESTING=100`，真实 schema m 与深度个位数）——owner 已接受（裁决①「成本上成员数很小、无渐进代价」）。

### 7.2 K2：`mergeUnionViews`（extract.ts 新增私有函数）

**输入不变量**：`views` 是同一 live 值经 ≥2 个结构接受成员 `walk` 得到的纯 JSON 快照（INV-1/2：新鲜对象，与 live 解耦）。同一 live 载体 ⇒ 各视角的**投影族**恒同：Y.Map → 只有 map 节点接受 → 对象；Y.Array → 只有 array 节点接受 → 数组（长度 = live 长度）；Y.XmlFragment → 字符串；plain 域 → `copyPlainValue(live)` 与节点无关 ⇒ 各视角逐字节同值。

```ts
/** 视角分类（快照为纯 JSON：对象原型恒 Object.prototype/null，无数组以外的容器）。 */
type ViewClass = 'scalar' | 'array' | 'object';
function classifyView(v: unknown, path): ViewClass {
  if (v === null || typeof v !== 'object') return 'scalar';          // 标量 / null / XML 字符串
  if (Array.isArray(v)) return 'array';
  return 'object';                                                    // Y.Map 投影对象（map / Record 形）
}

/**
 * union 接受成员视角深合并（issue #482 裁决②）。规则：
 *  - 各视角分类必须一致；不一致 = 不可达态（同一 live 载体的投影族恒同）→ throw → DOCRT-E100。
 *  - scalar：各视角按构造恒等 → 取首个（声明序）。
 *  - array：长度必须相等（同一 Y.Array）——不等 → throw（不可达态）；逐下标收集各视角元素，单视角元素直接复用，
 *    多视角元素递归合并。
 *  - object：键序 = 首视角键序 + 后续视角新键按其出现序追加（INV-8 确定性）；每键收集持有该键的视角值，单视角直接复用，
 *    多视角递归合并；写入一律 putSnapshotKey（D13——Record 动态键可达 '__proto__'）。
 */
function mergeUnionViews(views: readonly unknown[], path: Array<string | number>): unknown {
  const classes = new Set(views.map((v) => classifyView(v, path)));
  if (classes.size !== 1) throw new Error(`union 视图合并不可达态（投影族分歧 @${renderPath(path)}）`);
  const cls = classes.values().next().value as ViewClass;
  if (cls === 'scalar') return views[0];
  if (cls === 'array') {
    const len = (views[0] as unknown[]).length;
    for (const v of views) {
      if ((v as unknown[]).length !== len) throw new Error(`union 视图合并不可达态（数组长度分歧 @${renderPath(path)}）`);
    }
    const out: unknown[] = [];
    for (let i = 0; i < len; i++) {
      const col = views.map((v) => (v as unknown[])[i]!);
      out.push(col.length === 1 ? col[0] : mergeUnionViews(col, [...path, i]));
    }
    return out;
  }
  const out: Record<string, unknown> = {};
  const keyOrder: string[] = [];
  for (const v of views as Record<string, unknown>[]) {
    for (const k of Object.keys(v)) if (!keyOrder.includes(k)) keyOrder.push(k);
  }
  for (const k of keyOrder) {
    const col = (views as Record<string, unknown>[]).filter((v) => Object.hasOwn(v, k)).map((v) => v[k]!);
    putSnapshotKey(out, k, col.length === 1 ? col[0] : mergeUnionViews(col, [...path, k]));   // D13
  }
  return out;
}
```

（`keyOrder.includes` 为 O(键数²) 仅在键数极小的成员视角合并中出现；SA3 可用 `Set` 去重，语义等价。读 `v[k]` 对 own `'__proto__'` 数据属性安全——own 数据属性遮蔽原型 accessor，`detached-build.ts:162` 同款实证；写入侧绝不赋值式。）

**长度不等 / 元素类型混合的裁决**：二者皆为**不可达态**——所有数组视角读同一 `Y.Array`（长度恒 `ya.length`，嵌套 union 归纳成立），同一 live 元素的载体唯一（Y.Map / Y.Array / plain 互斥）。裁决为 **throw → 顶层崩溃边界 `DOCRT-E100`**（`ok:false`，path `[]`，expected/actual `'internal'`），对齐 `carrierOf` 返回 null（`extract.ts:364-370`）与「union 无成员」既有先例：不可达态是实现/环境缺陷信号，禁静默取首/取并。可达的「异形」只有对象键集不同与数组元素对象形状不同——二者正是递归合并的用例（契约 D / D-array）。

**单接受者直接返回**：`accepted.length === 1` 时不经 `mergeUnionViews`，输出与 HEAD 逐字节同（既有 21 用例 / 47 项 extract 测试全部落在单接受者或全拒路径——SA6 参考修复 936/936 佐证）。

**不可达态在内部调用方的表现**（§9 详）：`extractYjsSnapshot` 顶层 catch → E100；mutation-local S5 内 `walk` 抛出 → `prepareMutation` catch（非 `DerivedInvariantError`）→ `DOCRT-E205`；`verifyBoundaryIntact` / `verifySnapshotIntact` 内 → E201 变体 D。与 `carrierMismatchIssue` 的既有 null 不可达态行为同款。

### 7.3 K3：Record 形成员参与并集——**无 carve-out**

**结论**：Record 形成员按裁决①无条件参与：其试验 = 直接 `walk`（无缺失概念），只要 live 为 Y.Map 且各动态键下钻无真 issue 即接受，视角 = 全部在场键；该视角 ⊇ 任何封闭成员视角，合并结果 = 在场键集。

**依据**：
1. 裁决①「合并**所有**结构接受成员的快照视角」无 carve-out 例外；carve-out 将与契约 E-0 组（`{a:'x',k:'y'}` 两种序）和裁决①直接冲突——SA6 §15 第 1 点已明示须 owner 显式裁决、不得静默；本设计不引入该冲突。
2. `v1-spec.md:210-213`：联合键空间 = 成员字段键集之并集——Record 成员的「字段」即动态键集，其并集贡献恰为在场键。
3. carve-out 会在混合场景复现本 bug：`Record<string, X> | {a; extra?}` + live `{a:'x', k:'y'}`，封闭成员在前时首个接受者 = 封闭成员，carve-out ⇒ 丢 `k`。
4. 不引入方案 C 式过度接受：并集视角进入 `validateLogicalSnapshot` 后仍按成员逐个 by-value 裁决（Record 成员仅在**每个**动态键值满足槽 schema 时接受；封闭成员对未知键响亮拒绝）。副作用是 keep-root 对「Record | 封闭」联合下含**值非法**动态键的存量文档从「因丢键而放行」变为正确 400（关闭校验绕过），属 owner 预期的「只有当前输出本就有损的场景改变可观察行为」。
5. 受裁决既有测试修订成立且不再回退：`extract-union-trial.test.ts`「声明序反向」期望 `{a:'x',k:'y'}`（工作区已落）。

**导航影响**：mutation-local 的 `Record | 封闭对象` union map 位在封闭成员声明在前时，HEAD 因 S5 取封闭成员视角（丢动态键）→ S7 `resolveNode` 选中封闭成员 → `childNodeOf` 缺字段 → E204（探测 P1）。并集后分两种情形：(i) live 已含 ≥1 动态键 → 并集 = Record 视角 ≠ 封闭视角 → 只有 Record 成员匹配 → 导航落 `<key>` 槽 → `set u.<新键>` 成功（**提取修复即修复**，§10 R-2）；(ii) live 仅含封闭声明键 → 两成员视角相同 → 需 §7.6 R-6「剩余路径容许性」才能命中声明该键的 Record 成员（§10 R-6）。

### 7.4 K4：INV-4 构造性保持

新 `walkUnion` / `mergeUnionViews` 的输入只有 `node.members`、`live`、`path`、`resolve`——不读 `node.discriminator`、不读 `derived.values`（D10）。INV-4「提取器输出与 `node.discriminator` 的存在/缺失无关」由构造保证；契约 F 组（剥离全部 `discriminator` 节点 + 篡改 `byValue` 全部改指成员 0，合法与非法文档均逐字节不变）为回归锚，补齐设计记录 B11「当前无对应测试」的缺口。

### 7.5 K4：本修复**不是** ADR-0003 被否的「联合方案 C（字段并集超集）」（文档回写须明示）

| 维度 | 联合方案 C（被否，ADR-0003:38） | 本修复（#482） |
|---|---|---|
| 派生表示 | 把 union 节点替换为字段并集超集对象，**丢失互斥信息** | `{kind:'union', members}` **不变**；成员列表与 ref 表示不变 |
| 匹配语义 | 单一超集对象接受「不属于任何成员」的数据 | `validateLogicalSnapshot` any-of **不变**：按值逐成员，封闭对象未知键 / 枚举不匹配 / 缺必填响亮拒绝 |
| 改动面 | 引擎契约（公共派生形状） | 仅 `extractYjsSnapshot` 投影层：把 union 位的快照从「某成员视角」改为「接受成员视角并集」——兑现 v1-spec L210–213「键空间为各成员字段键集之并集」在投影层的口径 |
| 互斥裁决位 | 无 | `validate.ts:493-537 / :640-696`（未改）：并集视角若不属任何成员（如 raw 注入 `{kind:'other', rawType, text}`）→ 全成员拒绝 → 400 |

因此 **零 ADR diff**：ADR-0003 §3 any-of 与判别式缓存条款构造性保持；ADR-0007 L24（extract 职责）/ L27（#237 修订后管线）/ #237 修订节条款 1–7 的明文契约无变化（「只把该边界投影为局部 logical 值」——投影内容无损化是兑现而非修订）；**ADR-0007 不加修订注记**（注记先例 ADR-0033/0034 均因触达面/校验语义明文变化而加，本票无此类变化）。被修订的只是设计记录（`wiki/raw/…extract-yjs-snapshot_design.md`，docs/AGENTS.md：「历史证据，非规范」）的 D5/§4.5.2/§4.5.3，由 owner 裁决④授权回写。

### 7.6 K5：导航 seam 加固（审计裁决 R-6 / R-7 / R-12 / R-13 / R-14；`mutation.ts` + `mutation-local.ts`）

#### 7.6.1 问题（§3 根因 2；探测 P1 / P3 / P6b / S-1 / S-2）

`resolveNode` 在 union 位取「首个视角等于边界逻辑值」的成员，无匹配时抛 `DerivedInvariantError` → E204；成员递归在循环内抛出。提取修复后，合法基线总能命中真实成员，但：
- **R-6 / R-12 / R-13 同视角多成员歧义（合法基线）**：(a) 全可选兄弟成员 `{kind:"a"; x?} | {kind:"b"; y?}` + `{kind:"b"}`，`set content.y`（P3）；(b) `Record | 封闭对象` 封闭在前 + live 仅含封闭声明键 `{a:'x'}`，`set u.k`（P1）；(c) 嵌套 union ref 成员 `Content = Inner | C`，`Inner = A | B`，live 属 C，`set content.z`（S-1——递归内提前抛出）；(d) union 数组元素全可选 `{x?}[] | {y?}[]` + `[{}]`，`set u.0.y`（S-2——数值段无字符串键可偏好）；(e) 缺必填非法基线 `{kind:'other'}` 上 `set content.rawType`（`walk` 不软拒，`other` 成员视角亦为 `{kind:'other'}`）。(a)(b)(d)(e) 皆是「≥2 成员视角等于边界逻辑值，声明序首个匹配不声明目标路径」→ `childNodeOf` 缺字段 → **E204 fatal**；(c) 是「首个成员（嵌套 union）无匹配即提前终止」→ **E204 fatal**。违反票面 AC「合法 union 边界 mutate 成功」。
- **R-7 非法基线无单一成员视角**（跨成员键 / 缺必填且无成员容许）：并集视角不属任何成员 → **无匹配 → E204**；HEAD 下同一输入常因残缺视角被 S6「侥幸」拒绝为 400（P6b），仅提取修复后会**新转化为 fatal**（零写入）——ADR-0007 #237 条款 4(ii) 要求边界内既存非法「响亮拒绝」（ok:false），而非 fatal。
- **R-14 结构不可下钻（合法基线、罕见）**：全部视角匹配成员在中间步的声明为 `YLeaf` / `YPlainArray`（值合法但结构树为终态）→ HEAD E204（「穿越不可下钻结构终态」）；非 union 同款由 plan 层拒绝（`drillStep` out 为空）。领域拒绝是正确结局（doc-runtime 不导航进 YLeaf 值），文案只陈述导航事实。

#### 7.6.2 合法性引理（加固安全性的根据；修订版——含「递归不提前终止」前提）

记边界 union 为 U，relPath 为 `p[0..n)`，第 i 步的 hint 为 `p[i..n)`（本步段 + 其后全部段）。**前提**：① `probeUnion` 不抛出无匹配哨兵（递归不提前终止，外层总能尝试全部成员；`resolve` / `walk` 的非哨兵异常原样透传，见 (vi)——SA4 O-2 口径）；② 基线 phase-1 合法（live 在 U 的某成员 M0 下按值合法，live 无未声明键）；③ S6 通过——U 的某成员 M* 按值接受 proposed（proposed = live ∪ mutation）；④ 本步为 relPath 的中间步或 `set` / `delete` 终段。

- (i) **M* 是视角匹配成员**：封闭成员 M* 接受 proposed ⇒ M* 声明 proposed 的全部键 ⊇ live 在场键集 ⇒ M* 对 live 的视角 = 在场键集 = 边界逻辑值（S5 并集）；Record 成员视角恒 = 在场键集。
- (ii) **M* 子树容许 relPath 每一步**：proposed 在 M* 下按值合法 ⇒ 沿 relPath 的每个中间容器在 M* 中的声明处必为 map / Record / array / union 节点并声明下一分段（封闭精确字段 / `<key>` 槽 / 整数下标 / union 任一成员），否则 proposed 在该步不合法——唯一例外是该声明为 `YLeaf` / `YPlainArray`（终态但值合法），见 (v)。
- (iii) **存在性**：合法基线 + S6 通过 ⇒ 每一步 `admitting ≠ undefined`（声明序可能先遇到其他「视角匹配且容许」成员——皆可下钻到声明该路径的节点；所选成员的终段构造节点差异归 R-8 / T1）。
- (iv) **哨兵分类**：`admitting === undefined`（无匹配，或有匹配但无一容许剩余路径）⇒ 基线非法（键跨成员分布 / 缺必填且无成员容许）或手造派生物 ⇒ 领域拒绝是正确分类（ADR-0007 #237 条款 4(ii)；#237 §7.3 L222「一切 live 状态异常 = 领域 issue」）。
- (v) **例外（R-14）**：全部视角匹配成员在该步声明为 `YLeaf` / `YPlainArray` ⇒ 哨兵在合法基线上触发 ⇒ 领域拒绝仍是正确结局（结构上不可导航；与 plan 层对非 union 终态下钻的拒绝同向）——HEAD 为 E204；文案不得断言基线非法。
- (vi) **两树分歧不伪装**：`admitsPath` / `probeUnion` 内 `resolve` 抛错（ref 环 / 缺名，手造）仍走 `DerivedInvariantError` / Error → E204 / E205（与 HEAD `resolveNode` 同通道）；plan 层已保证路径段在某成员结构树中存在，故合法派生物下哨兵只能由数据态触发。

#### 7.6.3 规格

```ts
// mutation.ts —— @internal（不经 index.ts 导出）
/** issue #482 审计裁决 R-7：换根导航在 union 位找不到「视角 = 边界逻辑值」（给定 hint 时还须「子树可容许 hint」）
 *  的成员。最外层 resolveNode 是唯一抛出点；内层 probeUnion 不抛出无匹配哨兵（R-12；非哨兵异常——
 *  resolve 抛错 / walk 既有不可达态——原样透传，SA4 O-2 口径）。mutation-local S7 捕获哨兵后转领域拒绝零写入。
 *  其余 DerivedInvariantError（两树分歧：载体不一致 / 非 union 节点缺字段 / 穿越终态）仍 → E204。 */
export class UnionViewMismatchError extends DerivedInvariantError {
  constructor(message: string) {
    super(message);
    this.name = 'UnionViewMismatchError'; // 基类构造器已置 'DerivedInvariantError'，子类须覆写方可辨（m-8）
  }
}

type Path = Array<string | number>; // 复用 mutation.ts:109 既有别名（不新增声明）

/** 成员视角 = 边界逻辑值？（HEAD resolveNode :558-560 的判定逐字搬迁） */
function matchesView(node: StructureNode, live: unknown, logical: unknown, resolve): boolean {
  if (!carrierCompatible(node, live)) return false;
  const trial = walk(node, live, [], resolve);
  return trial.kind !== 'issue' && logicalValuesEqual(trial.snapshot, logical);
}

/** 结构树路径可容许性（只读导航偏好；与 vfsl drillStep「任一成员出现即存在」同向；Record 槽优先规则与 childNodeOf 同款）。
 *  segs[i..] 为待容许段：union → 任一成员可容许；map → Record 槽优先、否则精确字段；array → 整数下标；
 *  leaf / plain / xml-fragment → 终态不接纳下钻。终止：成员图无环（E106）+ 每步 i 严格递增。 */
function admitsPath(node: StructureNode, segs: Path, i: number, resolve): boolean {
  if (i >= segs.length) return true;
  const current = resolve(node); // 缺名 / 环（手造）→ 抛错 → 与 HEAD resolveNode 同通道 E204
  const seg = segs[i];
  switch (current.kind) {
    case 'union': return current.members.some((m) => admitsPath(m, segs, i, resolve));
    case 'map': {
      if (typeof seg !== 'string') return false;
      const record = current.fields.length === 1 && current.fields[0]?.name === '<key>' ? current.fields[0].node : undefined;
      const child = record ?? current.fields.find((f) => f.name === seg)?.node;
      return child !== undefined && admitsPath(child, segs, i + 1, resolve);
    }
    case 'array': return typeof seg === 'number' && admitsPath(current.element, segs, i + 1, resolve);
    default: return false;
  }
}

/** 非抛出探测（R-12）：按成员声明序返回 { first: 首个视角匹配成员, admitting: 首个「视角匹配 ∧ 子树容许 hint」成员 }。
 *  hint 为 undefined 时二者同值（HEAD 语义）。嵌套 union / ref→union 成员递归同样非抛出——内层无匹配即返回空，
 *  外层继续其余成员。 */
function probeUnion(node: StructureNode, live: unknown, logical: unknown, resolve, hint: Path | undefined):
  { first: StructureNode | undefined; admitting: StructureNode | undefined } {
  let current = resolve(node);
  if (current.kind === 'root') current = resolve(current.node);
  if (current.kind !== 'union') {
    if (!matchesView(current, live, logical, resolve)) return { first: undefined, admitting: undefined };
    const admits = hint === undefined || admitsPath(current, hint, 0, resolve);
    return { first: current, admitting: admits ? current : undefined };
  }
  let first: StructureNode | undefined;
  let admitting: StructureNode | undefined;
  for (const member of current.members) {
    const r = probeUnion(member, live, logical, resolve, hint); // 不抛出无匹配哨兵（R-12）；非哨兵异常原样透传
    if (first === undefined) first = r.first;
    if (admitting === undefined) admitting = r.admitting;
    if (admitting !== undefined) break; // 声明序首个容许匹配已得
  }
  return { first, admitting };
}

/** 唯一抛出点（最外层）。hint = 本步起的剩余路径（含本步段）；终点解析不传 hint（整值 set 构造节点沿 HEAD 语义，R-8/T1）。 */
function resolveNode(node: StructureNode, live: unknown, logical: unknown, resolve, hint?: Path): StructureNode {
  let current = resolve(node);
  if (current.kind === 'root') current = resolve(current.node);
  if (current.kind !== 'union') return current;
  const { first, admitting } = probeUnion(current, live, logical, resolve, hint);
  if (hint === undefined) {
    if (first !== undefined) return first;                                                   // 终点：HEAD 语义
    throw new UnionViewMismatchError('换根导航未找到「视角等于边界逻辑值」的联合成员');
  }
  if (admitting !== undefined) return admitting;                                             // R-6 / R-13
  throw new UnionViewMismatchError(`换根导航未找到「视角等于边界逻辑值且子树可容许剩余路径 ${renderPath(hint)}」的联合成员`); // R-7 / R-14
}

// navigateLive 循环（:520-543）：每步 hint = path.slice(i)（本步段 + 其后全部段）；map / array 分支逐字不变；childNodeOf 签名与实现不变
for (let i = 0; i < path.length; i++) {
  const seg = path[i];
  const resolved = resolveNode(node, live, logical, resolve, path.slice(i)); // R-6：含数值段（R-13）与嵌套 ref（R-12）
  /* …原 map / array 分支… */
}
return { live, node: resolveNode(node, live, logical, resolve) };            // 终点：无 hint（HEAD 语义）
```

（`renderPath` 为 mutation.ts 内私有 6 行（与 `extract.ts:375` / `detached-build.ts:303` / `install-verify.ts:323` 同文，沿 install-verify.ts:18 私有重定义先例）；`path.slice(i)` 每步一次分配，路径长度个位数，SA3 可改为索引传递，语义等价。）

**一条规则覆盖全部歧义形态**：`hint: Path`（子树容许整条剩余路径）同时覆盖：字符串段（R-6 (a)(b)(e)）、数值段步入 union 数组（R-13：`{x?}[] | {y?}[]` 的 `set u.0.y`——hint `[0,'y']` 选中 `{y?}[]`；更深路径如 `{a?:{x?}}[] | {a?:{y?}}[]` + `[{a:{}}]` 的 `set u.0.a.y` 亦覆盖——两成员视角皆 `[{a:{}}]`，`a` 段两成员皆声明，单段偏好会选 m1 并在 `y` 段 E204；全路径 hint `[0,'a','y']` 选中 `{a?:{y?}}[]`——不限于「取下一段」，锚 AH-5(b)）、嵌套 union ref 成员（R-12：`probeUnion` 非抛出）。不需要单独的「成员是否声明键」谓词——`admitsPath` 对单段 hint 即退化为该判定。

```ts
// mutation-local.ts —— S7 换根导航（array legacy :456；union :520 / :542 / :549）
/** R-7：UnionViewMismatchError → 领域拒绝（零写入）；其余异常原样上抛（E204/E205 分类不变）。
 *  文案只陈述导航事实（M-1(c)），不断言基线非法。 */
function navOrReject<T>(prefix: Path, fn: () => T): { kind: 'ok'; value: T } | { kind: 'fail'; issues: MutationIssue[] } {
  try { return { kind: 'ok', value: fn() }; }
  catch (err) {
    if (err instanceof UnionViewMismatchError) {
      return failIssue([...prefix], `${err.message}——无法定位写入位，零写入；可改为对该边界整体 set（kind=target）`);
    }
    throw err;
  }
}
```

四处 `navigateLive` 调用改经 `navOrReject(plan.prefix, …)`，`kind === 'fail'` 直接返回（array legacy 的 prefix = 完整目标路径）。领域 issue 携 `path = [...plan.prefix]`、无稳定码（信封/形状类外的普通领域拒绝，与既有 union 边界拒绝同款）。

**调用点事实（m-2 修正）**：`resolveNode` / `navigateLive` 的活跃调用方只有 mutation-local S7 四处；`prepareCommit`（legacy `set([])`）的 `navigateLive` / `resolveNode` / `childNodeOf` 分支（`mutation.ts:434-475`）为 #237 后**死代码**（`mutation.ts:195-200` 非空路径全部走局部管线；`:428-432` `set([])` replace-root 早返）——新签名（可选 `hint`）向下兼容、行为不变、哨兵不可达；若逃逸仍按 `DerivedInvariantError` → E204（`mutation.ts:215-225` 不变）。

#### 7.6.4 行为变化面（RA3 两极性如实登记）

| 类 | 输入 | HEAD | 设计后 | 裁决 |
|---|---|---|---|---|
| 1（R-6 / R-12 / R-13） | ≥2 成员视角匹配、声明序首个不容许剩余路径、后位成员容许（P1 / P3 / S-1 / S-2 / AH-2(b)）；或首个成员为嵌套 union 且无匹配（S-1） | **E204 fatal** | 成功写入 | 加固落地；锚 AH-1 / AH-3 / AH-4 / AH-5(a)(b) / AH-2(b) |
| 2（R-7 / R-14） | 无匹配成员（P6b 键跨成员分布）；或有匹配但无一容许剩余路径（R-14 全部匹配成员为 `YLeaf`/`YPlainArray`） | E204 fatal（P6b 为 S6「侥幸」400；R-14 为「穿越不可下钻」E204） | `{ok:false}` 零写入，事实文案 | 加固落地；锚 AH-2(a) / AH-2(c) |
| 3（**RA3 新入口，T1(C)**） | ≥3 匹配成员同键异类型：首个匹配成员不声明目标段、首个**容许**成员的终段为 leaf/plain（构造宽容）、后位容许成员为 Y.Map/Y.Array 且为按值合法成员（SA8 §3.1：`{kind:"b"; w?} \| {kind:"b"; v?: string} \| {kind:"b"; v?: YMap<{q}>}` + `{kind:'b'}` + `set content.v={q:1}`） | E204 零写入（首匹配不声明 → `childNodeOf` 缺字段） | 按首容许成员（leaf）构造 → plain 对象提交：**逻辑值正确**（读回 `{q:1}` 一致）、**载体相对按值合法成员错误**；keep-root 看不见；后续 `set content.v.q` → **S7 R-7 领域拒绝（`ok:false` 400，零写入；文案含『子树可容许剩余路径』）**——leaf 成员视角匹配但 `admitsPath(v→q)` 为假、YMap 成员因载体错位不匹配视角（HEAD：2 成员形态到达同一错误载体状态后为 E204「穿越不可下钻」；≥3 成员形态在 HEAD 第一步即 E204，到不了该后续写） | **不加固、登记 T1**（§7.6.5）；相对 HEAD 的即时 fatal（namespace 503）是改善而非恶化；残余 = 错误载体提交 + 后续嵌套写 S7 R-7 400（HEAD 为 E204；2 成员同键异载体 HEAD 已有同款提交，预存在 R-11 家族） |
| 4（T1(A)，R-6 不改变） | 2 成员即可达：首个容许成员的终段构造严格（YMap 节点收字符串 payload）——S-3 | F7 400 误拒 | 同 HEAD（首个容许成员 = 首个声明者） | 让渡 T1(A) |
| 5（T1(F)，R-15） | union 穿越路径 set 终段为**成员内 absent optional union 型字段**：契约 fixture `{kind:'image', mediaId:'x'}` + `set content.enrichment = {status:'done', at:1}`（S5/S6 通过；S7 终点 `resolveNode(union, undefined, undefined)`） | `{ok:false}` **E205**「内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」」（`carrierCompatible(map, undefined)` 放行 → `walk(member, undefined)` 先于 E204 分支抛 `Error`）；零写入、非 fatal | 与 HEAD 逐字同（`matchesView` 为 HEAD 循环体逐字搬迁；`navOrReject` 只捕获哨兵，`Error` 原样上抛 → `prepareMutation` E205）——#482 既不引入也不修复 | 预存在；**显式让渡 T1(F)**（§10.2 R-15；SA4 O-1） |
| 0 | 其余合法输入（单一匹配 / 首匹配即容许 / 两树分歧）、`prepareMutation` E204/E205 分类、`verifyBoundaryIntact` E201-C/D 分类 | — | 与 HEAD 逐字同 | — |

#### 7.6.5 裁定：终段构造节点载体歧义（M-2 / RA3）**不在本票加固，扩范围让渡 T1**

**裁定**：R-6 保持为「导航偏好」（只决定沿哪个成员下钻），**不**在本票改为值驱动的终段成员选择；R-8 / R-11 / T1 范围扩为「union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员（非 payload 值驱动）」整族（§10.2 R-8 / §10.5），两极性 + 数组元素变体 + RA3 新入口 + **live 缺席极性（R-15 / T1(F)：absent optional union 型字段整值 set → E205，HEAD 同款）**一并写入 T1 正文与 issue 评论登记（§13.3 门 8）。

**理由**：
1. **预存在且与 #482 根因无关**：极性 (ii)（S-3 F7 400）、(B) 内层 union 整值 set、(D) 数组元素构造、(E) `buildUnion` 宽容、**(F) live 缺席 E205** 在 HEAD 同款可达；本票不引入。(C) 的 ≥3 成员形态是 R-6 把 HEAD 的即时 E204 转为「逻辑值正确的提交 + 潜在载体偏差」——不是新数据破坏（读回一致），且 HEAD 对 2 成员同键异载体已有同款错误载体提交。
2. **正确修法必须是值驱动**：结构树 leaf / plain 对任意 JSON 宽容（`detached-build.ts:126-128`），纯结构判据无法区分「`v: string`」与「`v: YMap<{q}>`」成员；需要用值树（`validateSubtree`）对每个候选成员的终段做按值裁决、或收紧 `buildDetachedValue` 对 leaf/plain 对象 payload 的宽容——两者都改变 ADR-0007 条款 1「构造正确的 detached Yjs 值」的实现语义与 S7 成本模型，须独立 A-6 等价矩阵与评审（SA2 iteration 0 §11 对 R-8 同判）。
3. **半修比让渡更难审计**：仅做「构造侧 union 化」（对匹配成员的终段节点逐个 `buildDetachedValue` 取首个成功）可修 (ii) / (D) 但不修 (C)/(E)（leaf 仍首个成功），且引入「导航选一个成员、构造选另一个成员」双事实源。
4. **不新增 fatal 入口**：R-6 的新入口把 fatal 变为成功；R-7 把两类 fatal 变为 400；E204 触达集只收窄（SA8 R5）。T1(B)(C) 错误载体提交之后的后续嵌套写亦不新增 fatal——在全路径 `hint` 规则下为 S7 R-7 400（HEAD 为 E204），与理由 1「预存在」及本条自洽（iteration 1 残留的「后续嵌套写 E204」为 `preferKey` 单段规则推论，已订正；SA2 N-1）。(F) 的 E205 为 HEAD 同款 `ok:false`，非 fatal。

**残余风险（随 T1 登记）**：类 3 / 类 4 / 类 5 输入在 T1 落地前分别是「错误载体提交（逻辑值正确、读回一致、keep-root 通过；后续嵌套写为 **S7 R-7 400**，HEAD 为 E204）」「合法写 F7 400 误拒」「合法写 E205 `ok:false` 内部错误」；三者均**零数据丢失、零 fatal**（不置 `state.fatal`、写槽可用）、可被 keep-root 读回；nomic-server 侧暂以「整体 set 边界值（kind=target，payload 驱动 `buildUnion`）」绕开类 4 / 类 5。

---

### 7.7 范围边界：未被任何接受成员声明的键（D4，本票不修）

封闭成员视角只含「已声明且在场」的键；Record 成员视角含全部在场键。于是「未被**任何接受成员**声明的键」（旧 schema 遗留键；或仅被硬拒成员声明——如 Record 成员因某个动态键值载体错位被硬拒时其余动态键）不进快照。后果：keep-root 与 union 边界写的校验都看不到这些键（live 保留、不检测、不修复）。可达前提：文档已违反 phase-1 前置（合法写路径与 keep-root 校验都不会产生未知键；来源只能是带外写 / 损坏存量）。票面明示本票不修、不提供通用未知键检查；契约 E-0 负控锚定提取侧。裁决 R-4（§10）为显式让渡。

### 7.8 K6：文档回写规格（非 ADR；沿 R2.3「仅设计文档回写，非新设计轮」先例）

**A. `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`**（原位更新 + 文末新增修订节；历史评审记录节零改写）：

| 位置 | 回写内容 |
|---|---|
| 行 5 状态行 | 追加「R2.4（issue #482 回写，2026-12-01）」 |
| 摘要 3（行 16） | 「首个接受者胜」→「试验全部成员、深合并所有结构接受成员视角（#482）」 |
| D5（行 30） | 仲裁列改写为新三出口；被否方案栏追加「首个接受者胜（R2 原案——#482 证伪：被选中成员决定快照键集，合法数据有损）」「浅合并 / 同键取首个接受者（嵌套同名异形下沉一层复现）」「Record 形成员 carve-out（与裁决①/契约 E-0 冲突）」 |
| D11（行 36） | 「union 试验成本受 fail-fast 与接受短路约束」→「受 fail-fast 约束；#482 起无接受短路，每 union 全成员试验，`m^深度` 上界不变」 |
| D13（行 38） | 覆盖面追加「union 视图合并写入（`mergeUnionViews`）」 |
| §4.3 全景表 union 行（**行 253**；行 248 为 Record 行、250 为 xml-fragment 行） | 「接受成员的快照」→「全部结构接受成员视角的深合并（#482 §4.5.2）」 |
| §4.5.1 | 语义不变；增注「软拒/硬拒分类由 §4.5.2（R2.4）消费：接受→收集视角；硬拒→首真 issue 候选；软拒→既不收集也不报错」 |
| §4.5.2 | 伪代码替换为 §7.1 版本；三条出口改写（出口 1 = ≥1 接受 → 深合并，含 §7.2 规则表与不可达态裁决；出口 2/3 不变） |
| §4.5.3 | 第 2 点不变；**第 3 点「收益为零」重写**：提取器必须试验全部成员以构造并集视角，判别式跳转至多重排试验顺序、省不了任何成员的视角贡献；且 §4.5.3 第 1 点（ADR-0003 缓存条款）与第 2 点（可构造反例）仍成立 → 判别式主选仍被否。**新增第 4 点**「非 ADR-0003 方案 C」（§7.5 表） |
| §4.5.4（行 422） | 出口 3 的终止论证不变；**新增注记（m-4）**：「R2.4 起出口 1 亦递归（`trialMember → walk → 嵌套 walkUnion`）且 `mergeUnionViews` 自身递归——终止性由成员图无环（E106；ref 解析每调用局部 memo + inFlight 环守卫）与 live Y.Array 有限长度（每层 `mergeUnionViews` 的数组分支按下标 0..len-1、对象分支按有限键集递归，递归深度 ≤ 快照深度）保证」 |
| §4.9 迭代表 union 行 | 追加「合并键序 = 首接受视角键序 + 后续视角新键按出现序追加（确定性）」 |
| §4.10 | 与 D11 同步 |
| §5 | 追加「R2.4 同步注记」：21 用例均为单接受者或全拒，推演结论不变 |
| §6 B11 | 追加锚点：契约 F 组（剥离 + 篡改，合法 + 非法文档） |
| §6 新增 B19 / B20 / B21 | B19 union 视图合并不可达态（投影族 / 数组长度分歧）→ throw → E100，禁静默取首；B20 范围边界：未被任何接受成员声明的键不进快照（D4 既有口径，#482 不修；契约 E-0 负控）；B21 Record 形成员参与并集、无 carve-out（§7.3 五条依据） |
| INV 表 | INV-4 行追加「锚：契约 F 组」；INV-8 行追加「合并键序确定性」 |
| §10 | 追加「R2.4 登记」：union 投影语义变化（合法数据无损；非法数据 validate 结果可能从放行变拒绝——关闭绕过）+ 脏数据可观测变化（全成员试验使后位成员独有 plain 字段内的 throwing getter 从 HEAD 的 ok:true 有损短路变为 E100——B17 同款归类，§14.1 m-6）+ 调用方清单（§11 本设计） |
| §11 ALLOW | 追加 `issue-482-union-extract-deep-merge-contract.test.ts`（SA6）、`issue-482-union-boundary-audit-anchors.test.ts`（本设计）、A-6 #482 增补 |
| 文末新增「### R2.4 发布后修订轮回写：issue #482——union 提取键空间并集深合并（2026-12-01）」 | 触发 / 根因（设计 §4.5.3 第 3 点盲点被 SA3 忠实实现）/ owner 裁决①–⑤ → 修订位置映射表 / 「本轮仅设计文档回写，非新设计轮」声明 / **交叉引用注记（RA7）**：「`wiki/raw/task_237_design.md` §7.2 L222『导航仲裁与 `walkUnion` 纪律一致（声明序、载体前置、必填软拒、成员 0 回退）』自 R2.4 起需并读：`walkUnion` 不再首接受短路；换根导航（#482 R-6/R-7）增剩余路径容许性偏好与 `UnionViewMismatchError` 领域拒绝——#237 文件本身不改（历史证据）」 |

**B. `packages/doc-runtime/src/extract.ts` 头注**（行 9-11 与 `walkUnion` docblock 行 154-158；**并修正行 88-89 陈旧 docblock**——RA6 / SA2 观察 5）：

```ts
 * - union 试验语义（§4.5；issue #482 修订）：判别式对提取器是死数据（D5/INV-4）；成员根载体前置判定
 *   （R2/#5）；Record 形成员试验 = 直接 walk（R2/#1）；三结局（接受/真 issue/软拒）。提交层：试验
 *   **全部**成员、不在首个接受处短路；≥1 成员结构接受 → 深合并全部接受成员的快照视角（map 递归 /
 *   array 按下标 / 标量·XML 取首；D13 写入）——快照键空间 = 联合键空间（v1-spec §物化：成员字段
 *   键集之并集）的在场部分，合法数据恒无损；全拒 → 声明序首真 issue；全软拒 → 回退成员 0（不变）。
 *   本修复不是 ADR-0003 被否的「联合方案 C」：派生表示与 any-of 匹配不变，互斥仍由
 *   validateLogicalSnapshot 按值裁决；只有投影层改为并集视角。
```

行 88-89 改为：「`@internal` 包内复用接缝：mutation-local S5 边界提取、mutation.ts 导航视角试验、install-verify 重投影核复用本遍历器（单一转换语义源，D7）；`read.ts` 的 `readLogicalValueAtPath` **不**复用（ADR-0008 读面 schema-independent，载体投影独立）；不经 index.ts 公共入口导出。」

**C. `mutation.ts` / `mutation-local.ts` 头注**：各加一行「issue #482 审计裁决 R-6/R-7/R-12/R-13：换根导航按剩余路径容许性偏好匹配成员（`probeUnion` 非抛出探测）；无匹配 / 无容许匹配 = `UnionViewMismatchError` → 领域拒绝零写入（E204 保留给两树分歧）」。

### 7.9 被否方案

| 方案 | 否决理由 |
|---|---|
| 判别式主选（读 `live.get(discriminator.field)` → `byValue` 跳转） | 违反 ADR-0003 §3 缓存条款（leaf 节点不携带字面量期望，提取器无法用结构判据验证判别值；缓存缺失将改变输出）；owner 评论已列为「不作首选」 |
| 浅合并（同键取首个接受者） | 嵌套同名异形字段下沉一层复现（`dims:{}` vs `dims:{radius}`，契约 D 组红）；owner 裁决②明文否决 |
| Record 形成员 carve-out | §7.3；与裁决①/契约 E-0 冲突 |
| 让提取器读值树（`derived.values`）按值选成员 | 违反 D10 两树正交纪律与 ADR-0007 分层（「逻辑层留在 vfsl、Yjs bridge 独立」——结构树提取器不得消费值语义）；且重做 validate（RA5 措辞校正：非「ADR-0002 越权」——ADR-0002 为 authority 规则体系出范围，与此无关） |
| 保持首个接受者胜，改在 validate / keep-root 侧补读 `readLogicalValueAtPath` | keep-root 改读回会破坏「ROOT 零修改」承诺并引入读预算/截断风险（owner 评论「Hub 侧无干净独立修法」）；mutation-local 三处消费仍吃残缺快照 |
| 把 union 投影做成「方案 C」超集对象并改 validate | ADR-0003:38 已否（丢互斥）；且需改 vfsl 与 ADR |
| 合并不可达态静默取首 / 取并 | 违反「正常路径不变量缺失应 fail loud」与 B8/B9 先例；掩盖实现缺陷 |
| iteration 0 的 `preferKey: string` + `declaresKey` + 递归内抛出 | SA2 M-1：数值段偏好丢失（S-2 E204）、嵌套 union ref 成员递归提前抛出（S-1 E204 → 设计下误导性 400）；被 §7.6.3 `hint: Path` + `probeUnion` 取代 |
| 仅按 SA2 (b) 最小修「数值段取下一段 `path[i+1]`」 | 不覆盖更深消歧（`{a?:{x?}}[] \| {a?:{y?}}[]` + `[{a:{}}]` + `set u.0.a.y`：`a` 段两成员皆声明 → 单段偏好选 m1 → `y` 段 `childNodeOf({x?},'y')` E204）且需在 `navigateLive` 另写数值段特判；`hint = 剩余路径` 一条规则覆盖全部，且与 vfsl `drillStep` 同构（锚 AH-5(b) 区分两者） |
| 本票内值驱动的终段成员选择（`validateSubtree` 逐候选 / 收紧 leaf·plain 宽容） | §7.6.5：改变 ADR-0007 条款 1「构造正确的 detached Yjs 值」实现语义与 S7 成本模型，需独立 A-6 等价矩阵与评审；预存在、与 #482 根因无关 → T1 |
| 本票内「构造侧 union 化」半修（匹配成员终段节点逐个 build 取首个成功） | §7.6.5 理由 3：修 (ii)/(D) 不修 (C)/(E)，且引入导航/构造双事实源 |
| 修复 R-8 整族于本票 | 预存在、与 #482 根因无关、改变 `buildDetachedValue` 输入节点语义（需独立等价矩阵与评审）→ 另立 ticket（§10.5） |
| 不加固 R-6/R-7、全部让渡 | R-6 使票面 AC「合法 union 边界 mutate 不 fatal」在合法基线上仍不成立（P1 / P3 / S-1 / S-2）；R-7 的 E204 是本修复**新转化**出来的 fatal 路径（P6b：HEAD 400 → 仅提取修复 E204），不得带病交付（SA8 R5：不可分离） |
| 移除 R-7 仅保留 R-6 | SA8 RA2：移除后仅提取修复会把 P6b 类非法基线从 HEAD 的 400 新转化为 E204 fatal，与 ADR-0007 L114 → #237 §7.3 L222/L229/L234 及 ADR-0010 L345–347 相悖 |

---

## 8. 接口、状态机和数据流

**接口**：公共签名零变化（`extractYjsSnapshot` / `applyValidatedMutation` / `replaceSchemaAndRoot` / `readLogicalValueAtPath` / `ExtractIssue` / `MutationIssue`）。内部新增 `mergeUnionViews`（extract.ts 私有）、`UnionViewMismatchError` / `admitsPath` / `probeUnion`（mutation.ts `@internal`）、`navOrReject`（mutation-local.ts 私有）；`resolveNode` 增可选参数 `hint?: Path`；`navigateLive` / `childNodeOf` 签名不变；`DerivedInvariantError` 基类不动。

**状态机**：无新状态；mutation-local 管线 S3–S9 位置不变；R-7 在 S7 内把两种 S7 异常（无匹配 / 无容许匹配）改道到既有 S5/S6 领域失败出口。

**数据流路线**（运行时数据创建/转换路径有变化——union 位投影内容；导航偏好不改写入形态）：

| 路线 | 触发者与输入 | 写入或创建点 | 转换与边界 | 存储或传输 | 读取或投影点 | 可观察结果 | 错误与清理 | 验收锚 |
|---|---|---|---|---|---|---|---|---|
| F1 keep-root | `replaceSchemaAndRoot(doc, {root:{kind:'keep-root'}})` | 无 ROOT 写；SCHEMA 四键 + META.schema.updatedAt | `walk`(含 `walkUnion` 并集) → `validateLogicalSnapshot` | SCHEMA/META 单事务 | 快照仅用于校验，不落盘 | 合法存量 ROOT → `{ok:true}`；非法 → `{ok:false, issues}` 400 零写入 | 既有 E200–E206 分类不变 | 契约 A / A-0 |
| F2 union 穿越 set / delete（`set content.rawType`、`set u.0.y`、`set content.z`） | `applyValidatedMutation` | 目标键 `Y.Map.set` / `delete` 单 edit | S5 并集边界 → S6 重建+校验 → S7 `resolveNode(hint = 剩余路径)`（`probeUnion` 非抛出）→ detached 构造 → 单事务 | Yjs update（最小 edit） | S9 重投影并集 ≡ proposed | `{ok:true}`；非法 → 400 零写入；无匹配 / 无容许匹配 → R-7 领域拒绝；终段为 absent optional union 型字段 → 预存在 E205 `ok:false`（R-15，T1(F)） | E204 仅两树分歧；E201-C/D 写后 | 契约 B/C；A-6 #482；锚文件 AH-1…AH-5 |
| F3 union 值整值 set（`set content`，kind=target） | 同上 | 整值替换 | S6 校验 payload → `buildUnion`(payload 驱动) → S9 `walk(union, installed)` 并集 ≡ payload 投影 | 同上 | S9 | `{ok:true}`（HEAD 为伪 E201-C committed） | 同上 | 契约 B1；A-6「整体 set」 |
| F4 union 数组目标 array-*（legacy） | 同上 | `Y.Array.insert/delete` | S5 并集（元素异形无损）→ S6 → `navigateLive(…, [])` 终点解析选中真实数组成员 → 元素构造（节点 = 选中成员 `element`，T1(D) 让渡） | 同上 | S9 | `{ok:true}`（HEAD 400 误拒） | 同上 | 锚文件 AR-2；A-6 增补 |
| F5 `Record \| 封闭` union map 位 set 新键（legacy union） | 同上 | 单键 set | S5 并集 → S6 → `resolveNode(hint)` 选中 Record 成员 → `<key>` 槽构造 | 同上 | S9 | `{ok:true}`（HEAD E204） | 同上 | 锚文件 AR-1 / AH-3；A-6 增补 |
| F6 `set([])` 全量重装 | 同上 | ROOT clear + install | extract 并集 → 双全量校验 → `buildTopEntries`（payload 驱动）→ `verifySnapshotIntact` 双侧并集对称 | 单事务 | 双侧重提取 | 含 union 数据的合法重装 `{ok:true}`（HEAD 400） | E201 变体 C/D 不变 | 锚文件 AR-3 |
| F7 批量信封（共享 union 边界兄弟） | `{ops:[…]}` | 单事务多 edit | 逐操作 prepare（并集基线、hint 偏好）→ 阶段 C `composeBatchVerify` 在并集基线上折叠 → `validateBoundary` | 单事务 | 逐操作 S9 | 组合非法 → fail-closed 零写入 | 不变 | 既有 issue-350 套件 |

无 wire / 持久化 / 复制协议变化：Yjs update 形态（最小 edit）不变；变化的只是 doc-runtime 内部投影内容与导航失败分类。

---

## 9. 错误、恢复、并发和幂等

| 面 | 行为 |
|---|---|
| 提取器新失败形态 | 仅「合并不可达态」throw → `extractYjsSnapshot` 顶层 catch → `{ok:false, issues:[{DOCRT-E100…, path:[], 'internal','internal'}]}`；INV-6 不外抛保持 |
| 不可达态在内部 walk 调用方 | mutation-local S5 → `prepareMutation` catch → `DOCRT-E205`（非 sentinel 的意外异常，零写入）；`verifyBoundaryIntact` → E201 变体 D；`verifySnapshotIntact` → E201 变体 D——与 `carrierMismatchIssue` null 不可达态同款（`extract.ts:364-370`） |
| R-7 新领域拒绝 | `{ok:false, issues:[{message:'换根导航未找到「视角等于边界逻辑值[且子树可容许剩余路径 …]」的联合成员——无法定位写入位，零写入；可改为对该边界整体 set（kind=target）', path:[...plan.prefix]}]}`；**文案只陈述导航事实（M-1(c)）**，对 P6b（非法基线）、R-14（合法基线、结构不可下钻）均为真；在任何 live 写之前决定（禁 write-then-undo）；namespace-runtime 映射为普通 mutation 领域拒绝（非 fatal、不置 `state.fatal`）；调用方恢复路径 = 对该边界整体 set（kind=target，payload 驱动 `buildUnion`，A-7 锚） |
| E204 保持面 | `derived.structure` 非 root；`plan target/array 只服务…`；`descendStructureNode`/`mapChildNode`/`navigateHops` 两树分歧；`resolveNode` 之外的 `navigateLive` 载体不一致 / 穿越终态；`resolve` 抛错（ref 环 / 缺名）；`childNodeOf` 在**非 union 节点**上缺字段——活跃路径下仅当所选成员已容许 hint 却在该步缺字段（`admitsPath` 与 `childNodeOf` 同款规则 ⇒ 不可达）；`prepareCommit` 死路径（#237 后不可达）同款。**不是 E204**：终点 live 缺席且节点为 union（R-15）——`matchesView` 内 `walk(member, undefined)` 先抛 `Error` → E205，哨兵/E204 分支不可达 |
| **预存在 E205（R-15 / T1(F)，HEAD 同款）** | union 穿越路径 set 终段为成员内 absent optional union 型字段（契约 fixture `{kind:'image', mediaId:'x'}` + `set content.enrichment = {status:'done', at:1}`）：S7 目标位 `navigateLive` 末步 live = `undefined` → 终点 `resolveNode(union, undefined, undefined)` → `matchesView(member, undefined)` → `carrierCompatible(map, undefined) === true` → `walk(member, undefined)` → `carrierMismatchIssue` → `carrierOf(undefined) === null` → `throw Error('载体判定不可达态（carrierOf 返回 null）')`（非哨兵，`navOrReject` 原样上抛）→ `prepareMutation` catch → `{ok:false, issues:[{message:'DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」', path:[]}]}`；零 update；经 `!result.ok` 透传为普通领域拒绝（不置 `state.fatal`，写槽可用）。**残余风险如实**：合法写被以「内部错误」拒绝（E205 按 #237 §7.3 L235 本应保留给信封/读取面意外异常——此处为分类误导，预存在）；本票不修，显式让渡 T1(F)（§10.2 R-15）；恢复路径 = 对边界整体 set（kind=target，payload 驱动 `buildUnion`）；`delete` 同一缺席键不受影响（delete 不走目标位导航） |
| E201-C / E201-D | 不变：边界重投影偏离 / 防线未能运行；提取修复消除合法基线上的伪 E201-C（契约 B1） |
| 零写入与幂等 | 全部新拒绝先于事务；keep-root 对合法 ROOT 幂等（契约 A 双调用）；合并是纯函数（无跨调用状态，INV-8 确定性）；`probeUnion` / `admitsPath` 只读（`walk` 试验产物丢弃） |
| 并发 | 同步 API；无锁/时序变化；`transactGuarded`/`assertOutermostTransactionContext` 不变 |
| 回滚 | 无数据迁移；回滚 = revert PR（含版本号）；0.3.1 → 0.3.0 无持久化兼容问题（无落盘格式变化） |

---

## 10. mutation-local 边界快照消费面审计（票面裁决⑤；实现轮 AC）

### 10.1 审计方法

对三处消费面逐一枚举「快照 ≠ live 结构事实」与「导航选中成员 ≠ 按值合法成员」的可达输入（D4 未声明键 / 缺失字段 / Record 形成员 / 两树分歧 / 嵌套异形 / 非法基线 / 同视角歧义 / 嵌套 union ref 成员 / 数值段 / 构造节点非值驱动），给出 **HEAD**（探测 + 契约红灯）与 **仅提取修复后** 的行为、A-6/契约覆盖 vs 盲区、裁决与回归锚。前置：phase-1 合法基线下，提取修复后快照键集 = 读回投影键集（§7.1 无损性论证）。**盲区归为五类**：

| 类 | 盲区 | 处置 |
|---|---|---|
| Ⅰ | D4 未被任何接受成员声明的键 | 让渡（R-4，§10.3） |
| Ⅱ | 非法基线（键跨成员分布 / 缺必填且无成员容许）→ 并集视角不属任何成员 | 加固 R-7（领域拒绝） |
| Ⅲ | 同视角多成员歧义（全可选兄弟 / `Record \| 封闭` 仅含封闭键 / union 数组元素全可选）、嵌套 union ref 成员递归、数值段步入 union 数组 | 加固 R-6（hint 容许性 + 非抛出探测） |
| Ⅳ | 构造节点非值驱动家族：成员字段整值 set F7 误拒 / 同键异载体错误载体提交（2 成员预存在；≥3 成员为 R-6 新入口）/ 内层 union 整值 set 成员切换 / union 数组元素构造 / `buildUnion` 宽容 / **成员内 absent optional union 型字段整值 set → E205**（live 缺席 ⇒ 无成员可按视角选中，终点未回落 payload 驱动 `buildUnion`；R-15） | 另立 ticket T1（扩范围）+ issue 评论登记（R-8 / R-11 / R-15） |
| Ⅴ | 全部匹配成员在中间步为 `YLeaf` / `YPlainArray`（结构不可下钻） | 归类 R-7（领域拒绝，HEAD E204；R-14） |

### 10.2 裁决表

| # | 消费面（锚） | 可达输入「快照 ≠ live 结构事实」/「选中成员 ≠ 按值合法成员」 | HEAD | 仅提取修复后（无导航加固） | 覆盖（A-6 / 契约 / 既有） | 裁决 | 回归锚 |
|---|---|---|---|---|---|---|---|
| R-1 | 边界重建 S5/S6（`:501` union 穿越；`:448` 数组 legacy）+ 写后核验（`install-verify.ts:487/494`） | 嵌套同名异形 / 嵌套异形数组元素 / 真实成员在后（合法基线） | 残缺 → keep-root 400、`set content` 伪 E201-C、`set content.rawType` E204、`set kind=system` 放行、dims/items 投影随声明序翻转 | 无损 → 全部 ok / 正确 400 | 契约 A/A-0/B/C/D/D-array/G；A-6 #482 ×5 | **已由提取修复落地（零额外代码）** | 既有 |
| R-2 | 边界重建 + 目标导航（`:501` → `resolveNode` → `childNodeOf`） | Record 形成员参与的 union map 位 `Record \| 封闭`，**封闭成员在前**，live **已含动态键** `{a:'x', k0:'z'}`，`set u.k1`（新动态键） | S5 取封闭成员视角 `{a}`（丢 k0）→ S6 proposed `{a, k1}` 过校验 → S7 选中封闭成员 → E204 | 并集 = Record 视角 `{a, k0}` ≠ 封闭视角 → 只有 Record 成员匹配 → `<key>` 槽 → ok | #441 NA5 仅 Record 在前（P2）；封闭在前为盲区 | **已由提取修复落地 + 补锚** | 锚文件 AR-1(a)(b)；A-6 增补 1 |
| R-3 | 边界重建 + 目标导航（`:448-469` union 数组目标 legacy） | `A[] \| B[]` 异形元素（`{x}[] \| {y}[]`，x 在前），合法 y 数据，array-insert / array-delete | S5 首个接受者 x-视角 `[{}/…]` → S6 proposed 缺必填 → **400 误拒**（P4） | 并集 → ok；`navigateLive(…, [])` 终点解析选中 y 成员（视角唯一匹配）→ 元素节点正确 | #436 NA4 仅标量元素（序无关）；盲区 | **已由提取修复落地 + 补锚** | 锚文件 AR-2；A-6 增补 2 |
| R-4 | 边界重建 S5/S6 + keep-root + 写后核验 | D4 未被**任何接受成员**声明的键（遗留键；或仅被硬拒成员声明的键） | 不进快照；live 保留；校验看不到 | 同 HEAD（pre-existing） | 契约 E-0 负控（提取侧）；mutation-local 侧无锚 | **显式让渡**（票面范围边界；ADR-0007 #237 条款 4(iv) 风格声明，见 §10.3） | 无新增（E-0 已锚） |
| R-5 | 边界重建 + 写后核验（`verifySnapshotIntact` `:122-169`，`set([])`/replace-root） | 同一合法 union 数据经 `set([])` 全量重装 | 残缺快照 → 全量校验 400（P5） | 双侧并集对称 → ok | A-6「空路径 set」用例无 union 数据；盲区 | **补锚（零代码）** | 锚文件 AR-3 |
| R-6 | 目标导航（`mutation.ts:547-605` `resolveNode` / `childNodeOf`） | 同视角多成员歧义：(a) 全可选兄弟 `{kind:"a";x?} \| {kind:"b";y?}` + `{kind:"b"}`，`set content.y`（P3）；(b) `Record \| 封闭` 封闭在前 + live 仅含封闭键 `{a:'x'}`，`set u.k`（P1）；(c) 缺必填非法基线 `{kind:'other'}` 上 `set content.rawType` | ≥2 成员视角等于边界逻辑值，声明序首个匹配不声明目标段 → `childNodeOf` 缺字段 → **E204 fatal** | 同 HEAD（仍 E204——提取修复不改变同视角成员的选择） | #350 :265-276 仅注释记录；无锚 | **加固落地（§7.6.3：`hint` 剩余路径容许性）** | 锚文件 AH-1(a)、AH-3(b)、AH-2(b)(c)；A-6 增补 3 |
| R-7 | 目标导航（`resolveNode` 无匹配） | 非法基线：键跨成员分布（raw 注入 `text` 到 other 数据）→ 并集视角不属任何成员 → `delete content.text` | 残缺视角使 S6「侥幸」拒绝 400（P6b） | S6 通过 → S7 无匹配 → **E204（零写入）——本修复新转化的 fatal 路径** | 无 | **加固落地（§7.6.3：哨兵 → 领域拒绝零写入；不可分离，§10.4）** | 锚文件 AH-2(a)（含整体写入修复对照） |
| R-8 | 目标导航终点 + 构造（`mutation-local.ts:549-550` `targetStep.node` → `buildDetachedValue`；`:456-469` 数组元素） | **union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员（非 payload 值驱动）**：(A) union 穿越下**成员字段**整值 set、同键异载体：`Content = {kind:"b"; v?: YMap<{q:number}>} \| {kind:"a"; v?: string}` + `{content:{kind:'a'}}` + `set content.v='hello'`（S-3）；(B) 外层穿越 + **内层 union** 整值 set 且成员切换（`set a.inner = <另一成员值>`）；(C) ≥3 重叠成员同键异类型、首声明容许成员 leaf/plain（SA8 §3.1）；(D) union 数组目标 legacy：元素构造节点取首个匹配数组成员 `element`——全可选/同视角元素 + 异形新值（`{x?:number}[] \| {y?:number}[]` + `[]` 或 `[{}]` + insert `{y:2}`） | (A) F7 400 误拒；(B) 按旧成员载体构造 → 后续嵌套写 E204；(C) E204 零写入；(D) S6 400（残缺视角） | (A) 同 HEAD；(B) 同 HEAD（匹配成员从首接受者变为真实成员，但构造节点仍由旧值决定）；(C) **含 R-6 后变为错误载体提交**（§7.6.4 类 3）；(D) S6 通过 → S7 F7 400。**#482 交付行为**（含 R-6/R-7）：(B)(C) 错误载体提交之后的后续嵌套写为 **S7 R-7 领域拒绝 400**（HEAD 为 E204；§10.5 (B)(C)） | 无（A-6 若含 (A)/(D) 必红：oracleOk=true、r.ok=false） | **另立 ticket T1（扩范围）+ 本 issue 评论登记**（§10.5）；不在本票加固（§7.6.5） | — |
| R-9 | 边界重建（`:346` parent/record legacy）+ 导航 | 两树分歧（手造派生物） | `DerivedInvariantError` → E204 | 同 HEAD | create-initial-document E204 面（:221）；sa7 fatal 动态面 | **保持（无改动）**；`:346` 在合法派生物下不可达（闸门推理 §2.2） | 既有 |
| R-10 | 写后核验（批量 `composeBatchVerify`） | 共享 union 边界兄弟操作 | 同基线残缺 | 并集基线 + 合成后 `validateBoundary` → 无 #482 特有盲区 | issue-350 套件 | **无改动** | 既有 |
| R-11 | 构造（`detached-build.ts:140-148` `buildUnion` 首个可构造成员；leaf/plain 宽容） | 同键异载体成员（`v: string` 在前，`v: YMap` 真实成员）→ legacy `set([])` / `buildTopEntries` 按前成员载体构造；与 R-8(C) 同族 | 预存在；逻辑值中性（提取并集视角 = 读回值）；双侧同管线不伪报 | 同 HEAD | 无 | **让渡 → 并入 T1 备注（RA3 极性 (i) 的构造侧同构）** | — |
| R-12 | 目标导航（`resolveNode` 成员递归 `:557` 在循环内抛出） | **嵌套 union（ref→union 别名成员）**：`type Inner = A \| B; type Content = Inner \| C`，合法 live 属 C，`set content.z`（S-1） | 递归内 a/b 皆不匹配 → throw → `{kind:"c"}` 成员从未尝试 → **E204 fatal** | 同 HEAD | 无 | **加固落地（§7.6.3：`probeUnion` 非抛出探测）** | 锚文件 AH-4；A-6 增补 4 |
| R-13 | 目标导航（`navigateLive` 数值段步入 union 持有的数组） | union 数组元素全可选 `{x?:number}[] \| {y?:number}[]` + 合法 live `{u:[{}]}`，`set u.0.y=1`（S-2）；更深（同视角深路径，N-2）：`{a?:{x?:number}}[] \| {a?:{y?:number}}[]` + `{u:[{a:{}}]}`，`set u.0.a.y=1` | 两成员视角皆 `[{}]` / `[{a:{}}]` → 首匹配 `{x?}[]` → `childNodeOf({x?},'y')` 缺字段 → **E204 fatal** | 同 HEAD | 无 | **加固落地（§7.6.3：`hint = 剩余路径`，数值段由 array 分支 + 元素子树容许后续字符串段消歧；深路径例在「只取下一段」单段偏好下仍 E204）** | 锚文件 AH-5(a)(b)；A-6 增补 5 |
| R-14 | 目标导航（`resolveNode` 全部匹配成员在中间步为终态） | 合法基线、全部视角匹配成员在该步声明为 `YLeaf<unknown>` / `YPlainArray`（值合法、结构不可下钻）：`{ u: { a: YLeaf<unknown>; tag: "p" } \| { a: YMap<{ q: number }>; tag: "q" } }` + live `{u:{a:{q:1}(plain), tag:'p'}}`，`set u.a.q=2` | 首匹配成员 → `childNodeOf` → leaf → 下一步「穿越不可下钻结构终态」→ **E204** | 同 HEAD | 无（非 union 同款由 plan 层拒绝，无锚） | **归类 R-7（领域拒绝是正确结局；HEAD E204 → ok:false，事实文案）** | 锚文件 AH-2(c) |
| **R-15**（iteration 2 补登；SA4 O-1） | 目标导航终点 + 构造（交付树 `mutation-local.ts:579-582` 目标位 `navigateLive` → 终点 `resolveNode`（`mutation.ts:552`）→ `buildDetachedValue`；HEAD `mutation-local.ts:549-550` / `mutation.ts:544`） | **成员内 absent optional union 型字段整值 set**（合法基线、live 缺席）：契约 fixture `{kind:'image', mediaId:'x'}`（image = `{ kind: "image"; mediaId: string; enrichment?: Enrichment }`，`Enrichment` 为具名 union）+ `set content.enrichment = {status:'done', at:1}`。plan：`enrichment` 段穿越 Content union → kind=`union`、relPath `['enrichment']`；S5 `{kind:'image', mediaId:'x'}`（text 成员因缺必填 `text` 软拒 ⇒ image 首接受者，HEAD 与 #482 后同）；S6 按值通过 | S7 父位导航通过；目标位末步 live = `content.get('enrichment')` = `undefined`、logical 亦 `undefined` → 终点 `resolveNode(Enrichment union, undefined, undefined)` → 首成员 `carrierCompatible(map, undefined) === true`（HEAD `mutation.ts:579-588` / 交付树 `:683-692`：`live === undefined \|\|` 放行）→ `walk(member, undefined)` → `extract.ts:107` `mismatch` → `carrierMismatchIssue` → `carrierOf(undefined) === null`（`carrier.ts:37`）→ **`{ok:false, issues:[{message:'DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」', path:[]}]}`**——零写入、非 fatal（`Error` 先于 E204 分支，不置 `state.fatal`） | **同 HEAD**：交付树 `matchesView`（`mutation.ts:568-577`）为 HEAD 循环体逐字搬迁，`probeUnion` / `resolveNode` 对非哨兵 `Error` 原样透传，`navOrReject` 只捕获 `UnionViewMismatchError` → 同一 E205。#482 既不引入也不修复（本修复的 S5/S6 对该输入的中间结果与 HEAD 逐字同） | **无**：契约 / 锚文件 / A-6 均无 `set content.enrichment` 用例（grep 亲证）；`sa7-fatal-dynamic-verify` 的 E205 锚为 plain getter 场景，不同路径 | **显式让渡 → 并入 T1 作 (F)**（§10.5）；不在本票加固（§7.6.5：live 缺席 ⇒ 无成员可按视角选中，正确行为 = 回落 payload 驱动 `buildUnion`——与 kind=target 路径 `descendStructureNode` + `buildDetachedValue` 对称）。残余风险：无新 fatal；合法写被以「内部错误」拒绝（预存在、HEAD 同款） | 无新增（让渡项不锚；SA4 V-1 动态确认可选：两侧均 E205 `ok:false`；若 base 为 E204 或任一侧 `ok:true` 则归因改写） |

### 10.3 显式让渡声明（ADR-0007 #237 修订节风格；实现评论 + issue 评论登记）

> **#482 让渡声明（D4 范围边界）**：`extractYjsSnapshot` 对 union 位的快照 = 全部**结构接受**成员视角的并集；未被任何接受成员声明的 live 键（旧 schema 遗留键，或仅被硬拒成员声明的键）不进快照。因此 keep-root 校验与 mutation-local 边界重建/写后核验都看不到这些键：union 边界写不会发现、不会修复、不会扫描它们，live 原样保留。该语义为 D4 既有口径（pre-existing），本票既不引入也不修复，不提供通用未知键检查；可达前提是文档已违反 phase-1 前置（合法写路径与 keep-root 校验均不产生未知键）。全局合法性重建另票（ADR-0007 #237 条款 4(iv) 既有登记）。

### 10.4 加固的 PR 体量与可分离性（RA2）

R-6（含 R-12 / R-13）与 R-7 合计约 60 行（mutation.ts：哨兵类 + `matchesView` / `admitsPath` / `probeUnion` / `resolveNode` 重写 + `navigateLive` 循环一处改 hint + `renderPath` 私有 6 行；mutation-local.ts：`navOrReject` + 四处调用改道），各自独立 hunk、独立锚；S5/S6、fast path、vfsl 接缝零改动。

- **R-6 可分离**：若评审决定移除，则退回「让渡 + ticket」，残余为 P1 / P3 / S-1 / S-2 类合法基线 E204（预存在、HEAD 同款）；AC 面「合法 union 边界 mutate 成功」的范围由 SA2 裁定（SA2 §8 明示不推荐退回）。
- **R-7 不可分离**（SA8 R5 / RA2）：移除后仅提取修复会把 P6b 类非法基线从 HEAD 的 400 **新转化**为 E204 fatal（namespace `state.fatal` → 两写槽 503），与 ADR-0007 L114 → #237 §7.3 L222 / L229 / L234（live 状态异常 = 领域 issue；E204 仅手造派生物）及 ADR-0010 L345–347 相悖；SA2 §8 同判（「必要且最小」）。
- R-6 与 R-7 共享 `resolveNode` 重写：若仅保留 R-7，`resolveNode` 无 hint 版本仍须 `probeUnion` 非抛出（R-12 顺带落地）。
- **R-15 零代码**：iteration 2 补登的 R-15 只增加审计行与 T1(F) 正文，不改变上述体量与可分离性结论；E205 路径为 HEAD 同款、`navOrReject` 的「只捕获哨兵」正是其不被误降级为 400 的原因（R18 安全默认的另一面：非哨兵异常不被吞掉）。

### 10.5 T1 ticket 正文（另立 ticket；Host/Controller 按 §13.3 门 8 登记——**下方 blockquote 可逐字立票**）

> **iteration 2 重写说明（不入票）**：相对 iteration 1 / SA3 §9.2 的变化——(1) 新增 **(F)**（SA4 O-1 / 本设计 R-15）；(2) (B)(C) 的后续嵌套写按 #482 真实行为改记为 **S7 R-7 领域拒绝 400**（HEAD 为 E204；SA2 N-1 / SA8 RA11），阶段标签统一为 **S7**（SA3 §9.2 的「S6/R-7」为 RA11 所指瑕疵：S6 按值通过，拒绝点在 S7）；(3) 每例补「期望 / 实际（HEAD / #482 后）」与管线阶段；(4) (C) 显式标注为 **#482 R-6 新引入的可观察入口**（R16：不是预存在）。其余与 SA3 §9.2 同义。

> **Title**：doc-runtime：union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员（非 payload 值驱动）——同键异载体成员的 F7 400 误拒、错误载体提交，及 absent optional union 字段整值 set 的 E205「内部错误」
>
> **背景**：#482（`@nomicore/doc-runtime` 0.3.1）修得 union 提取无损并加固换根导航（R-6 剩余路径容许性偏好 `admitsPath` + `probeUnion` 非抛出探测；R-7 无匹配 / 无容许匹配 → `UnionViewMismatchError` → 领域拒绝零写入）。审计（#482 设计 §10.2 R-8 / R-11 / R-15）登记了**预存在**的同族缺口：union 穿越 / union 数组目标路径下，`mutation-local.ts` S7 的 `buildDetachedValue` 构造节点取自**导航选中成员的字段声明**（`navigateLive` 终点 `resolveNode` 按旧值视角匹配），而非 payload 值驱动；结构树 leaf / plain 对任意 JSON 宽容（`detached-build.ts:126-128`），纯结构判据无法区分同键异载体成员；**live 缺席时则无成员可按视角选中**。本 ticket **不含** #482 已加固的 R-6 / R-7 / R-12 / R-13 / R-14。
>
> **管线记号**：S5 = 边界提取（`walk`）；S6 = `applyMutationAtBoundary` 按值校验 proposed；S7 = 换根导航 + detached 构造（`navigateLive` / `resolveNode` / `buildDetachedValue`）；S8 = 单事务安装；S9 = 写后核验。**R-7 领域拒绝发生在 S7**（`{ok:false}`，message 含「子树可容许剩余路径」，`issues[0].path = plan.prefix`，零写入）；**S6 按值通过**。E204 = `DerivedInvariantError` → `DocRuntimeFatalError`（namespace `state.fatal`，写槽 503）；E205 = 非哨兵 `Error` → `{ok:false, issues:[{message:'DOCRT-E205: …', path:[]}]}`（零写入、非 fatal）。
>
> **复现（均合法基线、S6 按值通过）**：
> - **(A) 成员字段整值 set → F7 400 误拒**（极性 ii：严格构造；2 成员即可达；HEAD 同）：`type Content = { kind: "b"; v?: YMap<{ q: number }> } | { kind: "a"; v?: string }; type ROOT = { content: Content }`，live `{content:{kind:'a'}}`，`set content.v = 'hello'`。管线：plan kind=`union`、relPath `['v']`；S7 `resolveNode(hint=['v'])` 选中首个「视角匹配且声明 `v`」成员 b → `buildDetachedValue(YMap 节点, 'hello')` → shape issue（F7）。**期望** `ok:true`、`v = 'hello'`（成员 a 合法）；**实际** HEAD = `{ok:false}` F7 400 零写入，#482 后同。
> - **(B) 内层 union 整值 set 成员切换 → 错误载体**（极性 i；HEAD 同）：`type ROOT = { a: { inner: Content } } | { b: number }`，`Content = { kind:"x"; v: string } | { kind:"y"; v: YMap<{ q: number }> }`，live `{a:{inner:{kind:'x', v:'s'}}}`，`set a.inner = {kind:'y', v:{q:1}}`。管线：plan kind=`union`、prefix `[]`、relPath `['a','inner']`；S7 终点按**旧值**视角选中成员 x → 按 `v: string`（leaf 宽容）构造 → `v` 作为 plain 对象提交（S9 重投影读回一致 → committed）。**期望** `ok:true` 且 `v` 为 Y.Map（按值合法成员 y）；**实际** HEAD / #482 后 = `ok:true`、`v` 为 plain（逻辑值正确、载体相对按值合法成员错误；读回 `{q:1}` 一致、keep-root 通过）。**后续嵌套写** `set a.inner.v.q = 2`：S6 按值通过；S7 步进 `v`（hint `['v','q']`）时成员 x 视角匹配但 `admitsPath(leaf, ['q'])` 为假、成员 y 因 `v` 载体错位不匹配视角 → `admitting === undefined` → **#482 后为 S7 R-7 领域拒绝 `{ok:false}`（400，零写入）；HEAD 为 E204 fatal**（选中 x → 下一步「穿越不可下钻结构终态」）。
> - **(C) ≥3 重叠成员、首声明容许成员 leaf/plain → 错误载体**（极性 i；**#482 R-6 新引入的可观察入口——R16：HEAD 为 E204 零写入，不是预存在**）：`M = { kind:"b"; w?: number } | { kind:"b"; v?: string } | { kind:"b"; v?: YMap<{ q: number }> }`，live `{content:{kind:'b'}}`，`set content.v = {q:1}`。管线：plan kind=`union`、relPath `['v']`。**HEAD**：首匹配成员（`w?`，视角 `{kind:'b'}`）不声明 `v` → `childNodeOf` 缺字段 → **E204 零写入 fatal**（namespace `state.fatal` → 写槽 503）。**#482 后**：R-6 选中首个**容许**成员（`v?: string`，leaf）→ plain 提交。**期望** `ok:true` 且 `v` 为 Y.Map（按值合法成员为第三个）；**实际** #482 后 = `ok:true`、`v` 为 plain（逻辑值正确、读回 `{q:1}` 一致、keep-root 通过；载体相对按值合法成员错误）。**后续嵌套写** `set content.v.q = 2`：同 (B)——**#482 后 S7 R-7 领域拒绝 400 零写入；HEAD 为 E204**（HEAD 下仅 2 成员形态能到达该错误载体状态——≥3 成员形态在 HEAD 第一步即 E204）。2 成员形态（`{kind:"b"; v?: string} | {kind:"b"; v?: YMap<…>}`）HEAD 即有同款错误载体提交（预存在 R-11 家族）。
> - **(D) union 数组目标 legacy 元素构造 → F7 400 误拒**（极性 ii；HEAD 同）：`type ROOT = { items: { x?: number }[] | { y?: number }[] }`，live `{items:[]}` 或 `{items:[{}]}`（两成员视角相同），`array-insert index 0 values [{y:2}]`。管线：S5 并集视角 `[]` / `[{}]`；S6 按值通过（`{y?}[]`）；S7 `navigateLive(…, [])` 终点解析**无 hint** → 选中首个视角匹配数组成员 `{x?}[]` → `buildDetachedValue(element {x?}, {y:2})` → 未声明键 `y` → F7。**期望** `ok:true`、终态 `[{y:2}]`；**实际** HEAD / #482 后 = F7 400 零写入。（既有元素异形的场景已由 #482 提取修复解决——视角不同即消歧，锚 AR-2；本例是「同视角」盲区。）
> - **(E) `buildUnion` 首可构造成员的载体歧义**（极性 i 的构造侧同构；#482 R-11）：legacy `set([])` 全量重装 / `buildTopEntries` 对同键异载体 union 按**首个可构造成员**（leaf/plain 宽容）构造——按值合法成员要求 Y.Map / Y.Array 时落成 plain；双侧 `verifySnapshotIntact` 同管线（逻辑值中性）不伪报。**期望** 载体符合按值合法成员；**实际** HEAD / #482 后 = plain（逻辑值正确、读回一致）。
> - **(F) 成员内 absent optional union 型字段整值 set → E205「内部错误」**（**live 缺席极性；#482 设计 R-15；HEAD 同款——#482 既不引入也不修复**）：契约 fixture `type Enrichment = { status: "done"; summary?: string; at: number } | { status: "failed"; reason: string; at: number } | { status: "skipped"; at: number }`，`type Content = { kind: "text"; text: string } | { kind: "image"; mediaId: string; enrichment?: Enrichment } | { kind: "system"; text?: string } | { kind: "other"; rawType: string }`，live `{content:{kind:'image', mediaId:'x'}}`（`enrichment` 缺席），`set content.enrichment = {status:'done', at:1}`。管线：plan kind=`union`（`enrichment` 段穿越 Content union）、relPath `['enrichment']`；S5 `{kind:'image', mediaId:'x'}`；S6 按值通过（image 成员合法）；S7 父位导航通过；目标位 `navigateLive(['enrichment'])` 末步 live = `undefined` → 终点 `resolveNode(Enrichment union, undefined, undefined)` → `matchesView(member, undefined)`：`carrierCompatible(map, undefined) === true`（`live === undefined ||` 放行）→ `walk(member, undefined)` → `carrierMismatchIssue` → `carrierOf(undefined) === null` → `throw Error('载体判定不可达态（carrierOf 返回 null）')`（非哨兵，`navOrReject` 原样上抛）→ `prepareMutation` → `{ok:false, issues:[{message:'DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」', path:[]}]}`，零 update。**期望** `ok:true`、`content` 读回深等 `{kind:'image', mediaId:'x', enrichment:{status:'done', at:1}}`、恰 1 update（live 缺席 ⇒ 无成员可按视角选中 ⇒ 应回落 payload 驱动 `buildUnion`，与 kind=target 路径对称）；**实际** HEAD 与 #482 后逐字同 = E205 `ok:false`（合法写被以「内部错误」拒绝；零写入、非 fatal、不置 `state.fatal`；`delete content.enrichment` 不受影响——delete 不走目标位导航）。静态推演：#482 设计 §2.3 O-1 行 / SA4 §8 末行（两侧逐行核对）；动态确认：SA4 V-1。
>
> **RA3 两极性（如实登记；均为让渡、不在 #482 加固）**：
> - **极性 (i) 宽容构造 → 错误载体提交**：leaf/plain 终段宽容使 plain 对象落在按值合法成员要求 Y.Map / Y.Array 的位（(B) / (E)；2 成员 HEAD 已可达；**(C) 的 ≥3 成员形态为 #482 R-6 的「新进入点」——HEAD 为 E204 零写入**）。提交逻辑值正确（读回一致、keep-root 通过），载体相对按值合法成员错误；**后续嵌套写为 S7 R-7 领域拒绝 400（HEAD 为 E204）**。
> - **极性 (ii) 严格构造 → F7 400 误拒**：终段为首个匹配成员的 YMap / Y.Array 节点而 payload 为标量 / 含未声明键（(A) / (D)），合法写被拒 400。
> - **live 缺席极性 → E205**：(F)——无成员可按视角选中时终点解析未回落 payload 驱动；`carrierCompatible(…, undefined)` 放行后 `walk` 落入 `carrierOf(undefined) === null` 的「不可达态」throw。该路径在**合法基线 + 合法写**下可达，`carrierMismatchIssue` 的 D9① 注释（「undefined 被 D4 先行拦截」）对换根导航终点不成立。
>
> **修法方向**：终段 / 元素构造节点由 payload 值驱动——对每个「视角匹配且容许剩余路径」成员的终段节点，用值树 `validateSubtree`（或收紧 leaf/plain 对对象 payload 的构造宽容）选出按值合法成员，再 `buildDetachedValue`；**live 缺席（终点 `live === undefined`）时直接走 payload 驱动 `buildUnion`**（与 kind=target 路径的 `descendStructureNode` + `buildDetachedValue` 同款），不进入视角匹配。与 vfsl `planMutationBoundary` / `buildUnion` 的「首个可构造」语义对齐需要独立 A-6 行为等价矩阵扩容（合法基线：增量判定 ≡ 完整 proposed ROOT 全量校验；成功面最终状态 ≡ proposed 且载体拓扑符合按值合法成员）与评审。与 #482 根因（提取有损）无关。
>
> **绕开**：对边界整体 set（kind=target，payload 驱动 `buildUnion`）——例如 (F)：`set content = {kind:'image', mediaId:'x', enrichment:{status:'done', at:1}}`（契约 B1 已锚整体 set 成功）。

---

## 11. 调用方影响矩阵

| 调用方 | 当前处理 | 设计后处理 | 所需改动 | 证据 |
|---|---|---|---|---|
| `replaceSchemaAndRoot` keep-root（`schema-replace.ts:226-229`） | 残缺快照 → `validateLogicalSnapshot` 误报缺必填/联合不匹配 → 400 | 合法 ROOT → `{ok:true}`；非法（含 Record 联合下值非法动态键）→ 正确 400 | 无 | 契约 A |
| `prepareMutation` `set([])` legacy（`mutation.ts:201-214`） | 含 union 在后成员数据的重装 400（P5） | ok；`prepareCommit` 走 `buildTopEntries`（payload 驱动），其 `navigateLive` 分支死代码不受影响 | 无 | 锚 AR-3 |
| `prepareLocalMutation` union / array-legacy（`mutation-local.ts:448-569`） | 残缺边界 → E201-C / E204 / 400 误拒 / 放行非法；同视角歧义 / 嵌套 ref / 数值段 → E204；终段为 absent optional union 型字段 → E205 | 无损；R-6/R-12/R-13 导航偏好；R-7/R-14 领域拒绝；**E205（R-15）不变**（预存在、让渡 T1(F)） | `navOrReject` ×4 | 契约 B/C；锚 AR-1/2、AH-1…AH-5；§10.2 R-15 |
| `matchesView`（`mutation.ts:568-577`；`live === undefined` 入参） | HEAD 循环体同款：`carrierCompatible(map, undefined)` 放行 → `walk(member, undefined)` → `carrierMismatchIssue` → `carrierOf(undefined) === null` → `throw Error` | 不变（非哨兵，`navOrReject` 原样上抛 → `prepareMutation` E205 `ok:false`，零写入、非 fatal） | 无（R-15 让渡；修法 = 终点 live 缺席时回落 payload 驱动 `buildUnion`，T1(F)） | §2.3 O-1；§9；§10.2 R-15 |
| `navigateLive`（`mutation.ts:510-545`） | 每步 `resolveNode(node, live, logical, resolve)` 无写意图 | 每步 `resolveNode(…, path.slice(i))`；map / array 分支与终点解析不变 | 循环一处改 hint | §7.6.3 |
| `resolveNode` 的 `walk` 试验（`mutation.ts:559`） | 以首接受者视角比对、首个匹配即返、递归内抛出 | `probeUnion` 非抛出探测：`first`（首个匹配）/ `admitting`（首个匹配且容许 hint）；唯一抛出点在最外层 | 重写 | §7.6.3 |
| `childNodeOf`（`mutation.ts:590-605`） | 对已解析节点再 `resolveNode`（非 union 直返） | 不变（`admitsPath` 与其 Record 优先规则同款 ⇒ 所选成员在 union 位必声明本步段） | 无 | §7.6.3 |
| `prepareCommit`（`mutation.ts:434-475`，死路径） | `navigateLive` / `resolveNode` / `childNodeOf` | 签名兼容、行为不变、哨兵不可达；若逃逸仍 `DerivedInvariantError` → E204 | 无 | §7.6.3 调用点事实 |
| `verifyBoundaryIntact`（`install-verify.ts:487-494`） | 重投影残缺 → 伪 E201-C（target 种类） | 并集 ≡ proposed | 无 | 契约 B1 |
| `verifySnapshotIntact`（`install-verify.ts:142-164`） | 双侧同管线残缺（对称，不伪报） | 双侧并集对称 | 无 | 锚 AR-3 |
| `productEqual` union 分支（`install-verify.ts:238-250`） | any-of 深比较 | 对并集视角仍成立（map 分支全键集 + 未声明键深等兜底） | 无 | §2.2 |
| `composeBatchVerify`（`mutation.ts:336-390`） | 残缺基线折叠 | 并集基线折叠 + 校验 | 无 | issue-350 |
| `buildUnion` / `mapEntries` / `buildDetachedValue`（`detached-build.ts`） | payload 驱动首可构造成员；leaf/plain 宽容 | 不变（输入节点 / payload 不变；R-8/R-11 → T1） | 无 | §10 R-8/R-11 |
| `@nomicore/vfsl` `validateLogicalSnapshot` / `validateSubtree` / `planMutationBoundary` / `applyMutationAtBoundary` | 收到残缺快照 | 收到无损快照：合法放行、非法（含跨成员键组合）拒绝 | 无（vfsl 零改动） | 契约 C；锚 AX-1 |
| `@nomicore/namespace-runtime` schema-write（keep-root） | `NAMESPACE_ROOT_INVALID` 400 | 合法 → 200；映射不变 | 无 | 票面事故记录 |
| `@nomicore/namespace-runtime` write 槽（`write.ts:187-199`） | `DocRuntimeFatalError` → `rejectWithWriteFatal` + `state.fatal` → 503 | 合法 union 边界写不再 fatal；R-7 为普通领域拒绝（不置 fatal）；映射代码不变 | 无 | 票面事故记录 |
| `apps/yjs-server` / nomic-server Hub e2e | `it.fails`（keep-root 重提 400、union 边界 500） | 期望翻转——**跨仓 follow-up，不在本票** | 无（本仓） | 票面「跨仓 Follow-ups」 |
| npm 消费方 `@nomicore/doc-runtime@0.3.1` | — | 仅 patch 行为修复；公共类型零变化 | 版本号 | §12 |

---

## 12. 文件范围

> **iteration 2（文档闭环轮）的文件范围**：**ALLOW 收窄为仅 `wiki/raw/task_issue-482_design.md`（本文件，原位修订）**；代码 / 测试 / 规范文档 / ADR / 其他 `wiki/raw/**` 产物（含 SA3 拥有的 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` R2.4 回写）**零改动**。下表为实现轮范围（已由 SA3 落地、SA4 审查 approve、SA8 实现轮 clear），保留为设计规格与验收对照依据——其中「本文件」一行是 iteration 2 唯一实际写入项。

### ALLOW LIST

| 路径 | 预期改动 | 原因 |
|---|---|---|
| `packages/doc-runtime/src/extract.ts` | `walkUnion` 重写（§7.1）；新增私有 `mergeUnionViews`（§7.2）；头注 :9-11 与 docblock :154-158 回写；**:88-89 陈旧 docblock 修正**（RA6） | K1/K2/K4/K6 |
| `packages/doc-runtime/src/mutation.ts` | 新增 `@internal` `UnionViewMismatchError`（含 `name` 覆写）；新增私有 `matchesView` / `admitsPath` / `probeUnion` / `renderPath`；`resolveNode` 重写（`hint?: Path`）；`navigateLive` 循环一处传 `path.slice(i)`；头注一行 | §7.6.3 |
| `packages/doc-runtime/src/mutation-local.ts` | 新增 `navOrReject`；`:456/:520/:542/:549` 四处 `navigateLive` 改道；头注 S7 一行 | §7.6.3 |
| `packages/doc-runtime/package.json` | `"version": "0.3.0"` → `"0.3.1"`（其余不动） | K7 |
| `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts` | **新建**：AR-1(a)(b) / AR-2 / AR-3 / AH-1 / AH-2(a)(b)(c) / AH-3 / AH-4 / AH-5(a)(b) / AD-13 / AX-1（**14 个 `it`**；规格见 §13.2） | 审计裁决锚 |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | A-6 `CASES` 追加 **5** 个 #482 用例（规格见 §13.2）；SA6 已落的 7 个增补与注释不动 | R-2/R-3/R-6/R-12/R-13 等价锚 |
| `packages/doc-runtime/test/extract-union-trial.test.ts` | SA6 受裁决修订已在工作区；SA3 仅可润色头注 :17-28（含 SA2 观察 6：:27-28「红灯现状：静态 import 即失败」#73 时代陈旧段落可清理），**断言不得再改** | §7.3 |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | §7.8 A 表逐项回写 + 新增「R2.4」修订节（含 RA7 交叉引用注记） | K6 |
| `wiki/raw/task_issue-482_design.md` | 本文件——**iteration 2 唯一写入文件**（文档闭环：R-15 / N-1 / RA11） | — |

### DENY LIST

| 路径 | 与任务的关系 | 禁止修改原因 |
|---|---|---|
| `docs/adr/**`（含 0003 / 0007 / 0033 / 0034） | 规范权威 | 票面 AC「零 ADR 改动」；§7.5 论证无明文契约变化；ADR-0007 不加修订注记 |
| `docs/vfsl/**`、`CONTEXT.md`、`docs/protocols/**`、`docs/integration/**` | 规范 / 术语 / 协议 / 集成契约 | 无术语与契约变化（「联合键空间 = 成员字段并集」已有明文；SA8 #13–#16 no-conflict）；RA1 零 diff 集纳入门 6 |
| `packages/vfsl/**` | validate / planMutationBoundary / applyMutationAtBoundary / drillStep | 两树正交；接缝零改动；vfsl AGENTS「do not add Yjs runtime concerns」 |
| `packages/doc-runtime/src/index.ts` | 公共面 | 零新导出（public-surface guard 逐导出记账） |
| `packages/doc-runtime/src/{install-verify,detached-build,schema-replace,read,create-initial-document,carrier,resolve,fatal}.ts` | 相邻模块 | 审计结论：无需改动（R-8/R-11 另票；`DerivedInvariantError` 基类不动，新子类落 mutation.ts） |
| `packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts` | SA6 验收契约 | 断言面冻结；审计锚另立文件（来源可辨） |
| `packages/doc-runtime/test/**` 其余（含 `issue-350-*`、`issue-436-*`、`issue-441-*`、`extract-record-keyspace.test.ts`、public-surface guards） | 既有回归面 | 只读验证；#350 :265-276 注释记录保留为历史（不改既有测试） |
| `packages/namespace-runtime/**`、`packages/namespace-registry/**`、`apps/**` | 下游 | 零改动；映射代码不变；跨仓 follow-up 另票 |
| `packages/ws-replication/**` | 验证门噪声来源 | pre-existing；§13.3 门 4 只登记不修 |
| `pnpm-lock.yaml` | 依赖 | `workspace:*` 为 `link:`，版本 bump 不触发变更；门 6 零 diff；若 `pnpm install` 改写即停止并回报 |
| `wiki/raw/task_237_design.md` | #237 设计记录（ADR-0007 L114 引用其 §7.3 表） | 历史证据、他任务产物；RA7 交叉引用落在 R2.4 回写节，不改本文件 |
| `wiki/raw/**` 其余（含 SA6 契约、任务简报、dispatch log、SA2 / SA8 产物、其他任务设计记录） | 上游 / 历史产物 | 只读输入；Host-owned |

---

## 13. 验收与验证映射

### 13.1 验收标准 → 证据

| # | 需求或风险 | 现有证据 | 所需行为测试或动态场景 | 预期观察 |
|---|---|---|---|---|
| E1 | 提取无损（键集 ≡ 读回投影） | 契约 A 四场景 + G 组（HEAD 3 红） | 契约文件原样 | 32/32 绿 |
| E2 | 嵌套同名异形两序无损 | 契约 D / D-array（HEAD 6 红）；A-6 dims.radius ×2、items[0].y | 原样 | 绿；声明序翻转投影不变 |
| E3 | 非法数据仲裁零翻转 | 契约 E 组 + 既有 extract 5 文件（47 项） | 原样 | 全绿（唯一受裁决修订项按 §7.3 转绿） |
| E4 | INV-4 补锚 | 契约 F 组 | 原样 | 绿；设计记录 B11 引用该锚 |
| E5 | 原 6 场景全绿 + ROOT 零修改 | 契约 A（双调用幂等 + observeDeep 零 update）、B（整体 / 成员字段） | 原样 | 绿 |
| E6 | `set content.kind="system"` → 400 零写入、live 无未声明字段 | 契约 C | 原样 | 绿 |
| E7 | A-6 等价矩阵（含嵌套、两序、嵌套 ref、数值段）零 `it.fails`/skip/only | A-6 7 增补（HEAD 6 红） | +5 增补（§13.2） | 55/55 绿 |
| E8 | 审计：三处消费面可达输入 + 覆盖/盲区 | 本设计 §10.2 | — | 表完整（**15 项** R-1…R-15，五类盲区；R-15 为 iteration 2 补登的预存在盲区，闭合票面 AC「每个盲区有裁决」的最后缺口——SA4 O-1） |
| E9 | 审计：每个盲区裁决 | §10.2 R-1…R-15 | 加固锚：AR-1/2/3、AH-1、AH-2(a)(b)(c)、AH-3、AH-4、AH-5(a)(b)；让渡声明 §10.3 与 T1 正文 §10.5（**(A)–(F)**）由 Host 登记到 issue 评论（门 8） | 锚全绿；评论与 ticket 可查、链接回填；T1 正文含 (F) |
| E10 | 文档回写（D5/§4.5.2/§4.5.3 含第 3 点/§4.5.4 注记/§6 B11/INV 表 + 非方案 C 澄清；`extract.ts` 头注与 :88-89） | §7.8 | **可操作核对（m-5）**：① `grep -n "首个接受者胜" packages/doc-runtime/src/extract.ts` → **零命中**；② `grep -n "首个接受者胜" wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` → 每一命中行必须落在允许位置：D5 被否方案栏（新增「首个接受者胜（R2 原案——#482 证伪…）」）、§4.5.3 第 3 点重写（引用旧论证并证伪）、R2.4 修订节；**行 16（摘要 3）与 §4.5.2 伪代码行（原 :398）不得再含该词**；③ `grep -n "readLogicalValueAtPath" packages/doc-runtime/src/extract.ts` → 命中行不含「复用本遍历器」 | 三条 grep 结果如上；§7.8 A 表每行可定位 |
| E11 | 版本 0.3.1 | `package.json` | `git diff packages/doc-runtime/package.json` | 恰一行 |
| E12 | 零 ADR / 规范 / lockfile / vfsl / 下游 / 公共面 diff（RA1） | — | 门 6 零 diff 集命令 | 空 |
| E13 | D13 并集写入纪律 | `extract-record-keyspace.test.ts`（Record 分支） | 锚 AD-13：封闭成员在前的 `Record \| {a}` + live `{a:'x', __proto__:'p'}` → 快照含 own `__proto__`、原型仍 `Object.prototype`、JSON 往返含该键 | 绿（HEAD 红：丢键） |
| E14 | 非方案 C：互斥保持 | 契约 C（间接） | 锚 AX-1：raw 注入 `{kind:'other', rawType:'1', text:'x'}` → 并集快照 `{kind,rawType,text}` → `validateLogicalSnapshot` ok:false（未知字段）；keep-root `{ok:false}` | 绿锁定（HEAD 亦 400，消息不同） |
| E15 | R-6 / R-7 / R-12 / R-13 / R-14 行为 | 探测 P1 / P3 / P6b；SA2 S-1 / S-2 | 锚 AH-1 / AH-2(a)(b)(c) / AH-3 / AH-4 / AH-5(a)(b) | 见 §13.2 |
| E16 | 不可达态 loud | 无（不可达） | 不写测试（SA2 #7 先例：不测「永不发生」分支）；代码审查确认 throw → E100 | — |
| E17 | R-6 新入口（RA3 类 3）不被静默交付 | SA8 §3.1；SA2 S-8 / SA8 §I.3(h) 推演（后续嵌套写 = S7 R-7 400） | 不写锚（让渡项；T1(C) 正文 + issue 评论登记可查，门 8） | T1 正文含 (C) 复现，且明示「#482 R-6 新引入入口；HEAD E204 零写入」与「后续嵌套写 S7 R-7 400（HEAD E204）」 |
| **E18** | **R-15 预存在 E205 不被静默交付**（SA4 O-1；票面 AC「每个盲区有裁决」） | SA4 §8 末行静态推演 + 本设计 §2.3 O-1 行对 HEAD / 交付树两侧逐行独立核对（结论同 SA4：两侧均 E205 `ok:false`，零写入、非 fatal） | **不写锚**（让渡项：T1(F) 正文 + issue 评论登记可查，门 8）；动态确认归 SA4 V-1（两侧均 E205；若 base 为 E204 或任一侧 `ok:true` → 归因改写、R-15 复议）——可选，非本票验收前置 | T1 正文含 (F) 复现（输入 / 管线 / 期望 / 实际 HEAD 与 #482 后）；§10.2 R-15 行「显式让渡」 |

### 13.2 测试规格（SA3 直接实施）

**A. `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts`（新建，14 个 `it`）**——复用契约文件的 fixture/helper 风格（`compileFixture` / `documentWith…` / `applyMutationOrFail` / `stateBytes` / `countUpdates` / `contentMapOf`），文件头注明「SA1 设计 §10 审计裁决锚（#482）；与 SA6 契约文件分离以保全来源」。

| 组 | 用例（`it` 数） | 断言 | HEAD 预期 |
|---|---|---|---|
| AR-1 | (a) `type ROOT = { u: { a: string } \| Record<string, string> }`（封闭在前）、(b) 反向（Record 在前），各 seed `{u:{a:'x', k0:'z'}}`（**live 已含动态键**），`set u.k1='y'`（2） | `{ok:true}`；`u.toJSON()` 深等 `{a:'x', k0:'z', k1:'y'}`；恰 1 update | (a) E204 红；(b) 绿 |
| AR-2 | `type ROOT = { items: { x: number }[] \| { y: number }[] }`，seed `{items:[{y:1}]}`，`array-insert index 1 values [{y:2}]`；再 `array-delete index 0 count 1`（1） | 均 `{ok:true}`；终态 `[{y:2}]` | 红（400 缺必填） |
| AR-3 | 契约 `CONTENT_TEXT` fixture + other 数据，`set [] = {messages:{m1:{seq:1, content:{kind:'other',rawType:'2'}}}}`（1） | `{ok:true}`；不抛 E201；读回一致 | 红（400） |
| AH-1 | `{ content: { kind:"a"; x?: string } \| { kind:"b"; y?: string } }`，seed `{content:{kind:'b'}}`，`set content.y='v'` → `{ok:true}` + live `{kind:'b', y:'v'}`；随后 `delete content.y` → `{ok:true}`（1） | ok ×2；每次恰 1 update | 红（E204） |
| AH-3 | AR-1 同 schema（封闭在前），seed `{u:{a:'x'}}`（**live 仅含封闭声明键**——两成员同视角），`set u.k='y'`（1） | `{ok:true}`；`u.toJSON()` 深等 `{a:'x', k:'y'}`；恰 1 update | 红（E204）；**仅提取修复仍红（E204）**；含 R-6 绿 |
| AH-2(a) | 契约 fixture，`createInitialDocument(other)` 后 raw 注入 `content.set('text','x')`；`delete content.text`（1） | `{ok:false}`（**不抛**）；`issues[0].path` 深等 `['messages','m1','content']`（= `[...plan.prefix]`）；message 含「换根导航未找到」且**不含「非法」**；`stateBytes` 不变；0 update；随后整体写入 `set content = {kind:'other', rawType:'1'}` → `{ok:true}`（修复路径保持） | HEAD 绿（侥幸 400）；**仅提取修复：E204 红**；含 R-7 绿 |
| AH-2(b) | 契约 fixture，手造 live `{kind:'other'}`（缺必填 rawType，raw 注入），`set content.rawType='2'`（1） | `{ok:true}`；live `{kind:'other', rawType:'2'}`（R-6：`other` 成员视角亦为 `{kind:'other'}`，容许 `['rawType']`；S6 已校验 proposed 合法；缺必填基线由合法写修复） | 红（E204） |
| AH-2(c) | `type ROOT = { u: { a: YLeaf<unknown>; tag: "p" } \| { a: YMap<{ q: number }>; tag: "q" } }`，`createInitialDocument({u:{a:{q:1}, tag:'p'}})`（`a` 为 plain 对象，成员 1 合法），`set u.a.q=2`（1） | `{ok:false}`（**不抛**）；message 含「换根导航未找到」且不含「非法」；0 update | 红（E204「穿越不可下钻结构终态」）；含 R-7 绿 |
| AH-4 | `type Inner = { kind: "a"; x?: string } \| { kind: "b"; y?: string }; type Content = Inner \| { kind: "c"; z: string }; type ROOT = { content: Content }`，seed `{content:{kind:'c', z:'v'}}`，`set content.z='w'`（1） | `{ok:true}`；live `{kind:'c', z:'w'}`；恰 1 update；对照：同基线 `set content.x='q'` → `{ok:false}`（S6 按值拒绝，非 E204） | 红（E204：递归内提前抛出）；含 R-12 绿 |
| AH-5 | (a) `type ROOT = { u: { x?: number }[] \| { y?: number }[] }`，seed `{u:[{}]}`，`set u.0.y=1`；(b) `type ROOT = { u: { a?: { x?: number } }[] \| { a?: { y?: number } }[] }`，seed `{u:[{a:{}}]}`（**两成员视角皆 `[{a:{}}]`**——同视角深路径，N-2），`set u.0.a.y=1`（2） | 均 `{ok:true}`；(a) `u.toJSON()` 深等 `[{y:1}]`；(b) 深等 `[{a:{y:1}}]`；(b) 另断言 extract = `[{a:{}}]`（同视角前提显式入测）；各恰 1 update | 红（E204）；含 R-13 绿——**(b) 在「只取下一段」单段偏好规则下仍红**（`a` 段两成员皆声明 → 选 m1 → `childNodeOf({x?},'y')` E204） |
| AD-13 | `type ROOT = { u: { a: YLeaf<string> } \| Record<string, YLeaf<string>> }`（封闭在前），`u.set('a','x'); u.set('__proto__','p')`（1） | `snapshot.u` own 键集 `['a','__proto__']`；`Object.getPrototypeOf(snapshot.u) === Object.prototype`；`JSON.parse(JSON.stringify(snapshot))` 深等 | 红（丢 `__proto__`） |
| AX-1 | 契约 fixture + raw 注入 `text`；`extractYjsSnapshot` → `{kind:'other',rawType:'1',text:'x'}`；`validateLogicalSnapshot` ok:false 且 issue 含「未知字段」；`replaceSchemaAndRoot` keep-root → `{ok:false}`（1） | 绿锁定 | 绿 |

**B. A-6 `CASES` 追加（`issue-237-path-localized-validation-red.test.ts`，5 个）**：

```ts
{ name: '#482 Record|封闭 union map 位 set 新动态键（封闭成员在前、live 已含动态键；HEAD E204）', text: 'type ROOT = { u: { a: string } | Record<string, string> };', seed: { u: { a: 'x', k0: 'z' } }, mutation: { op: 'set', path: ['u', 'k1'], value: 'y' } },
{ name: '#482 union 数组目标 array-insert 异形元素（{x}[] 在前，{y} 数据；HEAD 400 误拒）', text: 'type ROOT = { items: { x: number }[] | { y: number }[] };', seed: { items: [{ y: 1 }] }, mutation: { op: 'array-insert', path: ['items'], index: 1, values: [{ y: 2 }] } },
{ name: '#482 全可选兄弟成员同视角歧义 set 另一成员 optional 字段（HEAD E204；审计裁决 R-6）', text: 'type ROOT = { content: { kind: "a"; x?: string } | { kind: "b"; y?: string } };', seed: { content: { kind: 'b' } }, mutation: { op: 'set', path: ['content', 'y'], value: 'v' } },
{ name: '#482 嵌套 union ref 成员（Content = Inner | C，Inner = A | B）set C 成员字段（HEAD E204 递归内提前抛出；审计裁决 R-12）', text: 'type Inner = { kind: "a"; x?: string } | { kind: "b"; y?: string };\ntype Content = Inner | { kind: "c"; z: string };\ntype ROOT = { content: Content };', seed: { content: { kind: 'c', z: 'v' } }, mutation: { op: 'set', path: ['content', 'z'], value: 'w' } },
{ name: '#482 数值段步入 union 数组、元素全可选同视角歧义 set u.0.y（HEAD E204；审计裁决 R-13）', text: 'type ROOT = { u: { x?: number }[] | { y?: number }[] };', seed: { u: [{}] }, mutation: { op: 'set', path: ['u', 0, 'y'], value: 1 } },
```

**C. 不写**：不可达态（§13.1 E16）；R-4 让渡不新增锚（E-0 已锚提取侧）；R-8 / R-11 各极性不锚（另票；A-6 含之必红，不得加入）；RA3 类 3 不锚（E17）；**R-15 不锚**（T1(F)；让渡项，SA4 V-1 动态确认为可选复核而非本票验收前置）。

> **iteration 2 对 §13.2 的同步（仅文本，零测试改动）**：AH-5(b) 已由 SA3 按 SA2 iteration 1 **N-2** 落为同视角深路径区分性锚（`{a?:{x?:number}}[] | {a?:{y?:number}}[]` + `[{a:{}}]` + `set u.0.a.y=1`），`it` 计数不变（14）；本表 AH-5 行与 §7.6.3 / §7.9 的论证示例同步为该用例（iteration 1 的 `[{a:{y:1}}]` 示例两成员视角不同、仅提取修复即绿，不锚 R-13——已删除）。

### 13.3 验证门（实现轮；按序，全部如实记录输出）

1. `tsc -p packages/doc-runtime/tsconfig.json` — 绿。
2. `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime` — 全绿；预期 **955 = SA6 基线 936 + 锚文件 14 + A-6 增补 5**（基线已含 SA6 的契约 32 与 A-6 7 增补；以 vitest 报告的实际计数为准登记，差异须逐项解释）；零 `it.fails`/skip/only：`grep -nE "\b(it|describe|test)\.(fails|skip|only|todo)\(" packages/doc-runtime/test/` → 空（**整个目录**，m-1；HEAD 该 grep 为空）。
3. 根 `pnpm typecheck`（corepack `pnpm@10.28.2`）— 绿。
4. 根 `pnpm test`（`NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck` 全仓）— 最终门。**base 对照机制（m-3）**：按 `.agents/WORKTREES.md` 在仓内建基线 worktree `git worktree add .worktrees/base-6517fa4 6517fa4`（先 `git worktree list` 清理陈旧项），在其中 `pnpm install --frozen-lockfile` 后运行**同一命令** `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run --typecheck`；逐字记录两侧输出；若 SA6 §15.4 记录的 `ws-replication` `*.test-d.ts` `TypeCheckError` 两侧一致 → 判定 pre-existing，在实现报告登记「根 `pnpm test`：doc-runtime / 下游全绿；ws-replication test-d 噪声 N 条与 base 一致」；**不改 `ws-replication`**；若 base 不复现 → 视为本 PR 引入并阻塞。对照完成后 `git worktree remove .worktrees/base-6517fa4`（不残留）。
5. `git diff --check` — 干净。
6. **零 diff 集（RA1 / m-3）**：`git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` — 空；`git status --short` 无临时 probe 文件、无 `.worktrees/` 残留。
7. 可选下游复核：`./node_modules/.bin/vitest run packages/namespace-runtime packages/namespace-registry`（SA6 基线 1208/1208）。
8. **登记门（m-3 / SA8 R13）**：实现报告附 (i) §10.3 让渡声明原文、(ii) **§10.5 T1 ticket 正文（iteration 2 版：含 (A)–(F) 复现、逐例期望/实际、管线记号与 S7 R-7 标签、RA3 两极性、(C) 显式「#482 R-6 新引入入口 / HEAD E204 零写入」、绕开与修法方向——可逐字立票）**、(iii) 跨仓 follow-ups 清单；**由 Host/Controller 在 issue #482 评论登记并另立 T1 ticket，回填评论链接与 ticket 号到实现报告**（SA3 无发帖权限；登记动作归 Controller/Host）；SA4 评审核对链接可查。**登记文本以 §10.5 iteration 2 为准**：SA3 §9.2 的 (B)(C) 标签「S6/R-7」为 RA11 所指瑕疵（应为 S7 R-7），且缺 (F)；若 Controller 已按 SA3 §9.2 发帖，须以 §10.5 补发修订评论并回填。

---

## 14. 风险、回滚和残余问题

### 14.1 风险

| 风险 | 评估 | 缓解 |
|---|---|---|
| 取消接受短路的性能 | 每 union 全成员试验；最坏 `m^深度` 上界不变；真实 schema 线性同阶（§4.10） | owner 已接受；D11/§4.10 回写；无预算引入 |
| 并集快照键序 ≠ 读回投影键序 | 消费方按键集比较（`productEqual` / `logicalValuesEqual` / validate）；无字节级快照比较的消费者 | INV-8 确定性（首视角键序 + 追加）；契约 F 用 `JSON.stringify` 比较同算法两侧 |
| 非法数据 validate 结果翻转（放行 → 拒绝） | 关闭校验绕过（owner 预期）；零翻转承诺只覆盖提取器仲裁出口（契约 E） | 契约 C/E；锚 AX-1 |
| **脏数据可观测变化（m-6）**：全成员试验把后位成员独有 plain 字段内的 throwing getter（B17）从 HEAD 的 ok:true（有损短路——该成员被跳过）变为 E100 | B17 一致归类（`copyPlainValue` 读 `v[k]` 触发 getter → 顶层 catch → E100 结构化返回）；属「仅当前输出本就有损的场景」改变可观察行为；零数据风险（E100 为 ok:false） | 设计记录 §10 R2.4 登记；不写锚（B17 既有 SA4 A-3 E100-7 探针代验） |
| R-6 / R-7 导航加固改变写路径行为 | 仅 §7.6.4 行为变化面各类输入（类 1–5）；合法性引理（含「递归不提前终止」前提）保证合法基线不误拒；两树分歧仍 E204 | A-6 全矩阵 + issue-350/436/441 套件 + 锚 AH-1/AH-2/AH-3/AH-4/AH-5；hunk 可分离（§10.4，R-7 除外） |
| **R-6 新入口（RA3 类 3）**：≥3 重叠成员同键异类型 → HEAD E204 变为按首容许成员（leaf/plain）构造的错误载体提交 | 逻辑值正确（读回一致、keep-root 通过）；**残余 = 后续嵌套写 S7 R-7 领域拒绝 400（HEAD 为 E204）**——leaf 成员视角匹配但不容许剩余路径、YMap 成员因载体错位不匹配视角；2 成员同键异载体 HEAD 已有同款提交（预存在 R-11 家族）；相对即时 fatal 是改善 | 不加固、登记 T1(C) + issue 评论（门 8 / E17）；nomic-server 可用整体 set 绕开 |
| **R-15 预存在 E205（T1(F)）**：合法写（union 穿越路径 set 成员内 absent optional union 型字段）被以「内部错误」拒绝 | **HEAD 同款、#482 零改变**（S5/S6 中间结果与 HEAD 逐字同；S7 终点 `matchesView(member, undefined)` → `walk` 抛 `Error`）；零写入、非 fatal（`ok:false` 经 `!result.ok` 透传，不置 `state.fatal`，写槽可用）；**残余 = 错误分类误导**（E205 按 #237 §7.3 L235 本应保留给信封/读取面意外异常）+ 该合法写路径在 T1 落地前不可用；`carrierMismatchIssue` 的 D9①「不可达态」注释对该路径为假 | 不加固、登记 T1(F) + issue 评论（门 8 / E18）；绕开 = 对边界整体 set（kind=target，payload 驱动 `buildUnion`，契约 B1 已锚）；SA4 V-1 动态确认为可选复核 |
| `probeUnion` / `admitsPath` 递归成本 | `probeUnion` 对嵌套 union 菱形引用最坏指数于 union 嵌套层（与 `walk` 试验成本同级，真实 schema 个位数）；`admitsPath` 对 union 成员 `some` 短路、每步 segs 严格缩短 | 无预算引入；D11 回写覆盖 |
| 合并不可达态被误触 | 理论不可达；若触发 → E100/E205/E201-D（零写入或写后防线），不静默 | 代码审查；不写「永不发生」测试 |
| 版本 bump 触发 lockfile 变更 | `workspace:*` 为 `link:`，不应变更 | §12 DENY；门 6；若变更即停止回报 |
| 根 `pnpm test` 噪声误判 | SA6 §15.4 pre-existing | §13.3 门 4 基线 worktree 同命令对照 |

### 14.2 回滚

revert 整个 PR（含版本号回 0.3.0）；无持久化/wire 格式变化；已落盘的合法 union 数据不受影响。R-6（含 R-12/R-13）可单独 revert（§10.4）；R-7 不可单独移除。

### 14.3 残余与 follow-up（实现轮在本 issue 评论登记；本票不实施）

- **T1（另立 ticket）**：*doc-runtime：union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员（非 payload 值驱动）——同键异载体成员的 F7 400 误拒、错误载体提交，及 absent optional union 字段整值 set 的 E205「内部错误」*。正文见 §10.5（iteration 2，可逐字立票；含 (A) 成员字段整值 set F7 误拒——SA2 M-2 复现；(B) 内层 union 整值 set 成员切换；(C) ≥3 成员 RA3 新入口（显式「#482 R-6 新引入 / HEAD E204 零写入」）；(D) union 数组元素构造；(E) `buildUnion` 宽容——R-11；(F) absent optional union 字段 E205——R-15 / SA4 O-1；(B)(C) 后续嵌套写 = S7 R-7 400，HEAD 为 E204）。登记由 Host/Controller 执行（§13.3 门 8），**以 §10.5 iteration 2 文本为准**（SA3 §9.2 的「S6/R-7」标签为 RA11 瑕疵且缺 (F)）。
- **D4 让渡**（R-4）：§10.3 声明原文贴入 issue 评论。
- **跨仓**：nomic-server Hub e2e（keep-root 同文本重提 200、union 边界 mutate 204）`it.fails` → `it`；`@nomicore/namespace-runtime` → `@nomicore/doc-runtime` 依赖链升级（发布 0.3.1 后）。
- **#237 设计记录 L222 交叉引用**（RA7）：不改 #237 文件；R2.4 回写节加注记（§7.8 A 表末行）。

---

## 15. 评审修订映射

### 15.1 SA2 设计评审（`wiki/raw/task_issue-482_sa2_review.md`；iteration 0 verdict reject——下表为其 M / m 条目的闭环记录；iteration 1 复评 approve，余留 N-1 / N-2 见 §15.4）

| Finding | 修订位置 | 处理结果 |
|---|---|---|
| **M-1**（MAJOR） | §7.6.1 问题（S-1 / S-2）、§7.6.2 引理（前提①「递归不提前终止」+ (v) R-14 例外）、§7.6.3 规格（`probeUnion` 非抛出 (a)；`hint = 剩余路径` 含数值段与更深路径 (b)；R-7 文案只陈述导航事实 (c)）、§7.6.4 行为变化面、§10.1 五类盲区、§10.2 R-12 / R-13 / R-14 三行、§13.2 AH-4 / AH-5(a)(b) / AH-2(c) + A-6 增补 4/5、§15.1 | (a)(b)(c)(d) 全部落实：两复现（S-1 / S-2）裁决为「加固落地」，引理补前提、§10.2 补行、锚补齐；iteration 0 `preferKey` / `declaresKey` 方案删除 |
| **M-2**（MAJOR） | §1.1 排除项、§3 根因 3、§7.6.4 类 4、§7.6.5 裁定、§10.2 R-8 行（范围扩为「union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员」含 (A) 成员字段整值 set + S-3 复现）、§10.5 T1 正文 (A)、§13.3 门 8、§14.3 | 选「扩 R-8/T1 范围 + 写入 T1 正文 + issue 评论登记」路径；明确不在本票加固（理由 §7.6.5） |
| m-1 | §13.3 门 2 | grep glob 扩为 `packages/doc-runtime/test/` 整个目录（HEAD 该 grep 为空） |
| m-2 | §2.2（`prepareCommit` :420-475 死路径；设计记录 union 行 253）、§7.6.3 调用点事实、§9 E204 保持面、§7.8 A 表（行 253） | 措辞修正：`prepareCommit` 的 `navigateLive` 分支为 #237 后死代码；union 行锚点改为 **253**（SA2 I-4 所记 250 为 xml-fragment 行，本设计 grep 亲证） |
| m-3 | §13.3 门 6（+ `pnpm-lock.yaml`）、门 4（基线 worktree 机制）、门 8（登记门）、§13.1 E9 | 全部写入；登记动作归 Host/Controller |
| m-4 | §7.8 A 表 §4.5.4 行 | 注记原文写明「出口 1 全成员试验与 `mergeUnionViews` 递归的终止性由成员图无环（E106）与 live 数组有限长度保证」 |
| m-5 | §13.1 E10 | 列出允许位置（D5 被否栏 / §4.5.3 第 3 点 / R2.4 节）+ 三条 grep 核对（`extract.ts` 零命中；设计记录行 16 与 §4.5.2 伪代码行不得再含） |
| m-6 | §14.1「脏数据可观测变化」行；§7.8 A 表 §10 行 | 登记 B17 throwing getter 从 ok:true（有损短路）变为 E100 |
| m-7 | §12 ALLOW（锚文件 14 个 `it`）、§13.2 A 表（每组 `it` 数）、§13.3 门 2（955 = 936 + 14 + 5，以实际计数登记） | 计数明确：AR-1 = 2、AH-5 = 2、其余各 1 |
| m-8 | §7.6.3 `UnionViewMismatchError` 构造器 | `this.name = 'UnionViewMismatchError'` |
| 观察 5（`extract.ts:88-89` 陈旧 docblock） | §2.1、§7.8 B、§13.1 E10 ③ | K6 头注回写时修正 |
| 观察 6（`extract-union-trial.test.ts:27-28` 陈旧段落） | §12 ALLOW | 允许 SA3 清理头注 :17-28，断言冻结 |

### 15.2 SA8 冲突门禁（`wiki/raw/task_issue-482_conflict_report.md` §8 + `_relevant_decisions.md` §四）

| Finding | 修订位置 | 处理结果 |
|---|---|---|
| **RA1**（必须） | §13.3 门 6、§13.1 E12、§6 R1 行、§0 K8 | 门 6 扩为 `docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration` + `pnpm-lock.yaml` + vfsl / 下游 / `index.ts` / `fatal.ts` 零 diff 集 |
| **RA2**（必须） | §10.4、§14.2、§7.9 末行、§6 R5 行 | 「R-6 可分离（预存在 E204，AC 面由 SA2 裁）；R-7 不可分离（SA8 R5）」 |
| **RA3**（必须） | §7.6.4 行为变化面类 3（新入口）/ 类 4（极性 ii）、§7.6.5 裁定与理由、§10.2 R-8 / R-11、§10.5 T1 (A)(C)(E)、§13.1 E17、§6 R6 行 | 两极性登记；裁定**不加固、扩范围让渡 T1**（理由 4 条 + 残余风险）；随 T1 在 issue 评论登记（门 8） |
| RA4（建议） | §2.2（`mutation-local.ts:344`）、§6 R10 行 | 出处校正：「代码与 HEAD 逐字一致」为 #237 实施期注释；ADR-0033/0034 原文为永久双轨（闸门）+「不做什么」范围声明 |
| RA5（建议） | §7.9「让提取器读值树」行 | 措辞改为 D10 两树正交 + ADR-0007 分层依据；不再称「ADR-0002 越权」 |
| RA6（建议） | §2.1、§7.8 B、§13.1 E10 ③ | `extract.ts:88-89` 陈旧 docblock 在头注回写时修正 |
| RA7（建议） | §7.8 A 表末行、§14.3、§12 DENY（`task_237_design.md`） | R2.4 回写节加 #237 L222 交叉引用注记；不改 #237 文件 |

### 15.3 SA6 契约 §15 交给设计轮的 4 个已知点

① Record 成员 carve-out → §7.3「参与并集、无 carve-out」；② 三处消费面逐项裁决 → §10（R-1…R-15；R-15 为 iteration 2 补登）；③ 深合并算法细节 → §7.2；④ 根 `pnpm test` 最终门 → §13.3 门 4。

### 15.4 实现轮评审 MINOR 闭环映射（iteration 2——文档闭环轮；`wiki/raw/task_issue-482_sa4_review.md` §10 / §11、`_sa2_review.md` iteration 1 §14、`_conflict_report.md` §I.9）

**本轮声明**：零代码 / 零测试 / 零规范文档 / 零 ADR 改动；**唯一写入 = 本设计 artifact（原位修订）**；未触碰 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`（SA3 拥有的 R2.4 回写）、SA2 / SA4 / SA8 / SA3 / SA6 产物与任务简报；历史评审记录节（§15.1–15.3）未改写其结论。

| Finding | 来源 | 修订位置 | 处理结果 |
|---|---|---|---|
| **O-1**（MINOR；审计表漏登预存在 E205） | SA4 §8 末行 / §10 / §11 V-1 | §0 K5、§1.1 排除项、§2.2（`resolveNode` 行补注 + 新增 `carrierMismatchIssue` / `carrierOf` 锚行）、§2.3 **O-1 行**（HEAD 与交付树两侧独立逐行核对，结论同 SA4）、§3 根因 3(vi)、§4 裁决⑤ / 审计 AC 行、§5、§7.6.4 **类 5**、§7.6.5 裁定 / 理由 1 / 残余、§8 F2、§9 新增「预存在 E205」行 + E204 保持面补注、§10.1 类 Ⅳ、**§10.2 R-15**、§10.4、**§10.5 (F)**、§11 `matchesView` 行、§13.1 **E18** / E8 / E9、§13.2 C、§14.1 新增风险行、§14.3 | **closed（文档）**：R-15 登记——预存在（HEAD 同款：`resolveNode` 循环体同一 `walk` 先抛 `Error`，E204 分支不可达）、零写入、非 fatal；live 缺席 ⇒ 无成员可按视角选中，正确行为 = 回落 payload 驱动 `buildUnion`；**显式让渡 T1(F)**，带复现输入与期望/实际。残余风险如实：无新 fatal；合法写被以 E205「内部错误」拒绝（预存在、T1 前可用整体 set 绕开）。SA4 静态推演经独立核对**成立**，未作修正 |
| **N-1**（MINOR；iteration 0 残留「后续嵌套写 E204」） | SA2 iteration 1 §14 N-1 / §8 S-8 / §9 E-4；SA8 §I.3(h)(i)① | §3 根因 3(ii)、§7.6.4 类 3、§7.6.5 理由 4 + 残余、§10.2 R-8（新增「#482 交付行为」句）、**§10.5 (B)(C)**、§14.1 RA3 类 3 行、§14.3 | **closed**：全部同步为「#482 全路径 `hint`/`admitsPath` 规则下为 **S7 R-7 领域拒绝（`ok:false` 400，零写入）；HEAD 为 E204」；本设计按交付树独立复算 (B)(C)（leaf 成员视角匹配但 `admitsPath` 为假、YMap 成员载体错位不匹配 → `admitting === undefined` → 哨兵）与 SA2 / SA8 同判。验收 grep：`grep -n "后续嵌套写 E204" wiki/raw/task_issue-482_design.md` 的命中行均带「HEAD」限定 |
| **RA11**（建议；T1 登记文本标签「S6/R-7」应为 S7 R-7；须可逐字立票） | SA8 §I.9 RA11 / §I.3(h)；SA3 §9.2 | **§10.5 重写**（管线记号 + (A)–(F) 逐例期望/实际 + RA3 两极性 + (C) 显式新入口 + 绕开 + 修法方向）、§13.3 门 8、§14.3、§6 新增 RA11 行、§5 | **closed**：标签统一为 **S7 R-7**（S6 按值通过）；(C) 明示「#482 R-6 新引入的可观察入口——HEAD 为 E204 零写入，不是预存在」；(F) 入票；门 8 指明登记以 §10.5 iteration 2 为准（SA3 §9.2 若已发帖须补修订评论） |
| N-2（MINOR；AH-5(b) 非区分性锚） | SA2 iteration 1 §14 N-2；SA3 §10 偏离登记（已落锚文件） | §13.2 AH-5 行、§7.6.3 一条规则段、§7.9「只取下一段」行、§10.2 R-13 行 | **synced（仅设计文本）**：与 SA3 已落地的同视角深路径锚（`{a?:{x?}}[] \| {a?:{y?}}[]` + `[{a:{}}]` + `set u.0.a.y=1`）一致；iteration 1 的 `[{a:{y:1}}]` 示例删除；`it` 计数不变（14） |
| O-2（`probeUnion` 注释字面过强） | SA4 §10 O-2 | §7.6.2 前提 ①、§7.6.3 `UnionViewMismatchError` docblock 与 `probeUnion` 调用行注释 | **设计文本同步**为「不抛出无匹配哨兵；非哨兵异常（`resolve` / `walk` 既有通道）原样透传」；**代码注释本身仍归实现侧**（随 T1 或任一后续 `mutation.ts` 触达），本轮零代码改动 |
| O-3（`extract.ts:300-305` 陈旧 docblock） | SA4 §10 O-3 | — | **非设计产物**：不在 K6 / RA6 明列范围（设计只列 :88-89）；E10 ③ 已满足；归实现侧随 T1 或后续 `extract.ts` 触达 |
| O-4（门 8 登记链接待回填） | SA4 §10 O-4 | §13.3 门 8（登记文本以 §10.5 iteration 2 为准） | **过程门**：登记动作归 Host/Controller；本设计提供可逐字立票正文（含 (F)） |
| O-5（根 `pnpm test` 环境噪声归因） | SA4 §10 O-5 / §11 V-2 | — | **非设计产物**：CI 复核归验收侧；§13.3 门 4 的 base 同命令对照机制不变 |

---

## 16. 是否需要设计后 ADR 冲突复查：**否**（iteration 2；`requiresConflictRecheck = false`）

- **历史**：设计轮 iteration 0 / 1 曾提交 `true`（E204 触达集收窄、R-6 两极性、`declaresKey → admitsPath` 规则变更、R-14 新归类等「实现后核对」绑定）；SA8 实现轮复查（`_conflict_report.md` §I）已逐项闭合（§I.3 (a)–(i)、§I.4 E204 触达集对账、§I.5 冻结面）——verdict `clear`，`requiresConflictRecheck: false`；剩余 RA11–RA14 均为建议。
- **iteration 2 不触发复查**：(1) 本轮零代码 / 零测试 / 零规范文档 / 零 ADR 改动——公共 API / wire / schema / 持久化 / 状态机 / 生命周期所有权 / 失败语义**均无变化**；(2) **R-15** 登记的是**预存在、HEAD 同款**的 E205 路径（本修复对该输入的 S5/S6 中间结果与 HEAD 逐字同，S7 的 `matchesView` 为 HEAD 循环体逐字搬迁），其让渡归入 SA8 已裁定的同一家族——ADR-0007 条款 1「构造正确的 detached Yjs 值」既有缺口 → 票面 AC「另立 ticket 并在 issue 评论登记」权威路径（冲突报告 §4「非 override」、#23）；不新增决策面、不新增稳定码、不新增 fatal、E204 触达集不变；(3) **N-1** 把残余描述改为交付真实行为（后续嵌套写为 S7 R-7 400 而非 E204）——是向 `#237 §7.3 L222` 既定边归位的如实记录，SA8 §I.4 已对账为「收窄」；(4) **RA11** 为登记文本标签修正。按 skill 规则（公共 API / 协议 / wire / schema / 持久化 / 状态机语义变化、触碰 ADR 冻结面、修订既有决策、引入新生命周期或失败语义才需复查）均不满足。
- **沿袭（非复查项）**：门 8 登记由 Host/Controller 执行、SA4 核对链接可查（R13 / R16）；R-15 的 SA4 V-1 动态确认若推翻静态推演（任一侧 `ok:true` 或 base 为 E204），仅需改写 §2.3 O-1 行与 §10.2 R-15 的归因文案（仍是预存在、仍让渡 T1），不改变本轮「不需要复查」的结论。
