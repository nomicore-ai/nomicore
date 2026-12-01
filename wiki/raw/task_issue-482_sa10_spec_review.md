# SA10 最终规格审查 — issue #482（delivery gate，iteration 1）

- dispatch：`sa-592f734e-45be-478b-987a-81f47c59247a`；role：`mabf-sa10`；phase：`spec-review`；iteration：1。
- 被审对象：branch `mabf/issue-482`，committed HEAD `4f903ed617e051e1248609bc21e3fb56d627714e`；authoritative base `6517fa4aa803d90badcf457b74caba719dc15689`；审查范围 `git diff 6517fa4..4f903ed`。
- 输入：Host brief / Owner 评论存档 `wiki/raw/task_issue-482.md`，设计 iteration 2、SA6、SA3 iteration 1、SA4、SA8/SA9 配套产物，全部生产/测试/文档交付 diff、规范原文，以及 SA3 指向的原始门日志。
- 外部登记只读复核：[Owner 评论 7302861101](https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7302861101) 为 `2026-12-01T06:25:47Z`、MEMBER，正文与本地存档一致；[门 8 评论 7308451966](https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7308451966) 为 `2026-12-01T10:36:54Z`、MEMBER；[后续票 #483](https://github.com/nomicore-ai/nomicore/issues/483) 为 open，正文含 (A)–(F)、RA3 各极性、R-15/(F) 及 (C) 新入口声明。#482 当前仍只有上述两条评论，没有更新的 Owner 要求。
- 方法：静态规格审查 + 只读 git/GitHub 核对 + 对既有原始日志做独立计数/对账。**本审查未运行测试、未启动服务、未修改代码/测试/设计或其他审查产物。** `git diff --check 6517fa4..4f903ed` 由本审查只读复跑，exit 0。

## Verdict：**approve**

iteration-0 唯一阻断项 SA10-M-01 已由可核对的绿色根测试闭环；三项 MINOR 亦全部按原要求收窄或回填。票面「裁决」1–5、范围边界、全部 Acceptance criteria、Owner 原复现语义、门 8 登记与规范约束均达成，未发现新的遗漏、部分实现、错误实现或 scope creep。

严重度汇总：**0 BLOCKER / 0 MAJOR / 0 未闭合 MINOR**；iteration-0 的 **1 MAJOR + 3 MINOR 均已关闭**。无 ADR/规范冲突，`requiresConflictRecheck = false`。

---

## 1. SA10-M-01 闭环复核：根 `pnpm test` 全绿 AC 已达成

### 1.1 命令、环境与原始证据

| 核对点 | 交付证据与本审查复核 | 判断 |
|---|---|---|
| 精确命令 | SA3 §7 门 4 闭环（`task_issue-482_sa3_impl.md:153-213`）及原始日志 `/tmp/sa3-gate4-final-pnpm10282.log:1-20`：`PATH=/tmp/sa3-pnpm-10.28.2/bin:$PATH node "$HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs" test` | **未改成过滤/定向测试**；顶层由 pinned pnpm 10.28.2 执行根 `test` script |
| 根 script 未变 | 根 `package.json:6,11` 为 `packageManager: pnpm@10.28.2`、`test: NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck`；原始日志 `:14-15` 逐字回显同一 script。`git diff 6517fa4..4f903ed -- package.json pnpm-lock.yaml` 为空 | **命令范围与票面要求的根 `pnpm test` 完全相同** |
| 子 CLI 不会拾取系统 pnpm v11 | 仓外 wrapper `/tmp/sa3-pnpm-10.28.2/bin/pnpm` 当前仍存在，内容恰为 `exec node "$HOME/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs" "$@"`；inline `PATH` 将其置于首位。日志 `:7-11` 记录 repo=10.28.2、wrapper 下 `pnpm -v`=10.28.2、被遮蔽 system=11.28.5 | wrapper 只修正 package-manager 解析，不改测试/fixture/oracle；iteration-0 因 v11 版本门失败的 8 个 CLI 文件本次全部转绿，与机理相互印证 |
| 原始日志完整性 | `/tmp/sa3-gate4-final-pnpm10282.log` 共 803 行；本审查实测 SHA-256 = `3dd51d79dbb84fba5dd6a999f1895b234acbedeb5958e38647f47099c1701880`，与 SA3 `:212` 完全一致 | **可核对证据成立** |
| 绿色结果 | 日志 `:794-803`：`Test Files 495 passed (495)`、`Tests 6084 passed (6084)`、`Type Errors no errors`、`EXIT:0`；独立扫描未见任何 `FAIL` 文件行 | **全绿，不是 base-equivalent red，也不是对失败的归因豁免** |
| 28 条旧失败闭环 | SA3 `:197-211` 逐文件列出 8 个原失败文件均 `✓`，合计 76 tests passed；最终根命令不是另跑这 8 文件，而是完整 495 文件 | 旧环境失败已实际转绿，focused run 仅为附加核对，未替代全量门 |

日志 `:9` 另列了“PATH first 2 entries”，其中没有 wrapper；仅凭这个两项截断快照不能推断测试进程的完整 effective PATH，也不能推翻上述闭环：精确命令的 inline environment override、wrapper 下实测 `pnpm -v=10.28.2`、以及原先恰由系统 v11 版本门造成的 28 个失败全部转绿，三项共同证明子 CLI 的版本门问题已被消除。本审查没有把该宿主导出 PATH 行误当作子进程仍使用 v11 的证据。

### 1.2 计数对账：495 / 6084 完全闭合

本审查直接解析原始日志的逐文件 `✓` 行，而不是照抄 SA3 汇总：

| 类别 | 文件数 | tests |
|---|---:|---:|
| runtime `*.test.ts` | **441** | **5809** |
| typecheck `*.test-d.ts` | **54** | **275** |
| 合计 | **495 = 441 + 54** | **6084 = 5809 + 275** |

- 495 条逐文件记录全部唯一，无重复文件；附 A 的 16 个 package/domain 分项与本审查独立汇总逐项相同。
- 附 B 的 495 条记录与原始日志按「runtime/typecheck、路径、test 数」规范化后**逐项、逐序完全一致**。
- doc-runtime 分项为 **39 runtime files / 927 tests + 4 typecheck files / 28 tests = 43 files / 955 tests**，与门 2 的 43/955 断言面精确闭合；fatal、nested-path、carrier、public-surface guards 均在同一次 exit-0 根运行中。

### 1.3 是否弱化或缩小断言：没有

- `git diff --exit-code 0cdebe5..4f903ed -- packages` **exit 0、输出为空**。
- `git diff --name-status 0cdebe5..4f903ed -- . ':(exclude)wiki/raw/**'` 同样为空；两提交之间的全部变化仅是五个 `wiki/raw` 证据/审查文件：SA3 报告、extract 设计记录、dispatch、SA9、SA10。
- 因而不是“代码相同但测试被改”的情形：**生产源码、测试源码、type tests、fixture、oracle、根 script、lockfile 全部相同**。没有新增 skip/only/fails、没有过滤参数、没有删除或放宽断言。当前 doc-runtime 测试目录对 `it|describe|test.(fails|skip|only|todo)(` 的搜索亦为零命中。

### 1.4 运行 SHA 为 `0cdebe5`，为何满足交付 HEAD `4f903ed` 的 AC

原始日志明确记录运行对象为 `0cdebe5de2cae2eb7b90e1229c914403e4c277b4`，而本轮交付 HEAD 是 `4f903ed`。本审查明确判定：**该运行对 `4f903ed` 的交付产品内容有效，满足根测试 AC。** 理由不是笼统的“docs-only 无所谓”，而是可验证的输入同一性：

1. `0cdebe5..4f903ed` 的非 `wiki/raw` diff 为空，尤其 `packages` diff 逐字为空；根 `package.json` 与 lockfile 也未变。因此测试执行所消费的全部源码、测试、配置与依赖声明是同一 Git 内容。
2. 后续五个变化文件都是 `wiki/raw` 证据，不是发布包内容。对测试源码的引用搜索只发现注释引用这些任务文档，没有测试在运行时读取它们；SA3 运行时在途的两份 wiki 文本编辑同样不改变测试输入。
3. 根测试 AC 验收的是交付产品的行为与类型门，不要求每追加一份审查证据就机械重跑同一测试树。本审查已用 commit diff 建立运行树与交付树的全部有效测试输入等价，而非以 SHA 不同作形式性否决。

故无需把 `0cdebe5` 伪称为当前 HEAD，也无需要求在 `4f903ed` 上再制造一次重复运行；如实记录两个 SHA 并证明产品内容同一即可。

### 1.5 其余验证门

- 根 `pnpm typecheck`：`/tmp/sa3-gate3-final-pnpm10282.log` 记录同一 pinned 环境、运行 SHA `0cdebe5`、15 个 tsconfig 串联命令、`EXIT:0`；同样因有效输入同一而覆盖 `4f903ed`。
- `git diff --check 6517fa4..4f903ed`：本审查复跑 exit 0、无输出。

**结论：SA10-M-01 关闭，E3 从“未达成”改为“达成”。**

---

## 2. 逐要求核对表（requirement → delivered evidence → verdict）

### A. Owner 裁决与「提取语义」

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| A1 | 裁决①：试验全部成员、不在首个接受处短路；合并所有结构接受成员视角；不读 discriminator | `extract.ts:169-192` 以 `accepted` 收集全部接受视角，接受分支仅 `continue`；`:185-187` 单接受者直返、多接受者 `mergeUnionViews`。`extract.ts` 唯一 `discriminator` 命中是 `:167` 的零读取注释，`mutation.ts`/`mutation-local.ts` 无命中；派生表示与 `packages/vfsl/**` 零 diff | **达成** |
| A2 | AC：任一合法 union 无损；真实成员全部在场字段存在；与 `readLogicalValueAtPath` 投影键集一致；D9 不变 | 合法值的真实成员必结构接受并贡献全部声明且在场的字段，深合并不删除该视角键；嵌套归纳覆盖合法 union。契约 A `issue-482-union-extract-deep-merge-contract.test.ts:312-344` 断言原值无损；G 组 `:625-664` 比较递归投影形状并锚 bigint 的 extract/read 各自拒绝 | **达成** |
| A3 | 裁决②：深合并；Y.Map 递归、Y.Array 按下标、标量/XML 取首；`putSnapshotKey` | `extract.ts:194-249`：投影族校验、数组等长并逐下标递归、对象按键递归、标量取首；所有对象合并键经 `:246 putSnapshotKey`。AD-13 `issue-482-union-boundary-audit-anchors.test.ts:392-406` 锚 own `__proto__`、原型与 JSON 往返 | **达成** |
| A4 | AC：嵌套同键异形字段在两种声明序均无损；数组视角亦不丢 | 契约 D `:461-497` 覆盖 rect/circle 两种数据 × 两种声明序及跨序等价，均断言原 shape 和 validate ok；D-array `:499-524` 覆盖嵌套数组两序与跨序等价；A-6 另有 dims.radius 两序及 items[0].y | **达成** |
| A5 | 裁决③/AC：非法数据仲裁不变；全拒首真 issue、全软拒回退成员 0；既有 extract 测试无非法面翻转 | `extract.ts:188-191` 两出口保持 base 语义，合并仅在 `:185-187` 的 ≥1 接受路径。契约 E `:526-561` 分别锚首真 issue path/expected/actual 与成员 0 回退快照；`extract-union-trial.test.ts` 仅按 Owner 裁决修订合法投影，不是非法仲裁翻转 | **达成** |
| A6 | AC：INV-4 构造性保持，并补剥离 discriminator 后逐字节输出锚 | 构造面零 discriminator 读取；契约 F `:594-623` 先证明 fixture 有缓存，再剥离全部 discriminator、另篡改全部 `byValue`，对合法与错误结果比较 `JSON.stringify(extractYjsSnapshot(...))` 完全相等 | **达成** |
| A7 | 范围边界：未被任何接受成员声明的键仍不进快照；不是通用未知键检查 | `trialMember` 仍只遍历成员声明字段；契约 E-0 `:579-591` 锚 `legacy` 不进快照；门 8 评论第 1 节登记 D4 让渡。`kind="system"` 被拦是 other 视角带入 `rawType`，不是新增通用未知键检查 | **达成** |

### B. 「下游回归」与 Owner 复现场景

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| B1 | 原 6 场景：keep-root other/rawType、failed、done、text；整体 set content；set content.rawType | 契约 A 四组 `:312-344`、B 两组 `:391-414` 均要求 `ok:true`/成功；`applyMutationOrFail` 会把 E201/E204/fatal 变成明确失败；A-0 提供真实成员提前的因果负控 | **达成** |
| B2 | keep-root 幂等成功且 ROOT 零修改 | 每个 A 用例连续两次 `keepRoot` 均 `{ok:true}`；`observeDeep` 计数为 0，ROOT/messages/m1/content 身份保持，ROOT JSON 不变（契约 `:320-341`） | **达成** |
| B3 | `set content.kind="system"` → 400 零写入，live 不留封闭对象未声明字段 | 契约 C `:436-458` 要求 `ok:false`、issues 非空、状态字节不变、0 update、live 仍恰为 `{kind:"other",rawType:"1"}` 且无 `text`；A-6 对应 case 以完整 proposed ROOT 校验为 oracle | **达成** |
| B4 | A-6 新增 #482 等价矩阵，含嵌套和声明序变体；零 `it.fails`/skip/only | `issue-237-path-localized-validation-red.test.ts:534-547` 共 12 个 #482 case；统一循环 `:550-581` 断言增量决策 ≡ proposed ROOT 全量校验，成功终态 ≡ oracle 且恰 1 update，失败状态字节不变且 0 update。整个 doc-runtime 测试目录禁用标记搜索零命中 | **达成** |

### C. 「mutation-local 消费面审计」与门 8 登记

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| C1 | 边界重建：逐项列 D4 未声明键、缺失字段、Record 成员、嵌套异形等可达输入，标覆盖/盲区并裁决 | 设计 `task_issue-482_design.md:590-608` §10.2：R-1/R-2/R-3/R-5 由提取修复落地并有契约/AR 锚；R-4 显式让渡；R-8/R-11/R-15 另票；R-9 两树分歧保持。S5/S6 消费新无损 `walk` | **达成** |
| C2 | 目标导航：同视角歧义、非法/缺字段基线、Record、嵌套 union ref、数值段、终态、R-15 均有裁决 | R-6/R-7/R-12/R-13/R-14 由 `mutation.ts:514-708` 与 `mutation-local.ts:98-116,477-582` 加固，AH-1/AH-2(a)(b)(c)/AH-3/AH-4/AH-5(a)(b) 锚均可区分对应缺陷；R-8 让渡 #483。设计 `:608` R-15 明列 absent optional union 字段、E205、HEAD 同款及显式让渡 | **达成** |
| C3 | 写后核验：重投影、set([]) 双侧核验、批量共享边界逐项审计 | §10.2 R-1/R-4/R-5/R-10 覆盖 `verifyBoundaryIntact`、`verifySnapshotIntact` 与 `composeBatchVerify`；AR-3 `:237-249` 锚含 union 的 `set([])` 成功、重提取及 read 一致；D4 和构造载体残余分别显式让渡/#483 | **达成** |
| C4 | 每个盲区必须是“加固 + 回归锚 / 显式让渡 / 另立 ticket + Issue 登记”，不得静默 | 14 个审计锚均为普通 `it` 并进入最终绿色根运行；D4 让渡见门 8 评论第 1 节；T1 已实际另立为 #483，门 8 评论第 2 节链接并概括 R-8/R-11/R-15。#483 正文含 (A)–(F)、期望/实际、绕开与修法方向 | **达成** |
| C5 | R-15 必须实际登记；(C) ≥3 成员新入口不得误记为预存在 | 设计 `:608,639,644` 与 #483 (F) 的 live 缺席极性一致；门 8 评论明示 R-15/(F) 来自 SA4 O-1。#483 (C) 明写“#482 R-6 新引入的可观察入口，HEAD 为 E204 零写入，不是预存在”，并区分 2 成员预存在家族 | **达成** |

### D. 「文档与发布」

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| D1 | 设计记录回写 D5 / §4.5.2 / §4.5.3（含“收益为零”）/ §4.5.4 / §6 B11 / INV 表 | `task_doc-runtime-extract-yjs-snapshot_design.md`：D5 `:30`；§4.5.2 `:393-420`；§4.5.3 第 3/4 点 `:428-429`；§4.5.4 `:433-437`；B11 `:627`、B19–B21 `:635-637`；INV-4/8 `:105-109`；§10 R2.4 `:697`；§11 `:726-728` | **达成** |
| D2 | 明示“不是 ADR-0003 Plan C”；派生表示/any-of 不变，互斥仍由 validate 按值裁决 | §4.5.3 `:429` 给出完整区分，R2.4 `:801-817` 记录修订。`packages/vfsl/**` 零 diff；AX-1 `:409-425` 证明并集快照含跨成员键时 validate 与 keep-root 仍拒绝 | **达成** |
| D3 | `extract.ts` 头注同步；ADR-0007 不加修订注记；零 `docs/adr/` diff | `extract.ts:9-15` 同步全成员/深合并/非方案 C，`:161-167` 同步仲裁和 INV-4，`:92-95` 修正 read 不复用。`git diff --name-only 6517fa4..4f903ed -- docs/adr` 为空 | **达成** |
| D4 | `@nomicore/doc-runtime` 0.3.0 → 0.3.1；仓内 workspace 依赖无需重 pin | `packages/doc-runtime/package.json:3` 为 `0.3.1`，相对 base 恰一行版本 diff；`pnpm-lock.yaml`、namespace-runtime/registry、apps 均零 diff | **达成** |
| D5 | 跨仓 follow-ups 登记但不实施 | 门 8 评论第 3 节登记 nomic-server 两条 e2e `it.fails` 翻正及依赖链升级；交付 diff 不含 nomic-server，也不含本仓 apps/namespace-runtime/namespace-registry 实现 | **达成** |

### E. 「验证门」

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| E1 | doc-runtime 测试全绿，含 fatal、nested-path、carrier、public-surface guards | 最终根运行附 A：doc-runtime 39 runtime + 4 typecheck = **43 files**，927 + 28 = **955 tests**，全部 passed；附 B 明列 fatal、nested-path、carrier、public-surface 文件均 `✓`。与门 2 的 43/955 对账一致 | **达成** |
| E2 | 根 `pnpm typecheck` 全绿 | `/tmp/sa3-gate3-final-pnpm10282.log`：pinned pnpm 10.28.2、15 个 tsconfig、`EXIT:0`；有效输入与 `4f903ed` 同一 | **达成** |
| E3 | 根 `pnpm test` 全绿 | `/tmp/sa3-gate4-final-pnpm10282.log`：exit 0，**495/495 files、6084/6084 tests、Type Errors no errors**；SHA-256 匹配；独立计数和附 A/B 对账闭合；无断言/范围弱化，运行树与交付产品内容同一 | **达成（SA10-M-01 已闭环）** |
| E4 | `git diff --check` 干净 | 本审查对完整 committed range `6517fa4..4f903ed` 复跑 exit 0、无输出 | **达成** |

### F. 规范面与范围复核

| # | Requirement | Delivered evidence | Verdict |
|---|---|---|---|
| F1 | docs/vfsl v1-spec：对象形 union 键空间 = 成员字段键集并集，字段匹配仍属语义层 | `docs/vfsl/v1-spec.md:210-213` 原文如此；实现只在投影层合并接受视角，未知键仍按 D4 排除，validate 仍决定具体值是否完整匹配一个成员 | **一致** |
| F2 | ADR-0003 INV-4、any-of、被否 Plan C | ADR-0003 `:22-24` 冻结 members/any-of/缓存不改变可观察行为，`:38` 否决会丢失互斥的字段并集超集。交付未改派生形状或 validate；提取器零读缓存，AX-1 证明互斥未丢失 | **一致** |
| F3 | ADR-0007/#237 fatal classification：live 状态异常领域拒绝，E204 留手造派生物/两树分歧；E201 写后偏离仍 fatal | ADR-0007 `:98-114` 与 #237 设计 `:222,229,234` 为直接边界。`UnionViewMismatchError` 只在 `resolveNode:652,655` 抛出；`navOrReject` 仅将该子类转领域 `ok:false`，其余异常原样上抛；S7 四处均改道且发生在 S8 前。既有两树分歧与 E201 写后核验代码未改 | **一致** |
| F4 | 不得实施已声明的跨仓/后续票工作；不得借审计扩大本票范围 | #483 与跨仓项均只登记；本交付的 mutation.ts/mutation-local.ts 改动对应票面裁决⑤要求的“加固 + 锚”。其余生产 diff 仅 extract 和版本；`0cdebe5..4f903ed` 更只有证据文本 | **一致，无 scope creep** |

---

## 3. iteration-0 MINOR 复核

| Finding | 最终证据 | 结论 |
|---|---|---|
| **SA10-m-01**：test-d 全量差异的缓存归因过强 | SA3 `:149` 明确区分“已确证”（文件零 diff + 定向双侧同 4 红）与“**高置信度假设（未被单变量实验钉死）**”（vitest tsc 增量缓存），并记录最终复跑方向可复现但单一成因仍未钉死；`:875` 同样如实登记 | **已关闭**。最终根运行已全绿，该假设只解释 iteration-0 历史差异，不再承担 AC 豁免作用 |
| **SA10-m-02 / SA9 S9-1**：T1、评论链接与 reviewed HEAD 回填 | 当前 `4f903ed` 的 SA3 §9.4 `:817-822` 已含 `#483`、canonical `#482#issuecomment-7308451966`、门 8 时间戳及实现/评审 commit 关系，不再有 `<待回填>`；外部链接均实测可查 | **已关闭**。§9.4 的 `0cdebe5` 是上一轮评审/实际运行的历史坐标；本轮 HEAD `4f903ed` 由本文明确固定并证明产品同一，不构成新的占位或登记遗漏，也无需为自指当前 SHA 无限重写历史报告 |
| **SA10-m-03**：R2.4“机制面唯一变更点”口径过宽 | 设计记录 `:803` 已改为“**本提取设计记录的投影机制变更点**”，并同句注明本票还含 `mutation.ts` / `mutation-local.ts` 换根导航加固、不属该提取记录的机制面 | **已关闭** |

---

## 4. Findings by severity

### BLOCKER

无。

### MAJOR

无未闭合项。iteration-0 的 **SA10-M-01** 已按本报告 §1 的原始日志、环境、全量计数、断言完整性和产品内容同一性证据关闭。

### MINOR

无未闭合项。iteration-0 的 **SA10-m-01 / m-02 / m-03** 均已按原要求修正；本轮未新增规格级 MINOR。

---

## 5. PR/交付必须继续披露的让渡与残余（不是未完成 AC）

1. **D4 范围边界**：未被任何结构接受成员声明的 live 键仍不进快照，union 边界写不发现、不修复、不扫描；`kind="system"` 的拦截不是通用未知键检查。以[门 8 评论](https://github.com/nomicore-ai/nomicore/issues/482#issuecomment-7308451966)第 1 节为准。
2. **#483 未在本票实施**：(A)–(F) 残余须随 PR 链接披露，尤其 **(C) 是 #482 R-6 新引入的可观察入口**，以及 **(F) 合法 absent optional union 字段写仍返回预存在 E205 `ok:false`**。这些是已按票面 AC 显式让渡并登记的后续工作，不得写成本交付已修复。
3. **跨仓 follow-ups 未实施**：nomic-server Hub e2e 翻正与 `@nomicore/namespace-runtime` → `@nomicore/doc-runtime@0.3.1` 依赖链升级只登记，不属于本仓交付完成项。
4. **可观测行为变化**：全成员试验使后位成员 plain 字段内 throwing getter 从 HEAD 的有损 `ok:true` 变为 E100；设计记录 §10 R2.4(c) 与门 8 评论第 4 节已披露，发布说明不应遗漏。
5. **历史验证记录的时间序**：门 8 评论写于绿色闭环之前，末尾保留当时的系统 pnpm v11 红色根运行记录；最终状态以 SA3 §7 门 4 闭环及本报告 §1 的 exit-0 原始日志为准。旧 test-d“增量缓存”解释仍是高置信度假设，不应在 PR 中写成已单变量证明的事实，但它不再影响任何绿色验收结论。

**未达成/部分达成/不可达成的 AC：无。**

## 6. 最终结论

根 `pnpm test` 的关键 AC 已有真实、完整、可核对的 exit-0 证据，不再依赖环境噪声归因；495/6084 计数、逐包/逐文件附录和 SHA-256 均闭合，测试命令与断言面未弱化。运行于 `0cdebe5` 对交付 HEAD `4f903ed` 有效，是因为两提交的全部有效产品/测试输入相同，差异仅为 `wiki/raw` 证据。

票面「裁决」1–5、范围边界、全部功能/审计/文档/发布/验证 AC、Owner 原复现语义、门 8/#483 登记及 vfsl、ADR-0003、ADR-0007 规范约束均得到满足。**本轮 verdict = approve。**
