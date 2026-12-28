// Requires Playwright Core, CHROME_PATH and a local Vite server or BASE URL.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const evidence=process.env.EVIDENCE;
if(evidence) fs.mkdirSync(evidence,{recursive:true});

async function check(browser,width,height,desktop=false){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:!desktop,hasTouch:!desktop});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400 && r.url().includes("/assets/"))errors.push(r.url());});
  await page.addInitScript(()=>{
    for(const key of ["bloodzone.draft-series","bloodzone.exhibition","bloodzone.dev.progression.draft-series"])
      localStorage.setItem(key,"protected");
    window.saved=JSON.stringify(localStorage);
  });
  const url=(process.env.BASE||"http://127.0.0.1:5173/")+"?dev=arena";
  await page.goto(url);
  const stage=page.locator(".arena-proof[data-ready=true]");
  const select=page.locator("aside select");
  async function proof(id,count,score){
    await stage.waitFor({timeout:20000});
    await page.locator("aside > button").click();
    await page.waitForTimeout(300);
    if(evidence) await page.screenshot({path:evidence+"/"+width+"-"+id+".png"});
    assert.equal(await stage.locator(".lab-count").textContent(),score);
    assert.equal(await stage.locator("[data-hand-index]").count(),count);
    assert.equal(await stage.locator(".lab-mark canvas").count(),2);
    const data=await stage.evaluate(root=>{
      const box=s=>root.querySelector(s).getBoundingClientRect();
      const pit=box(".lab-pit canvas"),dock=box(".lab-turn"),screen=root.getBoundingClientRect();
      return {width:screen.width,depth:pit.height,aligned:Math.abs(pit.width-screen.width)<1 && Math.abs(pit.bottom-dock.top)<1,
        controls:[...root.querySelectorAll(".lab-turn button")].every(b=>b.getBoundingClientRect().height>=44),
        names:[...root.querySelectorAll(".lab-identity div")].every(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1),
        hand:[...root.querySelectorAll(".draft-hand button")].every(n=>{
          const b=n.getBoundingClientRect();
          return b.top>=dock.bottom-1 && b.bottom<=screen.bottom+1 && b.left>=screen.left && b.right<=screen.right;
        }), images:[...root.querySelectorAll("img")].every(i=>i.complete&&i.naturalWidth>0)};
    });
    console.log(width,id,data);
    for(const key of ["aligned","controls","names","hand","images"]) assert(data[key],key);
    assert(data.depth>=data.width*.74);
  }
  await proof("match",5,"4 – 3");
  await select.first().selectOption("1");
  await proof("full",10,"0 – 0");
  await page.locator('[data-hand-index="5"]').press("Enter");
  await page.locator(".draft-peek").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".draft-peek").waitFor({state:"detached"});
  if (!desktop) {
    const session=await page.context().newCDPSession(page);
    const point=async (type,x)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:x?[{x,y:height-width*.16}]:[]});
    await point("touchStart",width*.31);
    const held=page.locator(".draft-peek-held img");
    await held.waitFor({timeout:2500});
    const first=await page.locator(".draft-hand [aria-pressed=true]").getAttribute("data-hand-index",{timeout:2500});
    await point("touchMove",width*.71);
    await page.waitForFunction(index=>{const n=document.querySelector(".draft-hand [aria-pressed=true]");return n && n.dataset.handIndex!==index},first,{timeout:3000});
    await held.waitFor();
    await point("touchEnd");
    await held.waitFor({state:"hidden"});
    await session.detach();
  }
  await select.first().selectOption("2");
  await page.getByText("Long names",{exact:true}).click();
  await proof("long",8,"2 – 0");
  await select.first().selectOption("3");
  await page.getByText("Similar colours",{exact:true}).click();
  await proof("dense",1,"9 – 9");
  await page.getByText("Complex logos",{exact:true}).click();
  await stage.waitFor();
  assert.equal(await stage.locator(".lab-club").first().textContent(),"Heavy Industry");
  await select.nth(2).selectOption("5");
  await stage.waitFor();
  assert.deepEqual(await stage.locator(".lab-club").allTextContents(),["Heavy Industry","Heavy Industry"]);
  await select.first().selectOption("4");
  await stage.waitFor();
  assert.equal(await stage.locator(".lab-turn .primary").textContent(),"Confirm");
  assert(await page.evaluate(()=>window.saved===JSON.stringify(localStorage)));
  assert.deepEqual(errors,[]);
  await page.close();
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser=>{
  try { for(const size of [[320,568],[360,800],[390,844],[430,932],[1366,900,true]]) await check(browser,...size); }
  finally {await browser.close();}
}).catch(error=>{console.error(error);process.exitCode=1});
