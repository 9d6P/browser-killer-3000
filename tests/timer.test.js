const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../src/timer-worker.js','utf8');
function harness(namespace){
 let db={}, alarm=null, icon='', now=1000000, windows=[{id:1},{id:2}], removed=[];
 const ev=()=>({addListener(fn){this.fn=fn}});
 const session={async get(){return {...db}},async set(v){Object.assign(db,v)},async remove(keys){for(const k of keys)delete db[k]}};
 const api={storage:{session,local:{async remove(){}}},action:{async setIcon(v){icon=v.path[16]},async setBadgeText(){}},alarms:{async clear(){alarm=null},async create(n,v){alarm=v.when},onAlarm:ev()},runtime:{onStartup:ev(),onInstalled:ev(),onMessage:ev()},windows:{onRemoved:ev(),async getAll(opts){if(!opts.populate)return windows; const tabs=await api.tabs.query({});return windows.map(w=>({...w,tabs:tabs.filter(t=>t.windowId===w.id)}))},async remove(id){removed.push(id)}},tabs:{async query(){return [{id:11,windowId:1,active:true},{id:12,windowId:1},{id:21,windowId:2}]},async remove(id){removed.push(id)}}};
 const context=vm.createContext({[namespace]:api,console,Date:{now:()=>now}});
 vm.runInContext(source,context);
 return {api,db,removed,get icon(){return icon},get alarm(){return alarm},advance(ms){now+=ms},windows(v){windows=v},send(action,minutes){return new Promise((resolve,reject)=>api.runtime.onMessage.fn({action,minutes},{},r=>r.ok?resolve():reject(Error(r.error))))},flush(){return vm.runInContext('queue',context)}};
}
for(const ns of ['chrome','browser']){
 test(ns+' timer lifecycle',async()=>{
  const h=harness(ns);
  await h.send('start',360);assert.equal(h.db.deadline,22600000);assert.equal(h.icon,'on-16.png');assert.ok(h.alarm);
  h.advance(1000);await h.send('pause');assert.equal(h.db.remaining,21599000);assert.equal(h.alarm,null);assert.equal(h.icon,'paused-16.png');
  await h.send('setTime',5);assert.equal(h.db.remaining,300000);assert.equal(h.icon,'paused-16.png');
  await h.send('resume');assert.equal(h.icon,'on-16.png');assert.ok(h.alarm);
  h.api.windows.onRemoved.fn();await h.flush();assert.ok(h.db.deadline);
  h.windows([]);h.api.windows.onRemoved.fn();await h.flush();assert.equal(h.db.deadline,undefined);assert.equal(h.icon,'off-16.png');assert.equal(h.alarm,null);
  await h.send('start',1);await h.send('stop');assert.equal(h.icon,'off-16.png');assert.equal(h.alarm,null);
  await h.send('start',1);h.api.runtime.onStartup.fn();await h.flush();assert.equal(h.db.deadline,undefined);
 });
 test(ns+' expiry requests closure in all windows',async()=>{
  const h=harness(ns);await h.send('start',1);h.advance(60000);h.api.alarms.onAlarm.fn({name:'sleep-timer'});await h.flush();
  assert.ok(h.removed.includes(11)&&h.removed.includes(12)&&h.removed.includes(21));assert.equal(h.icon,'off-16.png');
 });
}
test('slider changes replace the alarm without clearing or repainting',async()=>{
 const h=harness('chrome');
 await h.send('start',30);
 let calls=0;
 h.api.action.setIcon=h.api.alarms.clear=async()=>{calls++};
 await h.send('setTime',60);
 assert.equal(h.alarm,4600000);
 assert.equal(calls,0);
 h.api.alarms.onAlarm.fn({name:'sleep-timer'});
 await h.flush();
 assert.equal(h.removed.length,0);
});
test('failed scheduling leaves the original countdown intact',async()=>{
 const h=harness('browser');
 await h.send('start',10);
 h.api.alarms.create=async()=>{throw Error('unavailable')};
 await assert.rejects(h.send('setTime',60),/unavailable/);
 assert.equal(h.db.deadline,h.alarm);
});
test('paused countdown ignores late alarms',async()=>{
 const h=harness('browser');
 await h.send('start',1);await h.send('pause');h.advance(120000);
 h.api.alarms.onAlarm.fn({name:'sleep-timer'});await h.flush();
 assert.equal(h.removed.length,0);assert.equal(h.db.remaining,60000);
});
for (const ns of ['chrome','browser']) test(ns+' one intro per session across popups',async()=>{
 const h=harness(ns);
 const claim=()=>new Promise(resolve=>h.api.runtime.onMessage.fn({action:'claimIntro'},{},r=>resolve(r.data)));
 assert.deepEqual(await Promise.all([claim(),claim()]),[true,false]);
 await h.send('start',3);await h.send('stop');assert.equal(await claim(),false);
 delete h.db.introSeen;assert.equal(await claim(),true);
});
