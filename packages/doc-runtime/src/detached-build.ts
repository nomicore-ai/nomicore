/**
 * @nomicore/doc-runtime — ② detached builder 收敛 seam（issue #88 设计 §3 / D2）。
 *
 * 自 materialize.ts 纯移动（issue #88 设计 §3.1，resolve.ts 先例纪律）：入口签名与结构
 * 树遍历保持原样——buildTopEntries / buildValue / mapEntries / copyJsonDomain +
 * 形状/域/issue/renderPath 辅助与内部遍历类型。移动使 materializeRoot
 * 与 replaceRootContent 及 ⑥ scratch 构造共享同一实现，杜绝复制漂移（AC-1 单源落点）。
 *
 * 导出面（R3 定稿，SA2 零裁量——设计 §3.1 写死；issue #486 追加 @internal 构造位面）：
 * - `buildTopEntries` —— 构造接缝（materialize/replace 的 ② 与 install-verify 的
 *   scratch 构造共用；签名不变）；
 * - `buildDetachedValue` —— mutation 局部 carrier 提交前的 detached 子树构造；第 2 参为
 *   `BuildSite`（结构节点 + 值节点双树配对，issue #486 K2/OQ-2）；
 * - `@internal BuildSite / rootBuildSite / resolveBuildSite / childBuildSite /
 *   elementBuildSite` —— issue #486 D1/D3 构造位面（S7 终段/元素/目标位节点由 S6
 *   proposed 边界值驱动，K5）：`rootBuildSite` 是包内唯一的 ROOT 别名守卫
 *   （builder 与 mutation prepareCommit 死分支共用）；`resolveBuildSite` 沿 relPath
 *   双树伴走（union 位按声明序首个值合法成员 = D4）；`childBuildSite`/`elementBuildSite`
 *   为 map/Record 单段与 array 元素位的 O(1) 下钻。全部不经 index.ts 公共入口导出；
 * - `@internal plainObjectOf / recordSlotOf / declaredFieldOf / makeIssue` —— 包内共享
 *   辅助（唯一消费方 = install-verify 的 productEqual/deepEqualValue/keysetOf 与
 *   materialize 留守 prepare 的载体/非空 issue；walk @internal 包内复用接缝先例——
 *   extract.ts:86-88，不经 index.ts 公共入口导出）；
 * - `@internal` 类型 `Path / Resolver / BuildIssue` —— 供 install-verify 的
 *   ScratchInstall/ProductComparison/productEqual 签名消费；
 * - 其余一切模块私有。
 *
 * issue #486（D1/D2/D3(a)）：detached 构造节点由 **S6 已算出的 proposed 边界值**决定，
 * 而非旧 live 视角 / 声明序首可构造成员——union 位取「声明序首个按值合法成员」
 * （值合法性 = vfsl validate 家族经 `derived.values`，公共 `applyMutationAtBoundary`
 * 合成边界 set 为唯一判据），无合法成员回落声明序首个可构造成员（D2 parity 锚：合法
 * 基线不可达）；判别式零读取（ADR-0003 §3）；选中成员构造失败直接返回该 issue，不跨
 * 成员重试（OQ-6）。可检测的两树分歧（值树缺 ROOT 别名 / 构造位 kind 对不齐 / union
 * 成员数不对齐 / 值 ref 缺名或环）→ `DerivedInvariantError` → 既有 E204 通道（手造
 * 派生物专属；#237 §7.3 L234 保留类）。
 */
import * as Y from 'yjs';
import type { DerivedSchema, StructureNode, ValueSchema } from '@nomicore/vfsl';
import { applyMutationAtBoundary } from '@nomicore/vfsl';
import { carrierOf } from './carrier.js';
import { makeRefResolver } from './resolve.js';
import { parseXmlToFragment } from './xml-parse.js';
import { DerivedInvariantError } from './fatal.js';

/** 构造域 issue（名义类型：与 MaterializeIssue/ReplaceIssue 结构同一——纯 TS 结构化
 * 兼容，无运行时转换；issue #88 设计 §3.1/§10）。 */
export type BuildIssue = {
  message: string;
  path: Array<string | number>; // 段数组：map/object/Record 用 string，Y.Array 用 number；[] 即 ROOT 自身
};

/** 遍历内部两结局（构造侧无软拒概念，D5）。 */
type BuildResult = { kind: 'value'; value: unknown } | { kind: 'issue'; issue: BuildIssue };
type EntriesResult = { kind: 'ok'; entries: Array<[string, unknown]> } | { kind: 'issue'; issue: BuildIssue };
/** @internal 包内共享类型（issue #88 设计 §3.1：install-verify 签名消费）。 */
export type Path = Array<string | number>;
/** @internal 包内共享类型（issue #88 设计 §3.1：install-verify 签名消费）。 */
export type Resolver = (node: StructureNode) => StructureNode;

/**
 * 构造位（@internal 包内；issue #486 K2/OQ-2）：结构节点 + 值节点双树配对。
 * 结构侧决定载体（Y.Map/Y.Array/plain/leaf/XML），值侧决定 union 成员的值合法性
 * （声明序首个按值合法成员 = D2 + D4）。两树由同一 IR 派生（索引/成员声明序对齐）。
 */
export type BuildSite = { node: StructureNode; valueNode: ValueSchema };

type MapStructureNode = Extract<StructureNode, { kind: 'map' }>;
type ArrayStructureNode = Extract<StructureNode, { kind: 'array' }>;
type UnionStructureNode = Extract<StructureNode, { kind: 'union' }>;
type ObjectValueSchema = Extract<ValueSchema, { kind: 'object' }>;
type ArrayValueSchema = Extract<ValueSchema, { kind: 'array' }>;
type UnionValueSchema = Extract<ValueSchema, { kind: 'union' }>;

/** 归一化后的构造位（root 解包 + ref 两侧解析 + optional 解包 + kind 对表通过）。
 *  顶层 `kind` 判别式 = 结构侧 kind（TS 控制流收窄 valueNode 用；不参与运行时消费）。 */
type NormalizedSite =
  | { kind: 'map'; node: MapStructureNode; valueNode: ObjectValueSchema }
  | { kind: 'array'; node: ArrayStructureNode; valueNode: ArrayValueSchema }
  | { kind: 'xml-fragment'; node: Extract<StructureNode, { kind: 'xml-fragment' }>; valueNode: Extract<ValueSchema, { kind: 'xml' }> }
  | {
    kind: 'leaf' | 'plain';
    node: Extract<StructureNode, { kind: 'leaf' }> | Extract<StructureNode, { kind: 'plain' }>;
    valueNode: ValueSchema;
  }
  | { kind: 'union'; node: UnionStructureNode; valueNode: UnionValueSchema };

type MapSite = Extract<NormalizedSite, { kind: 'map' }>;
type ArraySite = Extract<NormalizedSite, { kind: 'array' }>;
type UnionSite = Extract<NormalizedSite, { kind: 'union' }>;

type ValueResolver = (node: ValueSchema) => ValueSchema;

/**
 * ROOT 起点构造位（@internal；issue #486 K2）：包内**唯一**的 ROOT 别名守卫——
 * `buildTopEntries` 内部起线程与 `mutation.ts prepareCommit` 死分支共用，杜绝
 * `derived.values['ROOT']!` 非空断言散落。缺别名（手造派生物）→ `DerivedInvariantError`
 * → 既有 E204 通道（镜像 vfsl `descendValues`）。
 */
export function rootBuildSite(derived: DerivedSchema): BuildSite {
  if (derived.structure.kind !== 'root') {
    // 既有 non-root 防线：文案/通道逐字不变（buildTopEntries 侧 → E200）
    throw new Error('derived.structure 非 root（手造派生物）');
  }
  const valueNode = derived.values['ROOT'];
  if (valueNode === undefined) throw new DerivedInvariantError('值树缺少 ROOT 别名（手造派生物）');
  return { node: derived.structure.node, valueNode };
}

/** ② 顶层 detached 构造（⑥ scratch 与 prepare 共用；rev2 RD8）：D8 解析器 + rootEntries。
 * 环/缺名 throw → prepare 侧收编 E200；⑥ scratch 侧收编 E201 变体 D（触发类④）。
 * issue #486：内部经 `rootBuildSite` 起双树线程（签名不变 ⇒ 六个调用表达式逐字不变；
 * `materialize.ts`/`mutation.ts` 的允许注释/导航改动不改任一调用表达式）。 */
export function buildTopEntries(derived: DerivedSchema, snapshot: unknown):
  | { kind: 'ok'; entries: Array<[string, unknown]> }
  | { kind: 'issue'; issue: BuildIssue } {
  if (derived.structure.kind !== 'root') {
    // 对齐 extract/materialize B8 loud 边界（手造派生物）：prepare 侧 → E200；⑥ scratch 侧
    // → E201 变体 D（触发类④——real 侧已过，理论不可达，防御性收敛）
    throw new Error('derived.structure 非 root（手造派生物）');
  }
  const resolve = makeRefResolver(derived); // D8 共享解析器（环守卫先于 memo 命中）
  const top = rootEntries(derived, rootBuildSite(derived), snapshot, resolve, makeValueRefResolver(derived));
  if (top.kind === 'issue') return { kind: 'issue', issue: top.issue };
  return { kind: 'ok', entries: top.entries };
}

/**
 * ROOT 顶层特化（§4.3）：产物是 entries 而非 detached map——安装目标是 doc.getMap('ROOT')
 * 本身（ADR-0003），不能把 detached map「换上去」；detached 不可读（P2），entries 必须
 * 构造期随身携带，④ 直接消费。issue #486（OQ-4）：ROOT 自身为 union 时纳入 D2 同规——
 * 按 proposed 值取声明序首个值合法成员（`buildUnion` 同款 `pickUnionMember`）；无合法
 * 成员回落既有「全 map 形联合逐成员试验、首个成功胜」（D2 parity 回落，合法基线不可达）。
 * 非 map/union 成员 → throw → E200（R2-M1 定谳：ADR-0003「ROOT 必须 map 形」是派生物
 * 合法性约束，非 map 形成员只可能来自手造派生物——loud 收编，无跳过分支）。
 */
function rootEntries(
  derived: DerivedSchema,
  site: BuildSite,
  snap: unknown,
  resolve: Resolver,
  resolveValue: ValueResolver,
): EntriesResult {
  // 既有 ROOT 结构节点形态判定（R2-M1 定谳）先于双树对表：非 map/union（含手造
  // `structure.node` 为非结构节点形态的注入派生——SA7 δ）→ 裸 throw → 既有 E200 / E206
  // 通道，文案逐字不变（issue #486：值树对表只在结构形态合法后发生，绝不改变既有手造
  // 派生物的错误分级）。
  let structure = resolve(site.node);
  while (structure.kind === 'root') structure = resolve(structure.node);
  if (structure.kind !== 'map' && structure.kind !== 'union') {
    throw new Error('ROOT 结构节点非 map 形（手造派生物）');
  }
  const n = normalizeSite(derived, site, resolve, resolveValue);
  if (n.kind === 'map') return mapEntries(derived, n, snap, [], resolve, resolveValue);
  if (n.kind === 'union') {
    const i = pickUnionMember(derived, n.valueNode.members, snap);
    if (i !== undefined) return rootEntries(derived, memberSite(n, i), snap, resolve, resolveValue); // D2/D4
    let firstIssue: BuildIssue | undefined; // 声明序首真 issue（R2-M2）
    for (let j = 0; j < n.node.members.length; j++) { // 成员声明序（INV-8）；成员只允许 map/union 形——
      // 非 map/union 成员落入函数末尾 throw → E200（R2-M1 定谳：不跳过）；成员位缺席 =
      // 两树分歧 → `memberSite` 的 DerivedInvariantError 哨兵（不静默跳过，R2.5）
      const r = rootEntries(derived, memberSite(n, j), snap, resolve, resolveValue);
      if (r.kind === 'ok') return r; // 回落：首个成功成员胜（实证 T12：两种成员形状各自成功）
      if (firstIssue === undefined) firstIssue = r.issue;
    }
    return issue([], `联合 ROOT 无可构造成员（全 map 形联合的 ${n.node.members.length} 个成员均拒；首个失败：${firstIssue!.message}）`);
  }
  throw new Error('ROOT 结构节点非 map 形（手造派生物）'); // ADR-0003「ROOT 必须 map 形」→ E200
}

/**
 * 节点构造遍历（§4.3 全景表唯一分发点）：八 kinds 与 extract 对称。
 * map/array/xml-fragment 位有形状断言（D4）；leaf/plain 同支走 copyJsonDomain（D6）；
 * union 递归试验（issue #486：值驱动成员选择）；ref 经共享解析器（D8）。
 * 入口 `site` 为结构/值双节点（K2）：先 `normalizeSite`（root 解包 + ref 两侧解析 +
 * optional 解包 + kind 对表；两树分歧 → `DerivedInvariantError` → E204）。
 */
export function buildDetachedValue(
  derived: DerivedSchema,
  site: BuildSite,
  value: unknown,
  path: Path,
): BuildResult {
  return buildValue(derived, site, value, path, makeRefResolver(derived), makeValueRefResolver(derived));
}

function buildValue(
  derived: DerivedSchema,
  site: BuildSite,
  v: unknown,
  path: Path,
  resolve: Resolver,
  resolveValue: ValueResolver,
): BuildResult {
  const n = normalizeSite(derived, site, resolve, resolveValue);
  switch (n.kind) {
    case 'map': {
      const r = mapEntries(derived, n, v, path, resolve, resolveValue);
      if (r.kind === 'issue') return r;
      const ymap = new Y.Map<unknown>();
      for (const [key, value] of r.entries) ymap.set(key, value);
      return { kind: 'value', value: ymap };
    }
    case 'array': {
      if (!Array.isArray(v)) return shapeIssue(path, '数组', v);
      const items: unknown[] = [];
      for (let i = 0; i < v.length; i++) {
        const r = buildValue(derived, elementBuildSite(n), v[i], [...path, i], resolve, resolveValue); // i = number 段
        if (r.kind === 'issue') return r;
        items.push(r.value);
      }
      const yarr = new Y.Array<unknown>();
      yarr.insert(0, items); // 一次 insert 整装（P1）
      return { kind: 'value', value: yarr };
    }
    case 'xml-fragment': {
      if (typeof v !== 'string') return shapeIssue(path, 'XML 字符串', v);
      const parsed = parseXmlToFragment(v);
      if (!parsed.ok) return issue(path, `XML 解析失败（${renderPath(path)}）：${parsed.reason}`); // F8
      return { kind: 'value', value: parsed.fragment };
    }
    case 'leaf':
    case 'plain':
      return copyJsonDomain(v, path, ''); // 同支（D6：yjs 存储层同载体，往返域对称）
    case 'union':
      return buildUnion(derived, n, v, path, resolve, resolveValue);
  }
}

/**
 * union 构造试验（D5/§4.4）：issue #486 D2/D4——成员选择 = **声明序首个按值合法成员**
 * （值合法性 = vfsl validate 家族经 `derived.values`，与 S6 同一解释器 ⇒ parity 构造性
 * 成立）；构造尝试 = 完整递归构造（any-of + 声明序，INV-8）；选中成员构造失败 → 直接
 * 返回该 issue（OQ-6：不跨成员重试，否则复活「宽容构造选错载体」）。无按值合法成员 →
 * D2 parity 回落：声明序首个**可构造**成员胜（保旧 T12 语义；合法基线不可达——P1 锚），
 * 全拒 → 单 issue 附声明序首真 issue 摘要（R2-M2，对齐 extract walkUnion「首真 issue」
 * 纪律）。失败产物是可丢弃的 detached 垃圾（未集成任何 doc，GC 回收，INV-1 不受影响）。
 * 判别式零读取（死数据；ADR-0003 §3）。
 */
function buildUnion(
  derived: DerivedSchema,
  site: UnionSite,
  v: unknown,
  path: Path,
  resolve: Resolver,
  resolveValue: ValueResolver,
): BuildResult {
  const i = pickUnionMember(derived, site.valueNode.members, v); // D2/D4：声明序首个按值合法成员
  if (i !== undefined) return buildValue(derived, memberSite(site, i), v, path, resolve, resolveValue);
  let firstIssue: BuildIssue | undefined;
  for (let j = 0; j < site.node.members.length; j++) { // D2 parity 回落（合法基线不可达——P1 锚）
    // 成员位缺席 = 两树分歧 → `memberSite` 的 DerivedInvariantError 哨兵（不静默跳过，R2.5）
    const r = buildValue(derived, memberSite(site, j), v, path, resolve, resolveValue);
    if (r.kind === 'value') return r; // 首个构造成功者胜（回落分支保留 T12 语义）
    if (firstIssue === undefined) firstIssue = r.issue; // 丢弃的是其余成员的细节，首成员细节保留
  }
  return issue(path, `联合节点无可构造成员（${renderPath(path)}）：${site.node.members.length} 个成员的结构形状均不符（首个失败：${firstIssue!.message}）`); // F6
}

/**
 * map 节点键值收集（D9 核心）：按快照键迭代（Object.keys 枚举序，INV-8）——写侧若按声明
 * 字段迭代，快照中「声明外的键」会被静默丢弃（数据丢失伪降级）；封闭形快照键查不到声明
 * 字段 = 单 issue（F7，诚实快照不可达——可达向量 = 对抗 Proxy 双读发散 / 手造派生物）。
 * Record 形（单字段 '<key>'）：一切键都是动态键。undefined 值视同缺席（present 惯例）。
 * 值侧同名字段（optional 解包）或 '<key>' 槽同步下钻（K2）；值侧缺声明 = 可检测两树分歧
 * → `DerivedInvariantError` → E204（手造派生物专属，合法输入不可达）。
 */
function mapEntries(
  derived: DerivedSchema,
  site: MapSite,
  snap: unknown,
  path: Path,
  resolve: Resolver,
  resolveValue: ValueResolver,
): EntriesResult {
  const obj = plainObjectOf(snap); // D4 原型守卫：typeof object && 非 null && 非数组 && 原型为 Object.prototype/null
  if (obj === null) return shapeIssue(path, 'map 形普通对象', snap);
  const slot = recordSlotOf(site.node); // Record 形判定：fields 恰一且 name === '<key>'（与 extract.ts:100 同款约定）
  const entries: Array<[string, unknown]> = [];
  for (const key of Object.keys(obj)) { // 快照键枚举序（INV-8；与 validate §9.2 同一 JS 语义）
    const v = obj[key]; // own 数据属性遮蔽原型 accessor（实证 T10：own '__proto__' 键可经此读到）
    if (v === undefined) continue; // present 惯例：undefined 视同缺席（validate L158 同款）
    const childNode = slot !== undefined ? slot : declaredFieldOf(site.node, key);
    if (childNode === undefined) {
      return issue([...path, key], `快照含结构树未声明字段 "${key}"——拒绝静默丢键`); // F7
    }
    const childValue = valueChildOf(site.valueNode, key);
    if (childValue === undefined) {
      throw new DerivedInvariantError(`两树分歧: 构造位值树缺少声明字段（${key}）`);
    }
    const r = buildValue(derived, { node: childNode, valueNode: childValue }, v, [...path, key], resolve, resolveValue);
    if (r.kind === 'issue') return { kind: 'issue', issue: r.issue };
    entries.push([key, r.value]);
  }
  return { kind: 'ok', entries };
}

// —— issue #486 构造位面（K2/K5；@internal，全部不经 index.ts 导出）——

/** 值树 ref 解析（镜像 `makeRefResolver`：调用局部 memo + inFlight 环守卫先于 memo 命中；
 *  缺名/环仅手造派生物可达 → `DerivedInvariantError` → E204）。 */
function makeValueRefResolver(derived: DerivedSchema): ValueResolver {
  const memo = new Map<ValueSchema, ValueSchema>();
  return function resolve(node: ValueSchema): ValueSchema {
    const inFlight = new Set<string>();
    let cur = node;
    while (cur.kind === 'ref') {
      if (inFlight.has(cur.name)) throw new DerivedInvariantError(`值 ref 环（${cur.name}）`);
      const hit = memo.get(cur);
      if (hit !== undefined) {
        cur = hit;
        continue;
      }
      inFlight.add(cur.name);
      const next = derived.values[cur.name];
      if (next === undefined) throw new DerivedInvariantError(`值 ref 缺名（${cur.name}）`);
      memo.set(cur, next);
      cur = next;
    }
    return cur;
  };
}

/** 值侧字段查找（Record `<key>` 槽优先，否则按名；optional 解包）。 */
function valueChildOf(node: ObjectValueSchema, key: string): ValueSchema | undefined {
  const slot = node.fields.length === 1 && node.fields[0]?.name === '<key>' ? node.fields[0].value : undefined;
  const field = slot ?? node.fields.find((f) => f.name === key)?.value;
  if (field === undefined) return undefined;
  return field.kind === 'optional' ? field.value : field;
}

/**
 * 构造位归一化（issue #486 §7.3 规则 1-3）：结构侧 `root` 解包（含 ref 解析结果）→
 * 两侧 ref 解析 → 值侧 `optional` 解包 → kind 对表（允许对：`(map,object)`
 * `(array,array)` `(xml-fragment,xml)` `(leaf, scalar|enum|pattern|int|range|union)`
 * `(plain,array)` `(union,union)`；其它组合 = 可检测两树分歧 → `DerivedInvariantError`
 * → E204（手造派生物专属）。union 两侧成员数必须相等（`evaluate` 两侧同序 map 保证）。
 */
function normalizeSite(
  derived: DerivedSchema,
  site: BuildSite,
  resolve: Resolver,
  resolveValue: ValueResolver,
): NormalizedSite {
  let structure = resolve(site.node);
  while (structure.kind === 'root') structure = resolve(structure.node);
  let value = resolveValue(site.valueNode);
  while (value.kind === 'optional') value = resolveValue(value.value);
  switch (structure.kind) {
    case 'map':
      if (value.kind === 'object') return { kind: 'map', node: structure, valueNode: value };
      break;
    case 'array':
      if (value.kind === 'array') return { kind: 'array', node: structure, valueNode: value };
      break;
    case 'xml-fragment':
      if (value.kind === 'xml') return { kind: 'xml-fragment', node: structure, valueNode: value };
      break;
    case 'leaf':
    case 'plain':
      // 全标量/全字面量联合折叠（结构侧 leaf / 值侧 union|enum）与 YPlainArray（plain/array）。
      // `(plain, union)` 不在允许对表内（docblock/设计 §7.3 闭集）：union 折叠只归 leaf，
      // 该组合仅手造派生物可达 ⇒ 落入下方 DerivedInvariantError（不可达防御面不扩张）。
      if (
        value.kind === 'scalar' || value.kind === 'enum' || value.kind === 'pattern'
        || value.kind === 'int' || value.kind === 'range'
        || (structure.kind === 'leaf' && value.kind === 'union')
        || (structure.kind === 'plain' && value.kind === 'array')
      ) {
        return { kind: structure.kind, node: structure, valueNode: value };
      }
      break;
    case 'union':
      if (value.kind === 'union') {
        if (structure.members.length !== value.members.length) {
          throw new DerivedInvariantError('两树分歧: union 成员数不对齐');
        }
        return { kind: 'union', node: structure, valueNode: value };
      }
      break;
    case 'ref':
      break; // 上面已解析 → 防御
  }
  throw new DerivedInvariantError(`两树分歧: 构造位 kind 对不齐（结构 ${structure.kind} / 值 ${value.kind}）`);
}

/** union 归一化位 → 声明序成员构造位（越界 = 派生物缺陷信号）。 */
function memberSite(site: UnionSite, index: number): BuildSite {
  const member = site.node.members[index];
  const memberValue = site.valueNode.members[index];
  if (member === undefined || memberValue === undefined) {
    throw new DerivedInvariantError(`两树分歧: 构造位 union 成员索引越界（${index}）`);
  }
  return { node: member, valueNode: memberValue };
}

/** 值合法成员选择（D2/D4 唯一实现）：声明序首个 `valueLegal` 成员；无 ⇒ undefined。
 *  判别式零读取（只读 `members[i]`；vfsl 内部判别式缓存跳转不改任何输出）。 */
function pickUnionMember(derived: DerivedSchema, members: readonly ValueSchema[], v: unknown): number | undefined {
  for (let i = 0; i < members.length; i++) {
    const member = members[i];
    if (member !== undefined && valueLegal(derived, member, v)) return i;
  }
  return undefined;
}

/** 值合法性判据（§7.1 R-v）：公共 `applyMutationAtBoundary` 合成边界 set
 *  （`{prefix:[], relPath:[], node:<成员值节点>, kind:'union'}` + `undefined` base +
 *  `{op:'set', value}`）——relPath=[] 时 base 不被消费、`plan.kind` 不被消费 ⇒ 语义恰为
 *  成员值 schema 的 subtree 校验；与 S6 同一解释器 ⇒ parity 构造性成立。零新公共 API。 */
function valueLegal(derived: DerivedSchema, member: ValueSchema, v: unknown): boolean {
  return applyMutationAtBoundary(
    derived,
    { prefix: [], relPath: [], node: member, kind: 'union' },
    undefined,
    { op: 'set', value: v },
  ).ok;
}

/** 构造位经 union 归约：若归一化位为 union，按 `proposed` 取声明序首个值合法成员；
 *  walker 回落 = 声明序成员 0（D4 确定性；合法基线 P1 不可达，失败形态 = 下层构造位
 *  两树分歧 → `DerivedInvariantError` → E204）。嵌套 union 循环归约。 */
function resolveUnionSite(
  derived: DerivedSchema,
  site: BuildSite,
  proposed: unknown,
  resolve: Resolver,
  resolveValue: ValueResolver,
): NormalizedSite {
  let current = normalizeSite(derived, site, resolve, resolveValue);
  while (current.kind === 'union') {
    const i = pickUnionMember(derived, current.valueNode.members, proposed);
    current = normalizeSite(derived, memberSite(current, i ?? 0), resolve, resolveValue);
  }
  return current;
}

/**
 * S7b 构造位解析（@internal；issue #486 K5/§7.3）：从边界构造位沿 `relPath` 双树伴走，
 * 返回终点构造位 `BuildSite`。**入口先归一化**（含 `relPath=[]`）——起点为 union（或解
 * ref 后为 union）时即按 `proposed`（整个起点值）选成员（array-legacy 分支
 * `elementBuildSite(resolveBuildSite(…, [], proposed))` 依赖此得到数组成员位）；
 * 随后逐段下钻：map/Record 单段经 `childBuildSite`，array 元素经 `elementBuildSite`；
 * `proposed` 随段下钻（对象键 → own 属性；数组下标 → 安全整数），仅在 union 位被消费。
 * 构造节点由此**不再取自导航结果**（ADR-0007 #237 条款 4(iii)）。
 */
export function resolveBuildSite(
  derived: DerivedSchema,
  site: BuildSite,
  relPath: Path,
  proposed: unknown,
): BuildSite {
  const resolve = makeRefResolver(derived);
  const resolveValue = makeValueRefResolver(derived);
  let current: NormalizedSite = resolveUnionSite(derived, site, proposed, resolve, resolveValue);
  let value = proposed;
  for (const seg of relPath) {
    if (current.kind === 'map') {
      if (typeof seg !== 'string') throw new DerivedInvariantError('两树分歧: 构造位 map 下钻收到非 string 段');
      const child = childBuildSite(current, seg);
      const obj = plainObjectOf(value);
      value = obj !== null && Object.hasOwn(obj, seg) ? obj[seg] : undefined;
      current = resolveUnionSite(derived, child, value, resolve, resolveValue);
      continue;
    }
    if (current.kind === 'array') {
      if (typeof seg !== 'number' || !Number.isSafeInteger(seg) || seg < 0) {
        throw new DerivedInvariantError('两树分歧: 构造位 array 下钻收到非法段');
      }
      const child = elementBuildSite(current);
      value = Array.isArray(value) ? value[seg] : undefined;
      current = resolveUnionSite(derived, child, value, resolve, resolveValue);
      continue;
    }
    throw new DerivedInvariantError('两树分歧: 构造位下钻穿越不可下钻终态');
  }
  return current;
}

/** map/Record 单段构造位下钻（两侧同步；缺声明 = 可检测两树分歧 → E204）。 */
export function childBuildSite(site: BuildSite, key: string): BuildSite {
  if (site.node.kind !== 'map') throw new DerivedInvariantError('两树分歧: 构造位 map 下钻的结构节点非 map');
  if (site.valueNode.kind !== 'object') throw new DerivedInvariantError('两树分歧: 构造位 map 下钻的值节点非 object');
  const slot = recordSlotOf(site.node);
  const childNode = slot !== undefined ? slot : declaredFieldOf(site.node, key);
  const childValue = valueChildOf(site.valueNode, key);
  if (childNode === undefined || childValue === undefined) {
    throw new DerivedInvariantError(`两树分歧: 构造位 map 缺少声明字段（${key}）`);
  }
  return { node: childNode, valueNode: childValue };
}

/** array 元素位构造位下钻（两侧同步；非 array = 可检测两树分歧 → E204）。 */
export function elementBuildSite(site: BuildSite): BuildSite {
  if (site.node.kind !== 'array') throw new DerivedInvariantError('两树分歧: array 元素位的结构节点非 array');
  if (site.valueNode.kind !== 'array') throw new DerivedInvariantError('两树分歧: array 元素位的值节点非 array');
  return { node: site.node.element, valueNode: site.valueNode.element };
}

/**
 * JSON 域深拷贝（D6/§4.5，extract copyPlainValue 的输入向孪生）：六词同表（INV-9 落文）
 * bigint / non-finite number / undefined（数组元素）/ non-plain object / function / symbol
 * （+ 内嵌 Y 类型用载体词）——与 extract.ts:261-308 逐词对齐；全部可达（unknown 位实证：
 * Y.Map 实例 / bigint / function / NaN / Date / 数组内 undefined 均通过 ①）。一切容器
 * （数组/对象）重建新实例（INV-7：yjs set 按引用存储，A19——不拷贝即共享）。
 */
function copyJsonDomain(v: unknown, path: Path, loc: string): BuildResult {
  if (typeof v === 'number') { // number 拆支（对齐 extract R2.3）
    if (!Number.isFinite(v)) return domainIssue(path, loc, 'non-finite number'); // NaN/±Infinity 可达（§2.2）
    return { kind: 'value', value: v }; // 有限 number 直通
  }
  if (v === null || typeof v === 'string' || typeof v === 'boolean') {
    return { kind: 'value', value: v }; // JSON 标量直通（标量不可变，无引用隔离问题）
  }
  const c = carrierOf(v); // carrier.ts 粗判复用
  if (c !== null && c !== 'plain value') {
    return domainIssue(path, loc, c); // 内嵌 Y 类型：跨 doc 集成 live 引用会移动/劫持源类型，必须拒绝
  }
  if (typeof v === 'bigint') return domainIssue(path, loc, 'bigint');
  if (Array.isArray(v)) {
    const out: unknown[] = [];
    for (let i = 0; i < v.length; i++) {
      const el = v[i];
      if (el === undefined) return domainIssue(path, `${loc}[${i}]`, 'undefined');
      const r = copyJsonDomain(el, path, `${loc}[${i}]`);
      if (r.kind === 'issue') return r;
      out.push(r.value); // 新数组——INV-7 引用隔离
    }
    return { kind: 'value', value: out };
  }
  if (typeof v === 'object') { // 走到此处必非 Y 家族（粗判已滤）
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) {
      // 原型守卫（对齐 extract R2/#3 判例）：Date/RegExp/Map/Set/类实例 → 拒绝，禁静默投影 {}
      const ctorName = (proto as { constructor?: { name?: string } }).constructor?.name ?? 'unknown';
      return domainIssue(path, loc, 'non-plain object', `constructor: ${ctorName}`);
    }
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v)) {
      const val = (v as Record<string, unknown>)[k];
      if (val === undefined) continue; // present 惯例（与 mapEntries/validate 三方一致）
      const r = copyJsonDomain(val, path, `${loc}.${k}`);
      if (r.kind === 'issue') return r;
      // defineProperty 安全写入（对齐 extract putSnapshotKey/D13：own '__proto__' 键
      // 不落原型、不触发原型 setter）
      Object.defineProperty(out, k, { value: r.value, writable: true, enumerable: true, configurable: true });
    }
    return { kind: 'value', value: out };
  }
  // undefined（数组元素位已拦截；防 buildValue 直入防御）与 function/symbol 尾支
  if (v === undefined) return domainIssue(path, loc, 'undefined');
  return domainIssue(path, loc, typeof v === 'function' ? 'function' : 'symbol');
}

// —— 形状/域断言与 issue 构造（单点定义，SA3 防走样）——

/** D4 原型守卫：map 形普通对象（typeof object && 非 null && 非数组 && 原型为 Object.prototype 或 null）。
 * @internal 包内共享辅助（issue #88 设计 §3.1：唯一消费方 = install-verify 的
 * productEqual / deepEqualValue / keysetOf；walk @internal 接缝先例）。 */
export function plainObjectOf(v: unknown): Record<string, unknown> | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return null;
  return v as Record<string, unknown>;
}

/** Record 形判定：fields 恰一且 name === '<key>'（与 extract.ts:100 同款约定，两侧逐字相同）。
 * @internal 包内共享辅助（issue #88 设计 §3.1：唯一消费方 = install-verify 的 productEqual）。 */
export function recordSlotOf(node: Extract<StructureNode, { kind: 'map' }>): StructureNode | undefined {
  const first = node.fields[0];
  if (node.fields.length === 1 && first !== undefined && first.name === '<key>') return first.node;
  return undefined;
}

/** 封闭 map 形：查声明字段（字段声明序）。
 * @internal 包内共享辅助（issue #88 设计 §3.1：唯一消费方 = install-verify 的 productEqual）。 */
export function declaredFieldOf(node: Extract<StructureNode, { kind: 'map' }>, key: string): StructureNode | undefined {
  for (const f of node.fields) {
    if (f.name === key) return f.node;
  }
  return undefined;
}

/** issue 构造器（统一出口）：shapeIssue / domainIssue / makeIssue 全部收敛到此。 */
function issue(path: Path, message: string): { kind: 'issue'; issue: BuildIssue } {
  return { kind: 'issue', issue: makeIssue(path, message) };
}

/** issue 构造器（统一出口）：跨模块消费方 = materialize 留守 prepare 的载体 issue /
 * 非空 ROOT issue 两处（实源码 464/467）+ builder 内部 issue/shapeIssue/domainIssue
 * 同源（issue #88 设计 §3.1 R3 增补 / SA2 R2-A1）。@internal 包内共享。
 */
export function makeIssue(path: Path, message: string): BuildIssue {
  return { message, path };
}

/** 形状词（D4）：null / array / object / string / number / boolean / bigint / function /
 *  symbol；object 子类附（constructor: Date）式申报（对齐 extract D9② 申报词纪律）。
 *  词只进 message 文本，不进结构化字段。 */
function wordOf(v: unknown): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'object') {
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) {
      const ctorName = (proto as { constructor?: { name?: string } }).constructor?.name ?? 'unknown';
      return `object（constructor: ${ctorName}）`;
    }
    return 'object';
  }
  return typeof v; // string / number / boolean / bigint / function / symbol / undefined
}

/** F4 形状错位 issue（恒 issue 变体——可同时赋给 BuildResult 与 EntriesResult）。 */
function shapeIssue(path: Path, expected: string, v: unknown): { kind: 'issue'; issue: BuildIssue } {
  return issue(path, `快照形状错位（${renderPath(path)}）：期望 ${expected}，实际 ${wordOf(v)}`);
}

/** F5 纯值域违规 issue（六词同表；位置线进 message，path 锚定声明节点位——与 extract 同纪律）。 */
function domainIssue(path: Path, loc: string, word: string, extra?: string): { kind: 'issue'; issue: BuildIssue } {
  const at = loc === '' ? '' : `，内部位置 ${loc}`;
  const extraPart = extra === undefined ? '' : `（${extra}）`;
  return issue(path, `纯值域违规（${renderPath(path)}${at}）：期望 plain value（JSON 值域），实际 ${word}${extraPart}`);
}

/** path 渲染仅用于 message 文本（ADR-0007 禁的是 issue.path 的点号表示，不禁文本渲染）；
 *  与 extract.ts renderPath 同款实现思路。 */
function renderPath(path: Path): string {
  return path.length === 0 ? 'ROOT'
    : path.reduce<string>(
      (acc, seg) => (typeof seg === 'number' ? `${acc}[${seg}]` : `${acc}.${String(seg)}`),
      'ROOT',
    );
}
