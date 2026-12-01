# SA3 实现报告 — issue #486（bug）：doc-runtime union 构造节点改由 payload 值驱动

> dispatch `sa-6f11ef7b-c945-4146-89d8-bb1144feea94`（role `mabf-sa3`，phase `implementation`，iteration 0）。
> Worktree `/home/wangjian/nomicore-fix-issue-486`，branch `mabf/issue-486`，HEAD
> `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`（权威 base = 父 PR #485 head）。
> **未 commit / amend / push / rebase / 创建 PR**；变更集留在 worktree，由 Controller 精确 staging。
> 未修改设计/契约/评审/冲突/决策/dispatch 等只读产物。
> **Issue #486 comments = 0**（`gh api repos/nomicore-ai/nomicore/issues/486/comments --paginate --jq 'length'`
> 本轮实读 → `0`）⇒ 无可映射的 Owner 评论反馈（与设计 §4、SA6 §2 一致）。
> 环境例外：`devEngines.packageManager=pnpm@10.28.2`，系统 `pnpm` v11.28.5 被 corepack 拒绝 ⇒ 全部
> `pnpm` 调用前置 `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`（仓外 pin wrapper；无仓级 shim、无引擎改动）。

## 1. Inputs consumed

| 输入 | 用途 |
|---|---|
| `wiki/raw/task_issue-486_design.md`（iteration 1，787 行） | 唯一实现依据：§0 决策总表、§6 SA8 约束、§7 设计决策、§9 错误分类、§11 ALLOW/DENY（闭集）、§12 验收/验证门、§14 评审映射、附 A 符号/行锚 |
| `wiki/raw/task_issue-486_sa6_contract.md` | 红灯契约：§5 复现表、§6 负控、§12.2（K1–K14/N1–N5/G1–G3/P2）、§12.3（A-6 维度 2 规格） |
| `wiki/raw/task_issue-486_sa2_review.md` | m1–m7（均为 MINOR，已折入设计；实现轮按 §14 落实） |
| `wiki/raw/task_issue-486_conflict_report.md` / `_relevant_decisions.md` | SA8 `clear`；B1–B12 / RB-a / RB-b（实现轮绑定已折入设计 §12.4 门 8/8b） |
| 源码（HEAD 交付树） | `detached-build.ts` / `mutation.ts` / `mutation-local.ts` / `extract.ts` / `carrier.ts` / `materialize.ts` / vfsl 公共面（`DerivedSchema`/`ValueSchema`/`applyMutationAtBoundary`/`planMutationBoundary`） |
| `packages/doc-runtime/AGENTS.md` | 模块契约/验证义务（fatal/nested-path/carrier/public-surface + 根 typecheck/test） |

## 2. Existing worktree reconciliation

Round start 时 worktree 仅有流水线产物（`task_issue-486*.md` 设计/契约/评审/冲突/决策/dispatch，均为 Host/上游 SA
产物，本 SA3 只读），零生产代码/测试改动，无既有 `_sa3_impl.md`。无 reconciliation 需求。

## 3. Changed paths（Controller staging 精确清单）

### 3.1 修改（tracked，9 个）

| Path | 设计节 | 改动 |
|---|---|---|
| `packages/doc-runtime/src/detached-build.ts` | K2/K3/K4/§7.3–§7.5/§12.5、附 A | 新增 @internal `BuildSite` / `rootBuildSite`（唯一 ROOT 别名守卫）/ `resolveBuildSite`（入口含 `relPath=[]` 归一化 + 双树伴走）/ `childBuildSite` / `elementBuildSite`；私有 `normalizeSite`（结构 `root` 解包 + ref 两侧解析 + optional 解包 + kind 对表 + union 成员数核）/ `makeValueRefResolver` / `pickUnionMember` / `valueLegal`（公共 `applyMutationAtBoundary` 合成边界 set）/ `resolveUnionSite`；`buildTopEntries` 内部经 `rootBuildSite` 起双树线程（**签名不变**）；`rootEntries` 值驱动 + parity 回落（含结构形态前置判定，见 §8 偏差 D-1）；`buildValue`/`buildUnion`/`mapEntries` 以 `BuildSite` 游走；`buildUnion` = 声明序首个值合法成员 → 构造、无合法成员回落首可构造、选中成员失败直接返回其 issue；头注/关键 docblock 回写（D6） |
| `packages/doc-runtime/src/mutation.ts` | K6/§7.7/§7.8/§12.5 | `navigateLive` 收敛为 `navigateSteps(…, readTerminal)`（**签名/行为逐字不变**）+ 新增 @internal `navigateLiveForSet`（末步不读终点旧值、不做终点视角匹配；保留 hint 可容许性核）；`prepareCommit` 死分支 L454/L476 最小可编译修订（起点位经 `rootBuildSite`）；import 增 `elementBuildSite`/`resolveBuildSite`/`rootBuildSite`；头注 #486 注记。**全文件零 `derived.values` 读取** |
| `packages/doc-runtime/src/mutation-local.ts` | K5/K6/§7.6/§12.5 | 7 处 S7 构造点改 `BuildSite`：target / record-parent fast+legacy / array fast / array legacy（`resolveBuildSite(…, [], proposedBoundary)` + `elementBuildSite`）/ union array-* / union set；union set 的 `targetNav` → `navigateLiveForSet`；头注 #486 注记；**闸门 / `walk` 调用 / `navOrReject` / `descendStructureNode` 零 diff** |
| `packages/doc-runtime/src/extract.ts` | D6/§12.5 | **仅注释**：`carrierMismatchIssue` D9① 注释修正（终点 live 缺席入口已由 #486 封闭） |
| `packages/doc-runtime/src/carrier.ts` | D6/§12.5 | **仅注释**：docblock undefined 条 + `carrierOf` 尾行注（#486 D3(b) 封闭） |
| `packages/doc-runtime/src/materialize.ts` | D6/§12.5 | **仅注释**：union 构造试验「首个成功成员胜」→「声明序首个按值合法成员（issue #486；无合法成员回落 + parity 锚）」 |
| `packages/doc-runtime/package.json` | AC7/§11 | **恰一行**：`"version": "0.3.1"` → `"0.3.2"`（`pnpm-lock.yaml` 零 diff） |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | AC5/§12.3 | `CASES` 追加 14 条（A / B1 / C1 / C1′ / D-`[]` / D-`[{}]` / E1 / E2 / E3 / D4-a / D4-b / F / F-bypass / OQ-5）；成功分支追加 `expectCarrierTopology(derived, doc, mirrored.value)`；新增 fixture 常量；头注 #486 段。**既有 40 条 `CASES` 语义与 15 条 A-1…A-5/A-7 断言零改动**（55 → 69 tests） |
| `wiki/raw/task_doc-runtime-materialize-root_design.md` | D6/K7/§12.5 | §4.4（D5）伪代码/正文改写；决策总表 L46 D5 行；§4.3 L413 行注；文末新增「R2.5 发布后修订轮回写：issue #486」块（含 SA8 B9 回落登记：可检测两树分歧 → E204；不可检测 parity 违反 → 回落首可构造；与 #237 §7.3 L234 关系；P1/P2；walker 回落 = 成员 0 / 失败形态 E204） |

### 3.2 创建（untracked，3 个）

| Path | 设计节 | 内容 |
|---|---|---|
| `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts` | K9/§12.3（OQ-14） | `expectCarrierTopology(derived, doc, proposed)` 双树伴走 helper（整 ROOT）：结构 `root` 解包 / ref 两侧解析（visited 防环）/ 值侧 `optional` 解包（SA2 m1）/ kind 对表 / union 位 `legalCount > 0` 的 **P1（D2 parity）** 强制 + 声明序首个值合法成员（D4）/ map（含 Record `<key>` 槽）/ array / xml / leaf·plain（JSON 子树零 Y 载体）；失败消息带绝对路径 + 期望/实际载体族。零 doc-runtime 内部 import、零 `discriminator` 读取、零 mock |
| `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | §12.2（K1–K14/N1–N5/G1–G3/P2） | 25 tests 可执行契约（成功面：`ok:true` + 恰 1 update + read-back ≡ proposed + 载体拓扑；失败面：`ok:false` + 0 update + 字节不变；链式 K3/K5/K5′；P2 值域拒绝不到达构造回落） |
| `wiki/raw/task_issue-486_sa3_impl.md` | 本报告 | SA3 实现报告（本文件；流水线产物，Controller 决定是否随变更集提交） |

> 流水线产物（未改动、不由 SA3 staging）：`wiki/raw/task_issue-486.md`、`_design.md`、`_sa6_contract.md`、
> `_sa2_review.md`、`_conflict_report.md`、`_relevant_decisions.md`、`_dispatch.md`。

## 4. SA2 Finding 落实（m1–m7；均为 MINOR）

| Finding | 实现落位 | 结果 |
|---|---|---|
| **m1** helper 缺值侧 `optional` 解包（门控 SA3） | helper `unwrapOptional`（map 遍历处）+ builder `normalizeSite` 的 optional 解包；结构侧 `root` 解包两侧同步 | ✅ 既有 40 条 A-6 用例在 HEAD 维度 2 下全绿（红-1 先证），无「两树分歧」误报 |
| **m2**（= SA8 B7）§9.2「无 hint 终点变体随 `targetNav` 退役」失实 | 实现只封闭 **set 终点**（`navigateLiveForSet` 不读旧值）；`navigateLive` 循环后无 hint `resolveNode` 逐字保留（`mutation-local` L481/L547/L571 + `childNodeOf` 仍可达，phase-1 之外被 AH-2(a) 锁定） | ✅ 零翻转套件全绿（含 AH-1…AH-5 14 条） |
| **m3**（= SA8 B2）`schema-replace.ts:237` 属 replace-root 分支，keep-root 非连带面 | `schema-replace.ts` 零 diff（`buildTopEntries` 签名不变）；keep-root 分支无构造、行为不变 | ✅ `schema-replace-lifecycle-meta.test.ts`（8）绿；源码零 diff |
| **m4** walker 回落失败形态 / `resolveBuildSite` 入口归一化 / R2.5 | `resolveBuildSite` 入口 `resolveUnionSite`（含 `relPath=[]` 按整个 proposed 选成员——array-legacy `.element` 依赖）；walker 回落 `i ?? 0` = 成员 0；回落失败形态 = `DerivedInvariantError` → E204（P1 不可达域） | ✅ 实现与 R2.5 逐字一致 |
| **m5** §7.7「最后一步 on a map」措辞 | 实现按修正后语义：`navigateLiveForSet` 终步仍执行 `resolveNode(…, hint)`（R-14 可容许性核）与 `childNodeOf`，仅跳过 `live`/`logical` 两行旧值读取 | ✅ AH-2(c) 锁绿；无 hint 变体保留 |
| **m6 / RB-b** ⑥ scratch 收编缺失（E201-D） | `install-verify.ts` 零 diff；`buildScratchInstall` 的 try/catch 收编任意 throw → `e201D`（既有通道），detached-build 的 `DerivedInvariantError` 亦被收编；real 侧 ② `materialize.ts`/`replace.ts`/`mutation.ts` 三入口派生一致 | ✅ 源码零 diff（四入口收编表与设计 §7.3 规则 2 一致） |
| **m7** 结构 `root` 未入规格 | `normalizeSite`：先 `resolve`（结构 ref），再 `while (root) structure = resolve(structure.node)`（手造嵌套 root），两侧同步后入 kind 对表 | ✅ 实现（结构 `root` 解包） |

## 5. File scope check

| Changed path | ALLOW entry（设计 §11） | Purpose |
|---|---|---|
| `packages/doc-runtime/src/detached-build.ts` | ✅ 第 1 行 | K2/K3/K4/K5 构造位面 |
| `packages/doc-runtime/src/mutation.ts` | ✅ 第 2 行 | K6 `navigateSteps` 重构 + `navigateLiveForSet` + 死分支最小修订 |
| `packages/doc-runtime/src/mutation-local.ts` | ✅ 第 3 行 | K5 七处构造点 + K6 targetNav 换函数 |
| `packages/doc-runtime/src/extract.ts` | ✅ 第 4 行（仅注释） | D6 D9① 注释 |
| `packages/doc-runtime/src/carrier.ts` | ✅ 第 5 行（仅注释） | D6 undefined 注释 |
| `packages/doc-runtime/src/materialize.ts` | ✅ 第 6 行（仅注释） | D6 源码内自洽 |
| `packages/doc-runtime/package.json` | ✅ 第 7 行（恰一行） | AC7 0.3.2 |
| `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | ✅ 第 8 行（新建） | §12.2 契约 |
| `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts` | ✅ 第 9 行（新建，非 `.test.ts`） | §12.3 维度 2 helper |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | ✅ 第 10 行 | A-6 `CASES` +14 + 维度 2 |
| `wiki/raw/task_doc-runtime-materialize-root_design.md` | ✅ 第 11 行 | D6/K7 设计记录回写 |
| `wiki/raw/task_issue-486_sa3_impl.md` | ✅ 第 12 行 | 本报告（流水线产物） |

DENY 全部零 diff（见 §6 门 8）：`docs/**`、`CONTEXT.md`、`packages/vfsl/**`、`index.ts`、
`install-verify.ts`、`fatal.ts`、`replace.ts`、`create-initial-document.ts`、`schema-replace.ts`、
`read.ts`/`window.ts`/`xml-*.ts`、`tx-guard.ts`、`resolve.ts`（注释未动）、`pnpm-lock.yaml`、根
`package.json`、`domains/**`、`packages/namespace-runtime/**`、`packages/namespace-registry/**`、
`apps/**`、全部零翻转锁测试、owner 基线、历史 SA 产物。

## 6. Verification（设计 §12.4 门 0–8b；全部真实输出与 exit code）

> 运行入口：定向 vitest 前置 `NODE_OPTIONS=--conditions=nomicore-source`；`pnpm` 前置
> `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`。日志在 `/tmp/sa3-gate*.log`（临时证据，不入仓）。

| 门 | 命令 | 结果 | 证据 |
|---|---|---|---|
| 0 | `pnpm install --frozen-lockfile --prefer-offline` | **exit 0**；`Done in 389ms using pnpm v10.28.2`；`pnpm-lock.yaml` 零 diff | `/tmp/sa3-gate0-install.log` |
| 1（红） | `vitest run packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | **exit 1**：25 tests → **15 failed / 10 passed**（红 = K1–K12、K14；绿 = K13 / N1–N5 / G1–G3 / P2） | `/tmp/sa3-gate1-red-contract.log` |
| 1（绿） | 同上 | **exit 0**：**25 passed**，0 Type Errors | `/tmp/sa3-gate1-green-final.log` |
| 2（红-1 先证） | 仅 helper + A-6 维度 2（未加 14 条、未改生产）`vitest run …/issue-237-path-localized-validation-red.test.ts` | **exit 0**：**55 passed**（既有 40 条 `CASES` 在维度 2 + P1 下 **全绿**；证明 helper 不伪报，SA8 B9） | `/tmp/sa3-gate2-red1-proof.log` |
| 2（红） | 追加 14 条后、生产改动前，同命令 | **exit 1**：69 tests → **13 failed / 56 passed**（F-bypass 绿；其余 13 红） | `/tmp/sa3-gate2-red-a6.log` |
| 2（绿） | 同命令 | **exit 0**：**69 passed**，0 Type Errors（55 → 69） | `/tmp/sa3-gate2-green-final.log` |
| 3（base 等价） | `vitest run packages/doc-runtime`（同命令；`git stash -u` 到 base `c3ea497` 后运行再恢复） | **exit 1**：base **43 files / 955 tests passed**，4 条 `Unhandled Source Error`（`ws-replication-issue421-edge-factory-api.test-d.ts:94/115/305/343` TypeCheckError，0 Type Errors） | `/tmp/sa3-gate3-base-equiv.log` |
| 3（终） | `vitest run packages/doc-runtime` | **exit 1**：**44 files / 994 tests passed**，**同 4 条 base 同款噪声**，0 Type Errors ⇒ 增量 +1 file / +39 tests，排除噪声后全绿（与 base 同命令同噪声；OQ-13） | `/tmp/sa3-gate3-docruntime-final.log` |
| 4 | 零翻转套件逐文件（13 文件） | **exit 0**：**13 files / 162 tests passed**、0 Type Errors：`issue-482-union-boundary-audit-anchors`(14)、`issue-482-union-extract-deep-merge-contract`(32)、`issue-350-*`(12+10+4)、`issue-436-*`(8+17)、`issue-441-*`(18+27)、`apply-validated-mutation-fatal-contract`(4)、`apply-validated-mutation-nested-path-repro`(2)、`sa7-fatal-dynamic-verify`(8)、`public-surface-guard`(6) | `/tmp/sa3-gate45-final.log` |
| 4（补充） | `vitest run …/public-surface-type-guard.test-d.ts` | **14 passed**、0 Type Errors；exit 1 来自同一 base 同款 4 条全局 typecheck 噪声（同文件同 4 行，见门 3 base 等价） | `/tmp/sa3-gate4-typed-guard.log` |
| 5 | 连带面套件（7 文件） | **exit 0**：**7 files / 136 tests passed**、0 Type Errors：`materialize-root`(59)、`materialize-root-rev2`(23)、`create-initial-document`(9)、`replace-root-content`(13)、`schema-replace-lifecycle-meta`(8)、`transaction-fatal-materialize-contract`(16)、`extract-union-trial`(8)。（门 4+5 合并复跑 **20 files / 298 tests passed**。）SA8 B3：可观察变化仅载体，零锁测试修改 | `/tmp/sa3-gate45-final.log` |
| 6 | `pnpm typecheck` | **exit 0**；15 个 tsc 项目全绿；`grep -c "error TS"` = **0** | `/tmp/sa3-gate6-typecheck-final.log` |
| 7 | `pnpm test` | **exit 0**：**496 files / 6123 tests passed**，0 Type Errors（base 495/6084 + 契约 25 + A-6 14） | `/tmp/sa3-gate7-roottest-final.log` |
| 8 | 卫生 + 零 diff 集（见 §6.1） | 全部成立 | `/tmp/sa3-gate8-final.log` |
| 8b | SA4 静态核对清单之外的实现轮静态自查（B4/B5/B6/B8；见 §6.2） | 全部成立 | 命令输出见 §6.2 |

### 6.1 门 8（卫生 + 零 diff 集；tracked + untracked 两查）

| 检查 | 结果 |
|---|---|
| `git diff --check` | **exit 0** |
| 零 diff 集 Z = `docs/adr docs/vfsl docs/protocols docs/integration CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/install-verify.ts packages/doc-runtime/src/fatal.ts packages/doc-runtime/src/replace.ts packages/doc-runtime/src/create-initial-document.ts packages/doc-runtime/src/schema-replace.ts` | `git diff --name-only -- Z` **空（exit 0）** 且 `git status --short --untracked-files=all -- Z` **空（exit 0）** |
| `git diff --name-only -- packages/doc-runtime/src` | 恰 6 个：`detached-build.ts` / `mutation.ts` / `mutation-local.ts` / `extract.ts` / `carrier.ts` / `materialize.ts`（仅后三者注释） |
| `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` | **无命中（exit 1）** |
| `git status --porcelain --untracked-files=all` | 仅 §3 的 ALLOW 路径 + 流水线产物；**无 `probe-*.mts`** |
| `packages/doc-runtime/package.json` diff | **恰一行**：`- "version": "0.3.1"` / `+ "version": "0.3.2"`（B12） |
| `pnpm-lock.yaml` | 零 diff；消费方三处仍 `workspace:*`（`namespace-runtime/package.json:22`、`namespace-registry/package.json:25`、`apps/yjs-server/package.json:20`） |
| `buildTopEntries` 签名行零 diff | `git diff -U0 …/detached-build.ts \| grep -E "^[-+]export function buildTopEntries"` **无命中（exit 1）**；现状 `export function buildTopEntries(derived: DerivedSchema, snapshot: unknown):` |
| `git diff -U0 …/mutation-local.ts` 不触闸门/legacy 面 | hunk 仅覆盖注释头（-54,0）、import（-69/-71）、7 处构造点（-291 / -359,2 / -386,2 / -452,0 / -455 / -489,0 / -496 / -555,0 / -560 / -579 / -581,2）；**不覆盖** `navOrReject` L101-116、`descendStructureNode` L125-162、闸门 L329/L428、`walk` 调用 L370/L472/L528（B11） |
| `packages/doc-runtime/src/fatal.ts` | 零 diff |

### 6.2 门 8b 静态核对（B4/B5/B6/B8）

- **B4 导航 seam 结构树-only**：`grep -n "derived\.values\|discriminator"` on
  `mutation.ts` + `extract.ts` → 仅 `extract.ts:167` **既有注释**（与 HEAD 基线同一条；`mutation.ts`
  零命中——头注已改写为「不消费值树」）。`matchesView` / `probeUnion` / `admitsPath` /
  `carrierCompatible` / `childNodeOf` 函数体零 diff（diff 无 `[-+]function …` 命中）；
  `navigateLive` 签名零 diff（无签名 `-` 行）；循环体逐字迁入 `navigateSteps`（仅新增 `readStep`
  条件两行 + 终段返回三元）。
- **B5 值合法性委托 vfsl**：`applyMutationAtBoundary` 在 `detached-build.ts` ≥1（4 处含 import/
  docblock/调用）；`grep -n "validateSubtree\|discriminator"` on `detached-build.ts` +
  `packages/vfsl/src/index.ts` → **无命中（exit 1）**。
- **B6 E204 触达集不扩张**：`new DerivedInvariantError` HEAD 基线 **27 处 / 7 文件**
  （create-initial 1 / materialize 1 / mutation-local 12 / mutation 9 / replace 1 / resolve 2 /
  schema-replace 1）→ 现状 **42 处 / 8 文件**：7 个基线文件计数**逐文件相同**，唯一新文件 =
  `detached-build.ts`（15 处新 throw：值树缺 ROOT / kind 对 / union 成员数 / 值 ref 缺名·环 /
  walker 下钻两树分歧）。`grep -n "new UnionViewMismatchError" mutation.ts` = **2 处**（L708/L711，
  均在唯一抛出点 `resolveNode`）；`navOrReject` 捕获面零 diff；`prepareCommit` 两处
  `navigateLive(rootMap, rootStructureNode(derived), …)` 调用保留（L448/L477）；`detached-build.ts`
  零 `code:` 字段（无新稳定码）；`fatal.ts` 零 diff；`navigateSteps`/`childNodeOf`/`mutation-local`
  既有 throw 文案逐字校验通过（`validated map path…` / `validated array path…` / `validated path
  穿越…` / `validated map child…` / `plan target…` / `plan array…` / `array mutation 目标结构节点
  非 array（两树分歧）`）。
- **B8 D2 回落保真**：`buildUnion` 回落分支 = 声明序逐成员试构造、首个 `kind==='value'` 返回；
  F6 文案「联合节点无可构造成员（…）：N 个成员的结构形状均不符（首个失败：…）」逐字；选中成员
  构造失败**直接返回该 issue**（无「继续试下一值合法成员」循环）；`rootEntries` F6 文案逐字；
  walker 回落 `i ?? 0` = 声明序成员 0（`resolveUnionSite`）。

### 6.3 红 → 绿证据（SA6 §5 三极性逐字复现）

| 用例 | HEAD 红形态（生产改动前实测） | 修复后 |
|---|---|---|
| K1 (A) | `快照形状错位（ROOT.content.v）：期望 map 形普通对象，实际 string`（F7 400） | `ok:true`、`content.v='hello'` plain、topology 绿 |
| K2/K3 (B1/B2) | `ROOT.a.inner.v：期望 Y.Map，实际 plain object` → 链式 R-7 | `ok:true` + 1 update + `v` Y.Map + 链式嵌套写 `ok:true` |
| K4/K5 (C1/C2) | 同上（`ROOT.content.v`） | 同上 |
| K5′ (C1′) | 同上（2 成员形态） | 同上 |
| K6/K7 (D) | `快照含结构树未声明字段 "y"——拒绝静默丢键`（path `['items',0,'y']`） | `ok:true` + `Y.Map{y:2}` + read-back `[{y:2}]` / `[{y:2},{}]` |
| K8/K9/K9′ (E1/E2/E3) | `ROOT.content.v：期望 Y.Map，实际 plain object` | `ok:true` + `Y.Map` + topology |
| K10 (F) | `DOCRT-E205: applyValidatedMutation 内部错误（意外异常）:「载体判定不可达态（carrierOf 返回 null）」` | `ok:true` + **恰 1 update** + read-back 深等 + `enrichment` Y.Map |
| K11 (D4-a) | `ROOT.u.v：期望 plain value（JSON 子树不得含 Y 载体），实际含 Y.Map` | `u.v` plain `{q:1}` |
| K12 (D4-b) | `ROOT.u.v：期望 Y.Map，实际 plain object` | `u.v` Y.Map |
| K14 (OQ-5) | `快照含结构树未声明字段 "tag"——拒绝静默丢键` | `ok:true` + EnrichmentB（含 tag）Y.Map |
| K13/G3 (F-bypass) | 绿（零翻转锁） | 保持绿 |
| N1/N4/N5 + P2 | 绿（值域拒绝、0 update、path 指向 payload） | 保持绿（未过度接受） |

## 7. Deferred verification（SA3 职责外，按设计移交）

- SA4 对最终 diff 的正式静态评审（门 8b 由 SA4 复核）；SA7 动态终验；SA9/SA10 PR/CI 裁决。
- 跨仓 nomic-server e2e（HTTP 204/400/503 映射）与依赖链升级：不在本票（SA6 §12.1）。
- Host/Controller 登记（SA8 B1/B10）：issue #486 评论登记 R-batch / R-legacy / R-dead；
  AC2 登记口径限定**单操作链式**、排除批量信封兄弟 set 形态；向 PR #485 转达基线 D6/L8 指针修正
  （非阻塞）。
- `prepareCommit` 非根死分支清理（R-dead）另票；存量错误载体迁移指引（R-legacy）另票。

## 8. Deviations or blockers

| # | 事项 | 说明 / 处置 |
|---|---|---|
| D-1 | **`rootEntries` 结构形态前置判定顺序**（相对设计 §7.5 字面「先 `normalizeSite`」的实现顺序调整） | 首次门 7 实测出现 1 个既有测试回归：`packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts:643`（SA7 注入路径 δ，**DENY 路径，不得修改**）锁定「`structure.node=42` 手造派生物 → `replaceSchemaAndRoot` 裸 throw → **DOCRT-E206**」；若先 `normalizeSite`，会在 kind 对表处以 `DerivedInvariantError` 抛出 → 被 schema-replace 收编为 E204，**改变既有 throw 通道**（违反「既有 throw 文案/通道逐字不变」硬约束）。处置：`rootEntries` 先做**结构形态前置判定**（`resolve` + `root` 解包后 kind ∉ {map, union} → 既有裸 `throw new Error('ROOT 结构节点非 map 形（手造派生物）')`，文案逐字），再 `normalizeSite` 双树对表。合法形态（map/union）行为与设计完全一致；`materialize`/`replace`（E200）与 `schema-replace`（E206）双通道均保持原样。复测：该测试 11/11 绿；门 7 496 files / 6123 tests 全绿。零设计语义变化，登记为**实现顺序细节**，供 SA4 复核。 |
| D-2 | 门 3 / 门 4 补充的 `exit 1` 为 **base 同款 runner 噪声**，非本票红 | 以**同命令**在 base `c3ea497`（`git stash -u` 临时移开全部改动）运行：base 同样 4 条 `Unhandled Source Error`（`packages/ws-replication/test/ws-replication-issue421-edge-factory-api.test-d.ts:94/115/305/343` TypeCheckError）、同样 exit 1；恢复后 sha256 与备份一致。终判以门 6/7 根命令为准（0 Type Errors / exit 0）。 |
| D-3 | 临时诊断 probe | 实现期在 `packages/doc-runtime/.probe486.mts` 建立过只读 schema/plan 探针（读取 `parseVfsl`/`evaluate`/`planMutationBoundary` 输出），均已删除；终态 `git status` 无 `probe-*` 文件。 |
| D-4 | 临时 `git stash` | 仅用于门 3 的 base 等价复跑：先 `tar` 备份全部改动到 `/tmp/sa3-486-backup/`，`git stash push -u` → base 运行 → `git stash pop`；恢复后逐文件 sha256 与备份一致；**无 commit / 无修改历史**。 |
| D-5 | pnpm 环境例外 | 系统 pnpm v11.28.5 与 `devEngines.packageManager=pnpm@10.28.2` 不符（corepack 拒绝）；全部 pnpm 调用用 `/tmp/sa3-pnpm-10.28.2/bin` 前置（仓外 wrapper）。无仓级 shim、无 `package.json` 引擎/`devEngines` 改动。 |

无 BLOCKER；无 ALLOW 范围外改动；无 DB/公共 API/稳定码/形状变化。

## 9. Suggested commit message（供 Controller 选择；SA3 不执行 commit）

```
fix(#486): doc-runtime union 构造节点改由 payload 值驱动

- detached-build: BuildSite 双树构造位 + rootBuildSite/resolveBuildSite/childBuildSite/
  elementBuildSite；buildUnion/rootEntries 取声明序首个按值合法成员（D2/D4，无合法成员
  回落首可构造 + parity 锚；选中成员失败直接返回其 issue）；值合法性经公共
  applyMutationAtBoundary 合成边界 set（零新公共 API、vfsl 零 diff）
- mutation: navigateLive 行为零变化（navigateSteps(readTerminal)）+ navigateLiveForSet
  （set 终点不读旧值、不做终点视角匹配——ADR-0007 #237 条款 4(iii)，(F) E205 入口封闭）；
  prepareCommit 死分支最小可编译修订
- mutation-local: S7 七处构造点改由 proposed 边界值驱动（节点不再取自导航结果）
- extract/carrier/materialize: D6 注释修正（行为零变化）；design record R2.5 回写
- version: @nomicore/doc-runtime 0.3.1 → 0.3.2（lockfile 零 diff）
- tests: issue #486 契约 25 条 + A-6 CASES +14 与维度 2 载体拓扑 helper（P1 D2 parity）
```

---

# SA3 实现报告 — iteration 1（SA4 MINOR 收口）

> dispatch `sa-719ed2c5-2c6c-4862-867b-d986378c3a12`（role `mabf-sa3`，phase `implementation`，
> iteration 1）。输入：SA4 实现评审 `wiki/raw/task_issue-486_sa4_review.md` §10（verdict `approve`，
> 0 BLOCKER / 0 MAJOR）+ 冲突门 `clear`（`requiresConflictRecheck=false`）。iteration-0 变更集完整
> 保留（worktree 未 commit，HEAD 仍 `c3ea4977ab5e05c7a501d36a794870a6ff7edebd`）。
> **本轮为小机械收口**：只落实 SA4-m1 / m2 / m3 三条 MINOR 的逐字 Required change；零决策面改动、
> 零范围扩张、零新增路径、零新公共 API、版本仍 0.3.2。**不处理**（任务明示出范围）SA4-m4（不可达
> 防御姿态差异）、SA4-m5（iteration-0 的 `git stash` 记录方式）、SA4-m6（私有符号命名）。
> Issue #486 comments 仍为 **0**（iteration-0 实读；本轮无新评论输入）。
> 环境同 iteration 0：全部 `pnpm` 调用前置 `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`（pnpm 10.28.2）。

## I1-1. 三条 MINOR 收口（逐字落 Required change）

| Finding | 落位 | 本轮改动 | 验收 |
|---|---|---|---|
| **SA4-m1** | `packages/doc-runtime/src/mutation.ts:541-558` | ① `navigateLiveForSet` 不再返回 `navigateSteps(…, false)` 的裸 `LiveStep`：改为 `const step = navigateSteps(…); return { node: step.node };`——声明类型 `{ node: StructureNode }` 与实际返回对象**一致**（运行时不再携带语义误导的父位 `live`）；② docblock 原文「返回 `{ node }` 仅为与 `navigateSteps` 同形」改写为「仅返回终段**结构节点** `{ node }`（`navigateSteps` 在 `readTerminal=false` 下的 `live` 是末步**未推进**的父位载体，语义与本 seam 无关，故不返回），且**不用于构造**」 | 类型/注释与实际一致；唯一调用点 `mutation-local.ts:615` 只消费 `kind === 'fail'`（从未读 `.value`）⇒ 行为零变化；门 1（K10 覆盖本 seam）+ 门 2 + 门 3 + 门 6 + 门 7 全绿 |
| **SA4-m2** | `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts:243` | `walkSite` map 分支 `if (childLive === undefined) return;` → **`continue`**（注明「仅跳过本键，不中断整条 walk」）：`undefined` 视同缺席（present 惯例）时只跳过当前兄弟键，剩余兄弟键继续检查，符合 walk 语义。（前一行的 `childStructure/childValue === undefined` 分支仍为 `return`——其 `expect(…).toBe(true)` 已先行失败必抛，该行不可达，且不在 SA4-m2 的 Required change 内，故不扩面。） | 合法基线不可达该分支（builder 不写 `undefined`、extract 视同缺席）⇒ 零行为变化；A-6 矩阵 **69/69 绿**（门 2）、契约 25/25 绿（门 1）、doc-runtime 44 files / 994 tests 绿（门 3） |
| **SA4-m3** | ① `wiki/raw/task_doc-runtime-materialize-root_design.md` R2.5 块（L1040-1042）；② `wiki/raw/task_issue-486_design.md` §7.5 实现段注记（L306）；③ 同设计 §14 映射表新增末行（L716） | 两处写入同一句实现注记：「**结构形态前置判定（R2-M1）先于 `normalizeSite`，以保持手造派生物 E200/E206 既有通道**」（R2.5 块 + §7.5 各一句，含合法形态行为不变限定）；§14 新行 `SA4-m3` 记录落位与「文档-only，零决策变化」 | 文本一致；**零代码变化**（本项不触任何源码）；仅两 markdown 产物 diff |

**范围纪律**：三条均为 SA4 §10 的逐字口径，未替换为自拟方案；未修改任何评审/契约/冲突/决策产物，
未改 owner 基线，未触碰零翻转锁测试，未改 DENY 路径。

## I1-2. Changed path set（Controller 精确 staging 清单）

**本轮（iteration 1）实际触碰 5 条路径**（★）：

| # | Path | 类型 | ALLOW entry（设计 §11） | 本轮改动（★ = iteration 1 触碰） |
|---|---|---|---|---|
| 1 | `packages/doc-runtime/src/mutation.ts` | tracked M | ✅ 第 2 行 | ★ **SA4-m1**：`navigateLiveForSet` 返回 `{ node: step.node }` + docblock 澄清 `live` 为父位且不返回 |
| 2 | `packages/doc-runtime/test/issue-486-carrier-topology-helper.ts` | untracked 新建 | ✅ 第 9 行 | ★ **SA4-m2**：map 分支 `return` → `continue` |
| 3 | `wiki/raw/task_doc-runtime-materialize-root_design.md` | tracked M | ✅ 第 11 行 | ★ **SA4-m3**：R2.5 块实现注记一句 |
| 4 | `wiki/raw/task_issue-486_design.md` | untracked（流水线产物） | ✅ 第 12 行（「含后续评审修订轮原位更新」） | ★ **SA4-m3**：§7.5 实现注记一句 + §14 映射表 SA4-m3 行 |
| 5 | `wiki/raw/task_issue-486_sa3_impl.md` | untracked（本报告） | ✅ 第 12 行 | ★ 追加本「iteration 1」节（iteration-0 内容零改写） |
| 6 | `packages/doc-runtime/src/detached-build.ts` | tracked M | ✅ 第 1 行 | iteration 0（未变） |
| 7 | `packages/doc-runtime/src/mutation-local.ts` | tracked M | ✅ 第 3 行 | iteration 0（未变） |
| 8 | `packages/doc-runtime/src/extract.ts` | tracked M（仅注释） | ✅ 第 4 行 | iteration 0（未变） |
| 9 | `packages/doc-runtime/src/carrier.ts` | tracked M（仅注释） | ✅ 第 5 行 | iteration 0（未变） |
| 10 | `packages/doc-runtime/src/materialize.ts` | tracked M（仅注释） | ✅ 第 6 行 | iteration 0（未变） |
| 11 | `packages/doc-runtime/package.json` | tracked M（恰一行） | ✅ 第 7 行 | iteration 0：`0.3.1` → `0.3.2`（未变） |
| 12 | `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | untracked 新建 | ✅ 第 8 行 | iteration 0（未变） |
| 13 | `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | tracked M | ✅ 第 10 行 | iteration 0（未变；本轮零触碰） |

即：**分支完整变更集 = 13 路径**（tracked M 9 + untracked 4），与 iteration-0 §3 的 12 路径相比
**仅新增 `wiki/raw/task_issue-486_design.md`**（本轮 SA4-m3 按 dispatch 明示与设计 ALLOW 第 12 行
允许其原位更新；iteration 0 时该产物由上游 SA 写入、SA3 未触碰，故未列）。**无新增代码/测试路径**。

## I1-3. 门复跑（本轮真实输出与 exit code）

> 运行入口同 iteration 0：定向 vitest 前置 `NODE_OPTIONS=--conditions=nomicore-source`，`pnpm` 前置
> `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`。日志在 `/tmp/sa3-i1-gate*.log`（临时证据，不入仓）。

| 门 | 命令 | 结果 | 证据 |
|---|---|---|---|
| 1（契约 25） | `vitest run packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | **exit 0**：`Test Files 1 passed (1)` / **`Tests 25 passed (25)`** / `Type Errors no errors`（含 K10——本 seam 唯一调用链） | `/tmp/sa3-i1-gate1-contract.log` |
| 2（A-6 矩阵 69） | `vitest run packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | **exit 0**：**`Tests 69 passed (69)`** / `Type Errors no errors`（既有 40 + 新增 14 + A-1…A-5/A-7；维度 2 helper 生效；m2 后合法基线零行为变化） | `/tmp/sa3-i1-gate2-a6matrix.log` |
| 3（doc-runtime 套件） | `vitest run packages/doc-runtime` | **exit 0**：**44 files / 994 tests passed**，`Type Errors no errors` | `/tmp/sa3-i1-gate3-docruntime.log` |
| 3（base 等价，本轮 fresh） | 只读导出副本：`git archive c3ea497 \| tar -x -C /tmp/sa3-i1-base` → `pnpm install --frozen-lockfile --prefer-offline`（exit 0）→ **同命令**运行 | **exit 0**：**43 files / 955 tests passed**，`Type Errors no errors` ⇒ 增量 **+1 file / +39 tests**（contract 25 + A-6 14） | `/tmp/sa3-i1-base-install.log`、`/tmp/sa3-i1-gate3-base.log` |
| 6（根 typecheck） | `pnpm typecheck` | **exit 0**；15 个 tsc 项目全绿；`grep -c "error TS"` = **0** | `/tmp/sa3-i1-gate6-typecheck.log` |
| 7（根 test） | `pnpm test` | **exit 0**：**496 files / 6123 tests passed**，`Type Errors no errors`，无 `ELIFECYCLE`（与 iteration-0 终态同数——本轮零新增用例） | `/tmp/sa3-i1-gate7-roottest.log` |
| 8（卫生） | 见 I1-4 | 全部成立 | 命令输出见下 |

**关于 iteration-0 记录的 4 条 runner 噪声（D-2 更新）**：本轮 doc-runtime 套件（worktree）与
base 只读副本（`c3ea497`，**同命令**）**均 exit 0 / 0 Type Errors，未复现** `ws-replication-issue421-
edge-factory-api.test-d.ts:94/115/305/343` 的 4 条 `TypeCheckError` 噪声（两份日志均零 `TypeCheckError`
命中）。该文件属 DENY `packages/ws-replication/**`，且与 base **字节同一**：
`sha256 = 8f2912b7f0cca659814f03abc95728cc3539b0644c988c2babffd5e2898174ef`（worktree 与
`git show c3ea497:…` 双向一致）⇒ 噪声为 iteration-0 环境/收集态的瞬态，与本票改动无因果；本轮门 3、
门 6、门 7 均为 **exit 0**，无隐藏失败。

## I1-4. 门 8（卫生 + 零 diff 集；tracked + untracked 两查）

| 检查 | 结果 |
|---|---|
| `git diff --check` | **exit 0**（无输出） |
| 零 diff 集 Z = `docs/adr docs/vfsl docs/protocols docs/integration CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/install-verify.ts packages/doc-runtime/src/fatal.ts packages/doc-runtime/src/replace.ts packages/doc-runtime/src/create-initial-document.ts packages/doc-runtime/src/schema-replace.ts` | `git diff --name-only -- Z` **空（exit 0）**；`git status --short --untracked-files=all -- Z` **空（exit 0）** |
| `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` | **无命中（exit 1）**；`it.fails` 仅出现在两处**注释说明**（「零 `it.fails`/skip/only」），无实际 API 调用 |
| `git diff --name-only` | 恰 9 条 tracked M（I1-2 第 1/3/6–13 行），无扩面 |
| `git status --porcelain --untracked-files=all` | 仅 I1-2 的 ALLOW 路径 + 上游流水线产物（`task_issue-486.md` / `_sa4_review.md` / `_sa6_contract.md` / `_sa2_review.md` / `_conflict_report.md` / `_relevant_decisions.md` / `_dispatch.md`）；**无 `probe-*`、无临时文件** |
| `packages/doc-runtime/package.json` diff | 仍**恰一行**：`- "version": "0.3.1"` / `+ "version": "0.3.2"`（本轮零触碰；未出现迭代外版本变化） |
| DENY 零翻转锁测试 | 零 diff（`git diff --name-only -- packages/doc-runtime/test/` 仅 `issue-237-…`）；根门 7 实测全绿：`runtime-replace-schema-sa7-dynamic`(11)、`materialize-root`(59) / `-rev2`(23)、`replace-root-content`(13)、`create-initial-document`(9)、`issue-482`(14+32)、`issue-350-*` / `issue-436-*` / `issue-441-*`、`public-surface-guard`(6) / `public-surface-type-guard.test-d.ts`(14) |

## I1-5. Residual deviations（本轮无新增）

| # | 事项 | 状态 |
|---|---|---|
| D-1 | `rootEntries` 结构形态前置判定先于 `normalizeSite` | **不变**（零代码改动）；本轮按 SA4-m3 已写入设计记录 R2.5 块 + 设计 §7.5 + §14，文档与实现现已一致 |
| D-2 | iteration-0 门 3 的 4 条 base 同款 runner 噪声 | **本轮未复现**（worktree 与 fresh base 副本均 exit 0、0 Type Errors；噪声文件与 base 字节同一）⇒ 判为瞬态环境噪声，非本票引入 |
| D-3 | 临时诊断 probe | 本轮无；`git status` 无 `probe-*` |
| D-4 | iteration-0 的 `git stash` 基线等价 | 本轮**未再使用 stash**：base 等价改用 `git archive c3ea497` 只读副本（`/tmp/sa3-i1-base`），工作树零扰动的等价证据；SA4-m5 本身为观察项、无 Required change，此处仅为记录方式，不构成范围动作 |
| D-5 | pnpm 环境例外 | 不变（`/tmp/sa3-pnpm-10.28.2/bin` 前置；无仓级 shim / 引擎改动） |
| — | SA4-m4 / m5 / m6 | 任务明示**不在本轮范围**，未触碰（无代码、无注释、无测试改动） |

无 BLOCKER；无 ALLOW 范围外改动；无公共 API / 稳定码 / 形状 / 版本变化（0.3.2 保持）；无 commit / push /
rebase / PR。

## I1-6. Deferred verification（不变，SA3 职责外）

- SA4 对最终 diff 的复核（m1 返回面 / m2 语义 / m3 文本）；SA7 动态终验（含 D-1 前置判定后的 E200/E204/E206
  分级与 SA7 δ 通道）；SA9/SA10 PR/CI 裁决。
- 根门数字可复现性由 SA7 复跑核对（本轮 496 files / 6123 tests / 0 Type Errors 已实测）。
- 跨仓 nomic-server e2e、R-batch / R-legacy / R-dead 登记等按 iteration-0 §7 移交项不变。

## I1-7. Suggested commit message（不变；供 Controller 选择）

沿用 iteration-0 §9 的 message；本轮三条 MINOR 属同一变更集的收口（m1 内部返回面 + m2 测试 helper
语义 + m3 设计记录注记），无需单列条目。若 Controller 希望显式标注，可在 message 末尾追加一行：
`- review: SA4 m1/m2/m3 收口（navigateLiveForSet 返回面、helper walk continue、R2.5/§7.5 注记）`。

---

# SA3 实现报告 — iteration 2（SA9 m1–m5 / SA10 m1–m3 MINOR 收口）

> dispatch `sa-5a775ade-b597-4d00-8dea-f14ba1926c16`（role `mabf-sa3`，phase `implementation`，
> iteration 2）。输入：SA9 `wiki/raw/task_issue-486_sa9_standards_review.md` §3（0 BLOCKER /
> 1 MAJOR = B14 最终 diff 冲突复查流程门，由 Controller 另派 SA8 关闭；m1–m5 MINOR）+ SA10
> `wiki/raw/task_issue-486_sa10_spec_review.md` §7（approve；0 BLOCKER / 0 MAJOR；m1–m3 MINOR）
> + 本轮 dispatch 的逐字 Required change。
> Branch `mabf/issue-486`，HEAD `17b3237846853a965c2f12b04456477eb7dab91a`（交付 diff base
> `c3ea497`）**不变**；**未 commit / amend / push / rebase / 创建 PR**。本轮只收 8 条 MINOR：
> **零决策面改动、零范围扩张、零新增路径、零新公共 API、版本仍 0.3.2、零翻转锁测试零修改**。
> Issue #486 唯一 Controller 登记评论 `7314137827`（`updated_at 2026-12-01T14:22:10Z`），
> 无 Owner 反馈（本轮无新评论输入）。环境沿用：全部 `pnpm` 前置
> `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`（pnpm 10.28.2）。

## I2-1. 逐项收口表（1–8，全部落地）

| # | Finding | Reviewer 逐字 Required change | 落位（worktree 行锚） | 结果 |
|---|---|---|---|---|
| 1 | **SA9-m1**：`task_issue-486_design.md:335-341` 仍显示 `return navigateSteps(...)` 并称 `{ node }` 仅同形 | 伪代码/叙事改为交付契约 `return { node: step.node }`，`live` 作为**未推进父位**故意不返回；附 A 若重复旧形状一并修 | `wiki/raw/task_issue-486_design.md` §7.7 伪代码改为 `const step = navigateSteps(…, false); return { node: step.node };`；docblock 改为「仅返回终段结构节点 `{ node: step.node }`（readTerminal=false 的 `live` 是末步**未推进**的父位载体，语义与本 seam 无关，故不返回）」；段后说明补同句；附 A `navigateLiveForSet` 签名注释补「仅返回 `{ node: step.node }`，末步未推进 `live` 不返回」 | ✅ 文档与交付源码 `mutation.ts:549-558` 逐字一致；附 A 复核**未**重复旧 `return navigateSteps` 形状（仅签名），仍补注释锁死返回契约 |
| 2 | **SA9-m2**：`detached-build.ts:361-369` 把 `leaf`/`plain` 同组，`(plain, union)` 被接受而 docblock/设计闭集称其抛错 | 二选一：收窄 union 接受至 `structure.kind === 'leaf'`，或明确登记额外防御姿态 | 取**收窄**：`normalizeSite` leaf/plain 分支把 `value.kind === 'union'` 从公共条件移出，改为 `(structure.kind === 'leaf' && value.kind === 'union')`（`(plain,array)` 保持）；docblock 闭集文本不变 | ✅ 与 docblock/设计 §7.3 允许对表逐字一致；`(plain,union)` 落入既有 `DerivedInvariantError`（两树分歧类）；合法派生（`evaluate` 产物）行为逐字不变 |
| 3 | **SA9-m3**：`detached-build.ts:251-255` / `:157-162` 回落循环 `continue` 跳过缺席成员 | 用同一 `memberSite`/哨兵路径替换跳过，使稀疏手造派生不得静默降级为非哨兵 `TypeError` 或被其它成员接受；若零翻转锁翻转则**仅回退本项**并报告 | `rootEntries` 回落循环改为 `rootEntries(derived, memberSite(n, j), …)`；`buildUnion` 回落循环改为 `buildValue(derived, memberSite(site, j), …)`；删除两处 `member`/`memberValue` 读取与 `continue` | ✅ 缺席成员 → `memberSite` 的 `DerivedInvariantError`（哨兵）在到达 `firstIssue!.…` 或后续成员前抛出；**零翻转锁测试零翻转**（见 I2-3 门 4：21 files / 312 tests 全绿；doc-runtime 994 全绿；根 6123 全绿） |
| 4 | **SA9-m4**：`detached-build.ts:109-112`「六个调用方零 diff」过宽 | 改为「六个**调用表达式**逐字不变」（调用方文件 `materialize.ts`/`mutation.ts` 有允许的注释/导航改动） | `buildTopEntries` 头注改为：「签名不变 ⇒ 六个调用表达式逐字不变；`materialize.ts`/`mutation.ts` 的允许注释/导航改动不改任一调用表达式」 | ✅ 复核：`git diff c3ea497 -- packages/doc-runtime/src` 无任何 `buildTopEntries(...)` 调用表达式增删；6 个调用点仍在 `schema-replace.ts:237` / `install-verify.ts:101` / `materialize.ts:137` / `mutation.ts:441` / `replace.ts:127` / `create-initial-document.ts:154` |
| 5 | **SA9-m5**：`task_doc-runtime-materialize-root_design.md:404-418` §4.3 ROOT-union 循环仍实现首构造胜，而 `:413` 行注称「首个按值合法成员胜」 | 二选一：把该块显式标记为历史并前向指针到 §4.4/R2.5，或更新伪代码展示值驱动分支先于 legacy 回落 | 取**历史标记 + 前向指针**：§4.3 `rootEntries` 段前新增「历史说明（issue #486 修订后，必须与 §4.4 / R2.5 合并阅读）」——实际实现两阶段（先 `pickUnionMember` 值驱动，仅 P1 不可达回落域进入该循环；结构形态前置判定先于 `normalizeSite`），规范定义见 §4.4/R2.5，本段仅保留回落语义历史记录；`:413` 行注改回「回落分支：首个构造成功成员胜（#486 前全量语义；值驱动分支见 §4.4/R2.5）」 | ✅ 行注/伪代码/指针内部一致；R2.5 修订位置表同步改写（不再声称行注被改为值驱动） |
| 6 | **SA10-m1**：新契约文件未逐用例显式断言 proposed 全量 oracle | 为共同助手增加显式 proposed + `expectedOracleOk` 参数（或每案等价前置），成功案 oracle=true、N1/N4/N5 oracle=false，覆盖 K3/K5 第二步与 G1/G2；静态搜索可见实际调用 | 新增 `expectProposedOracle(derived, proposed, expectedOk)`；`applyAndExpectSuccess` 统一断言 `true`（覆盖全部成功案，含 K3/K5 第二步、G1/G2、N2/N3、K13/G3）；`applyAndExpectFailure` 增 `proposed` + `expectedOracleOk` 参数；N1/N4/N5 与 P2 三处显式传 proposed + `false` | ✅ 每案先断言 `validateLogicalSnapshot(proposed)` = oracle 期望，再跑原成功/失败断言；主 A-6 决策等价 oracle 与既有断言全部保留；25/25 绿 |
| 7 | **SA10-m2**：P2 `issue.path` 允许退到 payload 父位，弱于合同「指向 payload 字段」 | 至少 `issue.path.length >= payloadPath.length` 并比较完整 `payloadPath` 前缀（允许 payload 内后代） | `expectValueDomainIssues` 收紧为 `toBeGreaterThanOrEqual(payloadPath.length)` + 逐段完整前缀比较；注释改为「不得退到 payload 父位」 | ✅ N1 精确 `['content','v']` 断言保留；N4/N5 与 P2 收紧后仍绿（实际生产 path 覆盖完整 payload 前缀） |
| 8 | **SA10-m3**：成本记录全局「≤2× 常数」超出已证 | 收窄为「每个 union 局部、固定 schema 下渐近同阶」（或给出确定性计数证据） | 收窄（docs-only）：materialize-root 设计 §4.4「试验成本」段 + R2.5 修订位置行；`task_issue-486_design.md` §0 成本行 / §7.9 表与口径注 / §13.1 `valueLegal` 风险行 / §14 映射行 | ✅ 全文 `≤2×` 均限定为「每个 union 局部」；明示嵌套 union 逐层复验 ⇒ **不主张**任意嵌套深度全局 ≤2×，全局仅主张固定 schema 下渐近同阶（数据规模维度） |

**范围纪律**：8 条均按 Reviewer 逐字口径落实；未替换为自拟方案；未修改 SA9/SA10/SA4 评审、SA6
契约、SA8 冲突/决策、SA2 评审、dispatch log；未改 owner 基线；未触碰任何零翻转锁测试；未改
DENY 路径。

## I2-2. 二选一方案的选择记录与理由

| Finding | 选择 | 理由（低风险判据） |
|---|---|---|
| SA9-m2 | **收窄代码**（`(plain,union)` → `DerivedInvariantError`），不选「文档登记额外防御姿态」 | ① 代码是被证伪的一方（docblock/设计 §7.3 已是闭集），收窄后三处文本/实现重新单源；② 另一方案要同时改 docblock 与设计两处契约文本去**扩大**接受域，为 `evaluate` 不可达、仅手造派生物可造的组合新增公开姿态，语义上更宽；③ 收窄是 1 行条件守卫，合法派生（结构/值两树同源）不可能出现 `(plain,union)`，行为面零变化（门 3/4/7 全绿实证） |
| SA9-m5 | **历史标记 + 前向指针**，不选「更新 §4.3 伪代码展示值驱动分支」 | ① §4.3 伪代码是 #483 基线旧签名示意（`rootEntries(node, snap, resolve)`），并非交付实现的完整签名；局部插入 `pickUnionMember` 会产生第三种伪代码变体、与 §4.4/R2.5 规范文本漂移；② 历史标记 + 指针不改变任何规范语义，且与 R2.5「修订位置表」的单源记录方式一致；③ docs-only、零代码/零测试影响 |

## I2-3. 门复跑（本轮真实输出与 exit code）

> 运行入口同前：定向 vitest 前置 `NODE_OPTIONS=--conditions=nomicore-source`，`pnpm` 前置
> `PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH`；日志在 `/tmp/sa3-i2-*.log`（临时证据，不入仓）。
> 本轮改动后**重新运行**（不是沿用 iteration 0/1 日志）。

| 门 | 命令 | 结果 | 证据 |
|---|---|---|---|
| 1（契约 25） | `vitest run packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | **exit 0**；`Test Files 1 passed (1)` / **`Tests 25 passed (25)`** / `Type Errors no errors` | `/tmp/sa3-i2-gate1-contract.log` |
| 2（A-6 矩阵 69） | `vitest run packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | **exit 0**；`Test Files 1 passed (1)` / **`Tests 69 passed (69)`** / `Type Errors no errors`（既有 55 + 新增 14，维度 2 全启用） | `/tmp/sa3-i2-gate2-a6matrix.log` |
| 3（doc-runtime 套件） | `vitest run packages/doc-runtime` | **exit 1**（唯一原因 = 4 条 base 同款 runner 噪声，见下）；`Test Files 44 passed (44)` / **`Tests 994 passed (994)`** / `Type Errors no errors` / `Errors 4 errors` | `/tmp/sa3-i2-gate3-docruntime.log` |
| 3b（base 等价，**只读 `git archive` 副本，未用 `git stash`**） | `git archive c3ea497 \| tar -x -C /tmp/sa3-i2-base` → `pnpm install --frozen-lockfile --prefer-offline`（exit 0；`Done in 482ms using pnpm v10.28.2`）→ **同命令** `vitest run packages/doc-runtime` | **exit 1**；`Test Files 43 passed (43)` / **`Tests 955 passed (955)`** / `Type Errors no errors` / 同样 **4 errors**（同一文件同 4 行）⇒ worktree 相对 base **+1 file / +39 tests**（contract 25 + A-6 14），退出码差异**不**来自本票 | `/tmp/sa3-i2-base-install.log`、`/tmp/sa3-i2-gate3-base.log` |
| 4（零翻转 + 连带面套件） | 显式 21 文件：`issue-482-union-boundary-audit-anchors`(14)、`issue-482-union-extract-deep-merge-contract`(32)、`issue-350-*`(12+10+4)、`issue-436-*`(8+17)、`issue-441-*`(18+27)、`apply-validated-mutation-fatal-contract`(4)、`apply-validated-mutation-nested-path-repro`(2)、`sa7-fatal-dynamic-verify`(8)、`public-surface-guard`(6)、`public-surface-type-guard.test-d.ts`(14)、`materialize-root`(59)、`materialize-root-rev2`(23)、`create-initial-document`(9)、`replace-root-content`(13)、`schema-replace-lifecycle-meta`(8)、`transaction-fatal-materialize-contract`(16)、`extract-union-trial`(8) | **exit 1**（同 4 条 base 噪声）；`Test Files 21 passed (21)` / **`Tests 312 passed (312)`** / `Type Errors no errors`；**零翻转锁翻转**（SA9-m3 因此保留，无需回退） | `/tmp/sa3-i2-gate4-zeroflip.log` |
| 6（根 typecheck） | `pnpm typecheck` | **exit 0**；15 个 tsc 项目全绿；`grep -c "error TS"` = **0** | `/tmp/sa3-i2-gate6-typecheck.log` |
| 7（根 test） | `pnpm test` | **exit 0**；**`Test Files 496 passed (496)` / `Tests 6123 passed (6123)`** / `Type Errors no errors`；无 `ELIFECYCLE` | `/tmp/sa3-i2-gate7-roottest.log` |
| 8（卫生 + 零 diff 集） | 见 I2-4 | 全部成立 | 命令输出见下 |

**关于门 3 / 3b / 4 的 4 条 `Unhandled Source Error`（如实记录，不冒充全绿）**：
`packages/ws-replication/test/ws-replication-issue421-edge-factory-api.test-d.ts:94:57 / 115:45 /
305:70 / 343:76` 的 `TypeCheckError: Expected 1 arguments, but got 0.`——仅出现在**带 typecheck 的
过滤运行**（定向文件或 `packages/doc-runtime` 目录）；只读 base 副本**同命令同样 4 条 / 同样
exit 1**，且该文件属 DENY、本票零 diff（sha256 `8f2912b7f0cca659814f03abc95728cc3539b0644c988c2babffd5e2898174ef`
与 `git show c3ea497:…` 双向一致）⇒ 判为 OQ-13 登记的 runner/过滤态噪声，非本票红。判据：
① 44/994 与 43/955 全部测试通过、`Type Errors no errors`；② 根门 7（包含同一批 test-d）为
**exit 0 / 6123 passed / 0 Type Errors**；③ 门 4 显式套件 312/312 全绿。iteration 1 曾记录同命令
exit 0；本轮复跑两次均稳定复现该过滤态噪声，故按「base 同款」如实登记，不掩盖。

## I2-4. 门 8（卫生 + 零 diff 集；tracked + untracked 两查）

| 检查 | 结果 |
|---|---|
| `git diff --check` | **exit 0**（无输出） |
| 零 diff 集 Z = `docs/adr docs/vfsl docs/protocols docs/integration CONTEXT.md pnpm-lock.yaml package.json domains packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/install-verify.ts packages/doc-runtime/src/fatal.ts packages/doc-runtime/src/replace.ts packages/doc-runtime/src/create-initial-document.ts packages/doc-runtime/src/schema-replace.ts` | `git diff --name-only -- Z` **空（exit 0）**；`git status --short --untracked-files=all -- Z` **空（exit 0）**；`src/index.ts` / `docs/adr/` / `packages/vfsl/**` 均零 diff |
| `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` | **无命中（exit 1）**；`it.fails` 仅两处**注释**说明（本契约文件头注 + A-6 既有注释），无实际 API 调用 |
| `git diff --name-only -- packages/doc-runtime/src`（本轮相对 HEAD） | 恰 **1** 个：`detached-build.ts`（`mutation.ts` / `mutation-local.ts` / `extract.ts` / `carrier.ts` / `materialize.ts` 本轮零 diff；分支相对 base `c3ea497` 仍为交付的 6 个源文件） |
| `git diff --name-only -- packages/doc-runtime/test/`（本轮相对 HEAD） | 恰 **1** 个：`issue-486-union-payload-driven-contract.test.ts`；**零翻转锁测试零 diff**（`issue-237-…` 与 issue-350/436/441/482 AH 锚均零 diff） |
| `packages/doc-runtime/package.json` | 仍 `0.3.2`（本轮零 diff；相对 base 仅 `0.3.1 → 0.3.2` 一行） |
| `pnpm-lock.yaml` | 零 diff；消费方仍 `workspace:*`（`namespace-runtime/package.json:22`、`namespace-registry/package.json:25`、`apps/yjs-server/package.json:20`） |
| `buildTopEntries` 签名行 | 零 diff；6 个调用表达式逐字不变（`git diff c3ea497` 无 `buildTopEntries(...)` 调用行 `-`/`+`） |
| `git status --porcelain --untracked-files=all` | 仅 I2-5 的 4 个本轮路径 + 本报告 + 上游产物；**无 `probe-*`、无临时文件、无 `.mabf*`** |
| `git show --stat HEAD` | HEAD 仍 `17b3237`（20 路径交付），本轮未 commit / amend / push |

## I2-5. Changed path set（Controller staging 精确清单）

**本轮（iteration 2）相对 HEAD `17b3237` 实际触碰 = 5 路径**（Controller staging 即此 5 条）：

| # | Path | 类型 | ALLOW entry（设计 §11） | 本轮改动 |
|---|---|---|---|---|
| 1 | `packages/doc-runtime/src/detached-build.ts` | tracked M | ✅ 第 1 行 | SA9-m2（`normalizeSite` union 收窄）/ m3（两处回落循环改 `memberSite`）/ m4（头注措辞） |
| 2 | `packages/doc-runtime/test/issue-486-union-payload-driven-contract.test.ts` | tracked M | ✅ 第 8 行（新建文件） | SA10-m1（`expectProposedOracle` + 逐案 proposed/oracle）/ m2（P2 path 收紧） |
| 3 | `wiki/raw/task_issue-486_design.md` | tracked M | ✅ 第 12 行（含后续评审修订轮原位更新） | SA9-m1（§7.7 + 附 A）/ SA10-m3（§0 / §7.9 / §13.1）/ §14 映射行 |
| 4 | `wiki/raw/task_doc-runtime-materialize-root_design.md` | tracked M | ✅ 第 11 行 | SA9-m5（§4.3 历史标记 + 前向指针）/ SA10-m3（§4.4 成本段 + R2.5 行） |
| 5 | `wiki/raw/task_issue-486_sa3_impl.md` | tracked M | ✅ 第 12 行 | 追加本「iteration 2」节（iteration 0/1 内容零改写） |

**非本轮、SA3 未触碰、不应由本轮 staging 的流水线产物**：
`wiki/raw/task_issue-486_dispatch.md`（M，round start 已存在的 Controller 更新）、
`wiki/raw/task_issue-486_sa9_standards_review.md`（??，只读输入）、
`wiki/raw/task_issue-486_sa10_spec_review.md`（??，只读输入）。

**分支完整交付集 = 已提交 20 路径（`git show --stat HEAD`）+ 本轮 5 路径**；本轮无新增
代码/测试路径、无公共 API、无版本变化（0.3.2 保持）。

## I2-6. 未应用项 / 残余观察（deliberate non-application）

- **8 条 MINOR 全部应用，无跳过项。** 不适用「未应用」清单。
- **残余观察（不属 SA9-m3 的逐字 Required change，故意不扩面）**：零成员手造 union
  （`structure.members.length === 0` 且值侧同长）绕过两处回落循环体，仍可能在 `firstIssue!.message`
  处以非哨兵 `TypeError` 结束。SA9-m3 的实证向量是「稀疏/等长的成员数组在 `continue` 处被跳过」
  ——该向量已被 `memberSite` 完全消除（循环非空时必抛哨兵）。为零成员追加守卫需在 builder 新增
  一个 `DerivedInvariantError`/E204 throw 点，超出本轮逐字 Required change，且空 union 不可由
  `parseVfsl`/`evaluate` 产出（手造派生物专属），故**不应用**，如实登记供 SA4/SA8 知悉。
- **SA9-m2 / SA9-m5 的另一备选**已在 I2-2 记录（均为低风险取舍，非未实施项）。

## I2-7. Suggested commit message（供 Controller 选择；SA3 不执行 commit）

沿用 iteration 0 §9 / iteration 1 I1-7 的 message。本轮 8 条 MINOR 属同一变更集收口，无需
单列条目；若 Controller 希望显式标注，可在 message 末尾追加一行：

`- review: SA9 m1–m5 / SA10 m1–m3 收口（design 返回契约与 §4.3/成本措辞、normalizeSite union 收窄、
回落 memberSite 哨兵、契约 proposed oracle 与 P2 path 收紧）`
