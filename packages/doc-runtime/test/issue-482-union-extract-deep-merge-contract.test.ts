/**
 * SA6 验收契约（bug / issue #482）— union 提取改为「接受成员视角键空间并集深合并」：
 * 修复 keep-root 误判与 union 边界 fatal，并锚定非法数据/仲裁面零翻转。
 *
 * 输入映射（Host-owned brief 只读输入）：
 * - `wiki/raw/task_issue-482.md`「裁决」节（owner 于 2026-12-01 确认，权威）：
 *   ① 方案 = 键空间并集提取、**不读判别式**（INV-4 构造性保持；零 ADR 改动）；
 *   ② 合并必须是**深合并**：同键各视角均为 Y.Map 投影对象 → 递归合并；均为 Y.Array
 *      投影 → 按下标逐元素合并；标量/XML 字符串 → 取首个；合并写入一律经
 *      `putSnapshotKey`（D13）；
 *   ③ 仲裁出口不变：全拒 → 声明序首真 issue；全软拒 → 回退成员 0；
 *   ④ 文档回写非 ADR；⑤ mutation-local 消费面审计并入本票（实现/评审面，本文件
 *      只锚定其可观察下游：union 边界 mutate 成功 / 非法判别字段写入 400 零写入）。
 * - Issue 评论 `7302861101`（`updated_at 2026-12-01T06:25:47Z`，`welltop-jim-wang`，
 *   `MEMBER`）= 转 task ticket 前的原始 body 存档：根因证据（walkUnion 首个接受者胜 +
 *   trialMember 只按字段在场判定、不读判别式值 → 快照键集 = 首个接受成员的字段声明，
 *   真实成员独有字段静默丢失）、`repro-keep-root-union.mjs` 复现脚本与事故记录。
 *
 * 本文件把根因固化为**旧实现红 / 目标实现绿**的验收契约（全部断言锚定公共接缝的运行时
 * 可观察行为；不读源码、不做源码文本/正则断言）：
 * - `extractYjsSnapshot`（无损快照：真实成员全部在场字段、嵌套同名异形深合并）；
 * - `replaceSchemaAndRoot` keep-root（合法存量 ROOT 幂等成功 + ROOT 零修改）；
 * - `applyValidatedMutation`（union 边界合法 mutate 成功；非法判别字段写入 400 零写入）；
 * - `readLogicalValueAtPath`（无损读回投影：提取快照键集 ≡ 读回键集，值域差异按 D9
 *   拒绝规则仍响亮失败）；
 * - 非法数据仲裁（全拒首真 issue / 全软拒回退成员 0）与 INV-4（剥离/篡改
 *   discriminator 输出逐字节不变）回归锚。
 *
 * 红灯现状（HEAD 6517fa4 实测；见 `wiki/raw/task_issue-482_sa6_contract.md`）：
 * - 红：`other/rawType` 与 `image + failed enrichment` 的 keep-root；`set content`
 *   （整体）与 `set content.rawType`（fatal E201/E204）；`set content.kind="system"`
 *   被接受并落盘；嵌套同名异形在「真实成员声明序在后」时的 dims 投影丢失（circle 与
 *   rect 双向）；
 * - 绿（负控，不得回归）：`image + done enrichment` / 对照 `text` 的 keep-root；真实
 *   成员声明序在前的镜像场景；非 union 路径 mutate；全拒/全软拒仲裁；INV-4。
 *
 * 本票**不修**（写入契约的非目标，不产生红/绿断言）：未被**任何**成员声明的键（旧
 * schema 遗留字段）仍不进快照（D4 既有口径、pre-existing）；`set content.kind="system"`
 * 能被拦下是「other 成员也结构接受、把 rawType 带进合并视图」，不是通用未知键检查。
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

/** issue 首评 repro-keep-root-union.mjs 的逐字 fixture（声明序：text → image → system → other）。 */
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

/** 因果对照（单变量 = 成员声明序）：真实成员 other / failed 提前到各自 union 首位。 */
const CONTENT_TEXT_REORDERED = `type Enrichment =
  | { status: "failed"; reason: string; at: number }
  | { status: "done"; summary?: string; at: number }
  | { status: "skipped"; at: number };
type Content =
  | { kind: "other"; rawType: string }
  | { kind: "image"; mediaId: string; enrichment?: Enrichment }
  | { kind: "system"; text?: string }
  | { kind: "text"; text: string };
type Message = YMap<{ seq: number; content: Content }>;
type ROOT = YMap<{ messages: Record<string, Message> }>;
`;

/**
 * 嵌套同名异形字段（issue 裁决 ② 的实证 fixture）：
 * `{kind:"rect"; dims:{w,h}} | {kind:"circle"; dims:{radius}}`——两种成员声明序
 * （circleFirst 参数控制）必须对同一合法数据给出同一快照投影。
 */
function nestedShapeText(circleFirst: boolean): string {
  const circle = '{ kind: "circle"; dims: { radius: number } }';
  const rect = '{ kind: "rect"; dims: { w: number; h: number } }';
  return `type Shape =
  | ${circleFirst ? circle : rect}
  | ${circleFirst ? rect : circle};
type ROOT = YMap<{ shape: Shape }>;
`;
}

/** 嵌套 Y.Array 同键异元素形（owner 裁决 ② 的「Y.Array → 按下标逐元素合并」面）。 */
function nestedArrayText(aFirst: boolean): string {
  const a = '{ kind: "a"; items: { x: number }[] }';
  const b = '{ kind: "b"; items: { y: number }[] }';
  return `type Part =
  | ${aFirst ? a : b}
  | ${aFirst ? b : a};
type ROOT = YMap<{ part: Part }>;
`;
}

const CONTENT = compileFixture('issue482-content@1', CONTENT_TEXT);
const CONTENT_REORDERED = compileFixture('issue482-content-reordered@1', CONTENT_TEXT_REORDERED);
const NESTED_CIRCLE_FIRST = compileFixture('issue482-nested-circle-first@1', nestedShapeText(true));
const NESTED_RECT_FIRST = compileFixture('issue482-nested-rect-first@1', nestedShapeText(false));
const NESTED_ARRAY_A_FIRST = compileFixture('issue482-nested-array-a-first@1', nestedArrayText(true));
const NESTED_ARRAY_B_FIRST = compileFixture('issue482-nested-array-b-first@1', nestedArrayText(false));

const T0 = '2026-12-01T00:00:00.000Z';
const T1 = '2026-12-01T00:00:01.000Z';
const META = { docId: 'issue-482-contract', createdAt: T0 } as const;

const OTHER_CONTENT: Record<string, unknown> = { kind: 'other', rawType: '1' };
const FAILED_ENRICHMENT_CONTENT: Record<string, unknown> = {
  kind: 'image',
  mediaId: 'x',
  enrichment: { status: 'failed', reason: 'r', at: 1 },
};
const DONE_ENRICHMENT_CONTENT: Record<string, unknown> = {
  kind: 'image',
  mediaId: 'x',
  enrichment: { status: 'done', summary: 's', at: 1 },
};
const TEXT_CONTENT: Record<string, unknown> = { kind: 'text', text: 'hi' };

const CONTENT_CASES: ReadonlyArray<{ readonly name: string; readonly content: unknown }> = [
  { name: 'other/rawType（真实成员声明序在后）', content: OTHER_CONTENT },
  { name: 'image + failed enrichment（嵌套 union 真实成员声明序在后）', content: FAILED_ENRICHMENT_CONTENT },
  { name: 'image + done enrichment（真实成员声明序在前，负控）', content: DONE_ENRICHMENT_CONTENT },
  { name: '对照 text（真实成员声明序在前，负控）', content: TEXT_CONTENT },
];

const CIRCLE_SHAPE: Record<string, unknown> = { kind: 'circle', dims: { radius: 1 } };
const RECT_SHAPE: Record<string, unknown> = { kind: 'rect', dims: { w: 2, h: 3 } };

// ─────────────────────────────── helpers ───────────────────────────────

function documentWithContent(fx: Fixture, content: unknown): Y.Doc {
  const r = createInitialDocument({
    envelope: fx.envelope,
    derived: fx.derived,
    meta: META,
    root: { messages: { m1: { seq: 1, content } } },
  });
  if (!r.ok) throw new Error(`fixture 前置 createInitialDocument 失败：${JSON.stringify(r.issues)}`);
  return r.doc;
}

function documentWithShape(fx: Fixture, shape: unknown): Y.Doc {
  const r = createInitialDocument({ envelope: fx.envelope, derived: fx.derived, meta: META, root: { shape } });
  if (!r.ok) throw new Error(`fixture 前置 createInitialDocument 失败：${JSON.stringify(r.issues)}`);
  return r.doc;
}

function documentWithPart(fx: Fixture, part: unknown): Y.Doc {
  const r = createInitialDocument({ envelope: fx.envelope, derived: fx.derived, meta: META, root: { part } });
  if (!r.ok) throw new Error(`fixture 前置 createInitialDocument 失败：${JSON.stringify(r.issues)}`);
  return r.doc;
}

function keepRoot(doc: Y.Doc, fx: Fixture): ReplaceResult {
  return replaceSchemaAndRoot(doc, {
    envelope: fx.envelope,
    derived: fx.derived,
    root: { kind: 'keep-root' },
    schemaUpdatedAt: T1,
  });
}

function contentSnapshot(snapshot: unknown): unknown {
  return (snapshot as { messages: { m1: { content: unknown } } }).messages.m1.content;
}

function shapeSnapshot(snapshot: unknown): unknown {
  return (snapshot as { shape: unknown }).shape;
}

function partSnapshot(snapshot: unknown): unknown {
  return (snapshot as { part: unknown }).part;
}

/** 完整提取结果断言成功并返回 snapshot（fail-fast 单 issue 形态由既有 extract 测试组覆盖）。 */
function expectExtractOk(result: ReturnType<typeof extractYjsSnapshot>): unknown {
  expect(result.ok, `extract 应成功（issues: ${result.ok ? '' : JSON.stringify(result.issues)}）`).toBe(true);
  if (!result.ok) throw new Error('unreachable');
  return result.snapshot;
}

/** 读回内容（schema-independent 无损投影面；ADR-0008）。 */
function expectReadValue(doc: Y.Doc, path: readonly (string | number)[]): unknown {
  const r = readLogicalValueAtPath(doc, path);
  expect(r.ok, `readLogicalValueAtPath 应成功（${r.ok ? '' : r.code}）`).toBe(true);
  if (!r.ok) throw new Error('unreachable');
  return r.value;
}

/**
 * 投影键集形状：容器按 own 键/下标递归，标量折叠为 `typeof` 标签。
 * 「键集一致」= 两棵投影树形状全等（值域差异不在此断言——D9 拒绝规则另行锚定）。
 */
function projectionShape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((el) => projectionShape(el));
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record)) out[key] = projectionShape(record[key]);
    return out;
  }
  return typeof value;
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

function contentMapOf(doc: Y.Doc): Y.Map<unknown> {
  const messages = doc.getMap('ROOT').get('messages') as Y.Map<unknown>;
  const m1 = messages.get('m1') as Y.Map<unknown>;
  return m1.get('content') as Y.Map<unknown>;
}

/** 领域结果调用：fatal/异常不得冒充领域决策——包装为明确的契约失败信息。 */
function applyMutationOrFail(derived: DerivedSchema, doc: Y.Doc, mutation: MutationEnvelope): ReturnType<typeof applyValidatedMutation> {
  try {
    return applyValidatedMutation(derived, doc, mutation);
  } catch (err) {
    const detail = err instanceof Error ? `${err.constructor.name}: ${err.message}` : String(err);
    throw new Error(`union 边界 mutation 不得以 fatal/异常替代领域结果（204 语义）：${detail}`);
  }
}

/** 递归统计派生物中 `discriminator` own 键节点数（INV-4 fixture 前置锚）。 */
function countDiscriminatorNodes(value: unknown): number {
  if (Array.isArray(value)) return value.reduce<number>((n, el) => n + countDiscriminatorNodes(el), 0);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    let count = Object.hasOwn(record, 'discriminator') ? 1 : 0;
    for (const key of Object.keys(record)) count += countDiscriminatorNodes(record[key]);
    return count;
  }
  return 0;
}

/** INV-4 派生物：剥离全部 `discriminator` 键（非契约缓存，ADR-0003 §3）。 */
function stripDiscriminatorNodes(value: unknown): void {
  if (Array.isArray(value)) {
    for (const el of value) stripDiscriminatorNodes(el);
    return;
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    delete record.discriminator;
    for (const key of Object.keys(record)) stripDiscriminatorNodes(record[key]);
  }
}

/** INV-4 派生物：把每个判别式缓存 byValue 的目标全部改指成员 0（提取器必须零读取）。 */
function corruptDiscriminatorByValue(value: unknown): number {
  if (Array.isArray(value)) return value.reduce<number>((n, el) => n + corruptDiscriminatorByValue(el), 0);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    let changed = 0;
    const discriminator = record.discriminator;
    if (discriminator !== null && typeof discriminator === 'object') {
      const byValue = (discriminator as { byValue?: Record<string, unknown> }).byValue;
      if (byValue !== undefined) {
        for (const key of Object.keys(byValue)) {
          byValue[key] = 0;
          changed += 1;
        }
      }
    }
    for (const key of Object.keys(record)) changed += corruptDiscriminatorByValue(record[key]);
    return changed;
  }
  return 0;
}

function derivativeClone(derived: DerivedSchema): DerivedSchema {
  return JSON.parse(JSON.stringify(derived)) as DerivedSchema;
}

// ───────────── A. keep-root：合法存量 ROOT 幂等成功 + ROOT 零修改 ─────────────

describe('A. keep-root 对合法存量 ROOT 幂等成功且 ROOT 零修改（#482 原 6 场景；红=other/failed，绿=done/text）', () => {
  for (const c of CONTENT_CASES) {
    it(`keep-root ${c.name}：extract 无损 + 幂等成功 + ROOT 零修改`, () => {
      const doc = documentWithContent(CONTENT, c.content);
      const rootBefore = doc.getMap('ROOT');
      const messagesBefore = rootBefore.get('messages') as Y.Map<unknown>;
      const m1Before = messagesBefore.get('m1') as Y.Map<unknown>;
      const contentBefore = m1Before.get('content') as Y.Map<unknown>;
      const rootJsonBefore = rootBefore.toJSON();
      let rootDeepMutations = 0;
      rootBefore.observeDeep(() => {
        rootDeepMutations += 1;
      });

      // ① 提取无损：真实成员全部在场字段都在快照里
      const ex = extractYjsSnapshot(CONTENT.derived, doc);
      const snapshot = expectExtractOk(ex);
      expect(contentSnapshot(snapshot)).toEqual(c.content);

      // ② keep-root：同 id 同文本重提幂等成功（合法存量 ROOT 不得报「缺少必填字段」）
      expect(keepRoot(doc, CONTENT)).toEqual({ ok: true });
      expect(keepRoot(doc, CONTENT), 'keep-root 必须幂等（第二次重提仍成功）').toEqual({ ok: true });

      // ③ ROOT 零修改：身份保持 + 内容逐字不变 + ROOT 子树零深层 update
      expect(rootDeepMutations, 'keep-root 不得触碰 ROOT 子树').toBe(0);
      expect(doc.getMap('ROOT')).toBe(rootBefore);
      expect(rootBefore.toJSON()).toEqual(rootJsonBefore);
      expect(rootBefore.get('messages')).toBe(messagesBefore);
      expect(messagesBefore.get('m1')).toBe(m1Before);
      expect(m1Before.get('content')).toBe(contentBefore);
    });
  }
});

describe('A-0. 因果对照（负控，HEAD 绿）：单变量 = 把真实成员声明序提前 → keep-root/mutate 全绿', () => {
  it('真实成员提前后：other/rawType 与 failed enrichment 的 keep-root 均成功且快照无损', () => {
    for (const [name, content] of [
      ['other/rawType', OTHER_CONTENT],
      ['image + failed enrichment', FAILED_ENRICHMENT_CONTENT],
    ] as const) {
      const doc = documentWithContent(CONTENT_REORDERED, content);
      const snapshot = expectExtractOk(extractYjsSnapshot(CONTENT_REORDERED.derived, doc));
      expect(contentSnapshot(snapshot), `${name}：声明序提前后快照必须已无损`).toEqual(content);
      expect(keepRoot(doc, CONTENT_REORDERED), `${name}：声明序提前后 keep-root 必须成功`).toEqual({ ok: true });
    }
  });

  it('真实成员提前后：union 边界 set content（整体）/ set content.rawType 成功（204 语义）', () => {
    const whole = documentWithContent(CONTENT_REORDERED, OTHER_CONTENT);
    expect(
      applyMutationOrFail(CONTENT_REORDERED.derived, whole, {
        op: 'set', path: ['messages', 'm1', 'content'], value: { kind: 'other', rawType: '7' },
      }),
    ).toEqual({ ok: true });
    expect(contentMapOf(whole).toJSON()).toEqual({ kind: 'other', rawType: '7' });

    const field = documentWithContent(CONTENT_REORDERED, OTHER_CONTENT);
    expect(
      applyMutationOrFail(CONTENT_REORDERED.derived, field, {
        op: 'set', path: ['messages', 'm1', 'content', 'rawType'], value: '2',
      }),
    ).toEqual({ ok: true });
    expect(contentMapOf(field).toJSON()).toEqual({ kind: 'other', rawType: '2' });
  });

  it('真实成员提前后：set content.kind="system" → 领域拒绝 + 零写入（提取无损时判据自然闭合）', () => {
    const doc = documentWithContent(CONTENT_REORDERED, OTHER_CONTENT);
    const before = stateBytes(doc);
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(CONTENT_REORDERED.derived, doc, {
      op: 'set', path: ['messages', 'm1', 'content', 'kind'], value: 'system',
    });
    expect(r.ok).toBe(false);
    expect(stateBytes(doc)).toEqual(before);
    expect(updates.count).toBe(0);
    expect(contentMapOf(doc).toJSON()).toEqual(OTHER_CONTENT);
  });
});

// ───────────── B. union 边界 mutate 成功（204 语义，不抛 fatal） ─────────────

describe('B. union 边界 mutate 成功（204 语义：ok:true，不抛 E201/E204 fatal）', () => {
  it('set content（整体，合法 {kind:"other",rawType:"7"}）→ ok:true + live 整值替换', () => {
    const doc = documentWithContent(CONTENT, OTHER_CONTENT);
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(CONTENT.derived, doc, {
      op: 'set', path: ['messages', 'm1', 'content'], value: { kind: 'other', rawType: '7' },
    });
    expect(r).toEqual({ ok: true });
    expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);
    expect(contentMapOf(doc).toJSON()).toEqual({ kind: 'other', rawType: '7' });
  });

  it('set content.rawType（真实成员字段）→ ok:true + live 仅该字段变更', () => {
    const doc = documentWithContent(CONTENT, OTHER_CONTENT);
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(CONTENT.derived, doc, {
      op: 'set', path: ['messages', 'm1', 'content', 'rawType'], value: '2',
    });
    expect(r).toEqual({ ok: true });
    expect(updates.count, '成功写恰一次 Yjs transaction').toBe(1);
    expect(contentMapOf(doc).toJSON()).toEqual({ kind: 'other', rawType: '2' });
  });

  it('负控：非 union 路径 set messages.m1.seq → ok:true（fixture 与 mutation 入口本身健康）', () => {
    const doc = documentWithContent(CONTENT, OTHER_CONTENT);
    expect(
      applyMutationOrFail(CONTENT.derived, doc, { op: 'set', path: ['messages', 'm1', 'seq'], value: 2 }),
    ).toEqual({ ok: true });
    const messages = doc.getMap('ROOT').get('messages') as Y.Map<unknown>;
    expect((messages.get('m1') as Y.Map<unknown>).get('seq')).toBe(2);
  });

  it('负控：真实成员声明序在前时 set content.text（union 边界穿越）→ ok:true', () => {
    const doc = documentWithContent(CONTENT, TEXT_CONTENT);
    expect(
      applyMutationOrFail(CONTENT.derived, doc, {
        op: 'set', path: ['messages', 'm1', 'content', 'text'], value: 'yo',
      }),
    ).toEqual({ ok: true });
    expect(contentMapOf(doc).toJSON()).toEqual({ kind: 'text', text: 'yo' });
  });
});

// ───────────── C. 非法判别字段写入：400 零写入 ─────────────

describe('C. set content.kind="system"（于 {kind:"other",rawType} 之上）→ 领域拒绝 400 + 零写入', () => {
  it('ok:false + 状态字节不变 + 零 update + live 不留封闭对象下的未声明字段', () => {
    const doc = documentWithContent(CONTENT, OTHER_CONTENT);
    const before = stateBytes(doc);
    const updates = countUpdates(doc);
    const r = applyMutationOrFail(CONTENT.derived, doc, {
      op: 'set', path: ['messages', 'm1', 'content', 'kind'], value: 'system',
    });

    // 400 语义：被拦截为领域失败（不得 ok:true——那会让 active schema 下的非法数据落盘）
    expect(r.ok, 'invalid discriminator write 必须 400（领域拒绝），当前实现却 ok:true 落盘').toBe(false);
    if (!r.ok) expect(r.issues.length).toBeGreaterThan(0);
    // 零写入：整 doc 字节逐字不变、零 update
    expect(stateBytes(doc)).toEqual(before);
    expect(updates.count).toBe(0);
    // live 仍是合法 other 值，且封闭对象下没有 system 的未声明字段残留
    const live = contentMapOf(doc).toJSON() as Record<string, unknown>;
    expect(live).toEqual({ kind: 'other', rawType: '1' });
    expect(Object.keys(live).sort()).toEqual(['kind', 'rawType']);
    expect(Object.hasOwn(live, 'text'), 'system 成员的声明字段不得被凭空写入').toBe(false);
  });
});

// ───────────── D. 嵌套同名异形字段：深合并 + 声明序无关 ─────────────

describe('D. 嵌套同名异形字段无损（dims：rect{w,h} | circle{radius}；两种声明序）', () => {
  const ORDERED_NESTED: ReadonlyArray<{ readonly order: string; readonly fx: Fixture }> = [
    { order: 'circle-first', fx: NESTED_CIRCLE_FIRST },
    { order: 'rect-first', fx: NESTED_RECT_FIRST },
  ];
  const SHAPE_CASES: ReadonlyArray<{ readonly name: string; readonly shape: Record<string, unknown> }> = [
    { name: 'circle 数据', shape: CIRCLE_SHAPE },
    { name: 'rect 数据（镜像）', shape: RECT_SHAPE },
  ];

  for (const { order, fx } of ORDERED_NESTED) {
    for (const c of SHAPE_CASES) {
      it(`${order} + ${c.name} → 快照 dims 无损 + validate ok + 读回一致`, () => {
        const doc = documentWithShape(fx, c.shape);
        const snapshot = expectExtractOk(extractYjsSnapshot(fx.derived, doc));
        expect(shapeSnapshot(snapshot)).toEqual(c.shape); // dims 的 own 键集/值逐字无损
        const logical = validateLogicalSnapshot(fx.derived, snapshot);
        expect(logical.ok, `快照必须通过全量逻辑校验（issues: ${logical.ok ? '' : JSON.stringify(logical.issues)}）`).toBe(true);
        expect(expectReadValue(doc, ['shape'])).toEqual(c.shape);
      });
    }
  }

  for (const c of SHAPE_CASES) {
    it(`声明序翻转不改变快照投影：${c.name}`, () => {
      const circleFirstDoc = documentWithShape(NESTED_CIRCLE_FIRST, c.shape);
      const rectFirstDoc = documentWithShape(NESTED_RECT_FIRST, c.shape);
      const circleFirst = shapeSnapshot(expectExtractOk(extractYjsSnapshot(NESTED_CIRCLE_FIRST.derived, circleFirstDoc)));
      const rectFirst = shapeSnapshot(expectExtractOk(extractYjsSnapshot(NESTED_RECT_FIRST.derived, rectFirstDoc)));
      expect(circleFirst).toEqual(c.shape);
      expect(rectFirst).toEqual(c.shape);
      expect(circleFirst, '同一合法数据的快照投影不得随成员声明序翻转').toEqual(rectFirst);
    });
  }
});

describe('D-array. 嵌套 Y.Array 同键异元素形：按下标逐元素深合并（owner 裁决 ②）', () => {
  const PART_B: Record<string, unknown> = { kind: 'b', items: [{ y: 1 }] };
  it('a-first（真实成员 b 在后）→ items[0] 无损 + validate ok', () => {
    const doc = documentWithPart(NESTED_ARRAY_A_FIRST, PART_B);
    const snapshot = expectExtractOk(extractYjsSnapshot(NESTED_ARRAY_A_FIRST.derived, doc));
    expect(partSnapshot(snapshot)).toEqual(PART_B);
    expect(validateLogicalSnapshot(NESTED_ARRAY_A_FIRST.derived, snapshot).ok).toBe(true);
  });
  it('b-first（真实成员在前，负控）→ items[0] 无损 + validate ok', () => {
    const doc = documentWithPart(NESTED_ARRAY_B_FIRST, PART_B);
    const snapshot = expectExtractOk(extractYjsSnapshot(NESTED_ARRAY_B_FIRST.derived, doc));
    expect(partSnapshot(snapshot)).toEqual(PART_B);
    expect(validateLogicalSnapshot(NESTED_ARRAY_B_FIRST.derived, snapshot).ok).toBe(true);
  });
  it('声明序翻转不改变数组投影', () => {
    const aFirst = partSnapshot(expectExtractOk(extractYjsSnapshot(
      NESTED_ARRAY_A_FIRST.derived, documentWithPart(NESTED_ARRAY_A_FIRST, PART_B),
    )));
    const bFirst = partSnapshot(expectExtractOk(extractYjsSnapshot(
      NESTED_ARRAY_B_FIRST.derived, documentWithPart(NESTED_ARRAY_B_FIRST, PART_B),
    )));
    expect(aFirst).toEqual(PART_B);
    expect(bFirst).toEqual(PART_B);
    expect(aFirst).toEqual(bFirst);
  });
});

// ───────────── E. 非法数据仲裁零翻转（全拒 / 全软拒） ─────────────

describe('E. 非法数据仲裁不变（合并只作用于「≥1 成员接受」路径）', () => {
  it('全拒 → 声明序首个真 issue（path/expected/actual 逐字不变）', () => {
    const fx = compileFixture(
      'issue482-arb-reject@1',
      'type ROOT = { u: { a?: YLeaf<string> } | YArray<YLeaf<string>> };',
    );
    const doc = new Y.Doc();
    doc.getMap('ROOT').set('u', ['x']); // member0 载体前置判定拒 + 真 issue；member1 载体拒
    const ex = extractYjsSnapshot(fx.derived, doc);
    expect(ex.ok).toBe(false);
    if (ex.ok) throw new Error('unreachable');
    expect(ex.issues).toHaveLength(1);
    const issue = ex.issues[0];
    expect(issue).toBeDefined();
    if (issue === undefined) throw new Error('unreachable');
    expect(issue.path).toEqual(['u']);
    expect(issue.expected).toBe('Y.Map');
    expect(issue.actual).toBe('plain value');
  });

  it('全软拒 → 回退成员 0 提交提取（含成员 0 独有在场字段，而非成员 1 视角）', () => {
    const fx = compileFixture(
      'issue482-arb-soft@1',
      'type ROOT = { u: { a: number; m0?: string } | { b: number } };',
    );
    const doc = new Y.Doc();
    const u = new Y.Map<unknown>();
    doc.getMap('ROOT').set('u', u);
    u.set('m0', 'v0'); // 两名成员均缺必填（a / b）→ 全软拒；回退成员 0 应保留 m0
    const ex = extractYjsSnapshot(fx.derived, doc);
    const snapshot = expectExtractOk(ex);
    expect(snapshot).toEqual({ u: { m0: 'v0' } });
  });
});

describe('E-0. 键空间边界（owner 裁决 ①：成员视角并集；含「本票不修」范围边界负控）', () => {
  it('Record 与对象成员均可接受 → 动态键属于 Record 成员视角：两种声明序快照均为 {a,k}', () => {
    const variants = [
      compileFixture('issue482-record-first@1', 'type ROOT = Record<string, YLeaf<string>> | { a: YLeaf<string>; extra?: YLeaf<string> };'),
      compileFixture('issue482-object-first@1', 'type ROOT = { a: YLeaf<string>; extra?: YLeaf<string> } | Record<string, YLeaf<string>>;'),
    ];
    for (const fx of variants) {
      const doc = new Y.Doc();
      const root = doc.getMap('ROOT');
      root.set('a', 'x');
      root.set('k', 'y'); // k 由 Record 成员视角声明（联合键空间 = 所有成员字段并集）
      const snapshot = expectExtractOk(extractYjsSnapshot(fx.derived, doc));
      expect(snapshot).toEqual({ a: 'x', k: 'y' });
    }
  });

  it('范围边界（本票不修）：未被任何成员声明的键仍不进快照——D4 既有口径、pre-existing', () => {
    const fx = compileFixture(
      'issue482-undeclared-key@1',
      'type ROOT = { u: { a?: YLeaf<string> } | { b?: YLeaf<string> } };',
    );
    const doc = new Y.Doc();
    const u = new Y.Map<unknown>();
    doc.getMap('ROOT').set('u', u);
    u.set('a', 'x');
    u.set('legacy', 'old'); // 两名成员都未声明 legacy → 不得进快照
    const snapshot = expectExtractOk(extractYjsSnapshot(fx.derived, doc));
    expect(snapshot).toEqual({ u: { a: 'x' } });
  });
});

// ───────────── F. INV-4 回归锚：判别式对提取器是死数据 ─────────────

describe('F. INV-4：剥离/篡改 discriminator 的派生物上 extractYjsSnapshot 输出逐字节不变', () => {
  it('合法 union 数据（failed enrichment，当前有损场景）+ 非法 union 数据：剥离/改坏缓存均零影响', () => {
    expect(countDiscriminatorNodes(CONTENT.derived), 'fixture 前置：派生物必须带判别式缓存').toBeGreaterThan(0);

    const legalDoc = documentWithContent(CONTENT, FAILED_ENRICHMENT_CONTENT);
    const illegalDoc = new Y.Doc();
    illegalDoc.getMap('ROOT').set('messages', ['not-a-map']); // 结构错位 → 错误输出面也须与判别式无关

    const stripped = derivativeClone(CONTENT.derived);
    stripDiscriminatorNodes(stripped);
    expect(countDiscriminatorNodes(stripped), '剥离后不得残留 discriminator 节点').toBe(0);

    const corrupted = derivativeClone(CONTENT.derived);
    expect(corruptDiscriminatorByValue(corrupted), 'fixture 前置：至少一个 byValue 项被改指').toBeGreaterThan(0);

    for (const [name, doc] of [['合法', legalDoc], ['非法', illegalDoc]] as const) {
      const baseline = JSON.stringify(extractYjsSnapshot(CONTENT.derived, doc));
      expect(
        JSON.stringify(extractYjsSnapshot(stripped, doc)),
        `${name}文档：剥离 discriminator 后输出必须逐字节不变`,
      ).toBe(baseline);
      expect(
        JSON.stringify(extractYjsSnapshot(corrupted, doc)),
        `${name}文档：篡改判别式缓存后输出必须逐字节不变`,
      ).toBe(baseline);
    }
  });
});

// ───────────── G. 提取快照键集 ≡ readLogicalValueAtPath 读回投影键集 ─────────────

describe('G. 提取快照键集与 readLogicalValueAtPath 读回投影键集一致（值域差异仍按 D9 拒绝）', () => {
  for (const c of CONTENT_CASES) {
    it(`键集一致：${c.name}`, () => {
      const doc = documentWithContent(CONTENT, c.content);
      const snapshot = expectExtractOk(extractYjsSnapshot(CONTENT.derived, doc));
      const readBack = expectReadValue(doc, ['messages', 'm1', 'content']);
      expect(projectionShape(contentSnapshot(snapshot))).toEqual(projectionShape(readBack));
    });
  }

  it('键集一致：嵌套 rect-first + circle 数据', () => {
    const doc = documentWithShape(NESTED_RECT_FIRST, CIRCLE_SHAPE);
    const snapshot = expectExtractOk(extractYjsSnapshot(NESTED_RECT_FIRST.derived, doc));
    expect(projectionShape(shapeSnapshot(snapshot))).toEqual(projectionShape(expectReadValue(doc, ['shape'])));
  });

  it('D9 值域差异仍拒绝：extract 报 plain value/bigint，read 报 PATH_NOT_ALLOWED（键集相等不越过值域）', () => {
    const fx = compileFixture('issue482-d9@1', 'type ROOT = { u: { a: string } | { b: number } };');
    const doc = new Y.Doc();
    const u = new Y.Map<unknown>();
    doc.getMap('ROOT').set('u', u);
    u.set('b', 10n); // JSON 域外（bigint）：D9② 真 issue，绝不作 ok:true 快照
    const ex = extractYjsSnapshot(fx.derived, doc);
    expect(ex.ok).toBe(false);
    if (!ex.ok) {
      expect(ex.issues).toHaveLength(1);
      const issue = ex.issues[0];
      expect(issue).toBeDefined();
      if (issue !== undefined) {
        expect(issue.path).toEqual(['u', 'b']);
        expect(issue.expected).toBe('plain value');
        expect(issue.actual).toBe('bigint');
      }
    }
    const read = readLogicalValueAtPath(doc, ['u', 'b']);
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.code).toBe('PATH_NOT_ALLOWED');
  });
});
