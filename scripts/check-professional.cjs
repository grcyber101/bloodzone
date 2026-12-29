// Play the real arena via its accessible controls. No battle/save edits or staged winners.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");

async function review(browser) {
  const p = await browser.newPage({isMobile:true, hasTouch:true, viewport:{width:320,height:568}, reducedMotion:"reduce"});
  const errors = [];
  const loops = Number(process.env.REPEAT || 0);
  const repeat = loops>0;
  if(repeat) await p.addInitScript(()=>{
    const metrics = window.soak={audio:0,voices:0,created:0,deleted:0,lost:0,frames:[],raf:0};
    const original = window.AudioContext;
    window.AudioContext=class extends original {
      constructor(...args){
        super(...args);
        metrics.audio++;
        this.live=new Set();
        this.addEventListener('statechange',()=>{if(this.state==="closed"){metrics.audio--;metrics.voices-=this.live.size;this.live.clear()}});
      }
      createBufferSource(){
        const source=super.createBufferSource();
        const start=source.start.bind(source);
        source.start=(...args)=>{start(...args); this.live.add(source);metrics.voices++;source.addEventListener('ended',()=>{if(this.live.delete(source))metrics.voices--},{once:true})};
        return source;
      }
    };
    for(const ctor of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
      if(!ctor)continue;
      for(const [name,field] of [['createTexture','created'],['deleteTexture','deleted']]){
        const fn=ctor.prototype[name];
        ctor.prototype[name]=function(...args){metrics[field]++;return fn.apply(this,args)};
      }
    }
    document.addEventListener('webglcontextlost',()=>metrics.lost++,true);
    const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
    const pending=new Set();
    window.requestAnimationFrame=fn=>{
      const id=request(t=>{pending.delete(id);fn(t)});
      pending.add(id);return id;
    };
    window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)};
    let previous;
    request(function frame(t){
      if(previous)metrics.frames.push(t-previous);
      previous=t;metrics.raf=pending.size;request(frame);
    });
  });
  const session = repeat && await p.context().newCDPSession(p);
  async function measure(label) {
    if (!session) return;
    await p.waitForTimeout(500);
    await session.send("HeapProfiler.collectGarbage");
    const {usedSize} = await session.send("Runtime.getHeapUsage");
    const {jsEventListeners,nodes}=await session.send('Memory.getDOMCounters');
    const m=await p.evaluate(()=>{
      const {frames,...rest}=window.soak;
      const times=frames.splice(0).sort((a,b)=>a-b);
      return {...rest,canvas:document.querySelectorAll("canvas").length,
        pit:document.querySelectorAll(".pixi-host>canvas").length,
        n:times.length,median:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)]};
    });
    console.log(JSON.stringify({label,MiB:+(usedSize/1048576).toFixed(2),jsEventListeners,nodes,...m}));
    assert.equal(m.pit,Number(label!=="locker"));
  }
  p.on("pageerror", e => errors.push(e.message));
  const base = process.env.BASE || "http://127.0.0.1:5173/";
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const button = name => p.getByRole("button",{name:new RegExp(name,"i")}).first();
  const tap = name => button(name).tap();
  const shot = async name => {
    if (!process.env.EVIDENCE) return;
    fs.mkdirSync(process.env.EVIDENCE,{recursive:true});
    await p.waitForTimeout(260);
    await p.screenshot({path:process.env.EVIDENCE+"/"+name+".png"});
  };
  p.setDefaultTimeout(30000);
  await p.goto(base+"?dev=progression&fixture=proReview&sponsor=1");
  await tap("Load fixture");
  await tap("Replace development");
  await button("My Teams").waitFor();
  const seed = await read();
  const club = (s,n) => s.clubs.find(c=>c.slot===n);
  const team = (s,n) => s.teams.find(t=>t.id===club(s,n).teamId);
  const inventory = (s,n) => club(s,n).unopened["core-pack"] ?? 0;
  assert.deepEqual([1,2,3].map(n=>inventory(seed,n)),[16,14,12]);
  assert(await button("Draft New Team").isDisabled());

  async function room(n) {
    await tap("My Teams");
    await tap("Slot "+n);
    if (n===3) await shot("showcase");
    await tap("Enter Locker Room");
    await p.locator(".locker-emblem").waitFor();
    assert((await p.locator(".locker").textContent()).includes(team(seed,n).name));
  }
  async function resume(n) {
    const saved = (await read()).competition;
    await p.reload();
    await room(n);
    assert(await button("Trade Packs").isDisabled());
    assert(await button("Disband").isDisabled());
    await tap("Compete");
    await tap("Resume Match");
    await p.locator(".pixi-access").waitFor({state:"attached"});
    assert.equal(await p.locator(".collision").count(),0);
    assert.deepEqual((await read()).competition,saved);
  }
  const access = p.locator(".pixi-access");
  const controls = () => access.locator("button").allTextContents();
  async function press(pattern) {
    const control = access.getByRole("button",{name:pattern}).first();
    await control.press("Enter",{timeout:12000});
  }
  async function arena() {
    await access.waitFor({state:"attached"});
    await p.waitForFunction(()=>!document.querySelector("#broadcast").open);
    await access.locator("summary").press("Enter");
  }
  async function play(n,stake) {
    const before = await read();
    await tap("Compete");
    if (stake) {
      await tap("Next competition");
      await tap("Stake "+stake);
      await tap("Play Skirmish");
      await p.waitForTimeout(550);
      assert.deepEqual(await read(),before);
      await tap("Confirm");
    } else await tap("Play Scrim");
    const stage = p.locator(".collision[data-ready=true]");
    await stage.waitFor();
    const match = (await read()).competition;
    assert.equal(match.teamId,team(seed,n).id);
    assert.deepEqual(match.roster,team(before,n).roster);
    assert.equal(inventory(await read(),n),inventory(before,n)-stake);
    assert.deepEqual(await stage.locator(".collision-name").allTextContents(),[team(seed,n).name,match.franchise.name]);
    if (stake) assert.equal(match.tier,stake);
    await shot(n+"-intro");
    await stage.evaluate(el => el.click());
    await arena();
    console.log(n,match.mode,match.franchise.name);
    const starters = (await controls()).filter(label=>/ · \d+ Actions?$/.test(label));
    const first = (!repeat && starters.find(label=>/^(Enforcer|Juggernaut|Berserker|Brawler|Bodyguard|Captain)/i.test(label))) || starters[0];
    await press(new RegExp("^"+first.split(" · ")[0]));
    await press(/legal card target/);
    await press(/^Confirm$/);
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")).competition.battle.setup.blue.plays.length===1);
    if (!repeat) { await resume(n); await arena(); }
    await press(/^Commit setup$/);
    await p.waitForFunction(()=>{
      const b=JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")).competition.battle;
      return (b.phase==="combat" && b.activeTeam==="blue") || (b.phase==="complete" && b.winner==="red");
    });
    const stillPlaying=(await read()).competition.battle.phase==="combat";
    if (!repeat && stillPlaying) await resume(n);
    if (repeat) await measure((await read()).competition.battle.phase);
    await shot(n+"-combat");
    if (!repeat && stillPlaying) await arena();
    // Pass freely to the assigned AI until it defeats the isolated starter.
    for (let turn=0;turn<20;turn++) {
      await p.waitForFunction(()=>[...document.querySelectorAll(".pixi-access button")].some(b=>/^(End Turn|Match Result)$/i.test(b.textContent)&&!b.disabled),null,{timeout:45000});
      if ((await controls()).includes("Match Result")) break;
      await press(/^End Turn$/i);
    }
    await press(/^Match Result$/);
    await p.locator(".exhibition-options h2").waitFor();
    const result = await read();
    assert.equal(result.competition.battle.winner,"red");
    assert.equal(club(result,n).record.defeats,club(before,n).record.defeats+Number(stake>0));
    if (!stake) assert.deepEqual(result.clubs,before.clubs);
    await shot(n+"-result");
    if (!repeat) {
      await p.reload();
      await room(n===1?2:1);
      await tap("Compete");
    }
    await p.locator(".exhibition-options h2").waitFor();
    assert.deepEqual(await read(),result);
    const receipt = p.locator(".pro-result");
    assert.equal(await receipt.locator("h2").textContent(), "Defeat");
    assert.deepEqual(await receipt.locator(".collision-name").allTextContents(), [team(seed,n).name, match.franchise.name]);
    // A visible text node can still be covered by the diagonal result burst.
    // At the right edge of the lower name, test its top against the rotated stripe.
    const clearance = await receipt.evaluate(el => {
      const stripe = el.querySelector(".result-outcome");
      const box = stripe.getBoundingClientRect();
      const name = el.querySelector(".lower .collision-name").getBoundingClientRect();
      const matrix = new DOMMatrix(getComputedStyle(stripe).transform);
      const x = name.right - (box.left + box.right) / 2;
      const bottom = (box.top + box.bottom) / 2 + (stripe.offsetHeight / 2 + x * matrix.b) / matrix.a;
      return name.top - bottom;
    });
    assert(clearance > 0, "Outcome covers lower team name");
    assert.equal(await receipt.locator(".collision-brand").textContent(), match.mode);
    assert((await receipt.locator(".result-effect").textContent()).includes(stake ? "Net -"+stake : "No record or pack changes"));
    if (stake) await tap("Return to Locker Room");
    else {
      await tap("My Teams");
      assert.equal(await p.locator("nav [aria-current=true]").first().getAttribute("aria-label"),"Slot "+n+" · "+team(seed,n).name);
      await tap("Enter Locker Room");
    }
    await p.locator(".locker-emblem").waitFor();
    assert((await p.locator(".locker").textContent()).includes(team(seed,n).name));
    assert(!(await read()).competition);
    assert.deepEqual((await read()).clubs,result.clubs);
    console.log("Result acknowledged, returned to slot",n);
  }
  async function pack(n,accept) {
    const before = await read();
    await tap("Trade Packs");
    await shot(n+"-sealed");
    await tap("Open Trade Pack");
    const opened = await read();
    const offer = club(opened,n).offer;
    assert.equal(new Set(offer.cards).size,4);
    assert.equal(inventory(opened,n),inventory(before,n)-1);
    if (accept) {
      await p.reload();
      await room(n);
      await tap("Resume trade");
    }
    const cards = p.locator(".trade-showcase button");
    await cards.first().waitFor();
    assert.deepEqual(await read(),opened);
    await p.locator('[data-hand-index="3"]').press("Enter");
    await p.locator(".draft-peek").waitFor();
    await p.keyboard.press("Escape");
    await shot(n+"-offers");
    if (accept) {
      const index = offer.cards.findIndex(id=>id!==team(before,n).roster[3]);
      await cards.nth(index).tap();
      await p.locator(".trade-target").waitFor();
      await p.locator('[data-hand-index="3"]').press("Enter");
      const commit = p.locator(".trade-actions .complete-enter");
      await commit.tap();
      await p.waitForTimeout(500);
      await commit.tap();
      await button("Return to Team").waitFor();
      await p.reload();
      await room(n);
      const expected = [...team(before,n).roster];
      expected[3] = offer.cards[index];
      assert.deepEqual(team(await read(),n),{...team(before,n),roster:expected});
    } else {
      await tap("Decline Transfer");
      await p.waitForTimeout(500);
      await tap("Really decline");
      await p.waitForTimeout(500);
      await tap("^Confirm$");
      await p.locator(".locker-emblem").waitFor();
      assert.deepEqual((await read()).teams,before.teams);
    }
    const after = await read();
    assert.deepEqual(club(after,n),{...club(opened,n),offer:null});
    for (const other of [1,2,3].filter(i=>i!==n)) {
      assert.deepEqual(club(after,other),club(before,other));
      assert.deepEqual(team(after,other),team(before,other));
    }
    console.log(n,accept?"traded":"declined",inventory(after,n));
  }
  await room(1);
  if (repeat) {
    for (let i=0;i<(loops===1?3:loops);i++) {
      console.log("Scrim",i+1);
      await play(1,0);
      await measure("locker");
      assert.deepEqual((await read()).clubs,seed.clubs);
    }
    assert.equal(await p.evaluate(()=>localStorage.getItem("bloodzone.draft-series")),null);
    assert.deepEqual(errors,[]);
    return;
  }
  await shot("short-room");
  await play(1,0);
  await pack(1,true);
  await pack(1,false);
  await p.setViewportSize({width:430,height:932});
  await p.reload();
  await room(2);
  await shot("tall-room");
  await pack(2,true);
  await play(2,2);
  await p.reload();
  await room(3);
  await pack(3,true);
  await tap("Compete");
  const prior = await read();
  await tap("Next competition");
  await tap("Stake 3");
  await tap("Play Skirmish");
  await button("Confirm").waitFor();
  await shot("armed");
  await p.reload();
  await room(3);
  assert.deepEqual(await read(),prior);
  await tap("Compete");
  await tap("Next competition");
  assert(await button("Play Skirmish").isDisabled());
  await tap("Stake 3");
  await tap("Play Skirmish");
  await p.waitForTimeout(550);
  await tap("Confirm");
  await p.locator(".collision[data-ready=true]").waitFor();
  const final = await read();
  assert.deepEqual(final.competition.roster,team(final,3).roster);
  await p.reload();
  await room(3);
  await tap("Compete");
  await tap("Abandon Match");
  await tap("Confirm Abandonment");
  await button("Play Scrim").waitFor();
  const abandoned = await read();
  assert(!abandoned.competition);
  assert.equal(inventory(abandoned,3),inventory(prior,3)-3);
  assert.equal(club(abandoned,3).record.defeats,club(prior,3).record.defeats+1);
  await tap("Back");
  await p.locator(".locker-emblem").waitFor();
  assert((await p.locator(".locker").textContent()).includes(team(seed,3).name));
  console.log("Pre-commit interruption and three-pack abandonment passed");
  assert.equal(await p.evaluate(()=>localStorage.getItem("bloodzone.draft-series")),null);
  assert.deepEqual(errors,[]);
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser=>{
  try { await review(browser); } finally { await browser.close(); }
}).catch(e=>{console.error(e);process.exitCode=1;});
