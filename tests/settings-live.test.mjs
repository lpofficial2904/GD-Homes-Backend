import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSettingsHub } from '../lib/settings-live.ts';
test('settings subscribers share one check and receive changes only after saved values differ', async () => {
  let saved={phone:'first'};let reads=0;
  const hub=createSettingsHub(async()=>{reads++;return saved;},100000);
  const events=[];const stop=hub.subscribe(revision=>events.push(revision));
  await hub.check();assert.equal(events.length,1);
  await hub.check();assert.equal(events.length,1);
  saved={phone:'second'};await Promise.all([hub.check(),hub.check()]);assert.equal(events.length,2);assert.notEqual(events[0],events[1]);
  const after=reads;stop();saved={phone:'third'};await hub.check();assert.equal(events.length,2);assert.equal(reads,after+1);
});
test('a failed settings read leaves the last revision intact and a later check recovers', async()=>{
  let fail=false;const hub=createSettingsHub(async()=>{if(fail)throw new Error('Unavailable');return {name:'Company'};});
  const first=await hub.check();fail=true;await assert.rejects(hub.check());fail=false;assert.equal(await hub.check(),first);
});
