// Imaginary strata, in screen coordinates. The border of each band is shared
// with its neighbour. A pull travels through the beds from the contact point.
const ink='#191919', yellow='#fff000', blue='#009ed7', red='#ee4525', green='#449551', violet='#713e8c';
const colours=[yellow,blue,red,green,violet];
const {sin,cos,PI}=Math;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const bedIndex=phase=>(Math.round(phase)+9)%9;

function surface(canvas,w,h) {
  const scale=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*scale);
  canvas.height=Math.round(h*scale);
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  c.lineJoin=c.lineCap='round';
  c.strokeStyle=ink;
  return c;
}
function drawPath(c,d,fill,width=1,stroke=ink) {
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(width) {c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
}
function hatch(c,mode) {
  const tile=document.createElement('canvas');
  const size=mode===1?13:18;
  tile.width=tile.height=size;
  const g=tile.getContext('2d');
  g.fillStyle=g.strokeStyle=ink;
  g.lineWidth=.75;
  if(mode===1) {
    for(const x of [-size,0,size]) {g.beginPath();g.moveTo(x,0);g.lineTo(x+size,size);g.stroke();}
  }else{
    for(const [x,y] of [[3,4],[12,12]]) {g.beginPath();g.arc(x,y,1,0,2*PI);g.fill();}
  }
  return c.createPattern(tile,'repeat');
}

// Draw a folded geological contact. Interleaving the paths creates narrow
// outcrops and nests of contour lines without any raster stretching.
function field(c,w,h,phase,shift,lift,focus,patterns,contact,zones) {
  c.clearRect(0,0,w,h);
  zones.length=0;
  const mobile=w<660, scale=clamp(Math.min(w/1190,h/800),.58,1.6);
  const palette=(i)=>colours[(i+bedIndex(phase))%5];
  const waves=phase*PI*2/9;
  function bank(right,top,seed,reach,depth) {
    c.save();
    c.translate(right?w:0,top?0:h);
    c.scale(right?-1:1,top?1:-1);
    const size=w*reach, tall=h*depth;
    const outline=t=>{
      const p=new Path2D();
      for(let i=-65;i<=188;i++){
        const u=i/151;
        const a=seed+waves;
        const ripple=sin(10*u+a+t*.6)*.073+sin(19*u-a+2*t)*.046+sin(36*u+seed+t*3)*.021+cos(76*u+seed+4*t)*.009+cos(143*u-7*t)*.004;
        const x=size*(u+.047*sin(12*u+seed+t*2)+.025*sin(21*u+t*4)+.055*t);
        const dist=Math.abs((right?w-x:x)-focus)/w;
        const response=Math.exp(-dist*2.6)*(1-.32*t);
        const bend=sin(7*u+a-3*t)*.07;
        let y=tall*(1-u+ripple+bend-t*(.65+.11*cos(9*u+a)+.055*sin(29*u+seed)))+
          (top?1:-1)*response*(lift*.64+shift*.26*sin(4*u+a));
        let px=x+(right?-1:1)*shift*response*(.8-.22*cos(9*u+3*t));
        if(contact){
          const vy=((top?y:h-y)-contact.y)/h;
          const pin=Math.exp(-14*(dist*dist+vy*vy));
          px+=(right?-1:1)*contact.dx*pin;
          y+=(top?1:-1)*contact.dy*pin;
        }
        if(i===-65)p.moveTo(px,y);else p.lineTo(px,y);
      }
      p.lineTo(size*1.65,-h);p.lineTo(-w,-h);p.closePath();
      return p;
    };
    c.strokeStyle=ink;
    const zone=new Path2D();
    zone.addPath(outline(-.48),c.getTransform());
    zones.push(zone);
    for(let j=-15;j<0;j++){
      const t=j*.037;
      c.globalAlpha=(16+j)/16*.5;
      c.lineWidth=j%5===0?1.1:.62;
      c.stroke(outline(t));
    }
    c.globalAlpha=1;
    const bands=[
      [0,0],[.055,3],[.19,1],[.228,0],[.35,4],[.48,2],[.53,0],[.65,1],[.77,3],[.96,4],[1.09,2],[1.18,0],[1.36,3],[1.52,1],[1.7,4]
    ];
    for(let j=0;j<bands.length;j++){
      const [t,index]=bands[j], p=outline(t);
      c.fillStyle=palette((index+seed)%5);
      c.fill(p);
      if([1,4,7,10].includes(j)){
        c.globalAlpha=.78;c.fillStyle=patterns[j%2];c.fill(p);c.globalAlpha=1;
      }
      c.lineWidth=clamp(1.35*scale,.9,1.9);
      c.stroke(p);
      if([3,6,8,9,12].includes(j)) {
        for(const d of [.018,.035]) {c.lineWidth=.55;c.stroke(outline(t+d));}
      }
    }
    c.restore();
  }
  // A faint, unfilled set of high contours enters from the north.
  c.save();
  c.translate(w*(.68+.08*sin(waves)),h*-.22);
  c.scale(w/1200,h/800);
  for(let j=0;j<26;j++){
    c.beginPath();
    for(let i=0;i<=210;i++){
      const a=i*PI/105, r=150+j*7+13*sin(5*a+waves)+7*sin(13*a+.1*j)+2*cos(29*a+.15*j);
      const x=1.55*r*cos(a),y=.92*r*sin(a);
      c.lineTo(x+26*sin(y/52)+shift*.13,y+lift*.1+12*cos(x/48));
    }
    c.globalAlpha=.27*(1-j/27);c.lineWidth=j%5?.75:1.3;c.stroke();
  }
  c.restore();
  bank(false,false,1,mobile?.57:.43,mobile?.23:.37);
  bank(true,false,4,mobile?.48:.31,mobile?.18:.29);
  bank(true,true,2,mobile?.25:.245,mobile?.11:.185);
  c.save();
  c.setLineDash([9,5,2,5]);c.globalAlpha=.5;c.lineWidth=.85;
  c.beginPath();c.moveTo(w*.07+shift*.1,h);c.lineTo(w*.20+shift*.2,h*.76+lift*.3);c.lineTo(w*.19,h*.64);c.stroke();
  c.restore();
}

// Each twist is a separate tapered strand. Move its phase with the grip
// so the pattern slides through the two edges when the rope is pulled.
function rope(c,w,h,offset,dy,force,grip,phase) {
  c.clearRect(0,0,w,h);
  const s=clamp(Math.min(w/1160,h/760),.63,1.6);
  const cy=h*.553;
  const mid=w*.5+offset;
  const center=x=>{
    const u=x/w;
    const sag=(1-force)*h*.038;
    const hit=clamp(grip+offset,0,w);
    return cy-sag*(2*u-1)**2+sin(u*PI*2+phase*2*PI/9)*s*3*(1-force)
      +dy*Math.exp(-(((x-hit)/(w*.31))**2));
  };
  const step=15*s;
  c.save();
  const start=mid-Math.ceil((mid+60)/step)*step;
  for(let i=0,x=start;x<w+40;x+=step,i++){
    const y=center(x);
    c.save();c.translate(x,y);c.rotate(Math.atan2(center(x+2)-center(x-2),4));c.scale(s,s);
    const d='M-12 -10 Q-8 -13 0 -12 C7 -11 10 -3 15 3 Q18 8 22 10 Q18 13 9 12 C0 11 -1 4 -6 -2 Q-9 -7 -12 -10Z';
    drawPath(c,d,yellow,1.4);
    drawPath(c,'M-8 -9 C1 -7 3 9 13 10 M-4 -10 C4 -7 7 6 15 8',null,.75);
    if(i%3===0)drawPath(c,'M3 -7 Q9 3 12 4',null,.7);
    c.restore();
  }
  c.restore();
  c.save();c.translate(mid,center(mid));c.rotate(.08+offset/w*.44+dy/h*.32);c.scale(s,s);
  // A tied cloth marks the moving centre of the pull.
  const flag=colours[(2+bedIndex(phase))%5];
  drawPath(c,'M-9 1 C-24 14 -18 38 -42 47 L-23 45 -19 57 C1 46 -4 27 9 8Z',flag,1.6);
  drawPath(c,'M3 2 C10 24 32 19 39 40 L42 27 55 27 C46 8 25 12 15 -6Z',flag,1.6);
  drawPath(c,'M-7 6 Q-5 30 -25 42 M6 6 Q20 11 34 23 M-19 -9 Q-18 -21 0 -19 Q17 -19 19 -8 L15 12 Q10 19 -6 17 Q-18 16 -19 -9Z',flag,1.6);
  drawPath(c,'M-13 -15 Q-5 -12 -7 15 M-9 -17 Q3 -13 0 15 M4 -17 Q13 -9 10 13 M-16 -8 Q-11 -6 -11 4',null,1.05);
  c.restore();
}
export function landscape(ground,braid) {
  let w,h,terrain,cord,patterns;
  const zones=[];
  function resize() {
    w=ground.clientWidth;h=ground.clientHeight;
    terrain=surface(ground,w,h);cord=surface(braid,w,h);
    patterns=[hatch(terrain,0),hatch(terrain,1)];
  }
  resize();
  return {
    resize,
    onMap(x,y){
      const scale=terrain.getTransform().a;
      terrain.save();terrain.resetTransform();
      const hit=zones.some(path=>terrain.isPointInPath(path,x*scale,y*scale));
      terrain.restore();
      return hit;
    },
    draw({phase,dx,dy,force,focus,shift,lift,contact}){
      field(terrain,w,h,phase,shift,lift,focus,patterns,contact,zones);
      rope(cord,w,h,dx,dy,force,focus,phase);
    }
  };
}
