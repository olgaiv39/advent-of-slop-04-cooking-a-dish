import { clamp, grateStrokes, onionStrokes, peelStrokes, type Kitchen, visibleSide } from './cooking';
import atlasUrl from './art/ingredients.webp?url';

export const width = 960;
export const height = 640;
export const potatoPlaces = [[300,300],[560,265],[485,442]] as const;
export const panPlaces = [[329,266],[530,263],[422,405]] as const;
const atlas = new Image();
const sprites = {
  potato: [16,76,330,209], peeled: [381,79,324,203], onion: [776,33,257,296], grater: [1138,4,257,353],
  bowl: [20,381,321,323], pan: [363,402,360,282], plate: [740,373,330,339], tea: [1101,408,331,270],
  spatula: [19,741,323,327], pancake: [372,749,342,311], cream: [754,789,301,231], dill: [1099,740,335,330],
} as const;
export const assetsReady = new Promise<void>(resolve => {
  atlas.onload = () => { baked.clear(); resolve(); };
  atlas.onerror = () => resolve();
  atlas.src = atlasUrl;
});

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ellipse(ctx: CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,fill:string) {
  ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2); ctx.fillStyle=fill; ctx.fill();
}
function ovalLine(ctx: CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string,w=1) {
  ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2); ctx.strokeStyle=color; ctx.lineWidth=w; ctx.stroke();
}
function line(ctx: CanvasRenderingContext2D,x:number,y:number,x2:number,y2:number,color:string,w=1) {
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x2,y2); ctx.strokeStyle=color; ctx.lineWidth=w; ctx.stroke();
}

export function stitching(ctx: CanvasRenderingContext2D, x: number, y: number, count: number, step: number, colour = '#a53632') {
  ctx.fillStyle = colour;
  for (let i=0; i<count; i++) {
    for (let row=-3; row<=3; row++) {
      for (let col=-3; col<=3; col++) {
        const d=Math.abs(row)+Math.abs(col);
        if (d === 3 || d === 0) ctx.fillRect(x+(i*10+col)*step,y+row*step,step*.76,step*.76);
      }
    }
    ctx.fillRect(x+(i*10+5)*step,y,step*.78,step*.78);
  }
}
function makeWorktop() {
  const canvas = Object.assign(document.createElement('canvas'),{width,height});
  const c = canvas.getContext('2d')!;
  const rand = random(3019);
  const wood = c.createLinearGradient(0,0,width,height);
  wood.addColorStop(0,'#c7a882'); wood.addColorStop(.52,'#ae8058'); wood.addColorStop(1,'#6c4834');
  c.fillStyle=wood; c.fillRect(0,0,width,height);
  for (let i=0; i<2700; i++) {
    const x=rand()*width, y=rand()*height;
    c.beginPath(); c.moveTo(x,y);
    c.bezierCurveTo(x+45,y+rand()*7,x+132,y+rand()*14,x+rand()*340,y+12);
    c.strokeStyle = i % 2 ? `rgba(65,32,14,${rand()*.10})` : `rgba(255,235,185,${rand()*.13})`;
    c.lineWidth=.25+rand()*1.7;c.stroke();
  }
  for(const y of [187,430]) {
    line(c,0,y,width,y+20,'#704f355c',2);
    line(c,0,y+3,width,y+23,'#f5cb9637');
  }
  const warmth=c.createRadialGradient(232,58,14,280,100,720);
  warmth.addColorStop(0,'#f6deab5e'); warmth.addColorStop(1,'#57392310');
  c.fillStyle=warmth;c.fillRect(0,0,width,height);

  c.save();
  c.translate(185,516); c.rotate(-.166);
  const cloth=c.createLinearGradient(-260,-125,170,175);
  cloth.addColorStop(0,'#e1d3b9'); cloth.addColorStop(.64,'#dac6a8'); cloth.addColorStop(1,'#b9a286');
  c.shadowColor='#39200a59'; c.shadowBlur=22; c.shadowOffsetY=10;
  c.fillStyle=cloth;c.fillRect(-265,-156,426,350);
  c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent';
  for(let i=0;i<190;i++) {
    const y=-153+i*1.86;
    line(c,-265,y,161,y+.08,'#7b664129',.55);
  }
  for(let i=0;i<200;i++) {
    const x=-262+i*2.1;
    line(c,x,-156,x,194,'#fff8e655',.53);
  }
  line(c,-265,-120,159,-120,'#a53632b0',3); line(c,-265,-72,159,-72,'#a53632b0',3);
  stitching(c,-252,-95,11,3.8);
  c.restore();

  const vignette=c.createRadialGradient(440,286,225,465,320,620);
  vignette.addColorStop(0,'#43302200');vignette.addColorStop(1,'#39221150');
  c.fillStyle=vignette;c.fillRect(0,0,width,height);
  return canvas;
}
const worktop = makeWorktop();

function drawImage(ctx:CanvasRenderingContext2D, name:keyof typeof sprites, x:number,y:number,w:number,h:number, angle=0, shadow=.22) {
  if (!atlas.complete || !atlas.naturalWidth) return;
  const [sx,sy,sw,sh]=sprites[name];
  const scale=Math.min(w/sw,h/sh);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  if (shadow>0) { ctx.shadowBlur=15;ctx.shadowOffsetY=10;ctx.shadowOffsetX=4;ctx.shadowColor=`rgba(36,20,13,${shadow})`; }
  ctx.drawImage(atlas,sx,sy,sw,sh,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale);
  ctx.restore();
}

function potatoes(c:CanvasRenderingContext2D,k:Kitchen) {
  const board = c.createLinearGradient(260,105,626,539);
  board.addColorStop(0,'#9b6b46');board.addColorStop(1,'#754c31');
  c.save();
  c.shadowColor='#39240e55';c.shadowBlur=19;c.shadowOffsetY=10;
  c.beginPath();c.roundRect(138,138,572,385,30);c.fillStyle=board;c.fill();
  c.shadowColor='transparent';c.strokeStyle='#c19360';c.lineWidth=2;c.stroke();
  const rand=random(300);
  for(let i=0;i<280;i++){
    const x=151+rand()*525,y=149+rand()*360;
    line(c,x,y,Math.min(x+rand()*100,697),y+rand()*2,'#d7ad7932',.7);
  }
  c.restore();
  drawImage(c,'onion',773,211,148,136,-.18,.19);
  drawImage(c,'grater',803,410,168,250,.27,.25);
  for(const [index,[x,y]] of potatoPlaces.entries()) {
    const angle = [-.21,.21,-.12][index]!;
    const p = k.peeled[index]!/peelStrokes;
    const selected=k.potato===index;
    if (selected) ovalLine(c,x,y+3,119,79,'#f9d996bd',2);
    drawImage(c,p===1?'peeled':'potato',x,y,209,152,angle);
    if(p>0&&p<1) {
      c.save();
      const cut=x-108+p*216;
      c.beginPath();c.moveTo(x-126,y-100);c.lineTo(cut,y-98);
      c.bezierCurveTo(cut-22,y-45,cut+24,y+31,cut-15,y+94);
      c.lineTo(x-126,y+98);c.closePath();c.clip();
      drawImage(c,'peeled',x,y,209,152,angle,0);c.restore();
    }
  }
}

function batter(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ratio:number,moisture:number) {
  if (ratio<=0) return;
  const size=rx*(.39+ratio*.61);
  const ry=size*.57;
  const mix=c.createRadialGradient(x-18,y-19,4,x,y,rx);
  mix.addColorStop(0,'#eadea6');mix.addColorStop(.42,'#d6c68b');mix.addColorStop(1,'#a98c53');
  c.save();
  c.beginPath();c.ellipse(x,y,size,ry,0,0,Math.PI*2);c.clip();c.fillStyle=mix;c.fillRect(x-size,y-ry,size*2,ry*2);
  const rand=random(2371);
  for(let i=0;i<Math.floor(740*ratio);i++){
    const dx=(rand()-.5)*size*2,dy=(rand()-.5)*ry*2;
    const w=2+rand()*14;
    const colour4=['#f1e4b7ca','#71502d48','#ddcc7fbf','#faf3c489'][i%4]!;
    c.beginPath();c.moveTo(x+dx,y+dy);
    c.quadraticCurveTo(x+dx+w*.5,y+dy-3,x+dx+w,y+dy+rand()*8-4);
    c.strokeStyle=colour4;c.lineCap='round';c.lineWidth=.7+rand()*1.9;c.stroke();
  }
  if(moisture>62) {
    c.globalAlpha=(moisture-62)/150;
    ovalLine(c,x,y+4,size*.94,ry*.87,'#fff1c8',5);
    ovalLine(c,x-4,y,size*.89,ry*.86,'#fff1c8',2);
  }
  c.restore();
}

function bowlScene(c:CanvasRenderingContext2D,k:Kitchen, time:number, motion:number) {
  const grating=k.stage==='Grate', draining=k.stage==='Drain';
  drawImage(c,'bowl',530,322,510,400,.03,.35);
  const progress=grating?(k.onion*.35+k.grated)/(onionStrokes*.35+grateStrokes):1;
  batter(c,530,329,187,progress,k.moisture);
  if(grating){
    drawImage(c,'grater',325,294,226,392,-.45,.32);
    drawImage(c,k.onion<onionStrokes?'onion':'peeled',333,267+Math.sin(motion*7)*26,153,132,.15,.25);
    drawImage(c,'peeled',769,198,177,128,.25);
  } else if (draining) {
    drawImage(c,'bowl',219,338,254,214,0,.2);
    const add=(92-k.moisture)/72;
    if(add>0) ellipse(c,220,343,64+add*29,31+add*16,'#a48b56b8');
    if(add>.12) ellipse(c,216,348,34,12,'#dad3acba');
    ovalLine(c,218,341,63,33,'#f9e8c456',2);
  } else {
    const wobble=Math.max(0,1-(time-motion)/340);
    drawImage(c,'spatula',683,272,332,135,-.43+wobble*.46,.23);
    if(k.salt && k.stirs<3) {
      const rand=random(8);
      for(let i=0;i<60;i++) ellipse(c,499+rand()*95,302+rand()*45,1.3,1.1,'#fff7dc');
    }
    drawImage(c,'cream',178,389,93,76,-.07);
  }
}

const baked = new Map<number, HTMLCanvasElement>();
function pancake(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,tint:number,seed:number,squash=1,thin=1) {
  const index=Math.round(clamp(tint,0,2.2)*12);
  if(!baked.has(index)){
    const c=Object.assign(document.createElement('canvas'),{width:304,height:246});
    const p=c.getContext('2d')!;
    const n=index/12;
    const fade=n < .9 ? .25+.78*n : .97;
    const brightness=n < .94 ? 1.48-.48*n : 1-.55*clamp((n-1.17)/1.03);
    p.filter=`saturate(${fade}) brightness(${brightness}) contrast(${n>.95?1+.27*(n-.95):1})`;
    drawImage(p,'pancake',152,123,296,235,0,0);
    baked.set(index,c);
  }
  ctx.save();
  ctx.translate(x,y);ctx.rotate([-.14,.17,-.28][seed%3]!);ctx.scale(1,squash*thin);
  ctx.shadowColor='#23150765';ctx.shadowBlur=10;ctx.shadowOffsetY=6;
  ctx.drawImage(baked.get(index)!,-size/2,-size*.405,size,size*.81);
  ctx.restore();
}

function steam(c:CanvasRenderingContext2D,x:number,y:number,time:number,alpha:number,count=4) {
  c.save();
  for(let i=0;i<count;i++){
    const interp=(time/2400+i/count)%1, px=x+Math.sin(interp*5+i)*19+i*12;
    const Y=y-interp*100;
    c.beginPath();c.moveTo(px,Y+24);c.bezierCurveTo(px-13,Y+17,px+24,Y-4,px+4,Y-23);
    c.strokeStyle=`rgba(250,238,211,${Math.sin(interp*Math.PI)*alpha})`;c.lineWidth=5+i;c.lineCap='round';c.stroke();
  }
  c.restore();
}

function pan(c:CanvasRenderingContext2D,k:Kitchen,time:number,animated:boolean) {
  c.save();
  c.shadowBlur=18;c.shadowOffsetY=10;c.shadowColor='#2d1f1480';
  c.fillStyle='#504b43';c.beginPath();c.roundRect(107,73,650,475,29);c.fill();
  c.shadowColor='transparent';c.strokeStyle='#a49c81';c.lineWidth=1.1;c.stroke();
  c.fillStyle='#2c2b28';c.beginPath();c.roundRect(118,84,626,449,25);c.fill();
  c.restore();
  for(let i=0;i<3;i++)ovalLine(c,425,318,242+i*11,175+i*10,'#86817742',2);
  drawImage(c,'pan',497,309,803,523,.02,.4);
  if(k.oil) {
    c.save();
    const gloss=c.createRadialGradient(319,245,0,406,322,229);
    gloss.addColorStop(0,'#f4cb7529');gloss.addColorStop(.55,'#8e650f19');gloss.addColorStop(1,'#f2ca5027');
    c.beginPath();c.ellipse(417,324,213,151,-.025,0,Math.PI*2);c.fillStyle=gloss;c.fill();
    c.restore();
  }
  drawImage(c,'spatula',790,506,320,169,-.62,.31);
  drawImage(c,'bowl',830,146,193,144,.12,.19);
  batter(c,829,146,67, .42, k.moisture);
  for (const [i,[x,y]] of panPlaces.entries()){
    const item=k.pancakes[i];
    if(k.stage!=='Fry') continue;
    if(item?.where==='pan'){
      const effect=animated?clamp((time-item.turnAt)/380):1;
      const scale=effect<1?.3+.7*Math.abs(effect*2-1):1;
      pancake(c,x,y,199,visibleSide(item),i,scale,.93+(k.moisture-52)*.003);
      const bubbles=animated ? 17 : 8;
      if(k.temperature>112){
        const rand=random(4277+i*19);
        for(let b=0;b<bubbles;b++){
          const a=rand()*Math.PI*2;
          const p=(time/570+rand())%1;
          const rx=80+rand()*20,ry=56+rand()*12;
          c.globalAlpha=(1-p)*clamp((k.temperature-108)/70)*.55;
          ovalLine(c,x+Math.cos(a)*rx,y+Math.sin(a)*ry,1+p*4,1+p*3,'#f5d894',.92);
        }
        c.globalAlpha=1;
      }
    } else {
      ovalLine(c,x,y,77,52,i===k.slot?'#f2cc89bc':'#efd4ad41',1.45);
    }
    if(i===k.slot && item?.where==='pan') ovalLine(c,x,y,101,70,'#f2cc897f',1.2);
  }
  if(k.oil&&k.temperature>145&&animated)steam(c,325,246,time,.085);
}

function serving(c:CanvasRenderingContext2D,k:Kitchen,time:number,animated:boolean) {
  drawImage(c,'plate',462,334,650,530,-.055,.33);
  drawImage(c,'spatula',126,448,270,130,-1.15,.22);
  for(const [i,[x,y]] of [[365,330],[501,280],[515,389]].entries()){
    const p=k.pancakes[i];
    if(p?.where==='plate') pancake(c,x!,y!,254,Math.max(...p.browning),i,1,1);
  }
  if(k.cream)drawImage(c,'cream',493,341,143,122,-.11,.26);
  if(k.dill) {
    drawImage(c,'dill',474,327,154,99,.25,.13);
    drawImage(c,'dill',598,406,96,60,-.27,.12);
  }
  if(k.tea){
    drawImage(c,'tea',773,171,250,213,.08,.28);
    if(animated)steam(c,750,142,time,.16,3);
  } else {
    const x=776,y=167;
    ellipse(c,x,y,79,61,'#aa8c65');ellipse(c,x,y-6,77,59,'#e2d4b8');ellipse(c,x,y-6,62,47,'#d0bea0');
    ovalLine(c,x+76,y+4,18,24,'#eddbbd',11);
  }
}

export function drawScene(c:CanvasRenderingContext2D,k:Kitchen,time=0,animated=true,motion=0){
  c.drawImage(worktop,0,0);
  switch(k.stage){
    case 'Peel': potatoes(c,k);break;
    case 'Grate':case 'Drain':case 'Season': bowlScene(c,k,time,motion);break;
    case 'Heat':case 'Fry': pan(c,k,time,animated);break;
    default: serving(c,k,time,animated);break;
  }
}
