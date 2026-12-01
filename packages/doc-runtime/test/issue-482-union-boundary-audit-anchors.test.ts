/**
 * issue #482 审计裁决锚（SA1 设计 §10.2 R-1…R-14 的回归锚；§13.2 A 表）——
 * mutation-local 边界快照消费面 + 换根导航加固（R-6 / R-7 / R-12 / R-13 / R-14）。
 *
 * 与 SA6 契约文件（`issue-482-union-extract-deep-merge-contract.test.ts`）分离以保全来源：
 * 契约文件锚定**提取投影**（union 键空间并集深合并）与下游可观察结果；本文件锚定
 * **审计裁决**逐项落地——边界重建 / 目标导航 / 写后核验三处消费面的可达输入与本票
 * 加固后的结局（成功写 / 领域拒绝零写入），以及 D13 并集写入纪律与非方案 C 的互斥保持。
 *
 * 覆盖（对照 SA1 设计 iteration 1 §13.2 A 表；共 14 个 `it`）：
 * - AR-1(a)(b)：`Record | 封闭对象` union map 位 set 新动态键（封闭成员在前 / Record 在前；
 *   live 已含动态键）→ 提取修复即修复（R-2）；
 * - AR-2：union 数组目标 legacy array-insert / array-delete 异形元素（R-3）；
 * - AR-3：`set([])` 全量重装含 union 数据（R-5，写后核验双侧并集对称）；
 * - AH-1：全可选兄弟成员同视角歧义 set / delete 另一成员 optional 字段（R-6 加固）；
 * - AH-2(a)：非法基线（键跨成员分布）delete → R-7 领域拒绝零写入（HEAD 侥幸 400；
 *   仅提取修复会新转化为 E204 fatal——不可分离）；随后整体 set 修复路径保持；
 * - AH-2(b)：缺必填非法基线 set 缺失必填字段 → R-6 命中声明该字段的成员（S6 已校验
 *   proposed 合法，缺必填由合法写修复）；
 * - AH-2(c)：合法基线、全部视角匹配成员在中间步为结构终态（YLeaf）→ R-14 领域拒绝
 *   （R-7 归类；文案只陈述导航事实、不含「非法」）；
 * - AH-3：`Record | 封闭对象` 封闭在前 + live 仅含封闭声明键（两成员同视角）→ R-6 命中
 *   Record 成员 `<key>` 槽（R-2 的导航半边）；
 * - AH-4：嵌套 union（ref→union 别名成员）→ R-12 `probeUnion` 非抛出探测（尾部成员可达）；
 * - AH-5(a)(b)：数值段步入 union 持有的数组（`set u.0.y` / 更深 `set u.0.a.y`）→ R-13
 *   `hint = 剩余路径`（不是「只取下一段」）；
 * - AD-13：并集写入一律 `putSnapshotKey`（D13）——own `__proto__` 键不丢、不劫持原型；
 * - AX-1：非 ADR-0003「联合方案 C」——并集快照仍由 `validateLogicalSnapshot` 按值裁决
 *   互斥（未知字段响亮拒绝），keep-root 同拒。
 *
 * 断言纪律：只消费公共接缝（`extractYjsSnapshot` / `replaceSchemaAndRoot` /
 * `applyValidatedMutation` / `readLogicalValueAtPath`）与 `@nomicore/vfsl` 既有编译 /
 * 校验面；不读源码、不做源码文本断言；导航失败必须经**领域结果**（`ok:false`）表达，
 * fatal/异常由 `applyMutationOrFail` 包装为明确的契约失败。
 */
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { compileSchemaEnvelope, validateLogicalSnapshot } from '@nomicore/vfsl';
import type { DerivedSchema, SchemaEnvelope } from '@nomicore/vfsl';
import {
  applyValidatedMutation,
  createInitialDocument,
  extractYjsSnapshot,
  readLogicalValueAtPath,
  replaceSchemaAndRoot,
} from '../src/index.js';
import type { MutationEnvelope, ReplaceResult } from '../src/index.js';

// ─────────────────────────────── fixtures ───────────────────────────────

interface Fixture {
  readonly envelope: SchemaEnvelope;
  readonly derived: DerivedSchema;
}

function compileFixture(id: string, text: string): Fixture {
  const c = compileSchemaEnvelope({ lang: 'vfsl', version: 1, id, text });
  if (!c.ok) throw new Error(`fixture 前置编译失败（${id}）：${JSON.stringify(c.issues)}`);
  return { envelope: c.envelope, derived: c.derived };
}

/** SA6 契约文件的 `CONTENT_TEXT` fixture（声明序：text → image → system → other）。 */
const CONTENT_TEXT = `type Enrichment =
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
`;

const CONTENT = compileFixture('issue482-anchor-content@1', CONTENT_TEXT);

/** R-2 / AH-3：`Record | 封闭对象` union map 位（两种成员声明序）。 */
const RECORD_UNION_CLOSED_FIRST = compileFixture(
  'issue482-anchor-record-closed-first@1',
  'type ROOT = { u: { a: string } | Record<string, string> };',
);
const RECORD_UNION_RECORD_FIRST = compileFixture(
  'issue482-anchor-record-record-first@1',
  'type ROOT = { u: Record<string, string> | { a: string } };',
);

/** R-3 / AR-2：union 数组目标（`{x}[]` 在前、真实成员 `{y}[]` 在后）。 */
const UNION_ARRAY_TARGET = compileFixture(
  'issue482-anchor-union-array-target@1',
  'type ROOT = { items: { x: number }[] | { y: number }[] };',
);

/** R-6 / AH-1：全可选兄弟成员（两种视角相同）。 */
const OPTIONAL_SIBLINGS = compileFixture(
  'issue482-anchor-optional-siblings@1',
  'type ROOT = { content: { kind: "a"; x?: string } | { kind: "b"; y?: string } };',
);

/** R-14 / AH-2(c)：全部视角匹配成员在中间步为结构终态（YLeaf）。 */
const LEAF_TERMINAL = compileFixture(
  'issue482-anchor-leaf-terminal@1',
  'type ROOT = { u: { a: YLeaf<unknown>; tag: "p" } | { a: YMap<{ q: number }>; tag: "q" } };',
);

/** R-12 / AH-4：嵌套 union（ref→union 别名成员）。 */
const NESTED_UNION_REF = compileFixture(
  'issue482-anchor-nested-union-ref@1',
  'type Inner = { kind: "a"; x?: string } | { kind: "b"; y?: string };\n'
  + 'type Content = Inner | { kind: "c"; z: string };\n'
  + 'type ROOT = { content: Content };',
);

/** R-13 / AH-5：数值段步入 union 持有的数组。 */
const UNION_ARRAY_OPTIONAL_FLAT = compileFixture(
  'issue482-anchor-union-array-flat@1',
  'type ROOT = { u: { x?: number }[] | { y?: number }[] };',
);
const UNION_ARRAY_OPTIONAL_DEEP = compileFixture(
  'issue482-anchor-union-array-deep@1',
  // SA2 iteration 1 N-2：同视角深路径（两成员视角皆 [{a:{}}]）——区分「hint = 全路径」与
  // 「只取下一段」的最小修；仅提取修复下仍 E204（首个匹配元素不声明 y），含 R-13 绿
  'type ROOT = { u: { a?: { x?: number } }[] | { a?: { y?: number } }[] };',
);

/** AD-13：D13 并集写入纪律（封闭成员在前；Record 动态键可达 `__proto__`）。 */
const PROTO_RECORD_UNION = compileFixture(
  'issue482-anchor-proto@1',
  'type ROOT = { u: { a: YLeaf<string> } | Record<string, YLeaf<string>> };',
);

const T0 = '2026-12-01T00:00:00.000Z';
const T1 = '2026-12-01T00:00:01.000Z';
const META = { docId: 'issue-482-anchor', createdAt: T0 } as const;

function documentWithRoot(fx: Fixture, root: unknown): Y.Doc {
  const r = createInitialDocument({ envelope: fx.envelope, derived: fx.derived, meta: META, root });
  if (!r.ok) throw new Error(`fixture 前置 createInitialDocument 失败：${JSON.stringify(r.issues)}`);
  return r.doc;
}

function documentWithContent(content: unknown): Y.Doc {
  return documentWithRoot(CONTENT, { messages: { m1: { seq: 1, content } } });
}

const OTHER_CONTENT: Record<string, unknown> = { kind: 'other', rawType: '1' };

// ─────────────────────────────── helpers ───────────────────────────────

function expectExtractOk(result: ReturnType<typeof extractYjsSnapshot>): unknown {
  expect(result.ok, `extract 应成功（issues: ${result.ok ? '' : JSON.stringify(result.issues)}）`).toBe(true);
  if (!result.ok) throw new Error('unreachable');
  return result.snapshot;
}

function stateBytes(doc: Y.Doc): number[] {
  return [...Y.encodeStateAsUpdate(doc)];
}

function countUpdates(doc: Y.Doc): { count: number } {
  const counter = { count: 0 };
  doc.on('update', () => {
    counter.count += 1;
  });
  return counter;
}

function mapAt(doc: Y.Doc, ...segments: readonly string[]): Y.Map<unknown> {
  let current: unknown = doc.getMap('ROOT');
  for (const seg of segments) current = (current as Y.Map<unknown>).get(seg);
  return current as Y.Map<unknown>;
}

function contentMapOf(doc: Y.Doc): Y.Map<unknown> {
  return mapAt(doc, 'messages', 'm1', 'content');
}

function uMapOf(doc: Y.Doc): Y.Map<unknown> {
  return mapAt(doc, 'u');
}

/** 领域结果调用：fatal/异常不得冒充领域决策——包装为明确的契约失败信息（204 / 400 语义）。 */
function applyMutationOrFail(derived: DerivedSchema, doc: Y.Doc, mutation: MutationEnvelope): ReturnType<typeof applyValidatedMutation> {
  try {
    return applyValidatedMutation(derived, doc, mutation);
  } catch (err) {
    const detail = err instanceof Error ? `${err.constructor.name}: ${err.message}` : String(err);
    throw new Error(`union 边界 mutation 不得以 fatal/异常替代领域结果（204/400 语义）：${detail}`);
  }
}

function keepRoot(doc: Y.Doc, fx: Fixture): ReplaceResult {
  return replaceSchemaAndRoot(doc, {
    envelope: fx.envelope,
    derived: fx.derived,
    root: { kind: 'keep-root' },
    schemaUpdatedAt: T1,
  });
}

// ───────────── AR-1：`Record | 封闭对象` union map 位 set 新动态键（R-2） ─────────────

describe('AR-1【R-2】Record|封闭 union map 位 set 新动态键（live 已含动态键 → 提取并集即修复）', () => {
  for (const [name, fx] of [
    ['封闭成员在前', RECORD_UNION_CLOSED_FIRST],
    ['Record 成员在前（反向对照）', RECORD_UNION_RECORD_FIRST],
  ] as const) {
    it(`${name}：set u.k1='y' → ok:true + 动态键集无损 + 恰 1 update`, () => {
      const doc = documentWithRoot(fx, { u: { a: 'x', k0: 'z' } });
      const updates = countUpdates(doc);
      const r = applyMutationOrFail(fx.derived, doc, { op: 'set', path: ['u', 'k1'], value: 'y' });
      expect(r).toEqual({ ok: true });
      expect(uMapOf(doc).toJSON()).toEqual({ a: 'x', k0: 'z', k1: 'y' });
      expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);
    });
  }
});

// ───────────── AR-2：union 数组目标 legacy array-insert / array-delete（R-3） ─────────────

describe('AR-2【R-3】union 数组目标 array-*：异形元素合法写不再 400 误拒', () => {
  it('array-insert 异形元素 {y:2} → ok:true；再 array-delete 首元素 → ok:true；终态 [{y:2}]', () => {
    const doc = documentWithRoot(UNION_ARRAY_TARGET, { items: [{ y: 1 }] });
    const insert = applyMutationOrFail(UNION_ARRAY_TARGET.derived, doc, {
      op: 'array-insert', path: ['items'], index: 1, values: [{ y: 2 }],
    });
    expect(insert).toEqual({ ok: true });
    expect((doc.getMap('ROOT').get('items') as Y.Array<unknown>).toJSON()).toEqual([{ y: 1 }, { y: 2 }]);
    const remove = applyMutationOrFail(UNION_ARRAY_TARGET.derived, doc, {
      op: 'array-delete', path: ['items'], index: 0, count: 1,
    });
    expect(remove).toEqual({ ok: true });
    expect((doc.getMap('ROOT').get('items') as Y.Array<unknown>).toJSON()).toEqual([{ y: 2 }]);
  });
});

// ───────────── AR-3：set([]) 全量重装含 union 数据（R-5，写后核验双侧并集对称） ─────────────

describe('AR-3【R-5】set([]) 全量重装含 union 数据（真实成员声明序在后）→ ok:true + 读回一致', () => {
  it('整体重装 {kind:"other",rawType:"2"} → ok:true（不抛 E201）+ 提取/读回均无损', () => {
    const doc = documentWithContent(OTHER_CONTENT);
    const next = { messages: { m1: { seq: 1, content: { kind: 'other', rawType: '2' } } } };
    const r = applyMutationOrFail(CONTENT.derived, doc, { op: 'set', path: [], value: next });
    expect(r).toEqual({ ok: true });
    expect(expectExtractOk(extractYjsSnapshot(CONTENT.derived, doc))).toEqual(next);
    const read = readLogicalValueAtPath(doc, ['messages', 'm1', 'content']);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.value).toEqual({ kind: 'other', rawType: '2' });
  });
});

// ───────────── AH-1 / AH-3：同视角多成员歧义 → R-6 剩余路径容许性偏好 ─────────────

describe('AH-1【R-6】全可选兄弟成员同视角：set / delete 另一成员 optional 字段', () => {
  it("seed {kind:'b'}，set content.y='v' → ok:true；再 delete content.y → ok:true；各恰 1 update", () => {
    const doc = documentWithRoot(OPTIONAL_SIBLINGS, { content: { kind: 'b' } });
    const updates = countUpdates(doc);
    expect(
      applyMutationOrFail(OPTIONAL_SIBLINGS.derived, doc, { op: 'set', path: ['content', 'y'], value: 'v' }),
    ).toEqual({ ok: true });
    expect(mapAt(doc, 'content').toJSON()).toEqual({ kind: 'b', y: 'v' });
    expect(updates.count, 'set 成功写恰一次 Yjs transaction').toBe(1);
    expect(
      applyMutationOrFail(OPTIONAL_SIBLINGS.derived, doc, { op: 'delete', path: ['content', 'y'] }),
    ).toEqual({ ok: true });
    expect(mapAt(doc, 'content').toJSON()).toEqual({ kind: 'b' });
    expect(updates.count, 'delete 成功写恰一次 Yjs transaction').toBe(2);
  });
});

describe('AH-3【R-6】Record|封闭 union map 位：live 仅含封闭声明键（两成员同视角）→ 命中 Record <key> 槽', () => {
  it("seed {u:{a:'x'}}（封闭成员在前），set u.k='y' → ok:true + {a:'x',k:'y'} + 恰 1 update", () => {
    const doc = documentWithRoot(RECORD_UNION_CLOSED_FIRST, { u: { a: 'x' } });
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(RECORD_UNION_CLOSED_FIRST.derived, doc, { op: 'set', path: ['u', 'k'], value: 'y' });
    expect(r).toEqual({ ok: true });
    expect(uMapOf(doc).toJSON()).toEqual({ a: 'x', k: 'y' });
    expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);
  });
});

// ───────────── AH-2(a)(b)(c)：R-7 / R-14 领域拒绝（零写入、事实文案） ─────────────

describe('AH-2(a)【R-7】非法基线（键跨成员分布）delete → 领域拒绝零写入；整体 set 修复路径保持', () => {
  it('delete content.text → ok:false（不抛）+ path=[...plan.prefix] + 零 update；随后整体 set → ok:true', () => {
    const doc = documentWithContent(OTHER_CONTENT);
    contentMapOf(doc).set('text', 'x'); // 带外/损坏存量：键跨成员分布（其它成员声明 text）
    const before = stateBytes(doc);
    const updates = countUpdates(doc);

    const r = applyMutationOrFail(CONTENT.derived, doc, { op: 'delete', path: ['messages', 'm1', 'content', 'text'] });
    expect(r.ok, '非法基线上的 union 导航失败必须走领域拒绝（400 语义），不得为 fatal').toBe(false);
    if (!r.ok) {
      expect(r.issues).toHaveLength(1);
      const issue = r.issues[0];
      expect(issue).toBeDefined();
      if (issue !== undefined) {
        expect(issue.path).toEqual(['messages', 'm1', 'content']); // = [...plan.prefix]
        expect(issue.message).toContain('换根导航未找到');
        expect(issue.message, '文案只陈述导航事实，不得断言基线非法（R15）').not.toContain('非法');
        expect(issue.code, 'R-7 拒绝无稳定码（普通领域拒绝）').toBeUndefined();
      }
    }
    expect(stateBytes(doc)).toEqual(before);
    expect(updates.count).toBe(0);

    // 修复路径保持：对该边界整体 set（kind=target，payload 驱动 buildUnion）
    expect(
      applyMutationOrFail(CONTENT.derived, doc, { op: 'set', path: ['messages', 'm1', 'content'], value: { kind: 'other', rawType: '1' } }),
    ).toEqual({ ok: true });
    expect(contentMapOf(doc).toJSON()).toEqual({ kind: 'other', rawType: '1' });
  });
});

describe('AH-2(b)【R-6】缺必填非法基线：set 缺失必填字段 → 命中声明该字段的成员（S6 已校验 proposed 合法）', () => {
  it("live {kind:'other'}（raw 删除 rawType），set content.rawType='2' → ok:true + 合法值落盘", () => {
    const doc = documentWithContent(OTHER_CONTENT);
    contentMapOf(doc).delete('rawType'); // 手造 live {kind:'other'}（缺必填 rawType，raw 注入）
    expect(contentMapOf(doc).toJSON()).toEqual({ kind: 'other' });
    const r = applyMutationOrFail(CONTENT.derived, doc, {
      op: 'set', path: ['messages', 'm1', 'content', 'rawType'], value: '2',
    });
    expect(r).toEqual({ ok: true });
    expect(contentMapOf(doc).toJSON()).toEqual({ kind: 'other', rawType: '2' });
  });
});

describe('AH-2(c)【R-14】合法基线、中间步结构终态（YLeaf）：导航拒绝 → 领域拒绝零写入（文案不断言非法）', () => {
  it('set u.a.q=2 → ok:false（不抛；HEAD 为「穿越不可下钻」E204）+ 0 update', () => {
    const doc = documentWithRoot(LEAF_TERMINAL, { u: { a: { q: 1 }, tag: 'p' } });
    expect(expectExtractOk(extractYjsSnapshot(LEAF_TERMINAL.derived, doc))).toEqual({
      u: { a: { q: 1 }, tag: 'p' },
    });
    const before = stateBytes(doc);
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(LEAF_TERMINAL.derived, doc, { op: 'set', path: ['u', 'a', 'q'], value: 2 });
    expect(r.ok, 'R-14：合法基线上的结构不可下钻必须为领域拒绝（非 fatal）').toBe(false);
    if (!r.ok) {
      const issue = r.issues[0];
      expect(issue).toBeDefined();
      if (issue !== undefined) {
        expect(issue.message).toContain('换根导航未找到');
        expect(issue.message, '文案只陈述导航事实（R15：合法基线不得被描述为非法）').not.toContain('非法');
        expect(issue.path).toEqual(['u']);
      }
    }
    expect(stateBytes(doc)).toEqual(before);
    expect(updates.count).toBe(0);
  });
});

// ───────────── AH-4：嵌套 union ref 成员（R-12 非抛出探测） ─────────────

describe('AH-4【R-12】嵌套 union（ref→union 别名成员）不再递归内提前抛出', () => {
  it("seed {kind:'c',z:'v'}，set content.z='w' → ok:true；对照 set content.x='q' → S6 按值拒绝（ok:false）", () => {
    const doc = documentWithRoot(NESTED_UNION_REF, { content: { kind: 'c', z: 'v' } });
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(NESTED_UNION_REF.derived, doc, { op: 'set', path: ['content', 'z'], value: 'w' });
    expect(r).toEqual({ ok: true });
    expect(mapAt(doc, 'content').toJSON()).toEqual({ kind: 'c', z: 'w' });
    expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);

    const control = applyMutationOrFail(NESTED_UNION_REF.derived, doc, { op: 'set', path: ['content', 'x'], value: 'q' });
    expect(control.ok, 'proposed 在全部成员下非法 → S6 领域拒绝（非导航 fatal）').toBe(false);
  });
});

// ───────────── AH-5：数值段步入 union 数组（R-13 hint = 剩余路径） ─────────────

describe('AH-5【R-13】数值段步入 union 持有的数组：hint = 剩余整条路径（不止下一段）', () => {
  it("(a) seed {u:[{}]}，set u.0.y=1 → ok:true + [{y:1}] + 恰 1 update", () => {
    const doc = documentWithRoot(UNION_ARRAY_OPTIONAL_FLAT, { u: [{}] });
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(UNION_ARRAY_OPTIONAL_FLAT.derived, doc, { op: 'set', path: ['u', 0, 'y'], value: 1 });
    expect(r).toEqual({ ok: true });
    expect((doc.getMap('ROOT').get('u') as Y.Array<unknown>).toJSON()).toEqual([{ y: 1 }]);
    expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);
  });

  it("(b) 同视角深路径消歧（SA2 N-2）：seed {u:[{a:{}}]}，set u.0.a.y=1 → ok:true + [{a:{y:1}}] + 恰 1 update", () => {
    const doc = documentWithRoot(UNION_ARRAY_OPTIONAL_DEEP, { u: [{ a: {} }] });
    // 两成员视角皆 [{a:{}}]：首个匹配元素不声明 y → 单段/仅提取修复下仍 E204；R-13 全路径 hint 选中声明 y 的成员
    expect(expectExtractOk(extractYjsSnapshot(UNION_ARRAY_OPTIONAL_DEEP.derived, doc))).toEqual({ u: [{ a: {} }] });
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(UNION_ARRAY_OPTIONAL_DEEP.derived, doc, { op: 'set', path: ['u', 0, 'a', 'y'], value: 1 });
    expect(r).toEqual({ ok: true });
    expect((doc.getMap('ROOT').get('u') as Y.Array<unknown>).toJSON()).toEqual([{ a: { y: 1 } }]);
    expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);
  });
});

// ───────────── AD-13：D13 并集写入纪律（own __proto__ 键） ─────────────

describe('AD-13【D13】并集写入一律 putSnapshotKey：own __proto__ 键不丢、不劫持快照原型', () => {
  it("Record 成员视角贡献 '__proto__' 动态键 → own 键集含之 + 原型仍 Object.prototype + JSON 往返一致", () => {
    const doc = new Y.Doc();
    const u = new Y.Map<unknown>();
    doc.getMap('ROOT').set('u', u);
    u.set('a', 'x');
    u.set('__proto__', 'p');
    const snapshot = expectExtractOk(extractYjsSnapshot(PROTO_RECORD_UNION.derived, doc)) as { u: Record<string, unknown> };
    expect(Object.keys(snapshot.u).sort()).toEqual(['__proto__', 'a']);
    expect(Object.getOwnPropertyDescriptor(snapshot.u, '__proto__')?.value).toBe('p');
    expect(Object.getPrototypeOf(snapshot.u)).toBe(Object.prototype);
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(JSON.parse('{"u":{"a":"x","__proto__":"p"}}'));
  });
});

// ───────────── AX-1：非方案 C——并集视角仍按值裁决互斥（未知字段响亮拒绝） ─────────────

describe('AX-1【非方案 C】并集快照不属任何成员时 validate / keep-root 仍响亮拒绝', () => {
  it("raw 注入 text 到 other 数据 → 快照 {kind,rawType,text}；validate ok:false（未知字段）+ keep-root ok:false", () => {
    const doc = documentWithContent(OTHER_CONTENT);
    contentMapOf(doc).set('text', 'x');
    const snapshot = expectExtractOk(extractYjsSnapshot(CONTENT.derived, doc));
    const content = (snapshot as { messages: { m1: { content: unknown } } }).messages.m1.content;
    expect(content).toEqual({ kind: 'other', rawType: '1', text: 'x' });

    const logical = validateLogicalSnapshot(CONTENT.derived, snapshot);
    expect(logical.ok, '并集快照若不属任何成员必须被 validate 按值拒绝（ADR-0003 any-of 不变）').toBe(false);
    if (!logical.ok) {
      expect(logical.issues.some((issue) => issue.message.includes('未知字段')), '拒绝理由必须是互斥裁决（未知字段）').toBe(true);
    }
    expect(keepRoot(doc, CONTENT).ok, 'keep-root 同一数据必须 400 零写入').toBe(false);
  });
});
