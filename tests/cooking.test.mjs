import assert from 'node:assert/strict';
import test from 'node:test';
import * as model from '../src/cooking.ts';
import { directions, ingredients, yieldText } from '../src/recipe.ts';

const { addOil, addSalt, advanceHeat, allPlated, assessment, finish, garnish, grate, makeKitchen, mix,
  movePancake, peel, replacePancake, returnStarch, selectPotato, selectSlot, serve, setHeat, setMoisture, spoon, turn }=model;

function reject(k, action) {
  const snapshot=structuredClone(k);
  assert.notEqual(action(),true);
  assert.deepEqual(k,snapshot);
}
function repeat(count,action) {
  for(let i=0;i<count;i++) assert.equal(action(),true);
}
function prepare(moisture=55) {
  const k=makeKitchen('Peel');
  repeat(21,()=>peel(k));
  repeat(19,()=>grate(k));
  assert.equal(setMoisture(k,moisture),true);
  assert.equal(returnStarch(k),true);
  assert.equal(addSalt(k),true);
  repeat(6,()=>mix(k));
  assert.equal(k.stage,'Heat');
  return k;
}
function makeBatch(k, now=0) {
  assert.equal(addOil(k),true);
  for(let slot=0;slot<3;slot++) assert.equal(spoon(k,k.slot,now),true);
  assert.equal(k.stage,'Fry');
}
function plateBatch(k) {
  for(let slot=0;slot<3;slot++) assert.equal(movePancake(k,slot,'plate'),true);
  assert.equal(allPlated(k),true);
}

test('the kitchen starts empty, with three potatoes and slots and no added ingredients',()=>{
  const initial=makeKitchen();
  assert.deepEqual(initial,{
    stage:'Welcome',peeled:[0,0,0],potato:0,onion:0,grated:0,moisture:92,starch:false,salt:false,
    stirs:0,heat:0,temperature:22,oil:false,slot:0,pancakes:[null,null,null],cream:false,dill:false,tea:false,
  });
  assert.equal(makeKitchen('Peel').stage,'Peel');
  assert.deepEqual(makeKitchen('Fry'),initial);
  const next=makeKitchen('Peel');peel(next);
  assert.deepEqual(initial.peeled,[0,0,0]);
});

test('out-of-order preparation actions leave the kitchen unchanged',()=>{
  const welcome=makeKitchen();
  for(const action of [peel,grate,returnStarch,addSalt,mix,addOil,serve,finish]) reject(welcome,()=>action(welcome));
  const k=makeKitchen('Peel');
  reject(k,()=>grate(k));
  reject(k,()=>setMoisture(k,55));
  reject(k,()=>setHeat(k,2));
  repeat(21,()=>peel(k));repeat(19,()=>grate(k));
  assert.equal(k.stage,'Drain');
  reject(k,()=>mix(k));
  for(const bad of [19,93,NaN,Infinity,55.25]) reject(k,()=>setMoisture(k,bad));
  assert.equal(returnStarch(k),true);
  reject(k,()=>returnStarch(k));
  reject(k,()=>mix(k));
  assert.equal(addSalt(k),true);
  reject(k,()=>addSalt(k));
});

test('peeling, grating and mixing stop exactly at the authored counts',()=>{
  const k=makeKitchen('Peel');
  assert.deepEqual([model.peelStrokes,model.onionStrokes,model.grateStrokes,model.stirCount],[7,5,14,6]);
  assert.equal(selectPotato(k,2),true);
  repeat(7,()=>peel(k));
  assert.equal(k.potato,0);
  assert.equal(selectPotato(k,2),true);
  reject(k,()=>peel(k));
  for(const slot of [-1,3,1.5,NaN,Infinity]) reject(k,()=>selectPotato(k,slot));
  assert.equal(selectPotato(k,0),true);
  repeat(14,()=>peel(k));
  assert.deepEqual(k.peeled,[7,7,7]);
  assert.equal(k.stage,'Grate');
  reject(k,()=>peel(k));
  repeat(5,()=>grate(k));
  assert.deepEqual([k.onion,k.grated],[5,0]);
  repeat(14,()=>grate(k));
  assert.equal(k.stage,'Drain');
  reject(k,()=>grate(k));
  returnStarch(k);addSalt(k);
  repeat(6,()=>mix(k));
  assert.equal(k.stage,'Heat');
  reject(k,()=>mix(k));
});

test('spooning requires the pan stage, oil, an empty integer slot and a valid timestamp',()=>{
  const early=makeKitchen('Peel');early.oil=true;
  reject(early,()=>spoon(early,0,0));
  const k=prepare();
  reject(k,()=>spoon(k,0,0));
  assert.equal(addOil(k),true);
  reject(k,()=>addOil(k));
  for(const slot of [-1,3,100,1.5,NaN,Infinity,'0']) reject(k,()=>spoon(k,slot,0));
  for(const time of [-1,NaN,Infinity,-Infinity]) reject(k,()=>spoon(k,0,time));
  assert.equal(spoon(k,0,0),true);
  reject(k,()=>spoon(k,0,1));
  assert.equal(k.slot,1);
  assert.equal(k.pancakes.length,3);
  assert.equal(movePancake(k,0,'plate'),true);
  reject(k,()=>spoon(k,0,2));
});

test('flips can be premature or repeated while in the pan and cannot act on plated pancakes',()=>{
  const k=prepare();
  makeBatch(k,100);
  assert.equal(turn(k,0,100),true);
  assert.deepEqual(k.pancakes[0],{browning:[0,0],down:1,where:'pan',flipped:true,turnAt:100});
  assert.equal(turn(k,0,101),true);
  assert.equal(k.pancakes[0].down,0);
  for(const when of [100,-1,NaN,Infinity]) reject(k,()=>turn(k,0,when));
  for(const slot of [-1,3,1.25,NaN,Infinity]) {
    reject(k,()=>turn(k,slot,103));
    reject(k,()=>selectSlot(k,slot));
    reject(k,()=>movePancake(k,slot,'plate'));
    reject(k,()=>replacePancake(k,slot));
  }
  assert.equal(movePancake(k,0,'plate'),true);
  reject(k,()=>movePancake(k,0,'plate'));
  reject(k,()=>turn(k,0,105));
  assert.equal(movePancake(k,0,'pan'),true);
  reject(k,()=>replacePancake(k,0));
  assert.equal(turn(k,0,105),true);
  assert.equal(movePancake(k,0,'plate'),true);
  assert.equal(replacePancake(k,0),true);
  reject(k,()=>replacePancake(k,0));
});

test('heating rejects invalid or inactive time and stays close across frame sizes',()=>{
  const early=makeKitchen('Peel');
  reject(early,()=>advanceHeat(early,30));
  const k=prepare();
  for(const bad of [-1,NaN,Infinity,4,1.5]) reject(k,()=>setHeat(k,bad));
  setHeat(k,2);makeBatch(k);
  for(const dt of [-1,NaN,Infinity,-Infinity,0]) reject(k,()=>advanceHeat(k,dt));
  const fine=structuredClone(k);
  advanceHeat(k,37);
  for(let frame=0;frame<1480;frame++) advanceHeat(fine,1/40);
  assert.ok(Math.abs(k.temperature-fine.temperature)<1e-8);
  assert.ok(Math.abs(k.pancakes[0].browning[0]-fine.pancakes[0].browning[0])<.001);
  assert.equal(k.pancakes[0].browning[1],0);
  movePancake(k,0,'plate');
  const plated=structuredClone(k.pancakes[0]);
  advanceHeat(k,5);
  assert.deepEqual(k.pancakes[0],plated);
});

test('a complete golden journey can be served once and scored consistently',()=>{
  const k=prepare();
  setHeat(k,2);advanceHeat(k,14.5);makeBatch(k,14500);
  advanceHeat(k,37.3);
  for(let slot=0;slot<3;slot++){
    assert.equal(model.colour(k.pancakes[slot].browning[0]),'Golden');
    assert.equal(turn(k,slot,51800),true);
  }
  advanceHeat(k,36.6);
  reject(k,()=>serve(k));
  plateBatch(k);
  assert.equal(serve(k),true);
  assert.equal(k.stage,'Serve');assert.equal(k.heat,0);
  reject(k,()=>finish(k));
  assert.equal(garnish(k,'cream'),true);
  reject(k,()=>garnish(k,'cream'));
  assert.equal(garnish(k,'dill'),true);
  assert.equal(garnish(k,'dill'),true);
  assert.equal(k.dill,false);
  assert.equal(garnish(k,'tea'),true);
  const score=assessment(k);
  assert.match(score[0][1],/^Golden on both sides/);
  assert.match(score[1][1],/^Thin, crisp edges/);
  assert.equal(finish(k),true);assert.equal(k.stage,'Table');
  assert.deepEqual(assessment(k),score);
  for(const action of [()=>finish(k),()=>serve(k),()=>advanceHeat(k,100),()=>garnish(k,'dill'),
    ()=>movePancake(k,0,'pan'),()=>replacePancake(k,0),()=>turn(k,0,100000),()=>spoon(k,0,100000)]) reject(k,action);
});

test('cold spooning, early plating, poor drainage, burning and replacement remain playable',()=>{
  const pale=prepare(85);
  makeBatch(pale);advanceHeat(pale,60);
  assert.deepEqual(pale.pancakes[0].browning,[0,0]);
  plateBatch(pale);serve(pale);
  assert.match(assessment(pale)[0][1],/^Some sides stayed pale/);
  assert.match(assessment(pale)[2][1],/^The mixture was wet/);
  const dark=prepare(25);
  setHeat(dark,3);advanceHeat(dark,14.5);makeBatch(dark);
  advanceHeat(dark,85);
  assert.equal(dark.pancakes[0].browning[0],2.2);
  assert.match(assessment(dark)[0][1],/^Some sides browned deeply/);
  assert.match(assessment(dark)[2][1],/^The mixture was dry/);
  movePancake(dark,0,'plate');assert.equal(replacePancake(dark,0),true);
  setHeat(dark,0);assert.equal(spoon(dark,0,90_000),true);
  assert.deepEqual(dark.pancakes[0].browning,[0,0]);
});

test('a bounded mix of cooking actions preserves stage order, dense slots and bounded counters',()=>{
  const k=makeKitchen('Peel');
  const stages=['Welcome',...model.steps,'Table'];
  const actions=[
    ()=>turn(k,0,12),()=>peel(k),()=>grate(k),()=>setMoisture(k,64),()=>returnStarch(k),()=>addSalt(k),
    ()=>mix(k),()=>setHeat(k,2),()=>addOil(k),()=>spoon(k,9,0),()=>spoon(k,k.slot,0),
    ()=>movePancake(k,0,'plate'),()=>movePancake(k,1,'plate'),()=>movePancake(k,2,'plate'),
    ()=>serve(k),()=>garnish(k,'cream'),()=>garnish(k,'tea'),()=>finish(k),
  ];
  for(let i=0;i<64;i++) {
    for(const action of actions) {
      const stage=k.stage,before=structuredClone(k);
      if(action()===false)assert.deepEqual(k,before);
      assert.ok(stages.indexOf(k.stage)>=stages.indexOf(stage));
      assert.ok(k.peeled.every(amount=>amount>=0&&amount<=7));
      assert.ok(k.onion<=5&&k.grated<=14&&k.stirs<=6);
      assert.deepEqual(Object.keys(k.pancakes),['0','1','2']);
    }
  }
  assert.equal(k.stage,'Table');
});

test('the recipe quantities, yield and timing stay at the authored values',()=>{
  assert.deepEqual(ingredients,['500 g / 1.1 lb starchy potatoes','1 small yellow onion (about 70 g)',
    '½ tsp fine salt, or to taste','3–4 tbsp neutral vegetable oil, as needed','Sour cream and fresh dill to serve']);
  assert.equal(yieldText,'About 10–12 small pancakes · 30–40 minutes');
  assert.match(directions[1],/Drain loose liquid for 2–3 minutes/);
  assert.match(directions[3],/3–4 minutes per side/);
  assert.deepEqual(model.targetHeat,[22,126,177,229]);
});

test('stroke units retain remainders across delivery and respect the grater axis', async () => {
  const { sampleStroke } = await import('../src/gesture.ts');
  for (const stage of ['Peel','Grate','Season']) {
    const initial = {id:1,stage,x:0,y:0,remainder:0};
    const one = {...initial};
    assert.equal(sampleStroke(one,0,175),4);
    const partition = {...initial};
    assert.equal([20.5, 43, 99.25, 173, 175].reduce((sum,y)=>sum+sampleStroke(partition,0,y),0),4);
    assert.deepEqual(one,partition);
    assert.equal(sampleStroke(partition,0,132),1);
    assert.equal(sampleStroke(partition,Infinity,132),0);
    assert.equal(sampleStroke(partition,86,132),stage==='Grate'?0:2);
  }
});

test('long, warming and cooling intervals preserve browning and temperature across partitions',()=>{
  for(const [heat,start,duration] of [[2,22,32],[0,229,24],[1,22,600],[3,22,600]]) {
    const coarse=prepare(83);
    setHeat(coarse,heat);
    makeBatch(coarse);
    coarse.temperature=start;
    turn(coarse,1,0);
    movePancake(coarse,2,'plate');
    const fine=structuredClone(coarse);
    advanceHeat(coarse,duration);
    for(let i=0;i<duration*16;i++)advanceHeat(fine,1/16);
    assert.ok(Math.abs(coarse.temperature-fine.temperature)<1e-8);
    for(let i=0;i<3;i++)for(let side=0;side<2;side++)
      assert.ok(Math.abs(coarse.pancakes[i].browning[side]-fine.pancakes[i].browning[side])<1e-7);
    assert.equal(coarse.pancakes[0].browning[0],coarse.pancakes[1].browning[1]);
    assert.deepEqual(coarse.pancakes[2].browning,[0,0]);
  }
});
