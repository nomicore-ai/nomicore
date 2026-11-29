# Issue #478 SA9 规范与仓库标准审查 — Peer OPEN 在途窗口

- dispatch：`sa-ae63ff38-7496-43f8-99af-e10ae1073ec9`（mabf-sa9，standards-review，iteration 0）
- 权威审查对象：**`git diff d75bfff..1fa4380`**；共 24 个文件，+4217/−20。
- 范围说明：审查时实际 HEAD 为 `9ebf6ec`，不是简报所写的 `76bdd04`；`1fa4380..9ebf6ec` 仅追加/修改 `wiki/raw/` 的 SA7 与 dispatch 证据，没有改变业务交付。本报告只评价权威 diff，不评价后续 dispatch 文本。
- 审查方式：静态阅读源码、测试、协议、ADR、AGENTS 与 SA1/SA2/SA3/SA4/SA6/SA7/SA8 证据；独立复跑 `git diff --check d75bfff..1fa4380` 并检查全部交付 blob 的 EOF/CRLF。**未运行测试、未启动服务、未修改任何被审文件。**

## 1. Verdict

# **approve**

- **0 BLOCKER / 0 MAJOR / 4 MINOR**。四项 MINOR 均有独立、局部的修复面，不阻断本次 standards approve。
- 对四项既定裁定无异议，不将其重复报为缺陷：`ReplicationLimits` 必填成员与既有体例一致；ADR 0036 append-only 修订段形态正确；O1 hybrid 局部化成立；4 个既有测试文件的维护均为授权范围内的追加。
- **本地完成条件可以有条件接受「本机不可跑 + CI 兜底」，但这不是 root 门已经通过。** 本 approve 仅表示交付形态和包级证据满足本地完成标准；最终合并仍必须以目标 PR 的 root typecheck、类型测试及全部 runtime 分片全绿为硬前置。详见 §7。

## 2. 审查依据与上游闭合

已读取并交叉核对：

- 规范：仓根 `AGENTS.md`、`packages/ws-replication/AGENTS.md`、`docs/AGENTS.md`、`CONTEXT.md:181-183`；ADR 0010（尤其 `:363-410` 修订先例）、ADR 0012、ADR 0036、协议 §6/§7.1/§17/§18/§24.5。
- 需求与证据：Issue 简报、SA6 契约、SA1 设计、SA2 设计评审、SA3 实现说明与红灯证据、SA4 实现评审、SA7 动态终验、两轮 SA8 冲突门禁。
- 工程门：根 `package.json:10-13`、`.github/workflows/ci.yml:20-80`、`scripts/ci-test-shard.mjs:1-12,25-27,49-54`。

SA8 要求的同变更集 ADR 修订、协议同步、公共配置面 append-only、内部 facet 不泄出及 §15.1/§16 零改动均已在权威 diff 中闭合。SA4 F3 所涉最终版测试的改前重放已由 SA7 补齐，不再遗留证据缺口。

## 3. 命名、组织、可见性与包内一致性

**判定：通过。**

1. 配置键 `maxConcurrentOpensPerConnection` 与既有 `maxConcurrentAssembliesPerConnection` 同族命名；类型、缺省、校验、插件白名单分别落在既有单一事实源：
   - `packages/ws-replication/src/types.ts:58-66`；
   - `packages/ws-replication/src/defaults.ts:35-36`；
   - `packages/ws-replication/src/validate.ts:159-160`；
   - `packages/ws-replication/src/plugin.ts:181`。
2. 责任归属正确：连接层持有 controller Map、连接态和 FIFO 泵（`peer-connection.ts:770-842`）；controller 只在自己的状态唯一写点发出释放通知（`peer-namespace.ts:2210-2231`）。没有把连接层队列复制进 controller，也没有新增独立在途计数器。
3. 新内部 facet `requestOpenPump()` 的命名和方向沿用 `requestConnectionRecovery()` 先例（`peer-namespace.ts:77-88`）。接口的模块级 `export` 是跨内部模块使用所需；`src/index.ts:31-80` 未导出 `PeerNamespaceHost` 或该 facet，`src/testing.ts` 也未改动，未形成新的公共/测试面。
4. `countOpening()`、`pumpOpens()` 均为 `private` 且有实际调用者；没有新增未使用导出。原零调用者 `PeerNamespaceController.onConnectionReady()` 已删除，相关旧注释引用也同步删除（`peer-namespace.ts:2028-2034`），避免保留绕过窗口的死入口。
5. 新测试文件位于既有 `packages/ws-replication/test/` 并命名为 `ws-replication-issue478-open-window.test.ts`，符合 `ws-replication-issue*.test.ts` 族组织、头注、`describe`/`it` 分组和局部 fixture 惯例。

## 4. 代码质量、复杂度与不变量风格

**判定：通过，带 S1（MINOR）。**

- `openActiveTargets()` 的 hybrid 分支集中在 `peer-connection.ts:783-810`；`pumpOpens()`/`countOpening()` 紧邻其后，O1 没有散落到其它状态机路径。≤窗口与>窗口的投影条件清晰，快照避免迭代 Map 时的直接变更问题。
- `pumpOpens()` 守卫、FIFO、每轮重新派生和唯一 `startOpen()` 调用点均在 `:825-833`；`setState` 的通知在写态与 observer 之后且不受 `observerOn` 控制（`peer-namespace.ts:2210-2230`），可读性和生命周期对称性良好。
- 错误处理沿用仓库惯例：非法配置复用 `positiveSafeInteger` 响亮抛出 `TypeError`；新泵路径没有静默 `catch`、fallback 或运行时 clamp。不变量主要靠单写点/单调用点和行为测试锁定，风格与相邻实现一致。
- 生产逻辑没有引入隐式 `any` 或无解释的魔法数 4；缺省 4 只在默认值事实源及结构守卫/规范金标中按职责出现。新增测试中的显式 `unknown`/cast 是既有契约先行和宿主桩体例，不是隐式 `any`。
- **S1**：`countOpening()` 的位置使一般配置下的最坏复杂度不必要地升高，详见 §8；缺省窗口 4 将该影响限小，因此不定为 MAJOR。

## 5. 测试标准

**判定：通过，带 S3（MINOR）。**

1. **确定性与缝**：新文件没有真实 sleep、`Math.random`、`Date.now`、环境变量开关或真实定时等待。`advanceMs` 驱动虚拟时间；重连/恢复夹具钉住 `random` 与 `backoff`（如 `:315-323`、`:1056-1083`、`:1175-1189`）。`:879` 的 `setTimeout` 是 `STUB_TIMER` 的宿主桩成员，不是真实 sleep；各 `it(..., 20_000/30_000)` 只是测试超时上限，与仓内先例一致。
2. **禁用项**：新文件零 `skip/only/todo`、零 `vi.mock`、零文件系统/源码文本 grep、零 `console` 探针、零 `as any`/`@ts-ignore`。唯一生产深 import 是明确获准的导出常量结构守卫（`:63`、`:946-953`）。`:933` 的 `vi.fn()` 只位于 `provideNomicoreRegistry` 宿主缝另一侧，不是 mock 被测 peer/Hub/状态机。
3. **零新测试缝**：使用既有 `boot`、`createHub`、`wrapHubRegistry`、`peerObserver`、`limits`、`advanceMs`、`settle/settleUntil` 等；gate、recorder、shim 都是文件内局部实现。`requestOpenPump` 是 ADR 0036 明确要求的内部生命周期 facet，不是为测试新增的生产观测缝。
4. **断言强度**：事故五面、状态数组、FIFO 序列、wire kind 金标均使用精确 `toEqual`/长度和次序断言（如 `:358-371`、`:394-399`、`:582-599`、`:693-716`）；`toContain` 仅用于其本意的集合成员判定，没有以宽松对象匹配替代关键金标。
5. **金标维护**：4 个既有测试文件的 diff 均为追加，无删除或放宽：
   - `ws-replication-api.test-d.ts:445-447` 追加新键的精确 `number` 类型断言；
   - `ws-replication-issue299-ac-red.test.ts:221-222` 追加精确键集成员；
   - `ws-replication-issue418-edge-session-split-contract.test.ts:191` 追加冻结缺省键；
   - `ws-replication-observer-red.test.ts:811` 追加完整 literal 的必需成员。
6. SA4 F4 所述 `⑨-b` 仅 `toThrow(TypeError)`（新文件 `:966-973`）与 issue #299 的既有 helper 体例完全相同，且 fixture 的其它输入合法，因此本审不把它升级为独立 standards 偏差；追加键名消息匹配仍可作为可选加固。
7. **S3**：>窗口两阶段的 `disconnected→targeted` 前移次序尚未由交付测试固定；SA7 临时探针已证明当前实现正确，但探针不属于交付，不能替代永久回归断言。

## 6. 文档、协议与 ADR 写作标准

**判定：通过，带 S2（MINOR）。**

- 协议 §7.1 `:178` 使用「不得超过」建立明确规范义务，词汇与既有 `opening`/`targeted` 状态一致；§17 `:587-589` 将新键独立置于连接级 OPEN 准入段，没有误归入 ADR 0013 分块配置列表；校验行 `:613`、§24.5 `:1146` 的 Edge 收口说明均到位。
- §15.1/§16 没有 diff；`CONTEXT.md:181-183` 已在权威 base 中立约，本交付没有制造第二份词表。包 `AGENTS.md:15` 完整登记窗口、派生计数、释放单点、FIFO、守卫、排队不武装 timer、Hub 携带不读和不 clamp。
- ADR 0036 `:93-103` 是原文之后的纯追加修订段；标题含 issue 和日期，明确新旧语义、适用范围、不变面及⑥硬门与事件序登记的内部张力，体例与 ADR 0010 `:363-410` 等先例一致。本审不推翻 SA8 对该形态的裁定。
- **S2**：§7.1 的「连接收口……即按序补位」字面上忽略了泵守卫和下一次 ready 的延后，需做小句级精确化；不影响当前代码判定。
- 非规范性证据仍保留 SA4 F2 所述设计文本滞后；单列为 S4。`wiki/raw/` 依 `docs/AGENTS.md:5` 不是规范，因此它不构成协议冲突或阻断项。

## 7. 工程门与 CI 依赖风险登记

### 7.1 已有证据

| 门 | 证据判定 |
| --- | --- |
| 包 `tsc -p packages/ws-replication/tsconfig.json` | SA3 与 SA7 均记录 exit 0；本审按职责未复跑。 |
| 包内 runtime 全量 | SA3 与 SA7 均记录 **102 文件 / 1008 用例全绿**，包含新文件 26 例及既有 real-transport/冻结面族；本审未复跑。 |
| `git diff --check d75bfff..1fa4380` | **SA9 独立复跑 exit 0**；SA3/SA7 亦有同结果。 |
| root `pnpm typecheck` / `pnpm test` | 本地未完整执行；不能把 13 个包项目成功或包内全量当作 root 门通过。 |
| `apps/yjs-server` typecheck | SA7 记录 27 个缺 `ws`/`yjs`/workspace domains 等依赖及其级联错误；这是环境不可验证据，**不是应用门通过证据**。 |

### 7.2 「本机不可跑 + CI 兜底」裁定

**可作为本地完成条件，前提是下列全部成立；不可作为免合并门：**

1. 环境限制和未执行项如实登记——本交付已满足，没有把失败/未跑伪报为绿。
2. 变更所属包的 typecheck、包内全量和 diff 卫生已有可复核绿灯——本交付已满足。
3. 对最终 PR head 运行并等待 `.github/workflows/ci.yml` 的 `typecheck` 与全部 `test` 矩阵成功——**当前证据中尚没有这份 CI 结果，仍是开放的合并前置条件。**

CI 的覆盖形态足够承接该责任：typecheck job 执行 root `pnpm typecheck` 和 `vitest --typecheck.only`（`.github/workflows/ci.yml:38-44`），test job 在 Node 20/24 × 6 分片执行 runtime（`:50-80`）。新文件由磁盘枚举自动且恰好进入一个分片，未更新 `.github/ci/test-durations.json` 只会影响均衡，不会漏跑（`scripts/ci-test-shard.mjs:10-12,49-54`）。

### 7.3 R-CI-1：交付依赖 CI root 门的残余风险

- **风险等级：高（合并风险；不是已证实的代码缺陷，不计 MAJOR）。**
- root `package.json:13` 额外编译 `apps/yjs-server`，本地缺模块可能遮蔽新必填 `ResolvedLimits` 成员在跨包/应用组合根中的真实类型问题；新增 `*.test-d.ts` 断言也必须由 CI 的类型测试步骤实际执行。
- root runtime 还覆盖 domains/apps/其它 packages 的交互，包内 1008 绿不能证明这些路径无回归。
- workflow 只在 `pull_request` 与 main push 触发（`.github/workflows/ci.yml:3-7`）。**仅提交/推送功能分支不会自动产生所谓 CI 兜底**；必须在合并前取得 PR checks，不能等 main 事后补验。
- 处置：将目标 PR 的 typecheck job、Node 20/24 全部 12 个 runtime 分片及类型测试结果链接回交付记录；任一红则本 approve 不再足以支持合并，回到对应实现/测试修复。若仓库要求字面执行 root `pnpm test` 而非其 CI 等价拆分，还需在标准安装环境补跑该命令。

## 8. 分级发现与独立修复面

| ID | 级别 | 位置 | 偏差与影响 | 独立修法 / 验收 |
| --- | --- | --- | --- | --- |
| **S1** | MINOR | `packages/ws-replication/src/peer-connection.ts:827-830`（并见 `:801-809`） | `countOpening()` 本身是 O(C)，却在检查当前 controller 是否可泵之前对快照每一项调用；一次完整泵可达 O(C²)，≤窗口 ready 单遍又对每个 pumpable 调泵。在「C 个全部 disconnected、C=P=W」的可配置重连形态可形成 O(C³)。缺省 W=4 使现实默认路径有界，故非 MAJOR。 | 仅交换两个 guard：先跳过 `intent!=='active' || state!=='targeted'`，再调用 `countOpening()` 并决定 return；仍在每次实际 `startOpen()` 前重新派生，保留嵌套泵安全。该局部调整把上述重连形态降为 O(C²)，无需新接口或改变 FIFO；复跑包 typecheck、新测试和包内全量。 |
| **S2** | MINOR | `docs/protocols/instance-replication-v1.md:178`；对照 `packages/ws-replication/src/peer-connection.ts:825-826` 与协议 `:159` | 「任一在途 target 离开 `opening`（……连接收口）即按序补位」把连接失联/GOAWAY 收口写成即时补位；实际通知被 `ready && !goawayActive` 守卫吸收，下一次 ready 才重排。规范句内部可读性与实现时序不够精确。 | 将该分句改为「即按序补位；连接收口时补位延后至下一次 ready，并受 §6 GOAWAY 后停止 OPEN 约束」（或等义句）。只改协议一句；复跑 `git diff --check`，无需代码变更。 |
| **S3** | MINOR | `packages/ws-replication/test/ws-replication-issue478-open-window.test.ts:394-400`；规范 `docs/adr/0036-peer-open-in-flight-window.md:97-101` | ⑩只锁 `targeted→opening` 序列与峰值，没有锁 >窗口分支要求的「7 个 `disconnected→targeted` 全部先于首个 `targeted→opening`」。未来误改单遍仍可能全绿；SA7 探针只能证明当前版本，不是永久回归门。 | 在⑩的第二代 ready 边沿上追加精确 `toEqual`：前 7 条为 `ns1..ns7:disconnected>targeted`，随后 4 条为 `ns1..ns4:targeted>opening`。与⑥(c) 对称；只改一个测试，改后应绿、把 >窗口分支换成单遍应红。 |
| **S4** | MINOR | `wiki/raw/task_478_sa1_design.md:197`、`:257-259`、`:598-600` | 历史设计仍保留 SA8 已否决的「PR 描述 + follow-up」降级路径、实现前会重复投影的伪码，以及「无 SA2 review」的空修订映射；最终证据包内部需要依赖 SA3/SA4/SA8 才能消解。因 `wiki/raw` 非规范且 ADR/实现均正确，仅属证据可维护性。 | 由设计所有者原位更新 §7.5 投影条件为仅 `disconnected|failed`，删除/标记 §7.1 降级路径已被 SA8 R1 否决，并在 §16 登记 M1-M9、R1/R2 与 D1 的实际落点。只改设计证据；不得改回 ADR 0036 或实现。 |

## 9. 提交与工件卫生

**判定：通过。**

- 权威 diff 的 24 个路径均由实现、授权测试维护、规范文档或预期 `wiki/raw` 证据组成；无无关生产文件，无 `.mabf*`、`REPORT.md`、临时脚本、probe 文件、dump、独立日志或依赖链接。
- SA3/SA7 报告中的 `/tmp` 日志和临时 worktree 探针是证据引用，不在交付树中；新测试内的 `PROBE_NS_*` 只是 O7 的永久 fixture 常量，不是临时探针残留。
- 无生成物、lockfile、`dist`、`.github/ci/test-durations.json` 或 schema 投影被误改；无 Hub/wire 文件的越界修改。
- 无二进制或异常大对象；最大新增文本约 75 KB，新测试约 66 KB。全部交付 blob 均有且仅有一个正常 EOF 换行，无 EOF 空行、CRLF；`git diff --check` 无 trailing whitespace 等错误。

## 10. 结论

交付在模块责任、命名与可见性、单一事实源、生命周期对称性、测试纪律、ADR/协议同步和工件卫生方面符合仓库标准；没有 BLOCKER 或 MAJOR。S1-S4 均为可独立处理的 MINOR。

**最终标准结论：`approve`（本地完成层面）；合并层面仍明确依赖并等待 PR 的 CI root 门全绿。**
