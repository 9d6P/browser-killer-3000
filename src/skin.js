// One skin in memory. Paint controls on change, small animated areas at 10 fps.
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d',{alpha:false});
let art, sheet, loaded='', requested='', stateKey='', dial='', xpos=0;
const sockets=[[35,32],[413,32],[35,524],[413,524]];
const rect=(x,y,w,h)=>ctx.drawImage(art,x,y,w,h,x,y,w,h);
function requestSkin(name){
  if(requested===name)return;
  requested=name;
  const pair=[name+'.webp',name+'-sheet.webp'].map(file=>{
    const img=new Image();img.src=file;return img;
  });
  Promise.all(pair.map(img=>img.decode())).then(()=>{
    if(requested!==name)return;
    [art,sheet]=pair;loaded=name;stateKey=dial='';
    ctx.drawImage(art,0,0);
    display();drawMotion(0);
  }).catch(()=>{requested='';canvas.title='Artwork unavailable';});
}
function eye(x,y,g,slider=false){
  const radius=slider?8:6.8;
  x+=g.x;y+=g.y;
  const dot=(cx,cy,r,c)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
  };
  dot(x,y,radius,'#190307');
  dot(x,y,radius-1,loaded==='g'?'#f31691':loaded==='s'&&!slider?'#dd9219':'#ed1806');
  dot(x,y,radius*.62,'#080208');dot(x-2.5,y-3,1.65,'white');
}
function thumb(){
  ctx.save();ctx.beginPath();ctx.arc(xpos,306,20,0,Math.PI*2);ctx.clip();
  ctx.drawImage(art,122,286,40,40,xpos-20,286,40,40);
  ctx.restore();eye(xpos,305,gazes[4],true);
}
function track(minutes){
  rect(25,282,398,51);ctx.fillStyle=background();ctx.fillRect(220,281,34,5);
  // Patch the handle cutout with adjacent bone, then tile the liquid to the live value.
  ctx.drawImage(art,170,286,109,39,56,286,109,39);
  ctx.save();ctx.beginPath();ctx.roundRect(56,298,330,17,8);ctx.clip();
  xpos=Math.round(61+321*(minutes-1)/359);
  for(let x=56;x<xpos;x+=55){
    const width=Math.min(55,xpos-x);
    ctx.drawImage(art,65,298,width,17,x,298,width,17);
  }
  ctx.restore();thumb();
}
const slots=[[22,68],[90,41],[148,59],[207,65],[293,64],[357,68]];
function digit(n,i){
  const [x,w]=slots[i];
  ctx.fillStyle=background();ctx.fillRect(x,152,w,132);
  if(n==='0'){
    ctx.drawImage(art,358,152,67,129,x,152,w,129);
  }else if(n==='1'&&i===1){
    rect(90,152,41,132);
  }else if(n==='3'&&i===2){
    rect(148,152,59,132);
  }else{
    let width=n==='1'?42:Math.min(64,w);
    ctx.drawImage(sheet,64*Number(n),0,64,128,x+Math.floor((w-width)/2),154,width,127);
  }
}
function background(){return {t:'#000',g:'#07030e',s:'#040102'}[loaded]}
function drawDigits(){
  if(!art)return;
  const value=ui.clock.textContent.replaceAll(':','');
  for(let i=0;i<6;i++)if(value[i]!==dial[i])digit(value[i],i);
  dial=value;
}
// Rounded pen strokes keep the local time consistent across operating systems.
const lettering={
 '0':'M6 2 C0 2 -1 18 5 18 S13 2 6 2Z',
 '1':'M2 6 L7 2 V18 M2 18 H11',
 '2':'M1 6 C3 -2 16 2 9 10 L1 18 H11',
 '3':'M1 4 Q12 -2 10 5 Q10 8 5 10 Q12 9 10 15 Q8 20 1 17',
 '4':'M7 2 L1 12 H12 M9 7 V18',
 '5':'M10 2 H2 L1 10 C15 4 13 22 1 17',
 '6':'M10 2 Q1 4 1 13 C1 21 12 20 11 13 Q10 7 2 11',
 '7':'M1 2 H11 L4 18',
 '8':'M6 10 C-6 2 16 -2 10 7 L3 12 C-4 20 17 21 10 13Z',
 '9':'M10 10 C-3 17 -1 -1 8 2 Q15 5 6 18',
 ':':'M3 6 V6.5 M3 14 V14.5',
 P:'M2 18 V2 C14 -1 14 11 2 10',A:'M1 18 L6 2 L12 18 M3 13 H10',
 M:'M1 18 L2 2 L8 12 L14 2 L15 18'
};
const strokes=Object.fromEntries(Object.entries(lettering).map(([k,d])=>[k,new Path2D(d)]));
function closingTime(value){
  ctx.save();ctx.translate(229,483);ctx.transform(.94,0,-.11,1,1,0);
  ctx.lineWidth=4;ctx.lineCap=ctx.lineJoin='round';
  ctx.strokeStyle={t:'#ffef00',s:'#ffbd50',g:'#ab57fe'}[loaded];
  for(const c of value){
    if(strokes[c])ctx.stroke(strokes[c]);
    ctx.translate(c===' '?7:c===':'?8:15,0);
  }
  ctx.restore();
}

function drawControls(){
  if(!art)return;
  const active=!!(deadline||remaining),minutes=Number(ui.minutes.value);
  const key=[active,!!remaining,minutes,ui.close.textContent,error].join();
  if(key===stateKey)return;
  stateKey=key;
  ctx.fillStyle=background();
  if(active)rect(110,124,228,27);else ctx.fillRect(110,124,228,27);
  if(active)rect(22,345,198,141);else ctx.drawImage(sheet,0,132,198,141,22,345,198,141);
  if(!remaining)rect(227,345,198,141);else ctx.drawImage(sheet,201,132,198,141,227,345,198,141);
  track(minutes);
  ctx.fillStyle=background();ctx.fillRect(115,481,218,27);
  if(error||remaining){
    ctx.fillStyle='#ffeecb';ctx.font='bold 14px sans-serif';ctx.textAlign='center';
    ctx.fillText(error||'IF RESUMED '+ui.close.textContent,224,499,213);
  }else{
    rect(115,481,111,27);
    closingTime(ui.close.textContent);
  }
}
const tips=[[48,106,9,22],[137,104,8,19],[291,104,8,14],[373,106,9,21],
 [100,29,11,21],[333,29,11,21],[429,140,9,22],
 [78,437,9,24],[112,432,8,19],[145,436,9,16],
 [267,436,10,21],[302,432,8,18],[343,434,9,20],
 [223,11,68,35],[128,352,61,32],[318,352,55,32]];
function drawMotion(energy,still=false){
  if(!art)return;
  sockets.forEach(([x,y],i)=>{rect(x-15,y-15,30,30);eye(x,y,gazes[i])});
  thumb();
  dripDigits(still);
  tips.forEach(([x,y,w,h],i)=>{
    if(!deadline&&!remaining&&(i>=7&&i<10||i===14))return;
    if(remaining&&(i>=10&&i<13||i===15))return;
    if(i>=13&&!energy&&!still)return;
    x-=Math.floor(w/2);
    const d=still?0:Math.round((i>=13?6*energy:1.7+energy*2)*Math.sin(frame*.105+i*2.4+energy*frame*.34));
    rect(x,y,w,h+6);
    if(still||!d)return;
    ctx.drawImage(art,x,y,w,h,x,y,w,h+d);
  });
}

function dripDigits(still){
  for(let i=0;i<dial.length;i++){
    const [x,w]=slots[i],n=dial[i];
    const stretch=still?0:Math.round((Math.sin(frame*.21+i*2.2)-1)*2);
    const width=n==='1'?42:Math.min(64,w);
    ctx.fillStyle=background();ctx.fillRect(x,253,w,31);
    if(n==='0')ctx.drawImage(art,358,253,67,28,x,253,w,28+stretch);
    else if(n==='1'&&i===1||n==='3'&&i===2)ctx.drawImage(art,x,253,w,31,x,253,w,31+stretch);
    else ctx.drawImage(sheet,64*Number(n),100,64,28,x+Math.floor((w-width)/2),253,width,28+stretch);
  }
}
