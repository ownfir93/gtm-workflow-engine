import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, WorkflowEngine } from './engine.mjs';
const def = {id:'demo', steps:['context','draft','review','capture']};
const record = {id:'r1', account:'Acme', recipient:'demo@example.invalid', reason:'timing'};
const human = {id:'reviewer', kind:'human'};
test('requires an exact version-bound human approval; retries are idempotent', () => {
 const engine = new WorkflowEngine();
 const p = prepare(def,record);
 assert.throws(()=>engine.execute(p), /approval/);
 assert.throws(()=>engine.approve(p,{id:'agent',kind:'agent'}), /Human/);
 engine.approve(p,human);
 assert.deepEqual(engine.execute(p),engine.execute(p));
 assert.equal(engine.outbox.length,1);
 assert.equal(engine.execute(p).externalDelivery,false);
 const changed = prepare(def,{...record,reason:'changed'});
 assert.notEqual(changed.version,p.version);
 assert.throws(()=>engine.execute(changed), /approval/);
});
test('tampering with preview is rejected before execution', () => {
 const engine = new WorkflowEngine();
 const p = prepare(def,record);
 engine.approve(p,human);
 p.snapshot.message.recipient='another@example.invalid';
 assert.throws(()=>engine.execute(p), /integrity/);
 assert.throws(()=>engine.approve(p,human), /integrity/);
 assert.equal(engine.outbox.length,0);
});
test('reject invalid step ordering and incomplete data', () => {
 assert.throws(()=>prepare({...def,steps:['draft','context','review','capture']},record));
 assert.throws(()=>prepare(def,{...record,recipient:''}));
});
