# SA8 冲突报告 — issue #482（当前结论 = §I 实现轮复查；§1–§10 为设计轮 iteration 1 记录）

> **当前被审对象：implementation** — dispatch `sa-13b4a444-a05f-43bd-b011-eea798340194`（role `mabf-sa8`，phase `conflict-gate`，iteration 1）对 HEAD `6517fa4` 上的**未提交 worktree diff**（SA3 iteration 0）的冲突复查。**当前 verdict：`clear`，`requiresConflictRecheck: false`**（见 §I.10）。设计轮待核对项 (a)–(i) 在 §I.3 / §I.4 逐项闭合。
> 设计轮记录：dispatch `sa-27232c80-04ab-4b6f-b467-69322b095947`（design iteration 1；RA1–RA10；R1–R18 绑定约束）——§1–§10 原文保留为上游记录，其 §10「仍需实现轮核对项」已由 §I 闭合，不再是当前待办。
> 两轮均只读证据、未改任何被审对象或决策文档、未运行测试、未派发其他 SA。产物：本文件 + `wiki/raw/task_issue-482_relevant_decisions.md`（§六为实现轮绑定核对）。
> Worktree `/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482`，HEAD `6517fa4aa803d90badcf457b74caba719dc15689`（== `origin/main`），2026-12-01。

---

## I. 实现轮复查（implementation；当前结论）

### I.1 Reviewed subject 与输入

**被审对象**：未提交 diff——`git diff --name-only`：`packages/doc-runtime/package.json`（恰一行 0.3.0→0.3.1）、`packages/doc-runtime/src/extract.ts`（+86/−16）、`packages/doc-runtime/src/mutation.ts`（+113/−9）、`packages/doc-runtime/src/mutation-local.ts`（+41/−3）、`packages/doc-runtime/test/extract-union-trial.test.ts`（头注）、`packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`（A-6 增补）、`wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`（R2.4 回写）；untracked：`test/issue-482-union-boundary-audit-anchors.test.ts`、`test/issue-482-union-extract-deep-merge-contract.test.ts`（SA6）、`wiki/raw/task_issue-482_*`。staged 为空。

**输入**：设计 iteration 1（`_design.md` 829 行，逐节对照 §7.1 / §7.2 / §7.6.3 / §9 / §10.4 / §10.5 / §13.3）；SA8 设计轮产物（本文件 §1–§10；RA1–RA10；R1–R18）；SA3 `wiki/raw/task_issue-482_sa3_impl.md`（§3 / §6 / §7 / §9）；SA2 `wiki/raw/task_issue-482_sa2_review.md`（**现为 iteration 1 复评：approve，0 BLOCKER / 0 MAJOR / 2 MINOR N-1 / N-2**——设计轮本文件 §1 所述「仍为 iteration 0 内容」已过时）；SA6 契约（approve）；票面 + Owner 评论 `7302861101`（AC 3 路线 = INV-4 保持、零 ADR diff）。

**决策集**：与设计轮完全相同——`docs/adr/**` 零 diff（35 文件，0001–0036 无 0031，状态行未变）、`CONTEXT.md` / `docs/vfsl/**` / `docs/protocols/**` / `docs/integration/**` 零 diff、模块 AGENTS 未变。源码 / 测试仅用于确认事实。

### I.2 本轮亲证的代码事实（交付树）

- `extract.ts`：`walkUnion` L169–192（全成员试验不短路 L177–184；出口 1 L185–187 单接受者直返 / 多接受者 `mergeUnionViews`；出口 2 L188 / 出口 3 L189–191 文本与 HEAD 逐字同）；`classifyView` L195–200；`mergeUnionViews` L214–249（不可达态 throw L217 / L223；数组按下标 L225–230；对象键序 L232–241；**写入一律 `putSnapshotKey` L246**）；`trialMember` L259–298 **零改动**；顶层 catch L74–86 → `DOCRT-E100`。全文件 `discriminator` 唯一出现 = L167 注释。
- `mutation.ts`：头注 L40–43；`navigateLive` L514–553（签名不变；循环 L524–529 改索引循环并传 `path.slice(i)`；L532 / L543 / L550 既有 `DerivedInvariantError` 文本不变；终点 L552 不传 hint）；`UnionViewMismatchError extends DerivedInvariantError` L560–565（`this.name` 覆写 L563；模块级 `export`，`index.ts` 零命中）；`matchesView` L568–577；`admitsPath` L583–605；`probeUnion` L610–633（**函数体零 `throw`**）；`resolveNode` L639–658（**`UnionViewMismatchError` 仅 L652 / L655 两处**）；`renderPath` L661–667；`childNodeOf` L694–709（L702 / L707 不变）；`prepareCommit` L424–479（`navigateLive` L440 / L465 **未改道**）；`prepareMutation` catch L219–229（`DerivedInvariantError`→E204；其余→E205 `ok:false`）。`derived.values` / `byValue` / `discriminator` 零读取。
- `mutation-local.ts`：头注 L51–54；import L71；`navOrReject` L101–116（仅 `instanceof UnionViewMismatchError` L108 → `failIssue([...prefix], …)`；其余 `throw err` L114）；四处改道 L481（array legacy，path `[]`）/ L547（array ops）/ L571（父位）/ L579（目标位）；闸门 L329 / L428 与 S5 `walk` L370 / L472 / L528、S6 零改动；L486 / L552「两树分歧」`DerivedInvariantError` 不变。
- 零 diff 集（R1 命令）在交付树输出为空；`git status --short --untracked-files=all -- <零 diff 集>` 亦为空（untracked 无藏匿）；`pnpm-lock.yaml` 对 `@nomicore/doc-runtime` 仅 `link:`（L34 / L224 / L258），无版本 pin；`public-surface-guard.test.ts` / `public-surface-type-guard.test-d.ts` 零 diff；`git diff --check` 干净；`packages/doc-runtime/test/` 的 `it|describe|test.(fails|skip|only|todo)(` grep 为空。

### I.3 Decision analysis — dispatch 九项逐项裁决

| # | 项 | Decision / Clause | 交付行为（证据） | Classification | Required action |
|---|---|---|---|---|---|
| (a) | ADR-0003 INV-4 / 非方案 C / 零 ADR | `0003:22`（any-of；路径存在性任一成员）、`:23`（缓存缺失/存在不改变可观测行为）、`:38`（方案 C 被否）；票面裁决①④ + AC「零 ADR 改动」；Owner 评论 AC 3 | **INV-4 构造性保持**：`walkUnion` / `mergeUnionViews` / `trialMember` 输入只有 `node.members` / `live` / `path` / `resolve`；`extract.ts` 与 `mutation.ts` 零 `discriminator` 读取（L167 为注释）；`admitsPath` / `probeUnion` 只读结构树。**派生表示 / any-of 零改动**：`packages/vfsl/**` 零 diff，`StructureNode` 形状不变，`validateLogicalSnapshot` 仍是唯一互斥裁决位（并集只发生在 extract 投影层；锚 AX-1 锁定并集快照仍被 validate 按值拒绝——SA3 报告，SA4 核）。**非方案 C**：头注 L14–15、`walkUnion` docblock、设计记录 §4.5.3 第 4 点与 R2.4 节均明示。**零 ADR diff**：`docs/adr/**` 空 diff 且无 untracked；**ADR-0007 无任何注记混入** | **no-conflict** | — |
| (b) | ADR-0007 + #237：R-7 领域拒绝 = 既有 fatal 分类的兑现；E204 只收窄 | `0007:109–114`（E203/E204/E205 分类按 §7.3 保持；零写入；禁 write-then-undo）；`task_237_design.md:222`「一切 live 状态异常 = 领域 issue」、`:229`「E204 保留给手造派生物」、`:234`（手造派生物→E204 committed:false）、`:235`（意外异常→E205 ok:false）；`0010:343–347`（边界内非法仍响亮拒绝） | `navOrReject` 把 `UnionViewMismatchError`（union 位无匹配 / 无容许匹配 = live 状态事实）转为 `{ok:false, issues:[{message, path:[...plan.prefix]}]}`，无 `code`，发生于 S7（任何 live 写之前）——兑现 L222 / L229 / L345–347 既定分类；HEAD 同输入落 E204（`resolveNode:562`）是落错边。**E204 触达集逐点对账见 §I.4：只收窄，无新增入口**；两树分歧（`navigateLive` L532/L543/L550、`childNodeOf` L702/L707、mutation-local L486/L552 及既有 `DerivedInvariantError` 全部）文本与通道不变；`prepareCommit` L440/L465 未改道（哨兵逃逸仍 E204）。**无新稳定码**：`failIssue` → `{message, path}`；`packages/namespace-runtime/**` / `namespace-registry` / `apps` 零 diff ⇒ 写槽 500/503 映射零改动 | **implements-existing-decision** | — |
| (c) | ADR-0010 / 架构边界 | `0010:333–361`（#237 修订节：边界级校验 + follow-up 登记）；doc-runtime AGENTS L9–14（读 schema 无关；写零写入；公共 API 只经 `index.ts`）；vfsl AGENTS L12（不得加入 Yjs 运行时关注点） | 分层落位正确：提取并集只在 `extract.ts`；导航加固只在 `mutation.ts`（哨兵 / `matchesView` / `admitsPath` / `probeUnion` / `resolveNode` / `renderPath`）与 `mutation-local.ts`（`navOrReject` + 四处改道）；`packages/vfsl/**`、`namespace-runtime/**`、`namespace-registry/**`、`apps/**` 零 diff；`packages/doc-runtime/src/index.ts` 零 diff，`UnionViewMismatchError` 仅模块级 export（包内），public-surface guard 文件零 diff；相邻 src（`install-verify` / `detached-build` / `schema-replace` / `read` / `create-initial-document` / `carrier` / `resolve` / `fatal`）零 diff | **no-conflict** | — |
| (d) | vfsl 规范键空间：`admitsPath` 只读结构树 | `validate-patch.ts` `drillStep` L138–172（map 精确字段/`<key>` 槽；array 整数下标；union「任一成员出现即存在」L166–169；终态不接纳）；`v1-spec.md:210–213`（联合键空间 = 成员字段键集之并集）；`0003:22`；D10 两树正交 | `admitsPath` L583–605 只读 `resolve(node)` / `.kind` / `.members` / `.fields`（`.length` / `[0].name` / `.find(f => f.name === seg)?.node`）/ `.element`；零 live、零 `logical`、零 `derived.values`、零 `discriminator`。与 `drillStep` 同构：union `some` ≡ `for m expand(m)`；map Record 槽优先 vs drillStep 精确优先——差异仅优先序，对「存在性」布尔判定等价，且与 `childNodeOf` L703–706 同款；array `typeof seg === 'number'`（不检 `Number.isInteger`——设计轮 §3.2 已裁：hint 段已过 plan 层，实际下钻仍受 `navigateLive` L542 `strictNonNegativeInteger` 约束 ⇒ 无新失败面）；leaf / plain / xml-fragment / root → `false` ≡ L172 | **no-conflict** | — |
| (e) | RA10 抛出点纪律 | RA10 / R17 / R18；`0007:114` → `#237 §7.3` | (i) `UnionViewMismatchError` 仅 `resolveNode` 最外层 L652（hint 无匹配）/ L655（无容许匹配）；`probeUnion` L610–633 / `admitsPath` L583–605 / `matchesView` L568–577 **零 `throw`**（`resolve` 抛错与 `walk` 既有不可达态为既有通道原样透传——设计 §7.6.2 (vi)）；(ii) 两处文案「换根导航未找到「视角等于边界逻辑值[且子树可容许剩余路径 …]」的联合成员」不含「非法」；(iii) `this.name = 'UnionViewMismatchError'` L563；(iv) 四处调用点 L481 / L547 / L571 / L579 全部经 `navOrReject`；`prepareCommit` L440 / L465 不改道；`navOrReject` 仅捕获该子类、其余 `throw err`（L114）——漏接调用点安全默认落 E204 | **no-conflict** | — |
| (f) | D13 安全写入 | 设计记录 D13 / B16；裁决②「合并写入一律经 `putSnapshotKey`」 | `mergeUnionViews` 对象分支每键写入 `putSnapshotKey(out, k, …)` L246；数组分支 `out.push`（数组元素，非字符串键）；全文件无新增 `out[...] =` 赋值（grep 唯一命中 L405 为注释）；读侧 `Object.hasOwn(v, k)` 过滤后 `v[k]`——own `'__proto__'` 数据属性遮蔽原型 accessor（设计 §7.2 L271；`detached-build.ts:162` 同款实证） | **no-conflict** | — |
| (g) | 不可达态可达性与路由 | 设计 §7.2 L273 / L277、§9 L556–557、B19；`carrierMismatchIssue` null 先例；`#237 §7.3 L235`（意外异常→E205） | **可达性**：`accepted` 中各视角是**同一 live 载体**经不同成员 `walk` 的投影；按载体归纳——Y.Map ⇒ 只有 map 形成员接受 ⇒ 视角为 `{}` 基对象（`'object'`）；Y.Array ⇒ 只有 array 成员接受 ⇒ 长度恒 `ya.length`；Y.XmlFragment ⇒ 字符串（`'scalar'`）；plain ⇒ `copyPlainValue(live)` 与节点无关 ⇒ 逐字节同值同分类同长度；嵌套同键 / 同下标递归对同一子载体同构。故投影族分歧（L217）与数组长度分歧（L223）**从单一 live 载体构造性不可达**。**路由**：`extractYjsSnapshot` 顶层 catch → **E100**（公共入口，票面 / 设计记录 B19 / dispatch 表述均准确）；经 `walk` 的内部调用方——mutation-local S5（L370/L472/L528）与 `matchesView` 到达 → `prepareMutation` catch L228 → **既有 E205 `ok:false` 零写入**；`verifyBoundaryIntact` 内 → E201-D——与 `carrierOf null` / `union 无成员` 既有不可达态同通道（设计 §7.2 L277 / §9 L557 已如实记载）。**任何路径都不是 E204、无新稳定码**。`extract.ts` L204 / L211 / L213 docblock 与 SA3 报告 §8 简写为「E100」——对公共入口准确，对内部调用方为省略（RA12，非阻塞） | **no-conflict** | RA12（建议） |
| (h) | 零 diff 集可执行性 / 0.3.1 lockfile 中性 / R2.4 回写 + T1 登记文本准确性 | R1 / 门 6；票面「版本 patch…无需重 pin」；裁决④；R6 / R13 / R16；SA2 N-1 | **可执行性**：R1 命令在交付树输出为空（tracked），补 `--untracked-files=all` 的 status 亦为空——`git diff` 不覆盖 untracked（建议 SA4 追加该命令，RA13）；0.3.1 恰一行，`pnpm-lock.yaml` 零 diff 且仅 `link:` 引用（lockfile 中性成立）；public-surface guards / `fatal.ts` 零 diff。**R2.4 回写准确性**：逐项对照设计 §7.8 A 表——状态行 / 摘要 3 / D5 / D11 / D13 / §4.3 union 行 / §4.5.1 注记 / §4.5.2 伪代码+三出口 / §4.5.3 第 3 点重写 + 第 4 点 / §4.5.4 终止性 / §4.9 / §4.10 / §5 / B11 + B19–B21 / INV-4·INV-8 / §10 R2.4 登记 / §11 ALLOW / 文末 R2.4 节 + RA7 交叉引用均在位且与交付代码一致（伪代码 = 实现代码；合并键序 = L232–241；终止性依据 = E106 + `ya.length`）；历史评审节零改写（R2.4 节为文末追加）；E10 ① `extract.ts` 零命中「首个接受者胜」，② 设计记录命中仅 D5 被否栏 / R2.4 节，③ L94「**不**复用」、L304 不含「复用本遍历器」；`extract.ts` 头注 L9–15 / docblock L92–95 与 §7.8 B 逐字同。**T1 登记文本（SA3 §9.2）准确性**：(A) HEAD 同 400 ✓；(B)(C) 后续嵌套写「#482 后 400（HEAD E204）」✓——本轮独立推演 (B) `set a.inner.v.q` / (C) `set content.v.q`：S6 按值通过、S7 步进 `hint=['v','q']` 时 C1/M2 视角匹配但 `admitsPath(leaf)=false`、C2/M3 因 `v` 为 plain 载体硬拒 ⇒ `admitting===undefined` ⇒ R-7 400（HEAD 同输入 `resolveNode` 首匹配 → `childNodeOf` 缺字段 / 穿越终态 → E204）；(C)「HEAD 为 E204 零写入」「本票新进入点」**显式标注、未记为预存在**（R16 ✓）；RA3 两极性在位；2 成员形态「HEAD 即有同款」✓。唯一措辞瑕疵：「S6/R-7」标签——拒绝点实为 **S7 R-7**（引用文案「子树可容许剩余路径」即 R-7 hint 变体），S6 按值通过（RA11，非阻塞） | **no-conflict** | RA11 / RA13（建议） |
| (i) | 实现新引入的冲突面 | — | **无 blocking、无 evolution-required、无 hard-conflict**。新发现面 4 项，均为非阻塞：① 设计轮 #23 假设 T1(B)(C) 后续嵌套写为「E204 残余」——交付实现为 R-7 400（SA2 N-1），E204 触达集比设计轮分析**进一步收窄**，归类不变；设计文件 §7.6.4 类 3 / §10.2 R-8 / §10.5 (B)(C) / §14.1 五处仍写「E204」（SA1 owned 文本残留，登记文本已按真实行为修正）；② m-6（后位成员独有 plain 字段 throwing getter：HEAD ok:true 有损短路 → E100）已在设计记录 §10 R2.4 (c) / §14.1 登记，但不在门 8 登记清单——无 ADR / 票面条款要求 issue 评论登记（裁决①直接后果、B17 既有归类），建议随 R2.4 发布说明一行带过（RA14）；③ 零 diff 门命令不含 untracked（RA13）；④ `extract.ts` 不可达态 docblock「E100」省略内部调用方路由（RA12）。**登记义务（沿袭、非新增）**：门 8（R6 / R13 / R16）——T1 另票 + D4 让渡 + 跨仓 follow-ups 的 issue 评论登记与 ticket 号回填由 Host/Controller 执行，SA4 核对可查；SA3 §9 文本已就绪 | **no-conflict** | RA11–RA14（建议）；门 8 登记义务沿袭 |

### I.4 E204 触达集对账（HEAD → 交付）

| HEAD 抛出点 | HEAD 可达输入 | 交付归属 | 方向 |
|---|---|---|---|
| `resolveNode:562`「无 live/logical 匹配成员」（含嵌套 union 成员递归内提前抛出） | 非法基线（P6b）/ 嵌套 union ref 成员无匹配（S-1）/ 终点无匹配 | 四处活跃调用点：`UnionViewMismatchError` → `navOrReject` → **ok:false**（R-7 / R-12）；`prepareCommit` 死路径不变（E204） | 收窄 |
| 新：`resolveNode:655`「无容许匹配」（hint） | HEAD 经首匹配 → `childNodeOf:707` 缺字段 / `navigateLive:550` 穿越终态 → E204（R-6 / R-13 / R-14 族） | 有容许匹配 → **成功**（R-6 / R-12 / R-13）；无 → **ok:false**（R-7 / R-14） | 收窄 |
| `childNodeOf:707`「缺少结构字段」 | 同上 | 文本与通道不变；经 hint 选中的成员必声明本步段 ⇒ 活跃路径不可达（设计 §9 L559） | 收窄 |
| `navigateLive:550`「穿越不可下钻结构终态」 | R-14 / 终点 leaf | 不变 | 收窄 |
| `navigateLive:532/543`、`childNodeOf:702`、mutation-local L486/L552 及全部既有「两树分歧」`DerivedInvariantError` | 手造派生物 | **文本与通道零改动** | 不变 |
| `prepareCommit:440/465`（死路径） | 不可达 | 未改道；哨兵逃逸仍 E204 | 不变 |
| `resolve` 抛错（ref 环 / 缺名 → `Error`） | 手造 | `admitsPath` 提前 `resolve` 子节点——同通道（`prepareMutation` catch → E205），仅时点提前 | 不变 |

**结论**：无新增 E204 入口；E204 仅保留给两树分歧 / 手造派生物 / 死路径——与 `#237 §7.3 L229 / L234` 一致。

### I.5 Frozen surfaces（实现层实际 diff）

| Surface | Must remain unchanged | Evidence | Actual result |
|---|---|---|---|
| wire / 事件 / 复制协议 | 零变化 | ADR-0010/0013/0022/0032；`docs/protocols/**` 零 diff | 零 diff；Yjs update 形态 = 单 edit（既有） |
| 派生 schema / `StructureNode` / any-of / `drillStep` / `validateLogicalSnapshot` | 零变化 | ADR-0003 L22–23；`packages/vfsl/**` 零 diff | 零 diff（R2 / R3 / R9 ✓） |
| ADR 全集（含 ADR-0007 注记面） | 零 diff | 票面 AC；裁决④ | `docs/adr/**` 空（tracked + untracked） |
| `ExtractIssue` / `ExtractResult` / `MutationIssue` 形状与稳定码集合 / `ApplyValidatedMutationResult` | 零变化 | ADR-0007 L38/L46；ADR-0025 | 零 diff；R-7 issue 无 `code`；无新码 |
| 公共导出集（`src/index.ts`） | 零变化 | doc-runtime AGENTS L14 | 零 diff；`UnionViewMismatchError` 等均包内；guard 零 diff |
| fatal 分类表 / `DerivedInvariantError` 基类 / `committed` 语义 | 文本与边定义零变化 | ADR-0007 L109–114；`fatal.ts` | `fatal.ts` 零 diff；E204 只收窄（§I.4）；E201-C/D、E203 通道零改动 |
| 零写入 / 禁 write-then-undo | 全部拒绝先于 live 写 | ADR-0007 L54/L109–110 | R-7 在 S7（事务外）决定；`navOrReject` 不触碰 live |
| 写槽映射 / `NSRT-*` / `NAMESPACE-*` | 零改动 | ADR-0008 L85–93；`write.ts` L186–208 | `namespace-runtime/**` 零 diff（R11 ✓） |
| fast path 闸门 / legacy S5·S6 | 零改动 | ADR-0033 L19–23；ADR-0034 L20 | 闸门 L329/L428、S5/S6 零改动（R10 ✓） |
| 仲裁出口 2/3 | 逐字不变 | 裁决③ | L188 / L189–191 逐字同（R4 ✓） |
| 术语 / 规范文档 | 零 diff | `docs/AGENTS.md` L13 | `CONTEXT.md` / `docs/vfsl/**` / `docs/integration/**` 零 diff；L13 义务不触发 |
| `pnpm-lock.yaml` / 下游 / `apps` | 零 diff | 票面范围边界 | 零 diff；0.3.1 lockfile 中性 |
| `wiki/raw/task_237_design.md` | 不改 | 设计 DENY；RA7 | 零 diff；交叉引用落在 R2.4 回写节 |

### I.6 Overrides

**无**（与设计轮一致）。T1 让渡（ADR-0007 条款 1 既有构造缺口）与 D4 让渡（条款 4(ii)/(iv)）的权威路径不变——票面 AC「每个盲区：加固 + 回归锚，或显式让渡；超出 PR 体量另立 ticket 并在 issue 评论登记」；实现未扩大让渡范围（R7 ✓；T1 文本未把 (C) 记为预存在，R16 ✓）。**Owner 升级：不需要。**

### I.7 Evolution requirements

**无。** 实现未引入设计轮之外的新决策面：R-7 / R-14 是向 `#237 §7.3 L222` 既定边归位；R-6 偏好在 ADR-0007 条款 1「沿 live carrier 与 derived structure 导航」内；ADR-0007 不加注记仍正确；`docs/AGENTS.md` L13 义务不触发（无规范文档所述契约变化）。

### I.8 Hard conflicts

**无。**

### I.9 Required actions（RA 编号续接设计轮 RA10；本轮全部为**建议**，非阻塞）

- **RA11（建议，发帖前修正措辞）** — 门 8 T1 登记文本（SA3 §9.2）(B)/(C) 的「S6/R-7 领域拒绝」改为「**S7 R-7 领域拒绝**（`ok:false`，文案含『子树可容许剩余路径』；S6 按值通过）」；并加一句「设计文件 §7.6.4 / §10.2 / §10.5 / §14.1 的『后续嵌套写 E204』为 iteration 0 推论残留（SA2 N-1），以本登记文本为准」。依据：§I.3 (h) 独立推演；R16 要求登记文本如实。
- **RA12（建议，注释精度）** — `extract.ts` `mergeUnionViews` docblock（L204 / L211 / L213）「→ DOCRT-E100 / → 顶层崩溃边界 E100」补注「经 mutation-local S5 / `matchesView` 到达为既有 E205 `ok:false` 通道；verify 内为 E201-D（#482 设计 §9）」；SA3 报告 §8 同步。依据：§I.3 (g)；设计 §7.2 L277 已正确，仅源码注释省略。
- **RA13（建议，SA4 复核命令）** — 门 6 零 diff 集追加 `git status --short --untracked-files=all -- <同一路径集>`（`git diff` 不覆盖 untracked 新文件）。本轮已代为执行：输出为空。
- **RA14（建议，非义务）** — 门 8 R2.4 发布说明加一行 m-6：全成员试验使后位成员独有 plain 字段内 throwing getter 从 HEAD `ok:true`（有损短路）变为 E100（B17 既有归类；设计记录 §10 R2.4 (c) 已登记）。无 ADR / 票面条款要求，仅为 issue 可发现性。
- **沿袭义务（非新增）**：R13 / R16 门 8 登记由 Host/Controller 执行（SA3 无发帖权限），SA4 核对评论与 T1 ticket 链接可查；SA1 可择机同步设计文本 N-1 五处（不影响交付）。

### I.10 Verdict 与 requiresConflictRecheck

**`clear`** — 0 hard-conflict；0 evolution-required；0 override。dispatch 九项 (a)–(i)：(b) 为 **implements-existing-decision**（R-7 / R-14 兑现 `#237 §7.3 L222` 与 ADR-0010 L345–347 的「live 状态异常 = 领域 issue」分类），其余 8 项 **no-conflict**。设计轮 R1–R18 与 RA10 逐条核对全部成立（见 §I.3 / §I.4 / §I.5 与 `_relevant_decisions.md` §六）。E204 触达集只收窄（且比设计轮分析进一步收窄：T1(B)(C) 后续嵌套写为 400 而非 E204）；INV-4 构造性保持、零判别式读取、非方案 C、零 ADR diff（含无 ADR-0007 注记）；公共面 / 写槽 / 闸门 / vfsl / lockfile 零 diff；0.3.1 lockfile 中性；R2.4 回写与 T1 登记文本准确（RA11 措辞瑕疵除外）。

**`requiresConflictRecheck: false`** — 实现后复查已闭合：公共 API / wire / schema / 持久化 / 状态机 / 生命周期 / 失败语义 / 正式 override 均无待核对项；剩余动作（门 8 登记、RA11–RA14 措辞）不改变任何决策面，由 SA4 核对即可。

---

## 1. Reviewed subject（设计轮 iteration 1 记录）

**design** — `wiki/raw/task_issue-482_design.md`（SA1 **iteration 1**：K1–K8；审计裁决 R-1…R-14；导航加固 R-6/R-7/R-12/R-13/R-14；`probeUnion` / `admitsPath` 规格；文档回写 K6；0.3.1；验证门 1–8）。

上游输入：任务简报 `wiki/raw/task_issue-482.md`（票面「裁决」节 owner 权威）、Owner 评论 `7302861101`（`updated_at 2026-12-01T06:25:47Z`，MEMBER，原始 body 存档）、SA6 契约（approve）、dispatch log（行 8 = 本 dispatch）。SA2 review 文件 `wiki/raw/task_issue-482_sa2_review.md` 当前内容仍为 **iteration 0**（其 §13 引用 `preferKey` / `declaresKey`——已被 iteration 1 设计取代；dispatch 行 7 的 SA2 iteration 1 复审在本复查时尚未落盘）⇒ 本报告对 SA2 M-1 / M-2 的引用仅取其**问题陈述**（S-1 / S-2 / S-3 复现、两极性），不预设 iteration 1 的 SA2 结论。

## 2. Inputs and decision set

- ADR 全集 35 文件（0001–0036，无 0031）状态行核对与 iteration 0 一致：全部已接受；0015 / 0035 为「提议」；0007 Runtime/open/read 条款由 0008 部分取代；**无整篇 superseded**。直接相关：0003、0007（#237 修订节 + 0033/0034 注记）、0008、0010（#237 修订节）、0033、0034；经 ADR-0007 L114 纳入引用的 `wiki/raw/task_237_design.md` §7.2 L222 / §7.3 表 L226–237。
- 规范文档：`docs/vfsl/v1-spec.md` L210–213、`schema-authoring-guide.md` L193、`CONTEXT.md` L144/L150/L163–167/L202、`docs/integration/hub-peer-deployment.md` L169、`schema-evolution.md` L28–31；`docs/protocols/**` 无相关条款。
- 模块契约：`docs/AGENTS.md` L5/L10/L13；`packages/doc-runtime/AGENTS.md`；`packages/vfsl/AGENTS.md`；`packages/namespace-runtime/AGENTS.md`。
- 代码事实（本轮亲证，确认现状）：`mutation.ts` L510–545 `navigateLive` / L547–563 `resolveNode`（声明序首匹配；L557 递归在循环内；L562 抛 `DerivedInvariantError`）/ L590–605 `childNodeOf`；`mutation-local.ts` S7 四处 `navigateLive` L456 / L520 / L542 / L549；`mutation.ts:436/461`（`prepareCommit`，#237 后死路径）；**`packages/vfsl/src/validate-patch.ts` L126–190 `drillStep`：union 分支「`for (const m of n.members) expand(m)`——任一成员出现即存在（ADR 0003 §3）」，L341 `drill.out.size === 0` 才拒绝；L193–215 `structureRejectMessage` 对 leaf / plain / xml-fragment 终态的领域拒绝文案**；`evaluate.ts` L85–100 / L130–140（`YLeaf → leaf`、`YPlainArray → plain`、全标量联合 → leaf）；`derived.ts` L26–33 `StructureNode` 形状；`detached-build.ts` L126–128 / L140–148（leaf·plain 宽容；`buildUnion` 首可构造成员胜）；`fatal.ts` L47–52；`extract.ts` 唯一 `discriminator` 出现为 L158 注释；`index.ts` 不含任何新符号；`write.ts` L186–208；`package.json` `0.3.0`。
- 工作区：`git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` 为空（本轮亲证）；生产源码零 diff；仅测试文件与 `wiki/raw/` 产物有变更。

## 3. Decision analysis

> 编号续接 iteration 0（#1–#21 保持有效，本轮不重复；仅列需**更新**或**新增**的对照项）。

| # | Decision | Clause | Subject behavior | Classification | Evidence | Required action |
|---|---|---|---|---|---|---|
| 4′ | 票面裁决①④ + AC「零 ADR 改动」（iteration 0 #4 更新） | 票面 L29 / L32 / L61 | 零 ADR / 零规范 diff；ADR-0007 不加修订注记；仅 `wiki/raw/` 回写；**RA1 已落实**：§13.3 门 6 扩为 `docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` | **no-conflict** | 设计 K8 L21 / 门 6 L752 / E12 L707 / DENY L675–684；本轮亲证该命令在 HEAD 输出为空（可执行） | R1（实现后核对） |
| 8′ | ADR-0007 条款 5「E203/E204/E205 分类与错误分类表按 SA1 设计 §7.3 保持」+ #237 §7.2 L222「一切 live 状态异常 = 领域 issue」+ §7.3 L229「E204 保留给手造派生物」（iteration 0 #8 更新） | `0007:109–114`；`task_237_design.md:222/229/234` | **RA2 已落实**：§10.4 改为「R-6 可分离（残余 P1/P3/S-1/S-2 为预存在 HEAD 同款 E204，AC 面由 SA2 裁）；R-7 不可分离（移除 ⇒ P6b 类从 HEAD 400 新转化为 E204 fatal）」——依据正确（P6b 是本修复新转化的 fatal 路径，不是预存在）；§7.9 末行 / §14.2 / §6 R5 行同步 | **no-conflict** | 设计 §10.4 L604–610；P6b 探测 L99（HEAD 侥幸 400）；HEAD `resolveNode:562` 亲证 | R5（实现后核对） |
| 9′ | ADR-0007 条款 1「构造正确的 detached Yjs 值」+ **新面：`probeUnion` / `admitsPath` 导航语义**（iteration 0 #9 更新 + dispatch 第 4 项） | `0007:71–81`「沿 live carrier 与 derived structure 导航 → … → 构造正确的 detached Yjs 值」；`0003:22`「路径存在性为任一成员出现即存在」 | R-6 从 iteration 0 的 `preferKey: string`（声明目标键）改为 `hint: Path` + `admitsPath`（**剩余整条路径的结构可容许性**）+ `probeUnion`（非抛出探测，嵌套 union ref 成员不提前终止）。语义：只读 `StructureNode`（`resolve` / `members` / `fields` / `element` / `kind`），不读 `discriminator`、不读 `derived.values`、不读 live 值（视角匹配仍经既有 `walk` 试验）。`admitsPath` 的 union 分支「任一成员可容许」与 vfsl `drillStep` union 分支「任一成员出现即存在」**同构**（L166–169 亲证）；map 分支 Record 槽优先 + 精确字段与 `childNodeOf` L598–601 同款；array 分支整数下标；leaf / plain / xml-fragment 终态不接纳下钻 = `drillStep` L172 同款。**裁定**：导航语义仍在条款 1「沿 derived structure 导航」之内——写意图（mutation path）本就是导航输入（HEAD `navigateLive` 已以 `path` 驱动），本票只是把「用本步段」扩为「用剩余路径」；不引入真值判定、不改变闸门 / 边界种类 / 成本模型量级（§14.1：`probeUnion` 嵌套成本与 `walk` 试验同级、`admitsPath` `some` 短路）。**不越出 ADR-0007 条款 1；不触碰 ADR-0003 冻结面**（派生表示 / any-of / 判别式缓存条款均不变；`admitsPath` 对 `union` 的 any-of 结构展开是 ADR-0003 L22「路径存在性任一成员出现即存在」的兑现而非修改） | **no-conflict** | 设计 §7.6.3 L329–414、§7.6.2 引理 L316–325、§7.9 L521（替代 `preferKey`）；`validate-patch.ts` L126–190 / L341；`derived.ts` L26–33 | R6 / R10（实现后核对：`admitsPath` 只读结构树、无判别式读取） |
| 22 | **新增：R-14 归类 vs E204 分类边** | `0007:114` → `#237 §7.3 L229`「E204 保留给手造派生物」；L222「一切 live 状态异常 = 领域 issue」；`0007:98–100` 条款 4(i)「导航逐跳局部 carrier 形态违规仍响亮拒绝（ok:false）」 | R-14：合法基线上全部**视角匹配**成员在中间步为 `YLeaf` / `YPlainArray`（结构终态）⇒ HEAD `resolveNode` 选中该成员 → `childNodeOf` → 下一步 `navigateLive:543` 抛「validated path 穿越不可下钻结构终态」→ E204；设计归类 R-7 领域拒绝。**本轮独立推演设计 §10.2 R-14 示例**（`{a:YLeaf; tag:"p"} \| {a:YMap<{q}>; tag:"q"}` + live `{a:{q:1}, tag:'p'}` + `set u.a.q`）：S5 成员 2 因 `tag:"q"` 字面量不符硬拒 ⇒ 仅成员 1 视角匹配；S6 proposed 在成员 1 下按值合法 ⇒ 通过；plan 层 `drillStep` 对 `a` 段展开两成员（成员 2 的 `YMap` 容许 `q`）⇒ out 非空 ⇒ **plan 层放行**；S7 `probeUnion(hint=['a','q'])`：成员 1 匹配但 `admitsPath(leaf, ['q'])` = false ⇒ `admitting === undefined` ⇒ R-7。**这是本修复新引入的「plan 放行 + 导航拒绝」边界吗？否**——HEAD 同输入同样 E204（预存在），本票只把 fatal 改 ok:false。**归类正确性**：该输入下写意图 `u.a.q` 在按值合法成员的结构树下不存在，属「路径不存在」——与非 union 终态下钻由 plan 层 `structureRejectMessage` L199/L201 领域拒绝**同结局同性质**（「原生叶子终态，不接受下钻」）；它不是「两树分歧」（两树一致），也不是「手造派生物」⇒ 按 L222/L229 应为领域 issue。**E204 分类边未被改变**——R-14 不是新增一条边，而是把 HEAD 落错边的触达点移回 L222 既定边；E204 保留集（structure 非 root / ref 环 / 缺名 / 两树分歧 / `resolve` 抛错）零变化 | **implements-existing-decision** | 设计 §7.6.1 L314、§7.6.2 (v) L324、§10.2 R-14 L598、AH-2(c) L727；HEAD `mutation.ts:543` / `:552–562`；`validate-patch.ts` L166–169 / L341 / L197–203 | R5 / R15（新增：R-14 文案不得断言基线非法——AH-2(c) 已锚「不含『非法』」） |
| 23 | **新增：R-14 让渡族是否含「本修复新引入」的失败语义**（dispatch 第 3 项核心问） | ADR-0007 条款 5；#237 §7.3 表 | 逐项核对 T1 (A)–(E) + R-14 + RA3 类 3 的 HEAD 可达性：(A) S-3 F7 400 误拒——HEAD 可达（2 成员，首匹配且声明 `v` 的成员即首个声明者）；(B) 内层 union 整值 set 成员切换——HEAD 可达；(C) ≥3 成员 RA3 类 3——**HEAD 为 E204 零写入，含 R-6 后转为错误载体提交**；(D) 数组元素构造 F7——HEAD 可达（R-3 路径在 HEAD 因 S6 残缺 400，提取修复后 S6 通过 → S7 F7）；(E) `buildUnion` 宽容——HEAD 可达；(R-14) HEAD E204 → 本票 ok:false（改善）。**裁定**：让渡族中**唯一**的「本修复新引入」可观察行为是 (C)：HEAD 零写入 fatal → 本票「逻辑值正确的提交 + 载体相对按值合法成员错误 + 后续嵌套写 E204」。它**不是**新的失败语义——后续嵌套写 E204 在 HEAD 对 2 成员同键异载体已存在（预存在 R-11 家族），(C) 只是让 ≥3 成员形态进入该既有族；提交本身逻辑值正确、可读回、keep-root 通过。**与 ADR 合同相容性**：(C) 提交的是「构造正确的 detached Yjs 值」吗？——按**选中成员**（leaf）的声明它是正确的构造；按**按值合法成员**（YMap）它载体错误。条款 1 的「正确」在 HEAD 从未按值合法成员定义（`buildUnion` 亦首可构造成员胜），且 T1 正是该既有缺口的登记票 ⇒ 本票不扩大条款 1 的缺口，只是多了一个进入点（已登记 T1(C) + issue 评论门 8）。**无需 Owner 升级**：票面 AC「每个盲区：加固 + 回归锚，或显式让渡；超出 PR 体量另立 ticket 并在 issue 评论登记」明示让渡路径；(C) 的「错误载体」在 ADR-0010 follow-up (a)「合法性重建（含 carrier topology）另票」已有登记先例 | **no-conflict（附登记义务）** | 设计 §7.6.4 类 3 L445、§7.6.5 L449–459、§10.5 (C) L621、§13.1 E17 L712、§14.1 L769；`detached-build.ts:126–128`（leaf/plain 对任意 JSON 宽容）；`issue-350:265–276`（HEAD 同族既有行为注释） | R6 / R13 / R16（新增：T1(C) 必须随门 8 登记，SA4 核对链接） |
| 24 | **新增：审计表 R-1…R-14 完整性——是否存在未分类的 E204 触达面收窄/新增** | `0007:114`；#237 §7.3 | 枚举 `navigateLive` / `resolveNode` / `childNodeOf` 的全部抛出点在 HEAD 的可达输入与设计后归属：① `resolveNode:562`「无匹配」→ R-7（非法基线 P6b）/ R-12（嵌套 ref 提前抛出，合法基线 → 本票成功）；② `childNodeOf:604`「缺结构字段」→ R-6 (a)(b)(e) / R-13（合法基线 → 本票成功）；③ `navigateLive:543`「穿越不可下钻」→ R-14（→ 领域拒绝）；④ `navigateLive:522/535`「载体不一致」→ R-9 保持 E204（两树分歧）；⑤ `childNodeOf:596`「非 map」→ R-9 保持；⑥ `resolve` 抛错（ref 环 / 缺名）→ 设计 §9「E204 保持面」明示保持；⑦ `mutation-local:458/522`「array 目标结构节点非 array（两树分歧）」→ R-9 保持；⑧ `prepareCommit:436/461` 死路径 → 设计 §7.6.3「调用点事实」明示不可达。**每个抛出点都有行归属；无未分类触达面**。E204 触达集变化：收窄 ①②③（向 L222 既定边收敛）；⑤⑥⑦⑧ 不变。**无 E204 新增入口**（R-6 类 3 的「后续嵌套写 E204」属 ② 在 HEAD 的既有可达族，非新入口） | **no-conflict** | 设计 §9 L559 E204 保持面、§10.2 R-6…R-14、§10.1 五类盲区 L573–579；HEAD 抛出点亲证（见 §2 代码事实） | R5 / R17（新增：实现后逐一核对抛出点归属不变） |
| 25 | **新增：ADR-0033 / 0034 冻结面 vs `admitsPath`** | `0033:19–23`、`0034:20`（闸门 + 永久双轨）；`0007:126–159` 注记「union 数组目标……按本节原文逐字保持」 | `admitsPath` 的 array 分支（整数下标 → `element`）只用于**穿越** union 持有的数组（R-13：`{x?}[] | {y?}[]` + `set u.0.y`，kind=`union` 边界），不触碰 0033 的 fast path 闸门（`plan.node.kind==='array'`，非 union）也不触碰 union 数组目标 legacy 路径的 S5/S6；0034 的 union map 位 legacy 路径 S5/S6 零改动，仅 S7 导航 seam 加固（R-6(b)）。闸门代码（`mutation-local.ts:305/404`）零改动 | **no-conflict** | 设计 §6 R10 行 L164（RA4 出处校正已落实）、§10.4 L606「S5/S6、fast path、vfsl 接缝零改动」；`0033:22`「规划层完全不动」亲证 | R10 |
| 26 | **新增：R-7 文案与 ADR-0007 条款 4(i) 领域拒绝形态一致性** | `0007:98–100`「响亮拒绝（ok:false、零写入）」；`0008:85–93` 领域结果联合 | R-7 / R-14 领域 issue：`{message, path:[...plan.prefix]}`，无稳定码；`navOrReject` 只捕获 `UnionViewMismatchError`（`extends DerivedInvariantError`），其余异常原样上抛（安全默认：漏接调用点仍落 E204）；四处 `navigateLive` 全改道。与既有 S5/S6 领域失败出口同形态（无码、prefix 路径）；写槽映射零改动 | **no-conflict** | 设计 §7.6.3 L424–437、§9 L558；`write.ts:205–208` 亲证 `!result.ok` 透传；`fatal.ts:47–52` 基类不动 | R11 / R18（新增：四处调用点逐一核对 + `name` 覆写 m-8） |
| 27 | **新增：`docs/AGENTS.md` L13「代码行为变化时更新所述契约变化的规范文档」是否被 R-6/R-7/R-14 触发** | `docs/AGENTS.md:13` | 规范文档中与本票行为相关的「所述契约」：`CONTEXT.md:150`「校验失败 → 400 且文档不变」（R-7/R-14 兑现）；`CONTEXT.md:202`「边界内非法仍会被响亮拒绝」（R-7 兑现）；`CONTEXT.md:144`「判别联合只有看到判别字段才知道按哪个变体验」（INV-4 不读判别式 ⇒ 不变）；`v1-spec:210–213` 联合键空间并集（K1 兑现）。**无任何规范文档的所述契约被改变**——R-6 把 E204 改成功、R-7/R-14 把 E204 改 400，都是向既有契约回归，不是契约变化 ⇒ 零规范 diff 仍成立 | **no-conflict** | 设计 DENY L676；§6 R1 行；本轮 grep 规范文档无 E204 / `navigateLive` / `resolveNode` 条款 | R1 |
| 28 | **新增：RA3 两极性登记可执行性（issue 评论路径）** | 票面 AC「审计」第 2 条「超出 PR 体量另立 ticket 并在 issue 评论登记」 | §13.3 门 8：实现报告附 (i) §10.3 让渡原文、(ii) §10.5 T1 正文（含 (A)–(E) 与 RA3 两极性）、(iii) 跨仓 follow-ups；**由 Host/Controller 在 issue #482 评论登记并另立 T1 ticket、回填链接**；SA4 核对链接可查。SA3 无发帖权限的分工说明与 dispatch「门 8 由 Host 登记」一致。**可执行** | **no-conflict** | 设计 §13.3 L754、§13.1 E9 L704 / E17 L712、§14.3 L781 | R13 / R16（实现后核对评论与 ticket 可查） |

### 3.1 R-14 边界的独立推演（#22 / #23 的依据）

设计 §10.2 R-14 示例在 iteration 1 设计下的逐步结局（本轮按 §7.6.3 规格推演，未运行）：

| 步 | HEAD | 含 R-6/R-7/R-14 |
|---|---|---|
| S5 `walk(union u)` | 成员 1（`a:YLeaf`）视角 `{a:{q:1},tag:'p'}` 接受 → 首接受者胜 | 成员 1 接受；成员 2 因 `tag:"q"` 字面量 ≠ `'p'` 硬拒 → 单接受者 → 同 HEAD |
| S6 `applyMutationAtBoundary` | proposed `{a:{q:2},tag:'p'}` 在成员 1 下合法 → 通过 | 同 |
| plan 层 `drillStep` | `a` 段：union 展开两成员，成员 2 `YMap` 容许 `q` → out 非空 → **放行** | 同（零改动） |
| S7 `resolveNode(u, hint=['a','q'])` | 首匹配 = 成员 1 → `childNodeOf(a)` = leaf → 下一步 `resolveNode(leaf)` → 既非 map 也非 array → 抛「穿越不可下钻」→ **E204** | `probeUnion`：成员 1 `matchesView` ✓ 但 `admitsPath(leaf,['q'])` = false；成员 2 `matchesView` ✗ → `admitting === undefined` → **R-7 领域拒绝** |
| 归类 | 落错边（live 状态异常进了手造派生物通道） | 归位：写意图路径在按值合法成员结构树下不存在 = 「路径不存在」领域拒绝（与 `structureRejectMessage` 对非 union 终态同结局） |

**结论**：(a) R-14 不是「本修复新引入」的失败——HEAD 同输入 E204；(b) 本票把它从 fatal 改 ok:false 是 E204 触达集**收窄**；(c) 该边界「plan 放行 + 导航拒绝」是预存在的 plan / 导航不对称（plan 按 any-of 全成员结构判存在、导航按值成员视角选成员），本票未扩大该不对称，且 T1 (A)–(E) 修法（终段值驱动）落地后该族会进一步缩小；(d) **E204 分类边的定义零变化**——R-14 不是新边。

### 3.2 `admitsPath` vs vfsl `drillStep` 同构性（#9′ 的依据）

| 分支 | `drillStep`（`validate-patch.ts` L138–172） | `admitsPath`（设计 L353–368） | 同构 |
|---|---|---|---|
| union | `for (m of members) expand(m)`——任一成员出现即存在（ADR 0003 §3） | `members.some(admitsPath)` | ✓ |
| map | 精确字段优先，未中则 `<key>` Record 槽放行 | `record ?? fields.find(seg)`——**Record 槽优先** | ✓（与 `childNodeOf` L598–601 同款；差异仅优先序，对「存在性」判定等价：二者取并集非空） |
| array | 整数非负下标 → `element` | `typeof seg === 'number' → element` | ✓（`admitsPath` 不检 `Number.isInteger`——hint 段来自已过 plan 层的 mutation path，类型已保证；无新失败面） |
| leaf / plain / xml-fragment / root | 终态不接纳 | `default: return false` | ✓ |

`admitsPath` 只读结构树（`resolve` / `fields` / `element` / `members` / `kind`），不读 `discriminator`、不读 `derived.values`、不读 live 值 ⇒ **不触 INV-4 / D10 / vfsl AGENTS L12**；它是 `drillStep` 存在性判定在 doc-runtime 导航侧的只读镜像，不是第二套规划器（不改 `planMutationBoundary`、不产生边界、不做值裁决）。

### 3.3 对 dispatch 五个核验项的逐面 verdict

| 面 | 核验结果 | Verdict | 绑定结论 |
|---|---|---|---|
| 1 | RA1：零 diff 集已扩至全集 + `pnpm-lock.yaml` + `packages/vfsl/**` + 下游 + `index.ts` + `fatal.ts`；与 DENY LIST 逐行自洽（DENY 每一行都被门 6 覆盖，除 `wiki/raw/**` 与测试文件——非规范、非零 diff 对象）；命令在 HEAD 为空（可执行） | **no-conflict** | #4′；R1 |
| 2 | RA2：§10.4 已改为「R-6 可分离 / R-7 不可分离」；依据正确（P6b = 本修复新转化 fatal；P1/P3/S-1/S-2 = 预存在） | **no-conflict** | #8′；R5 |
| 3 | RA3：两极性已登记于 §7.6.4 类 3/类 4、§10.2 R-8 (A)(C)、R-11、§10.5 T1 (A)(C)(E)、§13.1 E17、§14.1；门 8 可执行。让渡与 ADR 合同相容（票面 AC 明示路径）；**无需 Owner 升级**；被让渡族中唯一的「本修复新引入」可观察行为 = (C) 错误载体提交——**不是新失败语义**（后续 E204 为预存在 R-11 族；提交本身逻辑值正确） | **no-conflict（附登记义务）** | #23 / #28；R6 / R13 / R16 |
| 4 | 新增面：`probeUnion` / `admitsPath` 在 ADR-0007 条款 1 导航语义内，不越出 ADR-0003 / 0033 / 0034 冻结面；R-14 不改变 E204 分类边定义（归位而非新增）；R-1…R-14 无未分类触达面 | **no-conflict / implements-existing-decision** | #9′ / #22 / #24 / #25 |
| 5 | 零 ADR / 零规范 diff 成立；ADR-0007 不加注记成立；INV-4 构造性成立；非方案 C 澄清成立；公共面零新导出成立（`index.ts` 亲证零命中）；**无新 evolution-required、无 hard-conflict** | **no-conflict** | §6 / §7 |

## 4. Overrides

| Old decision | Override authority | Scope | New obligation |
|---|---|---|---|
| （无）ADR-0003 / 0007 / 0008 / 0010 / 0033 / 0034 任何条款 | — | — | 无条款被覆盖；全部对照项为 no-conflict / implements-existing-decision |
| ADR-0007 #237 条款 1「构造正确的 detached Yjs 值」的既有实现缺口（构造节点非值驱动） | **非 override**：票面 AC「每个盲区：…或显式让渡；超出 PR 体量另立 ticket 并在 issue 评论登记」（owner 权威） | T1 (A)–(E) + RA3 类 3（含本票新进入点 (C)）；R-14 不在让渡范围（本票已归位） | T1 正文 + 两极性 + (C) 随门 8 在 issue 评论登记、ticket 号回填（R13 / R16）；不得扩大到本票已加固的 R-6/R-7/R-12/R-13 |
| ADR-0007 #237 条款 4(ii) vs D4 未声明键不进快照 | **非 override**：票面「范围边界」（owner 确认）声明 pre-existing、本票不修 | 仅「未被任何结构接受成员声明的键」（R-4） | 让渡声明按 §10.3 原文落 issue 评论（R7） |

SA8 不替 Owner 或 SA1 创建 override；本票亦不需要。**Owner 升级：不需要**（无 hard-conflict、无 evolution-required、无待 override；SA1 对 RA3 的「不加固、扩范围让渡 T1」裁定落在票面 AC 明示的让渡路径内）。

## 5. Frozen surfaces

| Surface | Must remain unchanged | Evidence | Actual result（设计层） |
|---|---|---|---|
| wire 字段 / 事件成员 | 复制协议帧与 observer 事件零变化 | ADR-0010/0013/0022/0032；`docs/protocols/**` 零 diff | 设计 §8 L548；Yjs update 形态 = 单 edit（既有） |
| 派生 schema 形状 / `StructureNode` 形状 | `{kind:'union', members, discriminator?}`；`derived.ts:26–33` 节点联合 | ADR-0003 L22–23、L46 | 不变（vfsl 零改动；`admitsPath` 只消费不扩展） |
| `ExtractIssue` / `ExtractResult` 形状与 fail-fast 单 issue | 四字段；INV-6 不外抛 | ADR-0007 L46；`extract.ts` L25–37 | 不变 |
| `MutationIssue` 形状与稳定码集合 | `{message, path, code?}`；现役码仅 `MUTATION_GUARD_MISMATCH` | `mutation.ts` L56–61；ADR-0025 | R-7 / R-14 拒绝无码；无新码 |
| `ApplyValidatedMutationResult` / 成功只返回 `{ok:true}` | ADR-0007 L38 | `index.ts` 导出 | 不变 |
| **fatal 分类表（E201-C/D、E203、E204、E205；committed 语义）** | 分类表**文本与边定义**零变化；E204 仅手造派生物 / 两树分歧 | ADR-0007 L109–114 → #237 §7.3 L229/L234 | 分类表零变化；E204 触达集**只收窄**：① 无匹配（R-7）② 缺字段（R-6/R-13 → 成功）③ 穿越终态（R-14 → 领域）；⑤⑥⑦⑧ 保持（#24） |
| `DerivedInvariantError` 基类 | `fatal.ts` 顶层构造；语义「仅手造派生物」 | ADR-0003 CONSTRUCTION RULE 不涉（`fatal.ts` 零 diff）；`fatal.ts:47–52` | 零 diff；新子类落 `mutation.ts`（`@internal`） |
| 零写入 / 禁 write-then-undo | 一切拒绝先于 live 写 | ADR-0007 L54、L109–110 | R-7 / R-14 在 S7（S8 事务外）决定 |
| 写槽映射与稳定码 | `write.ts` L186–208；NSRT-*/NAMESPACE-* 词表 | ADR-0008 L85–93 | 零改动（R-11） |
| fast path 闸门 / legacy S5·S6 | 0033 / 0034 闸门代码；S5/S6 逐字 | ADR-0033 L19–23；ADR-0034 L20 | 零改动（#25） |
| `planMutationBoundary` / `drillStep` / `applyMutationAtBoundary` / `validateSubtree` | vfsl 零 diff | vfsl AGENTS L12 | 零改动（`admitsPath` 为 doc-runtime 只读镜像，§3.2） |
| keep-root 语义 | ROOT 零修改；合法 → ok；非法 → 400 | `hub-peer-deployment.md` L169 | 不变 |
| 公共 API | `src/index.ts` 导出集；public-surface guard | doc-runtime AGENTS L14 | 零新导出（本轮 grep 亲证：`UnionViewMismatchError` / `probeUnion` / `admitsPath` / `mergeUnionViews` / `navOrReject` 在 `index.ts` 零命中） |
| 术语 / 规范文档 | `CONTEXT.md` / `docs/vfsl/**` / `docs/integration/**` 零 diff | `docs/AGENTS.md` L13 | 零 diff（#27） |
| 仲裁出口 2/3 | 全拒 → 声明序首真 issue；全软拒 → 成员 0 | 裁决③ | 逐字不变（K1 零改动） |
| 持久化格式 / 诊断 record schema | 无 | ADR-0006/0011/0014 | 零变化 |

## 6. Evolution requirements

**无。** 本轮新增面（`probeUnion` / `admitsPath` / R-12 / R-13 / R-14）逐项核对：

- (a) 零 ADR / 零规范 diff 主张仍成立——R-6 的 hint 语义在 ADR-0007 条款 1「沿 live carrier 与 derived structure 导航」内（写意图本就是导航输入）；`admitsPath` 与 ADR-0003 L22「路径存在性任一成员出现即存在」同向；R-14 是把 HEAD 落错边的触达点移回 #237 §7.3 L222 既定边，分类表文本零变化。
- (b) **ADR-0007 不加修订注记**仍正确——0033/0034 注记先例均因触达面或校验语义的明文变化而加；本票的触达面变化（E204 收窄）是向 L222/L229 既定分类回归，不是新分类；R-6 的导航偏好不改变「边界种类 / 成本模型量级 / 闸门」。
- (c) `docs/AGENTS.md` L13 义务不触发——无规范文档的所述契约变化（#27）。
- (d) 被修订的只有 `wiki/raw/` 设计记录（非规范，裁决④授权）。

## 7. Hard conflicts

**无。**

## 8. Required actions

> iteration 0 RA1–RA7 逐条裁定 + 本轮新增 RA8–RA10。全部为「改设计文本 / 登记即可」；不要求 Owner 另行裁示、不要求新 ADR、不要求停。

### 8.1 iteration 0 RA 落实状态

| RA | 状态 | 核验位置 |
|---|---|---|
| RA1 验证门覆盖全部零 diff 集 | **已落实** | §13.3 门 6 L752 / E12 L707 / K8 L21 / DENY L675–684；命令在 HEAD 为空 |
| RA2 R-7 标记不可分离 | **已落实** | §10.4 L609 / §14.2 L777 / §7.9 L526 / §6 R5 行 L163 |
| RA3 登记 R-6 两极性 | **已落实**（裁定不加固、扩范围让渡 T1；两极性 + RA3 类 3 + 数组变体登记于 §7.6.4 / §10.2 R-8·R-11 / §10.5 / §13.1 E17；门 8 登记） | L439–459 / L592 / L595 / L614–627 / L712 / L754 |
| RA4 §6 出处校正 | **已落实** | §2.2 L75 / §6 R10 行 L164 |
| RA5 §7.9 措辞 | **已落实** | §7.9 L516 |
| RA6 陈旧 docblock | **已落实**（纳入 K6 回写 + E10 ③ 核对） | §2.1 L60 / §7.8 B L505 / §13.1 E10 |
| RA7 #237 L222 交叉引用 | **已落实**（R2.4 节加注记，不改 #237 文件） | §7.8 A 末行 L491 / §14.3 L784 / DENY L685 |

### 8.2 本轮 Required actions（RA 编号续接）

- **RA8（建议，非阻塞）— §10.2 R-14 行「同 HEAD」列补注。** 「仅提取修复后」列写「同 HEAD」，对 R-14 示例成立（单接受者，S5 输出与 HEAD 同）；但该行的核心价值在「含 R-6 后才出现 plan 放行 + 导航拒绝的显式边界」，建议在该列或裁决列加一句「含 R-6 后 `admitting === undefined` → R-7」（§7.6.2 (v) 已有，表行未体现）。不影响结论。
- **RA9（建议，非阻塞）— §7.6.2 引理 (iii) 的措辞「声明序可能先遇到其他『视角匹配且容许』成员——皆可下钻到声明该路径的节点；所选成员的终段构造节点差异归 R-8 / T1」。** 这句话是让渡族 (C) 的引理依据，措辞准确；建议补一句「中间步必可下钻（`admitsPath` 对该步为真 ⇒ 该成员声明下一分段），终段构造节点的载体差异不在本引理范围内」——使「引理保证合法基线不误拒」与「不保证载体正确」的边界在引理层就显式分开，避免实现轮误读。不影响结论。
- **RA10（必须，实现轮绑定）— R-14 / R-7 文案与 `probeUnion` 抛出点纪律。** (i) `UnionViewMismatchError` 仅在 `resolveNode` 最外层（设计 L401 / L404）抛出，`probeUnion` / `admitsPath` / `matchesView` 内**不得**出现任何 `throw new UnionViewMismatchError`（`resolve` 抛错是既有通道，原样透传）；(ii) 两处文案均**不含「非法」字样**（AH-2(a)/(c) 已锚）；(iii) `this.name = 'UnionViewMismatchError'` 覆写（m-8）落地；(iv) `navOrReject` 四处调用点（`:456/:520/:542/:549`）逐一改道，`prepareCommit:436/461` 死路径**不改道**（哨兵不可达；若逃逸仍 E204）。依据：#22 / #26；R-14 归位的正确性依赖「R-7 文案对合法基线为真」。
- **Owner 升级：不需要。** 无 hard-conflict、无 evolution-required、无待 override。SA1 对 RA3 的让渡裁定与票面 AC 相容；被让渡族不含本修复新引入的失败语义（#23）。

实现轮绑定约束 R1–R18 与不可越界项见 `wiki/raw/task_issue-482_relevant_decisions.md` §四 / §五（编号与本报告一致）。

## 9. Verdict（设计轮记录；当前 verdict 见 §I.10）

**`clear`**（设计轮 iteration 1）— 0 hard-conflict；0 evolution-required；28 个对照项（#1–#28，其中 #4′ / #8′ / #9′ 为 iteration 0 更新）中 implements-existing-decision 7 项（#2 / #5 / #6 / #7 / #13 / #15 / #22）、其余 no-conflict。iteration 0 RA1–RA7 全部落实；本轮新增面（`probeUnion` / `admitsPath` / R-12 / R-13 / R-14）逐项无冲突：导航语义在 ADR-0007 条款 1 内、不越出 ADR-0003 / 0033 / 0034 冻结面、R-14 归位而非新增 E204 边、审计表无未分类触达面、让渡族不含本修复新引入的失败语义。**可进入实现**，前提是 RA10 作为实现轮绑定（RA8 / RA9 为非阻塞建议）。

与 SA2 的关系：SA2 iteration 1 复审在本复查时尚未落盘（现有文件仍为 iteration 0 内容）；本报告对 SA2 M-1 / M-2 的引用仅取问题陈述（S-1 / S-2 / S-3），SA2 对 iteration 1 的 verdict 以其自身产物为准。SA8 的 `clear` 只裁决 ADR / 规范 / 架构边界相容性，不替代 SA2 的阻断。

## 10. requiresConflictRecheck（设计轮记录；已由 §I 闭合——当前值 `false`）

> **实现轮闭合注记**：下列待核对项 (a)–(i) 已在 §I 实现轮复查逐项核对并通过（(a)→§I.3(e)/§I.4；(b′)→§I.3(d)；(c′)→§I.2/I.3(h)；(d)→§I.3(a)；(e)→§I.3(h)；(f)→§I.3(h)；(g) 门 8 登记沿袭 Host、SA4 核对；(h)→§I.5；(i)→§I.5）。本节 `true` 为设计轮当时取值，不再是当前待办。

**`true`**（设计轮）。iteration 0 待核对项 (a)–(g) 中**设计层已闭环**的部分：(c) 零 diff 命令已扩为全集（设计层闭环；实现后仍需执行核对）；(b) 两极性已登记于设计 / T1 正文（设计层闭环；评论登记待门 8）；(a) 的「R-7 不可分离」已在 §10.4 落实（设计层闭环）。**仍需实现轮核对项**：

- (a) 失败语义：E204 触达集只收窄——`UnionViewMismatchError` 仅在 `resolveNode` 最外层两处抛出；mutation-local 四处 `navigateLive` 全部经 `navOrReject` 捕获；`prepareCommit` 死路径不改道；两树分歧（R-9 五处）仍 E204；`resolve` 抛错通道不变；R-7 / R-14 拒绝无稳定码、`path=[...plan.prefix]`、零 update、文案不含「非法」（RA10）；
- (b′) R-14 归位：AH-2(c) 绿（HEAD E204 → ok:false）；`admitsPath` / `probeUnion` 零 `discriminator` 读取、零 `derived.values` 读取（契约 F 组 + 代码审查）；
- (c′) 零 diff 可执行证据：`git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` 为空（实现后执行）；
- (d) `extract.ts` 仍零 `discriminator` 读取；契约 F 组绿；
- (e) 设计记录回写（R2.4）含「非方案 C」澄清且未触碰规范文档；E10 三条 grep 如实；
- (f) 版本恰 `0.3.1` 一行、`pnpm-lock.yaml` 零 diff；
- (g) T1（含 (A)–(E) 与 RA3 两极性 + (C) 新进入点）/ D4 让渡 / 跨仓 follow-ups 三项 issue 评论登记可查、T1 ticket 号回填（门 8，Host 登记；SA4 核对）；
- (h) 公共面零新导出：`index.ts` 零 diff；public-surface guard 逐导出不变；
- (i) fast path 闸门（`mutation-local.ts:305/404`）与 legacy S5/S6 零 diff；`planMutationBoundary` / `drillStep` 零 diff。
