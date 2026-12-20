const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

const site = process.env.PLAY_URL || 'http://127.0.0.1:4173/advent-of-slop-04-cooking-a-dish/';
const capture = process.env.CAPTURE === '1';

function pngSize(data) {
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  return [data.readUInt32BE(16),data.readUInt32BE(20)];
}
const action = (page, name, value) => page.locator(`[data-action=${name}]${value === undefined ? '' : `[data-value="${value}"]`}`);

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
  const errors = [];
  if(capture)await fs.mkdir('qa-output',{recursive:true});
  async function setup(options){
    const page = await browser.newPage({...options,reducedMotion:'reduce'});
    page.setDefaultTimeout(7500);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(`${message.text()} ${message.location().url}`);});
    page.on('response',response=>{if(response.url().startsWith(site)&&response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
    await page.clock.install();
    await page.goto(site,{waitUntil:'networkidle'});
    await page.getByRole('heading',{name:/Draniki/i}).waitFor();
    return page;
  }
  async function photo(page,name) {
    if(!capture)return;
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:`qa-output/${name}.jpg`,quality:85,fullPage:true});
  }
  async function heading(page,name){await page.getByRole('heading',{name,exact:true}).waitFor();}
  async function noOverflow(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  async function range(page,id,value){
    await page.locator('#'+id).evaluate((element,value)=>{
      element.value=String(value);
      element.dispatchEvent(new Event('input',{bubbles:true}));
    },value);
  }
  async function prepare(page,mobile){
    await action(page,'start').click();
    await heading(page,'Peel the potatoes');
    await noOverflow(page);
    if(!mobile){
      await photo(page,'preparation');
      const surface=page.locator('#surface');
      const rect=await surface.boundingBox();
      const x=rect.x+rect.width*300/960,y=rect.y+rect.height*300/640;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+rect.width*.10,y+rect.height*.02,{steps:5});
      await page.mouse.up();
      assert(Number(await page.locator('progress').getAttribute('value'))>0);
      await action(page,'peel').focus();
      await page.keyboard.press('Enter');
    }
    for(let i=0;i<21 && await action(page,'peel').count();i++){
      if(mobile)await action(page,'peel').tap();else await action(page,'peel').click();
    }
    await heading(page,'Grate finely');
    for(let i=0;i<19;i++)await action(page,'grate').click();
    await heading(page,'Save the starch');
    await range(page,'moisture',mobile?85:55);
    await page.getByText(mobile?'Loose liquid still pools around the potato.':'Damp shreds hold together in a spoon.',{exact:true}).waitFor();
    await action(page,'starch').click();
    await heading(page,'Salt and mix');
    await action(page,'salt').click();
    for(let i=0;i<6;i++)await action(page,'stir').click();
    await heading(page,'Warm the skillet');
    await range(page,'heat',mobile?3:2);
    await action(page,'oil').click();
    await page.clock.fastForward(14500);
    await action(page,'spoon').click();
    await heading(page,'Fry both sides');
    await noOverflow(page);
  }
  async function finish(page,addDill){
    await action(page,'serve').click();
    await heading(page,'Set the table');
    await action(page,'cream').click();
    if(addDill)await action(page,'dill').click();
    await action(page,'tea').click();
    await action(page,'table').click();
    await heading(page,'Смачна есці!');
    await noOverflow(page);
  }

  try {
    const desktop = await setup({viewport:{width:1440,height:900}});
    assert.equal(await desktop.locator('advent-badge').getAttribute('day'),'4');
    assert.equal(await desktop.locator('advent-badge').getAttribute('name'),'Cooking a dish');
    await desktop.getByRole('button',{name:'Share',exact:true}).click();
    await desktop.getByRole('link',{name:/LinkedIn/}).waitFor();
    await desktop.keyboard.press('Escape');
    await action(desktop,'audio').click();
    await desktop.getByRole('button',{name:'Sound on'}).waitFor();
    await action(desktop,'audio').click();
    await desktop.getByRole('button',{name:'Sound off'}).waitFor();
    await action(desktop,'recipe').first().click();
    await desktop.getByRole('dialog',{name:/Draniki/}).waitFor();
    await desktop.getByText('500 g / 1.1 lb starchy potatoes',{exact:true}).waitFor();
    await desktop.getByRole('button',{name:'Close recipe'}).click();
    await photo(desktop,'desktop');
    await prepare(desktop,false);
    await action(desktop,'spoon').click();
    await action(desktop,'spoon').click();
    await desktop.clock.fastForward(37300);
    await desktop.getByText('Pan side · Golden',{exact:true}).first().waitFor();
    for(let i=0;i<3;i++){await action(desktop,'slot',i).click();await action(desktop,'flip').click();}
    await desktop.clock.fastForward(36600);
    for(let i=0;i<3;i++)assert.equal(await desktop.locator('#piece-'+i).textContent(),'Pan side · Golden');
    await photo(desktop,'frying');
    for(let i=0;i<3;i++){await action(desktop,'slot',i).click();await action(desktop,'plate').click();}
    await finish(desktop,true);
    await desktop.getByText('Golden on both sides, with deeper colour at the edges.',{exact:true}).waitFor();
    await photo(desktop,'served');
    const [download]=await Promise.all([desktop.waitForEvent('download'),action(desktop,'postcard').click()]);
    assert.equal(download.suggestedFilename(),'draniki-recipe-postcard.png');
    const data=await fs.readFile(await download.path());
    assert.deepEqual(pngSize(data),[1800,2400]);
    const snapshot=await desktop.evaluate(async ({source,capture})=>{
      const bitmap=await createImageBitmap(await(await fetch(source)).blob());
      const dimensions=[bitmap.width,bitmap.height];
      if(!capture) return {dimensions};
      const canvas=Object.assign(document.createElement('canvas'),{width:720,height:960});
      canvas.getContext('2d').drawImage(bitmap,0,0,720,960);
      return {dimensions,review:canvas.toDataURL('image/jpeg',.84).split(',')[1]};
    },{source:'data:image/png;base64,'+data.toString('base64'),capture});
    assert.deepEqual(snapshot.dimensions,[1800,2400]);
    if(capture){
      await fs.writeFile('qa-output/postcard.png',data);
      await fs.writeFile('qa-output/postcard-review.jpg',Buffer.from(snapshot.review,'base64'));
    }
    await desktop.getByRole('button',{name:'Cook again'}).click();
    await heading(desktop,'Peel the potatoes');
    assert.equal(await desktop.locator('progress').getAttribute('value'),'0');

    const mobile=await setup({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await noOverflow(mobile);
    await photo(mobile,'mobile');
    await prepare(mobile,true);
    // Burn the first pancake, then recover by replacing it.
    await mobile.clock.fastForward(85000);
    assert.equal(await mobile.locator('#piece-0').textContent(),'Pan side · Dark');
    await action(mobile,'slot',0).tap();
    await action(mobile,'plate').tap();
    await mobile.getByText('A dark edge. You can make a replacement.',{exact:true}).waitFor();
    await action(mobile,'replace').tap();
    assert.equal(await mobile.locator('#piece-0').textContent(),'Empty spot');
    await range(mobile,'heat',0);
    for(let i=0;i<3;i++)await action(mobile,'spoon').tap();
    await action(mobile,'slot',0).tap();
    await action(mobile,'plate').tap();
    await action(mobile,'return').tap();
    await action(mobile,'flip').tap();
    await action(mobile,'plate').tap();
    for(let i=1;i<3;i++){await action(mobile,'slot',i).tap();await action(mobile,'plate').tap();}
    await finish(mobile,false);
    await mobile.getByText(/Some sides stayed pale/).waitFor();
    await mobile.getByText(/mixture was wet/).waitFor();
    await photo(mobile,'mobile-served');

    const preview=await setup({viewport:{width:1200,height:630}});
    assert.match(await preview.locator('meta[property="og:image"]').getAttribute('content'),/github\.io\/advent-of-slop-04-cooking-a-dish\/preview\.png$/);
    if(capture) assert.deepEqual(pngSize(await preview.screenshot({path:'public/preview.png'})),[1200,630]);
    else {
      const result=await preview.request.get(new URL('preview.png',site).href);
      assert(result.ok());
      assert.deepEqual(pngSize(await result.body()),[1200,630]);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed desktop and mobile cooking, mouse gesture, keyboard, touch, independent golden and burnt sides, pale results, recoveries, restart, recipe, postcard decoding and Advent sharing.');
  } finally { await browser.close(); }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
