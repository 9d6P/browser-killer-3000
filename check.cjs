const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const tick=new Map();
const nodes=Object.fromEntries(['updates','notice','downloads','message','dismiss','theme','digits','label','clock','amount','minutes','toggle','pause','status','close'].map(id=>[id,{id,children:[],appendChild(el){this.children.push(el);return el},style:{setProperty(){},removeProperty(){}},classList:{toggle(){}},setAttribute(){}}]));
let now=1000000;
let api={storage:{session:{async get(){return {minutes:360}},async set(){}},onChanged:{addListener(){}}},runtime:{async sendMessage({action,minutes}){
 if(action==='claimIntro')return {ok:true,data:true};
 return {ok:true,data:action==='start'?{deadline:now+minutes*60000}:action==='pause'?{remaining:20000}:{}}
}}};
const context={Path2D:class{},Image:class{async decode(){assert.ok(fs.existsSync("src/"+this.src))}},localStorage:{getItem(){}},window:{addEventListener(type,fn){this[type]=fn}},matchMedia:()=>({addEventListener(){}}),chrome:api,document:{querySelector(){return {getContext(){return new Proxy({},{get(){return ()=>{}}})}}},createElement(){return {style:{}}},addEventListener(type,fn){this[type]=fn},querySelectorAll:()=>Object.values(nodes),body:{dataset:{},style:{},classList:{toggle(){}}}},Date:{now:()=>now},setTimeout(f,ms){tick.set(f,ms);return f},clearTimeout(f){tick.delete(f)}};
vm.runInNewContext(fs.readFileSync('src/skin.js','utf8'),context);
vm.runInNewContext(fs.readFileSync('src/popup.js','utf8'),context);
setImmediate(async()=>{
assert.equal(vm.runInContext('loaded',context),'t');assert.ok([...tick.values()].includes(1500));context.settle();
assert.equal(nodes.clock.textContent,'06:06:06');assert.equal(tick.size,0);
await nodes.toggle.onclick();assert.equal(nodes.clock.textContent,'06:00:00');assert.equal(tick.size,2);
let closes=0;context.window.close=()=>closes++;
const before=vm.runInContext('deadline',context);
const send=api.runtime.sendMessage;api.runtime.sendMessage=()=>assert.fail('Dismiss sent a timer command');
nodes.dismiss.onclick();assert.equal(closes,1);assert.equal(vm.runInContext('deadline',context),before);
api.runtime.sendMessage=send;console.log('Dismiss closes only the popup and preserves the timer deadline');
assert.equal([...tick.values()].includes(100),true);context.document.hidden=true;context.settle();assert.equal(tick.size,1);context.document.hidden=false;context.settle();assert.equal(tick.size,2);
now+=1005;const fn=[...tick.keys()].find(f=>f.name==="count");tick.delete(fn);fn();assert.equal(nodes.clock.textContent,'05:59:59');
await nodes.pause.onclick();assert.equal(tick.size,0);assert.equal(nodes.clock.textContent,'00:00:20');
await nodes.toggle.onclick();assert.equal(tick.size,0);assert.equal(nodes.label.textContent,'');
console.log('Popup max display, ticking, paused and stopped states passed');
});
for(const [energy,min,max] of [[1,2,5],[0,9,23]]){
  const speeds=new Set();
  for(let i=0;i<100;i++){
    const eye={x:0,y:0,left:0};
    context.advance(eye,energy);
    speeds.add(eye.duration);
    assert.ok(eye.duration>=min&&eye.duration<=max);
    assert.ok(Math.hypot(eye.dx,eye.dy)<=7.001);
  }
  assert.ok(speeds.size>1);
}
setImmediate(async()=>{
 let stored;
 context.localStorage.setItem=(key,value)=>{assert.equal(key,'skin');stored=value};
 for(const skin of ['g','s','t']){
  nodes.theme.onclick();
  assert.equal(stored,skin);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(vm.runInContext('loaded',context),skin);
  assert.equal(vm.runInContext('sheet.src',context),skin+'-sheet.webp');
 }
 console.log('All three skins switch and save');
});
setImmediate(async()=>{
 const eyes=vm.runInContext('gazes',context);
 assert.equal(eyes.length,5);
 assert.equal(new Set(eyes.map(g=>Math.atan2(g.y,g.x))).size,5);
 context.AbortSignal=AbortSignal;
 api.runtime.getManifest=()=>({version:'6.8.2'});
 api.permissions={request:async()=>false};
 await nodes.updates.onclick();
 assert.match(nodes.message.textContent,/Allow GitHub/);
 api.permissions.request=async()=>true;
 for(const v of ['6.8.2','6.8.10']){
   context.fetch=async()=>({ok:true,text:async()=>'<h2>Download version '+v+'</h2>'});
   await nodes.updates.onclick();
   assert.equal(nodes.downloads.hidden,v==='6.8.2');
   assert.ok(nodes.message.textContent.includes(v));
 }
 context.fetch=async()=>({ok:false});
 await nodes.updates.onclick();
 assert.match(nodes.message.textContent,/Could not check/);
 console.log('Independent gazes and update checks passed');
});
setImmediate(()=>{
  const slider=nodes.minutes;
  const gaze=()=>vm.runInContext('[gazes[4].x,gazes[4].y]',context);
  const pointer={button:0,pointerId:7};
  slider.value=60;
  const start=gaze();
  slider.onpointerdown(pointer);
  assert.notDeepEqual(gaze(),start);
  slider.value=90;slider.oninput();assert.equal(gaze()[0],7);
  slider.value=30;slider.oninput();assert.equal(gaze()[0],-7);
  const before=gaze();
  context.window.pointerup(pointer);
  assert.notDeepEqual(gaze(),before);
  assert.equal(slider.value,30);
  slider.onchange();
  assert.equal(vm.runInContext('selected',context),30);
  slider.onpointerdown(pointer);
  const click=gaze();
  context.window.pointerup(pointer);
  assert.notDeepEqual(gaze(),click);
  assert.equal(slider.value,30);
  console.log('Slider click, both drag directions, and release preserve selected time');
});
setImmediate(async()=>{
  context.notice('First');
  const timeout=()=>[...tick].find(([,ms])=>ms===3000)?.[0];
  const first=timeout();
  assert.ok(first);
  context.notice('Second');
  assert.ok(!tick.has(first));
  timeout()();
  assert.equal(nodes.notice.hidden,true);
  for(const target of [nodes.notice,nodes.toggle,nodes.updates,context.document.body]){
    context.notice('Result');
    let stopped=false;
    context.document.click({target,stopPropagation(){stopped=true}});
    assert.equal(nodes.notice.hidden,true);
    assert.equal(stopped,target===nodes.updates);
    assert.equal(timeout(),undefined);
  }
  let finish;
  context.fetch=()=>new Promise(resolve=>{finish=resolve});
  const pending=nodes.updates.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  context.document.click({target:nodes.minutes});
  finish({ok:true,text:async()=>'<h2>Download version 6.8.4</h2>'});
  await pending;
  assert.equal(nodes.notice.hidden,true);
  console.log('Three-second timeout, click dismissal and late response tests passed');
});

setImmediate(async()=>{
  // Run independently of the other popup tests.
  const els=Object.fromEntries(Object.keys(nodes).map(id=>[id,{id}]));
  els.notice.contains=target=>Object.values(els).includes(target);
  let request,filename,clicked=0,body;
  const doc={body:{appendChild(){}},createElement:()=>({click(){clicked++;filename=this.download},remove(){}}),addEventListener(name,fn){this[name]=fn}};
  const mock={ui:els,document:doc,AbortSignal,URL,Blob,setTimeout(){},clearTimeout(){},navigator:{},
    api:{permissions:{request:async()=>true},runtime:{}},
    fetch:async url=>{
      if(!url.includes('/dist/'))return {ok:true,text:async()=>'<h2>Download version '+mock.latest+'</h2>'};
      request=url;
      return {ok:true,url,arrayBuffer:async()=>Uint8Array.from(body).buffer};
    }};
  const code=fs.readFileSync('src/popup.js','utf8');
  vm.runInNewContext(code.slice(code.indexOf('function newerVersion')),mock);
  for(const name of ['Brave','Chrome','Firefox']){
    const manifest=JSON.parse(fs.readFileSync('manifests/'+name.toLowerCase()+'.json'));
    mock.latest=manifest.version;
    const expected='Browser-Killer-v'+manifest.version+'-'+name+'.zip';
    mock.api.runtime.getManifest=()=>({...manifest,version:'6.8.4'});
    mock.navigator.brave=name==='Brave'?{isBrave:async()=>true}:undefined;
    body=fs.readFileSync('dist/'+expected);
    await els.updates.onclick();
    assert.equal(els.downloads.textContent,'Download '+name+' ZIP');
    doc.click({target:els.message});
    await els.notice.onclick();
    assert.equal(request,'https://raw.githubusercontent.com/9d6P/browser-killer-3000/main/dist/'+expected);
    assert.equal(filename,expected);
    assert.match(els.message.textContent,/Download requested/);
  }
  for(const bad of [Buffer.from('<html>Login</html>'),body.subarray(0,100)]){
    body=bad;await els.updates.onclick();await els.notice.onclick();
    assert.match(els.message.textContent,/Download failed/);
  }
  assert.equal(clicked,3);
  console.log('Direct ZIP downloads passed for Brave, Chrome and Firefox. HTML and incomplete downloads rejected.');
});
