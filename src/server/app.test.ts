import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fillDirection, type Bar, type BarsEvent, type BarsState } from '../shared/types.js';
import { createBarsServer } from './app.js';

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'stat-bars-test-'));
}

async function startServer(dataDir: string) {
  const srv = createBarsServer({ dataDir });
  const port = await srv.listen(0);
  const base = `http://127.0.0.1:${port}`;
  const json = async (method: string, url: string, body?: unknown) => {
    const res = await fetch(base + url, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  return { srv, base, port, json };
}

describe('stat bars server', () => {
  let dir: string;
  let ctx: Awaited<ReturnType<typeof startServer>>;

  before(async () => {
    dir = tempDir();
    ctx = await startServer(dir);
  });

  after(async () => {
    await ctx.srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('starts empty, top-left, stacked as a column', async () => {
    const { body } = await ctx.json('GET', '/api/state');
    const s = body as BarsState;
    assert.deepEqual(s.bars, []);
    assert.deepEqual(s.layout, { corner: 'top-left', frame: 'gold', stack: 'column', reverseFill: false });
    assert.equal(s.overlayHidden, false);
  });

  let goblin: Bar;
  let ogre: Bar;

  it('adds bars hidden, full, with numbers and 4 segments unless told otherwise', async () => {
    const a = await ctx.json('POST', '/api/bars', { name: '  Goblin   boss ', max: 30, color: '#E2574C' });
    assert.equal(a.status, 201);
    goblin = a.body;
    assert.equal(goblin.name, 'Goblin boss');
    assert.equal(goblin.current, 30);
    assert.equal(goblin.color, '#e2574c');
    assert.equal(goblin.visible, false);
    assert.equal(goblin.showValues, true);
    assert.equal(goblin.segments, 4);

    const b = await ctx.json('POST', '/api/bars', { name: 'Ogre', max: 60, current: 12, color: '#3366ff' });
    ogre = b.body;
    assert.equal(ogre.current, 12);
  });

  it('rejects bars without a usable max or colour', async () => {
    assert.equal((await ctx.json('POST', '/api/bars', { name: 'x', max: 0, color: '#ffffff' })).status, 400);
    assert.equal((await ctx.json('POST', '/api/bars', { name: 'x', max: 5, color: 'red' })).status, 400);
    assert.equal((await ctx.json('POST', '/api/bars', { max: 5, color: '#ffffff' })).status, 400);
  });

  it('changes the value by delta or absolutely, clamped to 0..max', async () => {
    assert.equal((await ctx.json('POST', `/api/bars/${goblin.id}/value`, { delta: -7 })).body.current, 23);
    assert.equal((await ctx.json('POST', `/api/bars/${goblin.id}/value`, { delta: -100 })).body.current, 0);
    assert.equal((await ctx.json('POST', `/api/bars/${goblin.id}/value`, { current: 999 })).body.current, 30);
    assert.equal((await ctx.json('POST', `/api/bars/${goblin.id}/value`, { current: 'lots' })).status, 400);
    assert.equal((await ctx.json('POST', '/api/bars/nope/value', { delta: 1 })).status, 404);
  });

  it('edits name, max, colour and visibility; a lower max pulls current down', async () => {
    const { body } = await ctx.json('PUT', `/api/bars/${goblin.id}`, {
      max: 10, color: '#00ff00', visible: true, name: 'Boss', showValues: false, segments: 99,
    });
    assert.deepEqual(
      { ...body, id: undefined },
      { id: undefined, name: 'Boss', max: 10, current: 10, color: '#00ff00', visible: true, showValues: false, segments: 20 },
    );
    assert.equal((await ctx.json('PUT', `/api/bars/${goblin.id}`, { segments: 'many' })).status, 400);
    assert.equal((await ctx.json('PUT', `/api/bars/${goblin.id}`, { color: 'nope' })).status, 400);
  });

  it('reorders only with every id once', async () => {
    assert.equal((await ctx.json('PUT', '/api/bars/order', { ids: [ogre.id, goblin.id] })).status, 204);
    const { body } = await ctx.json('GET', '/api/state');
    assert.deepEqual(body.bars.map((b: Bar) => b.name), ['Ogre', 'Boss']);
    assert.equal((await ctx.json('PUT', '/api/bars/order', { ids: [ogre.id] })).status, 400);
    assert.equal((await ctx.json('PUT', '/api/bars/order', { ids: [ogre.id, ogre.id] })).status, 400);
    assert.equal((await ctx.json('PUT', '/api/bars/order', { ids: [ogre.id, 'x'] })).status, 400);
  });

  it('sets the layout, ignoring unknown values', async () => {
    const { body } = await ctx.json('PUT', '/api/layout', { corner: 'bottom-right', stack: 'row', reverseFill: true, frame: 'silver' });
    assert.deepEqual(body, { corner: 'bottom-right', frame: 'silver', stack: 'row', reverseFill: true });
    const again = await ctx.json('PUT', '/api/layout', { corner: 'middle', stack: 'diagonal', frame: 'wood' });
    assert.deepEqual(again.body, { corner: 'bottom-right', frame: 'silver', stack: 'row', reverseFill: true });
  });

  it('pushes every change over the socket', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${ctx.port}/ws`);
    const events: BarsEvent[] = [];
    await new Promise<void>((resolve) => {
      ws.onmessage = (m) => {
        events.push(JSON.parse(String(m.data)));
        if (events.length === 1) resolve();
      };
    });
    await ctx.json('POST', '/api/hidden', { on: true });
    await new Promise((r) => setTimeout(r, 50));
    ws.close();
    assert.equal(events[0].type, 'state');
    assert.equal(events.at(-1)!.overlayHidden, true);
  });

  it('keeps everything after a restart and removes bars', async () => {
    await ctx.srv.close();
    ctx = await startServer(dir);
    const { body } = await ctx.json('GET', '/api/state');
    assert.deepEqual(body.bars.map((b: Bar) => b.name), ['Ogre', 'Boss']);
    assert.equal(body.layout.corner, 'bottom-right');
    assert.equal((await ctx.json('DELETE', `/api/bars/${ogre.id}`)).status, 204);
    assert.equal((await ctx.json('DELETE', `/api/bars/${ogre.id}`)).status, 404);
    assert.equal((await ctx.json('GET', '/api/state')).body.bars.length, 1);
  });
});

describe('fill direction', () => {
  it('fills away from the corner edge, and reverse flips it', () => {
    assert.equal(fillDirection({ corner: 'bottom-left', stack: 'row', reverseFill: false }), 'up');
    assert.equal(fillDirection({ corner: 'top-right', stack: 'row', reverseFill: false }), 'down');
    assert.equal(fillDirection({ corner: 'top-left', stack: 'column', reverseFill: false }), 'right');
    assert.equal(fillDirection({ corner: 'bottom-right', stack: 'column', reverseFill: false }), 'left');
    assert.equal(fillDirection({ corner: 'bottom-right', stack: 'column', reverseFill: true }), 'right');
  });
});
