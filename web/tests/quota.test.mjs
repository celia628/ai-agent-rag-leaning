import test from 'node:test';
import assert from 'node:assert/strict';
import {Quota} from '../src/quota.js';
test('daily quota stops calls and resets on a new day',async()=>{
  let value;const tx={get:async()=>value,put:async(k,v)=>{value=structuredClone(v);}};
  const quota=new Quota({storage:{transaction:fn=>fn(tx)}},{DAILY_AI_LIMIT:'2'});
  assert.equal((await quota.fetch()).status,204);
  assert.equal((await quota.fetch()).status,204);
  assert.equal((await quota.fetch()).status,429);
  value.day='2000-01-01';
  assert.equal((await quota.fetch()).status,204);
});
