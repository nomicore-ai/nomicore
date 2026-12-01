/**
 * issue #486 A-6 维度 2 共享断言 helper —— 「成功面的载体拓扑符合按值合法成员」
 * （设计 §12.3；非测试入口——文件名不匹配 vitest include 的 `*.test.ts`，
 * `issue-436-array-fastpath-fixture.ts` 先例）。
 *
 * 只消费公共数据/seam：
 * - `DerivedSchema` 公共数据：`structure` / `aliases` / `values`（两侧树 + 别名表）；
 * - `@nomicore/vfsl` 公共 `applyMutationAtBoundary`（值合法性的唯一判据 —— 合成边界
 *   `{prefix:[], relPath:[], node:<成员值节点>, kind:'union'}` + `undefined` base +
 *   `{op:'set', value}`；语义 ≡ 成员值 schema 的 subtree 校验，与 S6 同一解释器）；
 * - `yjs` 公共 instanceof（载体族判定）。
 * **零 doc-runtime 内部 import、零 `discriminator` 读取、零 mock 被测对象、零源码
 * 字符串断言。**
 *
 * 双树伴走规则（与设计 §7.3 `BuildSite` 游走同口径）：
 * 1. 结构侧 `root` 先取 `.node`（两侧同步）；ref 两侧分别沿 `derived.aliases[name]` /
 *    `derived.values[name]` 解析（visited 集防手造环；合法派生物 E106 无环）；
 * 2. 值侧 `optional` 解包（`evaluate` 对可选字段产出 `{kind:'optional', value}`
 *    包装 —— 缺此解包会把首遇可选字段误报「两树分歧」，SA2 m1）；
 * 3. kind 对齐（仅接受 §7.3 允许对）：`(map,object)` `(array,array)`
 *    `(xml-fragment,xml)` `(leaf, scalar|enum|pattern|int|range|union)`
 *    `(plain,array)` `(union,union)`；全字面量联合折叠时结构侧 union / 值侧 enum
 *    单独收编（成员全为 leaf，载体族相同）；
 * 4. union：两侧成员数必须相等（`evaluate` 两侧同序 map 保证）；按声明序遍历成员，
 *    以 `valueLegal(valueMember_i, proposedSub)` 收集值合法成员；**P1（D2 parity）**：
 *    `legalCount > 0`（完整 proposed ROOT 校验通过 ⇒ 构造侧必有按值合法成员）——
 *    断言消息携带 D2 parity 语义与绝对路径；取声明序首个（D4）递归；
 * 5. map（含 Record）：live 必须 `Y.Map`；遍历 `live.keys()`，每个键必须由所选成员
 *    的封闭字段（按名）或 `<key>` 槽在结构侧与值侧**同时**声明；值侧字段先解包
 *    `optional`；缺席字段由 `live.keys()` 自然跳过；递归 `proposed[key]`；
 * 6. array：live 必须 `Y.Array`；长度须等于 proposed 长度；逐下标以 `element` 递归；
 * 7. xml-fragment：live 必须 `Y.XmlFragment`；
 * 8. leaf / plain：该位 live 的整个 JSON 子树不得含任何 `Y.AbstractType`；
 * 9. 失败消息一律带绝对路径 + 期望/实际载体族（红证据定位）。
 *
 * 适用范围：仅成功面（`{ok:true}`）+ 合法基线（A-6 `CASES` 成功分支与 issue #486
 * 契约文件的成功面）。失败面（0 update）不进入 helper。
 */
import { expect } from 'vitest';
import * as Y from 'yjs';
import { applyMutationAtBoundary } from '@nomicore/vfsl';
import type { DerivedSchema, StructureNode, ValueSchema } from '@nomicore/vfsl';

type AbsPath = Array<string | number>;

/** `path` 渲染（与 doc-runtime issue.path 同一点号表示；仅用于失败消息文本）。 */
function renderPath(path: AbsPath): string {
  return path.length === 0 ? 'ROOT'
    : path.reduce<string>(
      (acc, seg) => (typeof seg === 'number' ? `${acc}[${seg}]` : `${acc}.${String(seg)}`),
      'ROOT',
    );
}

/** 载体族名（失败消息用；null 不可达态按 `undefined/不可名状值` 报）。 */
function carrierFamilyOf(v: unknown): string {
  if (v instanceof Y.Map) return 'Y.Map';
  if (v instanceof Y.Array) return 'Y.Array';
  if (v instanceof Y.XmlFragment) return 'Y.XmlFragment';
  if (v instanceof Y.Text) return 'Y.Text';
  if (v instanceof Y.AbstractType) return 'Y.AbstractType（第五类变体）';
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'plain array';
  if (typeof v === 'object') return 'plain object';
  return `plain ${typeof v}`;
}

/** JSON 子树深扫首个 `Y.AbstractType`（leaf/plain 位 plain 性判定）。 */
function firstYCarrier(v: unknown, seen: Set<object>): Y.AbstractType<unknown> | null {
  if (v instanceof Y.AbstractType) return v;
  if (typeof v !== 'object' || v === null) return null;
  if (seen.has(v)) return null; // 防御：非法环（合法 JSON 值无环）
  seen.add(v);
  if (Array.isArray(v)) {
    for (const el of v) {
      const hit = firstYCarrier(el, seen);
      if (hit !== null) return hit;
    }
    return null;
  }
  const obj = v as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    const hit = firstYCarrier(obj[key], seen);
    if (hit !== null) return hit;
  }
  return null;
}

/** 值合法性判据（设计 §7.1 R-v / §12.3）：成员值 schema 的 subtree 校验。 */
function valueLegal(derived: DerivedSchema, member: ValueSchema, proposed: unknown): boolean {
  return applyMutationAtBoundary(
    derived,
    { prefix: [], relPath: [], node: member, kind: 'union' },
    undefined,
    { op: 'set', value: proposed },
  ).ok;
}

function resolveStructureNode(derived: DerivedSchema, node: StructureNode, path: AbsPath): StructureNode {
  let current = node;
  const visited = new Set<string>();
  while (current.kind === 'ref') {
    if (visited.has(current.name)) {
      expect.fail(`${renderPath(path)}：结构侧 ref 环（${current.name}）——派生物缺陷，双树伴走不可继续`);
    }
    visited.add(current.name);
    const target = derived.aliases[current.name];
    if (target === undefined) {
      expect.fail(`${renderPath(path)}：结构侧 ref 缺名（${current.name}）——派生物缺陷，双树伴走不可继续`);
    }
    current = target;
  }
  return current;
}

function resolveValueSchema(derived: DerivedSchema, node: ValueSchema, path: AbsPath): ValueSchema {
  let current = node;
  const visited = new Set<string>();
  while (current.kind === 'ref') {
    if (visited.has(current.name)) {
      expect.fail(`${renderPath(path)}：值侧 ref 环（${current.name}）——派生物缺陷，双树伴走不可继续`);
    }
    visited.add(current.name);
    const target = derived.values[current.name];
    if (target === undefined) {
      expect.fail(`${renderPath(path)}：值侧 ref 缺名（${current.name}）——派生物缺陷，双树伴走不可继续`);
    }
    current = target;
  }
  return current;
}

/** 值侧 `optional` 解包（仅对象字段位出现；SA2 m1 —— 缺此即首遇可选字段误报两树分歧）。 */
function unwrapOptional(node: ValueSchema): ValueSchema {
  return node.kind === 'optional' ? node.value : node;
}

/** 结构 map 位：Record `<key>` 槽优先，否则按名查声明字段。 */
function structureChildOf(node: Extract<StructureNode, { kind: 'map' }>, key: string): StructureNode | undefined {
  const slot = node.fields.length === 1 && node.fields[0]?.name === '<key>' ? node.fields[0].node : undefined;
  return slot ?? node.fields.find((field) => field.name === key)?.node;
}

/** 值对象位：Record `<key>` 槽优先，否则按名查声明字段（返回已解包 optional 的值 schema）。 */
function valueChildOf(node: Extract<ValueSchema, { kind: 'object' }>, key: string): ValueSchema | undefined {
  const slot = node.fields.length === 1 && node.fields[0]?.name === '<key>' ? node.fields[0].value : undefined;
  const field = slot ?? node.fields.find((f) => f.name === key)?.value;
  return field === undefined ? undefined : unwrapOptional(field);
}

const LEAF_VALUE_KINDS: ReadonlySet<ValueSchema['kind']> = new Set([
  'scalar', 'enum', 'pattern', 'int', 'range', 'union',
]);

/** kind 对齐（§7.3 允许对；其它组合 = 派生物两树分歧信号 → helper 直接失败）。 */
function assertKindPair(structure: StructureNode, value: ValueSchema, path: AbsPath): void {
  const aligned
    = (structure.kind === 'map' && value.kind === 'object')
    || (structure.kind === 'array' && value.kind === 'array')
    || (structure.kind === 'xml-fragment' && value.kind === 'xml')
    || (structure.kind === 'leaf' && LEAF_VALUE_KINDS.has(value.kind))
    || (structure.kind === 'plain' && value.kind === 'array')
    || (structure.kind === 'union' && (value.kind === 'union' || value.kind === 'enum'));
  if (!aligned) {
    expect.fail(`两树分歧 @${renderPath(path)}（结构 ${structure.kind} / 值 ${value.kind}）——载体拓扑断言无法定位所选成员`);
  }
}

function walkSite(
  derived: DerivedSchema,
  structureNode: StructureNode,
  valueNode: ValueSchema,
  live: unknown,
  proposed: unknown,
  path: AbsPath,
): void {
  let structure = structureNode;
  while (structure.kind === 'root') structure = structure.node; // 结构侧 root → .node（手造嵌套 root 专属）
  structure = resolveStructureNode(derived, structure, path);
  const value = unwrapOptional(resolveValueSchema(derived, valueNode, path));
  assertKindPair(structure, value, path);

  if (structure.kind === 'union') {
    // 全字面量联合折叠：结构侧 union / 值侧 enum —— 值合法后取声明序首成员（成员全 leaf）。
    if (value.kind === 'enum') {
      expect(
        valueLegal(derived, value, proposed),
        `${renderPath(path)}：值不合法（全字面量联合折叠位）`,
      ).toBe(true);
      const first = structure.members[0];
      if (first === undefined) expect.fail(`${renderPath(path)}：结构侧 union 无成员——派生物缺陷`);
      walkSite(derived, first, value, live, proposed, path);
      return;
    }
    if (value.kind !== 'union') {
      expect.fail(`两树分歧 @${renderPath(path)}（结构 union / 值 ${value.kind}）——载体拓扑断言无法定位所选成员`);
    }
    if (structure.members.length !== value.members.length) {
      expect.fail(
        `两树分歧 @${renderPath(path)}：union 成员数不对齐（结构 ${structure.members.length} / 值 ${value.members.length}）`,
      );
    }
    const legal: number[] = [];
    for (let i = 0; i < value.members.length; i++) {
      const member = value.members[i];
      if (member !== undefined && valueLegal(derived, member, proposed)) legal.push(i);
    }
    expect(
      legal.length,
      `D2 parity（完整 proposed 校验通过 ⇒ 构造侧必有按值合法成员）@${renderPath(path)}`,
    ).toBeGreaterThan(0);
    const chosen = legal[0]!; // D4：声明序首个值合法成员
    const structureMember = structure.members[chosen];
    const valueMember = value.members[chosen];
    if (structureMember === undefined || valueMember === undefined) {
      expect.fail(`两树分歧 @${renderPath(path)}：声明序索引 ${chosen} 越界`);
    }
    walkSite(derived, structureMember, valueMember, live, proposed, path);
    return;
  }

  if (structure.kind === 'map') {
    if (!(live instanceof Y.Map)) {
      expect.fail(`${renderPath(path)}：期望 Y.Map，实际 ${carrierFamilyOf(live)}`);
    }
    if (typeof proposed !== 'object' || proposed === null || Array.isArray(proposed)) {
      expect.fail(`${renderPath(path)}：proposed 期望 map 形普通对象，实际 ${carrierFamilyOf(proposed)}`);
    }
    if (value.kind !== 'object') {
      expect.fail(`两树分歧 @${renderPath(path)}（结构 map / 值 ${value.kind}）`);
    }
    const proposedObj = proposed as Record<string, unknown>;
    for (const key of live.keys()) {
      const childStructure = structureChildOf(structure, key);
      const childValue = valueChildOf(value, key);
      expect(
        childStructure !== undefined && childValue !== undefined,
        `${renderPath([...path, key])} 未由值合法成员声明（结构侧 ${childStructure === undefined ? '缺失' : '有声明'} / 值侧 ${childValue === undefined ? '缺失' : '有声明'}）`,
      ).toBe(true);
      if (childStructure === undefined || childValue === undefined) return; // unreachable（expect 已失败）
      const childLive = live.get(key);
      if (childLive === undefined) continue; // present 惯例：undefined 视同缺席（合法基线不可达；仅跳过本键，不中断整条 walk）
      walkSite(derived, childStructure, childValue, childLive, proposedObj[key], [...path, key]);
    }
    return;
  }

  if (structure.kind === 'array') {
    if (!(live instanceof Y.Array)) {
      expect.fail(`${renderPath(path)}：期望 Y.Array，实际 ${carrierFamilyOf(live)}`);
    }
    if (!Array.isArray(proposed)) {
      expect.fail(`${renderPath(path)}：proposed 期望数组，实际 ${carrierFamilyOf(proposed)}`);
    }
    expect(live.length, `${renderPath(path)}：Y.Array 长度必须等于 proposed 数组长度`).toBe(proposed.length);
    for (let i = 0; i < proposed.length; i++) {
      walkSite(derived, structure.element, value.kind === 'array' ? value.element : value, live.get(i), proposed[i], [...path, i]);
    }
    return;
  }

  if (structure.kind === 'xml-fragment') {
    if (!(live instanceof Y.XmlFragment)) {
      expect.fail(`${renderPath(path)}：期望 Y.XmlFragment，实际 ${carrierFamilyOf(live)}`);
    }
    return;
  }

  // leaf / plain：JSON 子树不得含任何 Y 载体（plain value 语义）。
  const yCarrier = firstYCarrier(live, new Set());
  expect(
    yCarrier === null,
    `${renderPath(path)}：期望 plain value（JSON 子树不得含 Y 载体），实际含 ${carrierFamilyOf(yCarrier)}`,
  ).toBe(true);
}

/**
 * A-6 维度 2：断言「写后 live 载体拓扑符合按值合法成员」（整 ROOT；设计 §12.3 / OQ-14）。
 * 仅用于成功面（`{ok:true}`）+ 合法基线；失败面（0 update）不进入本 helper。
 * `derived` = 用例 fixture 派生物，`doc` = 写后 live doc，`proposed` = 完整 proposed ROOT。
 */
export function expectCarrierTopology(derived: DerivedSchema, doc: Y.Doc, proposed: unknown): void {
  const rootValue = derived.values['ROOT'];
  if (rootValue === undefined) {
    expect.fail('derived.values 缺少 ROOT 别名——派生物缺陷，载体拓扑断言无法起始');
  }
  walkSite(derived, derived.structure, rootValue, doc.getMap('ROOT'), proposed, []);
}
