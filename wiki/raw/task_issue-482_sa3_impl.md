# SA3 Implementation Report — issue #482

- 任务：**bug** — `extractYjsSnapshot` union 提取改为「接受成员视角键空间深合并」+ mutation-local 边界快照消费面审计（换根导航加固）
- dispatch：`sa-787ea033-d159-4538-bbdd-f4f822fd9e30`（role `mabf-sa3`，phase `implementation`，iteration 0）
- Worktree：`/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482`，base/tree HEAD `6517fa4aa803d90badcf457b74caba719dc15689`
- 状态：**实现完成，验证门 1–8 已执行并如实登记**；未 commit / push / 建 PR / 派发其他 SA；SA3 无 issue 发帖权限（门 8 登记文本见 §9，由 Host/Controller 执行登记与 ticket 编号回填）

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

## 2. Existing worktree reconciliation

实现前工作区已有 **SA6 的未提交产物**（属本票既有输入，SA3 保留、未改断言面）：

| 既有改动 | 处理 |
|---|---|
| `packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`（untracked，32 用例） | **原样保留**（DENY：断言面冻结）；实现后由 15 红转 32/32 绿 |
| `packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`（A-6 的 7 个 #482 增补 + fixture + 注释） | 原样保留；仅按设计 §13.2 B **追加 5 个** #482 用例 |
| `packages/doc-runtime/test/extract-union-trial.test.ts`（受裁决修订：两处投影期望改为并集） | 断言保留（设计 §13.2 / §7.3 裁定不可回退）；仅按设计 ALLOW 润色头注（清 #73 时代「构造性红灯」陈旧段落，SA2 观察 6） |
| `wiki/raw/task_issue-482_*`（design / sa6 / conflict / decisions / sa2 / brief / dispatch） | 只读输入，零修改 |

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

### 门 4 — 根 `pnpm test`（最终门；base 同命令对照）

命令（两侧逐字相同）：`node ~/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs test` → `NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck`

| 侧 | 结果 | 失败集合 |
|---|---|---|
| **base worktree**（`git worktree add .worktrees/base-6517fa4 6517fa4` + `pnpm install --frozen-lockfile`（pnpm 10.28.2，`pnpm-lock.yaml` 零 diff）） | `Test Files 9 failed | 484 passed (493)`；`Tests 32 failed | 5994 passed (6026)`；`Type Errors 4 failed`；exit 1 | 28 条环境类（见下）+ **4 条 `ws-replication` test-d `TypeCheckError`**（`ws-replication-issue421-edge-factory-api.test-d.ts`） |
| **本 worktree**（清 vitest tsc 增量缓存后冷跑） | `Test Files 8 failed | 487 passed (495)`；`Tests 28 failed | 6056 passed (6084)`；`Type Errors no errors`；exit 1 | 与 base **逐字相同的 28 条环境类**失败；0 条 test-d 类型错误 |
| 同命令定向对照（证明 test-d 噪声 pre-existing） | 两侧均执行 `NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run --typecheck packages/ws-replication/test/ws-replication-issue421-edge-factory-api.test-d.ts` | **两侧均 `Tests 4 failed | 4 passed (8)`；`Type Errors 4 failed`（同一 4 条、同文件同行）——pre-existing，与本 PR 无因果** |

**28 条环境类失败的成因（两侧一致、pre-existing）**：`vfsl-codegen` / `vfsl` `schema-check` / `dsh-persistence` 的 CLI 测试以 `runPnpm(...)` 子进程调用**系统 `pnpm`（v11.28.5）**，而仓 `packageManager: pnpm@10.28.2` 版本门使其以 1 退出（`AssertionError: expected 1 to be +0`）。该噪声与代码无关，SA6 已登记同类环境事实（系统 shim 为 pnpm 11）；本报告如实登记、不改 `ws-replication` / CLI 测试。

**差异归因（如实）**：两侧失败数差 = 恰 4（base 有、本 worktree 无的 `ws-replication` test-d 类型断言）；该文件零 diff、同命令过滤运行两侧同样 4 红，全量运行中的差异为 vitest `tsc` 增量缓存（`node_modules/.pnpm/vitest@…/dist/tsconfig.tmp.tsbuildinfo`）导致的可复现性偏差（本 worktree 冷跑后仍为 0，方向为「本侧更干净」，**不引入任何新失败**）。测试净增对账：base 5994 → 本侧 6056 = +62 = 契约 32 + A-6 增补 12 + 锚文件 14 + 上述 test-d 4 条由 failed 变 passed。

**doc-runtime / 下游在最终门中全绿**：全量运行中 `packages/doc-runtime/**`、`packages/namespace-runtime/**`、`packages/namespace-registry/**`、`packages/vfsl/**`（除上述 CLI 测试）、`packages/ws-replication/**`（单元测试）全部通过。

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
- **SA4 复核点**：(a) 门 8 评论 / T1 ticket 链接可查（R13 / R16）；(b) R-7 / R-14 文案纪律与 E204 触达集收窄核对（R15 / R17）；(c) 根 `pnpm test` 的 28 条环境类 CLI 噪声与 base 一致（pre-existing，非本 PR）。
- **观察项（未改，供 SA4 判断）**：`extract.ts` 中 `makeRefResolver` 的 docblock（现 :300–305）仍含 #75 时代「read.ts 的 readLogicalValueAtPath 导航消费」表述——不在设计 K6/RA6 明列范围（仅 :88-89），未在本票修改。
- 不可达态（`mergeUnionViews` 投影族/数组长度分歧 → E100）按 SA2 先例**不写测试**（设计 §13.1 E16），由代码审查确认 `throw` → 顶层 E100 通道。
- `ws-replication` test-d 噪声为 pre-existing（同命令两侧 4 红），按设计「不改 `ws-replication`」，登记而不修。

## 9. 门 8 交付物（可直接粘贴；**SA3 无 issue 发帖权限，请 Host/Controller 执行登记 / 另立 ticket 并回填链接与编号**）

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

### 9.4 T1 ticket 编号 / issue 评论链接回填位（供 Controller）

- T1 ticket：`<待回填>`
- issue #482 评论（D4 让渡 + T1 + 跨仓 follow-ups）：`<待回填>`

## 10. Deviations or blockers

- **无阻塞项**；无越出 ALLOW LIST 的改动。
- **与设计文本的偏离（仅一处，已登记）**：AH-5(b) 采用 SA2 iteration 1 N-2 的**区分性**同视角深路径用例（`{a?:{x?:number}}[] | {a?:{y?:number}}[]` + `[{a:{}}]` + `set u.0.a.y=1`），替代设计 iteration 1 §13.2 表中的非区分性示例 `[{a:{y:1}}]`；`it` 计数不变（14）。理由：设计自身 §7.6.3/§7.9 的论证依赖「全路径 hint 优于只取下一段」，N-2 已裁定原示例不锚 R-13。
- `extract-union-trial.test.ts` 仅头注润色（断言冻结，零断言改动）。
- 实现期未改任何设计 / 规范 / ADR 文件；设计 iteration 1 的 N-1 文本残留（「后续嵌套写 E204」）由本报告 §9.2 按真实行为修正，建议 SA1 后续同步设计文本。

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
