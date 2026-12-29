// Playwright Core and CHROME_PATH. EVIDENCE optionally retains full viewport frames.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const out=process.env.EVIDENCE;
if(out) fs.mkdirSync(out,{recursive:true});
const base=(process.env.BASE||"http://127.0.0.1:5173/")+"?dev=arena&tactic=";

async function check(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(()=>{
    localStorage.setItem("bloodzone.exhibition","untouched");
    window.saved=JSON.stringify(localStorage);
    window.cues=[];
    window.voices=0;
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.length===Math.round(.245*22050)){
        window.cues.push(performance.now());
        window.voices++;
        this.addEventListener("ended",()=>window.voices--);
      }
      return start.apply(this,args);
    };
  });
  const ready=async id=>{
    await p.goto(base+id);
    await p.locator(".pixi-host[data-renderer=ready]").waitFor();
    await p.waitForTimeout(750);
  };
  const cueCount=()=>p.evaluate(()=>window.cues.length);
  const wait=ms=>p.waitForTimeout(ms);
  const shot=async id=>{if(out)await p.screenshot({path:out+"/"+width+"-"+id+".png"})};
  const button=name=>p.getByRole("button",{name,exact:true});
  const advance=async()=>{
    await button("Advance turn").evaluate(el=>el.click());
    await p.waitForFunction(()=>document.querySelector(".arena-review").scrollTop<2);
  };
  const owner=async home=>assert.match(await p.locator(".lab-turn").innerText(),home?/your turn/i:/opponent.s turn/i);
  await ready("ranks");
  await button("Identical colours").click();
  await p.locator(".pixi-host[data-renderer=ready]").waitFor();
  await button("View arena").click();
  await wait(600);
  await shot("settled");
  assert.equal(await cueCount(),0);
  for(const home of [false,true]){
    const id=home?"home":"away";
    const start=await p.evaluate(()=>performance.now());
    await advance();
    await owner(home);
    const gauge=p.locator((home?".lab-turn":".lab-rival")+" .lab-actions");
    const count=await gauge.getAttribute("aria-label");
    const until=async ms=>wait(Math.max(0,ms+start-await p.evaluate(()=>performance.now())));
    await until(280);
    await shot(id+"-rail");
    await until(510);
    await shot(id+"-acquire");
    await until(820);
    await shot(id+"-rest");
    assert.equal(await gauge.getAttribute("aria-label"),count);
    assert.equal(await gauge.evaluate(el=>el.style.filter),"");
    assert.equal(await cueCount(),home?2:1);
    console.log(width,id,count,"cue ms from request",Math.round(await p.evaluate(()=>window.cues.at(-1))-start));
  }
  assert.equal(await p.evaluate(()=>window.voices),0);
  if(width===390){
    await p.setViewportSize({width:320,height:568});
    await wait(360);
    await p.setViewportSize({width,height});
    await wait(360);
    assert.equal(await cueCount(),2);
    await button("Mute").click();
    await advance();
    await wait(770);
    assert.equal(await cueCount(),2);
    await button("Unmute").click();
    await p.emulateMedia({reducedMotion:"reduce"});
    await advance();
    await wait(470);
    assert.equal(await cueCount(),3);
    assert.equal(await p.locator(".lab-turn .lab-actions").evaluate(el=>el.style.filter),"");
    await shot("reduced");
    await p.emulateMedia({reducedMotion:"no-preference"});
    await advance();
    await p.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(300);
    await p.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(400);
    assert.equal(await cueCount(),3);
    await ready("restored");
    await owner(false);
    assert.equal(await cueCount(),0);
    await p.touchscreen.tap(195,140);
    await advance();
    await p.locator(".pixi-access button").filter({hasText:/^C5,/}).evaluate(el=>el.click());
    await wait(780);
    assert.match(await p.locator(".pixi-host .sr-only").innerText(),/move/i);
    await shot("early");
    await ready("kickoff");
    await button("Advance turn").click();
    await wait(800);
    await owner(true);
    assert.equal(await cueCount(),1);
    await shot("opening");
    for(let i=0;i<10;i++){
      await advance();
      await wait(290);
    }
    await wait(800);
    assert.equal(await cueCount(),11);
    assert.equal(await p.evaluate(()=>window.voices),0);
  }
  assert.equal(await p.locator(".pixi-host>canvas").count(),1);
  assert(await p.evaluate(()=>JSON.stringify(localStorage)===window.saved));
  assert.deepEqual(errors,[]);
  await p.close();
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async b=>{
  try{for(const size of [[390,844],[320,568],[360,800],[430,932],[1366,900]])await check(b,...size)}
  finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
