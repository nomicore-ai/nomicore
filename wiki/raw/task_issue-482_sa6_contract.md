# Issue #482 — SA6 验收契约与红灯证据（bug / acceptance-contract，iteration 0）

> dispatch `sa-a7809699-cc12-4448-ba73-1cf9b9e4ecdd`（role `mabf-sa6`，phase `acceptance-contract`）。
> Worktree HEAD：`6517fa4aa803d90badcf457b74caba719dc15689`（branch `mabf/issue-482`，base `main`
> 同 commit）。**未修改生产实现**（临时的敏感度 mutation 已逐字节还原，见 §16）；未 commit / push /
> 创建 PR / 调度其他 SA。
>
> 本文件是任务归档：诊断、根因链、正/负对照、可执行验收契约、红灯/绿灯运行证据、影响面与
> 残留下一步。契约主体落位 `packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`。

## 1. Task type and inputs

- **Task type：bug。** 目标：证明 `@nomicore/doc-runtime` 0.3.0 `extractYjsSnapshot` 的 union
  提取「首个接受者胜 + 只按字段在场判定」会把「真实成员声明序在后」的合法数据的独有字段静默
  丢弃，并据此把 keep-root 误判 / union 边界 fatal / 非法判别字段写入放行固化为可执行契约。
- **Host-owned 只读输入：**
  - `wiki/raw/task_issue-482.md`（任务简报，from GitHub issue #482；「裁决」节 owner 权威）；
  - `wiki/raw/task_issue-482_dispatch.md`（round-start facts：base=`main`、HEAD、无历史 SA 产物）。
- **Owner 输入（必须映射）：** Issue 评论 `7302861101`、`updated_at 2026-12-01T06:25:47Z`、
  author `welltop-jim-wang`、association `MEMBER`——转换 task ticket 前的原始 body 存档，含根因
  证据、`repro-keep-root-union.mjs` 复现脚本与事故记录（详见 §2）。
- **仓库内规范/证据输入：** `docs/adr/0003-evaluator-derived-schema.md`（union any-of + 判别式
  缓存条款）、`docs/adr/0007-logical-validation-and-yjs-runtime-bridge.md`（两步分离 / 零写入）、
  `docs/adr/0008-…`（`readLogicalValueAtPath` 无损读面）、
  `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`（D4/D5/D9/D13、§4.5.2/§4.5.3、B11、
  INV-4）、`packages/doc-runtime/src/{extract,schema-replace,mutation-local,read,install-verify}.ts`
  与既有测试。
- **缺失输入（如实登记）：** 本 slug 无 `_relevant_decisions.md`、`_conflict_report.md`、无任何
  SA8/SA1/SA3/SA4/SA7 历史产物（dispatch §Round-start facts 已确认）。按 skill 指引以任务简报、
  源码、ADR 与现有测试继续；缺失未阻止复现/根因证明/契约建立。

## 2. Owner comment mapping（评论 `7302861101` → 本契约）

> 评论原文（存档摘要）：`walkUnion` 采用「首个接受者胜」，`trialMember` 成员试验只按字段**是否
> 在场**判定、不读判别式**值**；声明序靠前成员的必填字段恰为当前数据子集时会先「接受」真实属于
> 后面成员的数据，个人成员独有字段被静默丢弃。下游 keep-root（`schema-replace.ts:224-228`）与
> mutation-local 的 union 边界路径（`mutation-local.ts:346/448/501`）复用同一 `walk`，吃到残缺
> 快照；`readLogicalValueAtPath` 不复用该遍历 → 「读回正常、重校验失败」。事故：nomic-server Hub
> 上 `nightowl@2 → @3` keep-root 恒 400、同 id 同文本重提亦 400、合法 union 边界 mutate 500
> `committed:true` → 后续 503（mutate + schema 两写槽 fatal），反向可让非法数据通过写校验。

| Owner 输入要素 | 本契约落实位置（可执行锚） |
|---|---|
| 根因：首个接受者胜；trial 只按在场、不读判别式值 | §8 根因链；契约 D/F 组（union 键空间并集、discriminator 死数据） |
| `repro-keep-root-union.mjs` 5 场景 | 契约 A/B/C 组（另加 done enrichment 负控）；§5 临时 probe 逐字复刻输出 |
| 事故：keep-root 同 id 同文本重提 400 | 契约 A 组 `keepRoot` 幂等两次调用 + ROOT 零修改 |
| 事故：合法 union 边界 mutate 500 → 503 | 契约 B 组（整体 set / 成员字段 set 均要求 `ok:true`，不抛 E201/E204） |
| 事故：非法数据通过写校验 | 契约 C 组（`set content.kind="system"` → 领域拒绝 + 零写入 + live 无未声明字段） |
| 票面「裁决」① 键空间并集、不读判别式 | 契约 A/D/E-0 组；F 组（INV-4）；A-6 #482 增补 |
| 票面「裁决」② 深合并（map 递归 / array 按下标 / 标量·XML 取首 / `putSnapshotKey`） | 契约 D 组（嵌套 dims）+ D-array 组（嵌套 Y.Array 元素） |
| 票面「裁决」③ 全拒首真 issue / 全软拒回退成员 0 | 契约 E 组（HEAD 与修复后均须绿） |
| 票面「裁决」④ 文档回写非 ADR、零 ADR 改动 | 本契约零 `docs/adr/**` diff；文档回写属实现轮 AC（§3） |
| 票面「裁决」⑤ mutation-local 消费面审计 | §10 影响面输入表 + §15 残留下一步（审计裁决归设计/评审） |
| 事故记录（Hub HTTP 级 500/503、nightowl 迁移） | 属 nomic-server 跨仓 follow-up（不在本票，§3）；本包锚点覆盖其可观察根因 |
| 范围边界（未被任何成员声明的键仍不进快照；非通用未知键检查） | 契约 E-0 组「本票不修」负控；C 组注释 |

## 3. SA8 constraints（无 SA8 产物时的前置约束归档）

- 本 slug **无 SA8 conflict-gate 产物**（dispatch 明示）。本契约不扩展公共 API、不改包 `exports`、
  不改 `docs/adr/**`、不改 `@nomicore/vfsl`/`persistence`/协议包；测试只消费既有公共接缝
  （`extractYjsSnapshot` / `replaceSchemaAndRoot` / `applyValidatedMutation` /
  `readLogicalValueAtPath`）与 `@nomicore/vfsl` 既有编译/校验面。
- 实现轮必须保留的约束：零 ADR diff；`@nomicore/doc-runtime` 0.3.0 → 0.3.1（`package.json`）；
  设计记录 D5 / §4.5.2 / §4.5.3（第 3 点「收益为零」论证）/ §6 B11 / INV 表 + `extract.ts` 头注
  回写；明示修复不是 ADR-0003 被否的「联合方案 C（字段并集超集）」（派生表示与 any-of 不变，
  只有投影层改为并集视角，互斥仍由 `validateLogicalSnapshot` 按值裁决）。
- 跨仓 follow-ups 不在本票：nomic-server Hub e2e 的 `it.fails` → `it` 翻转、
  `@nomicore/namespace-runtime → @nomicore/doc-runtime` 依赖链升级。
- 本契约是 **SA6 验收面**，不是实现设计：深合并的具体代码结构、mutation-local 审计的逐项裁决
  由 SA1/SA3/SA4 完成；SA6 只固定可观察行为与红灯/绿灯判据。

## 4. Environment and baseline

| 项 | 事实 |
|---|---|
| Worktree | `/home/wangjian/nomicore-fix-issue-482`，branch `mabf/issue-482` |
| HEAD / base | `6517fa4aa803d90badcf457b74caba719dc15689`（`origin/main` 同点，未 rebase） |
| Node | `v24.13.0` |
| pnpm | 仓库 `packageManager: pnpm@10.28.2`；宿主 corepack 缓存执行 `node ~/.cache/node/corepack/v1/pnpm/10.28.2/bin/pnpm.cjs`（系统 shim 为 pnpm 11，直接 `pnpm` 版本门失败——非任务问题） |
| 依赖安装 | `pnpm install --frozen-lockfile` 成功（reused 65 / added 65；`pnpm-lock.yaml` 零 diff） |
| vitest / TS / yjs | `3.2.7` / `5.9.3` / `13.6.32` |
| 真实测试入口 | 根 `package.json` `test: NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck`；`vitest.config.ts` include `packages/*/test/**/*.test.ts`（本契约自动被发现） |
| 基线健康 | `tsc -p packages/doc-runtime/tsconfig.json` 绿；`tsc -p tsconfig.typecheck.json` 绿；`git diff --check` 绿 |
| 基线行为（HEAD） | `repro-keep-root-union.mjs` 故障 5/5 命中；本契约目标面 15/32 红（§5/§13） |

## 5. Positive reproduction

### 5.1 临时 probe（逐字复刻 issue 评论 repro；已删除，§16）

`packages/doc-runtime/repro-issue-482.probe.mts`（经 source 条件导入 `./src/index.js`，避免依赖
`dist`；HEAD 无构建产物）输出（HEAD，2026-12-01）：

```text
[RED ] keep-root other/rawType  extract={"kind":"other"}；read={"kind":"other","rawType":"10000"}；keep-root=[{"message":"联合成员 4/4：缺少必填字段 \"rawType\"","path":["messages","m1","content","rawType"]}]
[RED ] keep-root image + failed enrichment  extract={"kind":"image","mediaId":"x","enrichment":{"status":"failed","at":1}}；read={"kind":"image","mediaId":"x","enrichment":{"status":"failed","reason":"r","at":1}}；keep-root=[{"message":"联合成员 2/4：联合成员 2/3：缺少必填字段 \"reason\"",…}]
[ok  ] keep-root image + done enrichment  extract={…"status":"done","summary":"s","at":1}；read=同形；keep-root=ok
[ok  ] keep-root 对照 text  extract={"kind":"text","text":"hi"}；read=同形；keep-root=ok
[RED ] mutate set content（整体，合法）  DocRuntimeFatalError: DOCRT-E201: … 键 "ROOT" 读回键集 ["kind"] 与对照安装读回键集 ["kind","rawType"] 不等 …（committed:true）
[RED ] mutate set content.rawType  DocRuntimeFatalError: DOCRT-E204: 写前 internal 不变量破坏（validated map child 缺少结构字段（rawType））…本调用零写入
[RED ] mutate set content.kind=system（应 400，且不得留下非法数据）  result={"ok":true} live={"kind":"system","rawType":"1"}
[ok  ] nested circle 数据 / circle-first  snapshot={"shape":{"kind":"circle","dims":{"radius":1}}}；validate=ok
[RED ] nested circle 数据 / rect-first  snapshot={"shape":{"kind":"circle","dims":{}}}；validate=[缺少必填字段 "radius"]
[RED ] nested rect 数据（镜像对照） / circle-first  snapshot={"shape":{"kind":"rect","dims":{}}}；validate=[缺少必填字段 "w"/"h"]
[ok  ] nested rect 数据（镜像对照） / rect-first  snapshot={…"dims":{"w":2,"h":3}}；validate=ok
[ok  ] arbitration 全拒 → 声明序首真 issue；[ok] 全软拒 → 回退成员 0；[ok] INV-4 剥离 discriminator 输出逐字节不变
7 RED
```

（issue 原文 5 RED；本 probe 另加嵌套同名异形双声明序 2 项，故 7 RED。临时参考修复下同一 probe
输出 `ALL GREEN`，见 §9.2。）

### 5.2 契约文件正红（HEAD，真实 runner）

命令：`NODE_OPTIONS=--conditions=nomicore-source ./node_modules/.bin/vitest run packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`

- `Test Files 1 failed (1)`；`Tests 15 failed | 17 passed (32)`（3/3 次运行同结果，§7）。
- 15 红逐条落在目标断言（非 fixture/entry 错）：
  1. keep-root `other/rawType`：`extract` 丢 `rawType` → `keepRoot` 返回
     `{ok:false, issues:[缺少必填字段 "rawType"]}`；
  2. keep-root `image + failed enrichment`：`extract` 的 `enrichment` 丢 `reason` → keep-root
     `缺少必填字段 "reason"`；
  3. `set content`（整体，合法 other 值）：`DocRuntimeFatalError DOCRT-E201`（键集
     `["kind"]` vs `["kind","rawType"]` 不等，committed:true）；
  4. `set content.rawType`：`DocRuntimeFatalError DOCRT-E204`（validated map child 缺少结构字段
     `rawType`，零写入）；
  5. `set content.kind="system"`：实测 `{ok:true}` 且 live 落盘 `{kind:"system",rawType:"1"}`；
  6. nested circle 数据 / rect-first：`snapshot.shape = {kind:"circle",dims:{}}`（丢 `radius`）→
     validate「缺少必填字段 radius」；
  7. nested rect 数据 / circle-first：`{kind:"rect",dims:{}}` → validate 缺 `w`/`h`；
  8. 声明序翻转不改变快照投影（circle）：两序投影在 `dims:{}` 与 `dims:{radius:1}` 间翻转；
  9. 声明序翻转不改变快照投影（rect）：两序投影在 `dims:{}` 与 `dims:{w:2,h:3}` 间翻转；
  10. D-array a-first（真实成员 b 在后）：`items:[{}]`；
  11. D-array 声明序翻转：同上；
  12. E-0 Record/对象成员均可接受（对象成员在前）：实测 `{a:'x'}`，契约要求
      `{a:'x',k:'y'}`（#482 键空间并集；§12.3 说明）；
  13–15. G 组键集一致性：other / failed enrichment / 嵌套 rect-first 的 extract 键集小于
      `readLogicalValueAtPath` 读回键集。
- 旧实现失败在**根因断言**（快照键集 = 首个接受成员字段声明），不是环境/fixture/超时/入口错误：
  绿色对照 17 项在同一文件同 runner 通过（§6）。

### 5.3 A-6 增补正红（HEAD）

`packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`：#482 新增 7 个
等价矩阵 case，HEAD `Tests 6 failed | 44 passed (50)`；6 红均失败于 `expectValidBaseline` 的
`logical values 符合 active schema`（基座 extract 有损 → 完整 proposed ROOT 校验失败），1 绿为
「circle-first + circle 数据」真实成员在前对照。

## 6. Negative control

同一契约文件内（HEAD 全绿，修复后也必须绿）：

| 负控 | 断言 | HEAD |
|---|---|---|
| keep-root `image + done enrichment` | extract 无损 + keep-root 幂等成功 + ROOT 零修改 | 绿 |
| keep-root 对照 `text` | 同上 | 绿 |
| 因果对照 A-0：真实成员声明序提前（other/failed 提前） | keep-root、`set content`（整体）、`set content.rawType`、`set kind="system"` 400 零写入 | 全绿 |
| B 组：非 union 路径 `set messages.m1.seq` | `ok:true` | 绿 |
| B 组：真实成员在前时 `set content.text` | `ok:true` | 绿 |
| D 组：circle-first + circle 数据 / rect-first + rect 数据 | dims 无损 + validate ok | 绿 |
| D-array：b-first + b 数据 | items 无损 + validate ok | 绿 |
| E 组：全拒 / 全软拒 | 声明序首真 issue / 回退成员 0 | 绿 |
| E-0 范围边界：未被任何成员声明的键 | `{u:{a:'x'}}`（legacy 键不进快照） | 绿 |
| F 组：剥离/篡改 discriminator | 输出逐字节不变（合法 + 非法文档） | 绿 |
| G 组：done/text 键集一致；D9 bigint | extract actual=`bigint` / read `PATH_NOT_ALLOWED` | 绿 |

既有 extract 单测（HEAD）：`extract-yjs-snapshot` / `extract-plain-domain` /
`extract-record-keyspace` / `extract-nonfinite-number` 全绿；`extract-union-trial` 仅 1 项红——
即本票**受裁决①强制修订的旧「首个接受者胜」投影期望**（§12.3，非非法数据仲裁翻转）。

## 7. Stability, scale and timing

- **复现率 3/3 = 100%**：契约文件连续 3 次运行均 `15 failed | 17 passed (32)`，失败集合与消息
  逐字一致；同步 API、无时间/随机/并发依赖（INV-8 迭代序冻结）。
- 规模：fixture 极小（union 成员 2–4；ROOT ≤ 2 条消息 / ≤ 1 shape）；契约文件运行
  < 1s（vitest 报告 43–58ms 测试耗时），无超时/性能面。
- 时序：HEAD 无 race；红/绿取决于**数据与成员声明序**而非运行顺序（单变量矩阵，§9.1）。
- 下游回归（临时参考修复下）：doc-runtime 全目录 `936 passed (936)`；
  namespace-runtime + namespace-registry `1208 passed (1208)`（57s）。

## 8. Root-cause chain

| Step | Fact | Evidence | Confidence |
|---|---|---|---|
| 1 | `walkUnion` 在首个 `trialMember` 接受处立即返回该成员快照（声明序优先） | `extract.ts:167-171`（HEAD）：`if (t.accept) return { kind:'value', snapshot: t.snapshot }` | 确定（源码 + 行为） |
| 2 | 封闭 map 成员试验只检查字段**在场**，缺必填仅置软拒；不读判别字段值 | `extract.ts:208-219`；`kind:"other"` 数据能通过 `kind:"system"` 成员试验（C 组红即证） | 确定 |
| 3 | 被选中成员的字段声明即快照键集：真实成员独有且靠前成员未声明的字段被静默丢弃 | A 组 extract 输出 `{kind:"other"}`（丢 `rawType`）、`enrichment:{status,at}`（丢 `reason`）；`readLogicalValueAtPath` 同数据无损 | 确定 |
| 4 | keep-root 直接消费 `extractYjsSnapshot` + `validateLogicalSnapshot`；有损快照 → 合法 ROOT 报缺必填/联合不匹配 → 400 零写入（同 id 同文本重提亦 400） | `schema-replace.ts:224-230`；A 组 keep-root issues；createInitialDocument/replace-root 用原始 JSON 不受影响（负控通过） | 确定 |
| 5 | mutation-local 的 union 边界 3 处复用同一 `walk` 产物作为边界逻辑事实（边界重建 / 换根导航 / 写后核验） | `mutation-local.ts:346/448/501`；`mutation.ts:547-563` `resolveNode` 用 `walk` 试验 + `logicalValuesEqual`；`install-verify.ts:487` 重提取 + `productEqual` | 确定 |
| 6 | 有损边界快照使合法 mutate 触发 fatal：整体 set → E201（键集不等，committed:true）；成员字段 set → E204（validated map child 缺结构字段 rawType，零写入） | 契约 B 组红消息逐字；issue 事故记录 500 committed:true → 后续 503 | 确定 |
| 7 | 反向校验绕过：`set content.kind="system"` 时边界快照只有 `{kind:"other"}`，应用 set 后 proposed `{kind:"system"}` 通过 system 成员校验；提交只写 kind，live 留下 `rawType` 未声明字段 | 契约 C 组红：`{ok:true}` + live `{kind:"system",rawType:"1"}`；validate 对 `{kind:"system",rawType}` 报「未知字段」（probe） | 确定 |
| 8 | 嵌套同名异形：内层 map walk 对缺字段是 D4 跳过（非软拒），rect 视角对 circle 数据接受为 `dims:{}`；首个接受者胜 → 投影随声明序翻转（同一合法数据两序不同） | 契约 D/D-array 组；probe `dims:{}` vs `dims:{radius:1}` | 确定 |
| 9 | 放大因素：成员声明序、字段 required/optional 组合、嵌套 union 层级、Record 成员视角；判别式缓存存在与否**不**参与（INV-4 绿） | §9 单变量矩阵；F 组 | 确定 |

**最深根因**：并把提取器的「成员选择」误当作加速/报错定位手段（设计 §4.5.3 第 3 点），但被选中
成员同时决定输出快照的键集——首个接受者胜在 ≥1 接受路径上是有损投影。

## 9. Causal experiments

### 9.1 单变量矩阵（成员声明序）

只改「真实成员是否排在 union 首位」：`CONTENT_REORDERED`（other 提前、failed 提前）在 HEAD 上
keep-root 两场景、`set content` 整体、`set content.rawType`、`set kind="system"` 400 零写入全部
转绿（契约 A-0 组 3 用例）。同一 fixture 其余字节不动 → 排除环境/fixture/runner 因素，指向成员
声明序 ×「首个接受者」。

### 9.2 临时参考修复（mutation 敏感度证明；已还原）

在 `packages/doc-runtime/src/extract.ts` 做**临时**参考改动：`walkUnion` 试验全部成员、收集
`accepted` 快照，`mergeUnionViews` 深合并（数组按下标逐元素、普通对象递归、其余取首个，键经
`putSnapshotKey`），全拒/全软拒出口不变。结果（同一 runner）：

| 面 | HEAD | 临时参考修复 |
|---|---|---|
| #482 契约文件 | 15 failed / 17 passed | **32 passed (32)** |
| A-6（含 #482 增补 7 case） | 6 failed / 44 passed | **50 passed (50)** |
| doc-runtime 全目录（typecheck on） | 22 failed / 914 passed (936) | **936 passed (936)** |
| namespace-runtime + namespace-registry | 1208 passed (1208) | **1208 passed (1208)** |
| issue repro probe | 7 RED | **ALL GREEN** |

→ 断言敏感：目标红确实由该根因/该修复方向决定，而不是测试入口或断言措辞。临时改动已用
`git checkout -- packages/doc-runtime/src/extract.ts` 还原，`sha256sum -c` 逐字节校验通过（§16）。
该参考修复不是设计/实现交付（SA6 不交付生产实现）；仅用于证明契约的红/绿敏感性。

### 9.3 反证实验

- **读面反证**：同一合法数据 `readLogicalValueAtPath` 逐字节无损而 extract 有损（A 组消息同时
  打印两者）→ 排除「读回逻辑错误」；矛盾只可能在提取器。
- **值校验反证**：`validateLogicalSnapshot` 对同一原始 JSON 恒 ok；createInitialDocument /
  replace-root（原始 JSON 校验）通过 → 排除值 schema / ROOT 事务逻辑。
- **事务反证**：非 union 路径 mutate、真实成员在前 union 边界 mutate 均绿 → 排除 mutation 事务
  / fatal 机制普遍故障。
- **INV-4 反证**：剥离 discriminator 与篡改 `byValue` 后 extract 输出逐字节不变（合法 + 非法
  文档）→ 排除「判别式缓存参与成员选择」。

## 10. Impact surface

### 10.1 直接行为变化面

- `extractYjsSnapshot` 对「≥1 成员结构接受」的合法 union 值：快照键空间 = 所有接受成员视角的
  深合并（map 递归 / array 按下标 / 标量·XML 取首）；非法数据三出口（接受/全拒/全软拒）中
  后两者不变。`ok:true` 快照仍是纯 JSON、与 live 解耦（INV-1/2 不变）。
- 下游消费（本仓）：
  - `replaceSchemaAndRoot` keep-root（`schema-replace.ts:224-230`）→ 合法存量 ROOT 幂等成功；
  - `mutation-local` legacy 全量边界路径（`mutation-local.ts:346/448/501`）→ 边界重建不再有损；
  - `mutation.ts:547-563` `resolveNode`（换根导航）→ 以完整边界逻辑值消歧到真实成员；
  - `install-verify.ts:487`（写后边界重投影核）→ 重提取与 proposedBoundary 同源无损；
  - `install-verify.ts:164` `verifySnapshotIntact`（real vs scratch 双提取）→ 双侧同管线，
    确定性合并保持逐字节可比。
- `@nomicore/namespace-runtime` 的 fatal 置位 / 503 序列是上述包内 fatal 的上层映射；根因修复在
  `@nomicore/doc-runtime`（跨仓 follow-up 见 §3）。

### 10.2 mutation-local 消费面审计输入（票面裁决⑤的 SA6 侧输入）

| 消费面 | 代码位置 | 「快照 ≠ live 结构事实」可达输入 | A-6 / 本契约覆盖 | 盲区（留给设计/SA4 裁决） |
|---|---|---|---|---|
| 边界重建 | `mutation-local.ts:346/448/501` → `applyMutationAtBoundary` | D4 未被任何成员声明的键（旧 schema 遗留）；缺失字段（非法 base）；Record 成员动态键；嵌套同名异形 | #482 A-6 增补（other.rawType / 整体 set / failed enrichment.reason / dims.radius 两序 / items.y）；本契约 B/C/D 组 | 非法 base 上「结构接受但值非法」成员贡献的并集字段（快照不属于任何单一合法成员视角）；纯遗留未知键在边界重建中的去向 |
| 目标导航 | `mutation.ts:521-563` `navigateLive` / `resolveNode` | 边界逻辑值缺真实成员字段时试验快照与 logical 不等 → 选错成员或抛 `DerivedInvariantError`；D4 缺失容忍 | B 组（成员字段 set 成功）；C 组（非法判别字段写入被拒） | 非法 base / 两树分歧（手造派生物）下 `resolveNode` 的失败分类保持 E204；Record 形成员参与 union 时的导航 |
| 写后核验 | `install-verify.ts:458-505` `verifyBoundaryIntact` | `walk(structureNode, boundaryLive)` 重提取与 proposedBoundary 的键集/值比较；D4 省略键在两侧一致 | B 组（合法写后核验通过）、C 组（拒绝发生在写前） | 键空间并集在非法 base 上可能产生「合并视图」proposed，重提取同样合并 → 自洽但可能掩盖值语义非法；需设计确认 |

注：审计的**逐项裁决**（加固落地 + 回归锚 / 显式让渡 / 另立 ticket）是票面 AC 的实现轮交付，
SA6 只提供可达输入清单与可观察契约；本契约未越权把审计结论写死。

## 11. Ruled-out hypotheses

| 假设 | 排除证据 |
|---|---|
| 环境/依赖/构建问题 | 同一 runner 上负控 17 项全绿；HEAD 无 dist 依赖（source 条件入口）；`tsc`/`typecheck` 配置绿 |
| 测试入口/发现错误 | `vitest.config.ts:6` include 本文件；失败消息均来自公共接缝断言（非 import/收集失败） |
| `readLogicalValueAtPath` 读面缺陷 | 同数据 read 无损（A/G 组打印对比）；修复前后 read 不变 |
| `validateLogicalSnapshot` 值校验缺陷 | 原始 JSON 校验恒 ok（keep-root replace-root 路径、probe）；同一 proposed 值在 reordered fixture 上 400 符合预期 |
| keep-root 事务/锁/时序缺陷 | keep-root 失败在 prepare 的 extract→validate；reorder 单变量转绿；事务未开始（ROOT observer 零触达） |
| mutation 事务/fatal 机制普遍故障 | 非 union 路径、真实成员在前 union 边界 mutate 均绿；fatal 消息直指 extract 键集 |
| 并发/时序/随机 flake | 同步 API；3/3 次同结果；无时间/随机/环境分支 |
| 判别式缓存被读取（替代修法） | 剥离/篡改 discriminator 输出逐字节不变（F 组）；且 ADR-0003 §3 要求缓存不改变可观察行为 |
| Record 形成员试验本身错 | Record 成员对合法 Record 值仍完整提取（既有 extract 测试 + 本契约 E-0 并集）；根因是首个接受者短路而非 Record trial |
| 嵌套 dims 问题源于 `validateLogicalSnapshot` | 同一数据在真实成员声明序在前时 validate ok；投影翻转与声明序一一对应 |

## 12. Acceptance contract and test paths

### 12.1 主契约文件（新增，32 项执行用例）

`packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts`

| 组 | 覆盖 dispatch/票面断言 | HEAD |
|---|---|---|
| A | keep-root 4 场景（other/rawType、failed、done、text）幂等成功 + extract 无损 + ROOT 零修改（identity/JSON/ROOT `observeDeep` 零 update） | 2 红 / 2 绿 |
| A-0 | 因果负控：真实成员声明序提前 → keep-root/mutate/非法判别字段 400 全绿 | 3 绿 |
| B | union 边界 mutate 204：`set content`（整体）、`set content.rawType`；非 union / 真实成员在前负控 | 2 红 / 2 绿 |
| C | `set content.kind="system"`（other 数据之上）→ 领域拒绝 + 状态字节不变 + 零 update + live 无未声明字段 | 1 红 |
| D | 嵌套同名异形 `rect{dims{w,h}} \| circle{dims{radius}}`：两个数据 × 两种声明序 + 声明序翻转投影不变（含 validate ok / read 一致） | 4 红 / 2 绿 |
| D-array | 嵌套 Y.Array 同键异元素形：按下标逐元素深合并（两种声明序 + 翻转不变） | 2 红 / 1 绿 |
| E | 非法数据仲裁：全拒 → 声明序首真 issue；全软拒 → 回退成员 0 | 2 绿 |
| E-0 | 键空间边界：Record/对象均接受 → 并集（两种序）；未被任何成员声明的键仍不进快照（本票不修） | 1 红 / 1 绿 |
| F | INV-4：剥离 + 篡改 discriminator 的派生物上 extract 输出逐字节不变（合法 + 非法文档） | 1 绿 |
| G | 提取快照键集 ≡ readLogicalValueAtPath 读回投影键集（other/failed/done/text + rect-first）；D9 bigint 仍双面拒绝 | 3 红 / 4 绿 |

### 12.2 A-6 行为等价矩阵 #482 增补（修改既有文件）

`packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts`：新增 7 个 case
（other.rawType set / 整体 set / failed enrichment.reason set / dims.radius set 两种声明序 /
items[0].y set / 判别字段改为其他成员字面量），断言「增量判定 ≡ 完整 proposed ROOT 全量校验」+
成功面最终状态 ≡ proposed + 单事务 / 失败面零写入零 update。HEAD 6 红 / 44 绿；参考修复 50/50。
零 `it.fails` / skip / only。

### 12.3 既有测试的受裁决修订（显式登记，非静默翻转）

`packages/doc-runtime/test/extract-union-trial.test.ts`：
`{ a: YLeaf<string>; extra?: YLeaf<string> } | Record<string, YLeaf<string>>` + live
`{a:'x',k:'y'}` 的旧断言 `{a:'x'}`（「对象成员在前时前者胜，未知键被跳过」）是**首个接受者胜**
语义的锚。owner 裁决①要求合并所有结构接受成员视角，而 `k` 由 Record 成员视角声明（联合键空间
= 所有成员字段并集），故新期望为 `{a:'x',k:'y'}`（两种声明序一致）。这是**合法数据投影语义**
的裁决强制变化，不是「非法数据仲裁翻转」（票面 AC 的零翻转对象是 illegal-data 三出口，E 组
HEAD 即绿）。该修订已在本文件注释与 #482 契约 E-0 组双向锚定；HEAD 上该项为红（新契约红灯），
参考修复后绿。

### 12.4 明确不修 / 不锚定

- 未被**任何**成员声明的键（旧 schema 遗留字段）仍不进快照（D4 既有口径、pre-existing）——
  E-0 负控锚定「不进快照」；本票不提供通用未知键检查。
- `set content.kind="system"` 被拦下的机理是「other 成员也结构接受并把 rawType 带进合并视图」，
  不是通用未知键拒绝；C 组注释与 E-0 边界共同表达。
- `@nomicore/doc-runtime` 版本 bump、文档回写、mutation-local 审计裁决、跨仓 follow-ups 均
  属实现/设计轮（§3），本契约不代做、不锚定。

## 13. Red/green evidence（HEAD 与参考修复）

**HEAD（旧实现，生产文件零改动）**

| 套件 | 结果 |
|---|---|
| #482 契约文件 | `Test Files 1 failed`；`Tests 15 failed \| 17 passed (32)`——3/3 复现 |
| A-6（含 7 个 #482 增补） | `6 failed / 44 passed (50)` |
| doc-runtime 全目录（typecheck on） | `Tests 22 failed \| 914 passed (936)`（= 15 + 6 + 1 本票红；另有 4 个 `ws-replication` test-d 的 pre-existing unhandled TypeCheckError，见 §15.4） |
| 既有 5 个 extract 测试文件 | `Test Files 1 failed`；`Tests 1 failed / 47 passed (48)`（唯一红 = §12.3 裁决修订项） |
| `tsc -p packages/doc-runtime/tsconfig.json` | 绿 |
| `tsc -p tsconfig.typecheck.json` | 绿 |
| `git diff --check` | 绿 |

**临时参考修复后（敏感度证明；已还原）**

| 套件 | 结果 |
|---|---|
| #482 契约文件 | `32 passed (32)` |
| A-6 | `50 passed (50)` |
| doc-runtime 全目录 | `936 passed (936)` |
| namespace-runtime + namespace-registry | `1208 passed (1208)` |
| issue repro probe | `ALL GREEN` |

## 14. Runner trigger evidence

- 真实入口：根 `package.json` `test` = `NODE_OPTIONS=--conditions=nomicore-source vitest run --typecheck`；
  `vitest.config.ts` `include: ['packages/*/test/**/*.test.ts', …]` → 新文件被真实 runner 自动发现
  （本报告所有运行均由 `./node_modules/.bin/vitest run <path>` 驱动，非自定义脚本）。
- 类型面：`packages/doc-runtime/tsconfig.json` `include: ["src/**/*.ts", "test/**/*.ts"]`；
  `tsc -p packages/doc-runtime/tsconfig.json` 绿（新测试 + A-6 增补 + 修订项均通过严格类型检查）。
- 红灯来源验证：所有失败消息来自公共接缝返回值/抛错（`extractYjsSnapshot` /
  `replaceSchemaAndRoot` / `applyValidatedMutation` / `readLogicalValueAtPath` /
  `validateLogicalSnapshot`），无源码 grep/字符串/正则断言；文件内零 `skip` / `only` / `todo` /
  `it.fails` / env override / fallback / 吞错（注释中的「`it.fails`/skip/only」为说明文字，
  已 grep 核对非调用）。
- 运行环境初始化：worktree 首次运行前 `pnpm install --frozen-lockfile`（§4）；无网络/服务依赖
  （纯内存 Y.Doc fixture）。

## 15. Unknowns and blockers

- **无阻塞**：诊断稳定复现、根因已证、契约红在目标断言且负控绿、参考修复下全绿、类型/入口/清理
  全部通过 → verdict `approve`。
- 交给 SA8/SA1 的已知点（不阻塞，但需在设计中显式处理）：
  1. §12.3 的既有测试期望修订是本票裁决①的强制结果；若设计选择给 Record 形成员视角
     carve-out（不参与并集），则与本契约 E-0 组/裁决①冲突，须 owner 显式裁决，不得静默。
  2. mutation-local 三处消费面的**逐项审计与裁决**（票面裁决⑤）尚未实施：本报告 §10.2 给出
     可达输入清单 + A-6 覆盖/盲区；设计轮需给出「加固 + 回归锚 / 显式让渡 / 另立 ticket」。
  3. 嵌套同名异形/嵌套数组的深合并算法细节（成员视图类型区分、数组长度/元素类型混合）由实现
     设计确定；本契约只固定合法数据可观察投影。
  4. 根 `pnpm test`（`--typecheck`）作为实现轮最终门：本 SA6 只跑了定向套件；`ws-replication`
     有 4 个 `test-d.ts` 的 vitest `TypeCheckError` 在**目录过滤运行**下作为 unhandled source
     error 出现（HEAD 同样出现，文件未被本票触碰；`tsc -p tsconfig.typecheck.json` 绿），判定
     为 pre-existing runner 噪声，最终门以根 `pnpm test` 复核。
- 跨仓 follow-ups（nomic-server Hub e2e `it.fails` 翻转、namespace-runtime 依赖链升级）不在
  本票（§3），需在实现评论登记。

## 16. Temporary diagnostics cleanup

| 临时物 | 用途 | 清理证据 |
|---|---|---|
| `packages/doc-runtime/repro-issue-482.probe.mts` | 逐字复刻 issue repro（§5.1） | 已 `rm`；`git status` 无该文件；报告保留输出 |
| `packages/doc-runtime/src/extract.ts` 临时参考修复（`walkUnion` 并集 + `mergeUnionViews`） | 断言敏感度证明（§9.2） | `git checkout --` 还原；`sha256sum -c /tmp/extract-before.sha256` → `OK`（HEAD 原 hash `35290851d3dc…`）；`git diff` 无 src 改动 |
| `/tmp/issue-482-smoke.*`、`/tmp/reorder-probe.mts` 等宿主机 scratch | 早期探针 | 位于 worktree 外，不影响仓库；worktree 内无残留 |
| 后台 job `bash-56c3539d24f64498`（根全量 vitest） | 可选下游扫描 | 已 `job_kill`（定向下游 1208 测试已单独取证；根全量属实现轮门） |

**最终 `git status --short`（报告落盘后）**：

```text
 M packages/doc-runtime/test/extract-union-trial.test.ts
 M packages/doc-runtime/test/issue-237-path-localized-validation-red.test.ts
?? packages/doc-runtime/test/issue-482-union-extract-deep-merge-contract.test.ts
?? wiki/raw/task_issue-482_sa6_contract.md  # 本报告
?? wiki/raw/task_issue-482.md               # Host brief（只读输入，未改）
?? wiki/raw/task_issue-482_dispatch.md      # Host dispatch log（只读输入，未改）
```

生产源码零 diff；无服务/进程残留；未 commit / push / PR。
