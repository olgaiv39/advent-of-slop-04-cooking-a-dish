import './style.css';
import { assetsReady, drawScene, height, panPlaces, potatoPlaces, stitching, width } from './art';
import {
  addOil, addSalt, advanceHeat, allPlated, assessment, clamp, colour, finish, garnish, grate, grateStrokes, heatLabels,
  makeKitchen, mix, movePancake, onionStrokes, peel, peelStrokes, replacePancake, returnStarch, selectPotato, selectSlot,
  serve, setHeat, setMoisture, spoon, steps, stirCount, turn, type Kitchen,
} from './cooking';
import { directions, ingredients, recipeIntro, recipeSources, yieldText } from './recipe';
import { KitchenSound } from './sound';
import { sampleStroke, type Stroke } from './gesture';

const app = document.querySelector<HTMLElement>('#app')!;
const dialog = document.querySelector<HTMLDialogElement>('#recipe')!;
const sound = new KitchenSound();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let k = makeKitchen();
let context: CanvasRenderingContext2D | null = null;
let motion = 0;
let dirty = true;
let drag: Stroke | null = null;
const copy = {
  Peel: ['Peel the potatoes','Choose a potato. Brush across its skin to lift it a strip at a time.'],
  Grate: ['Grate finely','Pass the onion over the fine grater first, then grate the peeled potatoes into the same bowl.'],
  Drain: ['Save the starch','Let the loose liquid drain. Keep the mixture damp and spoonable, then return the white starch left at the bottom.'],
  Season: ['Salt and mix','Add the salt and stir the starch back through the grated potatoes.'],
  Heat: ['Warm the skillet','Set the pan over medium heat and add a thin layer of vegetable oil. Look for a shimmer before spooning in the mixture.'],
  Fry: ['Fry both sides','Spoon in three small pancakes. Flip each when the side touching the pan turns golden, then cook the other side.'],
  Serve: ['Set the table','Finish the plate with thick sour cream, dill if you like, and a cup of black tea.'],
} as const;

const button = (action: string, label: string, options: { value?: string|number; primary?: boolean; pressed?: boolean; disabled?: boolean } = {}) =>
  `<button type="button" class="${options.primary ? 'primary' : 'secondary'}" data-action="${action}"${options.value === undefined ? '' : ` data-value="${options.value}"`}${options.pressed === undefined ? '' : ` aria-pressed="${options.pressed}"`}${options.disabled ? ' disabled' : ''}>${label}</button>`;
const status = (text: string) => `<p class="feedback" aria-live="polite">${text}</p>`;
const progress = (value: number, max: number, label: string) => `<progress value="${value}" max="${max}" aria-label="${label}"></progress>`;
const heatControl = () => `<div class="heat-control">
  <div class="control-heading"><label for="heat">Pan heat</label><span id="heat-setting">${heatLabels[k.heat]}</span></div>
  <input type="range" min="0" max="3" step="1" value="${k.heat}" id="heat" aria-valuetext="${heatLabels[k.heat]}">
  <div class="range-ends" aria-hidden="true"><span>Off</span><span>High</span></div>
  <p id="pan-warmth" class="warmth"></p></div>`;

function controls(): string {
  switch(k.stage){
    case 'Peel': {
      const completed = k.peeled.filter(count=>count === peelStrokes).length;
      return `<div class="choices" aria-label="Choose a potato">${k.peeled.map((count,i) => button('potato',`Potato ${i+1}${count===peelStrokes?' · peeled':''}`,{value:i,pressed:k.potato===i})).join('')}</div>
        ${progress(k.peeled.reduce((a,b)=>a+b,0),peelStrokes*3,'Peels removed')}${status(`${completed} of 3 potatoes peeled`)}
        ${button('peel','Peel a strip',{primary:true,disabled:k.peeled[k.potato]===peelStrokes})}`;
    }
    case 'Grate': {
      const onion = k.onion < onionStrokes;
      return `${progress(k.onion+k.grated,onionStrokes+grateStrokes,'Grating progress')}${status(onion ? 'Start with the onion.' : 'The onion is grated. Add the potatoes.')}${button('grate',onion ? 'Grate the onion' : 'Grate the potatoes',{primary:true})}`;
    }
    case 'Drain':
      return `<div class="control-heading"><label for="moisture">Moisture left</label><span id="moisture-value">${k.moisture}%</span></div>
        <input type="range" min="20" max="92" value="${k.moisture}" id="moisture">
        <div class="range-ends" aria-hidden="true"><span>Drier</span><span>Wetter</span></div>
        <p class="feedback" id="moisture-feedback" aria-live="polite">${moistureFeedback()}</p>
        ${button('starch','Return the settled starch',{primary:true})}`;
    case 'Season':
      return `${progress(k.stirs,stirCount,'Mixing progress')}${status(k.salt ? 'Salt in. Fold the mixture until it is even.' : 'Season lightly just before frying.')}${k.salt ? button('stir','Stir the mixture',{primary:true}) : button('salt','Add a pinch of salt',{primary:true})}`;
    case 'Heat':
      return `${heatControl()}<div class="actions">${k.oil ? button('spoon','Spoon the first pancake',{primary:true}) : button('oil','Add vegetable oil',{primary:true})}</div>`;
    case 'Fry': {
      const piece=k.pancakes[k.slot];
      const main=!piece ? button('spoon','Spoon mixture',{primary:true}) : piece.where==='pan' ?
        `${button('flip','Flip with spatula',{primary:true})}${button('plate','Lift onto the plate')}` :
        `${button('return','Return to the pan')}${button('replace','Make a replacement')}`;
      return `${heatControl()}<div class="pancake-controls" aria-label="Choose a pancake">${k.pancakes.map((_,i) =>
        button('slot',`<span>Pancake ${i+1}</span><small id="piece-${i}"></small>`,{pressed:k.slot===i,value:i})).join('')}</div>
        <p class="feedback" id="piece-feedback" aria-live="polite"></p><div class="actions">${main}</div>
        ${allPlated(k) ? button('serve','Set the table',{primary:true}) : ''}`;
    }
    case 'Serve':
      return `<div class="actions serving-actions">
        ${button('cream',k.cream ? 'Sour cream added' : 'Add sour cream',{pressed:k.cream,disabled:k.cream})}
        ${button('dill',k.dill ? 'Remove dill' : 'Add dill (optional)',{pressed:k.dill})}
        ${button('tea',k.tea ? 'Tea poured' : 'Pour black tea',{pressed:k.tea,disabled:k.tea})}
        </div>${button('table','Bring to the table',{primary:true,disabled:!k.cream || !k.tea})}`;
    default: return '';
  }
}

function moistureFeedback(){
  return k.moisture>64 ? 'Loose liquid still pools around the potato.' :
    k.moisture<42 ? 'The shreds look dry and may crumble.' : 'Damp shreds hold together in a spoon.';
}
function setText(id:string, text:string){
  const node=document.getElementById(id);
  if(node && node.textContent!==text) node.textContent=text;
}
function readouts(){
  const temperature = k.temperature;
  if(k.stage!=='Heat'&&k.stage!=='Fry') return;
  const mood = temperature < 85 ? 'Warming slowly' : temperature < 145 ? 'Gentle heat' : temperature < 196 ? (k.oil ? 'Oil shimmers' : 'Pan is hot') : 'Very hot · lower the heat for slower browning';
  setText('pan-warmth',`${Math.round(temperature)}°C · ${mood}`);
  for(const [i,piece] of k.pancakes.entries()){
    setText(`piece-${i}`, !piece ? 'Empty spot' : piece.where==='plate' ? 'On the plate' : `Pan side · ${colour(piece.browning[piece.down])}`);
  }
  const p=k.pancakes[k.slot];
  if(!p) setText('piece-feedback','A thin spoonful will give you crisp edges.');
  else if (p.where==='plate') {
    const dark=p.browning.some(n=>n>=1.53), pale=p.browning.some(n=>n<.62);
    setText('piece-feedback',dark ? 'A dark edge. You can make a replacement.' : pale ? 'A pale side. Return it to the pan if you like.' : 'Both sides have picked up colour.');
  } else {
    const surface=p.browning[p.down];
    setText('piece-feedback',surface>=1.53?'This side has darkened. Lift it or adjust the heat.':surface>=.79?(p.browning[1-p.down]!>=.79 ? 'Golden on both sides. Lift it onto the plate.' : 'The pan side is golden. Try a turn with the spatula.'):'Let the pan side take on a little more colour.');
  }
}
function refresh(action?:string,value?:string){
  const box=document.querySelector<HTMLElement>('#step-controls');
  if (box) box.innerHTML=controls();
  readouts();
  dirty=true;
  if(action) focusButton(box,action,value);
}
function focusButton(box:HTMLElement|null,action:string,value?:string){
  const matching=Array.from(box?.querySelectorAll<HTMLButtonElement>('[data-action]')??[])
    .filter(b=>b.dataset.action===action&&!b.disabled);
  (matching.find(b=>b.dataset.value===value)??matching[0])?.focus({preventScroll:true});
}

function header() {
  const running=k.stage!=='Welcome'&&k.stage!=='Table';
  return `<header class="mast"><a href="./" class="brand" aria-label="Draniki home"><span class="diamond" aria-hidden="true"></span> DRANIKI</a>
    <div class="mast-actions">${running?button('restart','Restart'):''}${button('audio',sound.enabled?'Sound on':'Sound off',{pressed:sound.enabled})}${button('recipe','Recipe')}</div></header>`;
}
const home = () => `<section class="hero" aria-labelledby="main-title"><div class="hero-copy">
  <p class="overline"><span class="diamond" aria-hidden="true"></span> A Belarusian kitchen</p>
  <h1 id="main-title" tabindex="-1">Draniki</h1>
  <p class="tagline">Potatoes. Patience.<br>A little bit of Belarus.</p>
  <div class="actions">${button('start','Start cooking <span aria-hidden="true">→</span>',{primary:true})}<button class="text-button" type="button" data-action="recipe">Read the recipe</button></div>
  </div><div class="hero-foot">Finely grated · Shallow-fried · Served hot</div></section>`;

function bench() {
  if(k.stage==='Welcome'||k.stage==='Table') return '';
  const [title,instruction]=copy[k.stage];
  const index=steps.indexOf(k.stage);
  const gesture=['Peel','Grate','Season'].includes(k.stage);
  return `<div class="kitchen"><ol class="steps" aria-label="Cooking stages">${steps.map((step,i)=>`<li${i===index?' aria-current="step"':''} class="${i<index?'done':''}"><span>${step}</span></li>`).join('')}</ol>
    <section class="bench">
      <figure class="worktop"><canvas id="surface" width="${width}" height="${height}" class="${gesture?'gesture':''}" role="img" aria-label="${title} on the wooden worktop"></canvas>
        ${gesture||k.stage==='Fry'?`<figcaption>${gesture?'Use the worktop or the action button.':'Select a pancake in the pan or with the buttons.'}</figcaption>`:''}</figure>
      <div class="method"><p class="overline">Step ${index+1} of ${steps.length}</p><h1 id="main-title" tabindex="-1">${title}</h1>
        <p class="instruction">${instruction}</p><div id="step-controls">${controls()}</div></div>
    </section></div>`;
}
function table() {
  return `<section class="table-shell"><div class="served">
    <figure class="worktop final-plate"><canvas id="surface" width="${width}" height="${height}" role="img" aria-label="Your three draniki served on a ceramic plate with sour cream, with black tea beside them"></canvas></figure>
    <div class="table-copy"><p class="overline">At the table</p><h1 lang="be" id="main-title" tabindex="-1">Смачна есці!</h1><p class="translation">Enjoy your meal!</p>
    <dl class="assessment">${assessment(k).map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="actions">${button('postcard','Download recipe postcard',{primary:true})}${button('restart','Cook again')}${button('recipe','View the recipe')}</div><p id="export-note" role="status"></p></div>
  </div></section>`;
}
function render(focus=false){
  app.innerHTML=header()+(k.stage==='Welcome'?home():k.stage==='Table'?table():bench());
  context=app.querySelector<HTMLCanvasElement>('#surface')?.getContext('2d',{alpha:false})??null;
  drag=null;
  document.body.dataset.stage=k.stage.toLowerCase();
  attachSurface();
  paint(performance.now());
  readouts();
  if (focus) {
    window.scrollTo(0,0);
    document.getElementById('main-title')?.focus({ preventScroll:true });
  }
}
function paint(now:number){
  if(context) drawScene(context,k,now,!reduced.matches,motion);
  dirty=false;
}
function finishChange(previous:Kitchen['stage'],action?:string,value?:string){
  if(k.stage!==previous) render(true);
  else refresh(action,value);
}
function applyWork(stroke:Stroke,units:number){
  const before=stroke.stage;
  if(k.stage!==before||units===0)return;
  const work=before==='Peel'?peel:before==='Grate'?grate:mix;
  let changed=false;
  while(units-- > 0&&k.stage===before&&work(k))changed=true;
  if(!changed)return;
  motion=performance.now();
  sound.tap(true);
  finishChange(before);
}
function attachSurface(){
  const canvas=app.querySelector<HTMLCanvasElement>('#surface');
  if(!canvas) return;
  const coordinates=(event:PointerEvent)=>{
    const rect=canvas.getBoundingClientRect();
    return [(event.clientX-rect.left)*width/rect.width,(event.clientY-rect.top)*height/rect.height] as const;
  };
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||drag||dialog.open||document.hidden) return;
    const [x,y]=coordinates(event);
    if(k.stage==='Fry'||k.stage==='Peel'){
      const places=k.stage==='Fry'?panPlaces:potatoPlaces;
      const index=places.findIndex(([cx,cy])=>((x-cx)/110)**2+((y-cy)/79)**2<=1);
      if(index<0) return;
      if(k.stage==='Fry'){ if(selectSlot(k,index))refresh(); return; }
      if(selectPotato(k,index))refresh();
    }
    const stage=k.stage;
    if(stage!=='Peel'&&stage!=='Grate'&&stage!=='Season')return;
    if(!canvas.classList.contains('gesture'))return;
    if(k.stage==='Grate'&&(x>650||y<85||y>550))return;
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,stage,x,y,remainder:0};
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId||drag.stage!==k.stage)return;
    const samples=event.getCoalescedEvents?.();
    let units=0;
    for(const sample of samples?.length?samples:[event]){
      units+=sampleStroke(drag,...coordinates(sample));
    }
    applyWork(drag,units);
  });
  const end=(event:PointerEvent)=>{if(drag?.id===event.pointerId)drag=null;};
  canvas.addEventListener('pointerup',end);
  canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('lostpointercapture',end);
}

app.addEventListener('input',event=>{
  const input=event.target as HTMLInputElement;
  if(input.id==='heat'){
    settleHeat(performance.now());
    if(!setHeat(k,Number(input.value)))return;
    const label=heatLabels[k.heat]!;
    input.setAttribute('aria-valuetext',label);
    setText('heat-setting',label);
  } else if(input.id==='moisture'){
    if(!setMoisture(k,Number(input.value)))return;
    setText('moisture-value',`${k.moisture}%`);
    setText('moisture-feedback',moistureFeedback());
  }
  dirty=true;
});

app.addEventListener('click',async event=>{
  const btn=(event.target as Element).closest<HTMLButtonElement>('button[data-action]');
  if(!btn) return;
  const action=btn.dataset.action;
  const value=btn.dataset.value;
  const previous=k.stage;
  const now=performance.now();
  settleHeat(now);
  switch(action){
    case 'start': case 'restart': k=makeKitchen('Peel');render(true);return;
    case 'recipe': drag=null;dialog.showModal();return;
    case 'postcard': downloadPostcard();return;
    case 'audio':
      await sound.toggle();
      btn.textContent=sound.enabled?'Sound on':'Sound off';
      btn.setAttribute('aria-pressed',String(sound.enabled));
      return;
    case 'potato': if(!selectPotato(k,Number(value)))return;drag=null;break;
    case 'peel': if(!peel(k))return;sound.tap(true);break;
    case 'grate': if(!grate(k))return;motion=now;sound.tap(true);break;
    case 'starch': if(!returnStarch(k))return;sound.tap(true);break;
    case 'salt': if(!addSalt(k))return;sound.tap(true);break;
    case 'stir': if(!mix(k))return;motion=now;sound.tap(true);break;
    case 'oil': if(!addOil(k))return;sound.tap(true);break;
    case 'slot': if(!selectSlot(k,Number(value)))return;break;
    case 'spoon': if(!spoon(k,k.slot,now))return;sound.tap();break;
    case 'flip': if(!turn(k,k.slot,now))return;sound.tap();break;
    case 'plate': if(!movePancake(k,k.slot,'plate'))return;sound.tap();break;
    case 'return': if(!movePancake(k,k.slot,'pan'))return;break;
    case 'replace': if(!replacePancake(k,k.slot))return;break;
    case 'serve': if(!serve(k))return;break;
    case 'cream': case 'dill': case 'tea':
      if(!garnish(k,action))return;
      if(action==='tea')sound.tap(true);
      break;
    case 'table': if(!finish(k))return;break;
    default: return;
  }
  finishChange(previous,action,value);
});

function documentRecipe(){
  dialog.innerHTML=`<article class="recipe-page">
    <form method="dialog"><button class="close" value="close" aria-label="Close recipe">×</button></form>
    <p class="overline">The recipe</p><h2 id="recipe-title">Draniki</h2>
    <p>${recipeIntro}</p><p class="recipe-meta">${yieldText}</p>
    <div class="recipe-columns"><section><h3>Ingredients</h3><ul>${ingredients.map(i=>`<li>${i}</li>`).join('')}</ul></section>
    <section><h3>Method</h3><ol>${directions.map(d=>`<li>${d}</li>`).join('')}</ol></section></div>
    <p class="recipe-sources">${recipeSources.map(([text,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`).join('')}</p>
  </article>`;
}
function downloadPostcard(){
  if(k.stage!=='Table') return;
  const canvas=Object.assign(document.createElement('canvas'),{width:1800,height:2400});
  const c=canvas.getContext('2d')!;
  c.fillStyle='#f6ead3';c.fillRect(0,0,1800,2400);
  c.strokeStyle='#a53730';c.lineWidth=3;c.strokeRect(54,56,1692,2288);
  c.fillStyle='#2e231b';c.font='124px Georgia';c.fillText('Draniki',111,229);
  stitching(c,117,107,34,4.7);
  c.fillStyle='#5e4639';c.font='29px system-ui';c.fillText(yieldText,117,291);
  c.save();c.translate(110,329);c.scale(1580/width,1580/width);drawScene(c,k,0,false);c.restore();
  function write(text:string,x:number,y:number,max:number,size=32,leading=43){
    c.fillStyle='#382a20';c.font=`${size}px Georgia`;
    let line='';
    for(const word of text.split(' ')){
      const next=line?line+' '+word:word;
      if(line&&c.measureText(next).width>max){c.fillText(line,x,y); y+=leading;line=word;}
      else line=next;
    }
    c.fillText(line,x,y);
    return y+leading;
  }
  write(recipeIntro,115,1433,1570,32,40);
  c.fillStyle='#853d33';c.font='47px Georgia';c.fillText('Ingredients',115,1580);c.fillText('Method',645,1580);
  let y=1640;
  for(const item of ingredients)y=write(item,115,y,480)+16;
  y=1640;
  for(const [i,step] of directions.entries())y=write(`${i+1}. ${step}`,645,y,1032,32,39)+11;
  stitching(c,117,2223,34,4.7);
  c.font='italic 53px Georgia';c.fillStyle='#883931';c.fillText('Смачна есці!',116,2300);
  c.font='26px system-ui';c.fillStyle='#6b5142';c.fillText('Belarusian draniki · Adapted from St. Elisabeth Convent, Minsk',640,2297);
  canvas.toBlob(blob=>{
    if(!blob){setText('export-note','The postcard could not be exported. Please try again.');return;}
    const url=URL.createObjectURL(blob);
    const a=Object.assign(document.createElement('a'),{href:url,download:'draniki-recipe-postcard.png'});
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),20000);
    setText('export-note','Recipe postcard ready.');
  },'image/png');
}

let previousTime=performance.now(), lastPaint=previousTime, lastRead=previousTime;
function settleHeat(now:number){
  // A queued animation timestamp can precede a more recent input event.
  if(now<=previousTime)return;
  const elapsed=(now-previousTime)/1000;
  previousTime=now;
  if(!document.hidden&&!dialog.open)advanceHeat(k,elapsed);
}
function tick(now:number){
  settleHeat(now);
  if(!document.hidden&&!dialog.open){
    const live=k.stage==='Heat'||k.stage==='Fry';
    const animate=live||k.stage==='Table'||(k.stage==='Serve'&&k.tea);
    if(dirty||(animate&&now-lastPaint>47)){paint(now);lastPaint=now;}
    if(now-lastRead>140){
      if(live) readouts();
      sound.level(k.stage==='Fry' ? clamp((k.temperature-108)/70) * k.pancakes.filter(p=>p?.where==='pan').length/3 : 0);
      lastRead=now;
    }
  } else {sound.level(0);}
  requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange',()=>{drag=null;previousTime=performance.now();if(document.hidden)sound.level(0);});
dialog.addEventListener('close',()=>{previousTime=performance.now();dirty=true;});
documentRecipe();
render();
void assetsReady.then(()=>{dirty=true;});
requestAnimationFrame(tick);
