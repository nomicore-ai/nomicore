# Issue #486 — SA10 最终规格审查（committed delivery）

> dispatch：`sa-6fc92533-75bb-4941-9803-c5fdeb6388f5`；role：`mabf-sa10`；phase：`spec-review`；iteration：0。
>
> 审查对象仅为 committed diff `c3ea4977ab5e05c7a501d36a794870a6ff7edebd..17b3237846853a965c2f12b04456477eb7dab91a`。
> 实际 `HEAD` 已核为 `17b3237846853a965c2f12b04456477eb7dab91a`，branch = `mabf/issue-486`，base 与题派一致。
>
> **Verdict：approve。** 九项票面 AC 的功能/交付面均有达成证据；0 BLOCKER / 0 MAJOR / 3 MINOR。
> MINOR 是契约辅助断言与成本文字严格性问题，不推翻 (A)–(F)、载体拓扑、零翻转或根门绿色结论，详见 §7。
>
> 本 SA10 只读审查：**未运行任何测试、未启动服务、未修改实现/设计/测试、未 commit/push/创建 PR**。
> 绿色运行结论来自交付中保留的 SA3 最终日志及 SA4 复核，不冒充本轮独立复跑。

## 1. 实读输入、Issue/PR 状态与证据边界

### 1.1 实读输入

- GitHub #486 正文（九项 AC）、#483 正文（(A)–(F) 与期望）及两票评论面。
- Host brief / dispatch：`wiki/raw/task_issue-486.md`、`wiki/raw/task_issue-486_dispatch.md`。
- Owner 基线：`wiki/raw/task_issue-483_design_baseline.md` §1–§5。
- Accepted contract：`wiki/raw/task_issue-486_sa6_contract.md`，尤其 §12.1–§12.6。
- Accepted design iteration 1：`wiki/raw/task_issue-486_design.md`，尤其 K1–K9、§7、§9、§11–§13、§12.6。
- SA3 / SA4：`wiki/raw/task_issue-486_sa3_impl.md`、`wiki/raw/task_issue-486_sa4_review.md`。
- 最终实现的六个源码文件、三个交付测试文件、版本文件、materialize 设计记录及 committed diff。
- 规范：ADR-0003 §3、ADR-0007 #237 修订节条款 1/2/4(iii)/5/6/7、ADR-0033、ADR-0034。
- 保留日志：`/tmp/sa3-i1-gate{1,2,3,6,7}*.log`、红→绿日志及 SA3/SA4 对零翻转套件的复核。

### 1.2 评论与 Owner 输入（明确说明本轮读到什么）

- 本轮通过 REST/`gh issue view 486` 实读时，#486 **恰有 1 条评论**：登记评论 `7314137827`，`created_at = updated_at = 2026-12-01T14:22:10Z`；内容含 R-batch / R-legacy / R-dead / R-absent-intermediate / R-ctx、AC2 单操作链式限定、父 PR 指针修正及 `rootEntries` 偏差。
- `task_issue-486_dispatch.md` 的 round-start REST 记录为 `issues/486/comments --paginate` 返回 **空数组**；SA6 §2 与 SA3 文首也分别记录了登记前实读 0 条。因此本轮没有遗漏更早的 Owner 评论：**登记前为 0，本轮实读到的唯一评论就是本轮交付登记**。
- #483 本轮实读为 OPEN、评论 `[]`、`updated_at = 2026-12-01T10:36:40Z`，正文仍含原 (A)–(F)，未见本轮改写。
- `gh pr list --head mabf/issue-486 --state all` 返回 `[]`：**当前尚无可审的交付 PR**。因此“未来 PR 不关闭 #483”仍是创建 PR 时必须保持的义务；当前 commit message 使用 `Refs #483（不关闭；其正文不改）`，没有 GitHub closing keyword，#483 仍 OPEN。

### 1.3 静态卫生事实

- committed diff 为 20 文件；生产代码仅 `detached-build.ts` / `mutation.ts` / `mutation-local.ts` 有行为改动，`extract.ts` / `carrier.ts` / `materialize.ts` 为注释改动。
- `git diff --check c3ea497..17b3237`：exit 0。
- `docs/adr/**`、`packages/vfsl/**`、`packages/doc-runtime/src/index.ts`、`pnpm-lock.yaml`：committed diff 为空。
- 全 `packages/doc-runtime/test` 搜索 `\b(it|describe|test)\.(fails|skip|only|todo)\(`：0 命中。
- 既有 issue-350/436/441 与 #482 AH 锚文件均零 diff；A-6 文件是既有零翻转文件中唯一被扩展者，且其 diff 无删除行。

## 2. 九项 AC 逐条处置

| # | 处置 | 交付证据与判断 |
|---|---|---|
| **AC1 — (A)–(F) 达 #483 期望，HEAD 复现锚转绿** | **达成** | A=K1；B=K2/K3；C=K4/K5（另 K5′ 两成员族）；D=K6/K7；E=K8/K9/K9′；F=K10，F-bypass=K13/G3。共同成功助手断言 `ok:true`、恰 1 update、read-back 深等、整 ROOT carrier topology；各 K 另有 `instanceof`/plain 定点断言。红日志 `/tmp/sa3-gate1-red-contract.log` 为 15 failed/10 passed，A-6 红日志为 13 failed/56 passed；最终 `/tmp/sa3-i1-gate1-contract.log` = 25/25、`gate2-a6matrix.log` = 69/69。红→绿锚不是只写未执行的测试名。 |
| **AC2 — (B)(C) 后续嵌套写 → 204** | **达成（按登记的单操作链式口径）** | K3 在同一 doc 上先 K2 再 `set a.inner.v.q=2`；K5 先 K4 再 `set content.v.q=2`；K5′ 覆盖两成员 C 族。第二次写同样经 `applyAndExpectSuccess`，即 `ok:true` + 恰 1 update + 深等 + topology；G1/G2 另锁“手造正确载体后导航本已成功”。仓内 `{ok:true}` 投影为 204 符合合同 §12.1；未虚称跑了跨仓 HTTP e2e。批量兄弟 set 明确排除并登记 R-batch，见 §6。 |
| **AC3 — kind=target / `set([])` 同键异载体正确，整体 set 绕开亦同** | **达成** | K8 测 `set ['content']`；K9 测非 ROOT-union 的 `set []`；K9′ 额外测 ROOT 自身 union 的 `rootEntries`；三者都断言 `content.v instanceof Y.Map` 并经 topology。K13/G3 锁 (F) 整 content set 的 `enrichment` 为 Y.Map。实现分别在 `mutation-local.ts:299-303`、`detached-build.ts:240-259`、`detached-build.ts:135-168`。 |
| **AC4 — 既有 A-6 + 350/436/441 + AH-1…AH-5 零翻转；零 fails/skip/only/todo** | **达成** | A-6 原 40 CASES 与 A-1…A-5/A-7 无删除/改写，只在成功分支增加维度 2；既有红-1 证明 `/tmp/sa3-gate2-red1-proof.log` = 55/55。#482 锚文件仍 14 tests，350/436/441 文件零 diff。doc-runtime 最终日志含 AH 14、350=12+10+4、436=8+17、441=18+27，且 44 files/994 tests 全绿；根日志 496 files/6123 tests 全绿。零禁用测试 API 的静态搜索为 0。 |
| **AC5 — A-6 扩容：成功面 topology、D 两形态、F 恰 1 update+深等、D4、D2 parity** | **达成** | `CASES` 恰增 14 条，最终 55→69；成功分支调用 `expectCarrierTopology(derived, doc, mirrored.value)`。helper 在 `issue-486-carrier-topology-helper.ts:134-150` 解包值侧 optional，在 `:199-219` 检查成员对齐、`legal.length > 0`（P1）并取声明序首个合法成员；map/array/xml/leaf/plain 均有外部载体断言。D=`K6/K7`，F=`K10`，D4=`K11/K12`，P2=N1/N4/N5 值域拒绝 + 0 update + 字节不变。辅助断言的两处严格性 MINOR 见 §7，不构成核心场景缺失。 |
| **AC6 — 设计记录 §4.4 + D9① 注释；`docs/adr/` 零 diff** | **达成** | `task_doc-runtime-materialize-root_design.md` 回写 D5 决策行、§4.3 rootEntries 行注、§4.4 伪代码/正文/成本段及 R2.5 块；`extract.ts:436-444` 明示旧 (F) undefined 入口与 #486 封闭；`carrier.ts:18-20,38-40` 同步；`materialize.ts` 注释同步。`docs/adr/` committed diff 为空。回写 materialize 而非 extract 的指针修正已在登记评论公开，不是静默改目标。 |
| **AC7 — doc-runtime 0.3.1 → 0.3.2** | **达成** | `packages/doc-runtime/package.json:3` = `0.3.2`，diff 恰 1/1 行；lockfile 零 diff，消费方仍 `workspace:*`。 |
| **AC8 — doc-runtime / 根 typecheck / 根 test 全绿，diff check 干净** | **达成（依据保留证据，非本轮复跑）** | `/tmp/sa3-i1-gate3-docruntime.log`：44/44 files、994/994 tests、0 Type Errors，含 fatal 4、nested-path 2、carrier/materialize/extract、public-surface runtime 6 + type 14；`gate6-typecheck.log` 对应 SA3 记录 exit 0；`gate7-roottest.log`：496/496 files、6123/6123 tests、0 Type Errors；committed `git diff --check` exit 0。iteration-0 的 runner 噪声未被拿来替代最终门：iteration-1 最终 doc-runtime 与根门均 exit 0。 |
| **AC9 — 外部行为断言、零源码 grep、零 mock 被测对象、零新公共 API；PR 不关闭 #483、不改其正文** | **达成（PR 条款为当前无违规 + 后续持续义务）** | 新契约测试只经公共 doc-runtime/vfsl/Yjs 接缝断言返回、read-back、update、字节与载体；无 `vi.mock`、无文件/源码读取。A-6 既有 pass-through `vi.mock` 计数器是 base 已有且零改动，不是本票新增 mock。`src/index.ts` 零 diff，新 BuildSite/navigateLiveForSet 均包内 @internal。当前无 PR；commit 为 `Refs #483`，#483 仍 OPEN 且正文未改。创建 PR 时仍不得加入 Closes/Fixes #483。 |

## 3. Accepted contract §12.2 / §12.3 逐案核对

共同助手确实提供：成功 = `ok:true` + 1 update + read-back 深等 + topology；失败 = `ok:false` + 0 update + state bytes 不变。下表“落位”均为实际可执行测试，而非只存在于设计文档。

| ID | 实际落位与承诺核对 | 处置 |
|---|---|---|
| **K1 (A)** | `:196-204`；hello plain string、完整 read-back、topology | 达成 |
| **K2 (B1)** | `:206-213`；inner.v Y.Map、完整 read-back | 达成 |
| **K3 (B2)** | `:215-227`；同 doc 链式第二次写、q=2、v 仍 Y.Map | 达成 |
| **K4 (C1)** | `:229-236`；三成员中第三成员的 Y.Map | 达成 |
| **K5 (C2)** | `:238-250`；同 doc 链式 q=2、v 仍 Y.Map | 达成 |
| **K5′ (C 两成员族)** | `:252-263`；第一次 Y.Map + 链式第二次成功 | 达成（设计扩展） |
| **K6 (D live [])** | `:265-277`；同一 Y.Array identity、首元素 Y.Map `{y:2}` | 达成 |
| **K7 (D live [{}])** | `:279-290`；终态 `[{y:2},{}]`，未错误窄化为空 live 简写 | 达成 |
| **K8 (E1 target)** | `:292-299`；target 整值 set 后 v=Y.Map | 达成 |
| **K9 (E2 set [])** | `:301-308`；全量重装后 v=Y.Map | 达成 |
| **K9′ (E3 ROOT union)** | `:310-317`；rootEntries 路径未被漏掉 | 达成（设计扩展） |
| **K10 (F)** | `:319-345`；try/catch 不 fatal、恰 1 update、深等、enrichment Y.Map；失败即测试红，不会落 E205 仍通过 | 达成 |
| **K11 (D4-a)** | `:347-356`；首合法 unknown ⇒ plain `{q:1}`，非 Y.AbstractType | 达成 |
| **K12 (D4-b)** | `:358-365`；交换声明序后首合法 YMap ⇒ Y.Map | 达成 |
| **K13 (F-bypass)** | `:367-378`；整体 content set 的绿锁 | 达成 |
| **K14 (OQ-5)** | `:380-393`；导航视角成员≠值合法成员，tag 保留且 enrichment Y.Map | 达成（设计扩展） |
| **N1** | `:399-407`；非法 A payload 拒绝、0 update/零字节变化、path/content.v、v 仍缺席 | 达成 |
| **N2** | `:409-417`；leaf `'hello'` 仍成功且 plain string | 达成 |
| **N3** | `:419-428`；`{x:2}` 对 `[]` 与 `[{}]` 两 seed 均成功且终态正确 | 达成 |
| **N4** | `:430-434` + 共同失败助手；非法 target 不泄漏放行 | 核心达成；oracle/path 严格性见 m1/m2 |
| **N5** | `:436-446`；缺 reason 仍领域拒绝，明确不含 E205 | 核心达成；oracle/path 严格性见 m1/m2 |
| **G1** | `:452-464`；手造正确 B 载体后仅嵌套写成功，v 仍 Y.Map | 达成 |
| **G2** | `:466-476`；手造正确 C 载体后嵌套写成功且深等 | 达成 |
| **G3** | `:478-488`；F-bypass 独立绿锁（与 K13 重复覆盖，不是替代 K10） | 达成 |
| **P1** | helper `:204-219` 的 `legal.length > 0` + 首个合法索引；A-6 每个成功 CASE 均调用，契约共同成功助手也调用 | 达成 |
| **P2** | `:493-510` 实跑 N1/N4/N5，并有值域词、非 E20x、0 update/零写入；未用 mock 强入 fallback | 核心达成；path 检查弱于合同字面，见 m2 |

**A-6 维度 2 未被偷换成定点断言：** helper 是独立双树伴走，结构/值 ref、optional、Record `<key>`、数组长度、XML、leaf/plain 深扫均有实现；不是复用生产 `resolveBuildSite` 来自证。`legalCount > 0` 与 D4 首合法成员均真实存在。

**合同字面仍有 MINOR 缺口：** §12.2 的“每用例先显式断言 proposed 全量 oracle”没有逐案落在新契约文件；P2 的 path 前缀强度也弱于“指向 payload 字段”。这两项未被本审查隐藏或改称为完整逐字实现，但核心行为及 A-6 主 oracle 已覆盖，故不定为关键 AC 未达成，详见 §7。

## 4. Accepted design K1–K9 与 §12.6 核对

| 设计决策 | 实现证据 | 判断 |
|---|---|---|
| **K1 值合法性 seam** | `detached-build.ts:398-417` 声明序扫描，唯一判据为公共 `applyMutationAtBoundary` 合成 set；vfsl `validate-patch.ts:957-963,1018-1024` 证明 relPath=[] 直送 subtree validate | 按设计实现；无深路径 import / 新公共 vfsl API |
| **K2 BuildSite 双树线程** | `BuildSite`、`rootBuildSite`、`normalizeSite`、值 ref/optional、kind/member 对齐、`resolveBuildSite`、child/element site 均存在；`buildTopEntries(derived,snapshot)` 签名未变 | 按设计实现；ROOT 起点不归一化漏洞已由入口 `resolveUnionSite` 封闭 |
| **K3 buildUnion 值驱动 + fallback** | `:248-259` 首值合法成员直接构造；无合法成员才声明序试构造并保 F6；选中失败直接 return，不跨成员重试 | 按设计实现；D2/D4 非只写在注释 |
| **K4 ROOT union rootEntries** | `:146-168` 先结构形态前置，再 `pickUnionMember`；有合法成员走该成员，无合法成员走旧首个成功 fallback | 功能按设计；顺序偏差已登记并回写，保持 E200/E206，可接受 |
| **K5 七处 S7 构造位** | target、record/parent fast+legacy、array fast、array legacy、union array、union set 全部改传 BuildSite；导航节点不再作为终段构造节点 | 按设计实现 |
| **K6 导航解耦 / set 终点不读旧值** | `navigateLive` 保持 readTerminal=true；`navigateLiveForSet` 仅在 union-set 使用；最后一步跳过 live/logical 推进与终点无 hint resolve，但保留带 hint 可容许性核及 childNodeOf | 按设计实现；兑现条款 4(iii)，未删除 AH-2(c) 所需导航核 |
| **K7 D6 回写** | 设计记录与四个源码注释面均落地，extract 历史记录与 Owner 基线零 diff | 按设计实现，指针偏差公开 |
| **K8 E204/E205 对账** | 新派生防御 throw 位于 builder；R-7 两文案与哨兵唯一抛出点保持；(F) 旧 E205 路径由 set 终点不读旧值封闭；fatal/install-verify 零 diff | 按设计实现；根 fatal/nested/AH 证据支持零翻转 |
| **K9 A-6 +14 与全成功 CASE topology** | 55→69，最终 69/69；红-1 55/55、红 13/56、绿 69/69 证据链齐全 | 按设计实现；辅助断言 MINOR 不抹除新增维度 |

**§12.6 是否夸大：** 九行 AC→证据映射均有相应产物；没有把 R-batch 写成已修，也没有把跨仓 HTTP 204 写成本仓已测。K13/G3 重复是额外加固，不替代任何 K。需要收窄的只是报告措辞：“25/25”可证明 25 个测试全绿，不应进一步引申为“SA6 每一条辅助断言均逐字无缺口”（m1/m2）；“≤2×”只能作局部/固定 schema 说明，不能作任意嵌套 schema 的全局常数比保证（m3）。

## 5. 规范符合性与零 ADR diff 处置

| 规范 | 审查结论 |
|---|---|
| **ADR-0007 #237 条款 4(iii)** | set 终点的 `.get` / logical 下钻与终点视角匹配已从 `navigateLiveForSet` 移除；构造位只消费 proposed。旧目标非法/absent 不再决定构造节点，(F) E205 恢复为合法成功，属于恢复既有契约而非新契约。 |
| **条款 1/2：正确 detached 值、phase-1 carrier topology** | buildUnion/rootEntries 与 S7 walker 都按值合法成员选结构节点；新 topology 维度对写后整 ROOT 可观测验证，不再只看逻辑深等。存量错误文档与批量残余没有被虚假宣称迁移/修复，见 §6。 |
| **条款 7 成本模型** | ordinary 路径未重新引入完整 ROOT extract/validate/scratch；新增值判定仅在已定位边界与新值构造中，fixed derived schema 下成员数/嵌套深度有界，数据规模意义仍与边界/新值同阶，`set([])` 仍走 ROOT。递归判定使“全局恰 ≤2×”文字证明不足，列 m3；这不等同已证 ADR 渐近模型被破坏。 |
| **ADR-0003 union any-of / 声明序 / 非 Plan C** | 值合法性仍由 vfsl any-of 解释器决定；`pickUnionMember` 只取首个合法索引，D4-a/b 对声明序敏感；生产 builder 不读 discriminator。mapEntries 仍只构造被选中成员声明的键，未做字段并集超集。 |
| **ADR-0033/0034 永久 legacy 双轨** | array/map fast 闸门、S5/S6 legacy 路径未扩到 union 容器；本票只替换 S7 构造位来源。union 数组仍整边界提取/校验，union map 仍 legacy，不绕过 legality。 |
| **为何 ADR 零 diff 是正确处置** | 本票实现的是 ADR 已要求的“set 不读旧目标值 + 构造正确载体”，并未改 any-of、写操作集、legacy 双轨、公共错误或持久化契约。Owner D5 明令零修订；因此不缺 ADR 注记。登记评论和 materialize 设计记录足以解释实现纠偏。 |

## 6. Scope honesty、偏差与 PR 必须持续披露的边界

| 项 | 判断 |
|---|---|
| **R-batch** | 登记评论给出可达反例，明确批量兄弟 set 的组合 proposed 不会重选逐操作 prepare 的载体，且“不登记测试避免锁缺陷”。交付没有该形态的 204/topology 证据，也没有声称有。**AC2 限定单操作链式是正确且必要的**；K3/K5/K5′ 恰好是顺序两次公共调用，不是批量信封。 |
| **AC1/AC3 与 R-batch 的关系** | 票面 (A)–(F)、K8/K9 等复现锚均为单操作/set([])，均达成；不得把“#486 已修所有 union 载体问题”写成结论。本审查仅批准票面与单操作合同，不批准批量载体不变量。 |
| **R-legacy** | 旧错误载体及 keep-root 原样保留仍在；交付没有迁移声明。修复路径“整体 set / replace-root”与 D2 实现一致。 |
| **R-dead** | prepareCommit 非根死分支只做最小编译适配，未声称完成清理。 |
| **R-absent-intermediate** | 没有新增自动创建中间容器行为或相关成功声明；仍属 S6 领域拒绝。 |
| **R-ctx** | 未把内部构造词伪装成新跨模块域词；CONTEXT.md 零 diff 与登记一致。 |
| **父 PR #485 指针修正** | 评论明确 materialize-root §4.4 才是实际命中位置，基线未改；交付文档按该公开解释回写，非静默 scope 改动。 |
| **`rootEntries` 前置结构检查偏差** | `detached-build.ts:142-151` 确实先于 normalizeSite；R2.5 与设计 §7.5 已补注。合法 map/union 仍进入双树值驱动，手造非结构形态保留裸 Error→E200/E206；该偏差是保持旧错误通道所需，不接受“合法 ROOT union 被旁路”的担忧。 |
| **跨仓与 #483** | 未声称 nomic-server e2e/依赖升级；#483 未关闭、正文未改。未来 PR 描述必须保留 `Refs` 而非 closing keyword，并继续链接/复述上述残余，尤其 R-batch 与 AC2 限定。 |

## 7. Findings（均可证伪）

### SA10-m1 — MINOR：新契约文件未逐用例显式断言 proposed 全量 oracle

- **合同承诺：** SA6 §12.2 通用前置要求每案除 seed 合法外，还断言 `validateLogicalSnapshot(proposed)` 等于该案 oracle 期望。
- **实际：** 新契约文件中 `validateLogicalSnapshot` 仅出现于 `expectValidBaseline` 对 mutation 前 snapshot 的调用（`:113-120`）；`applyAndExpectSuccess` (`:140-157`) 与 `applyAndExpectFailure` (`:160-174`) 都未对传入/构造的 proposed 先跑全量 oracle。A-6 CASES 有独立 oracle，因而缓解 K 主场景，但不覆盖所有链式第二步、N/G 案的此前置。
- **为何 MINOR：** 核心 `ok`/update/read-back/topology/零写入断言都存在，主 A-6 决策等价也未被删除；这是合同辅助前置未逐字落地，不是合法写仍失败或错载体。
- **可证伪/验收：** 为共同助手增加显式 proposed + `expectedOracleOk` 参数（或每案等价前置），要求成功案 oracle=true、N1/N4/N5 oracle=false，并覆盖 K3/K5 第二步及 G1/G2；静态搜索应能看到该断言实际调用。补后本 finding 关闭。

### SA10-m2 — MINOR：P2 的 issue.path 断言允许退到 payload 父位，弱于合同“指向 payload 字段”

- **实际：** `expectValueDomainIssues` `:186-188` 仅要求 `issue.path.length >= payloadPath.length - 1`，且只比较前 `payloadPath.length - 1` 段。
- **可证伪反例：** 对 N4 的 `payloadPath=['content']`，假设返回 `issues=[{message:'类型不匹配：…', path:[]}]`，在其余 0 update/零写入断言满足时，该 helper 的 path 循环为 0 次、长度条件为 `0>=0`，会通过；但 path 并未指向 payload 字段。对 N5 也只强制到 `content`，未强制 `enrichment` 段。
- **缓解：** P2 仍强制值域词、非 E20x、0 update/零写入；N1 另精确断言 `['content','v']`，实际生产 S6 也在构造前拒绝。因此不是“fallback 可被静默接受”的完整测试空洞，但合同路径承诺确实被放宽。
- **验收：** 对 P2/N4/N5 至少要求 `issue.path.length >= payloadPath.length` 并比较完整 `payloadPath` 前缀（允许指向 payload 内后代）；若有意允许父边界，必须先改 accepted contract，而不是测试自行放宽。

### SA10-m3 — MINOR：成本记录的全局“≤2× 常数”措辞超出已给出的证明

- **实际：** `buildUnion` 在每层 union 先 `valueLegal`（公共 subtree validate），再递归 `buildValue`；嵌套 union 会在后续层再次验证其子树。因而对任意加深嵌套 schema，整次构造相对旧构造的全局工作量比并未由“每成员一次判定 + 一次构造”推出严格 ≤2×。materialize 记录同段还保留乘积级最坏情形说明。
- **规范影响判定：** 这不是本审查据以 reject 的 ADR 条款 7 违例：ordinary 写未恢复全 ROOT 扫描，固定 derived schema 下相对数据边界规模仍同阶。问题仅是设计/记录若被读成“任意 schema 深度下全局最多 2×”则过度声明。
- **可证伪/验收：** 将文字限定为“每个 union 局部、固定 schema 下渐近同阶”，或给出复用 S6 选择结果/单次伴走的实现及确定性计数证据；不要以当前文字声称任意嵌套深度全局 ≤2×。无需为关闭本 MINOR 改公共 API 或 ADR。

## 8. 最终结论与交付披露清单

- **approve**：0 BLOCKER / 0 MAJOR；九项 AC 均达成，accepted design K1–K9 的功能面落地，ADR 零 diff 是正确处置。
- 合同 K/N/G/P 的核心承诺均存在且可执行；m1/m2 是辅助断言的字面缺口，m3 是成本文字精度问题，均应公开而非被“契约完全逐字无缺口”措辞掩盖。
- PR（尚未创建）必须继续披露：R-batch、R-legacy、R-dead、R-absent-intermediate、R-ctx；AC2 仅单操作链式；跨仓 e2e 不在本票；#483 不关闭且正文不改。
- 可准确引用的验证数字：契约 25/25、A-6 69/69、doc-runtime 44 files/994 tests、根 496 files/6123 tests / 0 Type Errors；根 typecheck exit 0 与 diff check 干净见 SA3/SA4 及本轮静态复核。
- 不得扩展为：“批量信封兄弟 set 也已修复”“旧错误载体文档已迁移”“HTTP 跨仓 204 已实测”“本 SA10 独立复跑了全部测试”。
