// Run with local Vite, CHROME_PATH and optional J output directory. No persistent browser profile.
const {chromium} = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const mode = process.argv[2] || "after";
const root = process.env.J && process.env.J + "/" + mode;
if (root) fs.mkdirSync(root,{recursive:true});
const sizes = [[390,844],[320,568],[360,640],[430,932]];
const local = "http://127.0.0.1:5173/";
const metrics = {};
// Parallel slanted buttons can share part of their bounding boxes while their
// actual touch targets remain separate. Check both transformed edge normals.
function separated(a,b) {
  const [x,y,w,h]=a.box, [left,top,ow,oh]=b.box;
  if(x+w<=left || left+ow<=x || y+h<=top || top+oh<=y)return true;
  const dx=x+w/2-left-ow/2, dy=y+h/2-top-oh/2;
  return [...a.edges,...b.edges].some(([u,v])=>{
    const extent=button=>button.edges.reduce((sum,[i,j])=>sum+Math.abs(i*v-j*u)/2,0);
    return Math.abs(dx*v-dy*u)>=extent(a)+extent(b);
  });
}
async function capture(p,key,all=true) {
  for (const [width,height] of all ? sizes : [[p.viewportSize().width,p.viewportSize().height]]) {
    await p.setViewportSize({width,height});
    const name = width+"-"+key;
    metrics[name] = await p.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all(Array.from(document.images,i=>i.decode()));
      // Compare the same settled poster beat across builds, independent of capture speed.
      for(const a of document.getAnimations()){
        if(["transit","drift","approach","ink-cut","slam"].includes(a.animationName)){
          a.pause(); a.currentTime=1500;
        }
      }
      await new Promise(requestAnimationFrame);
      return [...document.querySelectorAll("button,.guest,.channel-title img")].map(e=>{
        const r=e.getBoundingClientRect(),s=getComputedStyle(e);
        const {a,b,c,d}=new DOMMatrix(s.transform);
        const edges=[[a*e.offsetWidth,b*e.offsetWidth],[c*e.offsetHeight,d*e.offsetHeight]];
        return {label:e.innerText||e.alt,control:e.matches(".main-menu-modes button"),slot:e.dataset.slot,box:[r.x,r.y,r.width,r.height].map(v=>+v.toFixed(1)),
          size:[e.offsetWidth,e.offsetHeight],edges,padding:s.padding,font:s.fontSize,line:s.lineHeight,
          overflow:e.scrollWidth-e.clientWidth,focus:e.matches(":focus-visible")};
      });
    });
    if(mode==="after"){
      const controls=metrics[name].filter(item=>item.control);
      const slots=key==="showcase"?["1","2","3"]:key==="showcaseGap"?["1","3"]:[];
      assert.deepEqual(controls.filter(item=>item.slot).map(item=>item.slot),slots);
      assert.equal(controls.length,4+slots.length);
      if(key==="keyboard")assert.ok(controls[0].focus);
      for(const [i,control] of controls.entries()){
        const [x,y,w,h]=control.box;
        assert.ok(x>=0 && y>=0 && x+w<=width && y+h<=height,name+" viewport");
        assert.ok(control.size.every(size=>size>=44) && control.overflow<=1,name+" label");
        for(const other of controls.slice(0,i)){
          assert.ok(separated(control,other),name+" overlap: "+control.label+" and "+other.label);
        }
      }
      // The number of franchise buttons changes the height of the menu.
      // Equal counts should keep the layout stable across guest and campaign states.
      const boxes=items=>items.filter(item=>item.control).map(item=>item.box);
      if(!slots.length)assert.deepEqual(boxes(metrics[name]),boxes(metrics[width+"-assassin"]),name+" position");
    }
    if(root) await p.screenshot({path:root+"/"+name+".png"});
    console.log(name);
  }
}
async function seed(p,id) {
  await p.evaluate(async fixture=>{
    const {buildProgressionFixture}=await import("/src/ui/playtest/progressionFixtures.ts");
    const {createDraftSeriesStorage,draftSeriesStorageKey:key}=await import("/src/ui/draft/draftSeriesStorage.ts");
    const store=createDraftSeriesStorage(()=>localStorage);
    if(store.write(buildProgressionFixture(fixture),store.read().raw).kind!=="saved")throw Error(fixture);
    window.dispatchEvent(new StorageEvent("storage",{key}));
  },id);
}
async function menu(p){
  await p.goto(local);
  await p.locator(".main-menu").waitFor();
  for(const guest of ["assassin","star","robot","oracle"]){
    await p.locator(".guest[src$='/"+guest+".webp']").waitFor({timeout:22000});
    await p.waitForTimeout(650);
    await capture(p,guest);
    assert.ok((await p.locator(".guest").getAttribute("src")).endsWith(guest+".webp"));
  }
  await p.emulateMedia({reducedMotion:"reduce"});
  await p.reload();
  const toggle=p.getByRole("switch");
  await toggle.tap();
  assert.equal(await toggle.getAttribute("aria-checked"),"false");
  await capture(p,"switch-off");
  await p.reload();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-checked"),"false");
  await p.keyboard.press("Tab");
  await capture(p,"keyboard");
  const first=p.locator(".main-menu-modes button").first();
  for(const [id,label] of [["partial","Continue Draft"],["midway","Continue Qualifying"],["qualified","Continue Registration"],["showcaseGap","Draft New Team"],["showcase","Draft New Team"]]){
    await seed(p,id);
    await first.evaluate(e=>e.blur());
    assert.equal(await first.textContent(),label);
    assert.equal(await first.isDisabled(),id==="showcase");
    await capture(p,id);
  }
}
async function run(){
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
    p.setDefaultTimeout(14000);
    if(mode==="before"||mode==="after")await menu(p);
    else await checks(p);
  } finally {
    if(root)fs.writeFileSync(root+"/metrics.json",JSON.stringify(metrics,null,2));
    await b.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});

// Exercise the actual standalone route and production destinations in this disposable context.
async function checks(p) {
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  const button=name=>p.getByRole("button",{name,exact:true});
  const tap=async name=>button(name).tap();
  const saved=()=>p.evaluate(()=>JSON.stringify(localStorage));
  const proof=()=>p.locator(".interface-proof");
  const first=p.locator(".main-menu-modes button").first();
  await p.goto(local+"?dev=interface");
  await proof().waitFor();
  assert.equal(await saved(),"{}");
  await p.keyboard.press("Tab");
  assert.ok(await button("Reset").evaluate(e=>e.matches(":focus-visible")));
  await capture(p,"focus");
  await p.keyboard.down("Space");
  assert.ok(await button("Reset").evaluate(e=>e.matches(":active")));
  await capture(p,"pressed");
  await p.keyboard.up("Space");
  const danger=p.locator(".bz-danger");
  await danger.focus();
  await danger.evaluate(e=>{e.click();e.click();e.click()});
  assert.equal(await danger.getAttribute("data-step"),"1");
  await capture(p,"warning");
  await danger.press("Escape");
  assert.equal(await danger.getAttribute("data-step"),"0");
  await danger.tap();
  await p.locator("h1").tap();
  assert.equal(await danger.getAttribute("data-step"),"0");
  await danger.tap();
  await p.waitForTimeout(450);
  await danger.tap();
  await capture(p,"confirm");
  assert.equal(await danger.getAttribute("data-step"),"2");
  await p.waitForTimeout(450); // Capturing metrics without PNG output can take less than the confirmation guard.
  await danger.press("Enter");
  await p.getByText("Confirmed in preview only.").waitFor();
  await tap("Labels");
  await capture(p,"short");
  assert.equal(await saved(),"{}");
  assert.ok(await button("Draft New Team").isDisabled());
  for(const [width,height] of sizes){
    for(const state of ["warning","confirm","short","pressed"]){
      const baseline=metrics[width+"-focus"];
      assert.deepEqual(metrics[width+"-"+state].map(i=>i.size),baseline.map(i=>i.size));
    }
  }

  await p.setViewportSize({width:390,height:844});
  await p.goto(local);
  await first.waitFor();
  assert.equal(await proof().count(),0);
  await p.keyboard.press("Tab");
  assert.ok(await first.evaluate(e=>e.matches(":focus-visible")));
  await p.keyboard.press("Enter");
  await p.locator(".studio-next").waitFor();
  await tap("Main menu");
  await p.getByRole("switch").tap();
  await p.reload();
  const toggle=p.getByRole("switch");
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-checked"),"false");
  await p.emulateMedia({reducedMotion:"reduce"});
  await seed(p,"fresh");
  await tap("Draft New Team");
  const offer=p.locator(".draft-offers button").first();
  await offer.waitFor();
  const slots=async()=>p.locator(".draft-offers button").evaluateAll(cards=>cards.map(card=>{
    const {x,y,width,height}=card.getBoundingClientRect();
    return [x,y,width,height];
  }));
  const grid=await slots();
  await p.keyboard.press("Tab");
  assert.ok(await offer.evaluate(card=>card.matches(":focus-visible")));
  await offer.press("i");
  await p.locator(".draft-peek").waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".draft-peek").waitFor({state:"detached"});
  assert.equal(await p.locator(".draft-peek").count(),0);
  const box=await offer.boundingBox();
  await p.mouse.move(box.x+20,box.y+20);
  await p.mouse.down();
  await p.locator(".draft-peek").waitFor();
  await p.mouse.up();
  for(let i=0;i<10;i++){
    await offer.waitFor();
    assert.equal(await p.locator("progress").getAttribute("value"),String(i));
    assert.equal(await p.locator("[data-hand-index]").count(),i);
    assert.deepEqual(await slots(),grid);
    if(i%2)await offer.press("Enter");
    else {
      await p.waitForTimeout(260); // Clear the 240 ms pointer repeat guard under reduced motion.
      await offer.tap();
    }
    await p.waitForSelector('[data-hand-index="'+i+'"]');
  }
  const begin=button("Begin Qualifying");
  await begin.waitFor();
  const hand=await p.locator(".draft-hand-zone").boundingBox();
  const dock=await begin.boundingBox();
  assert.ok(dock.y+dock.height<hand.y);
  await begin.tap();
  await p.locator(".series-broadcast").waitFor();
  await tap("Main menu");
  await first.waitFor();
  for (const [id,target] of [["partial",".draft-offer"],["midway",".series-broadcast"],["qualified",".series-broadcast"],["registrationReady",".identity-stage"]]){
    await seed(p,id);
    await first.tap();
    await p.locator(target).first().waitFor();
    await p.reload();
    await first.waitFor();
  }
  await seed(p,"showcase");
  assert.ok(await first.isDisabled());
  const before=await saved();
  await first.evaluate(e=>e.click());
  assert.equal(await saved(),before);
  const team=p.locator('.main-menu-team[data-slot="2"]');
  await team.press("Enter");
  await p.locator(".locker-stage > h2").waitFor();
  assert.equal(await p.locator(".locker-stage > h2").textContent(),"Iron Vipers");
  await tap("Back");
  await team.waitFor();
  assert.equal(await saved(),before);
  await tap("How to Play");
  await p.locator(".how-to").waitFor();
  await tap("Menu");
  await button("Settings").press("Space");
  await p.locator(".debug-content").waitFor();
  await tap("Menu");
  await first.waitFor();
  assert.equal(await p.locator(".main-menu").evaluate(e=>e.getAnimations({subtree:true}).length),0);
  const progress=await saved();
  await p.goto(local+"?dev=interface");
  await proof().waitFor();
  await tap("Reset");
  assert.equal(await saved(),progress);
  assert.deepEqual(errors,[]);
  console.log("Interface interactions passed");
}
