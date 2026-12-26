const api = typeof browser !== 'undefined' ? browser : chrome;
const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const format = new Intl.DateTimeFormat('en-US',{hour:'numeric',hour12:true,minute:'2-digit'});
const pad = n => String(n).padStart(2,'0');
let deadline=0, remaining=0, selected=30, busy=true, editing=false, error='', tick;
function text(el,value) {
  if (el.textContent !== value) el.textContent=value;
}
function display() {
  const now=Date.now();
  const active=deadline||remaining;
  const preview=editing||!active;
  const ms=preview?selected*60000:deadline?Math.max(0,deadline-now):remaining;
  const seconds=Math.ceil(ms/1000);
  text(ui.clock,!active&&selected===360?'06:06:06':
    [Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(pad).join(':'));
  drawDigits();
  const n=Math.max(1,Math.ceil(ms/60000));
  if (!editing && Number(ui.minutes.value)!==n) ui.minutes.value=n;
  text(ui.amount,Math.floor(n/60)+'h '+n%60+'m');
  text(ui.status,error||(remaining?'IF RESUMED':
    deadline&&!editing?'CLOSES AT':'WOULD CLOSE AT'));
  text(ui.close,error?'—':format.format(deadline&&!editing?deadline:now+ms).replace(/\s+/g," "));
  drawControls();
}
function render() {
  paint();
  const active=!!(deadline||remaining);
  clearTimeout(tick);
  document.body.classList.toggle('running',!!deadline);
  text(ui.label,active?'TIME REMAINING':'');
  ui.minutes.disabled=ui.toggle.disabled=busy;
  text(ui.toggle,active?'STOP':'START');
  ui.toggle.classList.toggle('secondary',active);
  ui.pause.disabled=!active||busy;
  text(ui.pause,remaining?'▶':'Ⅱ');
  ui.pause.title=remaining?'Resume':'Pause';
  ui.pause.setAttribute('aria-label',ui.pause.title);
  function count() {
    display();
    const left=deadline-Date.now();
    if(left>0) tick=setTimeout(count,(left%1000||1000)+5);
  }
  count();
}
function apply(data) {
  deadline=data.deadline||0;
  remaining=data.remaining||0;
  if (!editing) selected=data.minutes||selected;
}
async function act(action) {
  if(busy)return;
  busy=true;error='';render();
  try {
    const result=await api.runtime.sendMessage({action,minutes:selected});
    if(!result?.ok)throw Error(result?.error||'No response');
    apply(result.data);
  } catch(e) {error=e.message;}
  finally {busy=false;render();}
}
// Slider gaze follows native range input without changing its value.
let drag=null,holdUntil=0;
function aimSlider(angle){
  const eye=gazes[4];
  eye.x=7*Math.cos(angle);
  eye.y=7*Math.sin(angle);
  eye.left=0;
  if(art)thumb();
}
function randomLook(){
  const eye=gazes[4];
  // Separate successive directions by at least 60 degrees.
  aimSlider(Math.atan2(eye.y,eye.x)+(1+Math.random()*4)*Math.PI/3);
}
ui.minutes.onpointerdown=e=>{
  if(e.button!==0||drag||busy)return;
  drag={id:e.pointerId,value:Number(ui.minutes.value)};
  randomLook();
};
function releaseEye(e){
  if(!drag||e.pointerId!==drag.id)return;
  drag=null;
  randomLook();
  holdUntil=Date.now()+650;
}
window.addEventListener('pointerup',releaseEye,true);
window.addEventListener('pointercancel',releaseEye,true);
window.addEventListener('blur',()=>{if(drag)releaseEye({pointerId:drag.id})});
ui.minutes.oninput=()=>{
  editing=true;
  selected=Number(ui.minutes.value);
  if(drag&&selected!==drag.value){
    aimSlider(selected>drag.value?0:Math.PI);
    drag.value=selected;
  }
  display();
};
ui.minutes.onchange=()=>{
  selected=Number(ui.minutes.value);
  editing=false;
  if(deadline||remaining)act('setTime');
  else {
    api.storage.session.set({minutes:selected}).catch(e=>{error=e.message;display();});
    display();
  }
};
ui.minutes.onblur=()=>{editing=false;display();};
ui.toggle.onclick=()=>act(deadline||remaining?'stop':'start');
ui.pause.onclick=()=>act(remaining?'resume':'pause');
api.storage.onChanged.addListener((changes,area)=>{
  if(area!=='session'||!['deadline','minutes','remaining'].some(k=>changes[k]))return;
  if(changes.deadline)deadline=changes.deadline.newValue||0;
  if(changes.remaining)remaining=changes.remaining.newValue||0;
  if(changes.minutes&&!editing)selected=changes.minutes.newValue||30;
  render();
});
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let intro=false, skin='t', endIntro, eyeTick, frame=0;
const gazes=Array.from({length:5},()=>{
  const angle=Math.random()*2*Math.PI, radius=5+Math.random()*2;
  return {x:radius*Math.cos(angle),y:radius*Math.sin(angle),left:0};
});
let introStart=0;
function advance(g,energy){
  if(g.left<=0){
    const angle=Math.random()*Math.PI*2;
    const radius=(2+5*energy)*(.48+.52*Math.random());
    g.dx=radius*Math.cos(angle);g.dy=radius*Math.sin(angle);
    g.duration=Math.round((1-energy)*(9+Math.random()*14)+energy*(2+Math.random()*3));
    g.left=g.duration+Math.floor(Math.random()*(1-energy)*13);
    g.fromX=g.x;g.fromY=g.y;g.step=0;
  }
  const p=Math.min(1,++g.step/g.duration),u=p*p*(3-2*p);
  g.x=g.fromX+(g.dx-g.fromX)*u;g.y=g.fromY+(g.dy-g.fromY)*u;
  g.left--;
}
function paint(){
  clearTimeout(eyeTick);
  const animate=!motion.matches&&!document.hidden&&(intro||deadline>Date.now());
  requestSkin(skin);
  if(!animate){
    for(const g of gazes)g.left=0;
    drawMotion(0,true);
    return;
  }
  function look(){
    if(!intro&&deadline<=Date.now()){paint();return}
    const energy=intro?Math.min(1,Math.max(0,(introStart+1500-Date.now())/700)):0;
    if(frame>0)gazes.forEach((g,i)=>{
      if(i===4&&(drag||Date.now()<holdUntil))return;
      advance(g,energy);
    });
    drawMotion(energy);
    frame++;
    eyeTick=setTimeout(look,100);
  }
  look();
}
function settle(){if(intro)drawMotion(0,true);clearTimeout(endIntro);intro=false;paint()}
motion.addEventListener('change',settle);
document.addEventListener('visibilitychange',settle);
window.addEventListener('pagehide',()=>{clearTimeout(eyeTick);clearTimeout(endIntro);intro=false});
ui.dismiss.onclick=()=>window.close();
ui.theme.onclick=()=>{
  skin={t:'g',g:'s',s:'t'}[skin];
  localStorage.setItem('skin',skin);settle();display();
};
async function init(){
  const saved=localStorage.getItem('skin');
  if(['t','s','g'].includes(saved))skin=saved;
  const claim=api.runtime.sendMessage({action:'claimIntro'}).catch(()=>null);
  try{apply(await api.storage.session.get(['deadline','remaining','minutes']))}
  catch(e){error=e.message}
  busy=false;render();
  const result=await claim;
  if(result?.data===true&&!motion.matches&&!document.hidden){
    intro=true;introStart=Date.now();paint();endIntro=setTimeout(settle,1500);
  }
}
init();

function newerVersion(candidate,installed){
  const a=candidate.split('.').map(Number), b=installed.split('.').map(Number);
  for(let i=0;i<4;i++){
    const delta=(a[i]||0)-(b[i]||0);
    if(delta)return delta>0;
  }
  return false;
}
const repo='https://raw.githubusercontent.com/9d6P/browser-killer-3000/main';
let hideNotice, checkId=0, offer=null, downloading=false;
function dismissNotice(){
  clearTimeout(hideNotice);
  ui.notice.hidden=true;
  offer=null;
}
document.addEventListener('click',event=>{
  if(ui.notice.hidden||event.target.download)return;
  if(offer && ui.notice.contains(event.target))return;
  ++checkId;
  dismissNotice();
  if(event.target===ui.updates)event.stopPropagation();
},true);
function notice(message,update=null){
  clearTimeout(hideNotice);
  offer=update;
  ui.message.textContent=message;
  ui.downloads.hidden=!update;
  if(update)ui.downloads.textContent='Download '+update.target+' ZIP';
  ui.notice.hidden=false;
  hideNotice=setTimeout(()=>dismissNotice(),3000);
}
async function browserTarget(){
  const manifest=api.runtime.getManifest();
  if(manifest.browser_specific_settings?.gecko || api.runtime.getBrowserInfo)return 'Firefox';
  try{
    if(navigator.brave?.isBrave && await navigator.brave.isBrave())return 'Brave';
  }catch{}
  // Chrome includes version_name, Brave omits it. Use the build when detection is unavailable.
  return manifest.version_name?'Chrome':'Brave';
}
ui.updates.onclick=async()=>{
  if(downloading)return;
  const id=++checkId;
  const report=(...args)=>{if(id===checkId)notice(...args)};
  const installed=api.runtime.getManifest().version;
  try{
    const granted=await api.permissions.request({origins:['https://raw.githubusercontent.com/*']});
    if(id!==checkId)return;
    if(!granted){report('Allow GitHub access to check for updates.');return}
    report('Checking for updates…');
    const response=await fetch(repo+'/README.md',{ 
      credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)
    });
    if(!response.ok)throw Error('Unavailable');
    const latest=(await response.text()).match(/Download version\s+(\d+(?:\.\d+){1,3})\b/i)?.[1];
    if(!latest)throw Error('No version');
    if(newerVersion(latest,installed)){
      const target=await browserTarget();
      report('Version '+latest+' available.',{target,version:latest});
    }else report('No newer version found. Installed '+installed+'.');
  }catch{
    report('Could not check for updates. Check your connection and try again.');
  }
};
async function downloadZip({version,target}){
  const filename='Browser-Killer-v'+version+'-'+target+'.zip';
  const response=await fetch(repo+'/dist/'+filename,{
    credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)
  });
  if(!response.ok||!['https://raw.githubusercontent.com'].includes(new URL(response.url).origin))
    throw Error('No access');
  const bytes=await response.arrayBuffer();
  const view=new DataView(bytes);
  // Our ZIPs have a local file header and a final directory record without a comment.
  if(view.byteLength<52||view.getUint32(0)!==0x504b0304||view.getUint32(view.byteLength-22)!==0x504b0506)
    throw Error('Incomplete ZIP or sign-in page');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
  link.download=filename;
  try{link.click()}finally{
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
}
ui.notice.onclick=async()=>{
  if(!offer||downloading)return;
  const update=offer,id=++checkId;
  downloading=true;
  notice('Downloading '+update.target+' ZIP… Keep this popup open.');
  try{
    await downloadZip(update);
    if(id===checkId)notice('Download requested. Extract the ZIP and reload the extension.');
  }catch{
    if(id===checkId)notice('Download failed. Check your connection and try again.');
  }finally{downloading=false}
};
