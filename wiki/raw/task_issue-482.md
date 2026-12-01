# MABF Task Brief

Repository: nomicore-ai/nomicore
Issue: #482
Title: Ticket(doc-runtime)：union 提取改为接受成员视角深合并——修复 keep-root 误判 / union 边界 fatal，并审计 mutation-local 边界快照消费面
State: open
Issue updated at: 2026-12-01T06:26:24Z

## Issue body

## Task Type

bug

## What to build

让 `extractYjsSnapshot` 对任何在 active schema 下合法的 union 值产出**无损**逻辑快照，并核实三条下游消费面在新投影语义下一致：

- keep-root 对合法存量 ROOT 幂等成功，ROOT 零修改；
- 合法的 union 边界 mutate（整体 set / 真实成员字段 set）成功，不再触发 E201/E204 fatal；
- `set <union 路径>.<判别字段> = <其他成员字面量>` 导致数据不合法时 400 零写入。

### 根因（摘要；完整证据、复现脚本与事故记录见本 issue 首条评论存档）

`walkUnion` 采用「首个接受者胜」，且成员试验只按字段**在场**判定、不读判别字段的**值**。被选中成员决定快照键集：声明序靠前成员的必填字段恰为当前数据的子集时，它会先"接受"一条实际属于后面成员的数据，真实成员独有的在场字段被静默丢弃。keep-root 与 mutation-local 的 union 边界路径复用同一 `walk`，于是吃到残缺快照；`readLogicalValueAtPath` 不复用该遍历，读回逐字节无损——这正是「读回正常、重校验失败」矛盾的来源。

### 裁决（owner 已确认，2026-12-01）

1. **方案 = 键空间并集提取，不读判别式。** `walkUnion` 试验**全部**成员、不在首个接受处短路，合并所有**结构接受**成员的快照视角。`node.discriminator` 对提取器保持死数据（INV-4 构造性成立），ADR-0003 §3 判别式缓存条款零触碰——**本票不改任何 ADR**。
2. **合并必须是深合并，不是浅合并。** 「同键取首个接受者」不够：对同名异形嵌套字段（`{kind:"rect"; dims:{w,h}} | {kind:"circle"; dims:{radius}}`），两成员都结构接受——内层 walk 对缺字段是 D4 跳过而非软拒，软拒只在成员自身字段层产生——但 `dims` 视角不同；浅合并在 rect 居前时得 `dims:{}`，validate 报 circle 缺 `radius`，同一 bug 下沉一层。实证：同一合法数据 `{kind:"circle", dims:{radius:1}}` 仅交换成员声明序，当前提取结果在 `dims:{}` 与 `dims:{radius:1}` 间翻转。深合并规则：同键各视角均为 Y.Map 投影对象 → 递归合并；均为 Y.Array 投影 → 按下标逐元素合并；标量 / XML 字符串 → 各视角恒等，取首个（同键同时在场的各视角 live 载体相同，深合并良定义）。合并写入一律经 `putSnapshotKey`（D13）。
3. **仲裁出口不变。** 「全拒 → 声明序首真 issue」「全软拒 → 回退成员 0」对非法数据原样保留；合并只作用于「≥1 成员接受」路径。合法数据恒至少一成员接受（真实成员必填字段全在场、无结构错位），故无损保证覆盖全部合法数据。
4. **文档回写，非 ADR。** 回写提取设计记录（`wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md`）的 D5 / §4.5.2 / §4.5.3（含第 3 点「收益为零」论证）/ §6 B11 / INV 表，与 `extract.ts` 头注——沿 R2.3「仅设计文档回写，非新设计轮」先例。回写须明示**本修复不是 ADR-0003 被否的「联合方案 C（字段并集超集）」**：派生表示与 any-of 匹配不变，只有投影层改为并集视角，互斥仍由 `validateLogicalSnapshot` 按值裁决。ADR-0007 **不加**修订注记（本次无规范文档的明文契约变化）。
5. **mutation-local 消费面审计并入本票。** 快照无损后，审计 legacy 全量边界路径（union map 位 / union 穿越 / 两树分歧）对边界快照的三处消费——边界重建、目标导航、写后核验——是否仍把提取器输出当作「边界 = 结构事实」的完整事实源。提取器本就不是无损**读**面（D4 缺失容忍、未声明键不进快照、Record 键集即在场集）；审计须给出可达分歧清单与逐项裁决。

### 范围边界

- **已知残留、本票不修**：未被**任何**成员声明的键（如旧 schema 遗留字段）仍不进快照——D4 既有口径，pre-existing；本票既不引入也不修复。AC 中 `set kind="system"` 能被拦下，是因为 `other` 成员也结构接受、把 `rawType` 带进了合并视图，**不是**通用的未知键检查。
- **版本**：`@nomicore/doc-runtime` patch（0.3.0 → 0.3.1）。仓内 `namespace-runtime` / `namespace-registry` / `yjs-server` 对其均为 `workspace:*`，无需重 pin。
- **跨仓 Follow-ups（不在本票）**：nomic-server Hub 级 e2e（keep-root 同文本重提 200、union 边界 mutate 204）的 `it.fails` → `it` 翻转；`@nomicore/namespace-runtime` → `@nomicore/doc-runtime` 依赖链升级。

## Acceptance criteria

**提取语义**
- [ ] `extractYjsSnapshot` 对任一在某成员下合法的 union 值产出无损快照：真实成员全部在场字段在快照中，与 `readLogicalValueAtPath` 读回投影的键集一致（值域差异仍按 D9 拒绝规则）。
- [ ] 嵌套同名异形字段无损：`{kind:"rect"; dims:{w,h}} | {kind:"circle"; dims:{radius}}` 与交换声明序两种 schema 下，合法 circle 数据的快照均为 `dims:{radius:…}` 且 validate ok。
- [ ] 非法数据仲裁不变：全拒仍报声明序首真 issue，全软拒仍回退成员 0（既有 extract 单测零翻转）。
- [ ] INV-4 保持并补回归锚：剥离 `discriminator` 的派生物上 `extractYjsSnapshot` 输出逐字节不变（设计记录 B11 场景，当前无对应测试，本票补）。

**下游回归**
- [ ] 原 6 场景全绿：keep-root `other/rawType`、`failed enrichment`、`done enrichment`、对照 `text` 均幂等成功且 ROOT 零修改；`set content（整体）`、`set content.rawType` 成功。
- [ ] `set content.kind = "system"`（于 `{kind:"other", rawType}` 之上）→ 400 零写入，live 不留下封闭对象下的未声明字段。
- [ ] A-6 行为等价矩阵新增 #482 场景（含嵌套用例与两种声明序）：增量判定 ≡ 完整 proposed ROOT 全量校验；零 `it.fails` / skip / only。

**mutation-local 消费面审计**
- [ ] 三处消费（边界重建 / 目标导航 / 写后核验）逐一列出「快照 ≠ live 结构事实」的可达输入（D4 未声明键、缺失字段、Record 形成员），标注 A-6 已覆盖 / 盲区。
- [ ] 每个盲区有裁决：加固落地 + 回归锚，或显式让渡（ADR-0007 #237 修订节风格的声明）；超出本 PR 体量的工作另立 ticket 并在本 issue 评论登记。

**文档与发布**
- [ ] 设计记录回写完成（D5 / §4.5.2 / §4.5.3 / §6 B11 / INV 表）并含「非 ADR-0003 方案 C」澄清；`extract.ts` 头注同步。
- [ ] `@nomicore/doc-runtime` 版本 0.3.0 → 0.3.1。
- [ ] 零 ADR 改动（`docs/adr/` 无 diff）。

**验证门**
- [ ] doc-runtime 测试全绿（含 fatal、nested-path、carrier、public-surface guards）；根 `pnpm typecheck` 与 `pnpm test` 全绿；`git diff --check` 干净。

## Blocked by

None (can start immediately).


## Comments

### Comment 7302861101

Updated at: 2026-12-01T06:25:47Z
Author: welltop-jim-wang
Association: MEMBER

> **存档**：本评论为 #482 于 2026-12-01 转换为 task ticket 之前的原始 body，逐字保留，作为根因证据、复现脚本（`repro-keep-root-union.mjs`）与事故记录。票面以当前 body 为准；owner 裁决与范围边界见票面「裁决」节。

---

## Summary

`@nomicore/doc-runtime` 0.3.0 的 `extractYjsSnapshot`（`packages/doc-runtime/src/extract.ts`）在 union 节点上采用「**首个接受者胜**」且不读判别式：成员试验（`trialMember`）只按**字段是否在场**判定，不看 `kind` 这类判别字段的**值**。当声明序靠前的成员的必填字段恰是当前数据的子集（典型：某个「仅 `kind` 必填、其余可选」的成员，或内层 union 中 `done.summary?` 可选的成员），它会先"接受"一条实际属于后面成员的数据，并**只按自己的字段声明产出快照**——真实成员独有的字段在快照里被静默丢弃。

下游两条路径吃到残缺快照：

1. **SCHEMA 写 keep-root**（`schema-replace.ts:224-228`）：`extractYjsSnapshot(derived, doc) → validateLogicalSnapshot(derived, ex.snapshot)`，于是对**合法**的存量 ROOT 报 `缺少必填字段 "rawType"` / `不匹配任何联合成员` → 400 `NAMESPACE_ROOT_INVALID`，零写入。而建号（`create-initial-document.ts:150`）与 replace-root 直接校验**原始 JSON**，不受影响——结果是 **Hub 无法把自己的 schema 重新应用到自己的 ROOT 上**（同 id 同文本重提也 400）。
2. **mutation-local 的「union 边界路径」**（`mutation-local.ts:346/448/501` 复用同一 `walk`）：对真实成员的数据做 `set <union 路径>` 或 `set <union 路径>.<真实成员字段>`，残缺快照进入重建/写后核验，触发 **`DOCRT-E201`（committed:true）/ `DOCRT-E204` fatal**，namespace-runtime 随即 `state.fatal` 置位——**mutate 与 schema 两个写槽永久 503**（直到 registry 空闲驱逐或 Worker 重启）。反向还可造成**校验绕过**：`set <union 路径>.kind = <靠前成员的字面量>` 被接受，落盘留下 active schema 下不合法的数据。

`readLogicalValueAtPath`（readData）不复用该 `walk`，所以读回逐字节无损——这正是「读回正常、重校验失败」这一矛盾现象的来源。

## Severity

High / correctness + availability。

- keep-root 误判阻塞真实租户的 schema 迁移（nomic-server Hub 上 `nightowl@2 → @3` 批量升级被迫改走「带完整 ROOT」）；
- 一条**合法**的 union 边界 mutate 可把 namespace 打成只读（500 `NAMESPACE_WRITE_FAILED committed:true` → 后续 503 `NAMESPACE_WRITE_UNAVAILABLE`，连「带完整 ROOT 替换 schema」的修复路径也一并封死）；
- 同一机理可让非法数据通过写校验。

## Root cause evidence

`packages/doc-runtime/src/extract.ts`（main @ 6517fa4，与 npm 0.3.0 dist 逐字同逻辑）：

```ts
// :160
function walkUnion(node, live, path, resolve) {
  let firstIssue;
  for (const member of node.members) {                       // 成员声明序
    const t = trialMember(resolve(member), live, path, resolve);
    if (t.accept) return { kind: 'value', snapshot: t.snapshot }; // :169 首个接受者胜 ← 快照键集 = 该成员的字段声明
    if (t.issue !== undefined && firstIssue === undefined) firstIssue = t.issue;
  }
  if (firstIssue !== undefined) return { kind: 'issue', issue: firstIssue };
  // :175 全软拒：回退成员 0 提交提取
  return walk(resolve(node.members[0]), live, path, resolve);
}

// :187 trialMember，封闭 map 形成员：
for (const f of member.fields) {
  const v = ymap.get(f.name);
  if (v === undefined) { if (!f.optional) softReject = true; continue; }  // 只看在场，不看值
  const r = walk(f.node, v, [...path, f.name], resolve);                   // leaf 节点不携带字面量期望 → kind:"other" 照样通过 kind:"system" 的试验
  if (r.kind === 'issue') return { accept: false, issue: r.issue };
  putSnapshotKey(out, f.name, r.snapshot);                                 // 只写入本成员声明的字段
}
if (softReject) return { accept: false };                                  // :218
```

设计文档 `wiki/raw/task_doc-runtime-extract-yjs-snapshot_design.md` §4.5 / D5 / §4.5.3 明文「判别式零读取（INV-4）」，并把成员选择只当作**加速与报错定位**问题评估（§4.5.3 第 3 点「收益为零：接受路径上短路」）。盲点在于：**被选中的成员决定输出快照的键集**——选错不是慢一点或报错偏一点，而是**丢数据**，下游 validate / mutation-local 据此得到错误事实。

对照：`@nomicore/vfsl` 的 `validateLogicalSnapshot` 对同一份原始 JSON 永远 ok（它按值选成员）。

## Reproduction / current feedback loop

把下面脚本放到 `packages/doc-runtime/` 下（先 build 本包与 `@nomicore/vfsl`），`node packages/doc-runtime/repro-keep-root-union.mjs`，退出码 1 = 缺陷仍在。当前输出（main @ 6517fa4）：

```text
[RED ] keep-root other/rawType  extract 看到 {"kind":"other"}；keep-root 联合成员 4/4：缺少必填字段 "rawType"
[RED ] keep-root image + failed enrichment  extract 看到 {"kind":"image","mediaId":"x","enrichment":{"status":"failed","at":1}}；keep-root 联合成员 2/4：联合成员 2/3：缺少必填字段 "reason"
[ok  ] keep-root 对照 text  extract 看到 {"kind":"text","text":"hi"}；keep-root ok
[RED ] mutate set content（整体，合法）  DocRuntimeFatalError: DOCRT-E201: mutation 边界安装后一致性校验偏离（边界 ROOT）：键 "ROOT" 读回键集 ["kind"] 与对照安装读回键集 ["kind","rawType"] 不等 …
[RED ] mutate set content.rawType  DocRuntimeFatalError: DOCRT-E204: 写前 internal 不变量破坏（validated map child 缺少结构字段（rawType））…
[RED ] mutate set content.kind=system（应 400，且不得留下非法数据）  → {"kind":"system","rawType":"1"}

5 RED
```

单变量矩阵（每次只改一处，11/11 命中）：把真实成员排到靠前成员之前 / 把靠前成员的可选字段改必填 / 删掉靠前成员 → 全部转绿；把 `rawType` 改可选 → 转绿**但快照仍丢字段**（只是 validate 不再追究）。

```js
// repro-keep-root-union.mjs
import { applyValidatedMutation, createInitialDocument, extractYjsSnapshot, replaceSchemaAndRoot } from './dist/index.js'
import { compileSchemaEnvelope } from '@nomicore/vfsl'

const TEXT = `// @lang: vfsl
// @id: repro@1
// @version: 1
type Enrichment =
  | { status: "done"; summary?: string; at: number }
  | { status: "failed"; reason: string; at: number }
  | { status: "skipped"; at: number };
type Content =
  | { kind: "text"; text: string }
  | { kind: "image"; mediaId: string; enrichment?: Enrichment }
  | { kind: "system"; text?: string }
  | { kind: "other"; rawType: string };
type Message = YMap<{ seq: number; content: Content }>;
type ROOT = YMap<{ messages: Record<string, Message> }>;
`
const compiled = compileSchemaEnvelope({ lang: 'vfsl', version: 1, id: 'repro@1', text: TEXT })
if (!compiled.ok) throw new Error(JSON.stringify(compiled.issues))
const { envelope, derived } = compiled
const meta = { docId: 'd', createdAt: '2026-12-01T00:00:00.000Z' }
const rootWith = (content) => ({ messages: { m1: { seq: 1, content } } })
const keep = (doc) => replaceSchemaAndRoot(doc, { envelope, derived, root: { kind: 'keep-root' }, schemaUpdatedAt: '2026-12-01T00:00:01.000Z' })
const fresh = (content) => createInitialDocument({ envelope, derived, meta, root: rootWith(content) })

let red = 0
const report = (name, ok, detail) => { if (!ok) red++; console.log(`[${ok ? 'ok  ' : 'RED '}] ${name}${detail ? `  ${detail}` : ''}`) }

// 1) keep-root：同 id 同文本重提，期望幂等成功
for (const [name, content] of [
  ['other/rawType', { kind: 'other', rawType: '10000' }],
  ['image + failed enrichment', { kind: 'image', mediaId: 'x', enrichment: { status: 'failed', reason: 'r', at: 1 } }],
  ['对照 text', { kind: 'text', text: 'hi' }],
]) {
  const created = fresh(content)
  const ex = extractYjsSnapshot(derived, created.doc)
  const r = keep(created.doc)
  report(`keep-root ${name}`, r.ok, `extract 看到 ${JSON.stringify(ex.snapshot.messages.m1.content)}；keep-root ${r.ok ? 'ok' : r.issues.map((i) => i.message).join(' | ')}`)
}

// 2) union 边界 mutate（mutation-local legacy 全量边界路径复用同一 walk）
const cases = [
  ['set content（整体，合法）', { op: 'set', path: ['messages', 'm1', 'content'], value: { kind: 'other', rawType: '7' } }],
  ['set content.rawType', { op: 'set', path: ['messages', 'm1', 'content', 'rawType'], value: '2' }],
  ['set content.kind=system（应 400，且不得留下非法数据）', { op: 'set', path: ['messages', 'm1', 'content', 'kind'], value: 'system' }],
]
for (const [name, mutation] of cases) {
  const created = fresh({ kind: 'other', rawType: '1' })
  let threw
  let result
  try { result = applyValidatedMutation(derived, created.doc, mutation) } catch (err) { threw = err }
  const live = created.doc.getMap('ROOT').get('messages').get('m1').get('content').toJSON()
  const bad = name.includes('应 400') ? result?.ok === true : (threw !== undefined || result?.ok !== true)
  report(`mutate ${name}`, !bad, threw ? `${threw.constructor.name}: ${threw.message.slice(0, 140)}` : `→ ${JSON.stringify(live)}`)
}

console.log(red === 0 ? '\nALL GREEN' : `\n${red} RED`)
process.exit(red === 0 ? 0 : 1)
```

## Expected behavior

- keep-root 对**在 active schema 下合法**的存量 ROOT 必须幂等成功（`schema-evolution.md` §1/§3、`hub-peer-deployment.md` 的 replace-schema 行语义），且 ROOT 零修改。
- 合法的 union 边界 mutate（`set <union 路径>` / `set <union 路径>.<真实成员字段>`）必须 204，不得触发 fatal。
- `set <union 路径>.<判别字段> = <其他成员字面量>` 若结果数据不合法，必须 400 零写入，不得留下封闭对象下的未声明字段。

## Proposed acceptance criteria

1. `extractYjsSnapshot` 对任一「在某成员下合法」的 union 值产出**无损**快照：真实成员的全部在场字段都在，与 `readLogicalValueAtPath` 的读回投影在键集上一致（值域差异仍按 D9 拒绝规则）。
2. 回归（doc-runtime 单测，建议直接落成 `extract` 的 union 用例）：上表 6 个场景全绿——`other/rawType`、`failed enrichment`、`done enrichment`、对照 `text`、`set content（整体）`、`set content.rawType`；`set content.kind=system` 为 400 且零写入。
3. `INV-4`（不读 `node.discriminator`）保持成立，或在本 issue 的设计裁决里显式修订 ADR-0003 判别式缓存条款——二选一，不得静默。
4. 现有「全拒 → 声明序首真 issue」「全软拒 → 回退成员 0」的仲裁语义对**非法数据**保持不变（只有当前输出有损的合法数据场景改变可观测行为）。
5. `@nomicore/doc-runtime` 发布 patch/minor；`@nomicore/namespace-runtime` 重 pin；nomic-server 升级后其 Hub 级 e2e（keep-root 同文本重提 200、union 边界 mutate 204）由 `it.fails` 翻为 `it`。

## Design considerations

**建议：键空间并集提取（不读判别式）。** `walkUnion` 试验**全部**成员（不在首个接受处短路），合并所有接受成员的快照（同键取首个接受者的值）。真实成员对合法数据恒接受 ⇒ 快照无损；不读 `discriminator` ⇒ 与 ADR-0003 / INV-4 相容；成本上成员数很小、无渐进代价；只在当前输出**本就有损**的场景改变可观测行为。authoring guide 已声明「联合对象的键空间是所有成员字段的并集」，这一改法只是让提取器兑现该口径。

**备选：判别式主选**（读 `live.get(discriminator.field)` → `byValue` 跳转，未命中回落现行仲裁）。改动更小，但与 §4.5.3 第 1 点对 ADR-0003 的解读冲突，需先修 ADR，不作首选。

**mutation-local 侧**：快照无损后 E201/E204 两条 fatal 应随之消失；但建议顺带审计 `mutation-local.ts:346/448/501` 对 `walked.snapshot` 的「边界 = 结构事实」假设——提取器本就不是无损读面（D4 缺失容忍），把它当作边界重建的完整事实源本身就脆弱。

**Hub 侧（nomic-server）无干净的独立修法**：把 keep-root 改成「readData 读回再 replace-root」会破坏「ROOT 零修改」承诺并引入读预算/截断风险，不应作为长期方案；修复请落在本包。

## Incident reference

nomic-server Hub（`hub-primary`；依赖链 `@nomicore/namespace-runtime` 0.4.0 → `@nomicore/doc-runtime` 0.3.0）上 ub 端 agent 报告：`nightowl@2 → @3` 的 keep-root 迁移对含 `other` 系统消息或 `failed` 富化的存量租户恒 400，建号与带完整 ROOT 均 200；同 id 同文本重提亦 400。nomic-server 侧已用真实 `startServer` 复现 HTTP 级逐字同形的 400（path `["messages","m1","content","rawType"]`），并实测 union 边界 mutate 的 `500 NAMESPACE_WRITE_FAILED committed:true → 后续 503` 序列。
