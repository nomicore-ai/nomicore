/**
 * issue #479 验收契约 —— OPEN 在途窗口生命周期边覆盖与集成门（ADR 0036；#478 D1 修复红线）。
 *
 * 契约来源：`wiki/raw/task_479_sa6_acceptance_contract.md` §7（L1–L8）+ 设计
 * `wiki/raw/task_479_sa1_design.md` §8（夹具/断言/阈值/时序）。9 个 `it`：
 * L1 Hub 真实拒答释放槽位 FIFO 补位（AC③）/ L2 满窗 `addTarget` 排在既有等待者之后（AC④a）/
 * L3 排队期零 open timer（AC④b）/ L4 no-sink 零应答 → 既有 open 超时释放 → 恢复轨道 /
 * L5 `removeTarget` 恰一次释放 / L6 连接失联恰一次释放 + 重连空窗 / L7 **D1 红线**（≤ 窗口混合
 * `disconnected + targeted` 重连序 = HEAD / ADR 0036 修订段 `:97` 序）/ L8a·L8b > 窗口两阶段
 * 登记序（`d→t` 整体前移；ADR `:101` 仅适用 > 窗口）。
 *
 * 红灯先行：L7 在未修复的生产代码上必红（红因 = D1 序列差，非 fixture/超时），其余 8 例
 * 现状绿；原始输出留档 `wiki/raw/task_479_sa3_red_evidence.md`。L7 只经 `settleUntil(ready)`
 * 取样、不做时间负控（`random` 取值对 L7 无影响）。
 *
 * 纪律（AC-9 / SA6 §7.8 / #478 C13）：只断言外部行为（wire 帧 / close code / observer 事件 /
 * `getNamespaceState` / `getConnectionState` / 注入 scheduler 读数）；零源码 grep；零
 * skip/only/todo；零 env override / fallback / 吞错；零 `vi.mock` 被测对象（真 peer、真
 * Registry/Runtime、真 `createHubReplicationEdge`）；只用既有 driver 缝；零新导出 / 零新
 * fixture 文件 / 零新生产缝。
 *
 * L3 判别性分工（评审 F-6）：`run.peerNode.scheduler.pending()` 差分是 AC④(b)「排队期不武装
 * open timer」的**主判别**断言；时间负控（4999 零 failure / 5001 恰 1 timeout）为**辅**、
 * 单独不具判别力——首个到期 timer 触发 `finalize → requestConnectionRecovery` 后，恢复轨道会
 * 清除其余 controller 的 timer（多余 open timer 被吸收，结果仍是「恰 1 timeout」）。后续不得
 * 以「简化」为名删除 `pending()` 断言。
 */
import type { NamespaceRegistry } from '@nomicore/namespace-registry';
import { decodeMessage } from '@nomicore/replication-protocol';
import {
  createHubReplicationEdge,
  type DuplexTransport,
  type HubConnection,
  type HubConnectionState,
  type HubReplication,
  type HubReplicationEdgeConnection,
  type HubReplicationOptions,
  type HubUpgradeRequest,
  type PeerNamespaceState,
  type ReplicationObserver,
  type ReplicationObserverEvent,
} from '@nomicore/ws-replication';
import { describe, expect, it } from 'vitest';
import { advanceMs, boot, type Run } from './driver.js';
import { HUB_OWNER, PEER_OWNER, makeHubNamespace, settle, settleUntil } from './harness.js';
import { makeShardedReplicationFacade } from './issue424-sharded-hub.js';

// ═══════════════════════════ 契约常量 ═══════════════════════════

/** 虚拟退避：`random:()=>0` ⇒ 重连 delay 0；`advanceMs(200)` 覆盖首拨段。 */
const FAST_BACKOFF = { baseMs: 5, maxMs: 20, resetAfterMs: 500 } as const;
/** 虚拟退避：`random:()=>0.999` ⇒ 首次重连 delay = 0.999 × 5 ≈ 4.995ms（`advanceMs(5001)`
 *  落在「超时已触发、重拨未到期」的确定窗口；与 #478 C3-timeout 同款）。 */
const SLOW_BACKOFF = { baseMs: 5, maxMs: 20, resetAfterMs: 500 } as const;
/** ADR 0036 决策 5 / 既有 `openTimeoutMs` 缺省（不新增超时）。 */
const DEFAULT_OPEN_TIMEOUT_MS = 5_000;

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

// ═══════════════════════════ 局部 fixture 助手（文件内闭包；零新生产缝） ═══════════════════════════

type ChanEvent = Extract<ReplicationObserverEvent, { type: 'channel-state-changed' }>;
type FailedEvent = Extract<ReplicationObserverEvent, { type: 'namespace-failed' }>;
type BackoffEvent = Extract<ReplicationObserverEvent, { type: 'connection-backoff-scheduled' }>;
type ConnEvent = Extract<ReplicationObserverEvent, { type: 'connection-state-changed' }>;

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

/** `label:from>to` 边计数（「恰一次」断言的重放面）。 */
function edgeCount(
  edges: readonly ChanEvent[],
  labelOf: (namespaceId: string) => string,
  label: string,
  from: PeerNamespaceState,
  to: PeerNamespaceState,
): number {
  return edges.filter(
    (edge) => labelOf(edge.namespaceId) === label && edge.from === from && edge.to === to,
  ).length;
}

/** 某 target 全部 `opening→*` 边的 `to` 列表（每 episode 恰一次释放）。 */
function releaseEdgesOf(
  edges: readonly ChanEvent[],
  labelOf: (namespaceId: string) => string,
  label: string,
): string[] {
  return edges
    .filter((edge) => labelOf(edge.namespaceId) === label && edge.from === 'opening')
    .map((edge) => edge.to);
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

/**
 * no-sink 宿主装配（ADR 0036 决策 5 / SD-5；形状先例 `makeShardedReplicationFacade`）：
 * 真实 `createHubReplicationEdge` + `resolveSessionSink: () => undefined` ⇒ OPEN 零 wire 应答。
 * 非 mock——edge 工厂 / peer / Registry 全真，只在宿主缝装配 resolver（部署选择）。
 */
function makeNoSinkHub(options: HubReplicationOptions): HubReplication {
  const factory = createHubReplicationEdge({
    instanceId: options.instanceId,
    timer: options.timer,
    authorize: options.authorize,
    resolveSessionSink: () => undefined,
    verifyToken: options.verifyToken,
    ...(options.limits !== undefined ? { limits: options.limits } : {}),
    ...(options.timeouts !== undefined ? { timeouts: options.timeouts } : {}),
    ...(options.observer !== undefined ? { observer: options.observer } : {}),
    ...(options.clock !== undefined ? { clock: options.clock } : {}),
  });
  const edges = new Map<HubReplicationEdgeConnection, HubConnection>();
  const project = (edge: HubReplicationEdgeConnection): HubConnection => ({
    get state(): HubConnectionState {
      return edge.state;
    },
    get peerInstanceId(): string | undefined {
      return edge.peerInstanceId;
    },
    close: (code, reason) => edge.close(code, reason),
  });
  let closeTail: Promise<void> | undefined;
  return {
    async accept(
      transport: DuplexTransport,
      request?: HubUpgradeRequest,
    ): Promise<HubConnection | undefined> {
      const edge = await factory.accept(transport, request);
      if (edge === undefined) return undefined;
      const connection = project(edge);
      edges.set(edge, connection);
      return connection;
    },
    get connections(): readonly HubConnection[] {
      return [...edges.values()];
    },
    async revoke(instanceIdentity: string, namespaceId: string): Promise<void> {
      for (const edge of edges.keys()) {
        if (edge.authenticatedInstanceId === instanceIdentity) {
          await edge.revokeNamespace(namespaceId);
        }
      }
    },
    async requestReauth(instanceIdentity: string): Promise<void> {
      for (const edge of edges.keys()) {
        if (edge.authenticatedInstanceId === instanceIdentity) edge.beginReauth();
      }
    },
    close(): Promise<void> {
      if (closeTail !== undefined) return closeTail;
      const list = [...edges.keys()];
      for (const edge of list) edge.close(1001, 'hub-shutdown');
      closeTail = Promise.all(list.map((edge) => edge.settle())).then(() => undefined);
      return closeTail;
    },
  };
}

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

function openingCount(run: Run, ids: readonly string[]): number {
  return statesOf(run, ids).filter((value) => value === 'opening').length;
}

function allLive(run: Run, ids: readonly string[]): boolean {
  return ids.every((namespaceId) => run.peer.getNamespaceState(namespaceId) === 'live');
}

function idAt(ids: readonly string[], index: number): string {
  const id = ids[index];
  if (id === undefined) throw new Error(`fixture: ids 索引越界（${index}）`);
  return id;
}

function statesLabel(run: Run, ids: readonly string[], labelOf: (id: string) => string): string {
  const text = statesOf(run, ids)
    .map((state, index) => `${labelOf(idAt(ids, index))}:${String(state)}`)
    .join(', ');
  return `states=[${text}]`;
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

/** hub→peer `ERROR` 帧的解码投影（L1：全部带 `namespaceId` = 零连接级 ERROR）。 */
function hubErrorFrames(
  run: Run,
  wireIndex = -1,
): Array<Readonly<{ code: string; namespaceId: string | undefined }>> {
  const wire = wireIndex < 0 ? run.wires[run.wires.length - 1] : run.wires[wireIndex];
  if (wire === undefined) throw new Error('fixture: 无 wire');
  const frames: Array<Readonly<{ code: string; namespaceId: string | undefined }>> = [];
  for (const bytes of wire.hubToPeer) {
    const message = decodeMessage(bytes).message;
    if (message.kind === 'ERROR') {
      frames.push({ code: message.code, namespaceId: message.namespaceId });
    }
  }
  return frames;
}

function hubErrorCodes(run: Run, wireIndex = -1): string[] {
  return hubErrorFrames(run, wireIndex).map((frame) => frame.code);
}

/** 某代际 OPEN_NAMESPACE 帧的 `namespaceId` 序列（= OPEN 出站序）。 */
function openSequence(
  run: Run,
  wireIndex: number,
  labelOf: (id: string) => string,
): string[] {
  const wire = run.wires[wireIndex];
  if (wire === undefined) throw new Error(`fixture: 无第 ${wireIndex} 条 wire`);
  const out: string[] = [];
  for (const bytes of wire.peerToHub) {
    const message = decodeMessage(bytes).message;
    if (message.kind === 'OPEN_NAMESPACE') out.push(labelOf(message.namespaceId));
  }
  return out;
}

function failedEvents(events: readonly ReplicationObserverEvent[]): FailedEvent[] {
  return events.filter(
    (event): event is FailedEvent => event.type === 'namespace-failed' && event.side === 'peer',
  );
}

function backoffEvents(events: readonly ReplicationObserverEvent[]): BackoffEvent[] {
  return events.filter((event): event is BackoffEvent => event.type === 'connection-backoff-scheduled');
}

/** observer 事件 `type` 去重 + 字典序排序（L4 事件型冻结集的精确集断言）。 */
function observerTypes(events: readonly ReplicationObserverEvent[]): string[] {
  return [...new Set(events.map((event) => event.type))].sort();
}

/**
 * L6「失联后」的机器判定分界：peer 侧 `connection-state-changed{to:'backoff'}` 首个索引。
 * 依据 `peer-connection.ts:1113→:1114–1116`：连接态迁移（`setState('backoff')`）先于
 * `onConnectionLost` 循环发射 ⇒ 全部 `opening→disconnected` 释放边严格位于分界之后。
 */
function lostBoundaryIndex(events: readonly ReplicationObserverEvent[]): number {
  return events.findIndex(
    (event): event is ConnEvent =>
      event.type === 'connection-state-changed' && event.side === 'peer' && event.to === 'backoff',
  );
}

/** 首个 `to==='opening'` 边的索引；无则 -1。 */
function firstOpeningIndex(edges: readonly ChanEvent[]): number {
  return edges.findIndex((edge) => edge.to === 'opening');
}

/** 最后一个 `disconnected→targeted` 边的索引；无则 -1。 */
function lastProjectionIndex(edges: readonly ChanEvent[]): number {
  let index = -1;
  edges.forEach((edge, position) => {
    if (edge.from === 'disconnected' && edge.to === 'targeted') index = position;
  });
  return index;
}

/** 放行一个 ns 的 Hub gate（先等 gate 挂起，避免时序竞态）并排空微任务。 */
async function releaseGate(
  gate: OpenGate,
  namespaceId: string,
  labelOf: (id: string) => string,
): Promise<void> {
  await settleUntil(() => gate.pending(namespaceId) > 0, `gate ${labelOf(namespaceId)} 挂起`);
  gate.release(namespaceId);
  await settle();
}

// ═══════════════════════════ 夹具组合 ═══════════════════════════

interface WindowedFixture {
  readonly run: Run;
  readonly ids: string[];
  readonly gate: OpenGate;
  readonly labelOf: (id: string) => string;
}

/** C3/C4/L2/L3/L5/L6 夹具：edge 工厂 shim + per-ns Hub gate + 窗口 N + T 个 target。 */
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
    limits: { maxConcurrentOpensPerConnection: spec.window },
    ...(spec.hub === 'edge' ? { createHub: edgeShim } : {}),
    wrapHubRegistry: gate.wrap,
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

interface MixedReconnectFixture {
  readonly run: Run;
  readonly ids: string[];
  readonly gate: OpenGate;
  readonly labelOf: (id: string) => string;
  readonly events: ReplicationObserverEvent[];
}

/**
 * L7/L8a/L8b 共享夹具（设计 §8.7）：先 `liveCount` 个 target 全 live → 网络级失联 →
 * backoff 期 `addTarget` `addedCount` 个（留 `targeted`）→ 重连并冻结在第二个 ready
 * （gate 保持 ⇒ 全部 in-flight 停在 `opening`，无后续应答）。
 */
async function bootMixedReconnect(spec: {
  readonly window: number;
  readonly liveCount: number;
  readonly addedCount: number;
}): Promise<MixedReconnectFixture> {
  const recorder = makeRecorder();
  const gate = makeOpenGate();
  const run = await boot({
    start: false,
    waitFor: 'none',
    limits: { maxConcurrentOpensPerConnection: spec.window },
    random: () => 0,
    backoff: FAST_BACKOFF,
    peerObserver: recorder.observer,
    createHub: edgeShim,
    wrapHubRegistry: gate.wrap,
  });
  const firstIds = await addTargets(run, spec.liveCount);
  gate.disarm();
  run.peer.start();
  await settleUntil(
    () => run.connectionState() === 'ready' && allLive(run, firstIds),
    `首连接 ${spec.liveCount} target 全 live（当前 ${String(statesOf(run, firstIds))}）`,
  );
  gate.arm();
  run.wire.closePeerSide(1006, 'network lost');
  await settleUntil(() => run.connectionState() === 'backoff', '断线进入 backoff');
  const appended = await appendTargets(run, spec.addedCount);
  const ids = [...firstIds, ...appended];
  const labelOf = makeLabels(ids);
  await advanceMs(run, 200);
  await settleUntil(
    () => run.wires.length >= 2 && run.connectionState() === 'ready',
    `第二条 wire ready（当前 ${String(statesOf(run, ids))}）`,
  );
  await settle();
  return { run, ids, gate, labelOf, events: recorder.events };
}

// ═══════════════════════════ L1 — AC③：Hub 真实拒答（ns ERROR）释放槽位，FIFO 补位 ═══════════════════════════

describe('issue #479 L1：Hub 真实拒答（ns ERROR）释放槽位，FIFO 补位', () => {
  it('L1（AC③）：5 target / 窗口 2 → 5×NAMESPACE_UNAUTHORIZED、释放→补位精确序、峰值 ≤2、连接 ready', async () => {
    const recorder = makeRecorder();
    const run = await boot({
      start: false,
      waitFor: 'none',
      limits: { maxConcurrentOpensPerConnection: 2 },
      createHub: edgeShim,
      authorize: { deny: ['*'] },
      random: () => 0,
      backoff: FAST_BACKOFF,
      peerObserver: recorder.observer,
    });
    const ids = await addTargets(run, 5);
    const labelOf = makeLabels(ids);
    run.peer.start();
    try {
      await settleUntil(() => run.connectionState() === 'ready', '首连接 ready');
      await settleUntil(
        () => ids.every((namespaceId) => run.peer.getNamespaceState(namespaceId) === 'failed'),
        `5 target 全部 failed（当前 ${String(statesOf(run, ids))}）`,
      );
      await settle();

      const errors = hubErrorFrames(run);
      expect(run.connectionState(), 'L1 连接保持 ready').toBe('ready');
      expect(run.wire.peerSideCloseInfo, 'L1 零 close（不因拒答断连接）').toBeUndefined();
      expect(errors, `L1 ERROR 帧数｜${statesLabel(run, ids, labelOf)}`).toHaveLength(5);
      expect(
        errors.map((frame) => frame.namespaceId),
        `L1 每帧 namespaceId = OPEN 到达序（零连接级 ERROR）｜codes=[${errors.map((frame) => frame.code).join(', ')}]`,
      ).toEqual(ids);
      expect(
        errors.map((frame) => frame.code),
        'L1 code 列表 = NAMESPACE_UNAUTHORIZED×5',
      ).toEqual(['NAMESPACE_UNAUTHORIZED', 'NAMESPACE_UNAUTHORIZED', 'NAMESPACE_UNAUTHORIZED', 'NAMESPACE_UNAUTHORIZED', 'NAMESPACE_UNAUTHORIZED']);
      expect(
        failedEvents(recorder.events).filter((event) => event.cause === 'remote-error'),
        'L1 每 target 恰一次 namespace-failed{remote-error}',
      ).toHaveLength(5);
      expect(
        openSequence(run, 0, labelOf),
        'L1 OPEN 帧序 = addTarget 序（ns1..ns5）',
      ).toEqual(['ns1', 'ns2', 'ns3', 'ns4', 'ns5']);

      const edges = channelEdgesAfterReady(recorder.events, 1);
      const sequence = edgeChannelSequence(edges, labelOf);
      expect(
        sequence,
        `L1 channel 边沿（释放→补位）｜${statesLabel(run, ids, labelOf)}｜edges=[${sequence.join(', ')}]`,
      ).toEqual([
        'ns1:targeted>opening',
        'ns2:targeted>opening',
        'ns1:opening>failed',
        'ns3:targeted>opening',
        'ns2:opening>failed',
        'ns4:targeted>opening',
        'ns3:opening>failed',
        'ns5:targeted>opening',
        'ns4:opening>failed',
        'ns5:opening>failed',
      ]);
      expect(openingEdgesOf(edges, labelOf), 'L1 每 target 开启恰一次').toEqual([
        'ns1',
        'ns2',
        'ns3',
        'ns4',
        'ns5',
      ]);
      for (const label of ['ns1', 'ns2', 'ns3', 'ns4', 'ns5']) {
        expect(releaseEdgesOf(edges, labelOf, label), `L1 ${label} 每 episode 恰一次释放`).toEqual([
          'failed',
        ]);
      }
      expect(peakOpening(edges), 'L1 重放 opening 峰值 ≤2').toBeLessThanOrEqual(2);
      expect(statesOf(run, ids), 'L1 终态 5×failed').toEqual([
        'failed',
        'failed',
        'failed',
        'failed',
        'failed',
      ]);
    } finally {
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ L2 — AC④(a)：满窗 addTarget 排在既有等待者之后 ═══════════════════════════

describe('issue #479 L2：满窗 addTarget 排在既有等待者之后（FIFO 位置）', () => {
  it('L2（AC④(a)）：ns5 在 ns3/ns4 之后 opening，逐次释放各补位一次、峰值 ≤2', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 4,
      window: 2,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids), 'L2 首 tick：ns1/ns2 opening、ns3/ns4 targeted').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
      ]);
      const [added] = await appendTargets(run, 1);
      if (added === undefined) throw new Error('fixture: 追加 target 失败');
      const allIds = [...ids, added];
      const allLabels = makeLabels(allIds);
      await settle();

      expect(
        run.peer.getNamespaceState(added),
        `L2 满窗 addTarget 必须留在 targeted｜${statesLabel(run, allIds, allLabels)}`,
      ).toBe('targeted');
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        'L2 满窗 addTarget 不新增 OPEN',
      ).toHaveLength(2);
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), allLabels, 'ns5', 'targeted', 'opening'),
        'L2 ns5 未被提前启动',
      ).toBe(0);

      await releaseGate(gate, idAt(allIds, 0), allLabels);
      await settleUntil(
        () => run.peer.getNamespaceState(idAt(allIds, 2)) === 'opening',
        `L2 释放 ns1 后 ns3 补位（当前 ${String(statesOf(run, allIds))}）`,
      );
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), allLabels, 'ns3', 'targeted', 'opening'),
        'L2 ns3 targeted→opening 恰一次',
      ).toBe(1);
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), allLabels, 'ns5', 'targeted', 'opening'),
        'L2 ns5 不是 ns1 的补位者（排在既有等待者之后）',
      ).toBe(0);

      await releaseGate(gate, idAt(allIds, 1), allLabels);
      await settleUntil(
        () => run.peer.getNamespaceState(idAt(allIds, 3)) === 'opening',
        `L2 释放 ns2 后 ns4 补位（当前 ${String(statesOf(run, allIds))}）`,
      );
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), allLabels, 'ns4', 'targeted', 'opening'),
        'L2 ns4 targeted→opening 恰一次',
      ).toBe(1);
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), allLabels, 'ns5', 'targeted', 'opening'),
        'L2 ns5 仍未被启动',
      ).toBe(0);

      await releaseGate(gate, idAt(allIds, 2), allLabels);
      await settleUntil(
        () => run.peer.getNamespaceState(idAt(allIds, 4)) === 'opening',
        `L2 释放 ns3 后 ns5 补位（当前 ${String(statesOf(run, allIds))}）`,
      );
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), allLabels, 'ns5', 'targeted', 'opening'),
        'L2 ns5 targeted→opening 恰一次',
      ).toBe(1);

      const openingSequence = openingEdgesOf(channelEdges(recorder.events, 'peer'), allLabels);
      expect(
        openingSequence,
        `L2 targeted→opening 序列 = addTarget 序｜${statesLabel(run, allIds, allLabels)}`,
      ).toEqual(['ns1', 'ns2', 'ns3', 'ns4', 'ns5']);
      expect(
        peakOpening(channelEdges(recorder.events, 'peer')),
        'L2 重放 opening 峰值 ≤2',
      ).toBeLessThanOrEqual(2);

      await releaseGate(gate, idAt(allIds, 3), allLabels);
      await releaseGate(gate, idAt(allIds, 4), allLabels);
      await settleUntil(
        () => allLive(run, allIds),
        `L2 放行 ns4/ns5 后全部 live（当前 ${String(statesOf(run, allIds))}）`,
      );
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ L3 — AC④(b)：排队期不武装 open timer ═══════════════════════════

describe('issue #479 L3：排队期不武装 open timer', () => {
  it('L3（AC④(b)）：pending(B)===pending(A)（主判别）、4999 零 failure、5001 恰 1 timeout 归 in-flight', async () => {
    const recorderA = makeRecorder();
    const recorderB = makeRecorder();
    const a = await bootWindowed({
      targetCount: 2,
      window: 2,
      hub: 'edge',
      random: () => 0.999,
      backoff: SLOW_BACKOFF,
      peerObserver: recorderA.observer,
    });
    const b = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      random: () => 0.999,
      backoff: SLOW_BACKOFF,
      peerObserver: recorderB.observer,
    });
    try {
      // 1) 控制组 A = 2 in-flight；实验组 B = 2 in-flight + 3 queued。
      expect(statesOf(a.run, a.ids), 'L3 A 全部 in-flight').toEqual(['opening', 'opening']);
      expect(statesOf(b.run, b.ids), 'L3 B 2 in-flight + 3 queued').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);

      // 2) 主判别（AC④(b)）：排队 target 若武装 open timer，B 比 A 多 3 个 timer。
      const pendingA = a.run.peerNode.scheduler.pending();
      const pendingB = b.run.peerNode.scheduler.pending();
      expect(
        pendingB,
        `L3 排队期零 open timer（主判别）｜pending(A)=${pendingA} pending(B)=${pendingB}｜${statesLabel(b.run, b.ids, b.labelOf)}`,
      ).toBe(pendingA);

      // 3) 时间负控（辅）：4999 点所有 in-flight timer 尚未到期、queued 无 timer。
      await advanceMs(a.run, DEFAULT_OPEN_TIMEOUT_MS - 1);
      await advanceMs(b.run, DEFAULT_OPEN_TIMEOUT_MS - 1);
      await settle();
      expect(
        failedEvents(recorderA.events),
        `L3 A 4999 点零 namespace-failed｜${statesLabel(a.run, a.ids, a.labelOf)}`,
      ).toHaveLength(0);
      expect(
        failedEvents(recorderB.events),
        `L3 B 4999 点零 namespace-failed｜${statesLabel(b.run, b.ids, b.labelOf)}`,
      ).toHaveLength(0);
      expect(statesOf(a.run, a.ids), 'L3 A 4999 点 states 不变').toEqual(['opening', 'opening']);
      expect(statesOf(b.run, b.ids), 'L3 B 4999 点 states 不变').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);
      expect(a.run.connectionState(), 'L3 A 4999 点仍 ready').toBe('ready');
      expect(b.run.connectionState(), 'L3 B 4999 点仍 ready').toBe('ready');
      expect(
        b.run.peerNode.scheduler.pending(),
        'L3 4999 点 pending 仍相等（排队未烧 timer）',
      ).toBe(a.run.peerNode.scheduler.pending());

      // 4) 衔接既有 C3-timeout：累计 5001 恰跨首个 open timer 到期点；重拨到期 ≈ 5004.995 > 5001。
      await advanceMs(a.run, 2);
      await advanceMs(b.run, 2);
      await settle();
      const timeoutsA = failedEvents(recorderA.events).filter(
        (event) => event.cause === 'open-timeout',
      );
      const timeoutsB = failedEvents(recorderB.events).filter(
        (event) => event.cause === 'open-timeout',
      );
      expect(timeoutsA, 'L3 A 恰 1 个 namespace-failed{open-timeout}').toHaveLength(1);
      expect(timeoutsB, 'L3 B 恰 1 个 namespace-failed{open-timeout}').toHaveLength(1);
      const timeoutAName = timeoutsA[0]?.namespaceId;
      const timeoutBName = timeoutsB[0]?.namespaceId;
      expect(
        ['ns1', 'ns2'],
        `L3 A timeout 归 in-flight target（实际 ${String(timeoutAName)})`,
      ).toContain(timeoutAName === undefined ? 'missing' : a.labelOf(timeoutAName));
      expect(
        ['ns1', 'ns2'],
        `L3 B timeout 归 in-flight target、不是 ns3–ns5（实际 ${String(timeoutBName)}）`,
      ).toContain(timeoutBName === undefined ? 'missing' : b.labelOf(timeoutBName));
      expect(
        backoffEvents(recorderA.events).filter((event) => event.reason === 'namespace-recovery'),
        'L3 A 恰 1 次 namespace-recovery 退避',
      ).toHaveLength(1);
      expect(
        backoffEvents(recorderB.events).filter((event) => event.reason === 'namespace-recovery'),
        'L3 B 恰 1 次 namespace-recovery 退避',
      ).toHaveLength(1);
      expect(a.run.connectionState(), 'L3 A 恢复轨道 backoff').toBe('backoff');
      expect(b.run.connectionState(), 'L3 B 恢复轨道 backoff').toBe('backoff');
      expect(statesOf(a.run, a.ids), 'L3 A 收口后全部 disconnected').toEqual([
        'disconnected',
        'disconnected',
      ]);
      expect(statesOf(b.run, b.ids), 'L3 B 收口后全部 disconnected').toEqual([
        'disconnected',
        'disconnected',
        'disconnected',
        'disconnected',
        'disconnected',
      ]);
      expect(openingCount(a.run, a.ids), 'L3 A 零 opening 残留').toBe(0);
      expect(openingCount(b.run, b.ids), 'L3 B 零 opening 残留').toBe(0);
    } finally {
      a.gate.releaseAll();
      b.gate.releaseAll();
      await settle();
    }
  }, 30_000);
});

// ═══════════════════════════ L4 — no-sink：零应答 → 既有 open 超时释放 → 恢复轨道 ═══════════════════════════

describe('issue #479 L4：no-sink 零应答 → 既有 open 超时释放 → 恢复轨道', () => {
  it('L4：hub→peer 仅 HELLO_ACK、恰 1 timeout + 1 recovery、事件型精确 4 型、重连首 tick 恰 2', async () => {
    const recorder = makeRecorder();
    const run = await boot({
      start: false,
      waitFor: 'none',
      limits: { maxConcurrentOpensPerConnection: 2 },
      createHub: makeNoSinkHub,
      random: () => 0.999,
      backoff: SLOW_BACKOFF,
      peerObserver: recorder.observer,
    });
    const ids = await addTargets(run, 3);
    const labelOf = makeLabels(ids);
    run.peer.start();
    try {
      await settleUntil(
        () => run.wires.length >= 1 && run.connectionState() === 'ready',
        '首连接 ready',
      );
      await settle();

      // 1) 首 tick：Hub 零应答（无 OPEN_OK / 无 ERROR / 无 GOAWAY）。
      expect(hubKinds(run), `L4 hub→peer 仅 HELLO_ACK｜${statesLabel(run, ids, labelOf)}`).toEqual([
        'HELLO_ACK',
      ]);
      expect(statesOf(run, ids), 'L4 首 tick：2 in-flight + 1 queued').toEqual([
        'opening',
        'opening',
        'targeted',
      ]);
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        'L4 首 tick 恰 2 个 OPEN',
      ).toHaveLength(2);
      expect(run.connectionState(), 'L4 首 tick 连接 ready').toBe('ready');
      expect(run.wire.peerSideCloseInfo, 'L4 首 tick 零 close').toBeUndefined();

      // 2) 5001 落在「timeout 已触发、重拨 timer（≈5004.995）未触发」的确定窗口。
      await advanceMs(run, DEFAULT_OPEN_TIMEOUT_MS + 1);
      await settle();
      expect(run.connectionState(), 'L4 超时走既有 issue #254 轨道进入 backoff').toBe('backoff');
      expect(statesOf(run, ids), 'L4 收口后全部 disconnected').toEqual([
        'disconnected',
        'disconnected',
        'disconnected',
      ]);
      expect(openingCount(run, ids), 'L4 零 opening 残留').toBe(0);
      const timeouts = failedEvents(recorder.events).filter(
        (event) => event.cause === 'open-timeout',
      );
      expect(timeouts, 'L4 恰 1 个 namespace-failed{open-timeout}（不得每 target 各一）').toHaveLength(1);
      const timeoutName = timeouts[0]?.namespaceId;
      expect(
        ['ns1', 'ns2'],
        `L4 timeout 归 in-flight target（实际 ${String(timeoutName)}）`,
      ).toContain(timeoutName === undefined ? 'missing' : labelOf(timeoutName));
      expect(
        backoffEvents(recorder.events).filter((event) => event.reason === 'namespace-recovery'),
        'L4 恰 1 次 namespace-recovery 退避',
      ).toHaveLength(1);
      expect(
        peerKinds(run, 0).filter((kind) => kind === 'ERROR'),
        'L4 peer→hub 零 ERROR 帧（超时是本地 NAMESPACE_TIMEOUT 映射，零新 wire）',
      ).toEqual([]);

      // 事件型冻结集（评审 F-4）：精确相等，不使用 ⊆ 弱形式。
      const types = observerTypes(recorder.events);
      expect(
        types,
        `L4 观测型集精确 4 型（实际 [${types.join(', ')}]）`,
      ).toEqual([
        'channel-state-changed',
        'connection-backoff-scheduled',
        'connection-state-changed',
        'namespace-failed',
      ]);
      // C11 字段面负控：channel-state-changed 字段集不变、from/to ∈ 既有状态集。
      const channelEvents = channelEdges(recorder.events, 'peer');
      expect(channelEvents.length, 'L4 本场景仍有 channel 边沿').toBeGreaterThan(0);
      for (const event of channelEvents) {
        expect(Object.keys(event).sort(), 'L4 channel-state-changed 字段集不变').toEqual([
          'connectionId',
          'from',
          'namespaceId',
          'side',
          'to',
          'type',
        ]);
        expect(NS_STATES, `L4 from=${String(event.from)} 必须是既有状态`).toContain(event.from);
        expect(NS_STATES, `L4 to=${String(event.to)} 必须是既有状态`).toContain(event.to);
      }

      // 3) 恢复轨道重连：首 tick 恰 = 窗口（无死锁/无缩窗），Hub 仍零应答。
      await advanceMs(run, 200);
      await settleUntil(
        () => run.wires.length >= 2 && run.connectionState() === 'ready',
        'L4 恢复轨道重连 ready',
      );
      await settle();
      expect(run.wires, 'L4 恰 2 条 wire（恢复一次）').toHaveLength(2);
      expect(peerKinds(run), 'L4 wire2 首 tick = HELLO + 窗口 2 个 OPEN').toEqual([
        'HELLO',
        'OPEN_NAMESPACE',
        'OPEN_NAMESPACE',
      ]);
      expect(statesOf(run, ids), 'L4 重连首 tick：2 opening + 1 targeted').toEqual([
        'opening',
        'opening',
        'targeted',
      ]);
      expect(hubKinds(run), 'L4 wire2 hub→peer 仍仅 HELLO_ACK').toEqual(['HELLO_ACK']);
    } finally {
      await settle();
    }
  }, 30_000);
});

// ═══════════════════════════ L5 — removeTarget 于 opening 期：恰一次释放、无漂移 ═══════════════════════════

describe('issue #479 L5：removeTarget 于 opening 期——恰一次释放、无漂移', () => {
  it('L5：ns1 opening→closing 恰一次、ns3 队首补位恰一次、其它 target 不阻塞、ns1 不复活', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids), 'L5 首 tick：2 opening + 3 targeted').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);

      // M2：不 await——CLOSE 握手在 Hub pending 期被缓冲；先断言同同步段投影与释放边。
      const closing = run.peer.removeTarget(idAt(ids, 0));
      await settle();
      expect(
        ['closing', 'closed'],
        `L5 ns1 必须离开 opening（当前 ${String(run.peer.getNamespaceState(idAt(ids, 0)))}）`,
      ).toContain(run.peer.getNamespaceState(idAt(ids, 0)));
      expect(
        releaseEdgesOf(channelEdges(recorder.events, 'peer'), labelOf, 'ns1'),
        'L5 ns1 的 opening→* 边恰一次（= closing）',
      ).toEqual(['closing']);
      expect(
        edgeCount(channelEdges(recorder.events, 'peer'), labelOf, 'ns3', 'targeted', 'opening'),
        'L5 ns3 队首补位恰一次',
      ).toBe(1);
      expect(
        statesOf(run, ids).slice(3),
        'L5 ns4/ns5 仍未启动（窗口未再释放）',
      ).toEqual(['targeted', 'targeted']);
      expect(
        peakOpening(channelEdges(recorder.events, 'peer')),
        'L5 重放 opening 峰值 ≤2',
      ).toBeLessThanOrEqual(2);

      await releaseGate(gate, idAt(ids, 0), labelOf);
      await closing;
      expect(
        ['closing', 'closed'],
        `L5 放行 ns1 gate 后仍为终态（当前 ${String(run.peer.getNamespaceState(idAt(ids, 0)))}）`,
      ).toContain(run.peer.getNamespaceState(idAt(ids, 0)));
      for (const namespaceId of ids.slice(1)) {
        await releaseGate(gate, namespaceId, labelOf);
      }
      await settleUntil(
        () => ids.slice(1).every((id) => run.peer.getNamespaceState(id) === 'live'),
        `L5 ns1 之外其余 target 全 live（当前 ${String(statesOf(run, ids))}）`,
      );
      await settle();

      // 4) 重放：ns1 不复活；ns2..ns5 每 target 恰一次开启、每 episode 至多一次释放。
      const edges = channelEdges(recorder.events, 'peer');
      expect(
        edgeCount(edges, labelOf, 'ns1', 'targeted', 'opening'),
        'L5 全程 ns1 的 targeted→opening 恰一次（不复活）',
      ).toBe(1);
      expect(run.peer.getNamespaceState(idAt(ids, 0)), 'L5 ns1 不复活（非 live）').not.toBe('live');
      for (const label of ['ns2', 'ns3', 'ns4', 'ns5']) {
        expect(
          edgeCount(edges, labelOf, label, 'targeted', 'opening'),
          `L5 ${label} 的 targeted→opening 恰一次`,
        ).toBe(1);
        expect(
          releaseEdgesOf(edges, labelOf, label).length,
          `L5 ${label} 每 opening episode 至多一次释放`,
        ).toBeLessThanOrEqual(1);
      }
      expect(peakOpening(edges), 'L5 全程重放 opening 峰值 ≤2').toBeLessThanOrEqual(2);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ L6 — 连接失联投影：恰一次释放、归零、重连空窗 ═══════════════════════════

describe('issue #479 L6：连接失联投影——恰一次释放、归零、重连空窗', () => {
  it('L6：每 opening 恰一次 →disconnected、失联后零新 opening、重连首 tick 恰 2、无旧代重复', async () => {
    const recorder = makeRecorder();
    const fixture = await bootWindowed({
      targetCount: 5,
      window: 2,
      hub: 'edge',
      peerObserver: recorder.observer,
    });
    const { run, ids, gate, labelOf } = fixture;
    try {
      expect(statesOf(run, ids), 'L6 首 tick：2 opening + 3 targeted').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);
      const opensBefore = peerKinds(run, 0).filter((kind) => kind === 'OPEN_NAMESPACE').length;
      expect(opensBefore, 'L6 首代 OPEN 数 = 窗口 2').toBe(2);

      run.wire.closePeerSide(1006, 'network lost');
      await settleUntil(() => run.connectionState() === 'backoff', '断线进入 backoff');
      await settle();

      const lostEdges = channelEdges(recorder.events, 'peer');
      expect(releaseEdgesOf(lostEdges, labelOf, 'ns1'), 'L6 ns1 opening→disconnected 恰一次').toEqual([
        'disconnected',
      ]);
      expect(releaseEdgesOf(lostEdges, labelOf, 'ns2'), 'L6 ns2 opening→disconnected 恰一次').toEqual([
        'disconnected',
      ]);
      expect(openingCount(run, ids), 'L6 失联投影后零 opening').toBe(0);
      expect(statesOf(run, ids), 'L6 失联投影后全部 disconnected').toEqual([
        'disconnected',
        'disconnected',
        'disconnected',
        'disconnected',
        'disconnected',
      ]);
      expect(peakOpening(lostEdges), 'L6 失联前重放 opening 峰值 ≤2').toBeLessThanOrEqual(2);

      // 2) 失联段零新 t→o、零新 OPEN：以 peer `to:'backoff'` 为机器判定分界。
      expect(
        peerKinds(run, 0).filter((kind) => kind === 'OPEN_NAMESPACE'),
        'L6 backoff 期零新 OPEN',
      ).toHaveLength(opensBefore);
      const boundary = lostBoundaryIndex(recorder.events);
      expect(boundary, 'L6 失联分界存在（peer connection-state-changed{to:backoff}）').toBeGreaterThanOrEqual(0);
      const afterLoss = recorder.events.slice(boundary);
      const openingAfterLoss = afterLoss.filter(
        (event): event is ChanEvent =>
          event.type === 'channel-state-changed' && event.side === 'peer' && event.to === 'opening',
      );
      expect(openingAfterLoss, 'L6 失联后零 targeted→opening（收口期泵被守卫吸收）').toHaveLength(0);
      const releaseAfterLoss = afterLoss.filter(
        (event): event is ChanEvent =>
          event.type === 'channel-state-changed' && event.side === 'peer' && event.from === 'opening',
      );
      expect(releaseAfterLoss, 'L6 失联后 opening→* 边恰 2（两在途各释放一次）').toHaveLength(2);

      // 3) 重连：5 > 2 → 两阶段；首 tick 恰 2 OPEN、d→t 全部先于 t→o。
      await advanceMs(run, 200);
      await settleUntil(
        () => run.wires.length >= 2 && run.connectionState() === 'ready',
        'L6 重连 ready',
      );
      await settle();
      expect(
        peerKinds(run).filter((kind) => kind === 'OPEN_NAMESPACE'),
        'L6 重连首 tick OPEN 恰 2（无上一代残留槽位）',
      ).toHaveLength(2);
      expect(statesOf(run, ids), 'L6 重连首 tick：2 opening + 3 targeted').toEqual([
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);
      const generation2 = channelEdgesAfterReady(recorder.events, 2);
      const sequence = edgeChannelSequence(generation2, labelOf);
      expect(
        sequence,
        `L6 第二代重连序（> 窗口两阶段）｜${statesLabel(run, ids, labelOf)}｜edges=[${sequence.join(', ')}]`,
      ).toEqual([
        'ns1:disconnected>targeted',
        'ns2:disconnected>targeted',
        'ns3:disconnected>targeted',
        'ns4:disconnected>targeted',
        'ns5:disconnected>targeted',
        'ns1:targeted>opening',
        'ns2:targeted>opening',
      ]);
      expect(openingEdgesOf(generation2, labelOf), 'L6 第二代开启序 = Map 序前 2').toEqual([
        'ns1',
        'ns2',
      ]);

      // 4) 无旧代重复：每代恰一次边（全量重放 = 两代合并）。
      const allEdges = channelEdges(recorder.events, 'peer');
      expect(
        edgeCount(allEdges, labelOf, 'ns1', 'targeted', 'opening'),
        'L6 ns1 两代各一次 targeted→opening',
      ).toBe(2);
      expect(
        edgeCount(allEdges, labelOf, 'ns3', 'targeted', 'opening'),
        'L6 ns3 从未 opening（窗口 2 两代首 tick 都只开 ns1/ns2）',
      ).toBe(0);
      expect(
        edgeCount(allEdges, labelOf, 'ns3', 'disconnected', 'targeted'),
        'L6 ns3 仅第二代一次 disconnected→targeted（无旧代重复投影）',
      ).toBe(1);
      expect(
        edgeCount(allEdges, labelOf, 'ns1', 'opening', 'disconnected'),
        'L6 ns1 第一代 opening→disconnected 恰一次',
      ).toBe(1);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 30_000);
});

// ═══════════════════════════ L7 — D1 红线：≤ 窗口混合重连序 ═══════════════════════════

describe('issue #479 L7：≤ 窗口混合 disconnected+targeted 重连序 = HEAD / ADR 0036 修订段序', () => {
  it('L7（D1 红线）：修复前红于序列差；修复后 = [ns1 d>t, ns1 t>o, ns2 d>t, ns2 t>o, ns3 t>o, ns4 t>o]', async () => {
    const { run, ids, gate, labelOf, events } = await bootMixedReconnect({
      window: 4,
      liveCount: 2,
      addedCount: 2,
    });
    try {
      const generation2 = channelEdgesAfterReady(events, 2);
      const sequence = edgeChannelSequence(generation2, labelOf);
      expect(
        sequence,
        `L7 D1 红线：≤ 窗口混合重连序｜${statesLabel(run, ids, labelOf)}｜edges=[${sequence.join(', ')}]`,
      ).toEqual([
        'ns1:disconnected>targeted',
        'ns1:targeted>opening',
        'ns2:disconnected>targeted',
        'ns2:targeted>opening',
        'ns3:targeted>opening',
        'ns4:targeted>opening',
      ]);

      expect(statesOf(run, ids), 'L7 冻结时 4 target 全部 opening').toEqual([
        'opening',
        'opening',
        'opening',
        'opening',
      ]);
      expect(peakOpening(generation2), 'L7 重放 opening 峰值 ≤4').toBeLessThanOrEqual(4);
      expect(
        openSequence(run, 1, labelOf),
        'L7 wire2 OPEN 帧序 = Map 序（ns1..ns4）',
      ).toEqual(['ns1', 'ns2', 'ns3', 'ns4']);

      gate.releaseAll();
      await settleUntil(
        () => allLive(run, ids),
        `L7 放行后 4 target 全 live（当前 ${String(statesOf(run, ids))}）`,
      );
      expect(hubErrorCodes(run, 1), 'L7 零 hub 错误帧').toEqual([]);
      expect(run.wire.peerSideCloseInfo, 'L7 零 close').toBeUndefined();
      expect(
        openingEdgesOf(channelEdgesAfterReady(events, 2), labelOf),
        'L7 开启序 = Map 序（ns1..ns4）',
      ).toEqual(['ns1', 'ns2', 'ns3', 'ns4']);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});

// ═══════════════════════════ L8 — > 窗口登记序（d→t 整体前移） ═══════════════════════════

describe('issue #479 L8：> 窗口两阶段登记序（d→t 整体前移，ADR 0036 :101）', () => {
  it('L8a（全 disconnected、> 窗口）：7 d>t 全先于 t>o、首 tick 恰 4、放行后 7 全 live', async () => {
    const { run, ids, gate, labelOf, events } = await bootMixedReconnect({
      window: 4,
      liveCount: 7,
      addedCount: 0,
    });
    try {
      const generation2 = channelEdgesAfterReady(events, 2);
      const sequence = edgeChannelSequence(generation2, labelOf);
      expect(
        sequence,
        `L8a > 窗口全 disconnected 两阶段序｜${statesLabel(run, ids, labelOf)}｜edges=[${sequence.join(', ')}]`,
      ).toEqual([
        'ns1:disconnected>targeted',
        'ns2:disconnected>targeted',
        'ns3:disconnected>targeted',
        'ns4:disconnected>targeted',
        'ns5:disconnected>targeted',
        'ns6:disconnected>targeted',
        'ns7:disconnected>targeted',
        'ns1:targeted>opening',
        'ns2:targeted>opening',
        'ns3:targeted>opening',
        'ns4:targeted>opening',
      ]);
      expect(statesOf(run, ids), 'L8a 首 tick：4 opening + 3 targeted').toEqual([
        'opening',
        'opening',
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);
      expect(openingEdgesOf(generation2, labelOf), 'L8a 开启序 = Map 序前 4').toEqual([
        'ns1',
        'ns2',
        'ns3',
        'ns4',
      ]);

      // > 窗口：一次 releaseAll 只结算当前挂起的 4 个 OPEN；先 disarm 使后续补位
      // （ns5..ns7）的 registry.open 不再被扣住（gate 语义 = 放行全部），再释放挂起者。
      gate.disarm();
      gate.releaseAll();
      await settleUntil(
        () => allLive(run, ids),
        `L8a 放行后 7 target 全 live（当前 ${String(statesOf(run, ids))}）`,
      );
      expect(run.wire.peerSideCloseInfo, 'L8a 零 close').toBeUndefined();
      expect(hubErrorCodes(run, 1), 'L8a 零 hub 错误帧').toEqual([]);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);

  it('L8b（混合 d/t、> 窗口）：全部 d→t 先于首个 t→o、首 tick 恰 4、无 t>o 抢跑', async () => {
    const { run, ids, gate, labelOf, events } = await bootMixedReconnect({
      window: 4,
      liveCount: 3,
      addedCount: 4,
    });
    try {
      const generation2 = channelEdgesAfterReady(events, 2);
      const sequence = edgeChannelSequence(generation2, labelOf);
      expect(
        sequence,
        `L8b > 窗口混合重连两阶段序｜${statesLabel(run, ids, labelOf)}｜edges=[${sequence.join(', ')}]`,
      ).toEqual([
        'ns1:disconnected>targeted',
        'ns2:disconnected>targeted',
        'ns3:disconnected>targeted',
        'ns1:targeted>opening',
        'ns2:targeted>opening',
        'ns3:targeted>opening',
        'ns4:targeted>opening',
      ]);
      const lastProjection = lastProjectionIndex(generation2);
      const firstOpening = firstOpeningIndex(generation2);
      expect(lastProjection, 'L8b 存在 disconnected→targeted 边').toBeGreaterThanOrEqual(0);
      expect(firstOpening, 'L8b 存在 targeted→opening 边').toBeGreaterThanOrEqual(0);
      expect(
        lastProjection < firstOpening,
        `L8b 全部 d→t 先于首个 t→o（lastProjection=${lastProjection}、firstOpening=${firstOpening}）`,
      ).toBe(true);
      expect(statesOf(run, ids), 'L8b 首 tick：4 opening + 3 targeted').toEqual([
        'opening',
        'opening',
        'opening',
        'opening',
        'targeted',
        'targeted',
        'targeted',
      ]);

      // 同 L8a：先 disarm 再结算挂起 OPEN，使后续补位不受 gate 阻塞。
      gate.disarm();
      gate.releaseAll();
      await settleUntil(
        () => allLive(run, ids),
        `L8b 放行后 7 target 全 live（当前 ${String(statesOf(run, ids))}）`,
      );
      expect(run.wire.peerSideCloseInfo, 'L8b 零 close').toBeUndefined();
      expect(hubErrorCodes(run, 1), 'L8b 零 hub 错误帧').toEqual([]);
    } finally {
      gate.releaseAll();
      await settle();
    }
  }, 20_000);
});
