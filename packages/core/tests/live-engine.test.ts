// App 資料層（@paipai/core/store/live-engine＋outbox-core＋pending-photos）單元測試：
// 假的 Supabase client ＋ 記憶體版 MMKV（memorySyncKV），不需要 React Native。
// 執行（repo 根目錄）：npx tsx packages/core/tests/live-engine.test.ts
//   （沒有 tsx 時：node_modules/.bin/jiti packages/core/tests/live-engine.test.ts）
// 和 /home/claude/tools/qa/outbox.test.ts（網頁版 live-sync）同一組情境，另外加上 App 專屬的：
// start_timer_v3（前端 id＋離線開始時間）、MMKV 持久化、檔案型離線照片、背景暫停 Realtime、手動刪除、SyncDot id。
import { randomUUID } from "node:crypto";
import { buildEngineActions, classifyError, LiveEngine, slimSnapshot, type EngineSyncStatus } from "../src/store/live-engine";
import { BACKOFF_MS, collectPendingRefs, defaultBackoff, jobTargetIds, memorySyncKV, prefixedKV, replaceRefs, type StoredJob } from "../src/store/outbox-core";
import { createPendingPhotos } from "../src/store/pending-photos";
import { ClockEstimator } from "../src/clock";
import { emptyState, SyncError } from "../src/store/supabase-backend";
import type { PrototypeState } from "../src/types";

/* ───────── 假的 Supabase ───────── */
const calls: string[] = [];
const NET = { message: "TypeError: Network request failed", code: "" };
let net = false; // 請求送不到
let lostResponses = 0; // 送到了、伺服器也做了，但回應在路上掉了
const rpcErrors: Record<string, { message: string; code: string } | undefined> = {};
const insertErrors: Record<string, { message: string; code: string } | undefined> = {};
const uploads: string[] = [];
const serverRows: Record<string, Record<string, unknown>[]> = {};
const rpcArgs: { fn: string; args: Record<string, unknown> | undefined }[] = [];
let channels = 0;
let removedChannels = 0;
let selects = 0;

const now = new Date().toISOString();
const db: Record<string, Record<string, unknown>[]> = {
  profiles: [{ id: "me", display_name: "我" }],
  rooms: [{ id: "r1", name: "房", status: "active", start_date: "2026-12-01", goal_mode: "none", goal_type: "time", goal_unit: "分鐘", goal_target: 1, member_limit: 8, created_by: "me", created_at: now }],
  room_members: [{ id: "m1", room_id: "r1", user_id: "me", role: "admin", joined_at: now }],
  tasks: [{ id: "t1", room_id: "r1", title: "讀書", tracking_type: "time", target_value: 30, target_period: "daily", unit: "分鐘", counts_toward_room: true, created_by: "me", created_at: now }],
};

function respond<T>(label: string, ok: () => T): Promise<T | { data: null; error: typeof NET; status: number }> {
  if (net) {
    calls.push(`${label} ✗`);
    return Promise.resolve({ data: null, error: NET, status: 0 });
  }
  calls.push(label);
  const res = ok();
  if (lostResponses > 0) {
    lostResponses--;
    return Promise.resolve({ data: null, error: NET, status: 0 });
  }
  return Promise.resolve(res);
}

function q(table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const self: any = {
    _op: "select",
    select() {
      return self;
    },
    gte() {
      return self;
    },
    order() {
      return self;
    },
    range() {
      selects++;
      if (net) return Promise.resolve({ data: null, error: NET, count: null, status: 0 });
      const data = db[table] ?? [];
      return Promise.resolve({ data, error: null, count: data.length, status: 200 });
    },
    insert(rows: Record<string, unknown>[]) {
      return respond(`insert ${table} ${rows.map((r) => r.id).join(",")}`, () => {
        const err = insertErrors[table];
        if (err) {
          insertErrors[table] = undefined;
          return { error: err, status: 409 };
        }
        (serverRows[table] ??= []).push(...rows);
        return { error: null, status: 201 };
      });
    },
    upsert(rows: Record<string, unknown>[], o: { ignoreDuplicates: boolean }) {
      return respond(`upsert ${table} ${rows.map((r) => r.id).join(",")} ${o.ignoreDuplicates}`, () => {
        for (const r of rows) if (!(serverRows[table] ??= []).some((x) => x.id === r.id)) serverRows[table].push(r);
        return { error: null, status: 201 };
      });
    },
    update(patch: unknown) {
      self._op = "update";
      self._patch = patch;
      return self;
    },
    delete() {
      self._op = "delete";
      return self;
    },
    in(_c: string, ids: string[]) {
      if (self._op === "update") return { select: () => respond(`update ${table} ${ids.join(",")}`, () => ({ data: ids.map((id) => ({ id })), error: null, status: 200 })) };
      return respond(`delete ${table} ${ids.join(",")}`, () => ({ error: null, status: 204 }));
    },
  };
  return self;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const client: any = {
  from: q,
  rpc: (fn: string, args: Record<string, unknown> | undefined) => {
    if (fn === "hidden_user_ids") return Promise.resolve({ data: [], error: null });
    return respond(`rpc ${fn}${args?.p_id !== undefined ? ` ${args.p_id}` : ""}`, () => {
      rpcArgs.push({ fn, args });
      const err = rpcErrors[fn];
      if (err) {
        rpcErrors[fn] = undefined;
        return { data: null, error: err, status: 400 };
      }
      // 計時存在伺服器上（重新讀取時才不會把本地的計時蓋掉）
      const a = args ?? {};
      if (fn === "start_timer_v3" && !(db.task_sessions ?? []).some((x) => x.id === a.p_id))
        db.task_sessions = [{ id: a.p_id, room_id: "r1", task_id: a.p_task, user_id: "me", start_time: a.p_started_at, resumed_at: a.p_started_at, accumulated_seconds: 0, status: "running" }];
      // pause_timer_v2／resume_timer_v2：用 p_at（夾在 [resumed_at, now]），和 migration v16 一樣
      const at = (fallback: number) => (a.p_at ? Math.min(Date.now(), Math.max(Date.parse(String(a.p_at)), fallback)) : Date.now());
      if (fn === "pause_timer" || fn === "pause_timer_v2") {
        const cur = (db.task_sessions ?? []).find((x) => x.status === "running");
        if (!cur) return { data: null, error: { message: "沒有進行中的計時。", code: "P0001" }, status: 400 };
        const from = Date.parse(String(cur.resumed_at));
        db.task_sessions = [{ ...cur, status: "paused", resumed_at: null, accumulated_seconds: Number(cur.accumulated_seconds) + (at(from) - from) / 1000 }];
      }
      if (fn === "resume_timer" || fn === "resume_timer_v2") {
        const cur = (db.task_sessions ?? []).find((x) => x.status === "paused");
        if (!cur) return { data: null, error: { message: "沒有暫停中的計時。", code: "P0001" }, status: 400 };
        db.task_sessions = [{ ...cur, status: "running", resumed_at: new Date(at(Date.now() - 12 * 3600_000)).toISOString() }];
      }
      if (fn === "cancel_timer" || fn === "finish_timer_v3") db.task_sessions = [];
      return { data: fn === "finish_timer_v3" ? 5 : null, error: null, status: 200 };
    });
  },
  storage: {
    from: () => ({
      upload: (path: string) => {
        if (net) return Promise.resolve({ data: null, error: { name: "StorageUnknownError", message: "Network request failed" } });
        uploads.push(path);
        calls.push(`upload ${path}`);
        return Promise.resolve({ data: { path }, error: null });
      },
    }),
  },
  channel: () => {
    channels++;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ch: any = { on: () => ch, subscribe: () => ch };
    return ch;
  },
  removeChannel: () => {
    removedChannels++;
    return Promise.resolve();
  },
};

/* ───────── 記憶體版 App 環境（MMKV、檔案、NetInfo、AppState） ───────── */
const outboxMMKV = memorySyncKV(); // paipai-outbox（登出也不清）
const mainMMKV = memorySyncKV(); // paipai（快照、旗標）
const files = new Set<string>();
let online = true;
let foreground = true;

const photos = createPendingPhotos({
  kv: outboxMMKV,
  uploadFile: (path) => client.storage.from("photos").upload(path),
  fileExists: (f) => files.has(f),
  deleteFile: (f) => void files.delete(f),
});
const jobStore = prefixedKV<StoredJob>(outboxMMKV, "job:", (j) => j.key);

function newEngine() {
  const errors: string[] = [];
  const syncs: EngineSyncStatus[] = [];
  const e = new LiveEngine(
    client,
    { onState: () => {}, onStatus: () => {}, onError: (m) => errors.push(m), onSync: (s) => syncs.push(s) },
    {
      jobStore,
      snapshots: {
        read: (uid) => {
          const raw = mainMMKV.getString(`snapshot:${uid}`);
          return raw ? (JSON.parse(raw) as PrototypeState) : null;
        },
        write: (uid, s) => mainMMKV.set(`snapshot:${uid}`, JSON.stringify(s)),
        clear: () => {
          for (const k of mainMMKV.getAllKeys()) if (k.startsWith("snapshot:")) mainMMKV.remove(k);
        },
      },
      flags: { get: (k) => mainMMKV.getString(k) ?? null, set: (k, v) => (v === null ? mainMMKV.remove(k) : mainMMKV.set(k, v)) },
      photos: { upload: (ref) => photos.upload(ref), purge: async (uid) => photos.purge(uid) },
      newId: () => randomUUID(),
      isOnline: () => online,
      isForeground: () => foreground,
      retryIntervalMs: 0,
    },
  );
  return { engine: e, actions: buildEngineActions(e), errors, syncs };
}

/* ───────── 小工具 ───────── */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
let lastErrors: string[] = [];
const assert = (c: unknown, m: string) => {
  if (!c) {
    failed++;
    console.error("FAIL -", m, "\n  calls:", calls.join(" | "), "\n  errors:", lastErrors.join(" | "));
  } else console.log("ok -", m);
};
const writes = () => calls.filter((c) => !c.startsWith("select"));
const goOffline = () => {
  online = false;
  net = true;
};
const goOnline = () => {
  online = true;
  net = false;
};

(async () => {
  /* 1. 純函式 */
  {
    const obj = { a: { b: "pending:1", c: ["x", "pending:2"] }, d: { e: 1 } };
    const r = replaceRefs(obj, new Map([["pending:1", "sb:p1"]]));
    assert(r.a.b === "sb:p1" && r.a.c === obj.a.c && r.d === obj.d && obj.a.b === "pending:1", "replaceRefs: only changed branches are copied");
    assert(replaceRefs(obj, new Map([["nope", "x"]])) === obj, "replaceRefs: no match → same object");
    assert(collectPendingRefs(obj).join() === "pending:1,pending:2", "collectPendingRefs finds nested refs");
    assert(classifyError(new SyncError("x", true, "network"), { attempts: 0 }).verdict === "retry", "network error → retry");
    assert(classifyError(new SyncError("x", true, "permanent", "42501"), { attempts: 0 }).verdict === "drop", "RLS error → drop");
    assert(classifyError(new SyncError("x", false, "server"), { attempts: 5 }).verdict === "drop", "5xx → drop after 6 tries");
    assert(classifyError(new TypeError("Network request failed"), { attempts: 0 }).verdict === "retry", "RN fetch TypeError → retry");
    assert(classifyError(new Error("boom"), { attempts: 0 }, false).verdict === "retry", "any error while NetInfo says offline → retry");
    assert(BACKOFF_MS.join() === "1000,3000,8000,30000,120000" && defaultBackoff(1) === 1000 && defaultBackoff(9) === 120_000, "backoff 1s/3s/8s/30s/2m (RN-UX §5.11)");
    assert(
      jobTargetIds({ kind: "rpc", fn: "start_timer_v3", args: { p_id: "s1" } }).join() === "s1" &&
        jobTargetIds({ kind: "ops", ops: [{ kind: "insert", table: "messages", rows: [{ id: "m9" }] }] }).join() === "m9",
      "jobTargetIds: rpc p_id and inserted row ids",
    );
    const kv = prefixedKV<{ k: string }>(outboxMMKV, "t:", (v) => v.k);
    await kv.put({ k: "a" });
    outboxMMKV.set("t:bad", "{not json");
    assert((await kv.all()).length === 1 && (await kv.get("a"))?.k === "a", "prefixedKV: round-trip, broken JSON ignored");
    await kv.del("a");
    outboxMMKV.remove("t:bad");
    const old = new Date(Date.now() - 100 * 86_400_000).toISOString();
    const big = { ...emptyState("me"), activities: [{ id: "a1", roomId: "r1", userId: "me", activityType: "joined" as const, metadata: {}, createdAt: old }] };
    assert(slimSnapshot(big).activities.length === 0, "snapshot keeps only last 90 days of activities");
    // 時鐘：真實偏差 +2345ms、Date 只到秒、往返 80～300ms
    const est = new ClockEstimator();
    let seen: number | null = null;
    est.subscribe((v) => (seen = v));
    for (let i = 0; i < 12; i++) {
      const t0 = 1_000_000 + i * 7_313;
      const rtt = 80 + ((i * 37) % 220);
      const serverAt = t0 + rtt / 2 + 2345;
      est.sample(t0, t0 + rtt, Math.floor(serverAt / 1000) * 1000);
    }
    assert(est.offsetMs !== null && Math.abs(est.offsetMs - 2345) < 300 && seen === est.offsetMs, `clock offset from Date headers ≈ +2345ms (${est.offsetMs})`);
    est.sample(5_000_000, 5_000_100, Math.floor((5_000_050 - 60_000) / 1000) * 1000); // 裝置時間被改了 → 重來
    assert(Math.abs((est.offsetMs ?? 0) + 60_000) < 1100, `clock jump → estimator resets (${est.offsetMs})`);
    est.sample(6_000_000, 6_009_000, 6_000_000); // 往返 9 秒：不用
    assert(Math.abs((est.offsetMs ?? 0) + 60_000) < 1100, "slow samples ignored");
  }

  /* 2. 離線排三筆 → 順序不變、畫面一直有、重新讀取不會蓋掉 */
  const a = newEngine();
  lastErrors = a.errors;
  a.engine.setUser("me");
  await sleep(50);
  assert(a.engine.get().rooms.length === 1, "snapshot loaded");
  assert(channels === 1, "realtime subscribed on sign-in (foreground)");
  goOffline();
  a.engine.setOnline(false);
  calls.length = 0;
  a.actions.sendMessage("r1", "一");
  a.actions.sendMessage("r1", "二");
  a.actions.sendMessage("r1", "三");
  await sleep(30);
  assert(a.engine.outbox.size === 3, "3 jobs pending while offline");
  assert(writes().length === 0, "offline: no request attempted (NetInfo offline)");
  assert((await jobStore.all()).length === 3, "jobs persisted to MMKV before running");
  const st = a.engine.getSyncStatus();
  assert(st.pending === 3 && !st.online, "sync status: 3 pending, offline");
  const msgIds = a.engine.get().messages.map((m) => m.id);
  assert(msgIds.every((id) => st.pendingIds.has(id)), "sync.pendingIds has the unsent message ids (SyncDot)");
  a.engine.requestReload(0);
  await sleep(30);
  assert(a.engine.get().messages.map((m) => m.content).join() === "一,二,三", "reload while outbox non-empty keeps local changes");

  /* 3. 關掉 App 再開：從 MMKV 重送、順序照舊；別人的工作丟掉 */
  await jobStore.put({ key: "other:1", userId: "other", seq: 1, createdAt: Date.now(), attempts: 0, uncertain: false, job: { kind: "rpc", fn: "cancel_timer" } });
  a.engine.dispose(); // 會先把快照寫進去
  const b = newEngine();
  lastErrors = b.errors;
  b.engine.setUser("me");
  assert(b.engine.get().messages.map((m) => m.content).join() === "一,二,三", "cold start (offline): snapshot read synchronously shows local changes");
  await sleep(30);
  assert(b.engine.outbox.size === 3, "after restart: 3 jobs restored from MMKV");
  assert(!(await jobStore.all()).some((j) => j.userId === "other"), "other user's job dropped from store");
  goOnline();
  calls.length = 0;
  b.engine.setOnline(true); // NetInfo 恢復 → kick
  await sleep(100);
  const contents = (serverRows.messages ?? []).map((m) => m.content).join();
  assert(contents === "一,二,三", `replayed in order (${contents})`);
  assert(!writes().some((c) => c.includes("cancel_timer")), "other user's job never executed");
  assert(b.engine.outbox.size === 0 && (await jobStore.all()).length === 0, "outbox empty after flush");
  assert(b.engine.getSyncStatus().pendingIds.size === 0 && b.engine.getSyncStatus().online, "sync status cleared");

  /* 4. 永久錯誤：丟掉那一筆＋錯誤提示，後面的照送 */
  b.errors.length = 0;
  calls.length = 0;
  insertErrors.messages = { message: "new row violates row-level security policy", code: "42501" };
  b.actions.sendMessage("r1", "壞的");
  b.actions.sendMessage("r1", "好的");
  await sleep(100);
  assert(b.errors.some((e) => e.includes("沒有權限")), "permanent error → onError");
  assert((serverRows.messages ?? []).some((m) => m.content === "好的") && b.engine.outbox.size === 0, "bad job dropped, next job still sent");

  /* 5. 送到了但回應掉了：1 秒後重送用 upsert（id 已存在略過），不會重複也不報錯 */
  b.errors.length = 0;
  calls.length = 0;
  lostResponses = 1;
  b.actions.sendMessage("r1", "隧道");
  await sleep(40);
  const failedJob = b.engine.outbox.jobs[0];
  assert(failedJob?.attempts === 1 && failedJob.uncertain && !!failedJob.lastError && b.engine.getSyncStatus().blocked, "network failure → attempts=1, uncertain, lastError, blocked");
  await sleep(1200);
  const n = (serverRows.messages ?? []).filter((m) => m.content === "隧道").length;
  assert(n === 1 && b.errors.length === 0 && writes().some((c) => c.startsWith("upsert messages")), `lost response → idempotent retry after 1s backoff (rows=${n})`);

  /* 6. create_room 回應掉了：重送遇到 23505 當作成功 */
  b.errors.length = 0;
  lostResponses = 1;
  b.engine.rpc("create_room", { p: { id: "room-x" } });
  await sleep(20);
  rpcErrors.create_room = { message: "duplicate key value violates unique constraint", code: "23505" };
  await sleep(1300);
  assert(b.errors.length === 0 && b.engine.outbox.size === 0, "create_room uncertain retry + 23505 → success");

  /* 7. 計時（start_timer_v3） */
  const setStarted = (minAgo: number) => {
    const s = b.engine.get();
    const start = new Date(Date.now() - minAgo * 60_000).toISOString();
    b.engine.commit({ ...s, sessions: s.sessions.map((x) => ({ ...x, startTime: start, resumedAt: start })) }, false);
  };
  // 7a. 線上：start_timer_v3(p_id = 本地 session id, p_started_at) → finish_timer_v3(p_id = 本地紀錄 id)
  calls.length = 0;
  rpcArgs.length = 0;
  assert(b.actions.startTimer("r1", "t1", { note: "出發" }).ok, "start timer");
  const sess = b.engine.get().sessions[0];
  await sleep(30);
  const startCall = rpcArgs.find((x) => x.fn === "start_timer_v3");
  assert(
    startCall?.args?.p_id === sess.id && startCall.args.p_started_at === sess.startTime && startCall.args.p_task === "t1" && startCall.args.p_note === "出發",
    "online start → start_timer_v3(p_id=session id, p_started_at=local start)",
  );
  setStarted(5);
  const fin = b.actions.finishTimer({ note: "好" });
  await sleep(50);
  assert(fin.ok && writes().some((c) => c === `rpc finish_timer_v3 ${fin.recordId}`), "online finish → finish_timer_v3(p_id=record id)");

  // 7b. 離線開始、連上後才結束（準時送）：開始時間是手機的 → 用 finish_timer_v3（不用 cancel＋insert）
  calls.length = 0;
  rpcArgs.length = 0;
  goOffline();
  b.engine.setOnline(false);
  assert(b.actions.startTimer("r1", "t1").ok, "start timer offline");
  const offSess = b.engine.get().sessions[0];
  for (const j of b.engine.outbox.jobs) j.createdAt -= 10 * 60_000; // 離線很久之後才連上
  goOnline();
  b.engine.setOnline(true);
  await sleep(50);
  const offStart = rpcArgs.find((x) => x.fn === "start_timer_v3");
  assert(offStart?.args?.p_started_at === offSess.startTime, "late start sent with the offline press time (p_started_at)");
  setStarted(8);
  const fin2 = b.actions.finishTimer({});
  await sleep(50);
  assert(fin2.ok && writes().includes(`rpc finish_timer_v3 ${fin2.recordId}`) && !writes().includes("rpc cancel_timer"), "late start (v3) + on-time finish → finish_timer_v3 (server time is right)");

  // 7c. 離線開始＋離線結束（晚送）→ cancel_timer＋直接寫入手機算的紀錄
  calls.length = 0;
  goOffline();
  b.engine.setOnline(false);
  assert(b.actions.startTimer("r1", "t1").ok, "start timer offline (2)");
  setStarted(7);
  const fin3 = b.actions.finishTimer({});
  await sleep(20);
  for (const j of b.engine.outbox.jobs) j.createdAt -= 60_000;
  goOnline();
  b.engine.setOnline(true);
  await sleep(100);
  const w = writes();
  const rec = (serverRows.task_records ?? []).find((r) => r.id === fin3.recordId);
  assert(
    w[0]?.startsWith("rpc start_timer_v3") && w.includes("rpc cancel_timer") && !w.some((c) => c.startsWith("rpc finish_timer_v3")) && rec && Number(rec.value) >= 6.9,
    `offline finish → cancel_timer + direct insert with phone minutes (${rec?.value})`,
  );

  // 7d. 離線暫停、晚送：pause_timer_v2(p_at = 按下的時間) → 伺服器算得準，結束照樣用 finish_timer_v3
  calls.length = 0;
  assert(b.actions.startTimer("r1", "t1").ok, "start timer (3)");
  await sleep(30);
  goOffline();
  b.engine.setOnline(false);
  setStarted(6);
  // 伺服器那邊也是 6 分鐘前開始的（不然重新讀取會把本地的開始時間換回來）
  db.task_sessions = (db.task_sessions ?? []).map((x) => ({ ...x, start_time: b.engine.get().sessions[0].startTime, resumed_at: b.engine.get().sessions[0].startTime }));
  rpcArgs.length = 0;
  const pressedPause = Date.now();
  assert(b.actions.pauseTimer().ok, "pause offline");
  for (const j of b.engine.outbox.jobs) j.createdAt -= 60_000;
  await sleep(300); // 300ms 後才連上
  goOnline();
  b.engine.setOnline(true);
  await sleep(50);
  const pauseCall = rpcArgs.find((x) => x.fn === "pause_timer_v2");
  const pAt = Date.parse(String(pauseCall?.args?.p_at));
  assert(pauseCall && Math.abs(pAt - pressedPause) < 50, "late pause → pause_timer_v2(p_at = press time)");
  const srv = (db.task_sessions ?? [])[0];
  assert(srv && Math.abs(Number(srv.accumulated_seconds) - 360) < 2, `server accumulated = time until press, not until send (${srv && Number(srv.accumulated_seconds).toFixed(1)}s)`);
  // 重送時伺服器說「沒有進行中的計時」（上一次其實暫停了）→ 當作成功
  lostResponses = 1;
  assert(b.actions.resumeTimer().ok, "resume");
  await sleep(20);
  rpcErrors.resume_timer_v2 = { message: "沒有暫停中的計時。", code: "P0001" };
  b.errors.length = 0;
  await sleep(1200);
  assert(b.engine.outbox.size === 0 && b.errors.length === 0 && rpcArgs.some((x) => x.fn === "resume_timer_v2" && !!x.args?.p_at), "resume_timer_v2 lost response + retry '沒有暫停中的計時' → success");
  calls.length = 0;
  const fin4 = b.actions.finishTimer({});
  await sleep(50);
  assert(fin4.ok && writes().includes(`rpc finish_timer_v3 ${fin4.recordId}`) && !writes().includes("rpc cancel_timer"), "late pause (v2) no longer forces cancel+insert → finish_timer_v3");

  // 7e. 伺服器時鐘快 90 秒：開始／暫停的時間換成伺服器時鐘；本地計時也存伺服器時鐘，經過時間不受影響
  b.engine.setClockOffset(90_000);
  assert(b.engine.getSyncStatus().clockOffsetMs === 90_000, "sync.clockOffsetMs exposed");
  rpcArgs.length = 0;
  const t0 = Date.now();
  assert(b.actions.startTimer("r1", "t1").ok, "start with clock offset");
  const ss = b.engine.get().sessions[0];
  const sentStart = Date.parse(String(rpcArgs.find((x) => x.fn === "start_timer_v3")?.args?.p_started_at ?? ss.startTime));
  assert(Math.abs(Date.parse(ss.startTime) - (t0 + 90_000)) < 50 && Math.abs(sentStart - Date.parse(ss.startTime)) < 1, "local session + p_started_at in server clock (device + offset)");
  await sleep(30);
  assert(b.actions.pauseTimer().ok, "pause with clock offset");
  const paused = b.engine.get().sessions[0];
  assert(paused.accumulatedSeconds >= 0 && paused.accumulatedSeconds < 2, `pause with offset: accumulated stays ~0s, not ±90s (${paused.accumulatedSeconds})`);
  await sleep(30);
  const pv2 = rpcArgs.find((x) => x.fn === "pause_timer_v2");
  assert(pv2 && Math.abs(Date.parse(String(pv2.args?.p_at)) - (Date.now() + 90_000)) < 200, "pause_timer_v2 p_at in server clock");
  assert(b.actions.cancelTimer().ok, "cancel");
  await sleep(30);
  b.engine.setClockOffset(0);

  // 7e-2. 番茄鐘補算：pauseTimer(at)／resumeTimer(at) 帶「該發生的時間」（伺服器時鐘），本地累積與 RPC 都用那一刻
  rpcArgs.length = 0;
  assert(b.actions.startTimer("r1", "t1").ok, "start (pomodoro backfill)");
  await sleep(50);
  setStarted(30);
  db.task_sessions = (db.task_sessions ?? []).map((x) => ({ ...x, start_time: b.engine.get().sessions[0].startTime, resumed_at: b.engine.get().sessions[0].startTime }));
  const st0 = Date.parse(b.engine.get().sessions[0].startTime);
  const workEnd = new Date(st0 + 25 * 60_000).toISOString();
  assert(b.actions.pauseTimer(workEnd).ok, "backdated pause");
  const bp = b.engine.get().sessions[0];
  assert(bp.status === "paused" && Math.abs(bp.accumulatedSeconds - 1500) < 1, `backdated pause: local accumulated = 25 min (${bp.accumulatedSeconds.toFixed(1)}s)`);
  await sleep(30);
  const bpCall = rpcArgs.find((x) => x.fn === "pause_timer_v2");
  assert(bpCall && String(bpCall.args?.p_at) === workEnd, "backdated pause → pause_timer_v2(p_at = work end, server clock)");
  const breakEnd = new Date(st0 + 30 * 60_000 - 1000).toISOString();
  assert(b.actions.resumeTimer(breakEnd).ok, "backdated resume");
  await sleep(30);
  const br = b.engine.get().sessions[0];
  assert(br.status === "running" && br.resumedAt === breakEnd, "backdated resume: local resumedAt = break end");
  const brCall = rpcArgs.find((x) => x.fn === "resume_timer_v2");
  assert(brCall && String(brCall.args?.p_at) === breakEnd, "backdated resume → resume_timer_v2(p_at = break end)");
  const future = new Date(Date.now() + 60_000).toISOString();
  assert(b.actions.pauseTimer(future).ok, "pause with a future time");
  const fp = b.engine.get().sessions[0];
  assert(fp.accumulatedSeconds > 1500 && fp.accumulatedSeconds < 1500 + 3, `future pause time is clamped to now (${fp.accumulatedSeconds.toFixed(1)}s)`);
  assert(b.actions.cancelTimer().ok, "cancel (pomodoro backfill)");
  await sleep(30);

  // 7f. 開始時間早於 12 小時（伺服器會夾住）→ 結束時以手機為準
  calls.length = 0;
  goOffline();
  b.engine.setOnline(false);
  assert(b.actions.startTimer("r1", "t1").ok, "start (13h ago)");
  setStarted(13 * 60);
  const j13 = b.engine.outbox.jobs.find((j) => j.job.kind === "rpc" && j.job.fn === "start_timer_v3");
  if (j13 && j13.job.kind === "rpc") j13.job.args = { ...j13.job.args, p_started_at: b.engine.get().sessions[0].startTime };
  goOnline();
  b.engine.setOnline(true);
  await sleep(50);
  setStarted(13 * 60);
  const fin5 = b.actions.finishTimer({});
  await sleep(50);
  assert(fin5.ok && writes().includes("rpc cancel_timer") && !writes().some((c) => c.startsWith("rpc finish_timer_v3")), "start clamped (>12h) → finish uses phone minutes (cancel + insert)");

  /* 8. 離線拍的照片（檔案）：先上傳、再把參照換成 sb: 送出；畫面上的參照也換掉；本機檔對照留著 */
  calls.length = 0;
  goOffline();
  b.engine.setOnline(false);
  files.add("file:///doc/outbox/abc.jpg");
  const ref = photos.add({ id: "abc", userId: "me", path: "r1/me/abc.jpg", file: "file:///doc/outbox/abc.jpg" });
  assert(ref === "pending:abc" && photos.localFile(ref) === "file:///doc/outbox/abc.jpg", "savePending → pending: ref resolvable to local file");
  b.actions.sendMessage("r1", "照片", ref);
  b.actions.sendMessage("r1", "同一張", ref);
  await sleep(20);
  assert(b.engine.get().messages.some((m) => m.photo === ref), "local state shows pending ref while offline");
  goOnline();
  b.engine.setOnline(true);
  await sleep(100);
  const sent = (serverRows.messages ?? []).filter((m) => m.content === "照片" || m.content === "同一張");
  assert(uploads.filter((u) => u === "r1/me/abc.jpg").length === 1, "pending photo uploaded once");
  assert(calls.indexOf("upload r1/me/abc.jpg") < calls.findIndex((c) => c.startsWith("insert messages")), "upload happens before the insert that uses it");
  assert(sent.length === 2 && sent.every((m) => m.photo === "sb:r1/me/abc.jpg"), "both queued jobs sent with rewritten sb: ref");
  assert(!JSON.stringify(b.engine.get()).includes("pending:"), "local state refs rewritten to sb:");
  assert(photos.localFile("sb:r1/me/abc.jpg") === "file:///doc/outbox/abc.jpg", "sb: ref still resolves to the local file (no flicker / re-download)");

  // 8b. 檔案不見了：參照換成 null，紀錄照樣送
  goOffline();
  b.engine.setOnline(false);
  const ghost = photos.add({ id: "gone", userId: "me", path: "r1/me/gone.jpg", file: "file:///doc/outbox/gone.jpg" });
  b.actions.sendMessage("r1", "檔案不見", ghost);
  goOnline();
  b.engine.setOnline(true);
  await sleep(80);
  const gm = (serverRows.messages ?? []).find((m) => m.content === "檔案不見");
  assert(gm && gm.photo === null && b.engine.outbox.size === 0, "missing photo file → ref null, message still sent");

  // 8c. 清理：上傳完超過 1 小時的對照與檔案刪掉
  const p2 = createPendingPhotos({ kv: outboxMMKV, uploadFile: async () => ({ error: null }), fileExists: (f) => files.has(f), deleteFile: (f) => void files.delete(f), now: () => Date.now() + 2 * 3600_000 });
  p2.purge("me");
  assert(!files.has("file:///doc/outbox/abc.jpg") && !p2.get("pending:abc"), "purge removes uploaded photo files after 1h");

  /* 9. 背景：Realtime 取消、不重讀；回前景重新訂閱＋整份重讀 */
  const ch0 = channels;
  const rm0 = removedChannels;
  foreground = false;
  b.engine.setForeground(false);
  assert(removedChannels === rm0 + 1, "background → realtime channel removed");
  const s0 = selects;
  b.engine.requestReload(0);
  await sleep(30);
  assert(selects === s0, "no reload while in background");
  foreground = true;
  b.engine.setForeground(true);
  await sleep(50);
  assert(channels === ch0 + 1 && selects > s0, "foreground → resubscribed + reloaded");

  /* 10. 手動刪掉一筆還沒送出的 */
  goOffline();
  b.engine.setOnline(false);
  b.actions.sendMessage("r1", "不要了");
  b.actions.sendMessage("r1", "要");
  await sleep(20);
  const drop = b.engine.outbox.jobs[0];
  assert(b.engine.outbox.discard(drop.key) && b.engine.outbox.size === 1 && !(await jobStore.get(drop.key)), "discard(key) removes job from queue and MMKV");
  goOnline();
  b.engine.setOnline(true);
  await sleep(80);
  assert(!(serverRows.messages ?? []).some((m) => m.content === "不要了") && (serverRows.messages ?? []).some((m) => m.content === "要"), "discarded job never sent, the rest is");

  /* 11. reloadNow（下拉重整）等佇列送完再讀 */
  const s1 = selects;
  await b.engine.reloadNow();
  assert(selects > s1, "reloadNow reads from server");

  /* 12. 第一次打開就沒網路、沒有快照：noData，連上後恢復 */
  b.engine.dispose();
  for (const k of mainMMKV.getAllKeys()) mainMMKV.remove(k);
  goOffline();
  const c = newEngine();
  c.engine.setUser("me");
  await sleep(50);
  assert(c.engine.getSyncStatus().noData === true, "first launch offline without cache → noData");
  goOnline();
  c.engine.setOnline(true);
  await sleep(50);
  assert(c.engine.getSyncStatus().noData === false && c.engine.get().rooms.length === 1, "back online → data loaded, noData cleared");

  /* 13. 登出：清掉快照，佇列留著（同一個人回來接著送） */
  goOffline();
  c.engine.setOnline(false);
  c.actions.sendMessage("r1", "登出前");
  await sleep(20);
  c.engine.setUser(null);
  assert(c.engine.get().currentUserId === "" && !mainMMKV.getAllKeys().some((k) => k.startsWith("snapshot:")), "sign-out → state + snapshots cleared");
  assert((await jobStore.all()).some((j) => j.userId === "me"), "sign-out keeps the user's queued jobs");
  goOnline();
  c.engine.setOnline(true);
  c.engine.setUser("me");
  await sleep(80);
  assert((serverRows.messages ?? []).some((m) => m.content === "登出前"), "same user signs back in → queued job sent");
  c.engine.dispose();

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();
