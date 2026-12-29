// Exercise cold and warm starts, an interrupted asset, context loss and repeated backend switches.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const base=process.env.BASE || "http://127.0.0.1:5173/";
const dir=process.env.EVIDENCE;
async function inspect(software){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:software?["--disable-webgl"]:[]});
  try{
    const p=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.setDefaultTimeout(45000);
    const cdp=await p.context().newCDPSession(p);
    const ready=p.locator(".pixi-host[data-renderer=ready]");
    const canvas=ready.locator(":scope > canvas");
    const hit=name=>p.getByRole("button",{name}).first().click();
    async function verify(){
      await ready.waitFor();
      assert.equal(await canvas.count(),1);
      assert.equal(await canvas.getAttribute("data-backend"),software?"canvas":"webgl");
      const box=await p.locator(".lab-panorama").evaluate(el=>{
        const brand=el.querySelector(".stadium-wordmark").getBoundingClientRect();
        const stage=el.querySelector("img").getBoundingClientRect();
        return [brand.width/stage.width,(brand.top-stage.top)/stage.height];
      });
      assert(Math.abs(box[0]-.258)<.001 && Math.abs(box[1]-.39)<.001);
    }
    const url=base+"?dev=1";
    await p.goto(url);
    await verify();
    await p.reload();
    await verify();
    for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(500);
      await verify();
      if(dir)await p.screenshot({path:dir+"/"+width+(software?"-canvas":"-webgl")+".png"});
    }
    await p.setViewportSize({width:800,height:390});
    await ready.waitFor({state:"hidden"});
    await p.setViewportSize({width:390,height:844});
    await verify();
    console.log("ready",software?"canvas":"webgl");
    if(!software){
      const lost=await canvas.evaluate(el=>{
        const ext=(el.getContext("webgl2")||el.getContext("webgl")).getExtension("WEBGL_lose_context");
        ext.loseContext();return !!ext;
      });
      assert(lost);
      await hit(/retry/i);
      await verify();
    }
    await p.route("**/steel2.webp",r=>r.abort());
    await p.reload();
    await p.getByRole("button",{name:/retry/i}).waitFor();
    await p.unroute("**/steel2.webp");
    await hit(/retry/i);
    await verify();
    console.log("restored");
    // Leave during fetch, then start a fresh arena without releasing a stale canvas.
    let started;
    const pending=new Promise(resolve=>{started=resolve});
    await p.route("**/steel2.webp",route=>started(route));
    await p.reload({waitUntil:"domcontentloaded"});
    const held=await Promise.race([pending,new Promise((_,reject)=>setTimeout(()=>reject(new Error("No steel request")),30000).unref())]);
    await p.goto("about:blank");
    await held.abort().catch(()=>{});
    await p.unroute("**/steel2.webp");
    await p.goto(url);
    await verify();
    await p.route("**/steel2.webp",r=>r.abort());
    await p.reload();
    await hit(/Use HTML renderer/i);
    await p.unroute("**/steel2.webp");
    for(let i=1;i<=Number(process.env.CYCLES||3);i++){
      await p.getByLabel("Use PixiJS renderer").isVisible().then(async visible=>{
        if(!visible){await hit(/game menu|^menu$/i);await hit(/match lab/i)}
      });
      const box=p.getByLabel("Use PixiJS renderer");
      await box.check();
      await verify();
      await box.uncheck();
      await ready.waitFor({state:"detached"});
      await cdp.send("HeapProfiler.collectGarbage");
      const heap=await cdp.send("Runtime.getHeapUsage");
      console.log(i,Math.round(heap.usedSize/1024),await cdp.send("Memory.getDOMCounters"));
      if(process.env.HEAP && (i===2||i===10)){
        const file=dir+"/"+i+".heapsnapshot";
        const save=e=>fs.appendFileSync(file,e.chunk);
        cdp.on("HeapProfiler.addHeapSnapshotChunk",save);
        await cdp.send("HeapProfiler.takeHeapSnapshot");
        cdp.off("HeapProfiler.addHeapSnapshotChunk",save);
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
inspect(false).then(()=>inspect(true)).catch(err=>{console.error(err);process.exitCode=1});
