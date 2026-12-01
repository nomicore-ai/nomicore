# SA4 实现后红队审查 — issue #482（implementation review）

- dispatch：`sa-c7fe3aed-d0dc-41b8-b077-5fdab1c36381`（role `mabf-sa4`，phase `implementation-review`，iteration 1）
- 被审对象：SA3 iteration 0 的**未提交 worktree diff**（`/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482`，HEAD `6517fa4` == `origin/main`，base 未动）。前一同组 dispatch 以框架执行错误结束、无 verdict——本文为当前 diff 的首次实现审查。
- 审查方式：**纯静态**（源码 / diff / 测试源码 / 设计 / 契约 / SA8 产物 / 只读 git）；未运行测试、未改任何非审查产物。
- 上游：设计 `wiki/raw/task_issue-482_design.md`（iteration 1，approve）、SA6 契约 `…_sa6_contract.md`、SA2 `…_sa2_review.md`（iter1 approve，N-1 / N-2）、SA8 `…_conflict_report.md` + `…_relevant_decisions.md`（RA1–RA10，R1–R18）、SA3 `…_sa3_impl.md`、票面 `task_issue-482.md` + Owner 评论 `7302861101`（`updated_at 2026-12-01T06:25:47Z`，MEMBER）。

---

## 1. Reviewed inputs

| 输入 | 状态 | 消费 |
|---|---|---|
| `packages/doc-runtime/src/extract.ts`（diff +102/−?；`walkUnion` :169-192、`classifyView` :194-200、`mergeUnionViews` :214-249、`trialMember` :259-298 **零改动**、头注 :9-15、`walk` docblock :92-95、`makeRefResolver` docblock :300-305） | 已读全文 | (a)(b)(g)(i) |
| `packages/doc-runtime/src/mutation.ts`（diff；头注 :41-43、`navigateLive` :514-553、`UnionViewMismatchError` :560-565、`matchesView` :568-577、`admitsPath` :583-605、`probeUnion` :610-633、`resolveNode` :639-658、`renderPath` :661-667、`childNodeOf` :694-709、`prepareCommit` 死路径 :438-478、`prepareMutation` catch :219-229） | 已读相关段 | (c)(d) |
| `packages/doc-runtime/src/mutation-local.ts`（diff；头注 :51-53、import :71、`navOrReject` :98-115、S7 四处 :481-483 / :547-549 / :571-573 / :579-581、闸门 :329 / :428、S5 :370 / :472 / :528） | 已读相关段 | (d) |
| `packages/doc-runtime/package.json`（恰一行 `0.3.0→0.3.1`） | 已读 | (f) |
| `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts`（untracked，426 行，14 `it`） | 已读全文 | (e) |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`（diff：+5 A-6 case :543-547 + fixture/注释；断言循环体 :550-583 零改动） | 已读 diff + 循环体 | (e) |
| `packages/doc-runtime/test/extract-union-trial.test.ts`（diff：头注 / `it` 标题 / 注释；断言值零改动——第二处 `{a:'x'}`→`{a:'x',k:'y'}` 为 SA6 §12.3 受裁决修订，SA3 仅注释） | 已读 diff | (e) |
| `packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`（untracked；mtime 14:36 早于 SA3 工作窗口 17:xx；22 个 `it(` 行 + 循环展开 = 32 用例） | 抽读 A/E/F/G 组 | (e) |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`（diff +86/−?；R2.4 回写） | 已读 diff 全文 | (g) |
| 设计 / SA6 / SA2 / SA8 / SA3 / 票面 | 已读 | (j) |
| 只读 git：`git status --short`、`git diff --stat`、零 diff 集命令、`git diff --check`、`git worktree list` | 已执行 | (f)(h) |

---

## 2. Verdict：**approve**（0 BLOCKER / 0 MAJOR / 5 MINOR）

实现对批准设计 iteration 1 与 SA8 R1–R18 逐条忠实：`walkUnion` 全成员试验 + `mergeUnionViews` 深合并（单接受者直返、出口 2/3 逐字不变、`trialMember` 零改动、INV-4 构造性、非方案 C）；导航 seam `probeUnion` 非抛出探测 + `admitsPath` 剩余路径容许性 + 哨兵仅在 `resolveNode` 最外层两处抛出；`navOrReject` 只捕获哨兵、四处 S7 全部改道、E204 两树分歧面零改道；文件范围全部落在 ALLOW、零 diff 集为空、版本恰一行；锚文件 14 `it` 可证伪且与 HEAD 预期逐条吻合；门 1–8 如实登记、未宣称根 `pnpm test` 绿。

5 项 MINOR 均不阻断：(O-1) 预存在、HEAD 同款的「union 成员内 absent optional union 型字段整值 set → E205 `ok:false`」未被审计表登记（路由 design → T1）；(O-2) 「恒不抛出」注释字面过强；(O-3) `extract.ts:300-305` 陈旧 docblock 裁决（SA3 登记观察项）；(O-4) 门 8 登记链接待 Host/Controller 回填；(O-5) 根 `pnpm test` 环境噪声归因复核。

`requiresConflictRecheck`：本审查未发现**新的** ADR 冲突风险（零 ADR / 规范 diff 成立；E204 触达集只收窄；INV-4 / 非方案 C 成立）。设计 §16 与 SA8 R5 / R6 的「实现后核对」仍按既定流程由 SA8 复核，不因本审查另起。

---

## 3. 上游要求落实（Owner 评论 `7302861101` / 票面 AC → 实现 + 证据）

| Requirement or finding | Implementation evidence | Assessment |
|---|---|---|
| 裁决① 键空间并集提取、不读判别式；试验全部成员不短路；`node.discriminator` 死数据 | `extract.ts:177-187`（`accepted` 收集、无 `return` 短路）；`grep discriminator extract.ts mutation.ts mutation-local.ts` 仅 `extract.ts:167` 注释 | ✅ 构造性 INV-4；契约 F 组锚 |
| 裁决② 深合并（Y.Map 递归 / Y.Array 按下标 / 标量·XML 取首；`putSnapshotKey`） | `extract.ts:214-249`：array 分支 :220-231（长度不等 throw、逐下标 `mergeUnionViews(col, [...path, i])`）；object 分支 :232-248（`keyOrder` 首视角序 + 后续新键出现序、`Object.hasOwn` 过滤、:246 `putSnapshotKey`）；scalar :219 取首 | ✅ 锚 AD-13（own `__proto__` 不丢、原型不劫持）；契约 D / D-array |
| 裁决③ 仲裁出口 2/3 不变；合并只作用于 ≥1 接受路径 | `extract.ts:188` 出口 2、:189-191 出口 3 与 HEAD 逐字同（仅注释追加「（不变）」）；`accepted.length === 1 ? accepted[0] : mergeUnionViews(...)` :186 | ✅ 契约 E / E-0 绿；既有 21 用例单接受者路径逐字节同 |
| 裁决④ 文档回写非 ADR；明示非方案 C；ADR-0007 不加注记 | 设计记录 R2.4 节 :801-818（含「不是 ADR-0003 被否的『联合方案 C』」）、§4.5.3 第 4 点 :429、`extract.ts` 头注 :14-15；`git diff --stat -- docs/adr` 空 | ✅ |
| 裁决⑤ mutation-local 三处消费面审计 + 逐项裁决 | 设计 §10.2 R-1…R-14 → 实现：R-6/R-7/R-12/R-13/R-14 加固（`mutation.ts` / `mutation-local.ts`）、R-1/R-2/R-3/R-5 提取修复即落地 + 锚、R-4 显式让渡（SA3 §9.1）、R-8/R-11 让渡 T1（SA3 §9.2）、R-9/R-10 保持 | ✅ 每行有裁决；**遗漏一行预存在盲区 → O-1（MINOR，路由 design）** |
| 范围边界：未被任何成员声明的键不进快照（D4，不修）；非通用未知键检查 | `trialMember` 零改动；契约 E-0 负控「`legacy` 不进快照」绿；SA3 §9.1 让渡原文 | ✅ |
| 版本 patch 0.3.0→0.3.1、无需重 pin | `package.json` 恰一行；`pnpm-lock.yaml` 零 diff（`link:`）；零 diff 集为空 | ✅ |
| 跨仓 follow-ups 不在本票 | SA3 §9.3 登记文本 | ✅（登记动作归 Host/Controller → O-4） |
| AC 提取 1：无损（键集 ≡ 读回投影） | 契约 A / G 组；锚 AR-3 | ✅（SA3 32/32） |
| AC 提取 2：嵌套同名异形两序无损 | 契约 D / D-array；A-6 dims.radius ×2、items[0].y | ✅ |
| AC 提取 3：非法数据仲裁零翻转 | 契约 E 组（exit 2/3 逐字）；`extract-union-trial` 21 用例 | ✅ |
| AC 提取 4：INV-4 补锚 | 契约 F 组（剥离 + 篡改 `byValue`，合法 + 非法，`JSON.stringify` 逐字节） | ✅ |
| AC 回归 1：原 6 场景 + ROOT 零修改 | 契约 A（双调用幂等 + observeDeep 零 update）/ B | ✅ |
| AC 回归 2：`set kind="system"` 400 零写入、live 无未声明字段 | 契约 C；A-6「判别字段改为其他成员字面量」 | ✅ |
| AC 回归 3：A-6 增补（含嵌套、两序）零 fails/skip/only | A-6 +5（:543-547）；`grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` 空 | ✅ |
| AC 审计 1：三处消费逐列可达输入 + 覆盖/盲区 | 设计 §10.2 十四行；锚文件头注逐项对照 | ✅（遗漏 → O-1） |
| AC 审计 2：每个盲区有裁决（加固+锚 / 让渡 / 另票+评论） | R-4 让渡声明 §9.1、T1 §9.2（含 (A)–(E)、RA3 两极性、(C) 为本票新进入点） | ✅ 文本齐备；**issue 评论 / ticket 登记待 Controller**（O-4） |
| AC 文档 1：设计记录回写 + 非方案 C + `extract.ts` 头注 | §4 设计落实审查表 | ✅ |
| AC 文档 2/3：版本 / 零 ADR diff | 见上 | ✅ |
| AC 验证门：doc-runtime 全绿；根 typecheck / test；`diff --check` | SA3 §7：门 1 exit 0；门 2 955/955（`Errors 4` = ws-replication test-d pre-existing，base 同）；门 3 exit 0；**门 4 exit 1 两侧**（28 CLI 环境类 + base 4 test-d）；门 5 干净 | ✅ 如实；根 `pnpm test`「全绿」在本地环境不可达 → O-5 |
| SA2 M-1(a)(b)(c)(d) | `probeUnion` 非抛出探测（R-12）；`hint = path.slice(i)`（R-13 含数值段与更深）；文案无「非法」；锚 AH-4 / AH-5(a)(b) / AH-2(a)(b)(c) | ✅ |
| SA2 M-2（让渡 T1） | 代码零越界；T1 正文 §9.2 | ✅ |
| SA2 N-1 | 报告层 T1 (B)(C) 改为「#482 后 400（R-7），HEAD 为 E204」 | ✅（设计文本残留为 SA1 owned） |
| SA2 N-2 | AH-5(b) 改同视角深路径 `{a?:{x?}}[] \| {a?:{y?}}[]` + `[{a:{}}]` + `set u.0.a.y=1`（:119-124, :380-389） | ✅ 单段偏好规则下必红（推演见 §9） |
| SA8 R1–R18 / RA1–RA10 | §4 表 | ✅ 全部成立（逐条见 §4 / §6） |

---

## 4. 设计落实审查

| Design decision | Implementation location | Assessment | Finding |
|---|---|---|---|
| **(a)** K1 `walkUnion`：全成员试验、`accepted` 收集、单接受者直返、出口 2/3 逐字不变 | `extract.ts:175-191` | ✅ 与 §7.1 伪代码逐行对应；`firstIssue` 跨试验保留（:183）；`accepted.length === 1` 直返 :186；出口 3 `walk(resolve(first), …)` :191 与 HEAD 同 | — |
| **(a)** `trialMember` 零改动 | `extract.ts:259-298` 不在 diff 内 | ✅ | — |
| **(a)** K2 `mergeUnionViews`：分类一致 / 数组等长 / 对象递归 / 标量取首 / 键序确定 / `putSnapshotKey` / 不可达态 throw → E100 | `extract.ts:214-249` | ✅ `classes.size !== 1` → throw :217；长度分歧 → throw :223；`Set` 去重（设计允许的等价实现）；`Object.hasOwn` + `v[k]` 对 own `__proto__` 安全；顶层 catch `extract.ts:74-86` 收编为 E100（INV-6 不外抛） | — |
| **(a)** 单接受者 / 全拒路径与 HEAD 逐字节同 | :186 / :188 / :191 | ✅ 既有 21 用例 + 47 项 extract 测试全绿（SA3 门 2） | — |
| **(a)** 不可达态在内部调用方 → E205 / E201-D | `walk` 抛出 → `prepareMutation` catch :228（非 `DerivedInvariantError` → E205）；`verifyBoundaryIntact` → E201-D | ✅ 与 `carrierMismatchIssue` null 先例同通道 | — |
| **(b)** INV-4 / 零判别式读取 | 全 `extract.ts` / `mutation.ts` 零 `discriminator` 读取 | ✅ | — |
| **(b)** 非方案 C：派生表示 / any-of 不变，互斥仍由 `validateLogicalSnapshot` 按值裁决 | `packages/vfsl/**` 零 diff；锚 AX-1（并集快照含 `text` → validate「未知字段」拒绝 + keep-root 拒绝） | ✅ | — |
| **(c)** `probeUnion` 非抛出探测（递归不提前终止） | `mutation.ts:610-633`：union 分支逐成员 `probeUnion(member)`，`first`/`admitting` 各取首个，`admitting` 得即 `break` :630；无 `throw` 语句 | ✅ 内层无匹配返回 `{∅,∅}`、外层继续（R-12） | O-2（注释字面） |
| **(c)** `admitsPath` 残留路径容许性（只读结构树） | `mutation.ts:583-605`：只读 `members` / `fields` / `element` / `kind`；map 的 Record 优先 / 精确字段规则与 `childNodeOf` :703-706 同款；array 要求数值段；leaf/plain/xml/root → false | ✅ 零 `derived.values` 读取（R9） | — |
| **(c)** hint = 每个中间步的剩余路径；终点不传 hint | `mutation.ts:524-529`（`path.slice(i)`）；:552 终点 `resolveNode(node, live, logical, resolve)` 无 hint | ✅ 四处 S7 调用均经 `navigateLive`（array legacy 传 `[]` → 终点无 hint） | — |
| **(c)** `UnionViewMismatchError extends DerivedInvariantError` + `name` 覆写；仅 `resolveNode` 最外层两处抛出（RA10 / R17 / R18） | `mutation.ts:560-565`；抛出点 :652（终点无匹配）/ :655（无容许匹配）；`grep UnionViewMismatchError` 全 src 仅 mutation-local :71/:108 消费 | ✅ `matchesView` / `admitsPath` / `probeUnion` 零哨兵抛出；既有 8 处 `DerivedInvariantError`（:188/:302/:451/:482/:532/:543/:550/:702/:707）与 mutation-local :486/:552 文本与通道零改动（diff 仅新增行） | — |
| **(d)** `navOrReject` 只捕获哨兵 → 领域拒绝零写入；其余上抛（E204 保留） | `mutation-local.ts:101-115`：`instanceof UnionViewMismatchError` → `failIssue([...prefix], …)`；`throw err` 原样 | ✅ R15 文案无「非法」、无稳定码；S7 在 S8 事务前 → 零写入 | — |
| **(d)** 四处 `navigateLive` 改道 | :481-483（array legacy，prefix = 完整目标路径）、:547-549（union array）、:571-573（union 父位）、:579-581（union 目标位） | ✅ `prepareCommit` 死路径 :440/:465/:475 不改道（逃逸仍 E204，安全默认） | — |
| **(g)** 设计记录回写（D5 / D11 / D13 / §4.3 行 253 / §4.5.1 注记 / §4.5.2 / §4.5.3 第 3 点重写 + 第 4 点 / §4.5.4 注记 / §4.9 / §4.10 / §5 注记 / §6 B11 + B19–B21 :635-637 / INV-4·INV-8 / §10 R2.4 登记 / §11 ALLOW / R2.4 节 :801-818 含 RA7 交叉引用） | diff 逐项核对 | ✅ 全部落位；E10 ①②③ grep 通过（`extract.ts` 零「首个接受者胜」；设计记录命中仅 D5 被否栏 :30 + R2.4 节 :803/:811；`extract.ts` 命中行 :94「**不**复用」/:304 不含「复用本遍历器」） | — |
| **(g)** `extract.ts` 头注同步 | :9-15（试验全部成员 + 深合并 + 非方案 C）；:92-95（RA6 修正） | ✅ | O-3（:300-305 未列项裁决） |
| K7 版本 | `package.json` 恰一行 | ✅ | — |
| K8 验证门 1–8 | SA3 §7 | ✅ 如实 | O-4 / O-5 |

**HEAD 成功输入零改变（R-6 安全性）核对**：HEAD 成功 ⇒ 每步首个视角匹配成员声明下一段且其后路径在其子树可导航（否则 `childNodeOf` / 「穿越终态」早已 E204）⇒ `admitsPath` 为真 ⇒ `admitting === first`，选择不变；`path.slice(i)` 前缀单调 ⇒ 父位导航（`relPath.slice(0,-1)`）不会在目标导航可成功时误拒。终点无 hint ⇒ 整值 set 构造节点沿 HEAD（R-8 / T1）。✅

---

## 5. 架构一致性与惯例

### 责任归属
| Behavior | Expected owner | Actual location | Assessment |
|---|---|---|---|
| union 投影键空间（并集 + 深合并） | `extract.ts`（结构树提取唯一源，D7） | `walkUnion` / `mergeUnionViews`（私有） | ✅ 单一转换语义源；mutation-local S5 / install-verify / 导航 `matchesView` 复用同一 `walk` |
| 换根导航成员选择（视角匹配 + 剩余路径容许） | `mutation.ts` `navigateLive` / `resolveNode` | `probeUnion` / `admitsPath` / `matchesView`（私有）+ 哨兵类（包内 export） | ✅ 导航语义留在导航模块；vfsl 零改动 |
| 无匹配 → 领域拒绝的管线位置分类 | `mutation-local.ts`（按管线位置分类，#237 §7.3） | `navOrReject`（私有，S7 四处） | ✅ 与 S5/S6 既有 `walkResultIssues` / `issuesOf` 同层 |
| 互斥裁决 | `@nomicore/vfsl validateLogicalSnapshot` | 零 diff | ✅ 非方案 C |

### 相似能力对照
| Similar capability | Existing implementation | Actual implementation | Consistent or divergent | Reason |
|---|---|---|---|---|
| 路径结构可容许性 | vfsl `drillStep`（validate-patch.ts:126-190：map 精确优先 / `<key>` 放行、array 整数下标、union 任一成员、终态拒绝） | `admitsPath` | 一致（只读镜像，同构） | ADR-0003 L22「任一成员出现即存在」；不得复制 vfsl 私有部件（AGENTS：不经 index 导出） |
| 成员 Record 优先 / 精确字段规则 | `childNodeOf` :703-706 | `admitsPath` :596-599 | 一致 | 所选成员必声明本步段 ⇒ `childNodeOf` 缺字段 E204 在容许路径不可达 |
| 视角匹配判定 | HEAD `resolveNode` 循环体 | `matchesView` | 逐字搬迁 | 零语义漂移 |
| 不可达态 loud | `carrierMismatchIssue` null → throw；「union 无成员」→ throw | `mergeUnionViews` throw | 一致 | B8/B9/B19 先例 |
| 路径渲染 | `extract.ts:447` / `detached-build.ts` / `install-verify.ts` 私有 `renderPath` | `mutation.ts:661` 私有重定义 | 一致（设计明许） | 第四份 6 行副本；可在后续合并为包内共享（非本票） |

### 单一事实源
| Fact | Authoritative source | Derived state | Drift risk |
|---|---|---|---|
| 边界逻辑值（S5） | `walk(boundaryNode, boundaryLive)` 并集 | S7 `boundaryLogical` 下钻、S6 `applyMutationAtBoundary` 基线、S9 重投影 | 无（同一 `walk`） |
| 成员选择 | `resolveNode`（唯一抛出点） | `probeUnion` 内 `first`/`admitting` | 无（`admitting ⊆ first`，`break` 前 `first` 必已赋值） |
| 终段构造节点 | 导航选中成员（HEAD 语义） | — | **预存在双事实源风险已登记 T1**（R-8 / R-11），本票未扩大 |
| 哨兵身份 | `UnionViewMismatchError` 类 + `name` 覆写 | `navOrReject` `instanceof` | 无 |

### 生命周期对称性
| Start or acquire | Stop or release | Failure recovery | Assessment |
|---|---|---|---|
| 同步 API；`transactGuarded` / `assertOutermostTransactionContext` 不变 | 无资源获取 | 全部新拒绝（哨兵 → 400）先于 S8 事务；零 write-then-undo | ✅ 测试 `stateBytes` 不变 + 0 update（AH-2(a)(c)） |

### 平行机制检查
| Candidate duplicate | Existing path | Actual path | Disposition |
|---|---|---|---|
| 第二套「成员选择」 | HEAD `resolveNode` | 重写（非并列） | ✅ 单一 |
| 第二套「路径容许」 | vfsl `drillStep` | `admitsPath` 只读镜像 | ✅ 不得跨包复用私有件；同构已核 |
| 第二套 `renderPath` | 三份私有副本 | 第四份 | 设计明许；MINOR 组织项（见 §12） |
| 第二个 `makeRefResolver` | `resolve.ts:17` | `extract.ts:307` 残留导出（HEAD 同款，仅同文件 :68 使用） | 预存在、非本票；O-3 |

---

## 6. 文件范围审查

| Changed path | ALLOW entry | Purpose | Assessment |
|---|---|---|---|
| `packages/doc-runtime/src/extract.ts` | §12 ALLOW | K1/K2/K4/K6 | ✅ |
| `packages/doc-runtime/src/mutation.ts` | §12 ALLOW | R-6/R-7/R-12/R-13/R-14 | ✅ |
| `packages/doc-runtime/src/mutation-local.ts` | §12 ALLOW | `navOrReject` + 四处改道 + 头注 | ✅ |
| `packages/doc-runtime/package.json` | §12 ALLOW | 恰一行版本 | ✅ |
| `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts`（untracked） | §12 ALLOW（新建） | 14 `it` | ✅ |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | §12 ALLOW | A-6 +5；SA6 的 7 增补与循环体不动 | ✅ |
| `packages/doc-runtime/test/extract-union-trial.test.ts` | §12 ALLOW（断言冻结） | 头注 / `it` 标题 / 注释；断言值零改动（第二处期望变更为 SA6 §12.3） | ✅ |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | §12 ALLOW | K6 / R12 回写 | ✅ 历史评审记录节零改写（diff 无删除行于 R2/R2.1/R2.2/R2.3 节） |
| `packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`（untracked） | §12 DENY（SA6 冻结） | — | ✅ mtime 14:36 早于 SA3 窗口；SA3 未触碰 |
| `wiki/raw/task_issue-482_sa3_impl.md`（untracked） | 实现报告位 | — | ✅ |

**零 diff 集（RA1 / 门 6）**：`git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` → **空**。`git status --porcelain` 无临时 probe、无 `.worktrees/` 残留（`git worktree list` 仅主仓 + 本 worktree）。`git diff --check` 干净。`task_237_design.md` 零改动。`ws-replication/**` 零改动。`issue-350-*` 零改动。`pnpm-lock.yaml` 对 doc-runtime 为 `link:`，版本 bump 锁文件中性。**无越界。**

---

## 7. 契约连锁审查

| Contract | Caller | Actual handling | Risk | Finding |
|---|---|---|---|---|
| `resolveNode(node, live, logical, resolve, hint?)` 新可选参数 | `navigateLive` :529（hint）/ :552（无）；`childNodeOf` :701（无，入参恒非 union 节点 → 直返，哨兵不可达）；`prepareCommit` :450（死路径） | 向下兼容；死路径逃逸按 `DerivedInvariantError` 子类 → E204 | 无 | — |
| `navigateLive` 可抛 `UnionViewMismatchError`（`DerivedInvariantError` 子类） | 活跃调用方仅 mutation-local 四处（全部经 `navOrReject`）；`prepareCommit` :440/:465 死路径（`set([])` 在 :432-436 早返，:200-204 非空路径全走局部管线） | 四处捕获 → 400；死路径 → E204 安全默认 | 无 | — |
| `walk` 在 union 位返回并集视角 | keep-root（`schema-replace.ts`）、`set([])` legacy、mutation-local S5 ×3、`matchesView`、`verifyBoundaryIntact` :487、`verifySnapshotIntact`、`composeBatchVerify` | 全部零代码改动；`productEqual` union 分支 any-of + map 全键集 + 未声明键深等兜底（:188-250）对并集视角成立（SA6 参考修复 936/936 + 本实现 955/955） | 无 | — |
| `walk` 新失败形态：`mergeUnionViews` throw | 顶层 catch → E100；S5 内 → `prepareMutation` E205；verify → E201-D | 与 `carrierMismatchIssue` null 同通道；不可达态 | 无 | — |
| 新领域拒绝形状 `{message, path:[...plan.prefix]}`（无 `code`） | `applyValidatedMutation` `{ok:false, issues}` → namespace-runtime `write.ts` `!result.ok` 透传 | 无新稳定码、不置 `state.fatal`（R11） | 无 | — |
| `UnionViewMismatchError` 包内 export | `index.ts` 零命中；public-surface guards 绿 | 公共面零变化（R8） | 无 | — |
| 全成员试验的副作用（后位成员 `walk` 抛出） | B17 throwing getter：HEAD 有损短路 ok:true → E100 | 设计 §14.1 m-6 已登记；零数据风险 | 无 | — |
| **`walk(member, undefined)` 在 `matchesView` 内抛出** | 终点 union + live 缺席（见 §8 / O-1） | `carrierCompatible(map, undefined)` 为真 → `walk` → `carrierMismatchIssue` → `carrierOf(undefined) === null` → `throw Error` → E205 `ok:false` | 预存在（HEAD 同款 throw 先于 E204 分支）、零写入、非 fatal | **O-1（MINOR，路由 design）** |

---

## 8. 错误、恢复与并发

| 面 | 实现 | 核对 |
|---|---|---|
| 哨兵仅在 `resolveNode` :652/:655 抛出；`probeUnion` / `admitsPath` / `matchesView` 零哨兵 | ✅ `grep` 全 src 仅两处 `new UnionViewMismatchError` |
| `navOrReject` 只捕获哨兵；其余（两树分歧 `DerivedInvariantError`、`resolve` 抛错、`walk` 抛错）原样上抛 → E204 / E205 | ✅ :112 `throw err` |
| E204 触达集只收窄（R5）：既有 `DerivedInvariantError` 9 处 + mutation-local 2 处文本/通道零改动；新增两条 fatal→400 转化（P6b / R-14）；新增 fatal→成功转化（R-6/R-12/R-13） | ✅ |
| 零写入：R-7 拒绝先于 S8；测试 `stateBytes` 前后相等 + `updates.count === 0` | ✅ AH-2(a)(c) |
| 文案纪律（R15）：两处哨兵文案只陈述导航事实；恢复提示「可改为对该边界整体 set（kind=target）」 | ✅ 无「非法」 |
| 不可达态 loud（B19）：投影族 / 数组长度分歧 throw → E100 / E205 / E201-D；禁静默取首/取并 | ✅ |
| 并发 / 幂等：同步 API、`mergeUnionViews` 纯函数、INV-8 键序确定（首视角序 + 后续新键出现序）、无跨调用状态 | ✅ |
| 回滚：revert 整 PR（含版本）；无持久化 / wire 变化 | ✅ |
| **预存在 E205（O-1）**：`set <union 成员内 absent optional union 型字段> = <合法值>`（例：契约 fixture `{kind:'image', mediaId:'x'}` 上 `set content.enrichment = {status:'done', at:1}`）——plan 在 `enrichment` 段穿越 Content union → kind=`union`、relPath `['enrichment']`；S5/S6 通过（proposed 合法）；S7 `navigateLive` 终点 `resolveNode(Enrichment union, live=undefined, logical=undefined)` → `probeUnion` → `matchesView(member, undefined, …)` → `carrierCompatible(map, undefined) === true` → `walk(member, undefined)` → `mismatch` → `carrierMismatchIssue` → `carrierOf(undefined) === null` → **`throw Error('载体判定不可达态（carrierOf 返回 null）')`** → 非哨兵 → `prepareMutation` :228 → `{ok:false, issues:[{message:'DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」', path:[]}]}`。HEAD 同款（`resolveNode` 循环内同一 `walk` 先 throw，E204 分支不可达）。零写入、非 namespace fatal，但合法写被以「内部错误」拒绝；属票面审计 AC「缺失字段」类、R-8 家族边角（live 缺席 ⇒ 无成员可按视角选中 ⇒ 本应回落 payload 驱动 `buildUnion`，与 kind=`target` 路径不对称）。**静态推演，未运行** | 登记 O-1；动态验证项 V-1 |

---

## 9. 测试质量审查

| Test | Behavior asserted | Runner entry | Weakening or gap | Finding |
|---|---|---|---|---|
| `issue-482-union-extract-deep-merge-contract.test.ts`（32） | SA6 冻结：A/A-0/B/C/D/D-array/E/E-0/F/G | `vitest.config.ts` include `packages/*/test/**/*.test.ts`；根 `pnpm test` | mtime 证据 SA3 未触碰；无 skip/only/fails；无源码文本断言；仅消费 `../src/index.js` 公共接缝 | — |
| `issue-482-union-boundary-audit-anchors.test.ts`（14：AR-1 ×2 循环、AR-2、AR-3、AH-1、AH-3、AH-2(a)(b)(c)、AH-4、AH-5 ×2、AD-13、AX-1） | §13.2 A 表逐项 | 同上；`tsc -p packages/doc-runtime/tsconfig.json` include `test/**` | `applyMutationOrFail` 把 fatal 包装为明确契约失败（fatal 不得冒充领域结果）；`stateBytes` + `countUpdates` 零写入/恰 1 update 锚；`toEqual` 对象键序无关、`Object.keys().sort()` 键集、AD-13 `getOwnPropertyDescriptor`/`getPrototypeOf`/JSON 往返 | — |
| AR-1(a) HEAD 红 / (b) HEAD 绿 | 封闭在前 + live 已含动态键 → 并集 = Record 视角 → 仅 Record 匹配 → `<key>` 槽 | — | 可证伪（推演 §4） | — |
| AR-2 HEAD 红（400 缺必填） | 异形元素并集 → `navigateLive(…, [])` 终点无 hint 选中唯一匹配数组成员 | — | 可证伪 | — |
| AR-3 HEAD 红（400） | `set([])` 全量重装无损 | — | 可证伪 | — |
| AH-1 / AH-3 HEAD 红（E204） | 同视角歧义 → hint 命中声明目标段的成员；AH-3 **仅提取修复仍红**（两成员同视角） | — | 区分 R-6 与提取修复 | — |
| AH-2(a) HEAD 绿（侥幸 400）/ 仅提取修复红（E204） | 非法基线 → `ok:false` 不抛、`path = [...plan.prefix]`、含「换根导航未找到」且不含「非法」、`code` undefined、0 update；随后整体 set 修复路径保持 | — | 锁 R-7 不可分离 | — |
| AH-2(b) HEAD 红（E204） | 缺必填基线 set 缺失必填 → 命中 `other` 成员 → ok:true | — | 可证伪 | — |
| AH-2(c) HEAD 红（E204「穿越终态」） | 合法基线全部匹配成员为 `YLeaf` → `ok:false`、无「非法」、`path=['u']` | — | 锁 R-14 归类 | — |
| AH-4 HEAD 红（递归内提前抛出） | 嵌套 union ref 成员 → 尾部 C 成员可达；对照 `set content.x` S6 拒绝 | — | 锁 R-12 | — |
| AH-5(a) HEAD 红 | 数值段步入 union 数组 | — | 锁 R-13 | — |
| AH-5(b)（SA2 N-2 同视角深路径）HEAD 红；**单段偏好规则下仍红**（`a` 段两成员皆声明 → 选 m1 → `childNodeOf({x?},'y')` E204） | `{a?:{x?}}[] \| {a?:{y?}}[]` + `[{a:{}}]` + `set u.0.a.y=1`；并断言 extract = `[{a:{}}]`（同视角前提显式入测） | — | 区分「全路径 hint」与「只取下一段」 | — |
| AD-13 HEAD 红（丢 `__proto__`） | own 键集 / 描述符 / 原型 / JSON 往返 | — | 锁 D13 并集写入 | — |
| AX-1 | 并集快照 `{kind,rawType,text}` → validate「未知字段」+ keep-root 拒 | — | 锁非方案 C | — |
| A-6 +5 | 增量判定 ≡ 完整 proposed 全量校验（oracle 真值）；成功面 1 update + 终态 ≡ oracle；失败面零写入零 update | 循环体 :550-583 零改动 | HEAD 红（E204 throw） | — |
| `extract-union-trial.test.ts` | 断言值零改动（SA6 受裁决修订一处） | — | 仅头注 / 标题 / 注释 | — |
| 整目录 `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\("` | — | — | **空** | — |
| 不可达态不写测试（E16） | 代码审查确认 throw → E100 | — | 符合 SA2 #7 先例 | — |
| R-8 / R-11 / RA3 类 3 不锚（T1） | — | — | 符合设计 §13.2 C | — |
| **盲区**：`set <absent optional union 型字段>`（O-1）无锚 | — | — | 预存在；建议随 T1 (F) 登记 | O-1 |
| **门 2 计数**：897（base）+ 32 + 7 = 936（SA6）+ 14 + 5 = **955**（SA3 实测） | — | — | 对账一致 | — |

---

## 10. Required revisions

**无 BLOCKER / MAJOR——实现无需返工。** 以下 MINOR 不阻断 approve，按路由建议处理：

| Finding ID | Severity | Evidence | Problem | Required change | Acceptance | Suggested routing |
|---|---|---|---|---|---|---|
| O-1 | MINOR | §8 末行静态推演（`mutation.ts:574-576` `carrierCompatible(map, undefined)===true` → `walk` → `extract.ts:436-442` `carrierOf(undefined)===null` throw）；HEAD `resolveNode` 同款；票面审计 AC「缺失字段」类；设计 §10.2 无对应行 | 预存在合法写 400「内部错误」（E205）未被审计表登记；R-8 家族边角（live 缺席 ⇒ 无视角匹配 ⇒ 应回落 payload 驱动 `buildUnion`） | 设计 §10.2 增一行（显式让渡，并入 T1 作 (F)，复现：契约 fixture `{kind:'image', mediaId:'x'}` + `set content.enrichment = {status:'done', at:1}` → 期望 ok:true，实际 E205 ok:false；HEAD 同）；T1 正文同步；本票代码零改动 | T1 正文含 (F)；SA7 动态确认 V-1 | design（+ Controller 登记 T1 时一并写入） |
| O-2 | MINOR | `mutation.ts:556`「内层 `probeUnion` 恒不抛出」；`:627`「永不抛出（R-12）」 | 字面过强：仅指不抛无匹配哨兵 / 不提前终止；`walk` / `resolve` 的非哨兵异常原样透传（设计 §7.6.2 (vi)、R17「`resolve` 抛错原样透传」） | 措辞改「不抛出无匹配哨兵；内层非哨兵异常原样透传」 | 注释与设计 (vi) 一致 | implementation（下次触达时顺手；非本票返工项） |
| O-3 | MINOR | `extract.ts:300-305`；全仓 `makeRefResolver` 消费方（mutation / mutation-local / detached-build / install-verify）全部 `from './resolve.js'`，`extract.ts:307` 仅同文件 :68 使用 | #75 时代陈旧且与事实不符的 docblock（与 RA6 修正的 :88-89 同类）；HEAD 同款；不在设计 K6/RA6 明列范围 | 一行级 docblock 修正（「仅本文件 `extractYjsSnapshot` 使用；共享实现见 `resolve.ts`」）；不改导出面 | E10③ 已满足（命中行不含「复用本遍历器」） | implementation（随 T1 或任一后续 extract.ts 触达） |
| O-4 | MINOR（过程门） | SA3 §9.4 T1 ticket / issue 评论 `<待回填>` | R13 登记动作归 Host/Controller，SA4 无法核对链接可查 | Controller 在 issue #482 评论登记 (i) D4 让渡 (ii) T1 正文（含 (A)–(F)、RA3 两极性、(C) 为本票新进入点）(iii) 跨仓 follow-ups；另立 T1 并回填 | 链接与票号可查 | acceptance-contract（Controller 执行；合并前置条件） |
| O-5 | MINOR | SA3 门 4：两侧 exit 1；28 CLI 环境类 + base 4 test-d；test-d「全量 base 有 / 本侧无、定向两侧均 4 红」归因 vitest tsc 增量缓存 | 根 `pnpm test`「全绿」AC 在本地环境不可达；归因合理但未完全钉死 | CI 环境（pnpm 10.28.2 shim）复核根 `pnpm test`：预期 doc-runtime 955/955、下游全绿、ws-replication test-d 4 条两侧一致 | CI 日志 | acceptance-contract（动态验证 V-2） |

---

## 11. 后续动态验证项

| Risk | Driver | Expected observation | Failure condition |
|---|---|---|---|
| V-1 O-1 可达性 | 契约 fixture，`documentWithContent({kind:'image', mediaId:'x'})`，`applyValidatedMutation({op:'set', path:['messages','m1','content','enrichment'], value:{status:'done', at:1}})`；base worktree 同命令 | 两侧均 `{ok:false}` + `DOCRT-E205 …carrierOf 返回 null`，0 update | 若 `ok:true` → 本审查静态推演有误，O-1 撤销；若 base 为 E204 throw → 归因需改写 |
| V-2 根 `pnpm test` | CI（系统 pnpm 与 `packageManager` 一致） | doc-runtime 955/955；namespace-runtime + registry 1277/1277；ws-replication test-d 4 条 pre-existing 且 base 一致；0 新失败 | 任一 #482 触达面失败或 test-d 差异不能复现 |
| V-3 R-6 新入口（T1(C)，RA3 类 3） | `M = {kind:"b"; w?} \| {kind:"b"; v?: string} \| {kind:"b"; v?: YMap<{q}>}`，live `{content:{kind:'b'}}`，`set content.v={q:1}`；随后 `set content.v.q=2` | 提交 plain（读回 `{q:1}` 一致、keep-root 通过）；后续写 `ok:false` 400（R-7 文案）而非 E204（SA2 N-1） | 后续写 fatal / 读回偏离 |
| V-4 R-8(A) 残余（S-3，T1 让渡） | `Content = {kind:"b"; v?: YMap<{q}>} \| {kind:"a"; v?: string}`，live `{kind:'a'}`，`set content.v='hello'` | F7 400 误拒（HEAD 同款）；整体 set `ok:true`（绕开路径） | 整体 set 失败 |
| V-5 全成员试验成本 | nomic-server nightowl 真实 schema（m=4，嵌套 Enrichment）keep-root / union 边界写 | 线性同阶，无预算触发 | 超线性劣化 |
| V-6 门 8 链接 | Controller 登记后回看 SA3 §9.4 | T1 票号 + issue 评论链接可查，正文含 (A)–(F) 与 RA3 两极性 | 缺任一 |

---

## 12. Non-blocking observations

1. **(i) SA3 登记观察项裁决——`extract.ts:300-305` `makeRefResolver` docblock**：裁决为 **MINOR、非阻断、预存在、不要求本票返工**。事实：(a) 「read.ts 的 readLogicalValueAtPath 导航消费」为 #75 时代陈旧表述（ADR-0008 后 `read.ts` 不消费；与 RA6 已修正的 :88-89 同源）；(b) 更深一层：`extract.ts:307` 是 #74「纯移动到 `resolve.ts`」后的残留重复导出——全仓 5 个消费方全部 `import { makeRefResolver } from './resolve.js'`，`extract.ts` 自身仅 :68 使用本地副本；该 `export` 不经 `index.ts`，公共面零影响。SA3 未改属**正确的不越界**（设计 K6/RA6 仅列 :88-89；ALLOW 未明列该 docblock）；E10③ 规定的 grep 条件已满足。建议随 T1 或任一后续 `extract.ts` 触达做一行级修正（O-3）。
2. **(h) 门诚实性**：SA3 **未**宣称根 `pnpm test` 绿——门 4 两侧 exit 1、失败集合逐字对照（28 条 CLI 环境类 = `runPnpm` 子进程调系统 pnpm v11 撞 `packageManager: pnpm@10.28.2` 版本门；4 条 `ws-replication-issue421-edge-factory-api.test-d.ts` base 有）均如实登记；门 2 doc-runtime 955/955 但 `Errors 4`（同一 test-d）亦如实登记 exit 1。归因链可接受；test-d「全量差异 vs 定向一致」的解释（vitest tsc 增量缓存）未完全钉死 → V-2。
3. **(e) 断言纪律**：两份新测试仅消费 `../src/index.js` 公共接缝；零 `readFileSync` / 源码字符串断言；零 trailing whitespace；`git diff --check` 干净；SA6 冻结文件 mtime 早于 SA3 工作窗口、A-6 循环体零改动。
4. **(g) 设计记录**：E10 三条 grep 通过；「首个接受者胜」仅存于 D5 被否栏 :30 与 R2.4 节 :803/:811；RA7 交叉引用注记在 R2.4 节末；#237 文件零改动。
5. **`renderPath` 第四份私有副本**（`mutation.ts:661`）：设计明许（沿 install-verify 先例）；组织级 MINOR，可在后续合并为包内 `@internal` 共享（非本票）。
6. **`probeUnion` 注释精度**（O-2）与 **`extract-union-trial.test.ts` 两处 `it` 标题重命名**（断言值零改动；与裁决①②一致）——均不影响行为。
7. **(j) Owner 要求映射**：§3 表逐条落位；唯一未闭合项为过程门 O-4（登记归 Host/Controller）与审计表遗漏 O-1。
