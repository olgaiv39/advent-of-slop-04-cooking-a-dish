const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
 const cases=[];
 try{
  for(const mobile of [false,true]){
   for(const pattern of ['single','partitioned','foreign','overwrite','lost','visibility','coalesced']){
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
      hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(process.argv[2]||process.env.PLAY_URL);
    const start=page.locator('[data-action=start]');
    if(mobile)await start.tap();else await start.click();
    const progress=await page.locator('#surface').evaluate((canvas,pattern)=>{
     // Native PointerEvents with controlled delivery exercise the same DOM listeners.
     canvas.setPointerCapture=()=>{};
     const rect=canvas.getBoundingClientRect();
     const event=(type,id,x)=>new PointerEvent(type,{bubbles:true,pointerId:id,
      pointerType:'touch',clientX:rect.left+x/960*rect.width,clientY:rect.top+300/640*rect.height});
     const send=(type,id,x)=>canvas.dispatchEvent(event(type,id,x));
     send('pointerdown',1,300);
     if(pattern==='foreign'){send('pointerup',2,300);send('pointercancel',2,300);send('lostpointercapture',2,300);}
     if(pattern==='overwrite')send('pointerdown',2,300);
     if(pattern==='lost')send('lostpointercapture',1,300);
     if(pattern==='visibility')document.dispatchEvent(new Event('visibilitychange'));
     if(pattern==='partitioned')for(const x of [342,388,431,475])send('pointermove',1,x);
     else if(pattern==='coalesced'){
       const combined=event('pointermove',1,300);
       Object.defineProperty(combined,'getCoalescedEvents',{value:()=>[event('pointermove',1,390),event('pointermove',1,300)]});
       canvas.dispatchEvent(combined);
     }else send('pointermove',1,475);
     send('pointerup',1,475);
     return document.querySelector('progress').value;
    },pattern);
    assert.deepEqual(errors,[]);
    cases.push({mobile,pattern,progress,expected:{lost:0,visibility:0}[pattern]??4});
    await page.close();
   }
  }
 }finally{await browser.close();}
 console.log(JSON.stringify(cases,null,2));
 for(const {mobile,pattern,progress,expected} of cases)assert.equal(progress,expected,`${mobile?'touch':'desktop'} ${pattern}`);
})().catch(error=>{console.error(error);process.exitCode=1;});
