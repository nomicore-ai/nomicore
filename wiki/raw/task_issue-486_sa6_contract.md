# Issue #486 — SA6 诊断与验收契约（bug / acceptance-contract，iteration 0）

> dispatch `sa-e851a4c3-9ef0-476e-8b31-972eeeb7337d`（role `mabf-sa6`，phase `acceptance-contract`，iteration 0）。
> Worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD
> `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`（== 权威 base：父 PR #485 head
> `spec/483-doc-runtime-payload-driven-union-build`；`a8c51f5` #482 交付在其祖先链上）。
> **未修改生产实现**；临时诊断 probe 已删除并留 sha256 证据（§16）；未 commit / push / 创建 PR /
> 调度其他 SA。契约/结论提交 `verdict: approve`（§15 仅列 SA1 必须裁决的实现/范围开放点，无阻塞）。
>
> 本文件只做诊断 + 验收契约 + 断言方法；**可执行测试代码是 SA3 的 TDD 交付物，本次不写**。

## 1. Task type and inputs

**Task type：bug。** 目标：证明 #483 登记的缺陷家族——doc-runtime union 穿越路径的 detached 构造节点由
**旧 live 视角 / 声明序首可构造成员**决定，而不是由 **S6 已算出的 proposed 边界值**（payload）决定——并在
当前 worktree HEAD 上把 (A)–(F) 六场景、其后嵌套写、`kind=target` / `set([])` 载体正确性、A-6 行为等价
矩阵扩容固化为可验收契约。

- **Host-owned 只读输入（已读）：** `wiki/raw/task_issue-486.md`（任务简报 + #486 正文）、
  `wiki/raw/task_issue-486_dispatch.md`（round-start facts：base 解析、零既有 #486 产物、
  pnpm 环境例外）。
- **Owner 裁决基线（权威，不得矛盾）：** `wiki/raw/task_issue-483_design_baseline.md` §1–§3
  （D1 值驱动原则；D2 `buildUnion` 首个按值合法成员 + parity 回落；D3 R-2 S7 目标位/终段字段/数组
  元素节点由 proposed 值驱动 + live 缺席短路 + 导航位 R-6/R-7 保持；D4 声明序 tie-break；D5 零 ADR
  修订；D6 文档回写）。
- **源报告/证据层：** GitHub issue #483 正文（`gh issue view 483` 实读；body 逐字为 (A)–(F)、RA3
  两极性、修法方向、绕开说明）。本票**不改动 #483 正文**（票面 AC 第 9 条 + 基线 §1 状态行）。
- **仓库内规范权威：** `docs/adr/0003-evaluator-derived-schema.md`（L22 any-of、L23 discriminator
  非契约缓存、L38 非方案 C）；`docs/adr/0007-logical-validation-and-yjs-runtime-bridge.md`（#237
  修订节条款 1/2/4(iii)/6/7——`set` 目标位旧值不读、phase-1 基线含 carrier topology、A-6 硬验收）；
  `docs/adr/0033-…` / `docs/adr/0034-…`（union 容器/数组目标永久 legacy 双轨）。
- **历史证据（非规范）：** `wiki/raw/task_doc-runtime-materialize-root_design.md` §4.3/§4.4（D5
  「首个成功成员胜」构造试验——D6 回写目标文本，见 OQ-7）、`wiki/raw/task_doc-runtime-extract-yjs-
  snapshot_design.md` §4.5.2（#482 交付的 union 提取并集；其 §4.4 是 ref 解析，**不是** D6 所指
  §4.4）、`wiki/raw/task_issue-482_design.md` §10.2 R-8/R-11/R-15、`wiki/raw/task_issue-482_sa6_
  contract.md`、`wiki/raw/task_issue-482_relevant_decisions.md`（R1–R18 残余约束）。
- **缺失输入（如实登记，不阻塞）：** #486 无 `_relevant_decisions.md` / `_conflict_report.md` /
  任何 SA8、SA1、SA2、SA3、SA4、SA7 产物（dispatch 已确认；本轮 round start 即 SA6 首派）；
  SA8 冲突门禁在流水线中排在 SA1 之后（§3）。按 skill 以任务简报、基线、源码、ADR、既有测试继续。

## 2. Owner comment mapping

- **Issue #486 comments = 0。** `gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate`
  于 round start 实读为 `[]`；本契约落盘前复读仍为 0（`--jq length` → `0`）。**故本票没有 Owner
  评论反馈需要映射**——不存在可映射的 Owner 输入。
- **Issue #483 comments = 0**（同法实读）——#483 只提供正文证据层，评论面无补充裁决。
- 因此本票的“Owner 输入”只有两处：① #486 正文 AC 九条（任务简报逐字收录）；② `task_issue-483_
  design_baseline.md` §1–§3 的 owner 裁决 D1–D6。两者冲突时以基线为准（基线是 owner 裁决）；
  **本契约未发现 #486 AC 与基线 D1–D6 的实质冲突**，仅 D6 的“设计记录 §4.4”文件指向存在歧义
  （OQ-7）与 D2 的 `buildUnion` 名称未覆盖 `rootEntries`（OQ-4），均登记给 SA1 裁决，不擅自偏离。

## 3. SA8 constraints（无 #486 SA8 产物时的绑定约束归档）

- 本 slug **无 SA8 conflict-gate 产物**（流水线 `SA6 → SA1 → [SA2 ∥ SA8] → SA3 → …`）。以下为
  SA6 识别出的、SA8/SA1 必须显式承认的绑定约束：
  1. **基线 D1–D6 为 owner 裁决，不得矛盾**；若 SA1 认为需修订，须先回父 PR #485 修改基线再实现
     （基线文首义务句）；SA6 不静默偏离。本契约不提出修订请求。
  2. **规范权威链：** ADR-0007 #237 条款 4(iii)（`set` 目标位旧值不读）是本票“恢复合规”，不是修
     ADR；条款 2（phase-1 基线含 carrier topology）解释缺陷后果；条款 6（A-6 28 场景硬验收）是扩容
     底座；ADR-0003 L22/L23/L38 要求成员选择不读 `discriminator`、any-of 语义不变、不做“字段并集
     超集”方案 C；ADR-0033/0034 明示 union 容器留 legacy 路径，本票不扩快 path。
  3. **#482 残余约束的继承与让渡（SA8 必须逐条确认）：**
     - 继承：R8 公共面零变化；R11 写槽映射零改动；R14 验证门如实记录 + 零 `it.fails`/skip/only；
       R15 R-7 文案只陈述导航事实；R17 抛出点归属（`UnionViewMismatchError` 只在 `resolveNode`
       最外层）；R18 哨兵子类形态。
     - **本票范围外的让渡：** #482 R9 的「**导航**不读 `derived.values`（两树正交）」在 #486 仅适用于
       导航位语义；#486 D2/D3 明示“值合法性用值树判定（vfsl validate 家族，`derived.values`）”⇒
       doc-runtime S7 **构造节点选择**与 `buildUnion` 允许消费值树（新增依赖由 D2/D3 显式授权）；
       **导航位**（非终段 union 穿越）仍保持 R-6/R-7 的结构树-only 语义（D3(c)），`vfsl` 仍要求
       零 diff（值树只读消费）。SA8 需把该让渡登记为“本票授权、非 #482 回归”。
     - **被本票基座扩展：** R12 的文档回写范围由 D6 扩展为“构造试验设计记录 §4.4 + `carrierMismatch
       Issue` D9① 注释”（SA1 需按 OQ-7 钉死文件与行）。
  4. **零新公共 API：** 票面 AC 第 9 条；`packages/doc-runtime/src/index.ts` 零 diff
     （`navigateLive` / `buildUnion` / `buildDetachedValue` 均 @internal、不进公共入口）。
  5. **零 ADR diff：** `docs/adr/**` 零 diff（D5）；若实现需要 ADR 修订，与本票 AC 冲突，须回 owner。
  6. **跨仓不在本票：** nomic-server HTTP 204/400 的跨仓 e2e 翻转与依赖链升级（基线 §5、#486
     「不在本票」），故“204”在本仓只作为 `{ok:true}` 的投影口径（§12.1）。

## 4. Environment and baseline（当前 HEAD 实测）

| 项 | 事实 | 证据 |
|---|---|---|
| worktree / branch / HEAD | `/home/wangjian/nomicore-fix-issue-486` / `mabf/issue-486` / `c3ea4977…` | `git rev-parse` |
| 权威 base | 父 PR #485 head = `c3ea497…`；`a8c51f5`（#482, 0.3.1）为祖先 | `git merge-base --is-ancestor a8c51f5 HEAD` |
| package 版本 | `@nomicore/doc-runtime` 0.3.1（#482 交付） | `packages/doc-runtime/package.json:3` |
| 消费方 pin | `namespace-runtime` / `namespace-registry` / `apps/yjs-server` 均 `workspace:*` | grep `@nomicore/doc-runtime` |
| pnpm 例外 | 系统 pnpm v11.28.5 与 `devEngines.packageManager=pnpm@10.28.2` 不符；所有 pnpm 调用均前置 `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`（仓外 pin wrapper） | 本报告全部测试命令 |
| 依赖安装 | `pnpm install --frozen-lockfile --prefer-offline` → 65 packages reused，lockfile 未变，node_modules 被 `.gitignore` 覆盖 | 安装输出；`git status` 干净 |
| 根 typecheck | `pnpm typecheck` → exit 0（15 个 tsc 项目全绿） | `/tmp/sa6-root-typecheck-base.log` |
| 根全量测试 | `pnpm test` → **495 files / 6084 tests passed，0 Type Errors，exit 0**（418.6s） | `/tmp/sa6-root-test-base.log` |
| doc-runtime 包（定向） | `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime` → **43 files / 955 tests passed**；另报 4 条 `Unhandled Source Error`（`ws-replication-issue421-edge-factory-api.test-d.ts:94/115/305/343` TypeCheckError） | 见下方噪声说明 |
| A-6 文件 | `issue-237-path-localized-validation-red.test.ts` → **55 tests passed**（A-6 `CASES` = 40 = 28 base + 12 #482，另有 A-1…A-5/A-7 15 条） | vitest 输出 |
| #482 锚文件 | `issue-482-union-boundary-audit-anchors.test.ts` → **14 tests passed** | vitest 输出 |
| issue-350/436/441 | 7 文件 → **96 tests passed**（12+10+4+8+17+18+27） | vitest 输出 |
| 测试纪律 grep | `packages/doc-runtime/test/` 的 `\b(it|describe|test)\.(fails|skip|only|todo)\(` → **0 命中** | grep 工具 |
| diff 卫生 | `git diff --check` exit 0；`git diff --name-only -- docs/adr` 空 | 命令输出 |

**噪声说明（base 事实，不是 #486 引入）：** 以目录过滤运行 doc-runtime 时，vitest 的全局
`typecheck.include` 也检查其它包的 `*.test-d.ts`，因此出现 4 条位于 `packages/ws-replication/test/`
的 `TypeCheckError`（`Unhandled Source Error`）。该文件本票零触碰、其最后提交早于 base；**同一 HEAD
的根 `pnpm test`（含 `--typecheck`）为 0 Type Errors / exit 0**。判定为 runner 过滤噪声，SA3 记录
“同命令 base 同 4 条、根门全绿”即可，不得把它算作 #486 的红或绿。另：#482 记录过的
“系统 pnpm v11 版本门 28 项失败”在 pin wrapper（10.28.2）下不复现——本报告 §4 表为本票唯一基线。

## 5. Positive reproduction — (A)–(F) 与后续写在当前 HEAD 的实测

**方法（临时 probe，已删）：** 一个只读 `.mts` probe 驱动公共接缝
（`parseVfsl`/`evaluate`/`materializeRoot`/`extractYjsSnapshot`/`applyValidatedMutation` +
`@nomicore/vfsl` 的 `planMutationBoundary`/`applyMutationAtBoundary`/`validateLogicalSnapshot`）与包内 @internal 只读接缝（`navigateLive`/`buildDetachedValue`/
`buildTopEntries`/`carrierOf`），逐场景记录：plan、oracle（完整 proposed ROOT
`validateLogicalSnapshot`）、`ok/issues`、read-back、目标位实际载体、update 计数、零写入字节等价。
probe 源码 sha256 `26785099d0e6…`，删除证据 §16。所有 seed 均先过 `extract + validateLogicalSnapshot`
基线合法性断言（fixture 无缺陷）。

**实测表（HEAD `c3ea497` / 0.3.1）：**（“载体”= 目标位实际 Yjs 载体；`updates` = Y.Doc update 事件数；
`zeroWrite` = `Y.encodeStateAsUpdate` 前后逐字节等）

| 用例 | fixture / seed / mutation（均合法基线、S6 按值通过） | #483「期望」列 | **当前 HEAD 实测** | 红断言类 |
|---|---|---|---|---|
| (A) | `Content = {kind:"b"; v?:YMap<{q}>} \| {kind:"a"; v?:string}`；`ROOT={content:Content}`；seed `{content:{kind:'a'}}`；`set content.v='hello'` | `ok:true`，`v='hello'`（成员 a 合法） | `ok:false`；issue `快照形状错位（ROOT.content.v）：期望 map 形普通对象，实际 string`，`path=['content','v']`；`updates=0`；`zeroWrite=true`；`v` 不存在 | 决策等价（oracle=true vs ok=false） |
| (B1) | `Content={kind:"x";v:string} \| {kind:"y";v:YMap<{q}>}`；`ROOT={a:{inner:Content}} \| {b:number}`；seed `{a:{inner:{kind:'x',v:'s'}}}`；`set a.inner={kind:'y',v:{q:1}}` | `ok:true` 且 `v` 为 **Y.Map**（成员 y） | `ok:true`、`updates=1`；read-back `{a:{inner:{kind:'y',v:{q:1}}}}`；**`a.inner.v` = plain object** | 载体拓扑（旧 A-6 两维均绿！） |
| (B2) | 紧接 (B1)：`set a.inner.v.q=2` | `ok:true`（204） | `ok:false`；issue `换根导航未找到「视角等于边界逻辑值且子树可容许剩余路径 ROOT.v.q」的联合成员——无法定位写入位，零写入；可改为对该边界整体 set（kind=target）`，`path=[]`；`updates=0`；`zeroWrite=true`（即 R-7 400；0.3.0 为 E204——#483 actual 列） | 决策等价（oracle=true vs ok=false） |
| (C1) | `M={kind:"b";w?:number} \| {kind:"b";v?:string} \| {kind:"b";v?:YMap<{q}>}`；`ROOT={content:M}`；seed `{content:{kind:'b'}}`；`set content.v={q:1}` | `ok:true` 且 `v` 为 **Y.Map**（值合法成员为第三个） | `ok:true`、`updates=1`；read-back `{content:{kind:'b',v:{q:1}}}`；**`content.v` = plain object** | 载体拓扑 |
| (C2) | 紧接 (C1)：`set content.v.q=2` | `ok:true`（204） | `ok:false`；同上 R-7 文案（hint `ROOT.v.q`），`path=['content']`；`updates=0`；`zeroWrite=true` | 决策等价 |
| (C2′) | 2 成员形态 `{kind:"b";v?:string} \| {kind:"b";v?:YMap<{q}>}`（#483 登记的预存在 R-11 家族）：同 (C1)/(C2) | 同 (C1)/(C2) | 与 (C1)/(C2) 逐字同：plain 提交 + R-7 400 | 同上（族证据，非新增场景） |
| (D-[]) | `ROOT={items:{x?:number}[] \| {y?:number}[]}`；seed `{items:[]}`；`array-insert ['items'] index 0 values [{y:2}]` | `ok:true`、终态 `[{y:2}]` | `ok:false`；issue `快照含结构树未声明字段 "y"——拒绝静默丢键`，`path=['items',0,'y']`；`updates=0`；`zeroWrite=true`；read-back `{items:[]}` | 决策等价 |
| (D-[{}]) | 同 schema；seed `{items:[{}]}`；同一 mutation | `ok:true`、终态 `[{y:2},{}]`（index 0 插入后原元素后移；#483 的“终态 `[{y:2}]`”是空 live 简写，断言以 oracle 镜像为准） | 与 (D-[]) 逐字同（含 issue/path）；read-back `{items:[{}]}` | 决策等价 |
| (E1) | `Content={kind:"x";v:string} \| {kind:"y";v:YMap<{q}>}`；`ROOT={content:Content}`；seed `{content:{kind:'x',v:'s'}}`；`set content={kind:'y',v:{q:1}}`（kind=target 整值替换） | 载体符合按值合法成员 y ⇒ `v` 为 **Y.Map** | `ok:true`、`updates=1`；read-back `{content:{kind:'y',v:{q:1}}}`；**`content.v` = plain object** | 载体拓扑 |
| (E2) | 同 (E1) schema/seed；`set [] = {content:{kind:'y',v:{q:1}}}`（legacy 全量重装） | 同上 ⇒ `v` 为 **Y.Map** | `ok:true`、`updates=1`；read-back 同 (E1)；**`content.v` = plain object**；`buildTopEntries` 惰性安装复验：`content=Y.Map`、`content.v=plain object` | 载体拓扑 |
| (E3, OQ) | `type ROOT = {content:{kind:"x";v:string}} \| {content:{kind:"y";v:YMap<{q}>}}`；seed `{content:{kind:'x',v:'s'}}`；`set [] = {content:{kind:'y',v:{q:1}}}`（**ROOT 自身是 union** → `rootEntries` 路径） | 同上 ⇒ `v` 为 **Y.Map**（若 D2 只覆盖 `buildUnion`，此形态仍错） | `ok:true`、`updates=1`；read-back 逻辑值正确；**`content.v` = plain object** | 载体拓扑（范围 OQ-4） |
| (F) | #483 契约 fixture：`Enrichment` 3 成员、`Content` 4 成员（image = `{kind:"image";mediaId:string;enrichment?:Enrichment}`）、`Message=YMap<{seq;content:Content}>`、`ROOT=YMap<{messages:Record<string,Message>}>`；seed `{messages:{m1:{seq:1,content:{kind:'image',mediaId:'x'}}}}`；`set messages.m1.content.enrichment={status:'done',at:1}` | `ok:true`、read-back 深等（含 enrichment）、**恰 1 update** | `ok:false`；issue `DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」`，`path=[]`；`updates=0`；`zeroWrite=true`；**非 fatal**（返回 `ok:false`，未抛 `DocRuntimeFatalError`）；`enrichment` 仍 absent | 决策等价 + 无 E205 + update 计数 |
| (F-bypass) | 同 (F) schema/seed；`set messages.m1.content={kind:'image',mediaId:'x',enrichment:{status:'done',at:1}}`（#483 登记的“绕开”） | 载体正确（`enrichment` = Y.Map） | **`ok:true`、`updates=1`；`enrichment` = Y.Map；`topology=ok`**（当前绿——零翻转锁） | 绿锁（G3） |
| (D4-a) | `U={kind:"a";v?:YMap<{q}>} \| {kind:"b";v?:unknown} \| {kind:"b";v?:YMap<{q}>}`；`ROOT={u:U}`；seed `{u:{kind:'b'}}`；`set u.v={q:1}` | D4：值合法成员 = 索引 1（`unknown`）与 2（YMap），取声明序首 ⇒ **plain object** | `ok:true`、`updates=1`；read-back `{u:{kind:'b',v:{q:1}}}`；**`u.v` = Y.Map**（旧视角首成员 a 的载体）；topology 失败 `['u','v']`：`plain/leaf position holds Y carrier (Y.Map)` | 载体拓扑 + D4 |
| (D4-b) | `U={kind:"a";v?:string} \| {kind:"b";v?:YMap<{q}>} \| {kind:"b";v?:unknown}`；同 seed/payload（仅声明序互换） | D4：值合法成员 = 索引 1（YMap）与 2（unknown），取声明序首 ⇒ **Y.Map** | `ok:true`、`updates=1`；read-back 逻辑值同；**`u.v` = plain object**（首成员 a 的载体）；topology 失败 `['u','v']`：`expected Y.Map carrier, actual plain object` | 载体拓扑 + D4 |

**同一缺陷族的补充观察（证据层，不是新增 AC）：**

- **极性 (i) 宽容构造 → 错误载体提交：** (B1)/(C1)/(E1)/(E2)/(E3)/(D4-a)/(D4-b) 全部 `ok:true`
  且 read-back 逻辑值正确；**旧 A-6 的两个既有维度（决策等价 + final snapshot ≡ proposed）对它们全绿**，
  只有“载体拓扑符合按值合法成员”这一新维度能观测到缺陷（§12.3）。这就是基线 §3 要求新增维度的原因。
- **极性 (ii) 严格构造 → F7 400 误拒：** (A)/(D) 为纯决策等价红（oracle 为 true、实现返回 false）。
- **live 缺席极性 → E205：** (F) 为合法写被“内部错误”拒绝；`delete content.enrichment` 不受影响
  （delete 不走目标位导航）——与 #483 逐字一致。
- **后续嵌套写是“错误载体的后果”，不是独立导航缺陷：** 在**同逻辑基线 + 手造正确载体**的 doc 上，
  (B2)/(C2) 在 HEAD 已是 `ok:true`（§9 CE3）；因此 AC 第 2 条的“204”必须按“先 (B1)/(C1) 成功写出
  正确载体，再嵌套写成功”的**链式**语义验收，不得把嵌套写本身当作独立的导航红灯。
- **契约 B1（整体 set 绕开）已锚：** #483 (F) 的整 content set 在 HEAD 已绿（G3）；但 (E) 证明
  “绕开路径自身”在同键异载体 union 上仍是坏的（`buildUnion` 源头），与基线 §1 重要推论一致。

## 6. Negative controls（相近负控/绿锁——修复不得越过它们）

方法同 §5；全部在**当前 HEAD** 实测。负控在“修复前红 / 修复后绿”的断言集之外独立成立，用于证明
目标断言不是空真、修复不会变成过度接受。

| 编号 | 用例 | 当前 HEAD 实测 | 修复后要求 |
|---|---|---|---|
| N1 | (A) fixture：`set content.v={q:1}`（proposed 对唯一值合法成员 a 非法） | `ok:false`；issue `联合成员 2/2：类型不匹配：期望 string，实际 object`，`path=['content','v']`；`updates=0`；`zeroWrite=true` | 保持 `ok:false` + 零写入 + 0 update（F7 不得被“修成”放行） |
| N2 | (C) fixture：`set content.v='hello'`（值合法成员 = `v?:string`，载体 lawful plain） | `ok:true`、`updates=1`、`content.v` = string | 保持 `ok:true` + plain（不得因新值驱动逻辑误判成 Y.Map/拒绝） |
| N3 | (D) fixture（两 seed）：`array-insert [{x:2}]`（元素对新视角成员合法） | `ok:true`、`updates=1`；read-back `[{x:2}]` / `[{x:2},{}]` | 保持 `ok:true` + 终态一致（旧视角成员被选时仍有正确结果） |
| N4 | (E1) fixture：`set content={kind:'z'}`（非法 payload） | `ok:false`、`updates=0`、`zeroWrite=true` | 保持领域拒绝（不得因 `buildUnion` 值驱动而漏检） |
| N5 | (F) fixture：`set …enrichment={status:'failed',at:1}`（缺必填 reason） | `ok:false`；issue `联合成员 2/4：联合成员 2/3：缺少必填字段 "reason"`，`path=[…,'enrichment','reason']`；`updates=0`；`zeroWrite=true`（S6 域拒绝，**不是 E205**） | 保持 `ok:false` + 零写入 + **不得**退化为 E205 或放行 |
| G1 | (B) 同逻辑基线 + **手造正确载体**（`inner.v` = `Y.Map{q:1}`），仅 `set a.inner.v.q=2` | `ok:true`、`updates=1`、read-back `…v:{q:2}`、`v` 仍 Y.Map | 保持绿（证明嵌套写不需要新导航语义；D3(c) 导航位语义不动） |
| G2 | (C) 同逻辑基线 + 手造正确载体（`content.v` = `Y.Map{q:1}`），仅 `set content.v.q=2` | `ok:true`、`updates=1`、read-back `{content:{kind:'b',v:{q:2}}}` | 保持绿 |
| G3 | (F-bypass) 整 content set（见 §5） | `ok:true`、`updates=1`、`enrichment` Y.Map、topology ok | 保持绿（AC 第 3 条“整体 set 绕开亦同”的零翻转锚） |

## 7. Stability, scale and timing

- **复现率：** 同一 probe 连续 3 次运行，输出文件 sha256 全部相同
  （`0f8ee300895839e818f04a4aaf765c878471866f7b2d307c1b3531e595a6b6d0`，153 行）；
  doc-runtime 写管线同步、无墙钟/网络/并发依赖 ⇒ 确定性复现，不记概率。
- **规模/时序：** 全部场景为 1–4 成员 schema、单键/单元素 payload；缺陷由**节点选择**决定，
  与文档规模、数组长度、调用时序无关；不涉及竞态、超时、GC 或通知延迟。修复不得改变成本模型
  （ADR-0007 条款 7：普通写 O(path depth + boundary size)），A-6 用例规模不放大。
- **环境稳定性：** 根 `pnpm test`（6084 用例）与根 `pnpm typecheck` 在 base 全绿；临时 probe
  不依赖服务/端口/时钟，无后台进程残留（§16）。

## 8. Root-cause chain per defect

> 记号沿用 #483：S3 plan、S4 live 导航、S5 边界提取、S6 proposed 按值校验、S7 换根导航 + detached
> 构造、S8 单事务安装、S9 写后边界核验。行号 = 当前 HEAD 交付树。

### 8.1 共同链条

| Step | Fact | Evidence | Confidence |
|---|---|---|---|
| 症状 | (A)/(D) 合法写 400 F7；(F) 合法写 E205；(B)/(C)/(E)/(D4) 合法写提交**错误载体**（逻辑值正确）；(B)/(C) 其后嵌套写 400(R-7)/0.3.0 为 E204 | §5 全表；#483 (A)–(F) | 高（动态 3/3 复现） |
| 触发条件 | 写入路径穿越 union（成员字段整值 set / union 数组元素 insert / union 值目标位整值 set / `set([])` 全量 / 成员内 absent optional union 字段 set）；且存在“同键异载体”或“多成员对同一 payload 结构均可构造”的成员组合 | §5；probe plan 输出（`kind=union/array/target`） | 高 |
| 直接故障点 1（S7 终段/元素/目标位节点取自旧视角） | `navigateLive` 末步 `resolveNode(node, live, logical, resolve)` **不传 hint**（`mutation.ts:552`）：union 位按 `matchesView`（旧 live + 旧 logical）取声明序首个视角匹配成员；S7 用该成员的节点 `buildDetachedValue`（`mutation-local.ts:582` set 分支、`:560` union array 分支、`:496` array legacy 分支）。中间步的 R-6 `admitsPath` 偏好（`:529` 传 `path.slice(i)`）只服务导航定位，不决定构造 | §9 CE1/CE2；#483 管线表 | 高（控制变量：同 payload 用值合法成员节点构造即得期望结果） |
| 直接故障点 2（`buildUnion` 首个结构可构造成员胜） | `detached-build.ts:140-155`：对成员按声明序做**纯结构**试构造，首个成功即返回；leaf/plain 对任意 JSON 宽容（`copyJsonDomain`），无值合法性判定 ⇒ 值非法但结构可构造的先序成员胜。调用面：`buildDetachedValue`（`:86`）→ `buildValue` case union（`:129`）→ `buildUnion`、`buildTopEntries`/`rootEntries`→`mapEntries`（`set([])`） | §9 CE2；probe：`buildDetachedValue(Content union, payload)` 的 `v=plain object`，而同 payload 用值合法成员 y 构造得 `v=Y.Map` | 高 |
| 直接故障点 3（live 缺席不短路 + `undefined` 载体判定不可达态） | 目标位 `live===undefined` 时仍进入视角匹配：`carrierCompatible(map, undefined)===true`（`mutation.ts:683-692` 的 `live===undefined ||` 放行）→ `walk(member, undefined)` → `mismatch` → `carrierMismatchIssue`（`extract.ts:436-442`）→ `carrierOf(undefined)===null`（`carrier.ts:37`）→ **非哨兵 `Error`** → `navOrReject` 只捕获 `UnionViewMismatchError` → `prepareMutation` catch → E205 `ok:false` | §5 (F)；probe：`parent-position declared field node` 直接 `buildDetachedValue` = `Y.Map{status,at}`（说明只差 live 缺席短路） | 高 |
| 最深根因 | **D1 值驱动原则缺口：** detached 构造节点由旧 live 视角 / 声明序首可构造决定，而非由 S6 已算出的 proposed 边界值决定；即 ADR-0007 #237 条款 4(iii)「set 目标位旧值不被读取——set 是整值替换」在 S7 与 `buildUnion` 两处未兑现 | ADR-0007 L98–107；基线 §1/§2 | 高 |
| 放大因素 | ① S9 边界核验与 A-6 旧维度只比较**逻辑值**（逻辑值正确、载体错误的状态被 committed，`keep-root` 通过）；#482 的 union 提取并集对“同键异载体”成员的投影同样宽容（错误载体可被读回/再提取），使错误状态在系统内“合法化”；② 这些状态违反 ADR-0007 条款 2 的 phase-1 前置（carrier topology 合法），后续写因此落入 R-7/E204——缺陷从“一次写错载体”放大为“后续合法写被拒”；③ S7 成本模型使节点选择只在导航处做，没有第二道值树裁决 | §9 CE4/CE3；ADR-0007 L83–91、L109–114 | 高 |

### 8.2 各用例 → 缺陷构件归属（SA1 最小修复面核对表）

| 用例 | D2 `buildUnion` 值驱动 | D3(a) S7 终段/元素/目标位 proposed 驱动 | D3(b) live 缺席短路 | 备注 |
|---|---|---|---|---|
| (A) | —（终段是 leaf 字段，不走 union 构造） | **必需**：终段字段 `v` 的节点应取值合法成员 a 的 `v`（leaf），当前取 member b 的 `v`（YMap） | — | 典型 F7 |
| (B1) | **必需**：终段目标节点应为值合法外层成员的字段节点（Content union），交 `buildUnion` 选 y | **必需**：终段（`a.inner`）节点当前取旧视角成员 x | — | probe 复验两者叠加 |
| (B2) | —（正确载体后嵌套写已绿） | —（G1 绿锁） | — | 链式验收 |
| (C1) | —（终段字段 `v` 的节点是 YMap，不经 union 构造） | **必需**：终段字段 `v` 当前取首个**容许**成员（`v?:string` leaf），应取值合法成员（第三个 `v?:YMap`） | — | R-6 只定位、不决定终段 |
| (C2) | — | —（G2 绿锁） | — | 链式验收 |
| (D) | —（元素节点直接构造） | **必需**：数组元素节点当前取首个视角匹配数组成员 `{x?}`，应取值合法成员 `{y?}` 的元素 | — | plan kind=array legacy |
| (E1) | **必需**：`kind=target` → `descendStructureNode` 得 Content union → `buildUnion` | —（target 分支不读旧值） | — | 绕过路径自身修复 |
| (E2) | **必需**：`set([])` → `buildTopEntries` → `mapEntries` → `buildUnion` | — | — | 同上 |
| (E3) | **待裁决**：`rootEntries` 的首个成功成员循环（非 `buildUnion`） | — | — | OQ-4 |
| (F) | —（父位字段节点为 Enrichment union，`buildUnion` 在合法 payload 下已能取 done） | —（父位导航是导航语义，且当前 live 视角与值合法一致） | **必需**：目标位 `live===undefined` 时不得进入视角匹配 | E205 |
| (D4-a/b) | —（终段字段 `v` 的节点直接构造） | **必需**：终段节点应取“声明序首个**值合法**成员”的字段节点；当前取首个视角匹配但值非法的成员 | — | D4 tie-break |

### 8.3 缺陷为何“预存在且与 #482 根因无关”

- #482 修 S5 提取（`walkUnion` 并集），本票修 S7 构造节点选择与 `buildUnion` 成员选择；两者无代码重叠。
- #482 R-6 `admitsPath` 把 (C) 从 0.3.0 的 E204 零写入变成**错误载体提交**（新可观察入口，R16），并把
  (B)/(C) 嵌套写从 E204 变成 R-7 400——但这只是**分类/入口**变化，D1 缺口本身在 0.3.0 已存在
  （(B) 首个写、2 成员 (C2′)、(E) 在 0.3.0 同款）。本票**不含** R-6/R-7/R-12–R-14 语义变更（基线 §1/§5）。

## 9. Causal experiments（控制变量 / 反证）

| 编号 | 实验 | 观察 | 结论 |
|---|---|---|---|
| CE1 | 对每个失败/错误载体用例，用 `validateSubtree` 语义（经公共 `applyMutationAtBoundary` 合成边界 set）逐成员判定“按值合法成员集合” | (A) 合法成员 = {1}（a）；(B) = {1}（y）；(C) = {2}（第三成员）；(D) = {1}（{y?}[]）；(F) Enrichment = {0}（done）；(D4-a/b) = {1,2}（两个合法成员，声明序取首） | 故障用例都存在**明确的值合法成员**，即“正确构造节点”唯一（D4 场景由 D4 规则收敛）；失败不是“无解” |
| CE2 | 控制变量 = **只换构造节点**：对同一 schema/payload 分别 `buildDetachedValue(当前选中的节点)` 与 `buildDetachedValue(值合法成员的节点)` | (A) 当前 b.v(YMap) → F7 issue；值合法 a.v(leaf) → `'hello'`；(B) 当前 `buildUnion` → `Y.Map{kind,v=plain}`，值合法 y 成员 → `Y.Map{kind,v=Y.Map}`；(C) 当前 member1.v leaf → plain，值合法 member3.v → `Y.Map`；(D) 当前 {x?} 元素 → F7，合法 {y?} 元素 → `Y.Map{y:number}`；(E1/E2) `buildUnion` → `v=plain`，合法 y 成员 → `v=Y.Map`；(F) 父位字段（Enrichment union）直接构造 → `Y.Map{status,at}` | 目标断言对“节点选择”敏感；旧实现的失败/错载体**完全由节点选择差异造成**，不是 payload/环境/fixture 缺陷 |
| CE3 | 控制变量 = **只换载体**：手造与 (B1)/(C1) 后状态**逻辑值相同**但载体正确（`v=Y.Map{q:1}`）的 doc，跑同一嵌套写 | (B) `set a.inner.v.q=2` → `ok:true`、1 update、`v` 仍 Y.Map；(C) 同 | 嵌套写的 400 由“错误载体”造成，而非独立导航缺陷；AC 第 2 条按链式语义验收（G1/G2） |
| CE4 | 断言敏感性：对错误载体 post-state 跑 §12.3 的 carrier-topology 断言 | (B) 失败 `['a','inner','v'] expected Y.Map, actual plain object`；(C) `['content','v']` 同；(E1/E2) `['content','v']` 同；(D4-a) `plain/leaf position holds Y carrier (Y.Map)`；(D4-b) `expected Y.Map, actual plain object`；而旧 A-6 两维（决策等价 + snapshot ≡ proposed）对同一 post-state 全绿 | 旧维度对极性 (i) 全盲；新维度是**必需**且**敏感**的 |
| CE5 | 负控反向证明：非法 payload 仍被 S6 拒绝（N1/N4/N5），合法 leaf 仍 plain（N2），旧视角合法元素仍成功（N3） | 全为 `ok:false` 零写入 / `ok:true` 期望载体 | 契约不是“一律接受”或“源码字符串断言”，而是行为断言 |
| CE6 | 反证/排除“E205 是外部环境”：直接用公共入口复现 (F)；同 payload 不经 absent-live（F-bypass 整体 set）成功 | E205 文案与 #483 逐字一致、零写入、非 fatal；绕开路径 1 update、载体 Y.Map | E205 是 D3(b) 缺口，不是 probe/环境/提取问题 |
| CE7 | D4 声明序敏感性：同一 payload、仅交换两值合法成员的声明序（D4-a vs D4-b） | 当前两次结果载体相反（Y.Map vs plain），与 D4 期望也相反；topology 断言分别以相反形态失败 | D4 tie-break 可观测、可判；不是逻辑值或环境差异 |
| CE8 | A-6 新维度零翻转原型（代表性既有用例 10 条：叶子 set、union 字段 set、union 整体替换、Record set、嵌套 ref、#482 dims.radius、#482 Record\|封闭 union、#482 union 数组、AH-1、AH-5） | 每条：apply `ok:true`、1 update；topology(before)/(after) 均 `ok:true` | 新维度在既有成功面上不伪报（zero-flip 风险低；全量仍需 SA3 在 40 `CASES` 上跑，见 §12.3/§15） |

## 10. Impact surface

### 10.1 doc-runtime 模块与接缝（当前 HEAD 行号；SA3 预期改动面）

| 模块 | 接缝 | 现状职责 | #486 预期 |
|---|---|---|---|
| `mutation.ts` | `navigateLive` `:514-553`（中间步 `:529` 传 hint；末步 `:552` 不传 hint） | 换根导航；末步 union 解析 = 旧视角首个匹配成员 | **不改导航位语义**；为 D3(a) 提供“按 proposed 取构造节点”的路径（新增包内 helper 或可选参数，SA1 定，OQ-2） |
| `mutation.ts` | `matchesView` `:568-577`、`carrierCompatible` `:683-692`（`live===undefined ||` 放行）、`carrierMismatchIssue` `extract.ts:436-442` + `carrierOf` `carrier.ts:37` | 视角匹配 / 载体判定；undefined 落“不可达态” throw | 由 D3(b) 短路使该路径对目标位不可达；`undefined` 放行句与 D9① 注释需修正（D6） |
| `mutation.ts` | `probeUnion` `:610-633`、`resolveNode` `:639-659`、`childNodeOf` `:694-709` | R-6/R-7/R-12/R-13 导航探测；`UnionViewMismatchError` 仅最外层抛 | 导航位保持；**终段/元素/目标位节点选择不再经旧视角**；E204 抛出点不新增（#482 R5/R17 继承） |
| `mutation-local.ts` | `case 'union'`：`parentNav :571`、`targetNav :579`、`buildDetachedValue(targetStep.node) :582`、union-array 元素 `:560` | S7 的 set/array 构造节点取自导航 | D3(a)：终段字段/数组元素节点改用 **S6 的 `applied.proposedBoundary` + `plan.node`（值树）** 选值合法成员；导航仍用于定位父位/写入位 |
| `mutation-local.ts` | `case 'array'` legacy：`:482` `navigateLive(..., [])` 终点解析、`:486` `resolvedTarget.node`、`:496` 元素构造 | union 数组目标的元素节点取自旧视角 | D3(a)：元素节点改由值合法成员确定 |
| `mutation-local.ts` | `case 'target'`：`:290` `descendStructureNode` + `:291` `buildDetachedValue` | 整值替换目标位构造（不读旧值） | D2：目标位为 union 时 `buildUnion` 需值驱动；节点来源可继续 `descendStructureNode`（+ 对应值节点，OQ-2） |
| `detached-build.ts` | `buildUnion` `:140-155`（"首个构造成功者胜"）、`buildValue` union 分支 `:129`、`buildDetachedValue` `:86` | union 成员按声明序结构试构造 | D2：改为“声明序首个按值合法成员”；无合法成员 → 首个可构造 + parity 锚（防御分支，不可达于合法基线）；discriminator 零读取 |
| `detached-build.ts` | `buildTopEntries` `:44`、`rootEntries` `:65-84`（ROOT union 的“首个成功成员胜”循环）、`mapEntries` `:156-184` | `set([])` / materialize / scratch 共用的 ② 构造 | `set([])` 的同键异载体 union 经 `mapEntries → buildUnion` 修复；**ROOT 自身为 union 时走 `rootEntries`——是否同规（OQ-4）** |
| `extract.ts` | `carrierMismatchIssue` `:436-442`（D9① 注释“undefined 被 D4 先行拦截”） | 文档/注释 | D6：注释修正（undefined 对换根导航终点可达，由 D3(b) 短路而非 D4 拦截）；行为不变（`#482` R2.4 后提取并集零 diff） |
| `carrier.ts` | `carrierOf` `:37` 注释（`undefined（D4 先行拦截）`） | 注释 | 与 D6 同步修正（若 D6 覆盖；OQ-7） |

### 10.2 公共表面（零变化）

`packages/doc-runtime/src/index.ts` 零 diff；`applyValidatedMutation` / `MutationEnvelope` /
`ApplyValidatedMutationResult` / `extractYjsSnapshot` / `materializeRoot` /
`readLogicalValueAtPath` / `DocRuntimeFatalError` 形状与导出面不变；`UnionViewMismatchError`、
`navigateLive`、`buildUnion`、`buildDetachedValue`、`buildTopEntries` 均保持包内 @internal（不经
`index.ts` 导出）。`public-surface-guard.test.ts` / `public-surface-type-guard.test-d.ts` 零改动且全绿。

### 10.3 下游消费面（代码零改动，仅版本语义）

`namespace-runtime`（`write.ts` 消费 `applyValidatedMutation`，`!ok` 透传领域 issues、`DocRuntimeFatalError`
透传 committed/phase）、`namespace-registry`、`apps/yjs-server` 均 `workspace:*` 引用；`packages/
namespace-runtime/**`、`namespace-registry`、`apps/**` 预期零 diff。成功面仅从“错误载体/拒绝”变为
`{ok:true}`；失败面新分类不得新增稳定码（E205 目标位用例消失，不得改为 E204）。

### 10.4 共享构造器的连带面（零翻转义务）

`buildTopEntries`/`buildDetachedValue` 同时被 `materializeRoot`（create/SCHEMA write）、
`replaceRootContent`、`install-verify` scratch 构造复用。若 D2 改 `buildUnion`，这些路径在“同键异载体
union”输入上的载体将变为值驱动（与 D1 一致），属**可观察行为变化**：`materialize-root*.test.ts`、
`create-initial-document.test.ts`、`replace-root-content.test.ts`、install-verify 相关套件必须在
根门全绿（当前 base：6084/6084）。SA1 需在设计中登记该连带面与覆盖证据（OQ-8）。

## 11. Ruled-out hypotheses

| # | 被排除假设 | 证据 |
|---|---|---|
| H1 | 环境/依赖/pnpm/patch 噪声导致失败 | 根 `pnpm typecheck`/`pnpm test`（pinned 10.28.2）base 全绿；定向 vitest base 全绿；3/3 probe 确定性；失败均为语义化领域结果 |
| H2 | seed / fixture 非法（非法基线导致失败） | 每个 seed 先过 `extractYjsSnapshot` + `validateLogicalSnapshot`；oracle（完整 proposed ROOT 校验）对正例全部 `ok:true` |
| H3 | S6 按值校验误拒（校验层缺陷） | 失败 issue 均为 S7 形态：F7 `快照形状错位`/`快照含结构树未声明字段`、R-7 导航文案、E205 内部异常；正例 oracle 为 true 而实现 false，说明 S6 之后才出错 |
| H4 | #482 提取并集回归 | seed 提取/校验全绿；错误发生在 S7；提取并集是 #482 的 `walkUnion`，与 `buildUnion`/`navigateLive` 无代码交叉；`extract.ts` 预期零行为 diff（仅注释） |
| H5 | 判别式缓存/值读取导致 | `buildUnion`/`matchesView`/`admitsPath` 均不读 `node.discriminator`（源码只读结构树 + live）；D2 要求保持零读取；本票场景不依赖判别式 |
| H6 | E205 是 probe 或 fatal 分类问题 | 公共入口 `applyValidatedMutation` 直接复现；文案与 #483 逐字一致；返回 `ok:false` 非抛错、非 fatal；`delete` 同字段不受影响 |
| H7 | 嵌套写（B2/C2）需要新的导航语义 | 手造正确载体后 HEAD 已 `ok:true`（G1/G2）；D3(c) 明确导航位语义保持 #482 R-6/R-7 |
| H8 | 需要改 ADR/vfsl/公共 API 才能修 | 基线 D5 零 ADR；值合法性可经 `derived.values` + vfsl 公共服务（`validateSubtree` 语义经 `applyMutationAtBoundary` 可得）实现；公共入口/类型无需变更 |
| H9 | (C) 是 #482 预存在且本票不应登记新入口 | #483/R16 明确：≥3 成员形态 0.3.0 为 E204，R-6 后转为错误载体提交（本票新进入点）；2 成员形态（C2′）才是预存在 R-11 家族；两者都属本票修复面 |
| H10 | `set([])`/`kind=target` 绕开路径总是正确 | (E1)/(E2)/(E3) 实测错载体；只有 (F-bypass) 因成员结构可判别而绿。基线 §1 重要推论成立 |
| H11 | “204”可直接在 doc-runtime 断言 | 本仓无 HTTP 状态映射；doc-runtime 可观察面是 `{ok:true}` + update 事件 + read-back；“204” 是 nomic-server 跨仓投影（不在本票） |

## 12. Acceptance contract（可执行规格；执行体由 SA3 落地）

### 12.1 契约纪律与运行入口

- **断言纪律（#486 AC 第 9 条，沿用 #482）：** 只用外部行为断言（`applyValidatedMutation` 返回值、
  read-back、`extractYjsSnapshot`、update 计数、`Y.encodeStateAsUpdate` 字节等价、公共 Yjs 载体类型）；
  **零源码 grep/字符串断言**；**零 mock 被测对象**；零新公共 API；`skip/only/todo/it.fails` 零使用；
  不以 env override / fallback / 吞错软化断言。
- **“204”的仓内口径：** doc-runtime 成功 = `{ok:true}` + 恰 1 次 update 事件 + 单事务 + read-back ≡
  proposed；领域失败 = `{ok:false, issues}` + 0 update + 零写入；E204 fatal = 抛 `DocRuntimeFatalError`。
  契约测试断言仓内口径；“HTTP 204 / R-7 400 / E204 503”的端到端映射属 nomic-server 跨仓 e2e（不在本票）。
- **运行命令（所有 pnpm 均前置 pin wrapper）：**
  - 定向契约：`NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime/test/<新契约文件>.test.ts`
  - A-6 矩阵：`NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`
  - doc-runtime 包：`NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime`
  - 零翻转套件：A-6 文件 + `issue-482-union-boundary-audit-anchors.test.ts` + `issue-350-*`（3 文件）+
    `issue-436-*`（contract/control）+ `issue-441-*`（contract/control）
  - 根门：`PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH pnpm typecheck`；`PATH=… pnpm test`；`git diff --check`；
    `grep -rnE "\b(it|describe|test)\.(fails|skip|only|todo)\(" packages/doc-runtime/test/` 空。
- **测试路径（建议/契约锚，SA3 可微调但必须在 vitest `include` 覆盖内）：**
  - 契约主体：`packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts`（新文件，
    路由/黑盒面；可再拆 fixture 文件）；
  - A-6 扩容：`packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`（既有文件，
    追加 `CASES` 与 carrier-topology 维度，不改既有 40 条语义）。

### 12.2 场景规格（每条 ≥1 用例；K = 故障/能力面，N = 负控，G = 绿锁）

**通用前置：** 每个用例先断言 seed 合法（`extractYjsSnapshot` ok + `validateLogicalSnapshot` ok +
`validateLogicalSnapshot(proposed)` = oracle 期望）；成功面断言恰 1 update、单事务、read-back ≡
mirrored proposed、carrier topology（§12.3）；失败面断言 `ok:false`、0 update、`Y.encodeStateAsUpdate`
逐字节不变。

| ID | 场景（fixture/seed/mutation 见 §5 同名行） | 修复后必须成立的可观察断言 | HEAD 现状（红/绿） |
|---|---|---|---|
| K1 | (A) | `ok:true`；`content` 的 `v` 键存在且 `v==='hello'`（plain string）；read-back `{content:{kind:'a',v:'hello'}}`；topology 通过（成员 a，v 为 leaf） | 红（F7 400） |
| K2 | (B1) | `ok:true`；`a.inner.v` **`instanceof Y.Map`**；read-back `{a:{inner:{kind:'y',v:{q:1}}}}`；topology 通过（Content 成员 y） | 红（plain 载体） |
| K3 | (B2) | 在 K2 成功后同 doc：`set a.inner.v.q=2` → `ok:true`、1 update、read-back `{a:{inner:{kind:'y',v:{q:2}}}}`、`v` 仍 Y.Map | 红（R-7 400；0.3.0 E204） |
| K4 | (C1) | `ok:true`；`content.v` **`instanceof Y.Map`**；read-back `{content:{kind:'b',v:{q:1}}}`；topology 通过（第三个成员/索引 2） | 红（plain 载体） |
| K5 | (C2) | 在 K4 成功后同 doc：`set content.v.q=2` → `ok:true`、1 update、read-back `{content:{kind:'b',v:{q:2}}}`、`v` 仍 Y.Map | 红（R-7 400；0.3.0 E204） |
| K6 | (D) live `[]` | `ok:true`；`items` 仍 Y.Array；`items[0]` 是 Y.Map 且逻辑 `{y:2}`；read-back `{items:[{y:2}]}`；topology 通过（`{y?}[]`） | 红（F7 400） |
| K7 | (D) live `[{}]` | `ok:true`；`items` 仍 Y.Array；`items[0]` 是 Y.Map 且逻辑 `{y:2}`；read-back `[{y:2},{}]`（index 0 insert 后原元素后移，与 A-6 oracle 镜像一致；不得断言成 `[{y:2}]`）；topology 通过 | 红（F7 400） |
| K8 | (E1) kind=target | `ok:true`；`content.v` **`instanceof Y.Map`**；read-back 深等 `{content:{kind:'y',v:{q:1}}}`；topology 通过（成员 y） | 红（plain 载体） |
| K9 | (E2) `set([])` | 同 K8（1 update；topology 通过） | 红（plain 载体） |
| K10 | (F)（#483 契约 fixture） | `ok:true`；**恰 1 update**；read-back 深等 `{messages:{m1:{seq:1,content:{kind:'image',mediaId:'x',enrichment:{status:'done',at:1}}}}}`；`enrichment` `instanceof Y.Map`；topology 通过；**不得**出现 `DOCRT-E205`，不得 fatal | 红（E205 零写入） |
| K11 | (D4-a) | `ok:true`；`u.v` 是 **plain object**（D4：声明序首个值合法成员 `v?:unknown`）；topology 通过（该成员 leaf） | 红（Y.Map） |
| K12 | (D4-b) | `ok:true`；`u.v` **`instanceof Y.Map`**（D4：声明序首个值合法成员 `v?:YMap`）；topology 通过 | 红（plain） |
| K13 | (F-bypass) 整 content set | `ok:true`；1 update；`enrichment` Y.Map；read-back 深等；topology 通过 | 绿（零翻转锁） |
| N1 | (A) 非法 payload | `ok:false`；0 update；零写入 | 绿 |
| N2 | (C) leaf payload `'hello'` | `ok:true`；1 update；`content.v==='hello'`（plain string） | 绿 |
| N3 | (D) `[{x:2}]`（两 seed） | `ok:true`；1 update；read-back 与 oracle 一致 | 绿 |
| N4 | (E1) `{kind:'z'}` | `ok:false`；0 update；零写入 | 绿 |
| N5 | (F) `{status:'failed',at:1}`（缺 reason） | `ok:false`；0 update；零写入；**不是 E205** | 绿 |
| G1 | (B) 正确载体基线 + 嵌套写 | `ok:true`；1 update；`v` 仍 Y.Map | 绿 |
| G2 | (C) 正确载体基线 + 嵌套写 | `ok:true`；1 update；read-back 深等 | 绿 |
| G3 | F-bypass | 同 K13 | 绿 |

> K11/K12 的 payload 与 seed 必须成对实现（`{u:{kind:'b'}}` seed、`set u.v={q:1}`）；若 seed/ payload
> 误配（如 kind:'a'），S6 会先行拒绝而测不到 D4（本报告 probe 早期即因此失败一次——见 §15 OQ-9 备注）。

**D2 parity 锚（P1/P2）附加断言：**

- **P1（parity 正向）：** 对 A-6 每个**成功**用例，§12.3 的 topology 断言在访问每个 union 时都必须
  找到 ≥1 个“值合法成员”（`applyMutationAtBoundary` 合成边界 set 判定）；断言方式 = helper 内部
  `expect(legalCount).toBeGreaterThan(0)`，失败消息带 D2 parity 语义。即“完整 proposed ROOT 校验
  通过 ⇒ 构造侧必有按值合法成员”。
- **P2（parity 反向/防御分支不可达）：** 不得用测试强行进入“无值合法成员 → 首可构造回落”分支
  （合法基线上不可达；用内部函数/私有 seam 制造输入违反“零 mock 被测对象”）。仅要求：失败面
  （oracle=false）由 S6 拒绝（N1/N4/N5），不得到达 `buildUnion`（外部可观察证据：issue 属值域、
  `path` 指向 payload 字段、0 update）。

### 12.3 A-6 行为等价矩阵扩容（维度方法 + 场景清单）

**维度 1（保持，零翻转）：** 对既有 40 条 `CASES`（28 base + 12 #482）逐条保持现行断言：
增量判定 ≡ 完整 proposed ROOT 全量校验；成功 = 恰 1 update + after snapshot ≡ mirrored proposed；
失败 = 0 update + 字节零写入。既有 15 条 A-1…A-5/A-7、`issue-482-union-boundary-audit-anchors`
（AH-1…AH-5 共 14）、`issue-350/436/441`（96）、doc-runtime 全包（955）与根门（6084）零翻转。

**维度 2（新增：成功面“载体拓扑符合按值合法成员”）：** 对每个**成功**用例追加
`expectCarrierTopology(derived, doc, proposed)`。断言方法（SA6 定义，SA3 实现；只消费公共 seam 与
`DerivedSchema` 公共数据，**零源码读取、零内部函数 mock、零 discriminator 读取**）：

1. **输入：** `derived`（fixture）、`doc`（写后 live）、`proposed`（A-6 oracle 的完整 proposed JSON）。
2. **双树伴走：** 从 `derived.structure`（root 节点，carrier 事实）+ `derived.values['ROOT']`
   （ValueSchema，值合法性事实）+ `proposed` + `doc.getMap('ROOT')` 同步递归，路径 = 绝对段数组。
   规则：
   - `ref`：结构侧沿 `derived.aliases[name]` 解（公共 DerivedSchema 数据；合法派生物由 E106 保证
     无环，无需引入 doc-runtime 内部 resolver），值侧沿 `derived.values[name]` 解；
   - `optional`：值侧解包（字段缺席由 proposed/现值自然处理）；
   - `union`：结构成员与值成员按**声明序索引对齐**（同一 IR 派生，顺序一致；AH-4 的 ref 成员两侧
     同索引；两侧成员数不等 = 派生物缺陷信号，helper 直接失败）。按声明序找**首个**满足
     `valueLegal(valueMember_i, proposedSub)` 的成员；断言存在
     （P1，D2 parity）；递归该成员。`valueLegal` 的**唯一实现口径**：
     `applyMutationAtBoundary(derived, { prefix: [], relPath: [], node: valueMember_i, kind: 'union' },
     undefined, { op: 'set', value: proposedSub }).ok`（公共 vfsl 接缝；语义 = 对成员值 schema 的
     `validateSubtree` 判定；零新 API、零内部 import）。**不得**读 `node.discriminator`。值侧为
     `enum` 而结构侧为 union（全字面量联合折叠）时：断言 `valueLegal(enum, proposedSub)` 后取结构
     声明序首成员（全为 leaf，载体族相同）；
   - `map`：live 必须 `instanceof Y.Map`；遍历 live keys：每个键必须能由所选成员的封闭字段（按名）
     或 Record `<key>` 槽声明（结构侧与值侧同时命中；值侧 `<key>` 槽以 `fields[0].name === '<key>'`
     识别，不依赖 `keyPattern` 是否携带），递归 `proposedSub[key]` 与 live 子值；
   - `array`：live 必须 `instanceof Y.Array`；逐下标以 `element` 结构/值节点递归 `proposedSub[i]`；
   - `xml-fragment`：live 必须 `instanceof Y.XmlFragment`；
   - `leaf` / `plain`：该位置 live 的整个 JSON 子树**不得含任何 `Y.AbstractType`**（plain 侧）；
     `plain` 结构节点即 YPlainArray 纯值子树，不再细分；
   - 失败消息必须带绝对路径 + “期望载体族 / 实际载体族”（便于红证据定位）。
3. **适用范围：** 仅成功面（`r.ok:true`）与合法基线；A-6 `CASES` 的 40 条既有用例全部已在
   §9 CE8 原型（10 条代表用例）验证 before/after 均绿——既有 union 用例的按值合法成员唯一，新维度
   预期零翻转；全量以 SA3 的 40 条运行为准（§15 OQ-8）。
4. **为什么度量的是“值合法成员”而不是“唯一可行构造”：** 同键异载体成员的**逻辑值**相同
   （`{q:1}` 与 `{kind:'y',v:{q:1}}`），只有把 (i) 值树成员合法性、(ii) 成员结构树的载体声明连起来
   才能区分 Y.Map / Y.Array / plain；这正是 D1/D2/D4 的语义。

**A-6 场景清单（基线 §3 逐条落位；每条 ≥1 用例）：**

| 基线 §3 条目 | 落位用例 | 断言 |
|---|---|---|
| (A)(B)(C)(D)(E)(F) 各自期望 | K1、K2、K4、K6、K7、K8、K9、K10 | §12.2 |
| (B)(C) 之后嵌套写 | K3、K5（+ G1/G2 绿锁） | §12.2 |
| (D) 同视角两形态 `[]` / `[{}]` | K6、K7 | 两条都成功且终态/oracle 一致 |
| kind=target 与 `set([])` 同键异载体 union | K8、K9（+ OQ-4 的 E3 形态） | 载体 Y.Map + topology |
| (F) 恰 1 update、读回深等 | K10 | update 计数 === 1；snapshot 深等 + topology |
| D4 重叠成员 tie-break（声明序） | K11、K12 | 载体按声明序首个值合法成员 |
| D2 parity 锚 | P1（+P2 反证） | helper 内 legalCount>0 |
| 既有维度保持（28 场景 + issue-350/436/441 + AH-1…AH-5） | 维度 1 | 零翻转、零 skip/only |

**建议的 A-6 `CASES` 单 mutation 增补（可直接进现有循环）：** (A)、(B1)、(C1)、(D-`[]`)、(D-`[{}]`)、
(E1)、(E2)、D4-a、D4-b、(F)、(F-bypass) 共 11 条（每条在循环里自动获得决策等价 + 1-update +
snapshot 等价 + 维度 2 topology）。链式（K3/K5）、update 精确计数/深等（K10 显式断言）、负控
N1–N5 与绿锁 G1–G3 建议放契约文件，避免污染 28 base 语义。

### 12.4 红绿矩阵（当前 HEAD vs 修复后）

| 断言组 | HEAD `c3ea497` | 修复后目标 |
|---|---|---|
| K1、K6、K7、K10（决策等价） | 红（`ok:false`：F7×3、E205×1） | 绿 |
| K2、K4、K8、K9、K11、K12（载体拓扑） | 红（`ok:true` 但载体错，旧 A-6 两维绿） | 绿 |
| K3、K5（链式） | 红（R-7 400；0.3.0 E204） | 绿 |
| K13、N1–N5、G1–G3（绿锁/负控） | 全绿 | 保持绿（零翻转） |
| 维度 1（40 A-6 `CASES` + A-1…A-5/A-7 + #482 锚 + 350/436/441 + doc-runtime 955 + 根 6084） | 全绿 | 保持绿（计数 + 新增用例数） |
| 维度 2 在 40 既有 `CASES` 上 | 预期绿（CE8 代表集 + 唯一合法成员论证） | 绿（SA3 全量复核） |

### 12.5 AC → evidence map（#486 验收标准九条，逐条）

| # | 票面 AC（原文要点） | 契约落位 | 证据 / 断言方法 | 门 |
|---|---|---|---|---|
| 1 | (A)–(F) 全部达到 #483「期望」列；HEAD 复现锚（A/C/D/F 于 0.3.0 实测）转绿 | K1–K12（A/B/C/D/E/F/D4） | §5 当前 HEAD 实测表（红证据）+ §12.4 红绿矩阵；每条断言“决策等价 / 载体拓扑 / update / read-back”至少一类红 | SA3 行为测试 |
| 2 | (B)(C) 之后嵌套写 `set ….v.q=2` / `set content.v.q=2` → 204（#482 后 R-7 400、HEAD E204） | K3、K5（链式）；G1/G2 | 链式：先 K2/K4 成功后同 doc 嵌套写 `ok:true` + 1 update + read-back；G1/G2 证明嵌套写本身在正确载体上 HEAD 已绿；“204”口径见 §12.1 | SA3 行为测试 |
| 3 | kind=target / `set([])` 在同键异载体 union 上载体正确（`buildUnion` 源头修复；(F) 整体 set 绕开亦同） | K8、K9、K13；（E3 形态 → OQ-4） | 载体 `instanceof Y.Map` + topology；K13 零翻转；§5 (E1)/(E2)/(E3) HEAD 红证据 | SA3 行为测试 |
| 4 | 既有 A-6 全矩阵 + issue-350/436/441 + #482 锚（AH-1…AH-5）零翻转；零 `it.fails`/skip/only/todo | 维度 1；§4 baseline 计数 | A-6 55、锚 14、350/436/441 96、doc-runtime 955、根 6084 全绿 base 记录（§4）；grep 0 命中；修复后同命令 + 新增用例全绿 | SA3 运行证据 |
| 5 | A-6 扩容落地（基线 §3 清单）：成功面新增载体拓扑维度；(D) 两形态、(F) 恰 1 update 且读回深等、D4 tie-break、D2 parity | §12.3（维度 2 方法 + 场景清单） | §12.3 双树伴走方法 + CE4/CE7/CE8 敏感性与零翻转原型；P1/P2 | SA3 TDD |
| 6 | 设计记录 §4.4 回写 + `carrierMismatchIssue` D9① 注释修正；`docs/adr/` 零 diff | D6；OQ-7（文件/行由 SA1 钉死） | 回写目标文本（SA6 建议 = `task_doc-runtime-materialize-root_design.md` §4.4 的 `buildUnion` D5「首个成功成员胜」）；`extract.ts:436-442` D9① 注释（及 `carrier.ts:37` 同款注释）；`git diff --name-only -- docs/adr` 空 | SA3 交付 + SA4/SA8 核 |
| 7 | `@nomicore/doc-runtime` 0.3.1 → 0.3.2 | §10.3 | `packages/doc-runtime/package.json:version` 恰一行 0.3.1→0.3.2；消费方均 `workspace:*`（无重 pin）；`pnpm-lock.yaml` 期望零 diff（仅 `link:`） | SA3 交付 |
| 8 | doc-runtime 测试全绿（含 fatal、nested-path、carrier、public-surface guards）；根 `pnpm typecheck` / `pnpm test` 全绿；`git diff --check` 干净 | §4 + §12.1 | base：doc-runtime 955、`apply-validated-mutation-fatal-contract` 4、`nested-path-repro` 2、`public-surface-guard` 6、根 typecheck exit 0、根 test 6084/0 Type Errors、diff --check exit 0；修复后同命令 + 新增用例 | SA3 运行证据 |
| 9 | 测试纪律同 #482：外部行为断言、零源码 grep、零 mock 被测对象、零新公共 API；PR 不关闭 #483、不改 #483 正文 | §3、§12.1、§10.2 | 契约断言面只消费公共 seam；`src/index.ts` 零 diff；grep 纪律；`gh` 复核 #483 body 未变、PR 不写 Closes #483（SA9/SA10 可查） | SA4/SA9/SA10 |

## 13. Red / green / baseline evidence（本轮实际执行）

- 本轮 **未新增/修改任何可执行测试文件**（票面/任务分工：测试是 SA3 的 TDD 交付）；上表红/绿是
  **probe 级行为证据**，用于证明断言目标与敏感性；SA3 的红→绿运行证据由其实现轮给出。
- 已执行命令与结果见 §4（base 全绿）；probe 3 次运行结果见 §5/§7；`git diff` 为空（生产零改动）。
- **红灯不是环境/入口错误：** probe 与 vitest 共用同一源码条件（`--conditions=nomicore-source`）
  与同一公共入口；失败结果均为确定性领域结果（非超时/非 fixture 抛错）；负控全绿（§6）。

## 14. Runner trigger evidence

- 根 `vitest.config.ts`：`test.include = ['packages/*/test/**/*.test.ts', 'domains/*/test/**/*.test.ts',
  'apps/*/test/**/*.test.ts']`；`@nomicore/*` alias 到各包 `src/index.ts`；`typecheck` 全局启用于
  `*.test-d.ts`。因此：
  - 新契约文件放在 `packages/doc-runtime/test/issue-486-*.test.ts` **会被根 `pnpm test` 与
    `vitest run packages/doc-runtime` 发现**；
  - A-6 增补在既有 `issue-237-path-localized-validation-red.test.ts` 内自动被发现；
  - 根脚本 `test` 已自带 `NODE_OPTIONS=--conditions=nomicore-source`；定向运行须显式前置。
- 入口证据（base）：A-6 文件 55 tests、锚文件 14 tests、350/436/441 96 tests、doc-runtime 43 files
  955 tests、根 495 files 6084 tests；均为 vitest 真实报告（§4）。零 `it.fails/skip/only/todo`。
- `pnpm` 版本门：所有 pnpm 调用使用 `/tmp/sa3-pnpm-10.28.2/bin` 前置；依赖安装输出
  `Done in 465ms using pnpm v10.28.2`，根 `pnpm test` / `pnpm typecheck` 正常；无仓库级 shim、
  无 `package.json` 改动。

## 15. Unknowns, blockers and open questions for SA1

**无阻塞。** 以下开放点必须在 SA1 设计/SA8 冲突门禁中显式裁决（若裁决要求修订基线，先回父 PR #485，
不得静默偏离）：

| # | 开放点 | 触发证据 | SA6 建议（供裁决，非代裁） |
|---|---|---|---|
| OQ-1 | **D2 的值合法性实现 seam**：`validateSubtree` 未从 `@nomicore/vfsl` 公共入口导出；`detached-build.ts` 若需值树判定，用哪条路？ | `packages/vfsl/src/index.ts` 只导出 `validateLogicalSnapshot`/`planMutationBoundary`/`applyMutationAtBoundary` 等；`validateSubtree` 在 `validate.ts` 内部 | 用**公共** `applyMutationAtBoundary(derived, {prefix:[],relPath:[],node:<member value node>,kind:'union'}, undefined, {op:'set',value})` 作“单成员值合法性”判定（语义 = `validateSubtree`；零新 API、vfsl 零 diff）。禁止从 src 深路径 import。SA1 需确认该口径与成本（每成员 O(boundary)） |
| OQ-2 | **D2/D3 需要 ValueSchema 节点，但 `buildUnion`/`buildDetachedValue` 当前只有 StructureNode**：如何把值树线程化？ | `detached-build.ts:86/140` 签名；`mutation-local.ts` S7 只有 `plan.node`（ValueSchema）+ `applied.proposedBoundary` | S7 侧：从 `plan.node` + `proposedBoundary` 双树伴走，得到目标位的结构节点 + 对应 ValueSchema，作为 @internal 扩展参数传入 `buildDetachedValue`；`set([])` 侧由 `buildTopEntries` 从 `derived.values['ROOT']` 线程化。禁止新公共 API；禁止按路径猜测（union 段有歧义） |
| OQ-3 | **D3(a) 与 D3(c) 的边界**：中间步（非终段）仍用旧 live/logical + R-6；终段用 proposed。`navigateLive` 单一 `logicalRoot` 参数如何同时服务两段？ | `mutation.ts:514` 单逻辑根；`:529` 中间步 hint；`:552` 末步 | 保持 `navigateLive` 导航语义零变化，新增 S7 专用“终段节点解析” helper（输入 `plan.node`/`proposedBoundary`/`relPath`），导航与构造节点解耦；不得改变 R-6/R-7 分类 |
| OQ-4 | **D2 是否覆盖 `rootEntries`（ROOT 自身为 union 的 `set([])`）**：基线 D2 只点名 `buildUnion`，但 (E3) 显示 `rootEntries` 的首成功成员循环同族 | §5 (E3)：HEAD `ok:true` + `v=plain`，值合法成员 1 的构造 = `Y.Map` | 建议纳入同规（D1 原则 + AC 第 3 条“`set([])` 在同键异载体 union 上载体正确”按字面覆盖 ROOT union）；但需 SA1 裁决范围与连带面（materializeRoot/create 路径），并补 A-6 增补用例 |
| OQ-5 | **D3(b) 短路的“父位字段声明节点”取自哪个成员**：父位导航的旧视角成员，还是 proposed 值合法成员？ | (F) 中两者恰好一致（image）；若存在同 kind、不同 carrier 的嵌套 union 成员，旧视角可能选错声明节点 | 建议与 D3(a) 一致：由 **proposed 值合法成员**决定父位字段节点（D1 原则），导航只定位父位；SA1 需裁决并考虑是否增补该族用例（可超出 (A)–(F) 的最小集） |
| OQ-6 | **`buildUnion` 选中“值合法成员”后其构造仍失败（JSON 域违规，如 bigint/Date/非有限数）时的行为**：返回该 issue，还是尝试下一个值合法成员？ | #482 设计 §4.4 第 2 点：validation 接受 ⊇ 构造成功；S6 通过值应已在 JSON 域内，正常不可达 | 建议：直接返回该成员的构造 issue（不跨成员重试；重试会重新引入“宽容构造选错载体”的风险）。parity 论证需 SA1 确认 S6 通过 ⇒ 值合法成员构造成功（嵌套 union/optional/Record 槽归纳） |
| OQ-7 | **D6 的“设计记录 §4.4”具体文件/行**：`buildUnion` D5 文本实际在 `wiki/raw/task_doc-runtime-materialize-root_design.md` §4.4（"D5 union 构造试验语义"）；`task_doc-runtime-extract-yjs-snapshot_design.md` §4.4 是 ref 解析 | grep「首个成功成员胜」只命中 materialize-root design §4.4 与基线本身 | 建议 D6 回写目标 = `task_doc-runtime-materialize-root_design.md` §4.4（D5）+ 该文件 §4.3 的 `rootEntries` 注释（若 OQ-4 纳入）；源注释目标 = `extract.ts:436-442`（`carrierMismatchIssue` D9①）与 `carrier.ts:37`（同款注释）；SA1 钉死 |
| OQ-8 | **A-6 扩容的精确用例数/组织**：11 条单 mutation 进 `CASES` + 契约文件的链式/负控/绿锁，是否满足基线 §3 全部条目？新增维度是否要对 40 条既有 `CASES` 全量运行？ | §12.3；CE8 仅代表 10 条 | 建议：`CASES` 增补 11 条并全量启用维度 2；契约文件承载 K3/K5/K10 强化断言与 N/G；SA3 记录最终计数（A-6 文件 55→55+11+…；根 6084→+新增） |
| OQ-9 | **D4 场景的 seed/payload 配对**：D4-a/b 必须用 `kind:'b'` 的合法 seed，否则 S6 先拒绝（探针早期误配已实证） | 本报告 probe 第一次 D4-a 用 `{u:{kind:'a'}}` → S6 `联合成员 1/3：缺少必填字段 "v"` | 契约已按 seed `{u:{kind:'b'}}` 固化；SA3 实现时须先过 `expectValidBaseline`（A-6 机制已强制） |
| OQ-10 | **`(A)` fixture 的成员顺序是否作为契约固定**：#483 用 b 在前、a 在后的声明序（决定了“首个视角匹配 = b → F7”）；若声明序互换，(A) 仍红吗？ | #483 正文固定该序 | 契约按 #483 正文固定；SA3 不得为变绿而改 fixture 声明序；如需覆盖反向序，另加回归锚（不替换原用例） |
| OQ-11 | **“P1 parity 锚”的可执行形态**：`applyMutationAtBoundary` 合成边界 set 作 value oracle 是否被 SA2/SA4 接受为“外部行为断言”？（它不 mock 被测对象，只调用 vfsl 公共 API） | §12.3 方法 | 建议接受；若 SA2 认为应只用 `validateLogicalSnapshot`，替代方案是测试内实现纯值树判定（有语义漂移风险），不推荐 |
| OQ-12 | **E204/E205 触达集**：D3(b) 后 E205 目标位用例消失；D3(a) 新解析不得新增 E204 入口（#482 R5/R17 继承）。D3(a) 若把旧视角首个匹配改为值合法成员，`childNodeOf` 缺字段分支是否彻底不可达？ | #482 E204 对账表；`mutation.ts:694-709` | SA1 需给出新的 E204/E205 触达集对账（含 `childNodeOf`/`navigateLive` 既有 throw 点不变） |
| OQ-13 | **根门噪声处理**：目录过滤运行的 4 条 ws-replication test-d 错误（base 同款）在 SA3 证据中如何登记？ | §4 噪声说明 | 建议：记录“同命令 base 4 条、根 `pnpm test` 0 Type Errors”；最终门以根命令为准 |
| OQ-14 | **A-6 维度 2 的整树范围 vs 写位范围** | §12.3；A-2/A-7 的 damaged-unrelated-branch 场景不在 A-6 CASES（合法基线假设） | 建议 A-6 内整 ROOT（fixture 小，覆盖最强）；若 SA1 要求写位子树，须证明不掩盖同边界内的其它载体错位 |
| OQ-15 | **`(C)` 的 2 成员形态（C2′）是否纳入 A-6 增补** | §5 (C2′)；#483 登记为预存在 R-11 家族 | 建议至少作为一条回归锚（预存在缺陷同源同修，防止 (C) 只对 ≥3 成员生效）；由 SA1 定 |

## 16. Temporary diagnostics cleanup

| 临时物 | 用途 | 清理证据 |
|---|---|---|
| `packages/doc-runtime/probe-486.mts`（唯一仓内临时物） | §5/§9 的只读诊断 probe（公共 seam + @internal 只读接缝；不改生产代码） | 运行 3 次后删除；删除前 `sha256 = 26785099d0e6e5cd23c1b3625bcf8a78df14e49ff11481f5ad243c3b673729ca`；`test ! -e …` → yes；`git status --short --untracked-files=all` 无该文件 |
| `/tmp/sa6-probe-486.log`、`/tmp/sa6-probe-run{1,2,3}.log`、`/tmp/sa6-root-test-base.log`、`/tmp/sa6-root-typecheck-base.log`、`/tmp/sa6-probe-486.sha256` | 证据保留（worktree 外） | 不在仓库，不影响 `git status` |
| 依赖安装产物 `node_modules/`（root + workspace） | 运行 vitest/probe 所需 | 被 `.gitignore` 覆盖（`node_modules/`）；`git status` 不显示；未改 `package.json`/`pnpm-lock.yaml`；无仓级 pnpm shim（wrapper 在 `/tmp`） |
| 后台 job | 根 `pnpm test`（base 基线） | 已完成（exit 0）；无运行中 job；无服务/端口/进程残留；未使用 nohup/setsid/PID 文件 |

**最终仓内状态（本报告落盘前）：**

```text
$ git diff --stat            # 空（生产源码零 diff）
$ git diff --check           # exit 0
$ git status --porcelain --untracked-files=all
?? wiki/raw/task_issue-486.md            # Host brief（只读输入）
?? wiki/raw/task_issue-486_dispatch.md   # Host dispatch（只读输入）
# 本报告落盘后追加：?? wiki/raw/task_issue-486_sa6_contract.md
```

未 commit / push / 创建 PR；未调度其他 SA；未 finalize。

---

## 附录 A — 关键 probe 输出摘录（当前 HEAD）

```text
(A) plan kind=union prefix=["content"] relPath=["v"]; oracle(proposed)=true
    ok=false issue=快照形状错位（ROOT.content.v）：期望 map 形普通对象，实际 string path=["content","v"]
    updates=0 zeroWrite=true; carrier(content.v)=undefined
    value-legal Content member index (payload {kind:"a",v:"hello"})=1 (0=b,1=a)
    current S7 entry node (hint ['v']) = first ADMITTING view member b's v node (map) → build = ISSUE(F7)
    counterfactual buildDetachedValue(value-legal member a's v node,'hello') = string

(B) ok=true updates=1 readback={"a":{"inner":{"kind":"y","v":{"q":1}}}}; carrier(a.inner.v)=plain object
    topology(after)=failure path ["a","inner","v"] "expected Y.Map carrier, actual plain object"
    nested: ok=false issue=换根导航未找到「视角等于边界逻辑值且子树可容许剩余路径 ROOT.v.q」的联合成员… path=[]
    counterfactual y member build = Y.Map{kind=string,v=Y.Map}; current buildUnion = Y.Map{kind=string,v=plain object}
    control(correct carrier)+nested: ok=true updates=1 readback v:{q:2} carrier(a.inner.v)=Y.Map

(C) ok=true updates=1 carrier(content.v)=plain object; topology failure ["content","v"]
    value-legal M member indexes=[2] (0=w?,1=v?:string,2=v?:YMap); counterfactual member3.v build = Y.Map
    control(correct carrier)+nested: ok=true readback v:{q:2} carrier=Y.Map
    control leaf payload 'hello' → ok=true carrier=string

(D "[]"/"[{}]") plan kind=array prefix=["items"] relPath=[]; ok=false issue=快照含结构树未声明字段 "y"… path=["items",0,"y"]
    value-legal items member=[1] (0={x?}[],1={y?}[]); current element build=ISSUE; counterfactual element build=Y.Map{y=number}
    control [{x:2}] → ok=true readback items=[{"x":2}]

(E1) plan kind=target prefix=["content"] relPath=[]; ok=true updates=1 carrier(content.v)=plain object; topology failure ["content","v"]
     current buildUnion(Content,payload)=Y.Map{kind,v=plain}; counterfactual y member=Y.Map{kind,v=Y.Map}
(E2) set([]): ok=true updates=1 carrier(content.v)=plain object; buildTopEntries installed: content=Y.Map, content.v=plain object
(E3) ROOT union set([]): ok=true carrier(content.v)=plain object; topology failure; value-legal ROOT member=[1]

(F) ok=false issue=DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」 path=[]
    counterfactual parent-field node build = Y.Map{status=string,at=number}
(F-bypass) ok=true updates=1 carrier(enrichment)=Y.Map; topology ok
(N5) enrichment {status:"failed",at:1} → ok=false zeroWrite issue=联合成员 2/4：联合成员 2/3：缺少必填字段 "reason"

(D4-a) ok=true carrier(u.v)=Y.Map; value-legal [1,2]; topology failure "plain/leaf position holds Y carrier (Y.Map)"
(D4-b) ok=true carrier(u.v)=plain object; value-legal [1,2]; topology failure "expected Y.Map carrier, actual plain object"

A-6 新维度零翻转原型（before/after topology）: leaf set ok/ok; union member set ok/ok; union whole replace ok/ok;
record leaf set ok/ok; nested ref ok/ok; #482 dims.radius ok/ok; #482 Record|closed union ok/ok;
#482 union array ok/ok; AH-1 ok/ok; AH-5 ok/ok
```
