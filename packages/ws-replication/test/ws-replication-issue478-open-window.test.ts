/**
 * issue #478 验收契约 —— Peer OPEN 在途窗口 `limits.maxConcurrentOpensPerConnection`
 * （ADR 0036 tracer bullet）。
 *
 * 契约面（`wiki/raw/task_478_sa6_acceptance_contract.md`）：
 * - 窗口上界 = `limits.maxConcurrentOpensPerConnection`（缺省 4 = Edge 并发 OPEN 上界，
 *   结构守卫锁步）；在途口径派生自 controller `state === 'opening'`；排队 target 留在
 *   `targeted` 且不武装 open timer；释放单点 = `setState` 离开 `opening`；泵按 controller
 *   插入序（= `addTarget` 序）FIFO；泵守卫 `connState === 'ready' && !goawayActive`。
 * - 用例 ⑩（事故复现：7 活跃 target 对 edge 工厂 Hub 重连不再 1008）、①（10 target 首 tick
 *   `opening` ≤ 4）、②（逐个放行 OPEN_OK 的 FIFO 泵）、⑥（≤4 target 逐字不变负控）、
 *   ⑧（可配置生效）、⑨（非法值响亮 / 插件路径接纳）、C1–C4（窗口/泵/释放矩阵）、
 *   O7（Hub 不读新键 / peer 不 clamp 跨端错配负控）、C11（观测面与 wire 型别零变化）。
 *
 * 纪律（C13）：只断言外部行为（wire 帧/close code/observer 事件/`getNamespaceState` 投影/
 * 构造期 `TypeError`）；零源码 grep（唯一例外 = 结构守卫深 import 的导出常量
 * `MAX_CONCURRENT_OPEN_ADMISSIONS`，先例 issue450）；零 skip/only/todo；零 mock 被测对象
 * （真 peer、真 Registry/Runtime、真 `createHubReplicationEdge` + `createHubSessionHost`）；
 * 只用既有 driver 缝（`boot()` / `createHub` / `wrapHubRegistry` / `limits` / `peerObserver` /
 * `advanceMs` / `waitFor:'none'` / `start:false` / `settle` / `settleUntil`），零新生产缝。
 *
 * 红灯先行：本文件在改前 HEAD 上运行并留档（`wiki/raw/task_478_sa3_red_evidence.md`）；
 * 新键在实现前不在 `ReplicationLimits` 类型面，故配置键断言经 `Record` 投影 / `withLimit`
 * cast 先行（issue299 既有契约先行模式，不是放宽断言）。
 */
import { Context } from '@deepseek-ai/cordis';
import { describe, expect, it, vi } from 'vitest';
import { provideClock } from '@nomicore/clock';
import { provideInstance } from '@nomicore/instance';
import { provideNomicoreRegistry } from '@nomicore/namespace-registry';
import type { NamespaceRegistry } from '@nomicore/namespace-registry';
import {
  DEFAULT_REPLICATION_LIMITS,
  createHubReplication,
  createHubReplicationEdge,
  createHubReplicationPlugin,
  createPeerReplication,
  createPeerReplicationPlugin,
  requirePeerReplication,
  type DuplexTransport,
  type HubReplication,
  type HubReplicationOptions,
  type HubNamespaceSessionSink,
  type PeerNamespaceState,
  type PeerReplicationOptions,
  type ReplicationLimits,
  type ReplicationObserver,
  type ReplicationObserverEvent,
} from '@nomicore/ws-replication';
import { createMemoryDuplexTransport } from '@nomicore/ws-replication/testing';
import { decodeMessage, encodeMessage } from '@nomicore/replication-protocol';
import { advanceMs, boot, type Run } from './driver.js';
import {
  HUB_INSTANCE,
  HUB_OWNER,
  PEER_INSTANCE,
  PEER_OWNER,
  makeHubNamespace,
  settle,
  settleUntil,
} from './harness.js';
import { makeShardedReplicationFacade } from './issue424-sharded-hub.js';
import { MAX_CONCURRENT_OPEN_ADMISSIONS } from '../src/hub-edge-host.js';

// ═══════════════════════════ 契约常量（规范字面量先行） ═══════════════════════════

/** ADR 0036 决策 1：缺省 4（= Edge 并发 OPEN 上界，结构守卫锁步）。 */
const DEFAULT_MAX_CONCURRENT_OPENS = 4;
/** 事故阈值：Edge 上界 4 + 1 ⇒ 第 5 个同 tick 在途 OPEN 必 1008（contract §3.2）。 */
const INCIDENT_TARGET_COUNT = 7;
/** 契约 ⑩/①/② 的 10 target 规模。 */
const TEN_TARGET_COUNT = 10;
/** 虚拟退避（M3）：`random:()=>0` ⇒ 重连 delay 0；`advanceMs(200)` 覆盖首拨段。 */
const FAST_BACKOFF = { baseMs: 5, maxMs: 20, resetAfterMs: 500 } as const;
/** 虚拟退避（C3-timeout）：0.999 × 5ms ≈ 4.995ms 落在 `advanceMs(openTimeoutMs+1)` 之外，
 *  使「超时收口后、重拨前」的取样点确定。 */
const SLOW_BACKOFF = { baseMs: 5, maxMs: 20, resetAfterMs: 500 } as const;

const NS_STATES: readonly PeerNamespaceState[] = [
  'targeted',
  'opening',
  'bootstrapping',
  'reconciling',
  'live',
  'needs-resync',
  'closing',
  'closed',
  'conflicted',
  'failed',
  'disconnected',
];

// ═══════════════════════════ 局部 fixture 助手（测试文件内闭包；零新生产缝） ═══════════════════════════

type ChanEvent = Extract<ReplicationObserverEvent, { type: 'channel-state-changed' }>;

function makeRecorder(): {
  readonly events: ReplicationObserverEvent[];
  readonly observer: ReplicationObserver;
} {
  const events: ReplicationObserverEvent[] = [];
  return {
    events,
    observer: (event: ReplicationObserverEvent): void => {
      events.push(event);
    },
  };
}

function channelEdges(
  events: readonly ReplicationObserverEvent[],
  side: 'peer' | 'hub',
): ChanEvent[] {
  return events.filter(
    (event): event is ChanEvent =>
      event.type === 'channel-state-changed' && event.side === side,
  );
}

/** 第 `generation` 次 `connection-state-changed{side:'peer',to:'ready'}` 之后的 channel 边沿。 */
function channelEdgesAfterReady(
  events: readonly ReplicationObserverEvent[],
  generation: number,
): ChanEvent[] {
  let readyCount = 0;
  const out: ChanEvent[] = [];
  for (const event of events) {
    if (event.type === 'connection-state-changed' && event.side === 'peer' && event.to === 'ready') {
      readyCount += 1;
      continue;
    }
    if (readyCount >= generation && event.type === 'channel-state-changed' && event.side === 'peer') {
      out.push(event);
    }
  }
  return out;
}

/** namespaceId → `ns<i>` 稳定标签（按 `addTarget` 序）。 */
function makeLabels(ids: readonly string[]): (namespaceId: string) => string {
  const index = new Map(ids.map((id, i) => [id, i + 1] as const));
  return (namespaceId: string): string => {
    const n = index.get(namespaceId);
    return n === undefined ? namespaceId.slice(0, 10) : `ns${n}`;
  };
}

function edgeChannelSequence(
  edges: readonly ChanEvent[],
  labelOf: (namespaceId: string) => string,
): string[] {
  return edges.map((edge) => `${labelOf(edge.namespaceId)}:${edge.from}>${edge.to}`);
}

function openingEdgesOf(
  edges: readonly ChanEvent[],
  labelOf: (namespaceId: string) => string,
): string[] {
  return edges
    .filter((edge) => edge.from === 'targeted' && edge.to === 'opening')
    .map((edge) => labelOf(edge.namespaceId));
}

/** 事件流重放：任一时刻处于 `opening` 的 controller 数峰值（同态早退保证边沿恰一次）。 */
function peakOpening(edges: readonly ChanEvent[]): number {
  let current = 0;
  let peak = 0;
  for (const edge of edges) {
    if (edge.from === 'opening') current -= 1;
    if (edge.to === 'opening') current += 1;
    peak = Math.max(peak, current);
  }
  return peak;
}

/** per-namespace Hub 侧 `registry.open` gate（`wrapHubRegistry` 闭包；O8 形状、非生产缝）。 */
interface OpenGate {
  wrap(registry: NamespaceRegistry): NamespaceRegistry;
  arm(): void;
  disarm(): void;
  release(namespaceId: string): void;
  releaseAll(): void;
  pending(namespaceId: string): number;
}

function makeOpenGate(): OpenGate {
  let armed = false;
  const waiters = new Map<string, Array<() => void>>();
  const enqueue = (namespaceId: string): Promise<void> =>
    new Promise<void>((resolve) => {
      const queue = waiters.get(namespaceId) ?? [];
      queue.push(resolve);
      waiters.set(namespaceId, queue);
    });
  return {
    wrap(registry: NamespaceRegistry): NamespaceRegistry {
      return new Proxy(registry, {
        get(target, property, receiver) {
          if (property === 'open') {
            return async (...args: unknown[]): Promise<unknown> => {
              const namespaceId = String(args[1]);
              if (armed) await enqueue(namespaceId);
              return (target.open as (...inner: unknown[]) => Promise<unknown>)(...args);
            };
          }
          const value = Reflect.get(target, property, receiver) as unknown;
          return typeof value === 'function'
            ? (value as (...inner: unknown[]) => unknown).bind(target)
            : value;
        },
      });
    },
    arm() {
      armed = true;
    },
    disarm() {
      armed = false;
    },
    release(namespaceId: string) {
      const queue = waiters.get(namespaceId);
      if (queue === undefined || queue.length === 0) {
        throw new Error(`fixture: namespace ${namespaceId} 无挂起 registry.open 可放行`);
      }
      const resolve = queue.shift();
      resolve?.();
    },
    releaseAll() {
      for (const queue of waiters.values()) {
        while (queue.length > 0) queue.shift()?.();
      }
    },
    pending(namespaceId: string) {
      return waiters.get(namespaceId)?.length ?? 0;
    },
  };
}

/** 既有 driver 缝组合：公共 `createHubReplicationEdge` + `createHubSessionHost`（adopt 形态）。 */
const edgeShim = (options: HubReplicationOptions): HubReplication =>
  makeShardedReplicationFacade(options).replication;

/** 新建 `count` 个 Hub namespace 并逐个 `addTarget`（返回按 addTarget 序的 namespaceId）。 */
async function appendTargets(run: Run, count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const fixture = await makeHubNamespace(run.hubNode, { owner: HUB_OWNER });
    ids.push(fixture.namespaceId);
  }
  for (const namespaceId of ids) {
    run.peer.addTarget({ namespaceId, localOwner: PEER_OWNER });
  }
  return ids;
}

/**
 * 在 `boot({start:false})` 的 run 上补齐 target 到 `count` 个（ns1 = boot namespace，
 * ns2..nsN = 新建 Hub namespace），返回按 `addTarget` 序排列的 namespaceId。
 */
async function addTargets(run: Run, count: number): Promise<string[]> {
  return [run.nsId, ...(await appendTargets(run, count - 1))];
}

function statesOf(run: Run, ids: readonly string[]): Array<PeerNamespaceState | undefined> {
  return ids.map((namespaceId) => run.peer.getNamespaceState(namespaceId));
}

function countState(run: Run, ids: readonly string[], state: PeerNamespaceState): number {
  return statesOf(run, ids).filter((value) => value === state).length;
}

function openingCount(run: Run, ids: readonly string[]): number {
  return countState(run, ids, 'opening');
}

function allLive(run: Run, ids: readonly string[]): boolean {
  return ids.every((namespaceId) => run.peer.getNamespaceState(namespaceId) === 'live');
}

function peerKinds(run: Run, wireIndex = -1): string[] {
  const wire = wireIndex < 0 ? run.wires[run.wires.length - 1] : run.wires[wireIndex];
  if (wire === undefined) throw new Error('fixture: 无 wire');
  return wire.peerToHub.map((bytes) => decodeMessage(bytes).message.kind);
}

function hubKinds(run: Run, wireIndex = -1): string[] {
  const wire = wireIndex < 0 ? run.wires[run.wires.length - 1] : run.wires[wireIndex];
  if (wire === undefined) throw new Error('fixture: 无 wire');
  return wire.hubToPeer.map((bytes) => decodeMessage(bytes).message.kind);
}

function hubErrorCodes(run: Run, wireIndex = -1): string[] {
  const wire = wireIndex < 0 ? run.wires[run.wires.length - 1] : run.wires[wireIndex];
  if (wire === undefined) throw new Error('fixture: 无 wire');
  const codes: string[] = [];
  for (const bytes of wire.hubToPeer) {
    const message = decodeMessage(bytes).message;
    if (message.kind === 'ERROR') codes.push(message.code);
  }
  return codes;
}

/** 放行一个 ns 的 Hub gate（先等 gate 挂起，避免时序竞态）并排空微任务。 */
async function releaseGate(gate: OpenGate, namespaceId: string, labelOf: (id: string) => string): Promise<void> {
  await settleUntil(() => gate.pending(namespaceId) > 0, `gate ${labelOf(namespaceId)} 挂起`);
  gate.release(namespaceId);
  await settle();
}

// ═══════════════════════════ ⑩ 事故复现（改前必红 → 改后必绿） ═══════════════════════════

describe('issue #478 ⑩：事故复现——≥5 活跃 target 对 edge 工厂 Hub 重连不再被 1008 断连', () => {
  it('⑩（重连形态）：7 活跃 target 重连 → 连接 ready、零 close/ERROR、首 tick OPEN ≤4、按序全部 live', async () => {
    const recorder = makeRecorder();
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      random: () => 0,
      backoff: FAST_BACKOFF,
      peerObserver: recorder.observer,
      createHub: edgeShim,
      wrapHubRegistry: gate.wrap,
    });
    // 事故前置：7 个 target 全部 live。改前 HEAD 上「7 个一次性 addTarget 后 start」的
    // 首连接本身就是同一 burst（1008），无法到达「重连」形态；故先让前 4 个 live，再在
    // ready 态追加后 3 个（每次 addTarget 的在途 ≤4，改前 HEAD 亦合法），使红灯落在
    // 「重连 burst」入口而非 fixture（契约 §5.5 的用例意图）。
    const firstIds = await addTargets(run, DEFAULT_MAX_CONCURRENT_OPENS);
    let labelOf = makeLabels(firstIds);
    gate.disarm();
    run.peer.start();
    try {
      await settleUntil(
        () => run.connectionState() === 'ready' && allLive(run, firstIds),
        `首连接前 4 target live（当前 ${String(statesOf(run, firstIds))}）`,
      );
      const appended = await appendTargets(run, INCIDENT_TARGET_COUNT - firstIds.length);
      const ids = [...firstIds, ...appended];
      labelOf = makeLabels(ids); // 后 3 个 target 追加进标签表
      await settleUntil(
        () => run.connectionState() === 'ready' && allLive(run, ids),
        `首连接 7 target live（当前 ${String(statesOf(run, ids))}）`,
      );
      expect(run.wires).toHaveLength(1);
      expect(hubErrorCodes(run)).toEqual([]);

      // 事故形态：首连接全 live 后网络级失联；重连时把 Hub 侧会话解析（registry.open）扣住。
      gate.arm();
      run.wire.closePeerSide(1006, 'network lost');
      await settleUntil(() => run.connectionState() === 'backoff', '断线进入 backoff');
      await advanceMs(run, 200);
      await settleUntil(() => run.wires.length >= 2, '第二条 wire 建立');
      await settle();

      // 事故五面（契约 §5.5 改前红灯断言 1–5）：改前 HEAD 实际 =
      // connectionState 'blocked' / close {1008} / 1×CONNECTION_POLICY_VIOLATION /
      // 7×OPEN / 7×disconnected；改后必须全部为右侧期望。
      const observation = {
        connectionState: run.connectionState(),
        peerSideCloseInfo: run.wire.peerSideCloseInfo,
        connectionErrorCodes: hubErrorCodes(run),
        firstTickOpens: peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        states: statesOf(run, ids),
      };
      expect(observation, '⑩ 事故五面：连接 ready、零 close、零连接级 ERROR、首 tick 4 OPEN、4 opening+3 targeted').toEqual({
        connectionState: 'ready',
        peerSideCloseInfo: undefined,
        connectionErrorCodes: [],
        firstTickOpens: ['OPEN_NAMESPACE', 'OPEN_NAMESPACE', 'OPEN_NAMESPACE', 'OPEN_NAMESPACE'],
        states: ['opening', 'opening', 'opening', 'opening', 'targeted', 'targeted', 'targeted'],
      });

      // 按 addTarget 序逐个放行 Hub 侧 OPEN_OK：释放一个 → 对应 ns 离开 opening，
      // 队首 waiting target 补位；全程 opening ≤ 4。
      const edgesBefore = channelEdgesAfterReady(recorder.events, 2).length;
      for (let index = 0; index < ids.length; index += 1) {
        const namespaceId = ids[index];
        if (namespaceId === undefined) throw new Error('fixture: ids 索引越界');
        await releaseGate(gate, namespaceId, labelOf);
        expect(
          run.peer.getNamespaceState(namespaceId),
          `${labelOf(namespaceId)} 放行后必须离开 opening`,
        ).not.toBe('opening');
        expect(openingCount(run, ids), '任一时刻 opening ≤ 窗口').toBeLessThanOrEqual(
          DEFAULT_MAX_CONCURRENT_OPENS,
        );
      }
      await settleUntil(() => allLive(run, ids), `重连后 7 target 全部 live（当前 ${String(statesOf(run, ids))}）)`);

      expect(run.connectionState(), '全部到达 live 后连接仍 ready').toBe('ready');
      expect(run.wire.peerSideCloseInfo).toBeUndefined();
      expect(hubErrorCodes(run)).toEqual([]);

      const edges = channelEdgesAfterReady(recorder.events, 2);
      // 每个 ns 的 targeted→opening 边恰一次，且按 addTarget 序（含首 tick 四个）。
      expect(openingEdgesOf(edges, labelOf)).toEqual(['ns1', 'ns2', 'ns3', 'ns4', 'ns5', 'ns6', 'ns7']);
      expect(peakOpening(edges), 'observer 重放 opening 峰值 ≤ 4').toBeLessThanOrEqual(
        DEFAULT_MAX_CONCURRENT_OPENS,
      );
      expect(edges.length).toBeGreaterThan(edgesBefore);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);

  it('⑩（变体：首次 ready burst）：7 target 从 start:false 起连 → 连接 ready、首 tick 4 OPEN、无 1008', async () => {
    const recorder = makeRecorder();
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      random: () => 0,
      backoff: FAST_BACKOFF,
      peerObserver: recorder.observer,
      createHub: edgeShim,
      wrapHubRegistry: gate.wrap,
    });
    const ids = await addTargets(run, INCIDENT_TARGET_COUNT);
    gate.arm();
    run.peer.start();
    try {
      await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
      await settle();
      const observation = {
        connectionState: run.connectionState(),
        peerSideCloseInfo: run.wire.peerSideCloseInfo,
        connectionErrorCodes: hubErrorCodes(run),
        firstTickOpens: peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        states: statesOf(run, ids),
      };
      expect(observation, '⑩ 变体事故五面（首次 ready burst）').toEqual({
        connectionState: 'ready',
        peerSideCloseInfo: undefined,
        connectionErrorCodes: [],
        firstTickOpens: ['OPEN_NAMESPACE', 'OPEN_NAMESPACE', 'OPEN_NAMESPACE', 'OPEN_NAMESPACE'],
        states: ['opening', 'opening', 'opening', 'opening', 'targeted', 'targeted', 'targeted'],
      });
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);
});

// ═══════════════════════════ ① 在途上界与排队投影 ═══════════════════════════

describe('issue #478 ①：10 target + Hub OPEN_OK 延迟——在途 ≤ 窗口、其余恒 targeted', () => {
  it('①：首 tick 恰 4 opening + 6 targeted + 4 OPEN；gates 保持后不再新增 OPEN、零 ERROR/close', async () => {
    const recorder = makeRecorder();
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      peerObserver: recorder.observer,
      createHub: edgeShim,
      wrapHubRegistry: gate.wrap,
    });
    const ids = await addTargets(run, TEN_TARGET_COUNT);
    const labelOf = makeLabels(ids);
    gate.arm();
    run.peer.start();
    try {
      await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
      await settle();
      const observation = {
        connectionState: run.connectionState(),
        peerSideCloseInfo: run.wire.peerSideCloseInfo,
        connectionErrorCodes: hubErrorCodes(run),
        openFrames: peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE').length,
        opening: countState(run, ids, 'opening'),
        targeted: countState(run, ids, 'targeted'),
        disconnected: countState(run, ids, 'disconnected'),
        failed: countState(run, ids, 'failed'),
      };
      expect(observation, '① 首 tick：4 opening / 6 targeted / 4 OPEN / ready / 零 ERROR').toEqual({
        connectionState: 'ready',
        peerSideCloseInfo: undefined,
        connectionErrorCodes: [],
        openFrames: DEFAULT_MAX_CONCURRENT_OPENS,
        opening: DEFAULT_MAX_CONCURRENT_OPENS,
        targeted: TEN_TARGET_COUNT - DEFAULT_MAX_CONCURRENT_OPENS,
        disconnected: 0,
        failed: 0,
      });
      // 同 tick：ns1..ns4 opening，ns5..ns10 targeted（addTarget 序）。
      expect(statesOf(run, ids)).toEqual([
        'opening',
        'opening',
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
        'targeted',
        'targeted',
        'targeted',
      ]);
      // gates 全保持：再排空也不会出现第 5 个 OPEN / 新 opening。
      await settle();
      await settle();
      expect(peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE')).toHaveLength(
        DEFAULT_MAX_CONCURRENT_OPENS,
      );
      expect(openingCount(run, ids)).toBe(DEFAULT_MAX_CONCURRENT_OPENS);
      // observer 重放：任一 channel-state-changed 之后的 opening 计数恒 ≤ 4。
      expect(peakOpening(channelEdges(recorder.events, 'peer'))).toBeLessThanOrEqual(
        DEFAULT_MAX_CONCURRENT_OPENS,
      );
      expect(openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf).slice(0, 4)).toEqual([
        'ns1',
        'ns2',
        'ns3',
        'ns4',
      ]);
      expect(
        openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf),
        '未放行槽位时不得出现第 5 个 targeted→opening',
      ).toHaveLength(DEFAULT_MAX_CONCURRENT_OPENS);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ ② FIFO 泵 ═══════════════════════════

describe('issue #478 ②：逐个放行 OPEN_OK 的 FIFO 泵', () => {
  it('②：按 addTarget 序逐个放行 → ns(i+4) 补位，targeted→opening 序列 = ns1..ns10 各一次，最终全 live', async () => {
    const recorder = makeRecorder();
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      peerObserver: recorder.observer,
      createHub: edgeShim,
      wrapHubRegistry: gate.wrap,
    });
    const ids = await addTargets(run, TEN_TARGET_COUNT);
    const labelOf = makeLabels(ids);
    gate.arm();
    run.peer.start();
    try {
      await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
      await settle();
      expect(openingCount(run, ids), '初始 4 opening').toBe(DEFAULT_MAX_CONCURRENT_OPENS);
      expect(countState(run, ids, 'targeted'), '初始 6 targeted').toBe(
        TEN_TARGET_COUNT - DEFAULT_MAX_CONCURRENT_OPENS,
      );

      for (let index = 0; index < ids.length; index += 1) {
        const namespaceId = ids[index];
        if (namespaceId === undefined) throw new Error('fixture: ids 索引越界');
        await releaseGate(gate, namespaceId, labelOf);
        expect(
          run.peer.getNamespaceState(namespaceId),
          `${labelOf(namespaceId)} 放行后必须离开 opening`,
        ).not.toBe('opening');
        const replacement = ids[index + DEFAULT_MAX_CONCURRENT_OPENS];
        if (replacement !== undefined) {
          await settleUntil(
            () => run.peer.getNamespaceState(replacement) === 'opening',
            `${labelOf(replacement)} 补位 opening（当前 ${String(run.peer.getNamespaceState(replacement))}）`,
          );
          expect(
            openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf).filter(
              (label) => label === labelOf(replacement),
            ),
            `${labelOf(replacement)} 的 targeted→opening 恰一次`,
          ).toHaveLength(1);
        }
        expect(openingCount(run, ids), '任一时刻 opening ≤ 4').toBeLessThanOrEqual(
          DEFAULT_MAX_CONCURRENT_OPENS,
        );
      }

      await settleUntil(() => allLive(run, ids), `10 target 全 live（当前 ${String(statesOf(run, ids))}）`);
      expect(run.connectionState()).toBe('ready');
      expect(run.wire.peerSideCloseInfo).toBeUndefined();
      expect(hubErrorCodes(run)).toEqual([]);
      expect(
        openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf),
        'targeted→opening 序列 = addTarget 序，各恰一次',
      ).toEqual([
        'ns1',
        'ns2',
        'ns3',
        'ns4',
        'ns5',
        'ns6',
        'ns7',
        'ns8',
        'ns9',
        'ns10',
      ]);
      expect(peakOpening(channelEdges(recorder.events, 'peer'))).toBeLessThanOrEqual(
        DEFAULT_MAX_CONCURRENT_OPENS,
      );
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);
});

// ═══════════════════════════ ⑥ ≤4 target 负控（逐字不变；改前改后都绿） ═══════════════════════════

/**
 * ⑥(a) 完整金标（M9：改前 HEAD 采集后冻结；实现不得反向填充）。
 * 采集自 `d75bfff`：4 target fresh connect（edge 工厂 shim、无 gate、`start:false`）。
 */
const GOLD_4_PEER_KINDS: readonly string[] = [
  'HELLO',
  'OPEN_NAMESPACE',
  'OPEN_NAMESPACE',
  'OPEN_NAMESPACE',
  'OPEN_NAMESPACE',
  'BOOTSTRAP_ACK',
  'SYNC_STEP1',
  'BOOTSTRAP_ACK',
  'SYNC_STEP1',
  'BOOTSTRAP_ACK',
  'SYNC_STEP1',
  'BOOTSTRAP_ACK',
  'SYNC_STEP1',
  'SYNC_STEP2',
  'SYNC_STEP2',
  'SYNC_STEP2',
  'SYNC_STEP2',
  'SYNC_APPLIED',
  'SYNC_APPLIED',
  'SYNC_APPLIED',
  'SYNC_APPLIED',
];
const GOLD_4_HUB_KINDS: readonly string[] = [
  'HELLO_ACK',
  'OPEN_OK',
  'BOOTSTRAP_SNAPSHOT',
  'OPEN_OK',
  'BOOTSTRAP_SNAPSHOT',
  'OPEN_OK',
  'BOOTSTRAP_SNAPSHOT',
  'OPEN_OK',
  'BOOTSTRAP_SNAPSHOT',
  'SYNC_STEP1',
  'SYNC_STEP2',
  'SYNC_STEP1',
  'SYNC_STEP2',
  'SYNC_STEP1',
  'SYNC_STEP2',
  'SYNC_STEP1',
  'SYNC_STEP2',
  'SYNC_APPLIED',
  'SYNC_APPLIED',
  'SYNC_APPLIED',
  'SYNC_APPLIED',
];
const GOLD_4_CHANNEL_EDGES: readonly string[] = [
  'ns1:targeted>opening',
  'ns2:targeted>opening',
  'ns3:targeted>opening',
  'ns4:targeted>opening',
  'ns1:opening>bootstrapping',
  'ns2:opening>bootstrapping',
  'ns3:opening>bootstrapping',
  'ns4:opening>bootstrapping',
  'ns1:bootstrapping>reconciling',
  'ns2:bootstrapping>reconciling',
  'ns3:bootstrapping>reconciling',
  'ns4:bootstrapping>reconciling',
  'ns1:reconciling>live',
  'ns2:reconciling>live',
  'ns3:reconciling>live',
  'ns4:reconciling>live',
];

describe('issue #478 ⑥：≤4 target 负控——OPEN 帧时序与 channel-state-changed 事件序逐字不变', () => {
  it('⑥(a)：fresh connect 4 target 的完整帧序 / 事件序与改前 HEAD 金标逐项 `toEqual`', async () => {
    const recorder = makeRecorder();
    const run = await boot({
      start: false,
      waitFor: 'none',
      random: () => 0.5,
      peerObserver: recorder.observer,
      createHub: edgeShim,
    });
    const ids = await addTargets(run, DEFAULT_MAX_CONCURRENT_OPENS);
    const labelOf = makeLabels(ids);
    run.peer.start();
    try {
      await settleUntil(() => allLive(run, ids), `4 target 全 live（当前 ${String(statesOf(run, ids))}）`);
      expect(peerKinds(run), 'peer→hub kind 序列逐项等于改前 HEAD 金标').toEqual(GOLD_4_PEER_KINDS);
      expect(hubKinds(run), 'hub→peer kind 序列逐项等于改前 HEAD 金标').toEqual(GOLD_4_HUB_KINDS);
      expect(
        edgeChannelSequence(channelEdges(recorder.events, 'peer'), labelOf),
        'channel-state-changed 完整序列逐项等于改前 HEAD 金标',
      ).toEqual(GOLD_4_CHANNEL_EDGES);

      // OPEN 帧时序：4 个 OPEN 全部早于首个 OPEN_OK；OPEN 的 target 序 = addTarget 序。
      const wire = run.wires[0];
      if (wire === undefined) throw new Error('fixture: 无 wire');
      const timelineKinds = wire.timeline.map(
        (entry) => `${entry.direction}:${decodeMessage(entry.bytes).message.kind}`,
      );
      const lastOpen = timelineKinds.lastIndexOf('peer-to-hub:OPEN_NAMESPACE');
      const firstOpenOk = timelineKinds.indexOf('hub-to-peer:OPEN_OK');
      expect(lastOpen).toBeGreaterThanOrEqual(0);
      expect(firstOpenOk).toBeGreaterThan(lastOpen);
      const openNamespaceIds = wire.peerToHub
        .map((bytes) => decodeMessage(bytes).message)
        .filter((message): message is Extract<typeof message, { kind: 'OPEN_NAMESPACE' }> =>
          message.kind === 'OPEN_NAMESPACE',
        )
        .map((message) => labelOf(message.namespaceId));
      expect(openNamespaceIds).toEqual(['ns1', 'ns2', 'ns3', 'ns4']);
    } finally {
      await settle();
    }
  }, 20_000);

  it('⑥(b)：ready 态 add 第 4 个 target 在同一同步段 targeted→opening + 恰一个 OPEN，不等待', async () => {
    const run = await boot({
      start: false,
      waitFor: 'none',
      random: () => 0.5,
      createHub: edgeShim,
    });
    const firstIds = await addTargets(run, DEFAULT_MAX_CONCURRENT_OPENS - 1);
    run.peer.start();
    await settleUntil(() => allLive(run, firstIds), '3 target 全 live');
    const opensBefore = peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE').length;
    const [added] = await appendTargets(run, 1);
    if (added === undefined) throw new Error('fixture: 追加 target 失败');
    // 同一同步段：addTarget 返回时已处于 opening（无排队、无 defer）。
    expect(run.peer.getNamespaceState(added)).toBe('opening');
    await settle();
    expect(peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE')).toHaveLength(opensBefore + 1);
    await settleUntil(() => run.peer.getNamespaceState(added) === 'live', '第 4 个 target live');
  }, 20_000);

  it('⑥(c)：≤4 target 重连 → 逐 controller 交错的 d→t / t→o 事件序（两阶段禁用于 ≤ 窗口）', async () => {
    const recorder = makeRecorder();
    const run = await boot({
      start: false,
      waitFor: 'none',
      random: () => 0,
      backoff: FAST_BACKOFF,
      peerObserver: recorder.observer,
      createHub: edgeShim,
    });
    const ids = await addTargets(run, DEFAULT_MAX_CONCURRENT_OPENS);
    const labelOf = makeLabels(ids);
    run.peer.start();
    try {
      await settleUntil(() => allLive(run, ids), '4 target 全 live');
      run.wire.closePeerSide(1006, 'network lost');
      await settleUntil(() => run.connectionState() === 'backoff', '断线进入 backoff');
      await advanceMs(run, 200);
      await settleUntil(
        () => run.wires.length >= 2 && run.connectionState() === 'ready',
        '第二条 wire ready',
      );
      await settleUntil(() => allLive(run, ids), '重连后 4 target 回 live');

      const edges = channelEdgesAfterReady(recorder.events, 2);
      expect(
        edgeChannelSequence(edges.slice(0, 2 * DEFAULT_MAX_CONCURRENT_OPENS), labelOf),
        '重连首 8 条 channel-state-changed 逐字 = 逐 controller 交错（d→t 后立即 t→o）',
      ).toEqual([
        'ns1:disconnected>targeted',
        'ns1:targeted>opening',
        'ns2:disconnected>targeted',
        'ns2:targeted>opening',
        'ns3:disconnected>targeted',
        'ns3:targeted>opening',
        'ns4:disconnected>targeted',
        'ns4:targeted>opening',
      ]);

      const wire2 = run.wires[1];
      if (wire2 === undefined) throw new Error('fixture: 无第二条 wire');
      const timelineKinds = wire2.timeline.map(
        (entry) => `${entry.direction}:${decodeMessage(entry.bytes).message.kind}`,
      );
      const lastOpen = timelineKinds.lastIndexOf('peer-to-hub:OPEN_NAMESPACE');
      const firstOpenOk = timelineKinds.indexOf('hub-to-peer:OPEN_OK');
      expect(lastOpen).toBeGreaterThanOrEqual(0);
      expect(firstOpenOk).toBeGreaterThan(lastOpen);
      expect(
        wire2.peerToHub.filter((bytes) => decodeMessage(bytes).message.kind === 'OPEN_NAMESPACE'),
        '重连首 tick 4 个 OPEN（窗口 4，≤ 窗口不排队）',
      ).toHaveLength(DEFAULT_MAX_CONCURRENT_OPENS);
      expect(hubErrorCodes(run, 1)).toEqual([]);
    } finally {
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ ⑧ 可配置生效（O3 拓扑：listen 单体 Hub） ═══════════════════════════

describe('issue #478 ⑧：`limits.maxConcurrentOpensPerConnection` 可配置生效（listen 单体 Hub，无 4 槽上界）', () => {
  it('⑧ N=2：首 tick 恰 2 opening + 8 targeted + 2 OPEN；逐个放行后 10 全 live', async () => {
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      limits: withLimit({ maxConcurrentOpensPerConnection: 2 }),
      wrapHubRegistry: gate.wrap,
    });
    const ids = await addTargets(run, TEN_TARGET_COUNT);
    const labelOf = makeLabels(ids);
    gate.arm();
    run.peer.start();
    try {
      await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
      await settle();
      expect(statesOf(run, ids).slice(0, 2), '首 tick 恰 2 opening（ns1, ns2）').toEqual([
        'opening',
        'opening',
      ]);
      expect(countState(run, ids, 'targeted'), '其余 8 target 恒 targeted').toBe(
        TEN_TARGET_COUNT - 2,
      );
      expect(peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'), '同 tick 恰 2 个 OPEN').toHaveLength(2);
      expect(run.connectionState()).toBe('ready');
      expect(hubErrorCodes(run)).toEqual([]);
      for (const namespaceId of ids) {
        await releaseGate(gate, namespaceId, labelOf);
      }
      await settleUntil(() => allLive(run, ids), `N=2：10 target 全 live（当前 ${String(statesOf(run, ids))}）`);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);

  it('⑧ N=10：首 tick 10 个全部 opening、0 targeted、10 OPEN（Hub 携带 10 不读、零 ERROR）', async () => {
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      limits: withLimit({ maxConcurrentOpensPerConnection: TEN_TARGET_COUNT }),
      wrapHubRegistry: gate.wrap,
    });
    const ids = await addTargets(run, TEN_TARGET_COUNT);
    const labelOf = makeLabels(ids);
    gate.arm();
    run.peer.start();
    try {
      await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
      await settle();
      expect(countState(run, ids, 'opening'), 'N=10：首 tick 10 个全部 opening').toBe(
        TEN_TARGET_COUNT,
      );
      expect(countState(run, ids, 'targeted')).toBe(0);
      expect(peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE')).toHaveLength(
        TEN_TARGET_COUNT,
      );
      expect(run.connectionState()).toBe('ready');
      expect(run.wire.peerSideCloseInfo).toBeUndefined();
      expect(hubErrorCodes(run)).toEqual([]);
      for (const namespaceId of ids) {
        await releaseGate(gate, namespaceId, labelOf);
      }
      await settleUntil(() => allLive(run, ids), `N=10：10 target 全 live（当前 ${String(statesOf(run, ids))}）`);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);
});

// ═══════════════════════════ ⑨ / C1 / C2 配置键纪律 ═══════════════════════════

const STUB_REGISTRY = { open: async () => ({ ok: false as const }) } as unknown as NamespaceRegistry;
const STUB_TIMER = {
  setTimeout: () => 1 as unknown,
  clearTimeout: () => undefined as void,
};

/** 契约先行：新键在实现前不在 `ReplicationLimits` 类型面（issue299 同款 cast）。 */
function withLimit(overrides: Readonly<Record<string, unknown>>): Readonly<Partial<ReplicationLimits>> {
  return overrides as unknown as Readonly<Partial<ReplicationLimits>>;
}

function hubOptionsWith(limits: Readonly<Partial<ReplicationLimits>>): HubReplicationOptions {
  return {
    instanceId: 'hub-478',
    registry: STUB_REGISTRY,
    authorize: async () => ({ ok: false as const }),
    timer: STUB_TIMER,
    verifyToken: async () => ({ ok: false as const }),
    limits,
  };
}

function peerOptionsWith(limits: Readonly<Partial<ReplicationLimits>>): PeerReplicationOptions {
  return {
    instanceId: 'peer-478',
    hubInstanceId: 'hub-478',
    registry: STUB_REGISTRY,
    dial: () => transport(),
    timer: STUB_TIMER,
    limits,
  };
}

function transport(): DuplexTransport {
  return {
    send: () => {},
    close: () => {},
    closed: false,
    onMessage: () => () => {},
    onClose: () => () => {},
  };
}

const HUB_LISTEN = {
  listen: async () => ({ close: async () => {} }),
};

/** 插件装配桩（issue299 `:155–185` 同款；stub 只在宿主缝另一侧）。 */
function dependencies(ctx: Context, role: 'hub' | 'peer'): void {
  provideInstance(ctx, Object.freeze({ instanceId: `${role}-one`, role }));
  provideClock(ctx, { now: () => 1 });
  const timer = { timeout: () => () => {} };
  ctx.provide('timer', {
    timeout: timer.timeout,
    ctx: { [Symbol.for('cordis.root')]: { timeout: timer.timeout } },
  } as never);
  provideNomicoreRegistry(ctx, { open: vi.fn() } as never);
}

describe('issue #478 ⑨ / C1 / C2：`limits` 键族纪律（缺省 4、结构守卫、TypeError、插件白名单）', () => {
  it('⑨-a / C1-1：新键进入冻结 DEFAULT_REPLICATION_LIMITS，缺省 4（改前键缺失 → 红）', () => {
    const limitsRecord = DEFAULT_REPLICATION_LIMITS as unknown as Record<string, number | undefined>;
    expect(
      limitsRecord.maxConcurrentOpensPerConnection,
      'maxConcurrentOpensPerConnection 缺省必须为 4（ADR 0036 决策 1）',
    ).toBe(DEFAULT_MAX_CONCURRENT_OPENS);
    expect(Object.isFrozen(DEFAULT_REPLICATION_LIMITS)).toBe(true);
  });

  it('C2：结构守卫——缺省值 ≤ Edge `MAX_CONCURRENT_OPEN_ADMISSIONS`（两侧锁步）', () => {
    const limitsRecord = DEFAULT_REPLICATION_LIMITS as unknown as Record<string, number | undefined>;
    expect(MAX_CONCURRENT_OPEN_ADMISSIONS, 'Edge 并发 OPEN 上界自检（ADR 0032 A4.3 原值）').toBe(4);
    expect(
      limitsRecord.maxConcurrentOpensPerConnection as number,
      'DEFAULT_REPLICATION_LIMITS.maxConcurrentOpensPerConnection ≤ MAX_CONCURRENT_OPEN_ADMISSIONS',
    ).toBeLessThanOrEqual(MAX_CONCURRENT_OPEN_ADMISSIONS);
  });

  it('⑨-b：双入口非法值（0 / -1 / 1.5 / NaN / Infinity / 非 number）构造期 TypeError；1/4/10 接纳', () => {
    const invalidValues: ReadonlyArray<readonly [string, unknown]> = [
      ['0', 0],
      ['-1', -1],
      ['1.5', 1.5],
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
      ["'4'（非 number）", '4'],
    ];
    for (const [label, value] of invalidValues) {
      const limits = withLimit({ maxConcurrentOpensPerConnection: value });
      expect(
        () => createHubReplication(hubOptionsWith(limits)),
        `maxConcurrentOpensPerConnection=${label}（hub 入口）必须构造期 TypeError`,
      ).toThrow(TypeError);
      expect(
        () => createPeerReplication(peerOptionsWith(limits)),
        `maxConcurrentOpensPerConnection=${label}（peer 入口）必须构造期 TypeError`,
      ).toThrow(TypeError);
    }
    for (const value of [1, DEFAULT_MAX_CONCURRENT_OPENS, TEN_TARGET_COUNT]) {
      const limits = withLimit({ maxConcurrentOpensPerConnection: value });
      expect(
        () => createHubReplication(hubOptionsWith(limits)),
        `合法值 ${value}（hub 入口）必须被接纳`,
      ).not.toThrow();
      expect(
        () => createPeerReplication(peerOptionsWith(limits)),
        `合法值 ${value}（peer 入口）必须被接纳`,
      ).not.toThrow();
    }
  });

  it('⑨-c：hub/peer 插件 limits 白名单接纳新键；非法值经 apply 响亮 TypeError 且无 ready 服务', () => {
    const valid = withLimit({ maxConcurrentOpensPerConnection: DEFAULT_MAX_CONCURRENT_OPENS });
    expect(
      () =>
        createHubReplicationPlugin(
          {
            listen: { host: '127.0.0.1', port: 0 },
            tokens: [],
            authorization: [],
            limits: valid,
          },
          { listen: HUB_LISTEN },
        ),
      'hub 插件 limits allowlist 必须接纳新键（改前：invalid configuration）',
    ).not.toThrow();

    const peerPlugin = createPeerReplicationPlugin(
      { expectedHubInstanceId: 'hub-one', limits: valid },
      { dial: () => transport() },
    );
    const acceptedCtx = new Context();
    dependencies(acceptedCtx, 'peer');
    expect(() => peerPlugin.apply(acceptedCtx), 'peer 插件装配必须成功').not.toThrow();
    expect(requirePeerReplication(acceptedCtx).status.state).toBe('ready');

    const invalidPlugin = createPeerReplicationPlugin(
      {
        expectedHubInstanceId: 'hub-one',
        limits: withLimit({ maxConcurrentOpensPerConnection: 0 }),
      },
      { dial: () => transport() },
    );
    const invalidCtx = new Context();
    dependencies(invalidCtx, 'peer');
    expect(
      () => invalidPlugin.apply(invalidCtx),
      '非法值经插件装配路径必须 TypeError（绝不 clamp 后 ready）',
    ).toThrow(TypeError);
    expect(() => requirePeerReplication(invalidCtx), '装配失败不得注册 ready 服务').toThrow(/unavailable/);
  });

  it('C1-4（负控，改前改后都绿）：Hub 两入口校验并携带新键（不读——行为负控见 O7）', () => {
    const carried = withLimit({ maxConcurrentOpensPerConnection: 1 });
    expect(() => createHubReplication(hubOptionsWith(carried)), 'createHubReplication 接纳并携带').not.toThrow();
    expect(
      () =>
        createHubReplicationEdge({
          instanceId: HUB_INSTANCE,
          timer: STUB_TIMER,
          authorize: async () => ({ ok: false as const }),
          resolveSessionSink: () => undefined,
          limits: carried,
        }),
      'createHubReplicationEdge 接纳并携带',
    ).not.toThrow();
  });
});

// ═══════════════════════════ C3 释放矩阵（7 出口 + 控制段） ═══════════════════════════

interface WindowedFixture {
  readonly run: Run;
  readonly ids: string[];
  readonly gate: OpenGate;
  readonly labelOf: (id: string) => string;
}

/** C3/C4 夹具：edge 工厂 shim（或 listen） + per-ns Hub gate + 窗口 N + T 个 target。 */
async function bootWindowed(spec: {
  readonly targetCount: number;
  readonly window: number;
  readonly hub: 'edge' | 'listen';
  readonly random?: () => number;
  readonly backoff?: Readonly<{ baseMs: number; maxMs: number; resetAfterMs: number }>;
  readonly peerObserver?: ReplicationObserver;
}): Promise<WindowedFixture> {
  const gate = makeOpenGate();
  const run = await boot({
    start: false,
    waitFor: 'none',
    limits: withLimit({ maxConcurrentOpensPerConnection: spec.window }),
    ...(spec.hub === 'edge' ? { createHub: edgeShim } : {}),
    wrapHubRegistry: gate.wrap,
    // M3：C3 各行显式钉虚拟随机/退避（重连一律 `advanceMs(run, 200)` 覆盖首拨段）。
    random: spec.random ?? (() => 0),
    backoff: spec.backoff ?? FAST_BACKOFF,
    ...(spec.peerObserver !== undefined ? { peerObserver: spec.peerObserver } : {}),
  });
  const ids = await addTargets(run, spec.targetCount);
  const labelOf = makeLabels(ids);
  gate.arm();
  run.peer.start();
  await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
  await settle();
  return { run, ids, gate, labelOf };
}

type FailedEvent = Extract<ReplicationObserverEvent, { type: 'namespace-failed' }>;
type BackoffEvent = Extract<ReplicationObserverEvent, { type: 'connection-backoff-scheduled' }>;

function failedEvents(events: readonly ReplicationObserverEvent[]): FailedEvent[] {
  return events.filter(
    (event): event is FailedEvent => event.type === 'namespace-failed' && event.side === 'peer',
  );
}

function backoffEvents(events: readonly ReplicationObserverEvent[]): BackoffEvent[] {
  return events.filter((event): event is BackoffEvent => event.type === 'connection-backoff-scheduled');
}

describe('issue #478 C3：在途口径 / 释放单点（7 出口 + 停止控制段）', () => {
  it('C3-OPEN_OK：放行 ns1 → ns1 离开 opening、ns3 targeted→opening 恰一次、opening ≤2', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids), '窗口 2 + 5 target：ns1/ns2 opening，ns3..ns5 targeted').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);
      await releaseGate(gate, ids[0] as string, labelOf);
      expect(['bootstrapping', 'reconciling', 'live']).toContain(run.peer.getNamespaceState(ids[0] as string));
      await settleUntil(
        () => run.peer.getNamespaceState(ids[2] as string) === 'opening',
        'OPEN_OK 释放后 ns3 补位 opening',
      );
      expect(
        openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf).filter((label) => label === 'ns3'),
        'ns3 的 targeted→opening 恰一次',
      ).toHaveLength(1);
      expect(openingCount(run, ids), '总 opening 仍 ≤2').toBeLessThanOrEqual(2);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);

  it('C3-ERROR：ns2 收 ERROR → failed + namespace-failed{remote-error} 恰一次、FIFO 队首 ns3 补位恰一次', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids).slice(0, 2)).toEqual(['opening', 'opening']);
      // gate 保持 ⇒ Hub 静默；注入帧不占真实 Hub 出站序列（注入后不再放行 gate）。
      run.injectHub({
        kind: 'ERROR',
        namespaceId: ids[1] as string,
        code: 'INTERNAL_ERROR',
        safeMessage: 'protocol error: INTERNAL_ERROR',
      });
      await settle();
      expect(run.peer.getNamespaceState(ids[1] as string)).toBe('failed');
      expect(
        failedEvents(recorder.events).filter((event) => event.cause === 'remote-error'),
        'ns ERROR 终局恰一次 remote-error 事件',
      ).toHaveLength(1);
      // FIFO 口径（ADR 0036 决策 4 / Issue #4）：ns2 让出的槽位由 Map 序第一个等待者补位。
      // 注：SA6 契约 §5.3 该行写「ns4」，与其自身 FIFO 语义（ns1 仍 opening，等待者自 ns3 起）
      // 不符——按规范语义断言 ns3，见 `task_478_sa3_implementation_notes.md` 偏离登记。
      await settleUntil(
        () => run.peer.getNamespaceState(ids[2] as string) === 'opening',
        'ERROR 释放后 FIFO 队首 ns3 补位 opening',
      );
      expect(
        openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf).filter((label) => label === 'ns3'),
        'ns3 的 targeted→opening 恰一次',
      ).toHaveLength(1);
      expect(openingCount(run, ids)).toBeLessThanOrEqual(2);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);

  it('C3-timeout：open 超时恰 1 个 timeout 事件 + 无 stranded + 既有恢复轨道 + 重连首 tick ≤2', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      random: () => 0.999,
      backoff: SLOW_BACKOFF,
      peerObserver: recorder.observer,
    });
    const { run, ids, gate } = fixture;
    try {
      expect(statesOf(run, ids).slice(0, 2)).toEqual(['opening', 'opening']);
      // 默认 openTimeoutMs = 5000；+1 只触发首个 due 的 open timer（O5：不得断言每 target 各一）。
      await advanceMs(run, 5_000 + 1);
      await settle();
      expect(run.connectionState(), 'timeout 走既有 issue #254 轨道进入 backoff').toBe('backoff');
      const timeouts = failedEvents(recorder.events).filter((event) => event.cause === 'open-timeout');
      expect(timeouts, '恰 1 个 namespace-failed{open-timeout}').toHaveLength(1);
      expect(
        backoffEvents(recorder.events).filter((event) => event.reason === 'namespace-recovery'),
        '恰一次 namespace-recovery 退避排程',
      ).toHaveLength(1);
      expect(openingCount(run, ids), '收口后零 opening 残留').toBe(0);
      expect(
        statesOf(run, ids).every((state) => state === 'disconnected'),
        `收口后全部 disconnected（当前 ${String(statesOf(run, ids))}）`,
      ).toBe(true);

      await advanceMs(run, 200);
      await settleUntil(
        () => run.wires.length >= 2 && run.connectionState() === 'ready',
        '恢复轨道重连 ready',
      );
      await settle();
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        '重连首 tick OPEN ≤ 窗口（2）',
      ).toHaveLength(2);
      expect(statesOf(run, ids), '重连首 tick：ns1/ns2 opening、ns3..ns5 targeted（无 stranded）').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);

  it('C3-removeTarget：opening 中 removeTarget → closing、ns3 补位恰一次、其它 target 不阻塞', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids).slice(0, 2)).toEqual(['opening', 'opening']);
      // M2：先同步断言（不 await——CLOSE 在 Hub pending 期被缓冲），再放行 ns1 gate 结算承诺。
      const closing = run.peer.removeTarget(ids[0] as string);
      await settle();
      expect(['closing', 'closed']).toContain(run.peer.getNamespaceState(ids[0] as string));
      await settleUntil(
        () => run.peer.getNamespaceState(ids[2] as string) === 'opening',
        'removeTarget 释放后 ns3 补位 opening',
      );
      expect(
        openingEdgesOf(channelEdges(recorder.events, 'peer'), labelOf).filter((label) => label === 'ns3'),
        'ns3 的 targeted→opening 恰一次',
      ).toHaveLength(1);
      await releaseGate(gate, ids[0] as string, labelOf);
      await closing;
      expect(['closing', 'closed']).toContain(run.peer.getNamespaceState(ids[0] as string));
      for (const namespaceId of ids.slice(1)) {
        await releaseGate(gate, namespaceId, labelOf);
      }
      await settleUntil(
        () => ids.slice(1).every((id) => run.peer.getNamespaceState(id) === 'live'),
        'ns1 之外其余 target 全 live',
      );
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);

  it('C3-lost：连接失联 → 全部离开 opening、backoff 期零新 opening、重连首 tick ≤2', async () => {
    const fixture = await bootWindowed({ targetCount: 5, window: 2, hub: 'edge' });
    const { run, ids, gate } = fixture;
    try {
      expect(statesOf(run, ids).slice(0, 2)).toEqual(['opening', 'opening']);
      const opensBefore = peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE').length;
      run.wire.closePeerSide(1006, 'network lost');
      await settleUntil(() => run.connectionState() === 'backoff', '断线进入 backoff');
      await settle();
      expect(openingCount(run, ids), '失联投影后零 opening').toBe(0);
      expect(statesOf(run, ids).every((state) => state === 'disconnected')).toBe(true);
      await settle();
      expect(
        peerKinds(run, 0).filter((kind) => kind === 'OPEN_NAMESPACE'),
        'backoff 期间零新 opening',
      ).toHaveLength(opensBefore);

      await advanceMs(run, 200);
      await settleUntil(
        () => run.wires.length >= 2 && run.connectionState() === 'ready',
        '重连 ready',
      );
      await settle();
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        '重连首 tick OPEN ≤2',
      ).toHaveLength(2);
      expect(statesOf(run, ids)).toEqual(['opening', 'opening', 'targeted', 'targeted', 'targeted']);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);

  it('C3-GOAWAY（负控，改前改后都绿）：GOAWAY 静默 → 零 opening、drain 窗口零新 opening', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'listen',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate } = fixture;
    try {
      const opensBefore = peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE').length;
      run.injectHub({ kind: 'GOAWAY', reasonCode: 'SERVER_RESTARTING', drainTimeoutMs: 60_000 });
      await settle();
      expect(
        recorder.events.some((event) => event.type === 'goaway-received'),
        'goaway-received 事件',
      ).toBe(true);
      expect(openingCount(run, ids), 'quiesce 后零 opening').toBe(0);
      expect(statesOf(run, ids).every((state) => state === 'disconnected')).toBe(true);
      await settle();
      await settle();
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        'drain 窗口内零新 opening（pump 守卫吸收）',
      ).toHaveLength(opensBefore);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);

  it('C3-fatal：Hub 1008 → blocked、全部离开 opening、重建首 tick ≤2', async () => {
    const fixture = await bootWindowed({ targetCount: 5, window: 2, hub: 'edge' });
    const { run, ids, gate } = fixture;
    try {
      expect(statesOf(run, ids).slice(0, 2)).toEqual(['opening', 'opening']);
      run.wire.closeHubSide(1008, 'protocol-error');
      await settleUntil(() => run.connectionState() === 'blocked', 'connection fatal → blocked');
      await settle();
      expect(openingCount(run, ids)).toBe(0);
      expect(statesOf(run, ids).every((state) => state === 'disconnected')).toBe(true);
      // 下一次重建从头排队（无 stranded targeted 泄漏）。
      run.peer.addTarget({ namespaceId: ids[0] as string, localOwner: PEER_OWNER });
      await settleUntil(
        () => run.wires.length >= 2 && run.connectionState() === 'ready',
        'config-change 重建 ready',
      );
      await settle();
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        '重建首 tick OPEN ≤2',
      ).toHaveLength(2);
      expect(statesOf(run, ids)).toEqual(['opening', 'opening', 'targeted', 'targeted', 'targeted']);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);

  it('C3-stop / C4-2（控制段，改前改后都绿）：stop() → 全部 closed、零 opening、连接 stopped', async () => {
    const fixture = await bootWindowed({ targetCount: 5, window: DEFAULT_MAX_CONCURRENT_OPENS, hub: 'listen' });
    const { run, ids, gate } = fixture;
    try {
      await run.peer.stop();
      await settle();
      expect(statesOf(run, ids)).toEqual(['closed', 'closed', 'closed', 'closed', 'closed']);
      expect(openingCount(run, ids)).toBe(0);
      expect(run.connectionState()).toBe('stopped');
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ C4 触发点 2（ready 态 addTarget） ═══════════════════════════

describe('issue #478 C4：泵触发点 2——ready 态满窗 addTarget 留在 targeted，释放后开', () => {
  it('C4-1：窗口 4 满窗时 addTarget(ns5) → targeted、OPEN 计数不变；放行 ns1 → ns5 opening 恰一次', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: DEFAULT_MAX_CONCURRENT_OPENS,
      window: DEFAULT_MAX_CONCURRENT_OPENS,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids), '窗口 4 + 4 target 全部 opening').toEqual([
        'opening',
        'opening',
        'opening',
        'opening',
      ]);
      const [added] = await appendTargets(run, 1);
      if (added === undefined) throw new Error('fixture: 追加 target 失败');
      const allIds = [...ids, added];
      const allLabels = makeLabels(allIds);
      await settle();
      expect(run.peer.getNamespaceState(added), '满窗 addTarget 必须留在 targeted').toBe('targeted');
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        '满窗 addTarget 不新增 OPEN',
      ).toHaveLength(DEFAULT_MAX_CONCURRENT_OPENS);
      await releaseGate(gate, ids[0] as string, labelOf);
      await settleUntil(
        () => run.peer.getNamespaceState(added) === 'opening',
        '释放槽位后 ns5 补位 opening',
      );
      expect(
        openingEdgesOf(channelEdges(recorder.events, 'peer'), allLabels).filter((label) => label === 'ns5'),
        'ns5 的 targeted→opening 恰一次',
      ).toHaveLength(1);
      expect(openingCount(run, allIds)).toBeLessThanOrEqual(DEFAULT_MAX_CONCURRENT_OPENS);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ O7 负控（Hub 不读 / peer 不 clamp） ═══════════════════════════

const PROBE_NS_A = `ns-${'a'.repeat(32)}`;
const PROBE_NS_B = `ns-${'b'.repeat(32)}`;

function helloFrame(sequence: number): Uint8Array {
  return encodeMessage(
    {
      kind: 'HELLO',
      peerInstanceId: PEER_INSTANCE,
      expectedHubInstanceId: HUB_INSTANCE,
      protocolVersions: [1],
      requiredCapabilities: 0,
      optionalCapabilities: 0,
      connectionNonce: new Uint8Array(16).fill(0x80),
    },
    { sequence },
  );
}

function openFrame(namespaceId: string, sequence: number): Uint8Array {
  return encodeMessage({ kind: 'OPEN_NAMESPACE', namespaceId, hasLocalReplica: false }, { sequence });
}

describe('issue #478 O7：跨端错配负控（改前改后都绿）——Hub 不读新键 / peer 不 clamp', () => {
  it('O7(a)：Hub 侧 limits={maxConcurrentOpensPerConnection:1} 携带不读——2 个同 tick OPEN 均被接纳', async () => {
    const authorizeCalls: string[] = [];
    const opens: string[] = [];
    const outbound: Uint8Array[] = [];
    const closes: Array<Readonly<{ code: number; reason: string }>> = [];
    const { peer, hub } = createMemoryDuplexTransport();
    peer.onMessage((bytes) => outbound.push(bytes));
    peer.onClose((info) => closes.push({ code: info.code, reason: info.reason }));
    const factory = createHubReplicationEdge({
      instanceId: HUB_INSTANCE,
      timer: STUB_TIMER,
      authorize: async (_instanceIdentity, namespaceId) => {
        authorizeCalls.push(namespaceId);
        return { ok: true as const, localOwner: HUB_OWNER, permissions: { read: true, submit: true } };
      },
      resolveSessionSink: () => {
        const sink: HubNamespaceSessionSink = {
          openNamespace: (message) => {
            opens.push(message.namespaceId);
          },
          namespaceFrame: () => undefined,
          terminateUnauthorized: () => Promise.resolve(),
          onConnectionClosed: () => Promise.resolve(),
        };
        return sink;
      },
      limits: withLimit({ maxConcurrentOpensPerConnection: 1 }),
    });
    const connection = await factory.acceptTrusted(hub, { peerInstanceId: PEER_INSTANCE });
    expect(connection).toBeDefined();
    peer.send(helloFrame(1));
    await settle();
    peer.send(openFrame(PROBE_NS_A, 2));
    peer.send(openFrame(PROBE_NS_B, 3));
    await settle();
    const errorCodes: string[] = [];
    for (const bytes of outbound) {
      const message = decodeMessage(bytes).message;
      if (message.kind === 'ERROR') errorCodes.push(message.code);
    }
    expect(closes, '若 Hub 读新键（1），第 2 个在途 OPEN 必 1008').toEqual([]);
    expect(errorCodes, '零连接级 ERROR').toEqual([]);
    expect(authorizeCalls, '2 个 OPEN 都进入授权（Hub 不读 1）').toEqual([PROBE_NS_A, PROBE_NS_B]);
    expect(opens).toEqual([PROBE_NS_A, PROBE_NS_B]);
    expect(connection?.namespaces, '两 namespace 均建立').toEqual(new Set([PROBE_NS_A, PROBE_NS_B]));
  }, 20_000);

  it('O7(b)：peer limits=10、Hub 为默认 edge 工厂（上界 4）→ peer 发 10 OPEN 并收 1008（不 clamp）', async () => {
    const run = await boot({
      start: false,
      waitFor: 'none',
      limits: withLimit({ maxConcurrentOpensPerConnection: TEN_TARGET_COUNT }),
      createHub: edgeShim,
    });
    const ids = await addTargets(run, TEN_TARGET_COUNT);
    run.peer.start();
    await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
    await settle();
    expect(
      peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
      'peer 不得 clamp 到 Edge 上界（必须如实发 10 个 OPEN）',
    ).toHaveLength(TEN_TARGET_COUNT);
    expect(hubErrorCodes(run), '跨端错配 = 对端响亮 CONNECTION_POLICY_VIOLATION').toEqual([
      'CONNECTION_POLICY_VIOLATION',
    ]);
    expect(run.wire.peerSideCloseInfo).toEqual({ code: 1008, reason: 'protocol-error' });
    expect(run.connectionState()).toBe('blocked');
    expect(statesOf(run, ids).every((state) => state === 'disconnected')).toBe(true);
  }, 20_000);
});

// ═══════════════════════════ C11 观测面 / wire 型别零变化 ═══════════════════════════

describe('issue #478 C11：窗口行为只延迟既有 targeted→opening 边——事件/帧型别与字段集零新增', () => {
  it('C11：10 target 窗口场景的事件型别、channel 字段集、OPEN 帧字段集与状态集均在既有冻结面内', async () => {
    const recorder = makeRecorder();
    const gate = makeOpenGate();
    const run = await boot({
      start: false,
      waitFor: 'none',
      peerObserver: recorder.observer,
      createHub: edgeShim,
      wrapHubRegistry: gate.wrap,
    });
    const ids = await addTargets(run, TEN_TARGET_COUNT);
    gate.arm();
    run.peer.start();
    try {
      await settleUntil(() => run.wires.length >= 1, '首条 wire 建立');
      await settle();

      // 1) channel-state-changed 字段集冻结（与 observer-red 金标同形；本场景无新字段）。
      const channelEvents = channelEdges(recorder.events, 'peer');
      expect(channelEvents.length).toBeGreaterThan(0);
      for (const event of channelEvents) {
        expect(Object.keys(event).sort(), 'channel-state-changed 字段集不变').toEqual([
          'connectionId',
          'from',
          'namespaceId',
          'side',
          'to',
          'type',
        ]);
        expect(NS_STATES, `from=${String(event.from)} 必须是既有状态`).toContain(event.from);
        expect(NS_STATES, `to=${String(event.to)} 必须是既有状态`).toContain(event.to);
      }

      // 2) wire 帧型别 ∈ 既有协议帧集；OPEN 帧字段集不变（无新字段）。
      const knownKinds = new Set([
        'HELLO',
        'HELLO_ACK',
        'GOAWAY',
        'ERROR',
        'OPEN_NAMESPACE',
        'OPEN_OK',
        'CLOSE_NAMESPACE',
        'CLOSE_OK',
        'BOOTSTRAP_SNAPSHOT',
        'BOOTSTRAP_ACK',
        'IDENTITY_CHANGED',
        'SYNC_STEP1',
        'SYNC_STEP2',
        'SYNC_APPLIED',
        'RESYNC_REQUIRED',
        'UPDATE',
        'UPDATE_ACK',
        'UPDATE_CHUNK',
      ]);
      const openMessages: Array<Record<string, unknown>> = [];
      for (const bytes of [...run.wire.peerToHub, ...run.wire.hubToPeer]) {
        const message = decodeMessage(bytes).message;
        expect(knownKinds, `frame kind ${message.kind} 必须是既有协议帧`).toContain(message.kind);
        if (message.kind === 'OPEN_NAMESPACE') {
          openMessages.push(message as unknown as Record<string, unknown>);
        }
      }
      expect(openMessages.length, '窗口场景仍有 OPEN 帧（数量断言归 ①/②/⑩）').toBeGreaterThan(0);
      for (const message of openMessages) {
        expect(
          Object.keys(message).sort(),
          'OPEN_NAMESPACE 字段集不变（hasLocalReplica=false 时无 identity 字段）',
        ).toEqual(['hasLocalReplica', 'kind', 'namespaceId']);
      }

      // 3) 公共状态投影集不变（不存在窗口专属新状态）。
      for (const state of statesOf(run, ids)) {
        if (state === undefined) throw new Error('fixture: 未知 target');
        expect(NS_STATES).toContain(state);
      }
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});
