// Run with Playwright Core, CHROME_PATH, optional BASE and EVIDENCE.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const dir=process.env.EVIDENCE;
if(dir) fs.mkdirSync(dir,{recursive:true});
async function run(b,width,height){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500,
    reducedMotion:width===360?"reduce":"no-preference"});
  p.setDefaultTimeout(20000);
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  await p.addInitScript(()=>{
    for(const key of ["bloodzone.draft-series","bloodzone.dev.progression.draft-series","bloodzone.exhibition"])localStorage.setItem(key,"protected");
    window.before=JSON.stringify(localStorage);
  });
  await p.goto((process.env.BASE||"http://127.0.0.1:5173/")+"?dev=arena&tactic=move");
  const ready=p.locator(".pixi-host[data-renderer=ready]");
  const wait=async id=>{
    await ready.waitFor();
    await p.waitForTimeout(420);
    assert.equal(await p.locator(".pixi-host>canvas").count(),1);
    const status=await ready.locator(".sr-only").innerText();
    console.log(width,id,status.slice(0,110));
    if(dir)await p.screenshot({path:dir+"/"+width+"-"+id+".png"});
    assert(await p.evaluate(()=>window.before===JSON.stringify(localStorage)));
    return status;
  };
  const select=async id=>{
    await p.locator("aside select").first().selectOption(id);
    await p.getByRole("button",{name:"View arena"}).click();
    return wait(id);
  };
  await wait("move");
  for(const id of ["route","attack","lock","deploy","player","footprint","readiness","dense"]){
    const status=await select(id);
    if(id==="lock")assert.match(status,/Attack D2/);
    if(id==="route"){
      assert.match(status,/Move to E2/);
      if(width===360){
        await p.waitForTimeout(600);
        const frame=await p.screenshot();
        await p.waitForTimeout(350);
        assert(frame.equals(await p.screenshot()),"Reduced motion must hold the proposed route still");
      }
      if(width===390){
        await p.setViewportSize({width:320,height:568});
        assert.match(await wait("resized"),/Move to E2/);
        await p.setViewportSize({width,height});
        assert.match(await wait("restored"),/Move to E2/);
      }
    }
  }
  await p.getByText("Identical colours",{exact:true}).click();
  await p.getByText("View arena",{exact:true}).click();
  await wait("same");
  await select("player");
  await p.locator(".lab-edit").click();
  assert.doesNotMatch(await wait("cancel"),/Card preview/);
  await p.getByText("Reset rehearsal").click();
  await wait("reset");
  await p.locator(".lab-turn .primary").click();
  await p.waitForFunction(()=>document.querySelector(".lab-count")?.textContent==="6 – 4");
  await wait("committed");
  await p.locator("aside select").first().selectOption("0");
  await p.locator(".arena-proof[data-ready=true]").waitFor();
  assert.equal(await p.locator(".pixi-host").count(),0);
  assert(await p.evaluate(()=>window.before===JSON.stringify(localStorage)));
  assert.deepEqual(errors,[]);
  await p.close();
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async b=>{
  try{for(const v of [[390,844],[320,568],[360,800],[430,932],[1366,900]])await run(b,...v)}
  finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
