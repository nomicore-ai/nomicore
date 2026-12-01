# Issue #486 — SA10 最终规格审查（iteration 1 / committed final delivery）

> dispatch：`sa-46428385-d6e2-42e6-8520-6082f367f3b7`；role：`mabf-sa10`；phase：`spec-review`；iteration：1。
>
> 审查对象仅为 committed diff `c3ea4977ab5e05c7a501d36a794870a6ff7edebd..c20a36edaa1d762fe364e3a7a044ae68a35a7c42`（两 commits：`17b3237` + `c20a36e`），branch `mabf/issue-486`，base = 父 PR #485 head `c3ea497`。已核 HEAD 恰为 `c20a36edaa1d762fe364e3a7a044ae68a35a7c42`。
> 审查开始时工作树仅有 `task_issue-486_conflict_report.md` / `_dispatch.md` / `_relevant_decisions.md` 的未提交更新；未把它们当作交付实现输入。按题派参考未提交 conflict report §10 的 B14 放行记录，规范结论均由本轮独立重核；本报告是唯一写入文件。
>
> **Verdict：approve。** 九项票面 AC 的核心功能与交付要求均有达成证据；0 BLOCKER / 0 MAJOR / 2 MINOR。
> iteration-0 的 m2、m3 已闭合；m1 仍剩 K10 一处 proposed-oracle 前置漏断言。新增 m4 仅涉及稀疏手造派生物的报告措辞，不影响合法 `evaluate` 派生物或本票修复。
>
> 本轮为独立静态复审，未继承 iteration-0 的 approve。**未运行测试、未调用 pnpm、未启动服务、未修改实现/设计/测试、未调度其他 SA、未 commit/push/创建 PR/finalize。** 测试绿色结论来自交付保留日志，不冒充本轮复跑。

## 1. 实读输入、评论面与证据边界

### 1.1 实读输入

- GitHub #486 正文九项 AC、唯一评论 `7314137827`；GitHub #483 正文 (A)–(F)「期望」及评论面。
- Host brief：`wiki/raw/task_issue-486.md`；Owner 基线：`wiki/raw/task_issue-483_design_baseline.md` D1–D6、§3。
- Accepted contract：`wiki/raw/task_issue-486_sa6_contract.md`，尤其 §12.2 K/N/G/P、§12.3、§12.5。
- 803 行设计：`wiki/raw/task_issue-486_design.md` K1–K9、§7、§9、§12、§13、§14、附 A。
- SA3（含 iteration 2）/ SA4 / SA9：`task_issue-486_sa3_impl.md`、`task_issue-486_sa4_review.md`、`task_issue-486_sa9_standards_review.md`。
- 最终六个源码文件、三个交付测试文件、版本文件、materialize 设计记录及两阶段 committed diff。
- 规范：ADR-0003 §3、ADR-0007 #237 修订节条款 1/2/4(iii)/5/6/7、ADR-0033 决策 1/4、ADR-0034 决策 1/4。
- 保留日志：红 `/tmp/sa3-gate1-red-contract.log`、`/tmp/sa3-gate2-red-a6.log`、`/tmp/sa3-gate2-red1-proof.log`；最终 `/tmp/sa3-i2-gate{1,2,3,4,6,7}*.log` 及 base 对照日志。

### 1.2 Owner 评论反馈（明确结论）

- #486 经 `gh issue view 486 --json comments` 实读，**恰有 1 条评论**：交付登记 `7314137827`，包含 R-batch / R-legacy / R-dead / R-absent-intermediate / R-ctx、AC2 单操作链式限定、父 PR 指针修正及 D-1 偏差。
- **没有 Owner 评论反馈需要映射。** 唯一评论是本轮交付登记，不能冒充新的 Owner review feedback；Owner 输入仍是 #486 正文和父 PR 的 owner 裁决基线。#483 实读为 OPEN、评论 `[]`。
- 登记评论的提交指针仍为 `17b3237`，最终 HEAD 已是 `c20a36e`。最终 PR 应明确两 commit 交付并刷新/解释该指针，不应把登记指针误当本轮审查对象。

### 1.3 最终 diff 与静态卫生事实

- 最终 committed diff 共 22 文件：生产 6 src + `package.json` + 3 测试 + materialize 设计记录 + 11 个流水线/brief/review artifact。
- `git diff --check c3ea497..c20a36e`：干净（exit 0）。
- `docs/adr/**`、`CONTEXT.md`、`packages/vfsl/**`、`src/index.ts`、`install-verify.ts`、`fatal.ts`、`pnpm-lock.yaml`：committed diff 为空。
- A-6 文件相对 base 为 **+74/−0**；既有断言未删改。最终测试路径仅 A-6 与两个 #486 新文件；350/436/441、#482 AH、fatal/nested-path/public-surface 等锁文件零 diff。
- 活跃 `it/describe/test.fails|skip|only|todo` 搜索为 0。A-6 的三处 `vi.mock` 是 base 已有 pass-through 计数器且不在本票 diff；新契约/helper 无 mock 被测对象、无源码读取。仓库其它既有 surface 测试的 fs 使用与本票无关。
- `gh pr list --head mabf/issue-486 --state all` 为 `[]`。两条 commit message 均用 `Refs #483`，无 closing keyword；PR 不关闭 #483 是创建 PR 时仍须履行的义务。

## 2. 九项 AC 逐条处置

| # | 处置 | 最终交付证据与独立判断 |
|---|---|---|
| **AC1 — (A)–(F) 达 #483 期望，HEAD 复现锚转绿** | **达成** | A=K1；B=K2/K3；C=K4/K5（另 K5′）；D=K6/K7；E=K8/K9/K9′；F=K10，F-bypass=K13/G3。成功助手断言 `ok:true`、恰 1 update、read-back 深等及整 ROOT topology，各案另有 `instanceof`/plain 定点断言。红日志为契约 15 failed/10 passed、A-6 13 failed/56 passed；最终 `sa3-i2-gate1` = 25/25、`gate2` = 69/69。D-[{}] 按 SA6 已澄清的 oracle 终态 `[{y:2},{}]`，不是把原元素误删成空-live 简写。 |
| **AC2 — (B)(C) 后续嵌套写 → 204** | **达成（登记的单操作链式口径）** | K3 在同 doc 先 K2 再 `set a.inner.v.q=2`；K5 先 K4 再 `set content.v.q=2`；K5′ 覆盖两成员 C 族。第二次写同样为 `ok:true` + 恰 1 update + 深等 + topology。G1/G2 另锁手造正确载体后的导航绿。仓内 `{ok:true}` 投影 204，未虚称跨仓 HTTP e2e。R-batch 批量兄弟 set 明确排除并登记。 |
| **AC3 — kind=target / `set([])` 同键异载体正确，整体 set 绕开亦同** | **达成** | K8 测 target，K9 测非 ROOT-union 的 `set([])`，K9′ 测 ROOT 自身 union；三者均断言 `content.v instanceof Y.Map` 并经 topology。K13/G3 锁 (F) 整体 content set 的 `enrichment` 为 Y.Map。实现分别落 `mutation-local.ts:281-317`、`detached-build.ts:113-168,239-257`。 |
| **AC4 — 既有 A-6 + 350/436/441 + AH-1…AH-5 零翻转；零禁用测试 API** | **达成** | A-6 +74/−0，最终 69/69；红-1 日志 55/55 证明既有面在新增 helper 下不伪报。AH 文件仍 14 tests，350/436/441 等文件零 diff。最终 gate4 为 21 files/312 tests passed（含零翻转与连带面），根门包含所有锁。无活跃 fails/skip/only/todo。 |
| **AC5 — A-6 扩容：topology、D 两形态、F 恰 1 update+深等、D4、D2 parity** | **达成** | `CASES` 纯增 14 条，55→69；成功分支 `expectCarrierTopology(derived, doc, mirrored.value)`。helper 解 ref/root/optional，检查成员数、首个合法成员及 `legal.length > 0`，递归 map/array/xml/leaf/plain。D=K6/K7，F=K10，D4=K11/K12，P1 在每个成功用例的每个 union 位强制。**合同 §12.2 的“每案 proposed 全量 oracle”仍有 K10 一处缺口（m1），但不使上述 AC5 列举项缺失。** |
| **AC6 — 设计记录 §4.4 + D9① 注释；`docs/adr/` 零 diff** | **达成** | materialize 记录 D5 决策行、§4.3 历史回落说明+前向指针、§4.4 伪代码/正文/成本段、R2.5 已回写且互相一致。`extract.ts:436-444` 明示旧 (F) undefined 入口及 #486 封闭；`carrier.ts:17-40`、`materialize.ts:25-27` 同步。`docs/adr/` committed diff 为空。回写 materialize 而非 extract 的指针修正已公开登记。 |
| **AC7 — doc-runtime 0.3.1 → 0.3.2** | **达成** | `packages/doc-runtime/package.json:3` = `0.3.2`，diff numstat 恰 1/1；lockfile 零 diff，消费方仍 `workspace:*`。 |
| **AC8 — doc-runtime / 根 typecheck / 根 test 全绿，diff check 干净** | **达成（依据保留证据，非本轮复跑）** | 最终契约 25/25、A-6 69/69；doc-runtime 日志为 44 files/994 tests passed、fatal 4、nested-path 2、public-surface runtime 6 + type 14。该过滤命令另报 ws-replication 同 4 个 unhandled source errors，base 只读副本同命令同 4 个，SA3 如实记为 exit 1；根 `pnpm test` 最终为 **496 files/6123 tests passed / 0 Type Errors**，根 typecheck 日志无错误且 SA3 记录 exit 0，故没有将过滤噪声冒充绿色，也没有本票回归证据。committed `diff --check` 干净。 |
| **AC9 — 外部行为断言、零源码 grep、零 mock 被测对象、零新公共 API；PR 不关闭 #483、不改正文** | **达成（PR 条款为后续持续义务）** | 新测试经公共 doc-runtime/vfsl/Yjs 接缝断言返回、read-back、update、字节和载体；无 `vi.mock`、无 fs/源码读取。`src/index.ts` 零 diff，新增符号仍包内 @internal。当前无 PR；commit 为 `Refs #483`，#483 仍 OPEN 且正文未由本交付修改。未来 PR 不得加入 Closes/Fixes #483。 |

## 3. Iteration-0 MINOR 的明确处置

| Finding | 本轮处置 | 证据 |
|---|---|---|
| **m1 — 每案 proposed 全量 oracle** | **部分闭合，仍为 MINOR（见 SA10-m1）** | 新增 `expectProposedOracle`，共同 success helper 固定 `true`，N1/N4/N5/P2 failure helper 显式 `false`；K3/K5/K5′ 第二步、G1/G2、N2/N3 均覆盖。**但 K10 手写 fatal-catching 流程，未调用该断言。** A-6 的同名 (F) case 有独立全量 oracle，故核心行为证据仍完整。 |
| **m2 — P2 `issue.path` 强度** | **已闭合** | `expectValueDomainIssues` 现要求 `issue.path.length >= payloadPath.length` 并逐段比较完整前缀，允许 payload 内后代、不允许退到父位；N1/N4/N5 与 P2 三处均调用。旧 `path=[]` 可通过 N4 的反例已不能通过。 |
| **m3 — 成本“≤2×”过度表述** | **已闭合** | 设计 §0/§7.9/§13.1 与 materialize §4.4/R2.5 均限定为“每个 union 局部”；明确嵌套 union 逐层复验、**不主张任意嵌套深度全局 ≤2×**，全局只主张固定 derived schema 下渐近同阶。与代码实际重复子树校验和 ADR-0007 条款 7 的渐近模型一致。 |

## 4. Contract §12.2 K1–K14 / N1–N5 / G1–G3 / P1–P2 逐案 fidelity

共同断言实际为：成功 = proposed oracle（m1 所述 K10 例外）+ `ok:true` + 1 update + read-back 深等 + topology；失败 = proposed oracle=false + `ok:false` + 0 update + 状态字节不变。25 tests 的组成 = 16 个 K（含 K5′/K9′）+ 5 N + 3 G + 1 P2；P1 在 helper 内，不另凑测试数。

| ID | 最终落位与承诺核对 | 处置 |
|---|---|---|
| **K1 (A)** | `:218-226`；hello plain string、完整 read-back、topology | 达成 |
| **K2 (B1)** | `:228-235`；inner.v Y.Map、完整 read-back | 达成 |
| **K3 (B2)** | `:237-249`；同 doc 两次写，第二次也有 proposed oracle/update/topology | 达成 |
| **K4 (C1)** | `:251-258`；三成员中第三成员的 Y.Map | 达成 |
| **K5 (C2)** | `:260-272`；同 doc 链式 q=2、v 仍 Y.Map | 达成 |
| **K5′ (C 两成员族)** | `:274-285`；首次 Y.Map + 链式第二次成功 | 达成（设计扩展） |
| **K6 (D live [])** | `:287-299`；同一 Y.Array identity、首元素 Y.Map `{y:2}` | 达成 |
| **K7 (D live [{}])** | `:301-312`；终态 `[{y:2},{}]`，原元素后移且仍 Y.Map | 达成 |
| **K8 (E1 target)** | `:314-321`；target 后 v=Y.Map | 达成 |
| **K9 (E2 set [])** | `:323-330`；全量重装后 v=Y.Map | 达成 |
| **K9′ (E3 ROOT union)** | `:332-339`；rootEntries 路径未被漏掉 | 达成（设计扩展） |
| **K10 (F)** | `:341-367`；try/catch 不 fatal、恰 1 update、深等、enrichment Y.Map、topology | **核心达成；缺本文件内 proposed-oracle 前置，m1** |
| **K11 (D4-a)** | `:369-378`；首合法 unknown ⇒ plain `{q:1}`，非 Y.AbstractType | 达成 |
| **K12 (D4-b)** | `:380-387`；交换声明序后首合法 YMap ⇒ Y.Map | 达成 |
| **K13 (F-bypass)** | `:389-400`；整体 content set 绿锁 | 达成 |
| **K14 (OQ-5)** | `:402-415`；导航视角成员≠值合法成员，tag 保留且 enrichment Y.Map | 达成（设计扩展） |
| **N1** | `:421-435`；非法 A payload 拒绝、oracle=false、0 update/字节不变、精确 path、v 仍缺席 | 达成 |
| **N2** | `:437-445`；leaf `'hello'` 成功且 plain string | 达成 |
| **N3** | `:447-456`；`{x:2}` 对 `[]` 与 `[{}]` 两 seed 均成功且 oracle/read-back 正确 | 达成 |
| **N4** | `:458-468`；非法 target oracle=false、值域拒绝、完整 payload path 前缀 | 达成 |
| **N5** | `:470-486`；缺 reason oracle=false、领域拒绝、完整 path、非 E205 | 达成 |
| **G1** | `:492-504`；手造正确 B 载体后嵌套写成功，v 仍 Y.Map | 达成 |
| **G2** | `:506-516`；手造正确 C 载体后嵌套写成功且深等 | 达成 |
| **G3** | `:518-528`；F-bypass 独立绿锁，不替代 K10 | 达成 |
| **P1** | helper `:204-219` 的 `legal.length > 0` + 首个合法索引；A-6 每个成功 CASE 与契约共同成功助手均调用 | 达成 |
| **P2** | `:533-568` 实跑 N1/N4/N5；oracle=false、值域词、非 E20x、完整 payload path、0 update/零写入；无 mock 强入 fallback | 达成 |

**没有 iteration-2 测试收窄：** success helper 只增加 oracle=true；N1/N4/N5/P2 只增加 oracle=false 并收紧 path；原 `ok`/update/read-back/topology/零写入断言均保留。唯一未逐字兑现的是 K10 的通用前置，不是新增 overstatement 的“假阳性成功断言”。

## 5. Contract §12.3 A-6 维度 2 与场景清单

- **维度 1 保持：** A-6 循环仍以 `mirrored` 完整 proposed ROOT + `validateLogicalSnapshot` 为 oracle，比较 `r.ok === oracleOk`；成功 1 update + snapshot 深等，失败 0 update + 字节不变。相对 base +74/−0。
- **维度 2 不是定点伪替代：** helper 从 `derived.structure` + `derived.values.ROOT` + proposed + live ROOT 双树伴走；结构/值 ref、root、optional、Record `<key>`、array 长度、xml、leaf/plain 深扫均有实现。每个 union 先算合法成员，P1 强制非空并取声明序首个；没有复用生产 `resolveBuildSite` 自证。
- **清单完整：** 14 个新增 CASE 覆盖 A/B1/C1/C1′/D 两形态/E1/E2/E3/D4-a/D4-b/F/F-bypass/OQ-5；链式 K3/K5/K5′、负控 N1–N5、绿锁 G1–G3、P2 在契约文件。最终 69/69，红-1 55/55、红 13/56、绿 69/69 的证据链均在。
- **m1 的边界：** A-6 的 (F) case 在 `:627-649` 已计算完整 proposed oracle，因此 m1 不是“(F) 从未有 oracle 证据”；缺口精确限定为 SA6 §12.2 所要求的**新契约文件逐案前置**。

## 6. Design K1–K9 与 AC→evidence matrix

| 设计决策 | 最终实现证据 | 判断 |
|---|---|---|
| **K1 值合法性 seam** | `detached-build.ts:396-417` 声明序扫描，唯一判据为公共 `applyMutationAtBoundary` 合成 set；无 vfsl 深路径 import / 新公共 API | 按设计实现 |
| **K2 BuildSite 双树线程** | `BuildSite`、`rootBuildSite`、`normalizeSite`、`resolveBuildSite`、child/element site 均存在；`buildTopEntries(derived,snapshot)` 签名不变 | 按设计实现；D-1 顺序偏差已登记 |
| **K3 buildUnion 值驱动 + fallback** | `:247-256` 首值合法成员直接构造；无合法成员才声明序试构造并保 F6；选中失败直接 return，不跨成员重试 | 按设计实现 |
| **K4 ROOT union rootEntries** | `:147-167` 先结构形态前置，再 `pickUnionMember`；合法成员走该成员，无合法成员走旧首个成功 fallback | 功能按设计；E200/E206 通道保持 |
| **K5 七处 S7 构造位** | target、record/parent fast+legacy、array fast、array legacy、union array、union set 全部改传 BuildSite；导航节点不再作为终段构造节点 | 按设计实现 |
| **K6 导航解耦 / set 终点不读旧值** | `navigateLive` 保持 readTerminal=true；`navigateLiveForSet` 末步跳过 live/logical 推进与终点无 hint resolve，但保留带 hint 可容许性核及 childNodeOf | 按设计实现，兑现 4(iii)，未删除 AH-2(c) 所需核 |
| **K7 D6 回写** | materialize 记录与 extract/carrier/materialize/detached-build 注释均落地；extract 历史记录与 Owner 基线零 diff | 按设计实现，指针偏差公开 |
| **K8 E204/E205 对账** | 新派生防御 throw 位于 builder；R-7 两文案与哨兵唯一抛出点保持；(F) 旧 E205 路径由 set 终点不读旧值封闭；fatal/install-verify 零 diff | 按设计实现 |
| **K9 A-6 +14 与全成功 CASE topology** | 55→69，helper 全成功面生效，红/绿日志完整 | 按设计实现 |

**设计 §12.6 AC→证据矩阵没有核心夸大：** 九行均有相应交付物；未把 R-batch 写成已修，也未把跨仓 HTTP 204 写成本仓已测。K13/G3 是额外加固而非替代 K10。

**iteration-2 文本的两处精确性例外：**
1. §14 的 SA10-m1 行称“共同助手逐案”虽属实，但易被读成所有案均经共同助手；K10 是手写例外，故报告/commit 的“逐案补断言”仍过宽（m1）。
2. §14 的 SA9-m3 行称稀疏成员“不再…被其它成员接受”，以及 SA3 I2-6 的“循环非空时必抛哨兵”，超出首成功即返回的实际短路语义（m4）。其余 navigateLiveForSet 伪代码、§4.3 历史标记、成本修订均与实现一致。

## 7. 规范符合性与零 ADR diff

| 规范 | 审查结论 |
|---|---|
| **ADR-0007 #237 条款 4(iii)** | set 终点 `.get` / logical 下钻与终点视角匹配已从 `navigateLiveForSet` 移除；构造位只消费 proposed。旧目标非法/absent 不再决定构造节点，(F) E205 恢复为合法成功，属于恢复既有契约。 |
| **条款 1/2：正确 detached 值、phase-1 carrier topology** | buildUnion/rootEntries 与 S7 walker 按值合法成员选结构节点；topology 维度对写后整 ROOT 可观测验证。测试的 `expectValidBaseline` 也显式检查 extract + logical validation。存量错误文档与批量残余没有被虚假宣称迁移/修复。 |
| **条款 7 成本模型** | ordinary 路径未重新引入完整 ROOT extract/validate/scratch；新增值判定仅在已定位边界与新值构造中。嵌套复验已公开，措辞收窄后不再主张未经证明的全局常数比；固定 schema 下与边界/新值数据规模同阶，`set([])` 仍走 ROOT。 |
| **ADR-0003 union any-of / 声明序 / 非 Plan C** | 值合法性仍由 vfsl any-of 解释器决定；`pickUnionMember` 只取首个合法索引，D4-a/b 对声明序敏感；生产 builder 不读 discriminator。mapEntries 仍只构造被选中成员声明的键，未做字段并集超集。 |
| **ADR-0033/0034 永久 legacy 双轨** | array/map fast 闸门、S5/S6 legacy 路径未扩到 union 容器；本票只替换 S7 构造位来源。union 数组仍整边界提取/校验，union map 仍 legacy。Record 值位 union 在 fast path 内构造仍符合 ADR-0034 决策 1 的明确例外。 |
| **为何 ADR 零 diff 正确** | 本票实现 ADR 已要求的“set 不读旧目标值 + 构造正确载体”，并未改 any-of、写操作集、legacy 双轨、公共错误或持久化契约。iteration-2 的 `(plain,union)`/稀疏哨兵修订只把手造派生物收归既有“两树分歧”类，未创造新规范分类。Owner D5 明令零修订；无需 ADR 注记。 |

## 8. Scope honesty、D-1 与登记残余

| 项 | 本轮判断 |
|---|---|
| **R-batch / AC2 限定** | 登记给出可达反例，明确组合 proposed 不会重选逐操作 prepare 的载体；本票不登记测试避免锁缺陷。K3/K5/K5′ 都是顺序两次公共调用，交付未声称批量形态已修。AC2 限定单操作链式必要且诚实。 |
| **R-legacy** | 旧错误载体及 keep-root 原样保留仍在；交付没有迁移声明。整体 set / replace-root 修复路径与 D2 一致。 |
| **R-dead** | prepareCommit 非根死分支只做最小编译适配，未声称完成清理。 |
| **R-absent-intermediate** | 未新增自动创建中间容器或相关成功声明；仍属 S6 领域拒绝。 |
| **R-ctx** | 未把内部构造词伪装成新跨模块域词；CONTEXT.md 零 diff 与登记一致。 |
| **父 PR #485 指针修正** | 评论明确 materialize-root §4.4 才是实际命中位置，基线未改；不是静默 scope 改动。 |
| **D-1 `rootEntries` 前置结构检查** | `detached-build.ts:147-152` 确实先于 normalizeSite；设计 §7.5 与 R2.5 已补注。合法 map/union 仍进入双树值驱动，手造非结构形态保留裸 Error→E200/E206；K9′ 证明合法 ROOT union 未被旁路。 |
| **跨仓与 #483** | 未声称 nomic-server e2e/依赖升级；#483 未关闭、正文未改。 |
| **稀疏手造派生物（iteration-2）** | 实际访问到缺席成员时，`memberSite` 抛 `DerivedInvariantError`，与 R2.5“可检测两树分歧 → E204”一致；`(plain,union)` 也回到闭集外哨兵。**但没有全成员数组 eager 预检，首成功会短路后续空洞，故不得表述为所有稀疏派生物都必抛/必拒，见 m4。** |
| **零成员手造 union** | SA3 I2-6 如实保留 `firstIssue!.message` 的非哨兵 TypeError 残余并说明其 base 同款、未在本轮被隐瞒或声称修复。合法 `evaluate` 不产出零成员 union。 |

## 9. Findings（均可证伪）

### SA10-m1 — MINOR：K10 仍未执行契约文件内的 proposed 全量 oracle 前置

- **合同承诺：** SA6 §12.2 通用前置要求每案 `validateLogicalSnapshot(proposed)` 等于该案 oracle 期望；iteration-2 SA3 I2-1、设计 §14 与 commit message 称已“逐案”补齐。
- **实际：** 新 helper 在 `:144-151`，共同 success helper 在 `:161` 调用，failure helper 在 `:185` 调用；但 K10 `:341-367` 为捕获 fatal 而直接调用 `applyValidatedMutation`，全程没有 `expectProposedOracle(derived, proposed, true)`。
- **可证伪检查：** 静态列出契约文件内 `applyValidatedMutation` 的非 helper 调用，K10 `:349` 是唯一绕过共同 success helper 的成功案；其前文只有 `expectValidBaseline`，没有 proposed oracle。
- **缓解 / 严重度：** K10 仍有 `ok:true`、恰 1 update、read-back 深等、topology、Y.Map、非 fatal；A-6 同名 (F) case 也计算完整 proposed oracle。因此这是合同辅助前置的单案遗漏与“逐案”措辞过宽，不是合法写仍失败或错载体，也不是 AC5 的 F 行为断言缺失，故 MINOR。
- **关闭条件：** 在 K10 `expectValidBaseline` 后、注册 update listener/执行 mutation 前加入 `expectProposedOracle(derived, proposed, true)`（或等价显式断言），保留现有 fatal-catching 流程；25/25 与 A-6 69/69 复跑。

### SA10-m4 — MINOR：“循环非空时必抛哨兵 / 稀疏成员不再被其它成员接受”超过首成功短路证据

- **实际代码：** `buildUnion` 回落循环 `:250-255` 与 `rootEntries` `:158-164` 都在首个成功成员立即 `return`；`memberSite` 只对实际访问到的索引检查空洞。没有事先扫描全部成员数组。
- **可证伪反例：** 构造两侧等长稀疏 union：成员 0 为结构 leaf / 值 number scalar，成员 1 为空洞，payload 为 string。成员 0 的 `valueLegal` 为 false，空洞在 `pickUnionMember` 中被跳过，进入 fallback；j=0 的 `copyJsonDomain` 对 string 构造成功并立即返回，j=1 空洞从未访问，**不会抛 `DerivedInvariantError`**。因此 SA3 I2-6 的“循环非空时必抛哨兵”不成立；设计 §14“稀疏…不再被其它成员接受”也过宽。
- **规范 / 严重度：** 这只需手造畸形派生物 + 无值合法成员的 fallback，合法 `evaluate` 派生稠密且 P1 使 fallback 不可达；首成功短路本身正是 D2 保留语义。实际访问到空洞时走哨兵与 R2.5 一致，所以不是核心实现或 ADR 违例，只是交付报告的绝对化措辞失真，故 MINOR。
- **关闭条件：** 将相关文字收窄为“回落循环实际访问到缺席成员即抛 `DerivedInvariantError`；首个可构造成员在此之前成功仍按 D2 短路，不做全数组 eager 预检”，并同步 commit/设计映射措辞。若要求所有后续空洞也必拒，须另作 eager 守卫设计与冲突复查，不能借文字宣称已经实现。

## 10. 最终结论与 PR 必须披露的未达成项

- **approve：0 BLOCKER / 0 MAJOR / 2 MINOR。** 九项 AC 的核心交付均达成，accepted design K1–K9 落地，ADR 零 diff 是正确处置。
- m1 是 K10 单案辅助 oracle 前置遗漏；m4 是稀疏手造派生物报告措辞过宽。两者均不推翻 (A)–(F)、载体拓扑、零翻转或根门绿色结论，但不得再表述为“所有合同辅助断言逐字无缺口”或“所有稀疏派生非空循环都必抛哨兵”。
- PR 必须继续披露：R-batch、R-legacy、R-dead、R-absent-intermediate、R-ctx；AC2 仅单操作链式；D-1 顺序偏差；跨仓 e2e 不在本票；#483 不关闭且正文不改。
- PR 还应准确说明：登记评论 commit 指针需从 `17b3237` 更新/解释到最终 `c20a36e`；K10 的契约内 oracle 前置尚缺一处；稀疏哨兵仅保证实际访问到空洞时触发，零成员手造 union 的 base 同款 TypeError 残余仍在。
- 可准确引用的最终验证数字：契约 25/25、A-6 69/69、doc-runtime 44 files/994 tests passed（过滤运行另有 base 同款 4 errors）、零翻转+连带面 21 files/312 tests passed、根 496 files/6123 tests / 0 Type Errors；根 typecheck exit 0 与 committed diff check 干净。不得扩展为“本 SA10 独立复跑”“过滤命令 exit 0”“批量信封兄弟 set 已修”“旧错误载体已迁移”“跨仓 HTTP 204 已实测”。
- SA8 未提交 conflict report §10 已记录 `clear`、`requiresConflictRecheck:false` 并放行 `c20a36e`；本轮只改本 SA10 报告，不改生产，未触发新的实现冲突复查。
