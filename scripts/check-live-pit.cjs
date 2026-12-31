// Local Vite only. Browser fixtures substitute Match Lab initial positions in memory.
// No changes to the running engine, commands, view, saved games or shipped code.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const base=process.env.BASE||"http://127.0.0.1:5173/";
const dir=process.env.EVIDENCE;
if(dir) fs.mkdirSync(dir,{recursive:true});

// Sample the composited screen above the real DOM dock. The WebGL canvas alone
// can contain the whole stat row even when the dock has covered its numerals.
async function statRow(p,scene){
  const {x,width}=await scene.boundingBox();
  const {y}=await scene.locator(".lab-turn").boundingBox();
  const height=Math.ceil(width*.26);
  const png=await p.screenshot({clip:{x,y:Math.floor(y)-height,width,height},scale:"css"});
  return p.evaluate(async base64=>{
    const image=new Image();
    image.src="data:image/png;base64,"+base64;
    await image.decode();
    const canvas=document.createElement("canvas");
    const w=canvas.width=image.width,h=canvas.height=image.height;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,w,h).data;
    const colours=[
      (r,g,b)=>r>165 && g<125 && b<130,
      (r,g,b)=>r>170 && g>140 && b<110,
      (r,g,b)=>r<120 && g>145 && b>145,
      (r,g,b)=>r>95 && g>145 && b>180 && b-r>45,
    ];
    // The 342-high print sits 12 scene units above the dock at 1.12×.
    // Require the correct glyph AND both halves of each numeral. Searching
    // horizontally keeps the skim assertion independent of the hit test.
    const scale=w/420*1.12, bottom=h-12*w/420;
    const ivory=(r,g,b)=>r>195 && g>175 && b>145;
    function count(centre,top,end,colour){
      let hits=0;
      for(let row=Math.round(bottom+(top-342)*scale);row<bottom+(end-342)*scale;row++){
        for(let x=Math.round(centre-15*scale);x<centre+15*scale;x++){
          const i=(row*w+x)*4;
          if(colour(pixels[i],pixels[i+1],pixels[i+2]))hits++;
        }
      }
      return hits/(scale*scale);
    }
    function visible(centre,colour){
      return count(centre+2*scale,277,297,colour)>48 &&
        count(centre,300,312,ivory)>42 && count(centre,313,325,ivory)>42;
    }
    for(let x=Math.ceil(w*.08);x<w*.46;x++){
      if(colours.every((colour,i)=>visible(x+i*52*scale,colour)))return x;
    }
    return null;
  },png.toString("base64"));
}

function fixture(battle,definition) {
  const unit=(player,id,x,y,kind)=>{
    const {attributes,abilities}=definition(kind).effect;
    return {player,id,x,y,kind,...attributes,maxDefence:attributes.defence,
      abilities:abilities.map(definition=>({definition,origin:"innate"})),
      ...(kind==="core-010"?{statuses:[{kind:"shield"}]}:{})};
  };
  battle.phase="combat";
  battle.setup.blue.committed=battle.setup.red.committed=true;
  battle.teamTurns={blue:1,red:1};
  battle.units=[unit("blue","b1",0,3,"core-004"),unit("red","r1",0,2,"core-010"),
    unit("blue","b2",3,4,"core-003"),unit("red","r2",3,1,"core-004")];
  battle.resources.blue={actions:10,hand:["core-018","core-025","core-001"].map((definitionId,i)=>({id:"hand"+i,definitionId}))};
  return battle;
}
async function run(browser){
  let p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
  let scene=p.locator(".pixi-host[data-renderer=ready]");
  const dock=p.locator(".lab-turn .primary");
  const info=()=>p.locator(".pixi-host .sr-only").innerText();
  const capture=async id=>{if(dir)await p.screenshot({path:dir+"/"+id+".png"})};
  async function start(search="1"){
    await p.goto(base+"?dev="+search);
    await scene.waitFor();
    await p.waitForTimeout(380);
  }
  async function point(x,y){
    return scene.locator(":scope > canvas").evaluate((c,[x,y])=>{
      const d=c.dataset,b=c.getBoundingClientRect();
      const w=+d.farWidthCss+(d.boardWidthCss-d.farWidthCss)*(y+.5)/7;
      return [b.left+b.width/2+w*(x-3)/7,b.top+(+d.boardTopCss)+(+d.boardHeightCss)*(y+.5)/7];
    },[x,y]);
  }
  const tile=async(x,y)=>p.touchscreen.tap(...await point(x,y));
  const act=async label=>{
    assert((await dock.innerText()).toLowerCase().includes(label),await info());
    await dock.tap();
    await p.waitForFunction(()=>!document.querySelector(".lab-turn .primary").textContent.includes("Resolving"));
    await p.waitForTimeout(300);
  };
  await p.route("**/engine/arenaPresets.ts*",async route=>{
    const res=await route.fetch();
    const body=await res.text();
    assert(body.includes("if (battle.obstacles.length)"));
    await route.fulfill({response:res,body:'import {coreCardDefinition as definition} from "/src/engine/coreSet.ts";\n'+
      body.replace("if (battle.obstacles.length)",'if(location.search.includes("controlled")) return ('+fixture+')(battle,definition); if (battle.obstacles.length)')});
  });
  await start("1&controlled");
  const step=async(x,y)=>{await tile(x,y);console.log(await info())};
  await step(0,3);await step(0,2);
  await capture("melee");
  await act("confirm");
  await step(3,4);await step(3,1);
  await capture("range");
  await act("confirm");
  await start("1&controlled");
  await step(3,4);await step(4,4);
  if((await dock.innerText()).toLowerCase().includes("skip"))await act("skip");
  await act("confirm");
  await start("1&controlled");
  await p.touchscreen.tap(129,779);await step(4,1);await act("confirm");
  await p.touchscreen.tap(150,779);await step(3,1);await act("confirm");
  await capture("terrain-freeze");
  await p.touchscreen.tap(195,779);await step(6,6);await act("confirm");
  await capture("empty-hand");
  // Compare the same board contents and card counts against the Lab, then
  // drive the actual Match Lab at each size without modifying its deck.
  const data=async()=>scene.evaluate(s=>{
    const box=q=>s.querySelector(q).getBoundingClientRect();
    const r=box(".lab-pit"),d=box(".lab-turn"),c=box(":scope > canvas");
    return {top:r.top-c.top,height:r.height,width:r.width,dock:d.top-c.top,
      target:box(".lab-turn button").height,backs:s.querySelectorAll(".lab-rival img").length};
  });
  const session=await p.context().newCDPSession(p);
  const touch=(type,x,y)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:x===undefined?[]:[{x,y}]});
  for(const [width,height] of [[320,568],[360,800],[390,844],[430,932],[1366,900]]){
    if(width>1000){
      await p.close();
      p=await browser.newPage();
      p.setDefaultTimeout(10000);
    }
    await p.setViewportSize({width,height});
    await p.goto(base+"?dev=arena");
    await p.locator(".arena-proof[data-ready=true]").waitFor();
    await p.locator("aside select").first().selectOption("1");
    await p.locator("aside > button").click();
    await p.locator(".arena-proof[data-ready=true]").waitFor();
    await p.waitForTimeout(380);
    const lab=await p.locator(".lab-pit").boundingBox();
    await capture(width+"-reference");
    if(width>1000){
      await p.goto(base+"?dev=1");
      await p.locator(".pixi-host[data-renderer=ready]").waitFor();
      assert(Math.abs((await p.locator(".lab-pit").boundingBox()).height-lab.height)<1);
      await capture(width+"-live");
      break;
    }
    await start();
    const live=await data();
    console.log(width,live);
    assert(Math.abs(live.top-lab.y)<1 && Math.abs(live.width-lab.width)<1 && Math.abs(live.height-lab.height)<1);
    assert(live.target>=44 && live.backs===10);
    await capture(width+"-live");
    const rect=await scene.boundingBox();
    if(width===320){
      const card=label=>scene.locator(".pixi-access button").filter({hasText:label}).first().evaluate(b=>b.click());
      const tip=scene.locator(".pit-tip");
      await card(/^Armour/);
      assert.match(await tip.innerText(),/No legal targets/i);
      assert(await dock.isDisabled());
      await capture(width+"-no-targets");
      await scene.locator(".lab-edit").tap();
      assert.equal(await tip.count(),0);
      await card(/^Enforcer/);
      await tile(3,6);
      await act("confirm");
      await card(/^Brawler/);
      assert.match(await tip.innerText(),/Not enough Actions/i);
      assert(await dock.isDisabled());
      await capture(width+"-unaffordable");
      await scene.locator(".lab-edit").tap();
      await scene.locator(".lab-edit").filter({hasText:/undo/i}).tap();
      await p.waitForTimeout(380);
      assert.equal(await scene.locator(".lab-count").textContent(),"0 – 0");
    }
    const x=rect.x+rect.width*.17,y=rect.y+rect.height-rect.width*.16;
    await touch("touchStart",x,y);
    await p.waitForTimeout(370);
    const peek=p.locator(".pixi-access [role=status]");
    await peek.filter({hasText:/runner/i}).waitFor({state:"attached"});
    const held=await statRow(p,scene);
    assert(held!==null,width+" Runner stat row obscured above dock");
    await capture(width+"-inspect");
    await touch("touchMove",rect.x+rect.width*.53,y);
    await peek.filter({hasText:/enforcer/i}).waitFor({state:"attached"});
    await p.waitForTimeout(200);
    const skim=await statRow(p,scene);
    assert(skim!==null && skim-held>width*.1,width+" Enforcer stat row did not follow skim");
    await capture(width+"-skim");
    await touch("touchEnd");
    await peek.waitFor({state:"detached"});
    assert.equal(await statRow(p,scene),null,width+" inspection still visible after release");
    assert((await info()).includes("opening"));
    await p.touchscreen.tap(x,y);
    await tile(0,6);
    assert((await info()).includes("A7"),await info());
    await p.locator(".lab-edit").tap();
    await touch("touchStart",x,y);
    await touch("touchMove",x,y-40);
    await touch("touchMove",...await point(6,6));
    await touch("touchEnd");
    await p.waitForTimeout(300);
    if((await dock.innerText()).toLowerCase().includes("confirm"))await act("confirm");
    await p.locator(".lab-edit").filter({hasText:/undo/i}).waitFor();
    assert.equal(await p.locator(".lab-count").textContent(),"1 – 0");
    await capture(width+"-deployed");
  }
  scene=p.locator(".pixi-host[data-renderer=ready]");
  await p.setViewportSize({width:390,height:844});
  await start();
  await p.getByLabel("Game menu").click();
  await p.getByText("Match lab",{exact:true}).click();
  await p.locator("select").nth(1).selectOption("8x12");
  await p.getByRole("button",{name:"Rematch",exact:true}).click();
  await p.locator(".pixi-host[data-board-size='8x12'][data-renderer=ready]").waitFor();
  await capture("legacy");
  await p.route("**/steel2.webp",r=>r.abort());
  await p.goto(base+"?dev=1");
  const retry=p.getByRole("button",{name:/retry/i});
  await retry.waitFor();
  assert.equal(await scene.count(),0);
  await p.unroute("**/steel2.webp");
  await retry.click();
  await scene.waitFor();
  assert.equal(await scene.locator(":scope > canvas").count(),1);
  console.log("Legacy and renderer retry passed");
  await p.goto(base+"?dev=progression&fixture=opening");
  const press=async pattern=>p.getByRole("button",{name:pattern}).first().click();
  await press(/load fixture/i);
  await press(/replace development/i);
  await press(/continue qualifying/i);
  await press(/next match/i);
  await scene.waitFor();
  assert.equal(await p.locator(".collision").count(),0);
  await capture("qualifying");
  const savedArena=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")).arena);
  const original=await savedArena();
  assert(original?.battle);
  await p.reload();
  await press(/continue qualifying/i);
  await p.getByRole("button",{name:/resume match/i}).click({timeout:30000});
  await scene.waitFor();
  assert.deepEqual(await savedArena(),original);
  console.log("Qualifying and resume passed");
  assert.deepEqual(errors,[]);
  await p.close();
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser=>{
  try{await run(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
