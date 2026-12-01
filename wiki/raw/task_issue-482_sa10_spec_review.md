# SA10 最终规格审查 — issue #482（delivery gate）

- dispatch：`sa-306f930e-34e8-4397-b213-4f9921c0c796`；role：`mabf-sa10`；phase：`spec-review`；iteration：0。
- 被审对象：branch `mabf/issue-482`，committed HEAD `0cdebe5de2cae2eb7b90e1229c914403e4c277b4`；authoritative base `6517fa4aa803d90badcf457b74caba719dc15689`；审查范围为 `git diff 6517fa4..0cdebe5`。
- 输入：Host brief / Owner 评论存档 `wiki/raw/task_issue-482.md`，设计 iteration 2、SA6、SA3、SA4、SA8 配套产物，全部生产/测试/文档交付 diff，以及规范原文。
- 外部登记实测（只读 `gh api`）：[Owner 评论 7302861101](https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7302861101) 的本地存档与票面一致；[门 8 评论 7308451966](https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7308451966) 的 `updated_at` 为 `2026-12-01T10:36:54Z`、MEMBER；[后续票 #483](https://github.com/nomicore-ai/nomicore/issues/483) 为 open，正文确含 (A)–(F)、RA3 两极性、R-15/(F) 和 (C) 新入口声明。
- 方法：静态规格审查 + 只读 git/GitHub 核对。**未运行测试、未启动服务、未修改任何代码/测试/设计/其他审查产物。** `git diff --check 6517fa4..0cdebe5` 由本审查只读复跑，exit 0。

## Verdict：**reject**

功能实现、回归锚、三消费面审计、门 8 登记、设计记录回写、版本与零 ADR diff 均忠实满足票面；未发现提取/导航算法层面的规格错误或 scope creep。

**唯一阻断项是票面「验证门」的字面未达成：交付证据明确记录本侧根 `pnpm test` 为 exit 1、`28 failed | 6056 passed`，不是全绿。** base 也出现环境类失败，只能支持“非本 PR 引入”的归因，不能把本侧红色命令转化为 AC 所要求的绿色根测试门；交付物中也没有后续绿色 CI/复跑证据。按关键 AC 未达成必须 reject 的门槛，本审查不能以“环境噪声”替代验收。

严重度汇总：**1 MAJOR（阻断）/ 3 MINOR（不阻断）**。无 ADR/规范冲突，`requiresConflictRecheck = false`。

---

## 1. 逐要求核对表（requirement → delivered evidence → verdict）

### A. Owner 裁决与「提取语义」

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| A1 | 裁决①：试验全部成员、不在首个接受处短路；合并所有结构接受成员视角；不读 discriminator | `extract.ts:169-192` 以 `accepted` 收集全部接受视角，循环内无接受短路；`:185-187` 单接受者直返、多接受者 `mergeUnionViews`。`extract.ts` 唯一 `discriminator` 命中是 `:167` 的“零读取”注释，`mutation.ts` 无命中；派生表示和 `packages/vfsl/**` 零 diff | **达成** |
| A2 | AC：合法 union 无损；真实成员全部在场字段存在；与 `readLogicalValueAtPath` 投影键集一致；D9 值域规则不变 | 实现上，合法值的真实成员必结构接受并贡献其在场视图，深合并不会删除该视图键；故嵌套归纳可覆盖全部合法 union，而非仅靠样例。契约 A `issue-482-union-extract-deep-merge-contract.test.ts:312-344` 断言原值无损；G 组 `:625-664` 对 other/failed/done/text 与嵌套 circle 比较递归投影形状，并锚 bigint 的 extract/read 各自拒绝 | **达成** |
| A3 | 裁决②：深合并而非浅合并；Y.Map 递归、Y.Array 按下标、标量/XML 取首；`putSnapshotKey` | `extract.ts:194-249`：投影族校验，数组等长校验并逐下标递归，对象按键递归，标量取首；所有对象合并键经 `:246 putSnapshotKey`。AD-13 `issue-482-union-boundary-audit-anchors.test.ts:392-406` 锚 own `__proto__`、原型与 JSON 往返 | **达成** |
| A4 | AC：嵌套同键异形字段在两种声明序均无损；数组视角亦不丢 | 契约 D `:461-497` 对 rect/circle 两种数据 × 两种声明序共四组，另有两组跨声明序等价，均断言原 shape 和 validate ok；D-array `:499-524` 覆盖嵌套数组两序与跨序等价。A-6 另有 dims.radius 两序及 items[0].y | **达成** |
| A5 | 裁决③/AC：非法数据仲裁不变；全拒报声明序首真 issue；全软拒回退成员 0；既有 extract 测试无非法面翻转 | `extract.ts:188-191` 两出口与 base 语义逐字保持，合并仅位于 `:185-187` 的 ≥1 接受路径。契约 E `:526-561` 分别锚首真 issue 的 path/expected/actual 和成员 0 的 `m0` 回退快照；`extract-union-trial.test.ts` 仅按 Owner 裁决修订 Record/封闭对象合法投影，不是非法仲裁翻转 | **达成** |
| A6 | AC：INV-4 构造性保持，并补剥离 discriminator 后逐字节输出锚 | 构造面无 discriminator 读取；契约 F `:594-623` 先证明 fixture 确有缓存，再递归剥离全部 discriminator、另将全部 `byValue` 改指成员 0，并对合法数据及错误结果比较 `JSON.stringify(extractYjsSnapshot(...))` 完全相等。错误 fixture 本身较早失败，但“任何错误路径均不读缓存”由构造性零读取保证 | **达成** |
| A7 | 范围边界：未被任何接受成员声明的键仍不进快照；不是通用未知键检查 | `trialMember` 仍只遍历成员声明字段；契约 E-0 `:579-591` 锚 `legacy` 不进快照；门 8 评论第 1 节逐字登记 D4 让渡。C 组也明确 `kind="system"` 被拦是因 other 视角带入 `rawType`，不是新增通用未知键检查 | **达成** |

### B. 「下游回归」与 Owner 复现场景

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| B1 | 原 6 场景：keep-root other/rawType、failed、done、text；整体 set content；set content.rawType | 契约 A 四组 `:312-344`、B 两组 `:391-414` 均要求 `ok:true`/成功，且 `applyMutationOrFail` 会把 E201/E204/fatal 变成明确测试失败；A-0 提供真实成员提前的因果负控 | **达成** |
| B2 | keep-root 幂等成功且 ROOT 零修改 | 每个 A 用例连续两次 `keepRoot` 均 `{ok:true}`；`observeDeep` 计数为 0，ROOT/messages/m1/content 身份保持，ROOT JSON 不变（契约 `:320-341`） | **达成** |
| B3 | `set content.kind="system"` → 400 零写入，live 不留封闭对象未声明字段 | 契约 C `:436-458` 要求 `ok:false`、issues 非空、状态字节不变、0 update、live 仍恰为 `{kind:"other",rawType:"1"}`，并无 `text`；A-6 对应 case 也以完整 proposed ROOT 校验为 oracle | **达成** |
| B4 | A-6 新增 #482 等价矩阵，含嵌套和声明序变体；零 `it.fails`/skip/only | `issue-237-path-localized-validation-red.test.ts:534-547` 共 12 个 #482 case；统一循环 `:550-581` 断言增量决策 ≡ proposed ROOT 全量校验，成功终态 ≡ oracle 且恰 1 update，失败状态字节不变且 0 update。本审查对整个 `packages/doc-runtime/test` 搜索 `it|describe|test.(fails|skip|only|todo)(`，零命中 | **达成** |

### C. 「mutation-local 消费面审计」与门 8 登记

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| C1 | 边界重建：逐项列 D4 未声明键、缺失字段、Record 成员、嵌套异形等可达输入，标 A-6 覆盖/盲区并裁决 | 设计 `task_issue-482_design.md:590-608` §10.2：R-1/R-2/R-3/R-5 由提取修复落地并有契约/AR 锚；R-4 显式让渡；R-8/R-11 另票；R-9 两树分歧保持。代码 S5/S6 未改，消费的是新无损 `walk` | **达成** |
| C2 | 目标导航：同视角歧义、非法/缺字段基线、Record、嵌套 union ref、数值段、终态、R-15 均有裁决 | R-6/R-7/R-12/R-13/R-14 由 `mutation.ts:514-708` 与 `mutation-local.ts:98-116,477-582` 加固，锚 AH-1/AH-2(a)(b)(c)/AH-3/AH-4/AH-5(a)(b) 均可区分对应缺陷；R-8 让渡 #483。设计 `:608` R-15 明列 absent optional union 字段的合法输入、E205 路径、HEAD 同款、无锚及显式让渡 | **达成** |
| C3 | 写后核验：重投影、set([]) 双侧核验、批量共享边界逐项审计 | §10.2 R-1/R-4/R-5/R-10 覆盖 `verifyBoundaryIntact`、`verifySnapshotIntact` 与 `composeBatchVerify`；AR-3 `:237-249` 锚含 union 的 `set([])` 成功、重提取及 read 一致；D4 和构造载体残余分别显式让渡/#483 | **达成** |
| C4 | 每个盲区必须是“加固 + 回归锚 / 显式让渡 / 另立 ticket + Issue 登记”，不得静默 | 加固锚文件 14 个 `it` 全为普通 `it`；D4 让渡见门 8 评论第 1 节；T1 已实际另立为 #483，门 8 评论第 2 节链接并概括 R-8/R-11/R-15。#483 正文含 (A)–(F)、期望/实际、绕开与修法方向 | **达成** |
| C5 | iteration-2 R-15 必须实际登记；(C) ≥3 成员新入口不得误记为预存在 | 设计 `:608,639,644` 与 #483 (F)、live 缺席极性一致；门 8 评论明示 R-15/(F) 来自 SA4 O-1。#483 (C) 明写“#482 R-6 新引入的可观察入口，HEAD 为 E204 零写入，不是预存在”，并正确区分 2 成员预存在家族 | **达成** |

### D. 「文档与发布」

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| D1 | 设计记录回写 D5 / §4.5.2 / §4.5.3（含“收益为零”）/ §4.5.4 / §6 B11+B19–B21 / INV / §10 / §11 | `task_doc-runtime-extract-yjs-snapshot_design.md`：D5 `:30`；§4.5.2 `:393-420`；§4.5.3 第 3/4 点 `:428-429`；§4.5.4 `:433-437`；B11 `:627`、B19–B21 `:635-637`；INV-4/8 `:105-109`；§10 R2.4 `:697`；§11 `:726-728` | **达成** |
| D2 | R2.4 节含明确“不是 ADR-0003 Plan C”澄清；派生表示/any-of 不变，互斥仍由 validate 按值裁决 | R2.4 `:801-817` 记录修订，`:808` 明确新增“不是 ADR-0003 被否的联合方案 C”；正文 §4.5.3 `:429` 给出完整区分。`packages/vfsl/**` 零 diff；AX-1 `:409-425` 证明并集快照含跨成员键时 validate 与 keep-root 仍拒绝 | **达成** |
| D3 | `extract.ts` 头注同步；ADR-0007 不加修订注记；零 `docs/adr/` diff | `extract.ts:9-15` 同步全成员/深合并/非方案 C，`:161-167` 同步仲裁和 INV-4，`:92-95` 修正 read 不复用。`git diff --name-only 6517fa4..0cdebe5 -- docs/adr` 为空，故 ADR-0007 未加任何注记 | **达成** |
| D4 | `@nomicore/doc-runtime` 0.3.0 → 0.3.1；仓内 workspace 依赖无需重 pin | `packages/doc-runtime/package.json` 恰一行版本 diff 至 `0.3.1`；`pnpm-lock.yaml`、namespace-runtime/registry、apps 均零 diff | **达成** |
| D5 | 跨仓 follow-ups 登记但不实施 | 门 8 评论第 3 节登记 nomic-server 两条 e2e `it.fails` 翻正及依赖链升级；交付 diff 不含 nomic-server，也不含本仓 apps/namespace-runtime/namespace-registry 实现 | **达成** |

### E. 「验证门」

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| E1 | doc-runtime 测试全绿，含 fatal、nested-path、carrier、public-surface guards | SA3 `task_issue-482_sa3_impl.md:112-120` 记录 43 files / **955 tests passed**，新增契约 32、A-6 55、锚 14 的计数闭合；`:162` 记录下游 1277/1277。该目录过滤命令同时暴露全局 ws-replication test-d `Errors 4` 并如实记 exit 1，未伪称整个命令 exit 0；这些是 doc-runtime 外错误，根 typecheck 另绿 | **达成（doc-runtime 测试断言面）** |
| E2 | 根 `pnpm typecheck` 全绿 | SA3 `:122-126` 记录以仓要求的 pnpm 10.28.2 执行，exit 0、15 个 tsconfig 全过 | **达成** |
| E3 | 根 `pnpm test` 全绿 | SA3 `:128-140` 记录本侧 **28 failed / 6056 passed**、exit 1；base **32 failed / 5994 passed**、exit 1。28 条 CLI 失败归因为子进程系统 pnpm v11 撞版本门且两侧相同；另有 test-d 全量差异及定向两侧同红。**没有绿色根测试证据** | **未达成（MAJOR / 阻断）** |
| E4 | `git diff --check` 干净 | SA3 `:144-148` 记录干净；本审查对完整 committed range 复跑亦 exit 0、无输出 | **达成** |

### F. 规范面与范围复核

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| F1 | docs/vfsl v1-spec：对象形 union 键空间 = 成员字段键集并集，字段匹配仍属语义层 | `docs/vfsl/v1-spec.md:210-213` 原文如此；实现只在投影层合并接受视角，未知键仍按 D4 排除，validate 仍决定具体值是否完整匹配一个成员 | **一致** |
| F2 | ADR-0003 INV-4、any-of、被否 Plan C | ADR-0003 `:22-24` 冻结 members/any-of/缓存不改变可观察行为，`:38` 否决会丢失互斥的字段并集超集。交付未改派生形状或 validate；提取器零读缓存，AX-1 证明互斥未丢失 | **一致** |
| F3 | ADR-0007/#237 fatal classification：live 状态异常领域拒绝，E204 留手造派生物/两树分歧；E201 写后偏离仍 fatal | ADR-0007 `:98-114` 与 #237 设计 `:222,229,234` 为直接边界。`UnionViewMismatchError` 只在 `resolveNode:652,655` 抛出；`navOrReject` 仅将该子类转领域 `ok:false`，其余异常原样上抛；S7 四处均改道且发生在 S8 前。既有 `DerivedInvariantError` 两树分歧与 E201 写后核验代码未改 | **一致** |
| F4 | 不得实施已声明的跨仓/后续票工作；不得借审计扩大本票范围 | #483 与跨仓项均只登记；本交付的 mutation.ts/mutation-local.ts 改动对应票面裁决⑤所要求的“加固 + 锚”，不是无关扩张。其余生产 diff 仅 extract 和版本 | **一致，无 scope creep** |

---

## 2. Findings by severity

### MAJOR

#### SA10-M-01 — 根 `pnpm test` 的“全绿”关键 AC 未达成（阻断）

- **要求**：`wiki/raw/task_issue-482.md:63-64` 明列根 `pnpm typecheck` 与 `pnpm test` 全绿。
- **交付事实**：`wiki/raw/task_issue-482_sa3_impl.md:130-140` 明确记录本侧根测试 exit 1、28 failed；base 也 exit 1。门 8 评论末尾只说两侧有同组环境类 CLI 噪声，并未、也不能据此宣称根测试全绿。
- **判断**：环境类且 base 同款，足以支持“不是本 PR 引入的回归”，但不等价于“验收命令全绿”。设计 §13.3 的 base 对照机制允许归因 pre-existing 噪声，并未授权把红色根命令视为满足票面带 checkbox 的全绿 AC；Owner 评论亦无此豁免。本次 committed evidence 未附绿色 CI 或修正子进程 pnpm 后的 exit-0 复跑。
- **必须闭环**：在该精确 HEAD 上，以 `packageManager` 一致且子 CLI 也不会误用系统 pnpm v11 的环境完成根 `pnpm test` exit 0，并交付可核对日志/CI 链接；若确要接受永久环境红，须由 Owner 明确修订 AC，而不能由实现报告自行把“全绿”改写为“base-equivalent red”。在此之前不得宣称全部验证门已达成。

### MINOR（均不另构成阻断）

#### SA10-m-01 — test-d 全量差异的“增量缓存导致”归因未被证据单独钉死

SA3 `:134-140` 的证据支持：base 全量有 4 个 ws-replication test-d 类型错误，本侧全量没有；定向运行时两侧又同样 4 红，故该 test-d 缺陷是 pre-existing。它**不能单独证明**全量差异一定由 vitest tsc 增量缓存造成；未记录 base 清缓存冷跑或其他单变量实验。SA4 O-5 也已承认“未完全钉死”。应把缓存写成高可信假设而非确定事实；门 8 的简写还省略了这组 base/current 差异。此项不改变 M-01：无论归因如何，本侧根命令仍是红色。

#### SA10-m-02 — SA3 报告仍保留门 8 回填占位符，但最终登记已由其他证据闭合

`wiki/raw/task_issue-482_sa3_impl.md:224-227` 的 T1 ticket 和 issue 评论仍为 `<待回填>`，与设计 §13.3“回填到实现报告”不完全同步。实际交付的 dispatch `:52-59`、门 8 评论和可查的 #483 已闭合票面“另票 + Issue 登记”AC，因此只是报告陈旧，不是登记遗漏；后续触达报告时应改为 `7308451966` / `#483`，避免单读 SA3 误判门 8 未完成。

#### SA10-m-03 — R2.4 的“机制面唯一变更点”应收窄为 extract 投影机制

`task_doc-runtime-extract-yjs-snapshot_design.md:803` 写“机制面唯一变更点是 walkUnion … mergeUnionViews”，但同票交付还改变 `mutation.ts` / `mutation-local.ts` 的换根导航，R2.4 `:817` 也交叉引用 R-6/R-7。按该文件是 extract 设计记录可理解为局部口径，但字面易被读成整个 #482 只有 extract 行为变化。建议明确“本提取设计记录的投影机制变更点”，不影响实现正确性或文档 AC 的主要覆盖。

---

## 3. PR/交付必须披露的未达成项与残余（不得被“全绿”措辞掩盖）

1. **根 `pnpm test` AC 尚未达成**：本侧 exit 1 / 28 failed；环境噪声与 base 对照只说明非本 PR 引入，不是绿色门。此项是当前 reject 的唯一阻断原因。
2. ws-replication test-d 的 pre-existing 性有定向双侧证据，但“全量差异由增量缓存造成”仍是未单变量钉死的解释。
3. D4 未声明键仍不进快照、不会由本票通用扫描/修复；`kind="system"` 的拦截不是通用未知键检查。
4. #483 的 (A)–(F) 残余仍需随 PR 链接披露，尤其 **(C) 是 #482 R-6 新引入的可观察入口**，以及 **(F) 合法 absent optional union 字段写仍返回预存在 E205 `ok:false`**。
5. 全成员试验使后位成员 plain 字段内 throwing getter 的可观察结果由 HEAD 的有损 `ok:true` 变为 E100；设计记录 §10 R2.4(c) 与门 8 评论第 4 节已披露，PR 发布说明不应遗漏。
6. nomic-server Hub e2e 翻正和依赖链升级仅登记，未在本票实施；不得把它们写成本交付已完成项。

## 4. 最终结论

除根全仓测试门外，票面「裁决」1–5、范围边界、全部功能/审计/文档/发布 AC、Owner 原复现语义和规范约束均有对应实现与可证伪证据，门 8 与 #483 也已实际完成。**但交付门不能把 exit 1 的根 `pnpm test` 记录判作“全绿”；故本轮 verdict = reject。** 补齐同一 HEAD 的绿色根测试证据后，可针对 E3 单项复核；本静态审查未发现需要因此返工提取或导航实现的规格缺陷。
