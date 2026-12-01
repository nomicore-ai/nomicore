/**
 * issue #237 局部 mutation 管线（普通非空路径 mutation 的 S3–S7/S9 编排）。
 *
 * phase-1 前置假设（本模块内部契约，Owner 2026-09-05T16:01Z/16:08Z + SA8 E1
 * 修订义务）：调用前 committed ROOT 已符合 active schema——logical values 符合值
 * 语义 ∧ carrier topology 符合 `YArray`/`YMap`/plain/leaf 声明。本函数负责证明
 * **本次 mutation 不破坏其触达的 schema 约束**，不扫描、不复制、不校验 mutation
 * 路径与最近必要语义边界之外的既存数据；合法性建立点（create / SCHEMA write /
 * set([]) 全量重装）与归纳维持（合法基线 + 边界合法 ⇒ 全局合法）由调用方契约承载，
 * 本模块不建任何 committed-generation/document-baseline 状态机。
 *
 * 管线（设计 §4 S3–S10；错误分类表见设计 §7.3）：
 *  S3 vfsl.planMutationBoundary（结构侧规划，零 base 读；拒绝 = 领域 ok:false）
 *  S4 live 导航（沿 prefix 逐 hop：union 位经 walkUnion 同款纪律消歧——R1 边界
 *     提取先行；中间 hop 载体/在场/越界域规则；一切 live 状态异常 = 领域 issue，
 *     载体违规不升格 E204——E204 保留给手造派生物两树分歧）
 *  S5 边界提取（kind target 跳过）：walk(boundaryStructureNode, boundaryLive)
 *  S6 vfsl.applyMutationAtBoundary（relPath 域规则 + 拷贝式重建 + validateSubtree
 *     整体判定；批量 values[]/count 一次重建，中间态不参与）
 *  S7 detached 构造（buildDetachedValue；失败 = 领域 issue）
 *  S8 由调用方（mutation.ts）在单 guarded transaction 中提交最小 edit
 *  S9 边界级提交后验证（install-verify.ts；不重新过 schema；偏离 → E201-C /
 *     无法运行 → E201-D）
 *
 * issue #436 / ADR 0033 决策 1–4：数组分支按闸门分流为**永久双轨**——
 *  - fast path（`plan.kind='array'` ∧ 边界结构节点 kind=`array`，即声明类型为非 union
 *    `T[]`）：跳过 S5 整数组 walk 与 S6 全量重建；载体检查 O(1)（F1）、越界读 live
 *    `Y.Array.length` O(1)（F2）、域规则 + 逐新值校验经 vfsl 接缝
 *    `applyElementwiseArrayMutation` O(k)（F3）、detached 构造复用 S7 O(k)（F4）、提交
 *    形态（S8 最小区间 edit）不变（F5）；触达面 = 数组载体 + 变更区间；
 *  - legacy 全量边界路径（union 数组目标 `A[] | B[]`、union 穿越、两树分歧）：既有
 *    S5 walk → S6 全量重建 → 换根导航 → S7 构造代码原样保留（永久回退，非待清理债）。
 *  S9 验证计划随之判别（install-facts / boundary；见 install-verify.ts VerifyPlan）。
 *
 * issue #441 / ADR 0034 决策 1–4：record/parent 分支同样按闸门分流为**永久双轨**——
 *  - fast path（`plan.kind ∈ {record,parent}` ∧ 边界值节点 kind=`object` ∧ 边界结构节点
 *    kind=`map`，即声明类型为非 union Record 形态，或封闭对象 delete）：跳过 S5 整 map /
 *    父值提取与 S6 全量重建 + `validateSubtree` 整体判定；载体检查 O(1)（F1）、目标键位
 *    在场性 `Y.Map.has` O(1)（F2）、域规则 + 逐 entry 判定经 vfsl 接缝
 *    `applyElementwiseEntryMutation` O(正则)/O(新值)（F3；Record set = 键 Pattern + 新值
 *    schema、旧值不读；Record delete = `has` 拒 no-op；封闭对象 delete = 静态必填判定、
 *    不读父值）、detached 构造复用 S7 O(新值)（F4）、提交形态（S8 单键最小 edit）不变；
 *    触达面 = map/父载体本身 + 目标键位；S9 收窄为仅安装事实核（F5）；
 *  - legacy 全量边界路径（union map 位 `Record<K,V> | 封闭对象`、union 穿越、两树分歧）：
 *    既有 S5 walk → S6 全量重建 → S7 构造代码原样保留（永久回退，非待清理债），S9 双核
 *    不变。Record **值位**为 union（`<key>` 槽值节点 kind=`union`）不阻断 fast path——
 *    entry 整值替换、不读旧值判别（与数组案「元素 union 不阻断」同构）。
 *
 * 模块边界：包内 @internal（不经 index.ts 公共入口导出）；全部拒绝先于任何
 * live Y.Doc 写（禁 write-then-undo——Owner 2026-09-05T16:08Z §4）。
 *
 * issue #482 审计裁决 R-6/R-7/R-12/R-13：S7 换根导航按剩余路径容许性偏好匹配成员
 * （mutation.ts `probeUnion` 非抛出探测）；无匹配 / 无容许匹配 = `UnionViewMismatchError`
 * → `navOrReject` 领域拒绝零写入（E204 保留给两树分歧）。
 *
 * issue #486 D1/D3(a)：S7 detached 构造的**节点不再取自导航结果**——终段 / 数组元素 /
 * 目标位节点由 S6 已算出的 proposed 边界值驱动（`resolveBuildSite` 双树伴走：union 位取
 * 声明序首个值合法成员 = D4；构造经 `buildDetachedValue(derived, site, …)`）。七处构造点
 * 逐一改为 `BuildSite`：target（`{node: descendStructureNode(…), valueNode: plan.node}`）、
 * record/parent fast+legacy（`childBuildSite`）、array fast（`elementBuildSite`）、array
 * legacy / union array-*（`resolveBuildSite` + `elementBuildSite`）、union set
 * （`resolveBuildSite`）；union set 的 `targetNav` 换 `navigateLiveForSet`（仅可容许性核，
 * 不读终点旧值——D3(b)，ADR-0007 #237 条款 4(iii)）。导航位语义（R-6/R-7/R-14）零改动。
 */
import * as Y from 'yjs';
import type { DerivedSchema, StructureNode } from '@nomicore/vfsl';
import {
  applyElementwiseArrayMutation,
  applyElementwiseEntryMutation,
  applyMutationAtBoundary,
  planMutationBoundary,
} from '@nomicore/vfsl';
import type { BoundaryMutationPayload } from '@nomicore/vfsl';
import type { ElementwiseArrayMutationPayload, ElementwiseEntryMutationPayload, EntryCarrierFacts, ValidateResult } from '@nomicore/vfsl';
import { carrierMismatchIssue, walk } from './extract.js';
import { makeRefResolver } from './resolve.js';
import { carrierOf, probeRoot } from './carrier.js';
import { buildDetachedValue, childBuildSite, elementBuildSite, resolveBuildSite } from './detached-build.js';
import type { PreparedCommit } from './mutation.js';
import { navigateLive, navigateLiveForSet, UnionViewMismatchError } from './mutation.js';
import type { MutationIssue } from './mutation.js';
import { DerivedInvariantError } from './fatal.js';
import type { BoundaryCommitFacts, VerifyPlan } from './install-verify.js';

/** 本地管线准备结果（@internal；mutation.ts prepareMutation 消费）。 */
export type LocalPreparedResult =
  | { kind: 'fail'; issues: MutationIssue[] }
  | { kind: 'ok'; commit: PreparedCommit; verify: VerifyPlan };

interface LocalMutation {
  op: 'set' | 'delete' | 'array-insert' | 'array-delete';
  path: Array<string | number>;
  value?: unknown;
  index?: number;
  values?: readonly unknown[];
  count?: number;
}

function failIssue(path: Array<string | number>, message: string): { kind: 'fail'; issues: MutationIssue[] } {
  return { kind: 'fail', issues: [{ message, path }] };
}

function issueAt(path: Array<string | number>, message: string): MutationIssue {
  return { message, path };
}

/** issue #482 审计裁决 R-7：S7 换根导航的 union 无匹配 / 无容许匹配 → 领域拒绝（零写入，
 *  path = [...prefix]），其余异常原样上抛（E204 / E205 分类不变）。文案只陈述导航事实
 *  （M-1(c)），不断言基线非法（对非法基线与 R-14 合法基线同为真）。@internal 包内私有。 */
function navOrReject<T>(
  prefix: Array<string | number>,
  fn: () => T,
): { kind: 'ok'; value: T } | { kind: 'fail'; issues: MutationIssue[] } {
  try {
    return { kind: 'ok', value: fn() };
  } catch (err) {
    if (err instanceof UnionViewMismatchError) {
      return failIssue(
        [...prefix],
        `${err.message}——无法定位写入位，零写入；可改为对该边界整体 set（kind=target）`,
      );
    }
    throw err;
  }
}

/** ValidateResult → MutationIssue[]（vfsl ok:true 分支无 issues——调用点已判 !ok）。 */
function issuesOf(result: ValidateResult): MutationIssue[] {
  return result.ok ? [] : result.issues;
}

/** 结构树静态下钻（position 路径不含 union 穿越——R1 边界后由换根导航代替）。
 *  返回原始子节点（可能为 ref/union——消费方各自解析）。 */
function descendStructureNode(derived: DerivedSchema, path: readonly (string | number)[]): StructureNode {
  if (derived.structure.kind !== 'root') {
    throw new DerivedInvariantError('derived.structure 非 root（手造派生物）');
  }
  const resolve = makeRefResolver(derived);
  let node = resolve(derived.structure.node);
  for (const seg of path) {
    const r = resolve(node);
    if (r.kind === 'map') {
      if (typeof seg !== 'string') throw new DerivedInvariantError('两树分歧: 结构下钻 map 位置收到非 string 段');
      let child: StructureNode | undefined;
      for (const f of r.fields) {
        if (f.name === seg) {
          child = f.node;
          break;
        }
      }
      if (child === undefined) {
        for (const f of r.fields) {
          if (f.name === '<key>') {
            child = f.node;
            break;
          }
        }
      }
      if (child === undefined) throw new DerivedInvariantError(`两树分歧: 结构树缺少字段 "${seg}"`);
      node = child;
    } else if (r.kind === 'array') {
      if (typeof seg !== 'number' || !Number.isSafeInteger(seg) || seg < 0) {
        throw new DerivedInvariantError('两树分歧: 结构下钻 array 位置收到非法段');
      }
      node = r.element;
    } else {
      throw new DerivedInvariantError('两树分歧: 结构下钻穿越不可下钻终态');
    }
  }
  return node;
}

/**
 * S4 阶段一：从 ROOT 沿 hops 逐跳导航（域规则面）——每 hop 先按当前结构节点做
 * 载体检查（map → Y.Map / array → Y.Array），再取子并做在场/越界检查；返回终点
 * live 与结构节点。union 不在 hops 中出现（否则边界规划已在该位冻结为 R1 并只
 * 导航到 union 之前）。一切失败 = 领域 issue（零写入）。
 */
function navigateHops(
  derived: DerivedSchema,
  doc: Y.Doc,
  hops: Array<string | number>,
  resolve: (node: StructureNode) => StructureNode,
): { kind: 'ok'; live: unknown; node: StructureNode } | { kind: 'issue'; issue: MutationIssue } {
  if (derived.structure.kind !== 'root') {
    throw new DerivedInvariantError('derived.structure 非 root（手造派生物）');
  }
  const probe = probeRoot(doc);
  if (probe.carrier !== 'Y.Map') {
    return {
      kind: 'issue',
      issue: issueAt([], `Yjs 载体错位（ROOT）：期望 Y.Map，实际 ${probe.carrier}`),
    };
  }
  let live: unknown = probe.map;
  let node = resolve(derived.structure.node);
  for (let i = 0; i < hops.length; i++) {
    const seg = hops[i]!;
    const prefix = hops.slice(0, i);
    const resolved = resolve(node);
    if (resolved.kind === 'map') {
      if (typeof seg !== 'string') {
        return { kind: 'issue', issue: issueAt([...hops], '导航段型错误：对象位置需要 string 键段') };
      }
      if (carrierOf(live) !== 'Y.Map') {
        return {
          kind: 'issue',
          issue: issueAt(
            [...hops.slice(0, i)],
            `mutation 导航载体违规（${renderSeg(prefix, seg)}）：结构树声明 Y.Map，实际 ${carrierNameOf(live)}——不实例化不匹配载体`,
          ),
        };
      }
      const childLive = (live as Y.Map<unknown>).get(seg);
      if (childLive === undefined) {
        return { kind: 'issue', issue: issueAt([...prefix, seg], '中间容器缺失——不自动创建中间容器') };
      }
      node = mapChildNode(resolved, seg);
      live = childLive;
      continue;
    }
    if (resolved.kind === 'array') {
      if (carrierOf(live) !== 'Y.Array') {
        return {
          kind: 'issue',
          issue: issueAt(
            [...hops.slice(0, i)],
            `mutation 导航载体违规（${renderSeg(prefix, seg)}）：结构树声明 Y.Array，实际 ${carrierNameOf(live)}——不实例化不匹配载体`,
          ),
        };
      }
      if (typeof seg !== 'number' || !Number.isSafeInteger(seg) || seg < 0 || seg >= (live as Y.Array<unknown>).length) {
        return { kind: 'issue', issue: issueAt([...prefix, seg], '数组下标越界或非整数下标') };
      }
      live = (live as Y.Array<unknown>).get(seg);
      node = resolved.element;
      continue;
    }
    throw new DerivedInvariantError('validated path 穿越不可下钻结构终态（两树分歧）');
  }
  return { kind: 'ok', live, node };
}

function mapChildNode(mapNode: Extract<StructureNode, { kind: 'map' }>, key: string): StructureNode {
  for (const f of mapNode.fields) {
    if (f.name === key) return f.node;
  }
  for (const f of mapNode.fields) {
    if (f.name === '<key>') return f.node;
  }
  throw new DerivedInvariantError(`两树分歧: 结构 map 缺少字段 "${key}"`);
}

function carrierNameOf(v: unknown): string {
  const c = carrierOf(v);
  return c === null ? 'undefined/不可名状值' : c;
}

function renderSeg(prefix: Array<string | number>, seg: string | number): string {
  const p = [...prefix, seg];
  return p.length === 0 ? 'ROOT' : p.map((s) => (typeof s === 'number' ? `[${s}]` : String(s))).join('.');
}

/** 导航结果 → 领域失败（S4/S5 共用出口）。 */
function walkResultIssues(issue: { message: string; path: Array<string | number> }): { kind: 'fail'; issues: MutationIssue[] } {
  return { kind: 'fail', issues: [{ message: issue.message, path: [...issue.path] }] };
}

/**
 * 本地管线主入口（S3–S7 编排 + S9 验证输入构造）。同步、不抛错（除手造派生物
 * DerivedInvariantError → 由调用方 prepareMutation 收编 E204）。
 */
export function prepareLocalMutation(derived: DerivedSchema, doc: Y.Doc, mutation: LocalMutation): LocalPreparedResult {
  const resolve = makeRefResolver(derived);
  // ── S3：结构侧边界规划（纯结构；零 base 读）────────────────────────────
  const planned = planMutationBoundary(derived, mutation.path, mutation.op);
  if (!planned.ok) return { kind: 'fail', issues: issuesOf(planned.result) };
  const plan = planned.plan;

  switch (plan.kind) {
    case 'target': {
      // R6：整值替换边界 = 目标位；旧值（载体与内容）一律不读取、不诊断——
      // 合法 payload 写入即修复（SA2 裁决二 (b) 修复语义）
      if (mutation.op !== 'set' || mutation.path.length === 0) {
        throw new DerivedInvariantError('plan target 只服务于非空路径 set（两树分歧）');
      }
      const parentNav = navigateHops(derived, doc, mutation.path.slice(0, -1), resolve);
      if (parentNav.kind === 'issue') return { kind: 'fail', issues: [parentNav.issue] };
      const parentResolved = resolve(parentNav.node);
      const key = mutation.path[mutation.path.length - 1]!;
      if (parentResolved.kind !== 'map' || typeof key !== 'string' || carrierOf(parentNav.live) !== 'Y.Map') {
        return failIssue([...mutation.path], 'set 终态必须是 Y.Map 的字符串键');
      }
      const parentMap = parentNav.live as Y.Map<unknown>;
      // S6：payload 过目标位子 schema（整值替换；边界 base 不被消费）
      const applied = applyMutationAtBoundary(derived, plan, mutation.value, { op: 'set', value: mutation.value });
      if (!applied.ok) return { kind: 'fail', issues: issuesOf(applied.result) };
      // S7：detached 构造（目标位结构节点可能为 union/map/array/leaf/plain/xml——统一构造）
      const targetNode = descendStructureNode(derived, mutation.path);
      // issue #486 K5：目标位构造位 = 结构节点 + 边界值节点（目标位为 union 时由
      // buildUnion 按 proposed 值驱动 ⇒ (E1)）；节点不再取自导航结果。
      const built = buildDetachedValue(derived, { node: targetNode, valueNode: plan.node }, mutation.value, mutation.path);
      if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
      const facts: BoundaryCommitFacts = { kind: 'set', parent: parentMap, key: key as string, installed: built.value };
      return {
        kind: 'ok',
        commit: { kind: 'set', parent: parentMap, key: key as string, value: built.value },
        verify: {
          kind: 'boundary',
          input: {
            derived,
            structureNode: targetNode,
            proposedBoundary: applied.proposedBoundary,
            facts,
          },
        },
      };
    }

    case 'parent':
    case 'record': {
      // R5（delete 父 map 位）/ R2（Record map 位 set/delete）：边界 = 父位 map
      const boundaryNav = navigateHops(derived, doc, mutation.path.slice(0, -1), resolve);
      if (boundaryNav.kind === 'issue') return { kind: 'fail', issues: [boundaryNav.issue] };
      const boundaryLive = boundaryNav.live;
      const boundaryNode = boundaryNav.node;
      // ── 闸门（ADR 0034 决策 1/2；双条件合取，均 O(1)、与数据规模无关）──────────────
      // 条件一（值侧）：`plan.node` 已由 descendValues 归一化（非 ref/非 optional）——
      //   union map 位（`Record<K,V> | 封闭对象`）在规划层首次穿越即冻结为 kind=`union`
      //   （planMutationBoundary），结构上进不了本分支；Record **值位**为 union
      //   （`<key>` 槽值节点 kind=`union`）不参与闸门条件（entry 整值替换、不读旧值判别）。
      // 条件二（结构侧）：fast path 的 F1 载体检查与 F4 detached 构造依赖结构树 map 节点
      //   （`mapChildNode`/`descendStructureNode` 查 `<key>` 槽）。两树由同一 schema 求值
      //   产出，kinds 恒一致；不一致（仅手造派生物可达）时合取为假 → 回退 legacy
      //   （失败方向是「多验证」而非「漏验证」，绝不误接管——镜像数组闸门）。
      // 第三重锁：接缝 `applyElementwiseEntryMutation` 自身对违约计划（kind/relPath/
      //   node.kind/`<key>` 槽形态）fail closed。闸门处 resolve 抛错（ref 环/缺名，仅手造
      //   派生物可达）与 legacy walk 内 resolve 抛错同 try/同 catch/同分类（E204）。
      const resolvedBoundary = resolve(boundaryNode);
      if (plan.node.kind === 'object' && resolvedBoundary.kind === 'map') {
        // ── fast path（ADR 0034 决策 1/2/3/4）：F1 载体 O(1) → F2 在场性 O(1) →
        //    F3 接缝域规则 O(新值) → F4 detached 构造 O(新值) → F5 收窄验证计划 ──
        // F1 载体检查：与 legacy S5 首错（walk 以 path [] 起步）同文案同 path——触达面
        // 内的载体位仍响亮拒绝（ADR-0007 #237 条款 4(i)），零写入。
        if (carrierOf(boundaryLive) !== 'Y.Map') {
          return walkResultIssues(carrierMismatchIssue([], 'Y.Map', boundaryLive));
        }
        const parentMap = boundaryLive as Y.Map<unknown>;
        const key = mutation.path[mutation.path.length - 1]!;
        // F2 目标键位在场性事实（O(1)）——planner 保证 record/parent 计划 relPath 恒单段
        // string（数字终段在 S3 即拒）；旧值一律不读。防御性 `as string` 与 legacy 同款。
        const has = parentMap.has(key as string);
        // F3 域规则 + 逐 entry 判定（接缝；set = 键 Pattern + 新值过值 schema，delete 不查
        // 键 Pattern；旧值不读）——域 message/path 与 legacy 逐字一致，issue 路径 rebase
        // 为 [...mapPath, key, ...值内路径]（#440 接缝保证）。
        const entryFacts: EntryCarrierFacts = { has };
        const payload: ElementwiseEntryMutationPayload = mutation.op === 'delete'
          ? { op: 'delete' }
          : { op: 'set', value: mutation.value };
        const verdict = applyElementwiseEntryMutation(derived, plan, entryFacts, payload);
        if (!verdict.ok) return { kind: 'fail', issues: issuesOf(verdict) };
        // F4 detached 构造（仅 set；O(新值)——纯值 + schema 构造，零 live 读）——与 legacy
        // 分支同一符号、同一 issue 路径构造（值位 union 由 buildUnion 试验构造）。
        let commit: PreparedCommit;
        let facts: BoundaryCommitFacts;
        if (mutation.op === 'delete') {
          commit = { kind: 'delete', parent: parentMap, key: key as string };
          facts = { kind: 'delete', parent: parentMap, key: key as string };
        } else {
          // issue #486 K5：构造位两侧同步下钻（Record 值位 union 由 buildUnion 值驱动）。
          const built = buildDetachedValue(
            derived,
            childBuildSite({ node: resolvedBoundary, valueNode: plan.node }, key as string),
            mutation.value,
            mutation.path,
          );
          if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
          commit = { kind: 'set', parent: parentMap, key: key as string, value: built.value };
          facts = { kind: 'set', parent: parentMap, key: key as string, installed: built.value };
        }
        // F5 收窄验证计划：仅安装事实核（无 proposedBoundary 可比对——ADR 0034 决策 3）
        return { kind: 'ok', commit, verify: { kind: 'install-facts', facts } };
      }
      // ── legacy 全量边界路径（union map 位 / union 穿越 / 两树分歧；代码与 HEAD 逐字一致）──
      // S5：边界局部提取（边界内既有载体/值域非法在此响亮拒绝）
      const walked = walk(boundaryNode, boundaryLive, [], resolve);
      if (walked.kind === 'issue') return walkResultIssues(walked.issue);
      // S6：relPath 域规则 + 重建 + 整体校验
      const payload: BoundaryMutationPayload = mutation.op === 'delete'
        ? { op: 'delete' }
        : { op: 'set', value: mutation.value };
      const applied = applyMutationAtBoundary(derived, plan, walked.snapshot, payload);
      if (!applied.ok) return { kind: 'fail', issues: issuesOf(applied.result) };
      const key = mutation.path[mutation.path.length - 1]!;
      const parentMap = boundaryLive as Y.Map<unknown>; // S5 已证 Y.Map 载体
      let commit: PreparedCommit;
      let facts: BoundaryCommitFacts;
      if (mutation.op === 'delete') {
        commit = { kind: 'delete', parent: parentMap, key: key as string };
        facts = { kind: 'delete', parent: parentMap, key: key as string };
      } else {
        // issue #486 K5：构造位同 fast path（本分支仅两树分歧可达）。
        const built = buildDetachedValue(
          derived,
          childBuildSite({ node: resolvedBoundary, valueNode: plan.node }, key as string),
          mutation.value,
          mutation.path,
        );
        if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
        commit = { kind: 'set', parent: parentMap, key: key as string, value: built.value };
        facts = { kind: 'set', parent: parentMap, key: key as string, installed: built.value };
      }
      return {
        kind: 'ok',
        commit,
        verify: {
          kind: 'boundary',
          input: {
            derived,
            structureNode: boundaryNode,
            boundaryLive,
            proposedBoundary: applied.proposedBoundary,
            facts,
          },
        },
      };
    }

    case 'array': {
      // R4：array-insert/delete 目标数组位（非 union `T[]` → fast path；union 数组目标
      // / 两树分歧 → legacy 全量边界路径，ADR 0033 决策 1 永久双轨）
      if (mutation.op !== 'array-insert' && mutation.op !== 'array-delete') {
        throw new DerivedInvariantError('plan array 只服务数组操作（两树分歧）');
      }
      const targetNav = navigateHops(derived, doc, mutation.path, resolve);
      if (targetNav.kind === 'issue') return { kind: 'fail', issues: [targetNav.issue] };
      const boundaryLive = targetNav.live;
      const boundaryNode = targetNav.node;
      // ── 闸门（ADR 0033 决策 1；双条件合取，均 O(1)、与数据规模无关）──────────────
      // 条件一（值侧）：`plan.node` 已由 descendValues 归一化（非 ref/非 optional）——
      //   union 数组目标（A[] | B[]）此处为 'union'（探针 U1）；
      // 条件二（结构侧）：fast path 需结构树 array 节点的 `.element` 供 detached 构造。
      //   两树由同一 schema 求值产出，kinds 恒一致；不一致（仅手造派生物可达）时合取为
      //   假 → 回退 legacy（失败方向是「多验证」而非「漏验证」，绝不误接管）。
      // 第三重锁：接缝 `applyElementwiseArrayMutation` 自身对违约计划（kind/relPath/
      //   node.kind）fail closed。闸门处 resolve 抛错（ref 环/缺名，仅手造派生物可达）
      //   与 legacy walk 内 resolve 抛错同 try/同 catch/同分类（E204，O-4）。
      const resolvedBoundary = resolve(boundaryNode);
      if (plan.node.kind === 'array' && resolvedBoundary.kind === 'array') {
        // ── fast path（ADR 0033 决策 2/4）：F1 载体 O(1) → F2 live 长度 O(1) →
        //    F3 接缝域规则/逐新值 O(k) → F4 detached 构造 O(k) → F5 收窄验证计划 ──
        // F1 载体检查：与 legacy S5 首错（walk 以 path [] 起步）同文案同 path——触达面
        // 内的载体位仍响亮拒绝（ADR-0007 #237 条款 4(i)），零写入。
        if (carrierOf(boundaryLive) !== 'Y.Array') {
          return walkResultIssues(carrierMismatchIssue([], 'Y.Array', boundaryLive));
        }
        const target = boundaryLive as Y.Array<unknown>;
        // F2 live 长度事实（O(1) 载体属性，不经 get/toArray/forEach ⇒ 不计数）——越界
        // 判定在读取任何元素之前完成（ADR 0033 决策 2/3）
        const beforeLength = target.length;
        // F3 域规则 + 逐新值校验（接缝；O(k)；域 message/path 与 legacy 逐字一致）
        const payload: ElementwiseArrayMutationPayload = mutation.op === 'array-insert'
          ? { op: 'array-insert', index: mutation.index!, values: mutation.values! }
          : { op: 'array-delete', index: mutation.index!, count: mutation.count! };
        const verdict = applyElementwiseArrayMutation(derived, plan, { length: beforeLength }, payload);
        if (!verdict.ok) return { kind: 'fail', issues: issuesOf(verdict) };
        // F4 detached 构造（仅 insert；O(k)，与 legacy 分支同款 + 同 issue 路径构造）
        let commit: PreparedCommit;
        let facts: BoundaryCommitFacts;
        if (mutation.op === 'array-insert') {
          const values = mutation.values!;
          const builtValues: unknown[] = [];
          for (let i = 0; i < values.length; i++) {
            // issue #486 K5：元素位两侧同步下钻（元素 union 由 buildUnion 值驱动）。
            const built = buildDetachedValue(
              derived,
              elementBuildSite({ node: resolvedBoundary, valueNode: plan.node }),
              values[i]!,
              [...mutation.path, mutation.index! + i],
            );
            if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
            builtValues.push(built.value);
          }
          commit = { kind: 'array-insert', target, index: mutation.index!, values: builtValues };
          facts = { kind: 'insert', target, index: mutation.index!, built: builtValues, beforeLength };
        } else {
          commit = { kind: 'array-delete', target, index: mutation.index!, count: mutation.count! };
          facts = { kind: 'delete-range', target, index: mutation.index!, count: mutation.count!, beforeLength };
        }
        // F5 收窄验证计划：仅安装事实核（无 proposedBoundary 可比对——ADR 0033 决策 3）
        return { kind: 'ok', commit, verify: { kind: 'install-facts', facts } };
      }
      // ── legacy 全量边界路径（union 数组目标 / 两树分歧；代码与 HEAD 逐字一致）──
      const walked = walk(boundaryNode, boundaryLive, [], resolve);
      if (walked.kind === 'issue') return walkResultIssues(walked.issue);
      const payload: BoundaryMutationPayload = mutation.op === 'array-insert'
        ? { op: 'array-insert', index: mutation.index!, values: mutation.values! }
        : { op: 'array-delete', index: mutation.index!, count: mutation.count! };
      const applied = applyMutationAtBoundary(derived, plan, walked.snapshot, payload);
      if (!applied.ok) return { kind: 'fail', issues: issuesOf(applied.result) };
      // 提交目标解析（union 位经换根导航以提取逻辑值消歧；数组操作目标必须为 array）
      // #482 R-7：union 位无匹配 / 无容许匹配 → 领域拒绝零写入（path = plan.prefix = 完整目标路径）
      const navigation = navOrReject(plan.prefix, () => navigateLive(boundaryLive as Y.Map<unknown>, boundaryNode, walked.snapshot, [], resolve));
      if (navigation.kind === 'fail') return { kind: 'fail', issues: navigation.issues };
      const resolvedTarget = navigation.value;
      const resolvedNode = resolve(resolvedTarget.node);
      if (resolvedNode.kind !== 'array') {
        throw new DerivedInvariantError('array mutation 目标结构节点非 array（两树分歧）');
      }
      const target = resolvedTarget.live as Y.Array<unknown>;
      const beforeLength = target.length;
      // issue #486 K5：元素构造位由 S6 proposed 边界值驱动（入口归一化在 relPath=[] 下仍按
      // 整个 proposed 数组选值合法成员 ⇒ 数组成员元素位）；导航结果仅用于 live 目标与
      // `resolvedNode.kind==='array'` E204 核（文案不变）。
      const elementSite = elementBuildSite(
        resolveBuildSite(derived, { node: boundaryNode, valueNode: plan.node }, [], applied.proposedBoundary),
      );
      let commit: PreparedCommit;
      let facts: BoundaryCommitFacts;
      if (mutation.op === 'array-insert') {
        const values = mutation.values!;
        const builtValues: unknown[] = [];
        for (let i = 0; i < values.length; i++) {
          const built = buildDetachedValue(derived, elementSite, values[i]!, [...mutation.path, mutation.index! + i]);
          if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
          builtValues.push(built.value);
        }
        commit = { kind: 'array-insert', target, index: mutation.index!, values: builtValues };
        facts = { kind: 'insert', target, index: mutation.index!, built: builtValues, beforeLength };
      } else {
        commit = { kind: 'array-delete', target, index: mutation.index!, count: mutation.count! };
        facts = { kind: 'delete-range', target, index: mutation.index!, count: mutation.count!, beforeLength };
      }
      return {
        kind: 'ok',
        commit,
        verify: {
          kind: 'boundary',
          input: {
            derived,
            structureNode: boundaryNode,
            boundaryLive,
            proposedBoundary: applied.proposedBoundary,
            facts,
          },
        },
      };
    }

    case 'union': {
      // R1：路径首次穿越 union 位 → 边界 = union 值；relPath 覆盖 union 内剩余段
      const boundaryNav = navigateHops(derived, doc, plan.prefix, resolve);
      if (boundaryNav.kind === 'issue') return { kind: 'fail', issues: [boundaryNav.issue] };
      const boundaryLive = boundaryNav.live;
      const boundaryNode = boundaryNav.node;
      const walked = walk(boundaryNode, boundaryLive, [], resolve);
      if (walked.kind === 'issue') return walkResultIssues(walked.issue);
      const boundaryLogical = walked.snapshot;
      const payload: BoundaryMutationPayload =
        mutation.op === 'set'
          ? { op: 'set', value: mutation.value }
          : mutation.op === 'delete'
            ? { op: 'delete' }
            : mutation.op === 'array-insert'
              ? { op: 'array-insert', index: mutation.index!, values: mutation.values! }
              : { op: 'array-delete', index: mutation.index!, count: mutation.count! };
      const applied = applyMutationAtBoundary(derived, plan, boundaryLogical, payload);
      if (!applied.ok) return { kind: 'fail', issues: issuesOf(applied.result) };
      // S7：换根导航取提交位（union 位经 resolveNode 以 boundaryLogical 等值消歧——
      // 算法与全量快照导航零改动，logical 输入 = 边界提取值对应下钻）
      let commit: PreparedCommit;
      let facts: BoundaryCommitFacts;
      const rootLive = boundaryLive as Y.Map<unknown>;
      if (mutation.op === 'array-insert' || mutation.op === 'array-delete') {
        const arrayNav = navOrReject(plan.prefix, () => navigateLive(rootLive, boundaryNode, boundaryLogical, plan.relPath, resolve));
        if (arrayNav.kind === 'fail') return { kind: 'fail', issues: arrayNav.issues };
        const resolvedTarget = arrayNav.value;
        const resolvedNode = resolve(resolvedTarget.node);
        if (resolvedNode.kind !== 'array') {
          throw new DerivedInvariantError('array mutation 目标结构节点非 array（两树分歧）');
        }
        const target = resolvedTarget.live as Y.Array<unknown>;
        const beforeLength = target.length;
        // issue #486 K5：元素构造位由构造位游走产出（relPath 上的 union 位逐个按 proposed
        // 子值选成员）；arrayNav 仅定位写入位 live Y.Array 与 E204 核。
        const elementSite = elementBuildSite(
          resolveBuildSite(derived, { node: boundaryNode, valueNode: plan.node }, plan.relPath, applied.proposedBoundary),
        );
        if (mutation.op === 'array-insert') {
          const values = mutation.values!;
          const builtValues: unknown[] = [];
          for (let i = 0; i < values.length; i++) {
            const built = buildDetachedValue(derived, elementSite, values[i]!, [...mutation.path, mutation.index! + i]);
            if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
            builtValues.push(built.value);
          }
          commit = { kind: 'array-insert', target, index: mutation.index!, values: builtValues };
          facts = { kind: 'insert', target, index: mutation.index!, built: builtValues, beforeLength };
        } else {
          commit = { kind: 'array-delete', target, index: mutation.index!, count: mutation.count! };
          facts = { kind: 'delete-range', target, index: mutation.index!, count: mutation.count!, beforeLength };
        }
      } else {
        const parentNav = navOrReject(plan.prefix, () => navigateLive(rootLive, boundaryNode, boundaryLogical, plan.relPath.slice(0, -1), resolve));
        if (parentNav.kind === 'fail') return { kind: 'fail', issues: parentNav.issues };
        const parentMap = parentNav.value.live as Y.Map<unknown>;
        const key = plan.relPath[plan.relPath.length - 1]!;
        if (mutation.op === 'delete') {
          commit = { kind: 'delete', parent: parentMap, key: key as string };
          facts = { kind: 'delete', parent: parentMap, key: key as string };
        } else {
          // issue #486 K6/D3(b)：set 终点只做写入位可容许性核（不读终点旧值、不做终点
          // 视角匹配——(F) E205 可达触发点封闭）；构造位独立产出（K5：按 proposed 边界值
          // 选值合法成员，D4 声明序；构造失败直接返回该 issue，不跨成员重试）。
          const targetNav = navOrReject(plan.prefix, () => navigateLiveForSet(rootLive, boundaryNode, boundaryLogical, plan.relPath, resolve));
          if (targetNav.kind === 'fail') return { kind: 'fail', issues: targetNav.issues };
          const site = resolveBuildSite(
            derived,
            { node: boundaryNode, valueNode: plan.node },
            plan.relPath,
            applied.proposedBoundary,
          );
          const built = buildDetachedValue(derived, site, mutation.value, mutation.path);
          if (built.kind === 'issue') return failIssue(built.issue.path, built.issue.message);
          commit = { kind: 'set', parent: parentMap, key: key as string, value: built.value };
          facts = { kind: 'set', parent: parentMap, key: key as string, installed: built.value };
        }
      }
      return {
        kind: 'ok',
        commit,
        verify: {
          kind: 'boundary',
          input: {
            derived,
            structureNode: boundaryNode,
            boundaryLive,
            proposedBoundary: applied.proposedBoundary,
            facts,
          },
        },
      };
    }
  }
}
