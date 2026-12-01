/**
 * issue #486 SA6 验收契约（可执行规格）：doc-runtime union 穿越路径的 detached 构造节点
 * 必须由 **S6 已算出的 proposed 边界值**（payload）驱动，而不是由旧 live 视角 / 声明序
 * 首可构造成员决定。
 *
 * 编号承接 `wiki/raw/task_issue-486_sa6_contract.md` §12.2（K1–K14 / N1–N5 / G1–G3 /
 * P2）与 `wiki/raw/task_issue-486_design.md` §12.2–§12.3：
 * - K = 故障/能力面（修复后必须成功且载体拓扑符合按值合法成员）；HEAD 红证据 =
 *   F7 误拒 / E205 / 错误载体（plain↔Y.Map）；
 * - N = 负控（修复不得变成过度接受）；
 * - G = 绿锁（当前已绿、修复后不得回归）；
 * - P2 = 失败面不到达构造回落（值域 issue + path 指向 payload + 0 update；不以 mock
 *   强行进入回落分支）。
 *
 * 断言纪律（#486 AC9 / SA6 §12.1）：只用外部行为断言——`applyValidatedMutation` 返回值、
 * read-back（`extractYjsSnapshot` / `Y.Map.get` / `instanceof`）、update 计数、
 * `Y.encodeStateAsUpdate` 字节等价；零源码 grep/字符串形状断言（issue message `toContain`
 * 仅用于领域拒绝分类锚）、零 mock 被测对象、零 `skip`/`only`/`todo`/`it.fails`、零 env
 * override / fallback。成功面统一断言：`{ok:true}` + 恰 1 update + read-back ≡ proposed +
 * 维度 2 载体拓扑（`expectCarrierTopology`，整 ROOT 双树伴走 + P1 D2 parity）；契约 §12.2
 * 通用前置：每案显式传入 proposed 并断言 `validateLogicalSnapshot(proposed)` = 该案 oracle
 * 期望（成功案 true；N1/N4/N5 值域拒绝类 false，SA10-m1）。
 */
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import type { DerivedSchema } from '@nomicore/vfsl';
import { evaluate, parseVfsl, validateLogicalSnapshot } from '@nomicore/vfsl';
import type { ApplyValidatedMutationResult, MutationEnvelope, MutationIssue } from '../src/index.js';
import { applyValidatedMutation, extractYjsSnapshot, materializeRoot } from '../src/index.js';
import { expectCarrierTopology } from './issue-486-carrier-topology-helper.js';

// ─────────────────────────────── fixture（设计 §12.2 固定文本；声明序固定、OQ-10） ───────────────────────────────

/** (A) 同键异载体 union：成员 b（v: YMap）声明序在前、成员 a（v: string）在后。 */
const TEXT_A = `type Content = { kind: "b"; v?: YMap<{ q: number }> } | { kind: "a"; v?: string };
type ROOT = { content: Content };`;

/** (B) ROOT 自身为 union + 成员内嵌同键异载体 Content union。 */
const TEXT_B = `type Content = { kind: "x"; v: string } | { kind: "y"; v: YMap<{ q: number }> };
type ROOT = { a: { inner: Content } } | { b: number };`;

/** (C) 三成员同键异载体 union：首成员只声明 w，值合法成员 = 第三（v: YMap）。 */
const TEXT_C = `type M = { kind: "b"; w?: number } | { kind: "b"; v?: string } | { kind: "b"; v?: YMap<{ q: number }> };
type ROOT = { content: M };`;

/** (C1′) 两成员同键异载体 union（预存在 R-11 家族，OQ-15）。 */
const TEXT_C2 = `type M = { kind: "b"; v?: string } | { kind: "b"; v?: YMap<{ q: number }> };
type ROOT = { content: M };`;

/** (D) union 数组目标：{x?}[] 声明序在前、值合法成员 {y?}[] 在后。 */
const TEXT_D = `type ROOT = { items: { x?: number }[] | { y?: number }[] };`;

/** (E1)/(E2) 同键异载体 Content union。 */
const TEXT_E = `type Content = { kind: "x"; v: string } | { kind: "y"; v: YMap<{ q: number }> };
type ROOT = { content: Content };`;

/** (E3/OQ-4) ROOT 自身为 union → `rootEntries` 路径。 */
const TEXT_E3 = `type ROOT = { content: { kind: "x"; v: string } } | { content: { kind: "y"; v: YMap<{ q: number }> } };`;

/** (F/F-bypass/G3) #483 契约 fixture（与既有 A-6 `TEXT_482_CONTENT` 逐字一致）。 */
const TEXT_482_CONTENT = `type Enrichment =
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

/** D4 tie-break：声明序首个值合法成员 = 索引 1 的 `v?: unknown`（plain）。 */
const TEXT_D4A = `type U = { kind: "a"; v?: YMap<{ q: number }> } | { kind: "b"; v?: unknown } | { kind: "b"; v?: YMap<{ q: number }> };
type ROOT = { u: U };`;

/** D4 tie-break：声明序首个值合法成员 = 索引 1 的 `v?: YMap`。 */
const TEXT_D4B = `type U = { kind: "a"; v?: string } | { kind: "b"; v?: YMap<{ q: number }> } | { kind: "b"; v?: unknown };
type ROOT = { u: U };`;

/** (OQ-5/K14) 父位 union：导航视角成员 EnrichmentA 缺 `tag`、值合法成员为 EnrichmentB。 */
const TEXT_OQ5 = `type EnrichmentA = { status: "done"; at: number };
type EnrichmentB = { status: "done"; at: number; tag: string };
type Content = { kind: "image"; mediaId: string; enrichment?: EnrichmentA } | { kind: "image"; mediaId: string; enrichment?: EnrichmentB };
type ROOT = { content: Content };`;

/** #483 content fixture 的合法 ROOT seed 包装。 */
function root482Content(content: unknown): unknown {
  return { messages: { m1: { seq: 1, content } } };
}

// ─────────────────────────────── 通用夹具/断言 ───────────────────────────────

function derivedOf(text: string): DerivedSchema {
  const parsed = parseVfsl(text);
  if (!parsed.ok) throw new Error(`前置 parseVfsl 失败（fixture 缺陷）：${JSON.stringify(parsed.issues)}`);
  const evaluated = evaluate(parsed.module);
  if (!evaluated.ok) throw new Error(`前置 evaluate 失败（fixture 缺陷）：${JSON.stringify(evaluated.issues)}`);
  return evaluated.derived;
}

function docOf(derived: DerivedSchema, seed: unknown): Y.Doc {
  const doc = new Y.Doc();
  const m = materializeRoot(derived, seed, doc);
  if (!m.ok) throw new Error(`前置 materializeRoot 失败（fixture 缺陷）：${JSON.stringify(m.issues).slice(0, 400)}`);
  return doc;
}

function fixtureOf(text: string, seed: unknown): { derived: DerivedSchema; doc: Y.Doc } {
  const derived = derivedOf(text);
  return { derived, doc: docOf(derived, seed) };
}

/** phase-1 前置条件断言：mutation 前 committed 文档合法（carrier topology + logical values）。 */
function expectValidBaseline(derived: DerivedSchema, doc: Y.Doc): void {
  const ex = extractYjsSnapshot(derived, doc);
  expect(ex.ok, `前置条件：carrier topology 合法（extract 失败: ${JSON.stringify(ex.ok ? '' : ex.issues).slice(0, 200)}）`).toBe(true);
  if (!ex.ok) return;
  const v = validateLogicalSnapshot(derived, ex.snapshot);
  expect(v.ok, '前置条件：logical values 符合 active schema').toBe(true);
}

function stateBytes(doc: Y.Doc): number[] {
  return [...Y.encodeStateAsUpdate(doc)];
}

function eventsOf(doc: Y.Doc): { count: number; bytes: number[] } {
  const e = { count: 0, bytes: [] as number[] };
  doc.on('update', (u: Uint8Array) => {
    e.count += 1;
    e.bytes.push(u.byteLength);
  });
  return e;
}

function rootOf(doc: Y.Doc): Y.Map<unknown> {
  return doc.getMap('ROOT');
}

/** 契约 §12.2 通用前置（SA10-m1）：`validateLogicalSnapshot(proposed)` 必须等于该案 oracle 期望。
 *  `proposed` = 该 mutation 完成后的完整 ROOT logical snapshot（成功案 oracle=true；N1/N4/N5
 *  的值域拒绝类失败案 oracle=false）。逐案显式传入，不得以「核心行为已绿」省略。 */
function expectProposedOracle(derived: DerivedSchema, proposed: unknown, expectedOk: boolean): void {
  const v = validateLogicalSnapshot(derived, proposed);
  expect(
    v.ok,
    `proposed 全量 oracle 期望 ${expectedOk}；实际 ${v.ok}`
      + `（issues=${v.ok ? '[]' : JSON.stringify(v.issues).slice(0, 300)}）`,
  ).toBe(expectedOk);
}

/** 成功面统一断言：`{ok:true}` + 恰 1 update + read-back ≡ proposed + 载体拓扑（维度 2）。 */
function applyAndExpectSuccess(
  derived: DerivedSchema,
  doc: Y.Doc,
  mutation: MutationEnvelope,
  proposed: unknown,
): { result: ApplyValidatedMutationResult; events: { count: number; bytes: number[] } } {
  expectValidBaseline(derived, doc);
  expectProposedOracle(derived, proposed, true);
  const ev = eventsOf(doc);
  const r = applyValidatedMutation(derived, doc, mutation);
  expect(r.ok, r.ok ? '' : `合法写必须成功（期望 ok:true）；实际 issues=${JSON.stringify(r.issues)}`).toBe(true);
  if (!r.ok) return { result: r, events: ev };
  expect(ev.count, '成功写恰 1 次 Yjs update 事件（单事务）').toBe(1);
  const after = extractYjsSnapshot(derived, doc);
  expect(after.ok, '写后提取必须成功').toBe(true);
  if (after.ok) expect(after.snapshot, 'read-back 必须深等于 proposed').toEqual(proposed);
  expectCarrierTopology(derived, doc, proposed);
  return { result: r, events: ev };
}

/** 失败面统一断言：`{ok:false}` + 0 update + 状态字节不变（失败判定先于任何 live 写）。
 *  `proposed`/`expectedOracleOk` 为契约 §12.2 的逐案全量 oracle 前置（SA10-m1）——值域拒绝类
 *  失败案的 proposed 本身必须 oracle=false，构造回落在合法基线不可达（P2）。 */
function applyAndExpectFailure(
  derived: DerivedSchema,
  doc: Y.Doc,
  mutation: MutationEnvelope,
  proposed: unknown,
  expectedOracleOk: boolean,
): MutationIssue[] {
  expectValidBaseline(derived, doc);
  expectProposedOracle(derived, proposed, expectedOracleOk);
  const before = stateBytes(doc);
  const ev = eventsOf(doc);
  const r = applyValidatedMutation(derived, doc, mutation);
  expect(r.ok, '非法 payload 必须在触碰 live 之前被领域拒绝').toBe(false);
  if (r.ok) return [];
  expect(ev.count, '失败面 0 update 事件').toBe(0);
  expect(stateBytes(doc), '失败面零写入（状态字节不变）').toEqual(before);
  return r.issues;
}

/** 值域拒绝词汇（issue message 属公共结果面，仅用于分类锚；不是源码字符串断言）。 */
const VALUE_DOMAIN_MESSAGE = /联合成员|类型不匹配|缺少必填字段|值不在枚举内|any-of/;

function expectValueDomainIssues(issues: MutationIssue[], payloadPath: Array<string | number>): void {
  expect(issues.length).toBeGreaterThan(0);
  const text = JSON.stringify(issues);
  expect(text, '值域拒绝不得退化为内部错误（DOCRT-E20x）').not.toMatch(/DOCRT-E20\d/);
  for (const issue of issues) {
    expect(issue.message, 'issue 必须属值域词（S6 拒绝，不得到达构造回落）').toMatch(VALUE_DOMAIN_MESSAGE);
    // path 指向 payload 字段（允许指向 payload 内后代）；不得退到 payload 父位，也不得指向
    // 构造/导航内部位置（契约 §12.2 / P2 字面：path 指向 payload）。
    expect(issue.path.length, 'issue.path 必须覆盖完整 payload 字段路径（不得回退到父位）')
      .toBeGreaterThanOrEqual(payloadPath.length);
    for (let i = 0; i < payloadPath.length; i++) {
      expect(issue.path[i]).toBe(payloadPath[i]);
    }
  }
}

// ═══════════════════════ K1–K14：故障/能力面（HEAD 红 → 修复后绿） ═══════════════════════

describe('issue #486 K1–K14：union 穿越合法写的 detached 构造必须由 proposed 边界值驱动（HEAD 红 → 修复后绿）', () => {
  it('K1 (A) union 终段字段 set：值合法成员 a 的 v:string 必须落 plain string（HEAD F7 400）', () => {
    const { derived, doc } = fixtureOf(TEXT_A, { content: { kind: 'a' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v'], value: 'hello' }, {
      content: { kind: 'a', v: 'hello' },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v'), '成员 a 的 v 是 leaf（string），载体必须是 plain string').toBe('hello');
    expect(content.get('v')).not.toBeInstanceOf(Y.AbstractType);
  });

  it('K2 (B1) union 成员内整值替换：值合法成员 y 的 v:YMap<{q}> 必须落 Y.Map（HEAD plain 载体）', () => {
    const { derived, doc } = fixtureOf(TEXT_B, { a: { inner: { kind: 'x', v: 's' } } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['a', 'inner'], value: { kind: 'y', v: { q: 1 } } }, {
      a: { inner: { kind: 'y', v: { q: 1 } } },
    });
    const inner = (rootOf(doc).get('a') as Y.Map<unknown>).get('inner') as Y.Map<unknown>;
    expect(inner.get('v'), '值合法成员 y 声明 v:YMap<{q}> ⇒ 载体 Y.Map').toBeInstanceOf(Y.Map);
  });

  it('K3 链式（B2）：K2 成功后同 doc 嵌套写 a.inner.v.q=2 必须 ok:true + 1 update + v 仍 Y.Map（HEAD R-7 400）', () => {
    const { derived, doc } = fixtureOf(TEXT_B, { a: { inner: { kind: 'x', v: 's' } } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['a', 'inner'], value: { kind: 'y', v: { q: 1 } } }, {
      a: { inner: { kind: 'y', v: { q: 1 } } },
    });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['a', 'inner', 'v', 'q'], value: 2 }, {
      a: { inner: { kind: 'y', v: { q: 2 } } },
    });
    const inner = (rootOf(doc).get('a') as Y.Map<unknown>).get('inner') as Y.Map<unknown>;
    const v = inner.get('v') as Y.Map<unknown>;
    expect(v, '嵌套写后 v 仍必须是 Y.Map（错误载体是 R-7 的根因）').toBeInstanceOf(Y.Map);
    expect(v.get('q')).toBe(2);
  });

  it('K4 (C1) 三成员同键异载体 union 终段字段 set：值合法成员（第三）的 v:YMap 必须落 Y.Map（HEAD plain）', () => {
    const { derived, doc } = fixtureOf(TEXT_C, { content: { kind: 'b' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v'], value: { q: 1 } }, {
      content: { kind: 'b', v: { q: 1 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v'), '值合法成员是第三（v:YMap<{q}>）⇒ 载体 Y.Map').toBeInstanceOf(Y.Map);
  });

  it('K5 链式（C2）：K4 成功后同 doc 嵌套写 content.v.q=2 必须 ok:true + v 仍 Y.Map（HEAD R-7 400）', () => {
    const { derived, doc } = fixtureOf(TEXT_C, { content: { kind: 'b' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v'], value: { q: 1 } }, {
      content: { kind: 'b', v: { q: 1 } },
    });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v', 'q'], value: 2 }, {
      content: { kind: 'b', v: { q: 2 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    const v = content.get('v') as Y.Map<unknown>;
    expect(v).toBeInstanceOf(Y.Map);
    expect(v.get('q')).toBe(2);
  });

  it('K5′ (C1′/OQ-15) 两成员同键异载体 union：值驱动与链式嵌套写均正确（HEAD plain / R-7）', () => {
    const { derived, doc } = fixtureOf(TEXT_C2, { content: { kind: 'b' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v'], value: { q: 1 } }, {
      content: { kind: 'b', v: { q: 1 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v')).toBeInstanceOf(Y.Map);
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v', 'q'], value: 2 }, {
      content: { kind: 'b', v: { q: 2 } },
    });
    expect(content.get('v')).toBeInstanceOf(Y.Map);
  });

  it('K6 (D-[]) union 数组目标 insert（live []）：items 仍是同一 Y.Array，元素为 Y.Map{y:2}（HEAD F7 400）', () => {
    const { derived, doc } = fixtureOf(TEXT_D, { items: [] });
    const itemsBefore = rootOf(doc).get('items');
    applyAndExpectSuccess(derived, doc, { op: 'array-insert', path: ['items'], index: 0, values: [{ y: 2 }] }, {
      items: [{ y: 2 }],
    });
    expect(rootOf(doc).get('items'), 'insert 不得换装数组载体（carrier identity 保留）').toBe(itemsBefore);
    const items = itemsBefore as Y.Array<unknown>;
    expect(items.length).toBe(1);
    const el = items.get(0);
    expect(el, '值合法成员 {y?}[] 的元素是 map 形 ⇒ 元素载体 Y.Map').toBeInstanceOf(Y.Map);
    expect((el as Y.Map<unknown>).toJSON()).toEqual({ y: 2 });
  });

  it('K7 (D-[{}]) union 数组目标 insert（live [{}]）：读取回 [{y:2},{}]（index 0 插入，原元素后移；HEAD F7 400）', () => {
    const { derived, doc } = fixtureOf(TEXT_D, { items: [{}] });
    applyAndExpectSuccess(derived, doc, { op: 'array-insert', path: ['items'], index: 0, values: [{ y: 2 }] }, {
      items: [{ y: 2 }, {}],
    });
    const items = rootOf(doc).get('items') as Y.Array<unknown>;
    expect(items.length).toBe(2);
    expect(items.get(0)).toBeInstanceOf(Y.Map);
    expect((items.get(0) as Y.Map<unknown>).toJSON()).toEqual({ y: 2 });
    expect(items.get(1)).toBeInstanceOf(Y.Map);
    expect((items.get(1) as Y.Map<unknown>).toJSON()).toEqual({});
  });

  it('K8 (E1) kind=target 整体 set union 目标位：值合法成员 y 的 v:YMap 必须落 Y.Map（HEAD plain）', () => {
    const { derived, doc } = fixtureOf(TEXT_E, { content: { kind: 'x', v: 's' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content'], value: { kind: 'y', v: { q: 1 } } }, {
      content: { kind: 'y', v: { q: 1 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v'), 'target 位为 union 时 buildUnion 必须按值合法成员 y 构造').toBeInstanceOf(Y.Map);
  });

  it('K9 (E2) set([]) 全量重装：union 位值驱动（HEAD plain）', () => {
    const { derived, doc } = fixtureOf(TEXT_E, { content: { kind: 'x', v: 's' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: [], value: { content: { kind: 'y', v: { q: 1 } } } }, {
      content: { kind: 'y', v: { q: 1 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v'), 'set([]) 经 mapEntries → buildUnion，值驱动后载体 Y.Map').toBeInstanceOf(Y.Map);
  });

  it('K9′ (E3/OQ-4) ROOT 自身为 union 的 set([])：rootEntries 同规值驱动（HEAD plain）', () => {
    const { derived, doc } = fixtureOf(TEXT_E3, { content: { kind: 'x', v: 's' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: [], value: { content: { kind: 'y', v: { q: 1 } } } }, {
      content: { kind: 'y', v: { q: 1 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v'), 'ROOT 为 union 时 rootEntries 必须按值合法成员构造').toBeInstanceOf(Y.Map);
  });

  it('K10 (F) 缺席 optional union 字段 set：必须 ok:true + 恰 1 update + read-back 深等 + enrichment Y.Map（HEAD E205 内部错误）', () => {
    const seed = root482Content({ kind: 'image', mediaId: 'x' });
    const { derived, doc } = fixtureOf(TEXT_482_CONTENT, seed);
    const proposed = root482Content({ kind: 'image', mediaId: 'x', enrichment: { status: 'done', at: 1 } });
    expectValidBaseline(derived, doc);
    const ev = eventsOf(doc);
    let r: ApplyValidatedMutationResult;
    try {
      r = applyValidatedMutation(derived, doc, {
        op: 'set',
        path: ['messages', 'm1', 'content', 'enrichment'],
        value: { status: 'done', at: 1 },
      });
    } catch (error) {
      expect.fail(`(F) 合法写不得 fatal：${error instanceof Error ? error.message : String(error)}`);
    }
    expect(r.ok, r.ok ? '' : `(F) 合法写不得被 DOCRT-E205 内部错误拒绝：${JSON.stringify(r.issues)}`).toBe(true);
    if (!r.ok) return;
    expect(ev.count, '(F) 恰 1 update').toBe(1);
    const after = extractYjsSnapshot(derived, doc);
    expect(after.ok).toBe(true);
    if (after.ok) expect(after.snapshot).toEqual(proposed);
    expectCarrierTopology(derived, doc, proposed);
    const message = (rootOf(doc).get('messages') as Y.Map<unknown>).get('m1') as Y.Map<unknown>;
    const content = message.get('content') as Y.Map<unknown>;
    expect(content.get('enrichment'), 'Enrichment union 的 done 成员声明 map 形 ⇒ Y.Map').toBeInstanceOf(Y.Map);
  });

  it('K11 (D4-a) 声明序首个值合法成员 = v?:unknown（leaf）⇒ u.v 必须 plain object（HEAD Y.Map）', () => {
    const { derived, doc } = fixtureOf(TEXT_D4A, { u: { kind: 'b' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['u', 'v'], value: { q: 1 } }, {
      u: { kind: 'b', v: { q: 1 } },
    });
    const u = rootOf(doc).get('u') as Y.Map<unknown>;
    const v = u.get('v');
    expect(v instanceof Y.AbstractType, 'D4：声明序首个值合法成员（v?:unknown）载体为 plain；不得落 Y.Map').toBe(false);
    expect(v).toEqual({ q: 1 });
  });

  it('K12 (D4-b) 声明序首个值合法成员 = v?:YMap ⇒ u.v 必须 Y.Map（HEAD plain）', () => {
    const { derived, doc } = fixtureOf(TEXT_D4B, { u: { kind: 'b' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['u', 'v'], value: { q: 1 } }, {
      u: { kind: 'b', v: { q: 1 } },
    });
    const u = rootOf(doc).get('u') as Y.Map<unknown>;
    expect(u.get('v'), 'D4：声明序首个值合法成员（v?:YMap）⇒ 载体 Y.Map').toBeInstanceOf(Y.Map);
  });

  it('K13 (F-bypass) 整体 content set（零翻转绿锁）：enrichment Y.Map + read-back 深等', () => {
    const seed = root482Content({ kind: 'image', mediaId: 'x' });
    const { derived, doc } = fixtureOf(TEXT_482_CONTENT, seed);
    applyAndExpectSuccess(derived, doc, {
      op: 'set',
      path: ['messages', 'm1', 'content'],
      value: { kind: 'image', mediaId: 'x', enrichment: { status: 'done', at: 1 } },
    }, root482Content({ kind: 'image', mediaId: 'x', enrichment: { status: 'done', at: 1 } }));
    const message = (rootOf(doc).get('messages') as Y.Map<unknown>).get('m1') as Y.Map<unknown>;
    const content = message.get('content') as Y.Map<unknown>;
    expect(content.get('enrichment')).toBeInstanceOf(Y.Map);
  });

  it('K14 (OQ-5) 父位 union 导航视角成员 ≠ 值合法成员：EnrichmentB 的 tag 必须落 Y.Map 且保留 tag（HEAD F7 400）', () => {
    const { derived, doc } = fixtureOf(TEXT_OQ5, { content: { kind: 'image', mediaId: 'x' } });
    applyAndExpectSuccess(derived, doc, {
      op: 'set',
      path: ['content', 'enrichment'],
      value: { status: 'done', at: 1, tag: 't' },
    }, {
      content: { kind: 'image', mediaId: 'x', enrichment: { status: 'done', at: 1, tag: 't' } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    const enrichment = content.get('enrichment') as Y.Map<unknown>;
    expect(enrichment, '值合法成员 EnrichmentB 声明 map 形 ⇒ Y.Map').toBeInstanceOf(Y.Map);
    expect(enrichment.get('tag'), '值合法成员的字段必须完整保留').toBe('t');
  });
});

// ═══════════════════════ N1–N5：负控（修复不得越过它们） ═══════════════════════

describe('issue #486 N1–N5：负控——修复不得变成过度接受（非法 payload 仍领域拒绝 + 零写入）', () => {
  it('N1 (A) proposed 对唯一值合法成员 a 非法（object 对 v?:string）⇒ ok:false + 0 update + 零写入', () => {
    const { derived, doc } = fixtureOf(TEXT_A, { content: { kind: 'a' } });
    const issues = applyAndExpectFailure(
      derived,
      doc,
      { op: 'set', path: ['content', 'v'], value: { q: 1 } },
      { content: { kind: 'a', v: { q: 1 } } },
      false,
    );
    expect(issues[0]?.path).toEqual(['content', 'v']);
    expect(issues[0]?.message).toMatch(/联合成员|类型不匹配/);
    // 目标位未被写入（零写入的载体面证据）
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.has('v')).toBe(false);
  });

  it('N2 (C) leaf payload "hello" ⇒ ok:true + 1 update + content.v 为 plain string（不得误判成 Y.Map/拒绝）', () => {
    const { derived, doc } = fixtureOf(TEXT_C, { content: { kind: 'b' } });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v'], value: 'hello' }, {
      content: { kind: 'b', v: 'hello' },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v')).toBe('hello');
    expect(typeof content.get('v')).toBe('string');
  });

  it('N3 (D) 元素对旧视角成员合法的 payload [{x:2}]（两 seed）⇒ ok:true + 终态与 oracle 一致', () => {
    const empty = fixtureOf(TEXT_D, { items: [] });
    applyAndExpectSuccess(empty.derived, empty.doc, { op: 'array-insert', path: ['items'], index: 0, values: [{ x: 2 }] }, {
      items: [{ x: 2 }],
    });
    const withOne = fixtureOf(TEXT_D, { items: [{}] });
    applyAndExpectSuccess(withOne.derived, withOne.doc, { op: 'array-insert', path: ['items'], index: 0, values: [{ x: 2 }] }, {
      items: [{ x: 2 }, {}],
    });
  });

  it('N4 (E1) 非法 payload {kind:"z"} ⇒ ok:false + 0 update + 零写入（值域拒绝不得因值驱动而漏检）', () => {
    const { derived, doc } = fixtureOf(TEXT_E, { content: { kind: 'x', v: 's' } });
    const issues = applyAndExpectFailure(
      derived,
      doc,
      { op: 'set', path: ['content'], value: { kind: 'z' } },
      { content: { kind: 'z' } },
      false,
    );
    expectValueDomainIssues(issues, ['content']);
  });

  it('N5 (F) enrichment 缺必填 reason ⇒ ok:false + 0 update + 零写入 + 不得退化为 E205', () => {
    const { derived, doc } = fixtureOf(TEXT_482_CONTENT, root482Content({ kind: 'image', mediaId: 'x' }));
    const issues = applyAndExpectFailure(
      derived,
      doc,
      {
        op: 'set',
        path: ['messages', 'm1', 'content', 'enrichment'],
        value: { status: 'failed', at: 1 },
      },
      root482Content({ kind: 'image', mediaId: 'x', enrichment: { status: 'failed', at: 1 } }),
      false,
    );
    expectValueDomainIssues(issues, ['messages', 'm1', 'content', 'enrichment']);
    expect(issues[0]?.message).toMatch(/缺少必填字段/);
    expect(JSON.stringify(issues)).not.toContain('E205');
  });
});

// ═══════════════════════ G1–G3：绿锁（当前已绿、修复后不得回归） ═══════════════════════

describe('issue #486 G1–G3：绿锁——嵌套写不需要新导航语义；整体 set 绕开路径零翻转', () => {
  it('G1 (B) 手造正确载体（inner.v=Y.Map{q:1}）后仅嵌套写 a.inner.v.q=2 ⇒ ok:true + 1 update + v 仍 Y.Map', () => {
    const { derived, doc } = fixtureOf(TEXT_B, { a: { inner: { kind: 'x', v: 's' } } });
    doc.transact(() => {
      const inner = (rootOf(doc).get('a') as Y.Map<unknown>).get('inner') as Y.Map<unknown>;
      inner.set('kind', 'y');
      inner.set('v', new Y.Map<unknown>([['q', 1]]));
    });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['a', 'inner', 'v', 'q'], value: 2 }, {
      a: { inner: { kind: 'y', v: { q: 2 } } },
    });
    const inner = (rootOf(doc).get('a') as Y.Map<unknown>).get('inner') as Y.Map<unknown>;
    expect(inner.get('v')).toBeInstanceOf(Y.Map);
  });

  it('G2 (C) 手造正确载体（content.v=Y.Map{q:1}）后仅嵌套写 content.v.q=2 ⇒ ok:true + read-back 深等', () => {
    const { derived, doc } = fixtureOf(TEXT_C, { content: { kind: 'b' } });
    doc.transact(() => {
      (rootOf(doc).get('content') as Y.Map<unknown>).set('v', new Y.Map<unknown>([['q', 1]]));
    });
    applyAndExpectSuccess(derived, doc, { op: 'set', path: ['content', 'v', 'q'], value: 2 }, {
      content: { kind: 'b', v: { q: 2 } },
    });
    const content = rootOf(doc).get('content') as Y.Map<unknown>;
    expect(content.get('v')).toBeInstanceOf(Y.Map);
  });

  it('G3 (F-bypass) 整体 content set 零翻转锁：ok:true + 1 update + enrichment Y.Map + topology 通过', () => {
    const seed = root482Content({ kind: 'image', mediaId: 'x' });
    const { derived, doc } = fixtureOf(TEXT_482_CONTENT, seed);
    applyAndExpectSuccess(derived, doc, {
      op: 'set',
      path: ['messages', 'm1', 'content'],
      value: { kind: 'image', mediaId: 'x', enrichment: { status: 'done', at: 1 } },
    }, root482Content({ kind: 'image', mediaId: 'x', enrichment: { status: 'done', at: 1 } }));
    const message = (rootOf(doc).get('messages') as Y.Map<unknown>).get('m1') as Y.Map<unknown>;
    expect((message.get('content') as Y.Map<unknown>).get('enrichment')).toBeInstanceOf(Y.Map);
  });
});

// ═══════════════════════ P2：失败面不到达构造回落 ═══════════════════════

describe('issue #486 P2：parity 反向——失败面（oracle=false）由 S6 值域拒绝，不到达 buildUnion 回落分支', () => {
  it('N1/N4/N5 的 issues 均为值域词、path 指向 payload、0 update（外部可观察；不以 mock 强行进入回落）', () => {
    const a = fixtureOf(TEXT_A, { content: { kind: 'a' } });
    const issuesA = applyAndExpectFailure(
      a.derived,
      a.doc,
      { op: 'set', path: ['content', 'v'], value: { q: 1 } },
      { content: { kind: 'a', v: { q: 1 } } },
      false,
    );
    expectValueDomainIssues(issuesA, ['content', 'v']);

    const e = fixtureOf(TEXT_E, { content: { kind: 'x', v: 's' } });
    const issuesE = applyAndExpectFailure(
      e.derived,
      e.doc,
      { op: 'set', path: ['content'], value: { kind: 'z' } },
      { content: { kind: 'z' } },
      false,
    );
    expectValueDomainIssues(issuesE, ['content']);

    const f = fixtureOf(TEXT_482_CONTENT, root482Content({ kind: 'image', mediaId: 'x' }));
    const issuesF = applyAndExpectFailure(
      f.derived,
      f.doc,
      {
        op: 'set',
        path: ['messages', 'm1', 'content', 'enrichment'],
        value: { status: 'failed', at: 1 },
      },
      root482Content({ kind: 'image', mediaId: 'x', enrichment: { status: 'failed', at: 1 } }),
      false,
    );
    expectValueDomainIssues(issuesF, ['messages', 'm1', 'content', 'enrichment']);
  });
});
