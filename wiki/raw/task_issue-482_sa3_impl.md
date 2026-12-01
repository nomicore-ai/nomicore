# SA3 Implementation Report — issue #482

- 任务：**bug** — `extractYjsSnapshot` union 提取改为「接受成员视角键空间深合并」+ mutation-local 边界快照消费面审计（换根导航加固）
- dispatch：`sa-787ea033-d159-4538-bbdd-f4f822fd9e30`（role `mabf-sa3`，phase `implementation`，iteration 0，实现交付）→ `sa-8eaa28fc-0b03-4030-a6b9-f7dac036eed9`（role `mabf-sa3`，phase `implementation`，iteration 1，delivery-gate 闭环：**仅本报告与设计记录两处文本修订，零生产/测试代码变更**，见 §12）
- Worktree：`/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482`，base `6517fa4aa803d90badcf457b74caba719dc15689`，交付/评审 HEAD `0cdebe5de2cae2eb7b90e1229c914403e4c277b4`（实现 commit `139e006`）
- 状态：**实现完成，验证门 1–8 已执行并如实登记**；**delivery review iteration 1 已闭环 SA10-M-01**：在按 `packageManager` 固定 pnpm 10.28.2、且子进程 CLI 不会命中系统 pnpm v11 的环境下，本 HEAD 根 `pnpm test` = **exit 0（495/495 files、6084/6084 tests、Type Errors no errors）**、根 `pnpm typecheck` = exit 0（见 §7 门 3 / 门 4 闭环证据）；门 8 登记已由 Host/Controller 执行并回填（T1 `#483` / 评论 `7308451966`，见 §9.4）。未 commit / push / 建 PR / 派发其他 SA。

---

## 1. Inputs consumed

| 输入 | 版本 / 事实 | 消费方式 |
|---|---|---|
| `wiki/raw/task_issue-482_design.md` | **iteration 1**（829 行）：K1–K8、R-1…R-14、`probeUnion`/`admitsPath` 规格、ALLOW/DENY、验证门 1–8、§15 修订映射 | 实现唯一权威（代码行为逐条对照） |
| `wiki/raw/task_issue-482_sa6_contract.md` | approve；契约文件 32 用例（HEAD 15 红/17 绿）；A-6 7 增补（HEAD 6 红/44 绿） | 红灯契约输入（未改断言面） |
| `wiki/raw/task_issue-482_conflict_report.md` + `_relevant_decisions.md` | SA8：clear；RA1–RA3 必须；R1–R18 绑定约束 + §五 不可越界 8 条 | 实现纪律与验证门扩集（R1 / R14） |
| `wiki/raw/task_issue-482_sa2_review.md` | **iteration 1 复评：approve（0 BLOCKER / 0 MAJOR / 2 MINOR：N-1 / N-2）** | N-1（文本残留）→ 门 8 T1 正文按真实行为修正；N-2（AH-5(b) 非区分性锚）→ **已落实到锚文件** |
| `wiki/raw/task_issue-482.md` + Owner 评论 `7302861101` | `updated_at 2026-12-01T06:25:47Z`，MEMBER；票面「裁决」节权威 | 裁决①–⑤：并集提取 / 深合并 / 出口不变 / 非 ADR 回写 / 审计并入 |
| HEAD 源码 | `extract.ts` / `mutation.ts` / `mutation-local.ts` / `fatal.ts` / `install-verify.ts` / `detached-build.ts` / `resolve.ts`；vfsl `validate-patch.ts` `drillStep` | 逐行核对实现点与抛出点归属 |
| 设计记录 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | 回写目标（docs/AGENTS.md：`wiki/raw/` 非规范） | K6 回写（§7.8 A 表逐项 + R2.4 节） |
| `wiki/raw/task_issue-482_sa9_standards_review.md`（delivery gate，iteration 0，dispatch 时 untracked） | SA9 **approve**（0 BLOCKER / 0 MAJOR / 4 MINOR）：S9-1 gate-8 回填 / 最终 reviewed HEAD 证据；S9-2–S9-4 为其余 MINOR | 本 iteration 处置 S9-1（§9.4）；S9-2–S9-4 不在本 iteration 授权写集（§12） |
| `wiki/raw/task_issue-482_sa10_spec_review.md`（delivery gate，iteration 0，dispatch 时 untracked） | SA10 **reject**（1 MAJOR / 3 MINOR）：SA10-M-01 根 `pnpm test` 非全绿（唯一阻断）；m-01 test-d 归因、m-02 §9.4 回填、m-03 R2.4 口径 | 本 iteration 逐项闭环（§12） |

## 2. Existing worktree reconciliation

实现前工作区已有 **SA6 的未提交产物**（属本票既有输入，SA3 保留、未改断言面）：

| 既有改动 | 处理 |
|---|---|
| `packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`（untracked，32 用例） | **原样保留**（DENY：断言面冻结）；实现后由 15 红转 32/32 绿 |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`（A-6 的 7 个 #482 增补 + fixture + 注释） | 原样保留；仅按设计 §13.2 B **追加 5 个** #482 用例 |
| `packages/doc-runtime/test/extract-union-trial.test.ts`（受裁决修订：两处投影期望改为并集） | 断言保留（设计 §13.2 / §7.3 裁定不可回退）；仅按设计 ALLOW 润色头注（清 #73 时代「构造性红灯」陈旧段落，SA2 观察 6） |
| `wiki/raw/task_issue-482_*`（design / sa6 / conflict / decisions / sa2 / brief / dispatch） | 只读输入，零修改 |

**Delivery review iteration 1 增量**：Host 在 dispatch 时工作区额外提供两份未跟踪评审输入 `wiki/raw/task_issue-482_sa9_standards_review.md` / `wiki/raw/task_issue-482_sa10_spec_review.md`（只读消费，零修改）；本 iteration 只修改 §12 列出的两个路径（本报告 + 设计记录），未触碰任何生产/测试代码。

TDD 顺序（红 → 绿）已实际执行：

1. **红灯确认（实现前，HEAD 生产源码）**：`NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` → `Test Files 2 failed (2)`；`Tests 21 failed | 61 passed (82)`（契约 15 红 + A-6 6 红，与 SA6 记录一致）。
2. **实现后**：同命令 → `2 passed (2)`；`Tests 82 passed (82)`（32 + 50）；新增锚文件 14/14 绿。

## 3. Changed paths

| Path | Design section | Change |
|---|---|---|
| `packages/doc-runtime/src/extract.ts` | §7.1 / §7.2 / §7.5 / §7.8 B | `walkUnion` 重写：试验全部成员不短路；≥1 接受 → 单接受者直返、多接受者 `mergeUnionViews` 深合并（对象递归 / 数组按下标 / 标量·XML 取首；键序确定性；一律 `putSnapshotKey`；投影族 / 数组长度分歧 throw → E100）；出口 2/3 逐字不变。新增私有 `mergeUnionViews` + `classifyView`。头注 :8–13 回写（含「非方案 C」澄清）；`walk` docblock 修正陈旧 `readLogicalValueAtPath 复用本遍历器` 表述（RA6） |
| `packages/doc-runtime/src/mutation.ts` | §7.6.3 | 新增 `@internal` `UnionViewMismatchError extends DerivedInvariantError`（构造器覆写 `this.name`）；新增私有 `matchesView` / `admitsPath` / `probeUnion`（**零 throw**）/ `renderPath`；`resolveNode` 重写为「非抛出探测 + 唯一抛出点（最外层两处，`hint` 可选）」；`navigateLive` 循环改为索引循环并传 `resolveNode(…, path.slice(i))`（终点解析不传 hint）；头注加 R-6/R-7/R-12/R-13 一行 |
| `packages/doc-runtime/src/mutation-local.ts` | §7.6.3 | 新增私有 `navOrReject`（仅捕获 `UnionViewMismatchError` → `failIssue([...prefix])`，其余原样上抛）；S7 四处 `navigateLive`（array legacy / union array / union 父位 / union 目标位）逐一改道，`kind==='fail'` 直接返回；头注加一行 |
| `packages/doc-runtime/package.json` | §12 / K7 | `"version": "0.3.0"` → `"0.3.1"`（恰一行；`pnpm-lock.yaml` 零 diff） |
| `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts` | §13.2 A + §10.2 | **新建**，14 个 `it`：AR-1(a)(b)、AR-2、AR-3、AH-1、AH-3、AH-2(a)(b)(c)、AH-4、AH-5(a)(b)、AD-13、AX-1（AH-5(b) 按 SA2 N-2 改用同视角深路径区分性锚） |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | §13.2 B | A-6 `CASES` 追加 **5** 个 #482 用例（Record\|封闭 set 新动态键 / union 数组目标 array-insert 异形元素 / 全可选兄弟 R-6 / 嵌套 union ref R-12 / 数值段步入 union 数组 R-13）；SA6 的 7 个增补与注释不动 |
| `packages/doc-runtime/test/extract-union-trial.test.ts` | §12 / §15.1 观察 6 | **仅头注润色**（清 #73 时代「静态 import 即失败」陈旧段落 + import 注释改述公共接缝纪律）；断言零改动 |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | §7.8 A 表 + §7.8 RA7 | 逐项回写（状态行 / 摘要 3 / D5 / D11 / D13 / §4.3 union 行 253 / §4.5.1 注记 / §4.5.2 伪代码+三出口 / §4.5.3 第 3 点重写+第 4 点 / §4.5.4 终止性注记 / §4.9 / §4.10 / §5 R2.4 注记 / §6 B11 + 新增 B19–B21 / INV-4·INV-8 / §10 R2.4 登记块 / §11 ALLOW 三测试文件）；文末新增「R2.4 发布后修订轮回写」节（含「本修复**不是** ADR-0003 被否的『联合方案 C（字段并集超集）』」澄清、§4.5.4 终止性、#237 设计记录 L222 交叉引用注记 RA7） |
| `wiki/raw/task_issue-482_sa3_impl.md` | 本报告 | 新建 |

**零改动集（DENY / 红线）**：`docs/adr/**`、`docs/vfsl/**`、`CONTEXT.md`、`docs/protocols/**`、`docs/integration/**`、`pnpm-lock.yaml`、`packages/vfsl/**`、`packages/namespace-runtime/**`、`packages/namespace-registry/**`、`apps/**`、`packages/doc-runtime/src/index.ts`、`packages/doc-runtime/src/fatal.ts`、其余相邻 src（`install-verify`/`detached-build`/`schema-replace`/`read`/`create-initial-document`/`carrier`/`resolve`）、SA6 契约断言面、其余测试、下游包、`wiki/raw/task_237_design.md`、其余 `wiki/raw/**`。

## 4. SA2 Finding 落实

| Finding | 严重度 | Implementation | Result |
|---|---|---|---|
| M-1（iteration 0，已由设计 iteration 1 闭环） | MAJOR | `probeUnion` 非抛出探测（递归不提前终止，覆盖 S-1 嵌套 union ref）；`hint = 剩余路径`（`path.slice(i)`，覆盖 S-2 数值段与更深消歧）；R-7 文案只陈述导航事实（无「非法」、无稳定码） | 落实：AH-4 / AH-5(a)(b) / AH-2(a)(b)(c) 全绿；代码审查核对抛出点唯一 |
| M-2（iteration 0，设计 iteration 1 裁定让渡） | MAJOR | 本票不加固终段构造：T1 (A)–(E) + RA3 两极性随门 8 登记（§9.2） | 落实（登记文本见 §9.2；代码零越界） |
| **N-1**（iteration 1，MINOR） | MINOR | **设计文本残留（SA1 owned）**：`T1 (B)(C)` 的「后续嵌套写 E204」是 iteration 0 `preferKey` 单段规则下的推论；#482 后该后续写为 **S6/R-7 领域拒绝（ok:false，HEAD 为 E204）**。SA3 未改设计文件（非本票回写范围）；**门 8 T1 正文按 SA2 N-1 修正后的真实行为撰写**（§9.2 中 (B)(C) 已注明「#482 后 400」） | 处理（报告层修正）；建议 SA1 把设计 §7.6.4/§7.6.5/§10.5/§14.1 五处同步（不影响本实现） |
| **N-2**（iteration 1，MINOR） | MINOR | AH-5(b) 改为同视角深路径区分性锚：`type ROOT = { u: { a?: { x?: number } }[] \| { a?: { y?: number } }[] }`、seed `{u:[{a:{}}]}`、`set u.0.a.y=1`（两成员视角皆 `[{a:{}}]`；单段/仅提取修复下必红；含 R-13 绿） | **已落实**（锚文件 AH-5(b) 14/14 绿；不再使用设计 iteration 1 的非区分性示例 `[{a:{y:1}}]`） |

## 5. File scope check

| Changed path | ALLOW entry | Purpose |
|---|---|---|
| `packages/doc-runtime/src/extract.ts` | ALLOW（§12） | K1/K2/K4/K6：`walkUnion` 并集深合并 + 头注 |
| `packages/doc-runtime/src/mutation.ts` | ALLOW（§12） | §7.6.3：R-6/R-7/R-12/R-13/R-14 导航 seam |
| `packages/doc-runtime/src/mutation-local.ts` | ALLOW（§12） | §7.6.3：`navOrReject` + 四处改道 + 头注 |
| `packages/doc-runtime/package.json` | ALLOW（§12） | K7：0.3.0 → 0.3.1（恰一行） |
| `packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts` | ALLOW（§12，新建） | §13.2 A 审计裁决锚（14 `it`） |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts` | ALLOW（§12） | §13.2 B：A-6 追加 5 个 #482 用例 |
| `packages/doc-runtime/test/extract-union-trial.test.ts` | ALLOW（§12，断言冻结） | 仅头注润色（SA2 观察 6） |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | ALLOW（§12） | K6 / R12：设计记录回写（非 ADR） |
| `wiki/raw/task_issue-482_sa3_impl.md` | 实现报告位（skill 固定产物） | 本报告 |

> **Delivery review iteration 1 的文件范围**：仅修改 `wiki/raw/task_issue-482_sa3_impl.md`（报告）与 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`（SA10-m-03 文本收窄）两个路径，二者均在本表 ALLOW 范围内；`git diff --name-only` 在本次工作区恰好只输出这两条。**零生产/测试代码、零 package.json/lockfile/规范/ADR 改动**（§12）。
>
> 未发现需要越出 ALLOW 的改动；无「先停下说明」事项。`extract.ts` 中 `makeRefResolver` docblock（现 :300-305）仍含 #75 时代「read.ts 的 readLogicalValueAtPath 导航消费」旧表述——该处**不在 K6/RA6 明列范围（设计只列 :88-89）**，未改，仅登记为观察项（E10③ 规定检查为「命中行不含『复用本遍历器』」，该行不含该措辞）。

## 6. 绑定纪律核对（R1–R18 / RA3 / R10 / R15 / R16 / R17）

| 约束 | 实现事实 |
|---|---|
| **R1** 零 ADR / 规范 / lockfile / vfsl / 下游 / 公共面 diff | 门 6 零 diff 集输出为空（§7 门 6） |
| **R2** INV-4 构造性保持 | `extract.ts` / `mutation.ts` 零 `discriminator` 读取（`grep -n discriminator` 仅注释）；契约 F 组绿（全 doc-runtime 955/955） |
| **R3** 非方案 C | 派生表示 / any-of / vfsl 零 diff；锚 AX-1 锁定「并集快照仍被 validate 按值拒绝（未知字段）」 |
| **R4** 出口 2/3 逐字不变；单接受者直返 | `walkUnion` 出口 2/3 代码逐字保留；`accepted.length === 1 ? accepted[0] : mergeUnionViews(...)`；契约 E 组 / E-0 组绿 |
| **R5** E204 触达集只收窄、R-7 不可分离 | `UnionViewMismatchError` 仅 `resolveNode` 最外层两处抛出；`navOrReject` 只捕获该子类；AH-2(a) 证明非法基线为 400 零写入（不抛） |
| **R6 / R16** R-6 家族让渡登记（两极性 + RA3 类 3 新进入点） | T1 正文（§9.2）含 (A)–(E)；RA3 两极性：极性(i) 宽容构造 → 错误载体提交（(C) ≥3 成员为**本票新进入点**，HEAD 为 E204 零写入）；极性(ii) 严格构造 → F7 400 误拒（(A)）；(C) **未描述为预存在** |
| **R7** D4 让渡措辞不扩大 | §9.1 原文逐字（仅「未被任何结构接受成员声明的键」） |
| **R8** 公共面零变化 | `src/index.ts` 零 diff；`UnionViewMismatchError` 仅 `mutation.ts` 包内 export（`index.ts` 零命中）；`public-surface*.test.ts` 绿 |
| **R9** vfsl 零改动 / 两树正交 | `packages/vfsl/**` 零 diff；`admitsPath` 只读结构树（`members`/`fields`/`element`/`kind`），不读 `derived.values` |
| **R10 / RA10** 双轨闸门不动、S5/S6 零改动、抛出点归属 | `mutation-local.ts:305/404` 闸门与 S5/S6 零改动；`navigateLive` L522/L535/L543 与 `childNodeOf` L596/L604 的既有 `DerivedInvariantError` 文本/通道零改动（仅行号位移）；`prepareCommit` L436/L461 死路径不改道 |
| **R11** 写槽映射零改动 | `packages/namespace-runtime/**` 零 diff；R-7 经 `!result.ok` 透传，无新稳定码（AH-2(a) 断言 `issue.code === undefined`） |
| **R12** 文档回写范围 | 仅设计记录 + 源码头注；历史评审节零改写；ADR-0007 无注记 |
| **R13** 跨票登记义务 | 门 8 文本见 §9（SA3 无发帖权限，登记归 Host/Controller） |
| **R14** 验证门 1–8 如实 | §7 全部门命令与输出；根 `pnpm test` 与 base 同命令对照 |
| **R15** R-7/R-14 文案纪律 | 两处文案「换根导航未找到『视角等于边界逻辑值[且子树可容许剩余路径 …]』的联合成员」；含「——无法定位写入位，零写入；可改为对该边界整体 set（kind=target）」；**无「非法」字样**（AH-2(a) 非法基线与 AH-2(c) 合法基线共用文案，两锚断言 `not.toContain('非法')`） |
| **R16** T1(C) 作为本票新进入点显式登记 | §9.2 (C) 明示「HEAD 为 E204 零写入；含 #482 R-6 后转为错误载体提交（逻辑值正确、载体相对按值合法成员错误）」——未描述为预存在 |
| **R17** 抛出点归属不变 | `grep UnionViewMismatchError`：仅 `mutation.ts:560`（类声明）/ `:652` / `:655`（`resolveNode` 最外层两处）；`probeUnion` / `admitsPath` / `matchesView` 内零 throw；既有 8 处 `DerivedInvariantError`（mutation.ts :188/:302/:451/:482/:532/:543/:550/:702/:707 与 mutation-local 全部）文本与位置语义零变化 |
| **R18** 哨兵类形态 | `extends DerivedInvariantError`；构造器 `this.name = 'UnionViewMismatchError'`；`navOrReject` 只捕获子类、其余原样上抛（漏接调用点仍落 E204）；四处调用点（array legacy / union array / union 父位 / union 目标位）逐一改道 |
| **RA3** 两极性如实登记 | 见 §9.2 T1 正文「两极性」段（(A)/(S-3) 严格构造 400 误拒；宽容构造错误载体提交，含 ≥3 成员新入口） |
| **R17/RA10 补充**：T1(C) 新入口性质 | R-6 把 HEAD 的即时 E204（namespace 503）转为「逻辑值正确的提交 + 载体相对按值合法成员错误」；相对 HEAD 是改善而非恶化，但属**新可观察行为**，已随 T1 登记 |

## 7. Verification

### 门 1 — doc-runtime `tsc`

| 命令 | 结果 | 证据 |
|---|---|---|
| `./node_modules/.bin/tsc -p packages/doc-runtime/tsconfig.json` | **exit 0（无输出）** | 实现后多次重跑均绿（含锚文件 / N-2 修订后最终态） |

### 门 2 — doc-runtime 目录测试全绿 + 零 fails/skip/only

| 命令 | 结果 | 证据 |
|---|---|---|
| `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime` | `Test Files 43 passed (43)`；**`Tests 955 passed (955)`**；`Type Errors no errors`；`Errors 4 errors`（跨包 `ws-replication` test-d 的 pre-existing 噪声，见下）；exit 1（由该 4 errors 触发） | `/tmp/gate2-final.log`（本会话） |
| 同上，在 **base worktree（HEAD `6517fa4`）** 以同一命令执行（对照） | `Test Files 41 passed (41)`；`Tests 897 passed (897)`；**同样 `Errors 4 errors`**（同一 `ws-replication-issue421-edge-factory-api.test-d.ts` 4 条） | base worktree 即时运行（`.worktrees/base-6517fa4`，已删除，无残留） |
| `grep -rnE "\b(it\|describe\|test)\.(fails\|skip\|only\|todo)\(" packages/doc-runtime/test/` | **空（exit 1）** | 整目录（m-1）；HEAD 该 grep 亦为空 |

**计数对账（实际统计，不照抄旧数）**：base HEAD `897` → SA6 落位（契约 32 + A-6 7 增补）`= 936` → 本票新增（锚文件 14 + A-6 增补 5）`= 955`（实测 955，与设计门 2 预期一致）。

### 门 3 — 根 `pnpm typecheck`

| 命令 | 结果 | 证据 |
|---|---|---|
| `node ~/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs typecheck`（pnpm 10.28.2；系统 shim 为 v11 会触发版本门，故用仓内缓存版本执行） | **exit 0**（15 个 tsconfig 全部通过） | `/tmp/gate3-typecheck.log` |
| **交付 HEAD 复确认（iteration 1，SA10-M-01 要求）**：`PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH node $HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs typecheck`（pinned-pnpm wrapper 环境，见门 4 闭环） | **exit 0**（15 个 tsconfig 全部通过，26s；`2026-12-01T19:00:23+08:00`→`19:00:49+08:00`） | `/tmp/sa3-gate3-final-pnpm10282.log`（含命令、HEAD、node/pnpm 版本与 `EXIT:0`） |

### 门 4 — 根 `pnpm test`（最终门；base 同命令对照）

> **历史记录（delivery review iteration 0，首次交付）**：本节表格与归因为首次交付时的**原始运行记录（exit 1）**，SA10-M-01 据此判 reject。原文保留、不改写历史；**闭环的 exit-0 证据见本节末尾「门 4 闭环」**。

命令（两侧逐字相同）：`node ~/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs test` → `NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck`

| 侧 | 结果 | 失败集合 |
|---|---|---|
| **base worktree**（`git worktree add .worktrees/base-6517fa4 6517fa4` + `pnpm install --frozen-lockfile`（pnpm 10.28.2，`pnpm-lock.yaml` 零 diff）） | `Test Files 9 failed | 484 passed (493)`；`Tests 32 failed | 5994 passed (6026)`；`Type Errors 4 failed`；exit 1 | 28 条环境类（见下）+ **4 条 `ws-replication` test-d `TypeCheckError`**（`ws-replication-issue421-edge-factory-api.test-d.ts`） |
| **本 worktree**（清 vitest tsc 增量缓存后冷跑） | `Test Files 8 failed | 487 passed (495)`；`Tests 28 failed | 6056 passed (6084)`；`Type Errors no errors`；exit 1 | 与 base **逐字相同的 28 条环境类**失败；0 条 test-d 类型错误 |
| 同命令定向对照（证明 test-d 噪声 pre-existing） | 两侧均执行 `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run --typecheck packages/ws-replication/test/ws-replication-issue421-edge-factory-api.test-d.ts` | **两侧均 `Tests 4 failed | 4 passed (8)`；`Type Errors 4 failed`（同一 4 条、同文件同行）——pre-existing，与本 PR 无因果** |

**28 条环境类失败的成因（两侧一致、pre-existing）**：`vfsl-codegen` / `vfsl` `schema-check` / `dsh-persistence` 的 CLI 测试以 `runPnpm(...)` 子进程调用**系统 `pnpm`（v11.28.5）**，而仓 `packageManager: pnpm@10.28.2` 版本门使其以 1 退出（`AssertionError: expected 1 to be +0`）。该噪声与代码无关，SA6 已登记同类环境事实（系统 shim 为 pnpm 11）；本报告如实登记、不改 `ws-replication` / CLI 测试。

**差异归因（如实；按 SA10-m-01 收窄）**：两侧失败数差 = 恰 4（base 有、本 worktree 无的 `ws-replication` test-d 类型断言）。**已确证的证据**：该文件零 diff，且同命令定向运行两侧同样 4 红（同一 4 条、同文件同行）——故该 test-d 缺陷为 pre-existing，与本 PR 无因果；本侧全量运行 `Type Errors no errors`。**高置信度假设（未被单变量实验钉死）**：全量运行中的差异可能与 vitest `tsc` 增量缓存（`node_modules/.pnpm/vitest@…/dist/tsconfig.tmp.tsbuildinfo`）有关；本次未执行「base 清缓存冷跑」等单变量实验，故不将缓存写成确定成因。方向仍为「本侧更干净」，**不引入任何新失败**。补充：iteration 1 在 pinned-pnpm 环境下的第二次全量复跑（未清 tsc 缓存）仍为 `Type Errors no errors`，差异方向可复现，但单一成因仍未被单变量实验钉死。测试净增对账：base 5994 → 本侧 6056 = +62 = 契约 32 + A-6 增补 12 + 锚文件 14 + 上述 test-d 4 条由 failed 变 passed。

**doc-runtime / 下游在最终门中全绿**：全量运行中 `packages/doc-runtime/**`、`packages/namespace-runtime/**`、`packages/namespace-registry/**`、`packages/vfsl/**`（除上述 CLI 测试）、`packages/ws-replication/**`（单元测试）全部通过。

#### 门 4 闭环 — delivery review iteration 1：pinned-pnpm 环境根 `pnpm test` = **exit 0**（SA10-M-01）

- **运行对象**：本 worktree HEAD `0cdebe5de2cae2eb7b90e1229c914403e4c277b4`（branch `mabf/issue-482`；HEAD 与实现/测试树未变，运行期间工作区唯一在途变更是本次 iteration 的 `wiki/raw` 文本编辑——非源码/测试代码，且无测试读取这两份文件）。
- **环境（临时、仓外，不入仓、零测试改动）**：
  - 临时 wrapper 目录 `/tmp/sa3-pnpm-10.28.2/bin/`（**worktree 之外**，不是仓内 shim）。其 `pnpm` 内容恰为：

    ```sh
    #!/bin/sh
    exec node "$HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs" "$@"
    ```

  - 该目录置于 `PATH` **首位**；因此任何 `pnpm` 解析——包括 CLI 测试内的 `spawnSync('pnpm', …)` 与 `spawn('pnpm', ['exec', …])` 子进程——都会命中 wrapper，最终执行 `packageManager` 固定的 pnpm 10.28.2 corepack 缓存入口；宿主/系统 pnpm v11.28.5 被遮蔽，不再触发 `packageManager` 版本门。
  - 顶层测试进程亦由同一 pinned pnpm 启动（`node $HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs test`）。
- **精确命令**：

  ```
  PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH \
    node "$HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs" test
  # package.json script: NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck
  ```

- **环境事实（日志头逐字记录）**：

  | 项 | 值 |
  |---|---|
  | started / finished | `2026-12-01T18:53:20+08:00` → `2026-12-01T19:00:06+08:00`（405s） |
  | node | `v24.13.0` |
  | repo `packageManager` | `pnpm@10.28.2` |
  | wrapper 解析的 pnpm（repo cwd 下 `pnpm -v`） | `10.28.2` |
  | 被遮蔽的 system/shadowed pnpm | `11.28.5` |
  | wrapper | `/tmp/sa3-pnpm-10.28.2/bin/pnpm` → `node $HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs` |

- **结果：exit 0**（日志尾逐字）：

  ```
   Test Files  495 passed (495)
        Tests  6084 passed (6084)
  Type Errors  no errors
     Duration  405.20s (transform 4.33s, setup 0ms, collect 45.22s, tests 304.02s, environment 52ms, prepare 18.06s, typecheck 9.09s)

  EXIT:0
  ```

- **逐项对账**：0 failed test file、0 failed test、0 typecheck error（`^ FAIL ` 失败文件行命中 **0** 次，`Test Files / Tests / Type Errors` 三条汇总行均为 passed / no errors；日志中唯一含 `FAIL` 子串的是测试标题里的 `NAMESPACE_CREATE_FAILED` 状态常量，非失败输出）；495 = 441 个运行时 `*.test.ts` + 54 个 `*.test-d.ts` typecheck 文件；6084 = 5809 运行时 tests + 275 typecheck tests。逐包与逐文件结果见附 A / 附 B。
- **iteration-0 的 28 条环境类失败已全部转绿**（同一批 pnpm CLI 子进程路径，逐文件）：

  | 文件 | 本次结果 | iteration-0 失败数 |
  |---|---|---|
  | `packages/vfsl-codegen/test/generate-cli-check.test.ts` | `✓ (8 tests)` | 8 |
  | `packages/vfsl-codegen/test/generate-union-member-docs.test.ts` | `✓ (33 tests)` | 3 |
  | `packages/vfsl-codegen/test/generate-semicolon-free.test.ts` | `✓ (12 tests)` | 2 |
  | `packages/vfsl-codegen/test/generate-alias-collision-guard.test.ts` | `✓ (4 tests)` | 1 |
  | `packages/vfsl-codegen/test/generate-error-message-tail.test.ts` | `✓ (4 tests)` | 1 |
  | `packages/vfsl/test/schema-check-cli.test.ts` | `✓ (6 tests)` | 6 |
  | `packages/dsh-persistence/test/dsh-probe-cli.test.ts` | `✓ (7 tests)` | 6 |
  | `packages/dsh-persistence/test/dsh-file-probe-determinism.test.ts` | `✓ (2 tests)` | 1 |
  | **合计** | **76 tests passed** | **28** |

- **未弱化任何断言**：本 iteration **零 test-code 变更**（`git diff` 只含本报告与设计记录）；未加 skip/only/filter、未改 fixture/oracle、未改变命令范围（仍是根 `pnpm test` 全量 + `--typecheck`）。分项快速验证 `PATH=… vitest run <8 个文件>` 亦为 `Test Files 8 passed (8)` / `Tests 76 passed (76)` / `Type Errors no errors` / exit 0（`/tmp/sa3-focused-pnpm10282.log`）。
- **原始日志**：`/tmp/sa3-gate4-final-pnpm10282.log`（803 行，含每条 test 的 `✓`），`sha256=3dd51d79dbb84fba5dd6a999f1895b234acbedeb5958e38647f47099c1701880`；逐文件结果见附 B。该日志可由上面的精确命令逐字复跑核对。
- **结论**：SA10-M-01 的闭环要求已达成——在 package-manager 版本被尊重、且子 CLI 不会拾取系统 pnpm v11 的环境下，本精确 HEAD 的根 `pnpm test` 为 **exit 0**，不再存在「28 failed」的红色根测试门。

#### 门 4 附 A — 逐包结果（来自上述同一次 exit-0 运行）

| Package | 运行时文件 | 运行时 tests | typecheck 文件 | typecheck tests |
|---|---|---|---|---|
| apps/yjs-server | 36 | 187 | 0 | 0 |
| domains/vfs3-assets | 1 | 6 | 2 | 25 |
| packages/clock | 4 | 31 | 1 | 7 |
| packages/doc-runtime | 39 | 927 | 4 | 28 |
| packages/dsh-persistence | 4 | 23 | 0 | 0 |
| packages/instance | 1 | 9 | 1 | 1 |
| packages/namespace-api | 13 | 125 | 0 | 0 |
| packages/namespace-diagnostic-log | 31 | 467 | 2 | 11 |
| packages/namespace-registry | 52 | 644 | 14 | 45 |
| packages/namespace-runtime | 54 | 564 | 9 | 24 |
| packages/persistence | 23 | 246 | 2 | 10 |
| packages/replication-protocol | 14 | 230 | 1 | 8 |
| packages/vfsl | 55 | 1223 | 5 | 16 |
| packages/vfsl-codegen | 10 | 109 | 2 | 10 |
| packages/vfsl-protocol | 1 | 1 | 4 | 58 |
| packages/ws-replication | 103 | 1017 | 7 | 32 |
| **合计** | **441** | **5809** | **54** | **275** |

#### 门 4 附 B — 逐文件结果（441 运行时 + 54 typecheck，逐字摘自同一次 exit-0 日志）

```
 ✓  TS  domains/vfs3-assets/test/vfs3-assets-migration.test-d.ts (6 tests)
 ✓  TS  domains/vfs3-assets/test/vfs3-assets-projection.test-d.ts (19 tests)
 ✓  TS  packages/clock/test/clock-contract.test-d.ts (7 tests)
 ✓  TS  packages/doc-runtime/test/issue-382-where-window-type-guard.test-d.ts (3 tests)
 ✓  TS  packages/doc-runtime/test/public-surface-type-guard.test-d.ts (14 tests)
 ✓  TS  packages/doc-runtime/test/read-logical-value-at-path-schema-independent.test-d.ts (4 tests)
 ✓  TS  packages/doc-runtime/test/read-logical-value-at-path-shape-budget.test-d.ts (7 tests)
 ✓  TS  packages/instance/test/instance.test-d.ts (1 test)
 ✓  TS  packages/namespace-diagnostic-log/test/identity.test-d.ts (9 tests)
 ✓  TS  packages/namespace-diagnostic-log/test/issue-393-file-log-runtime-emitter-for-surface.test-d.ts (2 tests)
 ✓  TS  packages/namespace-registry/test/issue-369-window-read-lease-surface.test-d.ts (2 tests)
 ✓  TS  packages/namespace-registry/test/issue-383-lease-where-type-guard.test-d.ts (3 tests)
 ✓  TS  packages/namespace-registry/test/issue-387-watch-map-lease-surface.test-d.ts (2 tests)
 ✓  TS  packages/namespace-registry/test/issue-388-watch-map-predicate-surface.test-d.ts (3 tests)
 ✓  TS  packages/namespace-registry/test/issue-390-watch-invalidation-surface.test-d.ts (3 tests)
 ✓  TS  packages/namespace-registry/test/registry-data-interface.test-d.ts (3 tests)
 ✓  TS  packages/namespace-registry/test/registry-phase5-bootstrap-reset-r2-surface.test-d.ts (4 tests)
 ✓  TS  packages/namespace-registry/test/registry-phase5-bootstrap-reset-surface.test-d.ts (5 tests)
 ✓  TS  packages/namespace-registry/test/registry-phase5-identity-surface.test-d.ts (5 tests)
 ✓  TS  packages/namespace-registry/test/registry-phase5-replication-session-surface.test-d.ts (5 tests)
 ✓  TS  packages/namespace-registry/test/registry-phase5-replication-surface.test-d.ts (6 tests)
 ✓  TS  packages/namespace-registry/test/registry-readdata-budget-passthrough.test-d.ts (2 tests)
 ✓  TS  packages/namespace-registry/test/registry-readdata-projection-text.test-d.ts (1 test)
 ✓  TS  packages/namespace-registry/test/registry-readdata-schema-red.test-d.ts (1 test)
 ✓  TS  packages/namespace-runtime/test/issue-383-window-where-type-guard.test-d.ts (3 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-close-lifecycle-type-guard.test-d.ts (3 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-data-interface.test-d.ts (4 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-mutate-data-type-guard.test-d.ts (4 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-readdata-projection-text.test-d.ts (2 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-readdata-schema-red.test-d.ts (2 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-readdata-shape-budget.test-d.ts (2 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-registry-internal-type-guard.test-d.ts (3 tests)
 ✓  TS  packages/namespace-runtime/test/runtime-replace-schema-type-guard.test-d.ts (1 test)
 ✓  TS  packages/persistence/test/persistence-issue-412-drain-surface.test-d.ts (5 tests)
 ✓  TS  packages/persistence/test/persistence-phase5-archive-surface.test-d.ts (5 tests)
 ✓  TS  packages/replication-protocol/test/codec-api.test-d.ts (8 tests)
 ✓  TS  packages/vfsl-codegen/test/generate-discriminated-narrow.test-d.ts (6 tests)
 ✓  TS  packages/vfsl-codegen/test/generate-number-literals.test-d.ts (4 tests)
 ✓  TS  packages/vfsl-protocol/test/vfsl-protocol-budget-access.test-d.ts (20 tests)
 ✓  TS  packages/vfsl-protocol/test/vfsl-protocol-deep-optional.test-d.ts (19 tests)
 ✓  TS  packages/vfsl-protocol/test/vfsl-protocol-empty-fail-closed.test-d.ts (3 tests)
 ✓  TS  packages/vfsl-protocol/test/vfsl-protocol-projection.test-d.ts (16 tests)
 ✓  TS  packages/vfsl/test/issue-435-elementwise-array.test-d.ts (0 test)
 ✓  TS  packages/vfsl/test/issue-440-elementwise-entry.test-d.ts (0 test)
 ✓  TS  packages/vfsl/test/render-projection-text.test-d.ts (5 tests)
 ✓  TS  packages/vfsl/test/resolve-schema-at-path-budget.test-d.ts (8 tests)
 ✓  TS  packages/vfsl/test/resolve-schema-at-path.test-d.ts (3 tests)
 ✓  TS  packages/ws-replication/test/ws-replication-api.test-d.ts (17 tests)
 ✓  TS  packages/ws-replication/test/ws-replication-issue299-api.test-d.ts (2 tests)
 ✓  TS  packages/ws-replication/test/ws-replication-issue420-session-host-api.test-d.ts (0 test)
 ✓  TS  packages/ws-replication/test/ws-replication-issue421-edge-factory-api.test-d.ts (8 tests)
 ✓  TS  packages/ws-replication/test/ws-replication-issue422-session-host-api.test-d.ts (2 tests)
 ✓  TS  packages/ws-replication/test/ws-replication-issue447-async-session-api.test-d.ts (0 test)
 ✓  TS  packages/ws-replication/test/ws-replication-issue451-gamma-surface-freeze.test-d.ts (3 tests)
 ✓ apps/yjs-server/test/phase5-mgmt-verbs-sa7.test.ts (5 tests) 39051ms
 ✓ apps/yjs-server/test/hub-restart-static-target-red.test.ts (1 test) 8336ms
 ✓ apps/yjs-server/test/phase5-three-instance-acceptance-red.test.ts (6 tests) 25039ms
 ✓ apps/yjs-server/test/host-namespace-delete-sa7-dynamic.test.ts (7 tests) 23078ms
 ✓ packages/vfsl/test/validate-patch-sa7.test.ts (22 tests) 23157ms
 ✓ packages/vfsl/test/validate-snapshot-sa7.test.ts (14 tests) 20554ms
 ✓ apps/yjs-server/test/host-namespace-delete-under-replication.test.ts (1 test) 17965ms
 ✓ apps/yjs-server/test/diagnostic-replay-host-lifecycle-red.test.ts (22 tests) 14181ms
 ✓ apps/yjs-server/test/rest-hosting-behavior.test.ts (5 tests) 10072ms
 ✓ apps/yjs-server/test/issue164-slice9-red.test.ts (10 tests) 7519ms
 ✓ apps/yjs-server/test/stdin-error-chain-red.test.ts (4 tests) 7158ms
 ✓ packages/namespace-registry/test/registry-surface.test.ts (12 tests) 4868ms
 ✓ packages/vfsl-codegen/test/generate-cli-check.test.ts (8 tests) 5037ms
 ✓ apps/yjs-server/test/smoke-skeleton-red.test.ts (5 tests) 4548ms
 ✓ packages/vfsl/test/validate-logical-snapshot.test.ts (29 tests) 4193ms
 ✓ apps/yjs-server/test/host-diagnostic-restart-resume.test.ts (1 test) 4137ms
 ✓ packages/ws-replication/test/ws-replication-sa7-r1-transport-auth.test.ts (5 tests) 4053ms
 ✓ apps/yjs-server/test/host-diagnostic-retention-sweep.test.ts (1 test) 4022ms
 ✓ apps/yjs-server/test/host-namespace-delete-diagnostic-link-red.test.ts (4 tests) 3804ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue171-real-transport.test.ts (4 tests) 3626ms
 ✓ apps/yjs-server/test/on-fatal-error-process-issue288.test.ts (1 test) 3524ms
 ✓ apps/yjs-server/test/host-trusted-replication-diagnostics.test.ts (1 test) 2710ms
 ✓ packages/doc-runtime/test/doc-runtime-surface.test.ts (2 tests) 2145ms
 ✓ packages/dsh-persistence/test/dsh-probe-cli.test.ts (7 tests) 2504ms
 ✓ packages/namespace-runtime/test/runtime-replace-schema-sa7-dynamic.test.ts (11 tests) 2154ms
 ✓ packages/vfsl/test/schema-check-cli.test.ts (6 tests) 2108ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue169-dynamic.test.ts (2 tests) 2282ms
 ✓ packages/vfsl-codegen/test/generate-union-member-docs.test.ts (33 tests) 2244ms
 ✓ packages/ws-replication/test/ws-replication-sa7-175-dynamic.test.ts (6 tests) 2162ms
 ✓ packages/namespace-registry/test/registry-phase5-replication-session-red.test.ts (22 tests) 1797ms
 ✓ packages/vfsl-codegen/test/generate-semicolon-free.test.ts (12 tests) 1715ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue170-real-transport.test.ts (2 tests) 1516ms
 ✓ apps/yjs-server/test/on-fatal-error-issue288.test.ts (9 tests) 1309ms
 ✓ packages/namespace-registry/test/registry-issue-226-red.test.ts (13 tests) 1218ms
 ✓ apps/yjs-server/test/issue164-sa7-dynamic.test.ts (6 tests) 1213ms
 ✓ packages/ws-replication/test/ws-replication-sa7-r2-transport.test.ts (2 tests) 1199ms
 ✓ apps/yjs-server/test/root-lock-atomic-reclaim-red.test.ts (8 tests) 1055ms
 ✓ packages/dsh-persistence/test/dsh-file-probe-determinism.test.ts (2 tests) 1370ms
 ✓ packages/namespace-runtime/test/runtime-registry-internal-seam-rev1.test.ts (20 tests) 943ms
 ✓ packages/namespace-registry/test/registry-phase5-replication-red.test.ts (16 tests) 907ms
 ✓ packages/namespace-runtime/test/runtime-mutate-root-sa7-dynamic.test.ts (4 tests) 919ms
 ✓ packages/namespace-registry/test/registry-sa7-phase5-dynamic.test.ts (4 tests) 759ms
 ✓ packages/vfsl-codegen/test/generate-int-range.test.ts (13 tests) 658ms
 ✓ packages/vfsl/test/parse-vfsl-sa7-supplementary.test.ts (8 tests) 615ms
 ✓ apps/yjs-server/test/persistence-drain-shutdown.test.ts (3 tests) 584ms
 ✓ apps/yjs-server/test/diagnostic-replay-host-lifecycle-sa7.test.ts (6 tests) 572ms
 ✓ packages/persistence/test/cordis-root-real-timer.test.ts (11 tests) 562ms
 ✓ packages/ws-replication/test/ws-replication-cordis-root-timers.test.ts (12 tests) 545ms
 ✓ packages/vfsl-codegen/test/generate-protocol-import.test.ts (5 tests) 496ms
 ✓ packages/ws-replication/test/ws-replication-cordis-baseline-lifecycle.test.ts (24 tests) 461ms
 ✓ packages/ws-replication/test/ws-replication-cordis-root-channel.test.ts (33 tests) 441ms
 ✓ packages/namespace-runtime/test/runtime-acceptance-fullchain.test.ts (8 tests) 411ms
 ✓ packages/namespace-runtime/test/runtime-root-schema-diagnostic-sa7.test.ts (16 tests) 379ms
 ✓ packages/ws-replication/test/ws-replication-issue287-real-transport.test.ts (1 test) 371ms
 ✓ packages/vfsl-codegen/test/generate-alias-collision-guard.test.ts (4 tests) 372ms
 ✓ packages/ws-replication/test/ws-replication-issue243-real-transport.test.ts (1 test) 371ms
 ✓ packages/vfsl-codegen/test/generate-error-message-tail.test.ts (4 tests) 367ms
 ✓ apps/yjs-server/test/lifecycle-watchdog-red.test.ts (1 test) 356ms
 ✓ packages/namespace-runtime/test/runtime-acceptance-degraded-two-adapter.test.ts (4 tests) 354ms
 ✓ packages/ws-replication/test/ws-replication-issue478-open-window.test.ts (26 tests) 332ms
 ✓ packages/persistence/test/doc-delete-sa7-realtime.test.ts (2 tests) 331ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-reopen-roll-repair.test.ts (52 tests) 325ms
 ✓ packages/vfsl-codegen/test/generate-number-literals.test.ts (7 tests) 304ms
 ✓ packages/ws-replication/test/ws-replication-issue450-flow-lifecycle.test.ts (22 tests) 293ms
 ✓ apps/yjs-server/test/ordered-shutdown-red.test.ts (2 tests) 291ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-strict-reader.test.ts (70 tests) 268ms
 ✓ packages/namespace-registry/test/issue-388-watch-map-predicate-red.test.ts (29 tests) 259ms
 ✓ packages/ws-replication/test/ws-replication-issue420-shim-matrix.test.ts (53 tests) 248ms
 ✓ apps/yjs-server/test/issue270-regression-anchors.test.ts (3 tests) 236ms
 ✓ packages/namespace-runtime/test/runtime-replication-session-round2-red.test.ts (17 tests) 229ms
 ✓ packages/namespace-api/test/rest-failure-contract-support.test.ts (9 tests) 231ms
 ✓ apps/yjs-server/test/diagnostic-replay-lease-completeness-red.test.ts (18 tests) 212ms
 ✓ packages/namespace-runtime/test/issue-383-window-where-composition-red.test.ts (54 tests) 200ms
 ✓ packages/ws-replication/test/ws-replication-observer-red.test.ts (32 tests) 190ms
 ✓ packages/ws-replication/test/ws-replication-sa6-hardening-g3-g4-red.test.ts (16 tests) 193ms
 ✓ packages/namespace-registry/test/issue-389-change-subscription-termination-red.test.ts (17 tests) 192ms
 ✓ packages/namespace-registry/test/issue-390-watch-invalidation-red.test.ts (14 tests) 192ms
 ✓ packages/namespace-api/test/rest-create-limits-contract.test.ts (23 tests) 188ms
 ✓ apps/yjs-server/test/app-config-red.test.ts (23 tests) 182ms
 ✓ packages/namespace-runtime/test/runtime-replace-schema-persistence.test.ts (2 tests) 185ms
 ✓ packages/namespace-diagnostic-log/test/strict-reader-lease.test.ts (18 tests) 185ms
 ✓ packages/namespace-runtime/test/runtime-replication-diagnostic-red.test.ts (15 tests) 175ms
 ✓ packages/ws-replication/test/ws-replication-issue423-sa7-dynamic.test.ts (5 tests) 171ms
 ✓ packages/ws-replication/test/ws-replication-issue479-open-window-lifecycle.test.ts (9 tests) 170ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-retention.test.ts (17 tests) 168ms
 ✓ packages/ws-replication/test/ws-replication-issue301-chunked-completeness-ac-red.test.ts (17 tests) 164ms
 ✓ packages/namespace-runtime/test/runtime-mutate-issue-237-hot-path-red.test.ts (4 tests) 148ms
 ✓ packages/ws-replication/test/ws-replication-issue244-sa7-dynamic.test.ts (11 tests) 160ms
 ✓ packages/namespace-registry/test/registry-sa7-phase5-bootstrap-reset-dynamic.test.ts (10 tests) 160ms
 ✓ apps/yjs-server/test/issue-393-manager-export-and-skill-docs-red.test.ts (6 tests) 171ms
 ✓ packages/doc-runtime/test/issue-382-where-window-contract-red.test.ts (76 tests) 161ms
 ✓ packages/namespace-runtime/test/runtime-acceptance-production-assembly.test.ts (2 tests) 158ms
 ✓ packages/ws-replication/test/ws-replication-issue254-timeout-recovery.test.ts (5 tests) 155ms
 ✓ packages/persistence/test/cordis-public-surface.test.ts (8 tests) 148ms
 ✓ packages/ws-replication/test/ws-replication-auth-lifecycle-red.test.ts (20 tests) 140ms
 ✓ packages/namespace-registry/test/issue-387-watch-map-tracer-red.test.ts (21 tests) 151ms
 ✓ packages/ws-replication/test/ws-replication-issue243-chunked-live.test.ts (16 tests) 137ms
 ✓ packages/doc-runtime/test/issue-441-record-fastpath-contract.test.ts (18 tests) 140ms
 ✓ packages/namespace-diagnostic-log/test/input-capture.test.ts (26 tests) 143ms
 ✓ packages/ws-replication/test/ws-replication-issue447-async-session-round.test.ts (15 tests) 138ms
 ✓ apps/yjs-server/test/ws-server-upgrade-admission.test.ts (3 tests) 139ms
 ✓ packages/persistence/test/file-persistence.test.ts (22 tests) 135ms
 ✓ packages/ws-replication/test/ws-replication-issue448-live-data-plane.test.ts (13 tests) 142ms
 ✓ packages/ws-replication/test/ws-replication-issue449-gamma-reconcile-chunked.test.ts (14 tests) 135ms
 ✓ apps/yjs-server/test/issue270-server-integration-red.test.ts (4 tests) 138ms
 ✓ packages/ws-replication/test/ws-replication-issue231-send-failure.test.ts (10 tests) 132ms
 ✓ packages/ws-replication/test/ws-replication-issue244-slot-reclaim-regression.test.ts (3 tests) 132ms
 ✓ packages/ws-replication/test/ws-replication-issue172-contract-anchors.test.ts (16 tests) 136ms
 ✓ packages/ws-replication/test/ws-replication-issue137-r2-red.test.ts (9 tests) 130ms
 ✓ apps/yjs-server/test/host-diagnostics-retirement-sa7-228.test.ts (2 tests) 131ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-sa7-dynamic.test.ts (10 tests) 130ms
 ✓ packages/namespace-registry/test/issue-442-lease-record-e2e-contract.test.ts (29 tests) 121ms
 ✓ packages/namespace-registry/test/issue-393-ndcl-self-binding-red.test.ts (9 tests) 127ms
 ✓ packages/doc-runtime/test/issue-348-guard-semantics-matrix.test.ts (92 tests) 124ms
 ✓ packages/namespace-runtime/test/runtime-mutate-root-persistence.test.ts (2 tests) 120ms
 ✓ packages/doc-runtime/test/apply-validated-mutation-operations.test.ts (21 tests) 117ms
 ✓ packages/namespace-runtime/test/runtime-registry-internal-seam.test.ts (5 tests) 117ms
 ✓ packages/namespace-runtime/test/runtime-schema-lifecycle-metadata.test.ts (15 tests) 119ms
 ✓ packages/dsh-persistence/test/dsh-profile-acceptance.test.ts (12 tests) 117ms
 ✓ packages/ws-replication/test/ws-replication-review-revisions-r1-r7-red.test.ts (14 tests) 120ms
 ✓ packages/namespace-registry/test/registry-create-diagnostic-sa7-dynamic.test.ts (10 tests) 119ms
 ✓ packages/ws-replication/test/ws-replication-issue300-chunked-sync-ac-red.test.ts (12 tests) 111ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue137-dynamic.test.ts (8 tests) 110ms
 ✓ packages/namespace-registry/test/registry-create-diagnostic-red.test.ts (16 tests) 111ms
 ✓ packages/namespace-registry/test/issue-389-sa7-dynamic-verification.test.ts (7 tests) 108ms
 ✓ packages/ws-replication/test/ws-replication-issue287-schema-rearm.test.ts (13 tests) 108ms
 ✓ packages/namespace-runtime/test/runtime-replication-sa7-dynamic.test.ts (4 tests) 105ms
 ✓ packages/namespace-runtime/test/runtime-root-schema-diagnostic-red.test.ts (14 tests) 97ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-r2-supplemental.test.ts (22 tests) 101ms
 ✓ packages/persistence/test/cordis-root-channel.test.ts (12 tests) 102ms
 ✓ packages/ws-replication/test/ws-replication-issue256-namespace-failed.test.ts (16 tests) 101ms
 ✓ packages/namespace-diagnostic-log/test/issues-projection.test.ts (23 tests) 98ms
 ✓ packages/ws-replication/test/ws-replication-issue245-ac-red.test.ts (10 tests) 101ms
 ✓ packages/namespace-runtime/test/issue-349-guard-e2e-competition.test.ts (17 tests) 101ms
 ✓ packages/ws-replication/test/ws-replication-issue244-ac-red.test.ts (14 tests) 98ms
 ✓ packages/ws-replication/test/ws-replication-r3-r4-regressions.test.ts (11 tests) 98ms
 ✓ packages/namespace-registry/test/registry-sa7-rev1.test.ts (6 tests) 99ms
 ✓ packages/namespace-runtime/test/runtime-readdata-projection-text-red.test.ts (32 tests) 96ms
 ✓ packages/namespace-runtime/test/runtime-replication-session-round2.test.ts (25 tests) 97ms
 ✓ apps/yjs-server/test/ws-replication-issue190-sa7-real-transport.test.ts (3 tests) 138ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-inline-sidecar.test.ts (9 tests) 93ms
 ✓ packages/ws-replication/test/ws-replication-issue423-observer-emission-split.test.ts (21 tests) 93ms
 ✓ packages/ws-replication/test/ws-replication-issue451-gamma-observability-anchor.test.ts (9 tests) 90ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-read-session.test.ts (9 tests) 97ms
 ✓ packages/replication-protocol/test/codec-fuzz-property.test.ts (5 tests) 113ms
 ✓ packages/ws-replication/test/ws-replication-issue418-edge-session-split-contract.test.ts (17 tests) 93ms
 ✓ packages/namespace-runtime/test/runtime-replace-schema-sequencer.test.ts (13 tests) 95ms
 ✓ packages/vfsl/test/spec-docs-anchor-m4-contract.test.ts (7 tests) 95ms
 ✓ packages/namespace-runtime/test/runtime-mutate-root-sequencer.test.ts (12 tests) 93ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-genesis-results.test.ts (9 tests) 91ms
 ✓ packages/ws-replication/test/ws-replication-issue254-ac-red.test.ts (6 tests) 89ms
 ✓ packages/ws-replication/test/ws-replication-issue420-session-host-round.test.ts (10 tests) 89ms
 ✓ packages/ws-replication/test/ws-replication-ac7-faults.test.ts (12 tests) 88ms
 ✓ packages/ws-replication/test/ws-replication-sa7-dynamic.test.ts (6 tests) 88ms
 ✓ packages/ws-replication/test/ws-replication-issue238-segmented-observation.test.ts (8 tests) 93ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-r2-policy-continuity.test.ts (13 tests) 89ms
 ✓ packages/namespace-diagnostic-log/test/record-vocabulary.test.ts (29 tests) 91ms
 ✓ packages/ws-replication/test/ws-replication-issue230-incremental-mutation.test.ts (2 tests) 85ms
 ✓ packages/ws-replication/test/ws-replication-sa7-hardening-dynamic.test.ts (8 tests) 85ms
 ✓ packages/namespace-diagnostic-log/test/schema-freeze.test.ts (13 tests) 90ms
 ✓ packages/namespace-registry/test/registry-phase5-bootstrap-reset-red.test.ts (19 tests) 84ms
 ✓ packages/ws-replication/test/ws-replication-issue176-red.test.ts (9 tests) 82ms
 ✓ packages/ws-replication/test/ws-replication-ac6-resync-close.test.ts (7 tests) 78ms
 ✓ packages/namespace-runtime/test/runtime-registry-internal-sa7-dynamic.test.ts (4 tests) 75ms
 ✓ packages/namespace-runtime/test/runtime-close-sa7-dynamic.test.ts (4 tests) 79ms
 ✓ packages/namespace-registry/test/issue-369-window-read-lease-contract-red.test.ts (33 tests) 81ms
 ✓ packages/ws-replication/test/ws-replication-reauth-lifecycle-red.test.ts (7 tests) 77ms
 ✓ packages/ws-replication/test/ws-replication-issue424-auth-parity.test.ts (7 tests) 78ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-namespace-deletion.test.ts (10 tests) 78ms
 ✓ packages/ws-replication/test/ws-replication-plugin.test.ts (15 tests) 77ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-mismatch-interference.test.ts (11 tests) 76ms
 ✓ packages/namespace-diagnostic-log/test/memory-adapter.test.ts (9 tests) 76ms
 ✓ packages/ws-replication/test/ws-replication-issue137-ac1-ac7-red.test.ts (4 tests) 73ms
 ✓ packages/namespace-registry/test/issue-437-lease-array-e2e-contract.test.ts (13 tests) 80ms
 ✓ packages/ws-replication/test/ws-replication-ac5-live.test.ts (7 tests) 78ms
 ✓ packages/namespace-registry/test/registry-sa7-cordis.test.ts (4 tests) 77ms
 ✓ packages/namespace-registry/test/registry-create.test.ts (47 tests) 76ms
 ✓ packages/namespace-diagnostic-log/test/strict-reader-materialize-unknown.test.ts (4 tests) 74ms
 ✓ packages/ws-replication/test/ws-replication-issue418-pending-window-matrix.test.ts (25 tests) 76ms
 ✓ packages/vfsl/test/render-projection-text.test.ts (144 tests) 74ms
 ✓ packages/namespace-registry/test/issue-383-lease-where-contract-red.test.ts (16 tests) 72ms
 ✓ packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts (55 tests) 71ms
 ✓ packages/namespace-runtime/test/runtime-replication-session.test.ts (30 tests) 74ms
 ✓ apps/yjs-server/test/third-party-composition-red.test.ts (3 tests) 72ms
 ✓ packages/ws-replication/test/ws-replication-spec-b1-b2-red.test.ts (5 tests) 72ms
 ✓ packages/ws-replication/test/ws-replication-sa7-round2-dynamic.test.ts (6 tests) 71ms
 ✓ packages/namespace-diagnostic-log/test/update-carrier.test.ts (10 tests) 69ms
 ✓ packages/namespace-api/test/rest-create-hub-contract.test.ts (17 tests) 68ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-retention-lease-gate.test.ts (8 tests) 74ms
 ✓ packages/ws-replication/test/ws-replication-issue424-cross-seam-round.test.ts (5 tests) 68ms
 ✓ packages/ws-replication/test/ws-replication-issue246-interop-matrix.test.ts (4 tests) 71ms
 ✓ packages/namespace-api/test/rest-create-validation-support.test.ts (8 tests) 67ms
 ✓ packages/ws-replication/test/ws-replication-ac1-ac2-open.test.ts (12 tests) 69ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-retention-deletion-windows.test.ts (5 tests) 72ms
 ✓ packages/namespace-diagnostic-log/test/vfsl-gate.test.ts (16 tests) 68ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-sa7-repair-io.test.ts (4 tests) 66ms
 ✓ packages/replication-protocol/test/codec-roundtrip-truncation.test.ts (8 tests) 66ms
 ✓ packages/namespace-diagnostic-log/test/emitter-isolation.test.ts (8 tests) 69ms
 ✓ packages/namespace-runtime/test/issue-350-batch-envelope-red.test.ts (7 tests) 67ms
 ✓ packages/namespace-runtime/test/runtime-readdata-shape-budget-red.test.ts (27 tests) 67ms
 ✓ packages/doc-runtime/test/issue-347-guard-envelope-red.test.ts (41 tests) 65ms
 ✓ packages/ws-replication/test/ws-replication-issue243-ac-red.test.ts (6 tests) 65ms
 ✓ packages/ws-replication/test/ws-replication-issue170-r1-r4-red.test.ts (7 tests) 65ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-retention-history.test.ts (7 tests) 64ms
 ✓ packages/ws-replication/test/ws-replication-issue171-red.test.ts (5 tests) 63ms
 ✓ packages/ws-replication/test/ws-replication-issue239-repro.test.ts (2 tests) 63ms
 ✓ packages/ws-replication/test/ws-replication-periodic-reconcile.test.ts (5 tests) 62ms
 ✓ packages/vfsl/test/resolve-schema-at-path-budget.test.ts (50 tests) 64ms
 ✓ packages/doc-runtime/test/issue-441-record-fastpath-control.test.ts (27 tests) 61ms
 ✓ packages/ws-replication/test/ws-replication-sa4-f1-f2-f3-red.test.ts (3 tests) 60ms
 ✓ packages/doc-runtime/test/read-logical-value-at-path-guards.test.ts (39 tests) 61ms
 ✓ packages/persistence/test/persistence-phase5-archive-red.test.ts (23 tests) 58ms
 ✓ packages/namespace-runtime/test/issue-347-guard-passthrough-red.test.ts (7 tests) 57ms
 ✓ packages/namespace-api/test/rest-create-request-validation-contract.test.ts (18 tests) 57ms
 ✓ packages/namespace-registry/test/registry-sa7-phase5-replication-dynamic.test.ts (4 tests) 58ms
 ✓ packages/ws-replication/test/ws-replication-issue424-lifecycle.test.ts (9 tests) 55ms
 ✓ packages/namespace-runtime/test/issue-369-window-read-composition-red.test.ts (17 tests) 57ms
 ✓ packages/namespace-runtime/test/runtime-replication-schema-rearm.test.ts (10 tests) 58ms
 ✓ packages/ws-replication/test/ws-replication-issue447-async-seam-fixture.test.ts (7 tests) 56ms
 ✓ packages/ws-replication/test/ws-replication-ac4-reconcile.test.ts (5 tests) 56ms
 ✓ packages/doc-runtime/test/materialize-root-rev2.test.ts (23 tests) 60ms
 ✓ packages/persistence/test/persistence-issue-412-drain-red.test.ts (27 tests) 56ms
 ✓ packages/namespace-diagnostic-log/test/file-adapter-layout.test.ts (17 tests) 52ms
 ✓ apps/yjs-server/test/node-hub-peer-live.test.ts (1 test) 56ms
 ✓ packages/ws-replication/test/ws-replication-sa6-hardening-g1-g2-red.test.ts (5 tests) 54ms
 ✓ packages/doc-runtime/test/materialize-root.test.ts (59 tests) 50ms
 ✓ packages/ws-replication/test/ws-replication-issue422-listen-false.test.ts (42 tests) 51ms
 ✓ packages/ws-replication/test/ws-replication-issue300-bulk-edge-ac.test.ts (6 tests) 51ms
 ✓ packages/ws-replication/test/ws-replication-issue447-async-session-api.test.ts (8 tests) 49ms
 ✓ packages/ws-replication/test/ws-replication-issue233-repro.test.ts (3 tests) 50ms
 ✓ packages/ws-replication/test/ws-replication-issue239-ac-red.test.ts (2 tests) 50ms
 ✓ packages/namespace-registry/test/registry-plugin.test.ts (9 tests) 51ms
 ✓ packages/namespace-registry/test/registry-create-diagnostic-code-source.test.ts (6 tests) 44ms
 ✓ packages/ws-replication/test/ws-replication-issue424-multi-worker.test.ts (4 tests) 50ms
 ✓ packages/persistence/test/memory-persistence.test.ts (42 tests) 46ms
 ✓ packages/namespace-runtime/test/issue-350-batch-shared-boundary.test.ts (2 tests) 51ms
 ✓ packages/namespace-diagnostic-log/test/issue-393-file-log-runtime-emitter-for-red.test.ts (5 tests) 47ms
 ✓ packages/doc-runtime/test/issue-350-batch-shared-boundary.test.ts (10 tests) 48ms
 ✓ packages/namespace-api/test/rest-observer-contract.test.ts (6 tests) 46ms
 ✓ packages/namespace-registry/test/registry-phase5-replication-session-round2-red.test.ts (12 tests) 47ms
 ✓ packages/namespace-runtime/test/runtime-p0-sequencer.test.ts (7 tests) 47ms
 ✓ packages/namespace-registry/test/registry-sa7-concurrency.test.ts (4 tests) 45ms
 ✓ packages/vfsl/test/validate-snapshot.test.ts (35 tests) 44ms
 ✓ packages/persistence/test/persistence-sa7-phase5-bootstrap-dynamic.test.ts (14 tests) 46ms
 ✓ packages/namespace-diagnostic-log/test/write-path-number-domain-closure.test.ts (12 tests) 46ms
 ✓ packages/namespace-runtime/test/runtime-readdata-schema-projection-red.test.ts (15 tests) 46ms
 ✓ packages/ws-replication/test/ws-replication-ac3-bootstrap.test.ts (4 tests) 46ms
 ✓ packages/doc-runtime/test/issue-350-batch-envelope-red.test.ts (12 tests) 42ms
 ✓ packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts (32 tests) 40ms
 ✓ packages/ws-replication/test/ws-replication-issue168-hello-timeout-close-peer-red.test.ts (3 tests) 42ms
 ✓ packages/namespace-runtime/test/runtime-sync-read-face.test.ts (4 tests) 40ms
 ✓ packages/namespace-registry/test/registry-delete-orchestration.test.ts (9 tests) 40ms
 ✓ packages/namespace-registry/test/registry-phase5-identity-red.test.ts (20 tests) 39ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue171-dynamic.test.ts (3 tests) 40ms
 ✓ packages/namespace-registry/test/issue-442-lease-record-e2e-control.test.ts (4 tests) 39ms
 ✓ packages/namespace-diagnostic-log/test/identity.test.ts (10 tests) 39ms
 ✓ packages/namespace-diagnostic-log/test/line-budget.test.ts (6 tests) 42ms
 ✓ packages/ws-replication/test/ws-replication-issue421-open-admission-pipeline.test.ts (40 tests) 41ms
 ✓ packages/ws-replication/test/ws-replication-issue238-repro.test.ts (1 test) 38ms
 ✓ packages/namespace-runtime/test/runtime-boundary-supplementary.test.ts (3 tests) 40ms
 ✓ packages/doc-runtime/test/issue-436-array-fastpath-contract.test.ts (8 tests) 38ms
 ✓ packages/namespace-runtime/test/runtime-replication-sa4-probe.test.ts (2 tests) 40ms
 ✓ packages/namespace-registry/test/issue-437-lease-array-e2e-control.test.ts (7 tests) 38ms
 ✓ packages/doc-runtime/test/issue-368-window-read-contract-red.test.ts (47 tests) 35ms
 ✓ packages/namespace-runtime/test/runtime-readdata-projection-text-control.test.ts (9 tests) 34ms
 ✓ packages/ws-replication/test/ws-replication-issue418-edge-session-split-structure.test.ts (9 tests) 37ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue168-dynamic.test.ts (3 tests) 34ms
 ✓ packages/ws-replication/test/ws-replication-issue169-backpressure-accounting-red.test.ts (19 tests) 36ms
 ✓ packages/namespace-runtime/test/runtime-readdata-schema-projection-control.test.ts (7 tests) 35ms
 ✓ packages/namespace-registry/test/registry-phase5-bootstrap-reset-r2-red.test.ts (10 tests) 34ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue170-minor3-observation.test.ts (1 test) 35ms
 ✓ packages/doc-runtime/test/issue-436-array-fastpath-control.test.ts (17 tests) 35ms
 ✓ packages/namespace-registry/test/registry-idle.test.ts (18 tests) 33ms
 ✓ packages/doc-runtime/test/read-logical-value-at-path-shape-budget.test.ts (33 tests) 32ms
 ✓ packages/persistence/test/file-persistence-sa7-dynamic.test.ts (4 tests) 35ms
 ✓ packages/vfsl/test/resolve-schema-at-path.test.ts (34 tests) 35ms
 ✓ packages/ws-replication/test/ws-replication-sa7-r2-supplement.test.ts (1 test) 34ms
 ✓ packages/namespace-api/test/rest-create-problem-contract.test.ts (8 tests) 32ms
 ✓ packages/ws-replication/test/ws-replication-issue282-schema-lifecycle.test.ts (1 test) 32ms
 ✓ packages/namespace-registry/test/registry-open.test.ts (32 tests) 32ms
 ✓ packages/namespace-api/test/rest-registry-failure-mapping-contract.test.ts (9 tests) 32ms
 ✓ packages/namespace-diagnostic-log/test/observer-isolation.test.ts (5 tests) 31ms
 ✓ packages/vfsl/test/docscope-guards.test.ts (6 tests) 31ms
 ✓ packages/namespace-api/test/rest-contract-support.test.ts (5 tests) 31ms
 ✓ packages/namespace-registry/test/readdata-docs-adr0016-sync-control.test.ts (35 tests) 31ms
 ✓ packages/namespace-registry/test/registry-phase5-bootstrap-reset-r2-internal.test.ts (16 tests) 30ms
 ✓ packages/namespace-runtime/test/runtime-close-lifecycle.test.ts (10 tests) 30ms
 ✓ packages/vfsl/test/resolve-schema-at-path-member-docs-control.test.ts (9 tests) 29ms
 ✓ packages/ws-replication/test/ws-replication-sa4-r4-1-red.test.ts (1 test) 28ms
 ✓ packages/ws-replication/test/ws-replication-sa4-issue171-review-red.test.ts (1 test) 28ms
 ✓ packages/vfsl/test/resolve-schema-at-path-member-docs.test.ts (16 tests) 27ms
 ✓ packages/doc-runtime/test/replace-root-content.test.ts (13 tests) 29ms
 ✓ packages/ws-replication/test/ws-replication-issue171-blockers.test.ts (1 test) 28ms
 ✓ packages/namespace-runtime/test/runtime-readdata-int-range.test.ts (10 tests) 25ms
 ✓ packages/doc-runtime/test/issue-482-union-boundary-audit-anchors.test.ts (14 tests) 27ms
 ✓ packages/vfsl/test/issue-440-elementwise-entry-contract.test.ts (26 tests) 26ms
 ✓ packages/namespace-registry/test/registry-persistence-contract.test.ts (2 tests) 28ms
 ✓ packages/namespace-registry/test/registry-phase5-replication-channels.test.ts (14 tests) 27ms
 ✓ packages/persistence/test/persistence-phase5-import-red.test.ts (14 tests) 28ms
 ✓ domains/vfs3-assets/test/vfs3-assets-tsdoc.test.ts (6 tests) 25ms
 ✓ packages/persistence/test/persistence-issue-412-drain-semantics.test.ts (9 tests) 25ms
 ✓ packages/namespace-api/test/rest-abort-boundary-contract.test.ts (5 tests) 28ms
 ✓ packages/doc-runtime/test/read-logical-value-at-path-shape-budget-guards.test.ts (88 tests) 27ms
 ✓ packages/doc-runtime/test/read-logical-value-at-path-schema-independent.test.ts (33 tests) 26ms
 ✓ packages/vfsl/test/validate-patch.test.ts (36 tests) 25ms
 ✓ packages/vfsl/test/vfsl-assets-fullchain-e2e.test.ts (16 tests) 25ms
 ✓ packages/namespace-runtime/test/runtime-replication-write.test.ts (14 tests) 24ms
 ✓ packages/namespace-api/test/rest-create-body-read.test.ts (4 tests) 24ms
 ✓ packages/namespace-runtime/test/runtime-replication-schema-lifecycle.test.ts (7 tests) 25ms
 ✓ packages/vfsl/test/evaluate-derived-schema.test.ts (37 tests) 24ms
 ✓ packages/namespace-registry/test/registry-issue-249-coverage.test.ts (7 tests) 25ms
 ✓ packages/persistence/test/issue-79-file-entry-status.test.ts (2 tests) 23ms
 ✓ packages/vfsl/test/schemasource-seam.test.ts (13 tests) 23ms
 ✓ packages/doc-runtime/test/xml-attr-quote-domain.test.ts (26 tests) 25ms
 ✓ packages/vfsl/test/issue-440-elementwise-entry-control.test.ts (19 tests) 23ms
 ✓ packages/ws-replication/test/ws-replication-issue243-sa7-dynamic.test.ts (17 tests) 24ms
 ✓ packages/namespace-registry/test/registry-readdata-projection-text-red.test.ts (6 tests) 23ms
 ✓ packages/namespace-registry/test/issue-382-lease-where-no-silent-pass.test.ts (3 tests) 22ms
 ✓ packages/vfsl/test/parse-vfsl-forbidden-matrix.test.ts (79 tests) 22ms
 ✓ packages/namespace-runtime/test/runtime-mutate-root-snapshotter-array.test.ts (5 tests) 22ms
 ✓ packages/vfsl/test/resolve-schema-at-path-control.test.ts (11 tests) 22ms
 ✓ packages/namespace-runtime/test/runtime-readdata-shape-budget-control.test.ts (5 tests) 23ms
 ✓ packages/vfsl/test/compile-schema-envelope.test.ts (28 tests) 21ms
 ✓ apps/yjs-server/test/issue164-transport-faces-red.test.ts (3 tests) 21ms
 ✓ packages/doc-runtime/test/issue-350-sa7-batch-divergence.test.ts (4 tests) 21ms
 ✓ packages/replication-protocol/test/codec-route-key-guard.test.ts (19 tests) 21ms
 ✓ packages/namespace-registry/test/registry-schema-lifecycle.test.ts (2 tests) 21ms
 ✓ packages/namespace-runtime/test/runtime-readdata-hostile-path-guard.test.ts (4 tests) 20ms
 ✓ apps/yjs-server/test/third-party-timer-ownership-red.test.ts (4 tests) 19ms
 ✓ packages/vfsl/test/resolve-schema-at-path-budget-control.test.ts (8 tests) 19ms
 ✓ apps/yjs-server/test/ws-transport-liveness.test.ts (3 tests) 20ms
 ✓ packages/doc-runtime/test/issue-381-window-total-red.test.ts (14 tests) 20ms
 ✓ packages/namespace-registry/test/registry-issue-249-duplicate-red.test.ts (3 tests) 19ms
 ✓ packages/doc-runtime/test/extract-yjs-snapshot.test.ts (21 tests) 19ms
 ✓ packages/persistence/test/doc-delete-storage.test.ts (8 tests) 17ms
 ✓ packages/persistence/test/persistence-phase5-bootstrap-reset-r2.test.ts (11 tests) 20ms
 ✓ packages/doc-runtime/test/xml-attr-quote-domain-sa7.test.ts (11 tests) 18ms
 ✓ packages/doc-runtime/test/schema-replace-lifecycle-meta.test.ts (8 tests) 18ms
 ✓ packages/namespace-runtime/test/runtime-public-surface-ownership.test.ts (6 tests) 17ms
 ✓ packages/doc-runtime/test/issue-368-window-read-design-pins.test.ts (11 tests) 15ms
 ✓ packages/namespace-registry/test/registry-readdata-budget-passthrough.test.ts (5 tests) 18ms
 ✓ packages/vfsl/test/validate-number-domain-narrowing.test.ts (51 tests) 18ms
 ✓ packages/namespace-runtime/test/runtime-write-fatal-message-rev1.test.ts (3 tests) 17ms
 ✓ packages/doc-runtime/test/create-initial-document.test.ts (9 tests) 17ms
 ✓ packages/namespace-runtime/test/metadata-proto-key.test.ts (6 tests) 17ms
 ✓ packages/vfsl/test/validate-int-range.test.ts (53 tests) 17ms
 ✓ packages/namespace-registry/test/registry-sa7-hostile.test.ts (6 tests) 17ms
 ✓ packages/namespace-runtime/test/issue-350-sa7-batch-fatal.test.ts (1 test) 17ms
 ✓ packages/doc-runtime/test/transaction-fatal-materialize-contract.test.ts (16 tests) 16ms
 ✓ packages/vfsl/test/parse-vfsl-containers-markers.test.ts (33 tests) 17ms
 ✓ packages/namespace-runtime/test/runtime-phase5-reset-fence-r2.test.ts (7 tests) 17ms
 ✓ packages/vfsl-codegen/test/generate-mapping-table.test.ts (13 tests) 16ms
 ✓ packages/ws-replication/test/ws-replication-issue421-error-routing.test.ts (8 tests) 15ms
 ✓ packages/vfsl/test/parse-vfsl-int-range.test.ts (67 tests) 16ms
 ✓ packages/vfsl/test/issue-435-elementwise-array-control.test.ts (17 tests) 15ms
 ✓ packages/doc-runtime/test/sa7-fatal-dynamic-verify.test.ts (8 tests) 15ms
 ✓ packages/ws-replication/test/ws-replication-issue421-edge-accept.test.ts (15 tests) 15ms
 ✓ packages/vfsl/test/docscope-getcompiled.test.ts (14 tests) 15ms
 ✓ packages/ws-replication/test/ws-replication-issue421-wire-parity.test.ts (8 tests) 15ms
 ✓ packages/namespace-runtime/test/runtime-schema-carrier-split.test.ts (4 tests) 15ms
 ✓ packages/vfsl/test/issue-435-elementwise-array-contract.test.ts (21 tests) 15ms
 ✓ packages/ws-replication/test/ws-replication-issue421-edge-lifecycle.test.ts (12 tests) 14ms
 ✓ packages/doc-runtime/test/extract-plain-domain.test.ts (9 tests) 15ms
 ✓ packages/ws-replication/test/ws-replication-issue421-route-key-parity.test.ts (7 tests) 14ms
 ✓ packages/vfsl/test/int-range-fixture-drift.test.ts (5 tests) 14ms
 ✓ packages/doc-runtime/test/extract-nonfinite-number.test.ts (8 tests) 14ms
 ✓ packages/persistence/test/doc-delete-semantics.test.ts (7 tests) 13ms
 ✓ packages/vfsl/test/validate-patch-mutation-boundary.test.ts (18 tests) 13ms
 ✓ packages/vfsl/test/evaluate-derived-docs-audit.test.ts (15 tests) 14ms
 ✓ packages/vfsl/test/parse-vfsl-cycle-detection.test.ts (16 tests) 14ms
 ✓ packages/doc-runtime/test/extract-union-trial.test.ts (8 tests) 14ms
 ✓ packages/ws-replication/test/ws-replication-guard-proxy-consumption.test.ts (2 tests) 13ms
 ✓ packages/vfsl/test/parse-schema-envelope.test.ts (13 tests) 13ms
 ✓ packages/namespace-registry/test/registry-shutdown.test.ts (12 tests) 13ms
 ✓ packages/replication-protocol/test/codec-issue242-ac-red.test.ts (29 tests) 14ms
 ✓ packages/replication-protocol/test/codec-registries.test.ts (13 tests) 10ms
 ✓ packages/vfsl/test/parse-vfsl-number-literals.test.ts (40 tests) 18ms
 ✓ packages/vfsl/test/parse-vfsl-root-convention.test.ts (36 tests) 14ms
 ✓ packages/doc-runtime/test/apply-validated-mutation-fatal-contract.test.ts (4 tests) 13ms
 ✓ packages/namespace-registry/test/registry-guard-proxy-consumption.test.ts (2 tests) 13ms
 ✓ packages/vfsl/test/render-projection-text-control.test.ts (7 tests) 15ms
 ✓ packages/replication-protocol/test/codec-messages-golden.test.ts (27 tests) 13ms
 ✓ packages/vfsl/test/sc1-schema-id-envelope-validation.test.ts (25 tests) 13ms
 ✓ packages/instance/test/instance.test.ts (9 tests) 12ms
 ✓ packages/persistence/test/issue-79-entry-status.test.ts (6 tests) 12ms
 ✓ packages/ws-replication/test/ws-replication-issue299-ac-red.test.ts (7 tests) 12ms
 ✓ packages/replication-protocol/test/codec-malformed.test.ts (37 tests) 12ms
 ✓ packages/vfsl/test/parse-vfsl-union-member-docs.test.ts (13 tests) 12ms
 ✓ packages/vfsl/test/evaluate-derived-docs-typecls.test.ts (8 tests) 12ms
 ✓ packages/vfsl-codegen/test/generate-discriminated-emission.test.ts (10 tests) 12ms
 ✓ packages/vfsl/test/number-literals-fixture-drift.test.ts (3 tests) 11ms
 ✓ packages/namespace-runtime/test/sequencer-slotkind-close-barrier.test.ts (3 tests) 11ms
 ✓ packages/replication-protocol/test/codec-version-interop.test.ts (25 tests) 11ms
 ✓ packages/doc-runtime/test/apply-validated-mutation-nested-path-repro.test.ts (2 tests) 11ms
 ✓ packages/ws-replication/test/ws-replication-issue423-update-offset-guard.test.ts (10 tests) 10ms
 ✓ packages/namespace-api/test/rest-role-gate-routing-contract.test.ts (12 tests) 10ms
 ✓ packages/vfsl/test/resolve-schema-at-path-pattern-errors.test.ts (4 tests) 10ms
 ✓ packages/vfsl/test/parse-vfsl-errors.test.ts (19 tests) 9ms
 ✓ packages/vfsl/test/evaluate-derived-member-docs.test.ts (6 tests) 10ms
 ✓ packages/dsh-persistence/test/dsh-profile-direct-apply-order.test.ts (2 tests) 10ms
 ✓ packages/replication-protocol/test/codec-issue299-ac-red.test.ts (17 tests) 9ms
 ✓ packages/persistence/test/persistence-encode-fatal.test.ts (1 test) 9ms
 ✓ packages/persistence/test/sa7-supplementary.test.ts (3 tests) 9ms
 ✓ packages/vfsl/test/compile-schema-envelope-sentinel.test.ts (7 tests) 10ms
 ✓ packages/vfsl/test/docscope-sha256.test.ts (13 tests) 8ms
 ✓ packages/persistence/test/core-dsh-boundary.test.ts (6 tests) 8ms
 ✓ packages/replication-protocol/test/codec-package-contract.test.ts (5 tests) 7ms
 ✓ packages/ws-replication/test/ws-replication-sa7-issue190-dynamic.test.ts (5 tests) 8ms
 ✓ packages/doc-runtime/test/extract-record-keyspace.test.ts (2 tests) 8ms
 ✓ packages/vfsl/test/domains-scaffold.test.ts (2 tests) 7ms
 ✓ packages/vfsl/test/parse-vfsl.test.ts (11 tests) 8ms
 ✓ packages/clock/test/clock-guard-proxy-consumption.test.ts (4 tests) 8ms
 ✓ packages/namespace-registry/test/registry-node-dispose.test.ts (2 tests) 7ms
 ✓ packages/clock/test/clock-contract.test.ts (17 tests) 7ms
 ✓ packages/clock/test/clock-plugin-lifecycle.test.ts (5 tests) 7ms
 ✓ packages/ws-replication/test/ws-replication-issue190-red.test.ts (4 tests) 7ms
 ✓ packages/replication-protocol/test/codec-issue246-doc-contract.test.ts (22 tests) 8ms
 ✓ packages/persistence/test/persistence-contract.test.ts (6 tests) 7ms
 ✓ packages/vfsl/test/sc1-failure-order-chain.test.ts (7 tests) 7ms
 ✓ packages/vfsl/test/parse-vfsl-jsdoc.test.ts (7 tests) 7ms
 ✓ packages/vfsl/test/parse-vfsl-r3-regression.test.ts (7 tests) 6ms
 ✓ packages/vfsl/test/resolve-schema-at-path-int-range.test.ts (16 tests) 9ms
 ✓ packages/namespace-runtime/test/readdata-shape-assertion-consolidation-gate.test.ts (24 tests) 7ms
 ✓ packages/namespace-registry/test/registry-entry-removal-guard.test.ts (7 tests) 6ms
 ✓ packages/persistence/test/module-graph-regression.test.ts (4 tests) 6ms
 ✓ packages/replication-protocol/test/codec-issue299-encode-symmetry.test.ts (5 tests) 6ms
 ✓ packages/namespace-registry/test/registry-issue-249-pump-red.test.ts (10 tests) 7ms
 ✓ packages/vfsl/test/sc1-derive-schema-identity.test.ts (8 tests) 6ms
 ✓ packages/replication-protocol/test/codec-namespace-routing-key-offset.test.ts (5 tests) 5ms
 ✓ packages/persistence/test/cordis-baseline-provenance.test.ts (4 tests) 5ms
 ✓ packages/replication-protocol/test/codec-envelope.test.ts (13 tests) 7ms
 ✓ packages/namespace-registry/test/readdata-docs-adr0016-sync-red.test.ts (8 tests) 5ms
 ✓ packages/vfsl/test/validate-number-literals.test.ts (8 tests) 4ms
 ✓ apps/yjs-server/test/shutdown-watchdog.test.ts (2 tests) 4ms
 ✓ packages/ws-replication/test/ws-replication-issue190-guard.test.ts (1 test) 3ms
 ✓ packages/clock/test/clock-surface.test.ts (5 tests) 3ms
 ✓ packages/namespace-registry/test/diag-pump-scheduler-injection.test.ts (2 tests) 3ms
 ✓ packages/doc-runtime/test/public-surface-guard.test.ts (6 tests) 3ms
 ✓ packages/namespace-runtime/test/runtime-acceptance-exports-audit.test.ts (4 tests) 2ms
 ✓ packages/namespace-api/test/rest-public-seam-wiring.test.ts (1 test) 2ms
 ✓ packages/vfsl-protocol/test/vfsl-protocol-empty-module.test.ts (1 test) 2ms
```

### 门 5 — `git diff --check`

| 命令 | 结果 |
|---|---|
| `git diff --check` | **干净（exit 0，无输出）** |

### 门 6 — 零 diff 集（RA1 / m-3）

| 命令 | 结果 |
|---|---|
| `git diff --stat -- docs/adr docs/vfsl CONTEXT.md docs/protocols docs/integration pnpm-lock.yaml packages/vfsl packages/namespace-runtime packages/namespace-registry apps packages/doc-runtime/src/index.ts packages/doc-runtime/src/fatal.ts` | **输出为空（0 行）** |
| `git status --short` | 无临时 probe 文件；无 `.worktrees/` 残留（`git worktree list` 仅主仓 + 本 worktree） |
| `git diff packages/doc-runtime/package.json` | 恰一行：`0.3.0` → `0.3.1` |

### 门 7 — 下游复核（可选；已执行）

| 命令 | 结果 |
|---|---|
| `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/namespace-runtime packages/namespace-registry` | `Test Files 129 passed (129)`；**`Tests 1277 passed (1277)`**；零测试失败；`Errors 4 errors` 为同一 pre-existing `ws-replication` test-d 噪声（过滤运行时 vitest 全局 typecheck 触发；不影响两包测试结果） |

### 门 8 — 登记门（文本已附 §9；登记动作归 Host/Controller）

### E10 文档回写可操作核对（设计 §13.1 E10）

| 检查 | 结果 |
|---|---|
| ① `grep -n "首个接受者胜" packages/doc-runtime/src/extract.ts` | **零命中**（exit 1） |
| ② `grep -n "首个接受者胜" wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | 命中均为允许位置：D5 被否方案栏（「首个接受者胜（R2 原案——#482 证伪…）」）与文末 R2.4 修订节（触发段：旧实现描述）；摘要 3 / §4.5.2 伪代码行已不含该词 |
| ③ `grep -n "readLogicalValueAtPath" packages/doc-runtime/src/extract.ts` | 命中行 `:94` 为「**不**复用（ADR-0008 …）」；`:304`（`makeRefResolver` docblock）不含「复用本遍历器」（见 §5 观察项） |

### TDD 红 → 绿证据（SA6 契约 + A-6）

| 命令 | 红（实现前） | 绿（实现后） |
|---|---|---|
| `vitest run …/issue-482-union-extract-deep-merge-contract.test.ts` | 15 failed / 17 passed (32) | **32 passed (32)** |
| `vitest run …/issue-237-path-localized-validation-red.test.ts` | 6 failed / 44 passed (50) | **50 passed (50)**（SA6 7 增补转绿；SA3 +5 后 55/55，见门 2 全量） |
| `vitest run …/issue-482-union-boundary-audit-anchors.test.ts` | 文件不存在（新建） | **14 passed (14)** |

## 8. Deferred verification / 观察项

- **跨仓 follow-ups**（不在本票、未实施）：nomic-server Hub e2e `it.fails` → `it` 翻转；`@nomicore/namespace-runtime` → `@nomicore/doc-runtime@0.3.1` 依赖链升级（发布后）。登记文本见 §9.3。
- **SA4 复核点**：(a) 门 8 评论 / T1 ticket 链接可查（R13 / R16）；(b) R-7 / R-14 文案纪律与 E204 触达集收窄核对（R15 / R17）；(c) 根 `pnpm test` 的 28 条环境类 CLI 噪声与 base 一致（pre-existing，非本 PR）——**iteration 1 已在 pinned-pnpm 环境闭环为 exit 0（§7 门 4 闭环），此项不再构成残余风险**。
- **观察项（未改，供 SA4 判断）**：`extract.ts` 中 `makeRefResolver` 的 docblock（现 :300–305）仍含 #75 时代「read.ts 的 readLogicalValueAtPath 导航消费」表述——不在设计 K6/RA6 明列范围（仅 :88-89），未在本票修改。
- 不可达态（`mergeUnionViews` 投影族/数组长度分歧 → E100）按 SA2 先例**不写测试**（设计 §13.1 E16），由代码审查确认 `throw` → 顶层 E100 通道。
- `ws-replication` test-d 噪声为 pre-existing（同命令两侧 4 红），按设计「不改 `ws-replication`」，登记而不修。

## 9. 门 8 交付物（历史登记文本；登记 / 回填已由 Host/Controller 执行，见 §9.4）

### 9.1 D4 显式让渡声明原文（设计 §10.3）

> **#482 让渡声明（D4 范围边界）**：`extractYjsSnapshot` 对 union 位的快照 = 全部**结构接受**成员视角的并集；未被任何接受成员声明的 live 键（旧 schema 遗留键，或仅被硬拒成员声明的键）不进快照。因此 keep-root 校验与 mutation-local 边界重建/写后核验都看不到这些键：union 边界写不会发现、不会修复、不会扫描它们，live 原样保留。该语义为 D4 既有口径（pre-existing），本票既不引入也不修复，不提供通用未知键检查；可达前提是文档已违反 phase-1 前置（合法写路径与 keep-root 校验均不产生未知键）。全局合法性重建另票（ADR-0007 #237 条款 4(iv) 既有登记）。

### 9.2 T1 ticket 正文（设计 §10.5；后续嵌套写残余按 SA2 iteration 1 **N-1** 修正为 #482 后真实行为）

> **Title**：doc-runtime：union 路径下 set 终段 / 数组元素的构造节点取自导航选中成员（非 payload 值驱动）——同键异载体成员的 F7 400 误拒与错误载体提交
>
> **背景**：#482 修得提取无损并加固换根导航（R-6 剩余路径容许性偏好、R-7 领域拒绝）。审计（#482 设计 §10.2 R-8 / R-11）发现预存在的同族缺口：union 穿越 / union 数组目标路径下，`mutation-local.ts:549-550`（set 终段）与 `:456-469`（数组元素）的 `buildDetachedValue` 构造节点取自**导航选中成员的字段声明**，而非 payload 值驱动；结构树 leaf / plain 对任意 JSON 宽容（`detached-build.ts:126-128`），纯结构判据无法区分同键异载体成员。
>
> **复现（均合法基线、S6 按值通过）**：
> - (A) 成员字段整值 set → F7 400 误拒（2 成员即可达，HEAD 同）：`type Content = { kind: "b"; v?: YMap<{ q: number }> } | { kind: "a"; v?: string }; type ROOT = { content: Content }`，live `{content:{kind:'a'}}`，`set content.v = 'hello'` → S7 选中首个「匹配且声明 v」成员 b → `buildDetachedValue(YMap, 'hello')` → F7。
> - (B) 内层 union 整值 set 成员切换 → 错误载体：`type ROOT = { a: { inner: Content } } | { b: number }`，`Content = { kind:"x"; v: string } | { kind:"y"; v: YMap<{ q: number }> }`，live `{a:{inner:{kind:'x', v:'s'}}}`，`set a.inner = {kind:'y', v:{q:1}}` → 按旧值匹配成员 x 构造 → `v` 为 plain → 提交；随后 `set a.inner.v.q = 2` → **#482 后为 S6/R-7 领域拒绝 `ok:false`（400 文案「…子树可容许剩余路径…」）；HEAD 为 E204**（SA2 iteration 1 N-1 修正）。
> - (C) ≥3 重叠成员、首声明容许成员 leaf/plain——**#482 R-6 的“新进入点”（R16：HEAD 为 E204 零写入，不是预存在）**：`M = { kind:"b"; w?: number } | { kind:"b"; v?: string } | { kind:"b"; v?: YMap<{ q: number }> }`，live `{content:{kind:'b'}}`，`set content.v = {q:1}` → 按 leaf 构造 plain 提交（**逻辑值正确**、**载体相对按值合法成员错误**）→ 随后 `set content.v.q = 2` → **#482 后为 S6/R-7 领域拒绝 `ok:false`（400）；HEAD 为 E204**。2 成员形态（`{kind:"b"; v?: string} | {kind:"b"; v?: YMap<…>}`）HEAD 即有同款。
> - (D) union 数组目标 legacy 元素构造：`{x?: number}[] | {y?: number}[]`，live `[]` 或 `[{}]`，`array-insert {y:2}` → 终点解析取首个匹配数组成员 `element` → F7。
> - (E) `buildUnion` 首可构造成员在 leaf/plain 宽容下的载体歧义（legacy `set([])` / `buildTopEntries`；#482 R-11）。
>
> **RA3 两极性（如实登记，均为本票让渡、不加固）**：
> - **极性 (i) 宽容构造 → 错误载体提交**：leaf/plain 终段宽容使 plain 对象落在按值合法成员要求 Y.Map/Y.Array 的位（2 成员 HEAD 已可达；(C) 的 ≥3 成员形态为 #482 R-6 的**新进入点**）。提交逻辑值正确（读回一致、keep-root 通过），载体相对按值合法成员错误；后续嵌套写为 400（HEAD 为 E204）。
> - **极性 (ii) 严格构造 → F7 400 误拒**：终段为首个匹配成员的 YMap/Y.Array 节点而 payload 为标量/plain（S-3；上 (A)），合法写被拒 400。
>
> **修法方向**：终段 / 元素构造节点由 payload 值驱动——对每个「视角匹配且容许剩余路径」成员的终段节点，用值树 `validateSubtree`（或收紧 leaf/plain 对对象 payload 的构造宽容）选出按值合法成员，再 `buildDetachedValue`；与 vfsl `planMutationBoundary` / `buildUnion` 的「首个可构造」语义对齐需要独立 A-6 行为等价矩阵扩容（合法基线：增量判定 ≡ 完整 proposed ROOT 全量校验；成功面最终状态 ≡ proposed 且载体拓扑符合按值合法成员）与评审。与 #482 根因（提取有损）无关。
>
> **绕开**：对边界整体 set（kind=target，payload 驱动 `buildUnion`）。

### 9.3 跨仓 follow-ups（issue 评论登记用；不在本仓实施）

> **跨仓 follow-ups（issue #482）**：
> 1. **nomic-server Hub e2e**：`@nomicore/doc-runtime@0.3.1` 发布后，把 keep-root 同 id 同文本重提（期望 200）与合法 union 边界 mutate（期望 204）两条 `it.fails` 翻转为 `it`；断言 500/`committed:true` → 503 的 fatal 面消失。
> 2. **依赖链升级**：`@nomicore/namespace-runtime` → `@nomicore/doc-runtime` 依赖链升级到 `0.3.1`（仓内仍 `workspace:*`，本票零重 pin；`pnpm-lock.yaml` 零 diff）。
> 3. 说明：以上两项按票面「跨仓 Follow-ups」与 owner 2026-12-01 评论，**不在本票实施**；`@nomicore/doc-runtime` 本轮为 patch（0.3.0 → 0.3.1），公共类型零变化。

### 9.4 T1 ticket 编号 / issue 评论链接（已回填；delivery review iteration 1 / SA10-m-02 / SA9 S9-1）

- **T1 follow-up ticket：`#483`** — https://github.com/nomicore-ai/nomicore/issues/483（正文取自设计 §10.5，含 (A)–(F)、RA3 两极性、R-15/(F) 与 (C) 新入口声明）。
- **issue #482 登记评论：`7308451966`** — https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7308451966（`updated_at 2026-12-01T10:36:54Z`；内容 = D4 让渡声明 + T1 #483 链接 + 跨仓 follow-ups + 发布说明行）。
- 回填状态：已由 Host/Controller 在交付评审前执行登记并回填（原始登记文本 §9.1–§9.3 保持不变；不再有 `<待回填>` 占位符）。
- **最终被评审 HEAD：`0cdebe5de2cae2eb7b90e1229c914403e4c277b4`** —— 第二个 commit `0cdebe5` 只含 Controller dispatch-log 证据（`wiki/raw/task_issue-482_dispatch.md`，+16 行，记录实现 commit `139e006`、门 8 登记 T1 `#483` / 评论 `7308451966` 与交付评审组）；实现、测试与 R2.4 回写在 `139e006164f84724b1bd93c60ec676185b4c001c`。即：评审范围 `6517fa4..0cdebe5` 的 HEAD 是 `0cdebe5`，而实现交付 commit 是 `139e006`。

## 10. Deviations or blockers

- **无阻塞项**；无越出 ALLOW LIST 的改动。
- **与设计文本的偏离（仅一处，已登记）**：AH-5(b) 采用 SA2 iteration 1 N-2 的**区分性**同视角深路径用例（`{a?:{x?:number}}[] | {a?:{y?:number}}[]` + `[{a:{}}]` + `set u.0.a.y=1`），替代设计 iteration 1 §13.2 表中的非区分性示例 `[{a:{y:1}}]`；`it` 计数不变（14）。理由：设计自身 §7.6.3/§7.9 的论证依赖「全路径 hint 优于只取下一段」，N-2 已裁定原示例不锚 R-13。
- `extract-union-trial.test.ts` 仅头注润色（断言冻结，零断言改动）。
- 实现期未改任何设计 / 规范 / ADR 文件；设计 iteration 1 的 N-1 文本残留（「后续嵌套写 E204」）由本报告 §9.2 按真实行为修正，建议 SA1 后续同步设计文本。
- **delivery review iteration 1（本次）**：仅文本闭环（本报告 + 设计记录 R2.4 口径收窄），**零生产/测试代码变更**；逐项见 §12。

## 11. Suggested commit message（仅供 Controller 选择；SA3 不执行 commit）

```
fix(doc-runtime): union 提取改为接受成员视角键空间深合并 + 换根导航剩余路径容许性加固 (#482)

- extract: walkUnion 试验全部成员、深合并全部结构接受成员视角（mergeUnionViews：
  map 递归 / array 按下标 / 标量·XML 取首；D13 写入；不可达态 → E100），出口 2/3 不变
- mutation: probeUnion 非抛出探测 + admitsPath 剩余路径容许性 + hint 换根导航偏好；
  UnionViewMismatchError 仅在 resolveNode 最外层两处抛出
- mutation-local: navOrReject 把 S7 无匹配 / 无容许匹配转为领域拒绝零写入（E204 仍留给两树分歧）
- test: 新增 14 条审计裁决锚（AR/AH/AD/AX）+ A-6 #482 增补 5 条；契约 32/32、A-6 55/55 绿
- docs: 设计记录 D5/§4.5.2/§4.5.3/§4.5.4/B11+B19–B21/INV/§10/§11 回写 + R2.4 修订节（非 ADR；非 ADR-0003 方案 C）
- version: @nomicore/doc-runtime 0.3.0 → 0.3.1（patch；pnpm-lock.yaml 零 diff）
```

**本 iteration（delivery review iteration 1）文本修订的建议 commit message（docs-only，供 Controller 选择）**：

```
docs(issue-482): 交付门闭环——pinned-pnpm 根 pnpm test exit 0 证据 + SA10 m-01/m-02/m-03 与 SA9 S9-1

- sa3_impl: 门 4 闭环（pinned-pnpm 环境根 pnpm test exit 0、495/495 files、6084/6084 tests）
  + 逐包/逐文件结果；m-01 test-d 归因收窄为高置信度假设；§9.4 回填 T1 #483 与评论 7308451966；
  §12 逐项闭环；零生产/测试代码变更
- extract 设计记录: R2.4「机制面唯一变更点」收窄为「本提取设计记录的投影机制变更点」
```


## 12. Delivery review iteration 1 闭环（2026-12-01；**零生产 / 测试代码变更**）

### 12.1 本 iteration 的改动集

| Path | 变更 | 依据 |
|---|---|---|
| `wiki/raw/task_issue-482_sa3_impl.md` | 本报告：SA10-m-01 归因收窄、SA10-m-02 / SA9 S9-1 §9.4 回填、门 3 复确认、门 4 exit-0 闭环证据与逐包/逐文件附录、本 §12 | 交付评审组（SA9 approve / SA10 reject） |
| `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` | R2.4 触发段：「机制面唯一变更点」→「**本提取设计记录的投影机制变更点**」，并注明同票交付还包含 `mutation.ts` / `mutation-local.ts` 换根导航加固（不属本提取设计记录机制面） | SA10-m-03 |

**明确声明：本 iteration 未修改任何 production code（`packages/**/src/**`、`apps/**/src/**`、`domains/**` 实现）与任何 test code（`**/test/**`、`*.test.ts`、`*.test-d.ts`、fixture、oracle）；未修改 `package.json` / `pnpm-lock.yaml` / 规范 / ADR / 其他 `wiki/raw/**`。`git diff --name-only` 在本 iteration 工作区仅输出上述两条路径（另有两份 Host 提供的 untracked 评审输入，见 §1/§2）；`git diff --stat` = `2 files changed`；`git diff --check` = exit 0（无输出）。**

### 12.2 逐项闭环清单

| 项 | 严重度 / 来源 | 处置 | 证据 |
|---|---|---|---|
| **SA10-M-01** 根 `pnpm test` 非全绿（阻断） | MAJOR / SA10 | **已闭环**：建立仓外临时 pinned-pnpm wrapper 环境（`PATH` 首位 → `pnpm 10.28.2` corepack 入口），子 CLI 不再拾取系统 pnpm v11；本精确 HEAD `0cdebe5` 根 `pnpm test` = **exit 0**（495/495 files、6084/6084 tests、Type Errors no errors）；根 `pnpm typecheck` 同 HEAD 复确认 exit 0。未改测试、未跳过/过滤/弱化断言 | §7 门 4 闭环（含附 A 逐包 / 附 B 逐文件）；日志 `/tmp/sa3-gate4-final-pnpm10282.log`（sha256 `3dd51d79…`）、`/tmp/sa3-gate3-final-pnpm10282.log` |
| **SA10-m-01** test-d 归因过强 | MINOR / SA10 | **已修正**：改为「高置信度假设（未被单变量实验钉死）」，明确已确证证据 = 该文件零 diff + 定向运行两侧同样 4 红（同一 4 条、同文件同行）；不再把「vitest tsc 增量缓存」写成确定成因 | §7 门 4 历史记录「差异归因」段 |
| **SA10-m-02 / SA9 S9-1** §9.4 占位符 / 最终 reviewed HEAD | MINOR / SA10、SA9 | **已回填**：T1 `#483`、canonical 评论链接 `https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7308451966`（`7308451966`）；说明最终被评审 HEAD = `0cdebe5`（第二 commit 为 Controller dispatch-log 证据；实现 commit `139e006`）；历史登记文本 §9.1–§9.3 与早前 verdict 不改写 | §9.4 |
| **SA10-m-03** R2.4 口径过宽 | MINOR / SA10 | **已收窄**：设计记录 R2.4 改为「**本提取设计记录的投影机制变更点**」，并交叉注明同票 `mutation.ts` / `mutation-local.ts` 导航加固不属提取设计记录机制面 | 设计记录 R2.4 触发段（本次 diff） |

### 12.3 不在本 iteration 授权写集内的残余（如实登记，不处置）

- SA9-2（`_relevant_decisions.md` §四/§六 R16 旧结论）：需要修改第三份 `wiki/raw` 文件，超出本 iteration 的「仅两个可写文件」授权；建议 Controller 另轮扩权。
- SA9-3（三处源码注释夸张/陈旧：`mutation.ts:555-558,627`、`extract.ts:204,211-212`、`extract.ts:300-305`）：涉及**生产源码注释**，本 iteration 明确禁止生产代码变更；SA9 已裁定「下次获授权触达这些文件时」处理。
- SA9-4（Host worktree 布局为 sibling checkout）：Host 供应事实，非交付 diff 内容；本 iteration 不迁移 worktree。
- test-d 全量差异「vitest tsc 增量缓存」：仍为高置信度假设；如评审要求钉死，可另轮做 base 清缓存冷跑单变量实验（本 iteration 未获授权改测试/环境以外的证据面，且不改变 M-01 已闭环事实）。
