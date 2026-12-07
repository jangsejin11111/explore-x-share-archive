import {landscape} from './land.js';
import {createReader} from './reader.js';

const $ = selector => document.querySelector(selector);
const main = $('main');
const research=await (await fetch('./src/content.json')).json();
const read=createReader($('#reader'));
const sentence=$('#sentence'), next=$('#next'), pull=$('#pull');
const art=landscape($('#ground'),$('#braid'));
const scenes=['f01','f02','f03','f04','f05','f06','stop1','stop2','f07'];
const motion=research.motion;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const wrap=i=>(i+scenes.length)%scenes.length;
const smooth=t=>t*t*(3-2*t);
let values,version,edits,scene=0,drag=null,frame=0,settling=null,preview=-1;
let single,lastTap,blockClick=false;
const copy=id=>values['ui.'+id];
const idle=()=>({phase:scene,dx:0,dy:0,force:0,focus:main.clientWidth/2,shift:0,lift:0});
let view=idle();
function cancelSingle(){clearTimeout(single);lastTap=null;}
function applyText(data) {
  edits=data.edits;
  version=data.version;
  values=research.values;
  document.querySelectorAll('[data-copy]').forEach(el=>{
    el.dataset.edit='ui.'+el.dataset.copy;
    el.textContent=copy(el.dataset.copy);
  });
  document.title=copy('title');
  read.update(research.docs,copy,edits);
  show(scene);
}
function fit(el) {
  el.style.fontSize='';
  const len=el.textContent.length;
  el.dataset.size=len>92?'dense':len>38?'long':len>24?'medium':'short';
  const max=main.clientHeight*.295;
  let size=parseFloat(getComputedStyle(el).fontSize);
  while(size>13 && (el.offsetHeight>max||el.scrollWidth>el.clientWidth+1)){
    size-=1;el.style.fontSize=size+'px';
  }
}
function show(index) {
  scene=index;
  const key=scenes[index];
  sentence.dataset.edit=key;
  sentence.textContent=values[key];
  fit(sentence);
  preview=-1;
}
function paint() {
  if(art.draw(view) && drag)schedule();
  pull.style.transform='translateX(calc(-50% + '+view.dx+'px)) translateY('+view.dy+'px)';
}
function reset() {
  cancelAnimationFrame(frame);
  frame=0;drag=settling=null;
  main.classList.remove('pulling');
  sentence.style.transform=next.style.transform='';
  sentence.style.opacity=1;next.style.opacity=0;
  view=idle();
  paint();
}
function finish(){
  if(settling?.commit)show(settling.dest);
  reset();
}
function activate(el,action){action();}
// The rope follows the pointer. Contacts below it follow a delayed trace.
const threshold=()=>clamp(main.clientWidth*.072,34,86);
const reach=()=>Math.min(main.clientWidth*.32,motion.maxRetreatPx*1.45);
function retreat(amount,sign,dest) {
  if(preview!==dest){
    preview=dest;next.textContent=values[scenes[dest]];fit(next);
  }
  const t=reduced.matches?0:amount;
  const offset=sign*clamp(main.clientWidth*.18,55,245);
  const fade=clamp(1-t*1.75,0,1);
  sentence.style.transform='translate('+offset*t+'px,'+(-t*22)+'px)';
  sentence.style.opacity=fade;
  next.style.transform='translate('+(-offset*(1-t)*.44)+'px,0)';
  next.style.opacity=clamp((t-.44)/.56,0,1);
}
function tick(now) {
  frame=0;
  if(drag){
    const {samples,dx,dy,delta}=drag;
    const at=now-motion.nearDelayMs;
    while(samples.length>1 && samples[1].at<=at)samples.shift();
    const target=samples[0];
    const lag=reduced.matches?0:.22;
    drag.lagX+=(target.dx-drag.lagX)*lag;
    drag.lagY+=(target.dy-drag.lagY)*lag;
    if(drag.map) {
      view.contact={dx,dy,y:drag.y};
      view.dx=drag.lagX*.52;view.dy=drag.lagY*.28;
    }else{
      view.shift=drag.lagX;view.lift=drag.lagY;
      view.dx=dx;view.dy=dy;
    }
    view.force=clamp(Math.abs(delta)/threshold(),0,1);
    const direction=delta<=0?1:-1;
    retreat(clamp(Math.abs(delta)/(threshold()*1.65),0,.94),-direction,wrap(scene+direction));
    paint();
    if(!reduced.matches && (samples.length>1||Math.abs(drag.lagX-target.dx)+Math.abs(drag.lagY-target.dy)>.6))schedule();
  }else if(settling){
    const {start,origin,direction,dest,commit,progress}=settling;
    const elapsed=now-start;
    const t=clamp(elapsed/(commit?480:260),0,1);
    const ease=1-(1-t)**3;
    const recoil=Math.cos(t*5.2)*(1-t)**2;
    view.dx=origin.dx*recoil;view.dy=origin.dy*recoil;
    if(origin.contact){
      const {dx,dy,y}=origin.contact;
      view.contact={dx:dx*recoil,dy:dy*recoil,y};
      view.dx+=dx*.35*Math.sin(t*Math.PI);
    }
    view.force=origin.force*(1-t);
    const tail=clamp(elapsed/motion.residualMs,0,1);
    const wave=Math.sin(tail*Math.PI*2)*(1-tail)**2;
    view.shift=origin.shift*(1-tail)**3+origin.dx*wave*.65;
    view.lift=origin.lift*(1-tail)**3+(origin.dy-direction*32)*wave*.65;
    const turn=commit?direction:0;
    if(!settling.arrived){
      retreat(progress+((commit?1:0)-progress)*ease,-direction,dest);
      if(t>=1){
        if(commit)show(dest);
        settling.arrived=true;
        sentence.style.transform='';sentence.style.opacity=1;next.style.opacity=0;
      }
    }
    view.phase=origin.phase+turn*smooth(clamp(elapsed/motion.farDelayMs,0,1));
    paint();
    if(tail<1)schedule();else reset();
  }
}
function schedule(){if(!frame)frame=requestAnimationFrame(tick);}
function begin(x,y,id,map=false) {
  if(settling)finish();
  blockClick=false;
  view.focus=x;
  drag={id,x,y,map,lagX:0,lagY:0,dx:0,dy:0,delta:0,moved:false,samples:[{at:performance.now(),dx:0,dy:0}]};
}
function move(x,y){
  if(!drag)return;
  if(!drag.moved && Math.hypot(x,y)<5)return;
  cancelSingle();
  drag.moved=blockClick=true;
  main.classList.add('pulling');
  drag.delta=Math.abs(x)>Math.abs(y)?x:-y;
  drag.dx=clamp(x,-reach(),reach());
  drag.dy=clamp(y,-main.clientHeight*.12,main.clientHeight*.13);
  if(!reduced.matches){
    const px=drag.id===null?drag.x:drag.x+drag.dx;
    art.scatter(px,drag.map?drag.y+drag.dy:main.clientHeight*.553+drag.dy,drag.dx,drag.dy,drag.map);
  }
  drag.samples.push({at:performance.now(),dx:drag.dx,dy:drag.dy});
  schedule();
}
function release(cancel=false) {
  if(!drag)return;
  if(!drag.moved){drag=null;return;}
  if(!cancel){
    const stack=$('#echoes');
    const echo=document.createElement('span');
    echo.textContent=copy('tip');
    stack.prepend(echo);
    const visible=Math.max(1,Math.floor((main.clientHeight-pull.offsetTop-pull.offsetHeight)/echo.offsetHeight));
    while(stack.childElementCount>visible)stack.lastElementChild.remove();
    if(!reduced.matches)stack.animate([{translate:'-50% -0.7em',opacity:.55},{translate:'-50% 0',opacity:1}],{duration:220});
  }
  cancelAnimationFrame(frame);frame=0;
  tick(performance.now());
  const {delta}=drag;
  drag=null;
  main.classList.remove('pulling');
  const direction=delta<=0?1:-1;
  const commit=!cancel && Math.abs(delta)>=threshold();
  const dest=wrap(scene+direction);
  if(reduced.matches){if(commit)show(dest);reset();return;}
  settling={commit,direction,dest,start:performance.now(),origin:{...view},progress:clamp(Math.abs(delta)/(threshold()*1.65),0,.94)};
  schedule();
}
function tug(direction) {
  if(drag)return;
  cancelSingle();
  begin(main.clientWidth/2,main.clientHeight*.55,null);
  move(-direction*threshold()*1.12,0);
  release();
}
function surfaceAt(event) {
  if(event.target.closest('button') || Math.abs(event.clientY-main.clientHeight*.55)<Math.max(38,main.clientHeight*.063))return 'rope';
  if(art.onMap(event.clientX,event.clientY))return 'map';
  return '';
}
main.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||drag)return;
  const surface=surfaceAt(event);
  if(!surface)return;
  if(lastTap && event.target.closest('[data-edit]')===lastTap)clearTimeout(single);
  else cancelSingle();
  begin(event.clientX,event.clientY,event.pointerId,surface==='map');
  event.target.setPointerCapture(event.pointerId);
});
main.addEventListener('pointermove',event=>{
  if(drag?.id===event.pointerId)move(event.clientX-drag.x,event.clientY-drag.y);
  else if(!drag && event.pointerType==='mouse')main.style.cursor=surfaceAt(event)?'grab':'default';
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  main.addEventListener(type,event=>{
    if(drag?.id!==event.pointerId)return;
    if(type==='pointerup')move(event.clientX-drag.x,event.clientY-drag.y);
    release(type!=='pointerup');
  });
}
pull.onclick=e=>{if(!e.detail||!blockClick)tug(1);};
sentence.onclick=e=>{
  if(e.detail && blockClick)return;
  const id=scenes[scene];
  activate(sentence,()=>read(sentence,{id,text:values[id],sourceBlockId:research.planExcerpts[id].sourceBlockId}),!e.detail,e);
};
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){cancelSingle();if(drag)reset();else if(settling)finish();return;}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();
    if(!e.repeat)tug(['ArrowLeft','ArrowDown'].includes(e.key)?1:-1);
  }
});
window.addEventListener('blur',()=>release(true));
const resize=()=>{art.resize();fit(sentence);reset();};
window.addEventListener('resize',resize);
reduced.onchange=resize;
const planButton=$('#plan');
planButton.onclick=event=>activate(planButton.querySelector('[data-edit]'),()=>read(planButton),!event.detail,event);
document.querySelectorAll('#reader').forEach(dialog=>{
  const close=dialog.querySelector('.close');
  close.onclick=event=>activate(close.querySelector('[data-edit]'),()=>dialog.close(),!event.detail,event);
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
  });
});
applyText({edits:{}});
reset();
document.fonts.ready.then(resize);
main.removeAttribute('aria-busy');
