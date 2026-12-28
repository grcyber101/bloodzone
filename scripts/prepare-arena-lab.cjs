// Offline export from the approved PNGs. Run with Sharp available via NODE_PATH.
// Half-resolution survey coordinates, except for the obstacles (600 px survey).
const sharp = require("sharp");
const root = "design/references/ca7/arena-e1c/";
const out = "public/assets/ca7/arena-lab/";
require("node:fs").mkdirSync(out,{recursive:true});
const source = name => sharp(root+name+".png");
const save = (image,id) => image.webp({quality:91,alphaQuality:100,smartSubsample:true}).toFile(out+id+".webp");

async function exportArt() {
  await save(source("03-stadium-isolated").resize(1320),"stadium");
  // Rectify the illustrated trapezoids by inverse bilinear sampling.
  for (const [file, patches] of [
    ["05-steel-surface",[
      ["steel0",278,131,369,131,368,186,276,186],
      ["steel1",470,131,559,131,562,186,471,186],
      ["steel2",183,131,273,131,271,186,178,186],
      ["steel3",178,190,270,190,264,247,166,247],
      ["steel4",266,253,364,253,362,316,260,316],
      ["steel5",197,82,281,82,274,127,188,127],
      ["warning",136,36,204,36,195,78,119,78],
    ]],
    ["04-combat-pit",[
      ["rear",174,19,662,19,662,89,174,89,976,140],
      ["front",140,378,696,378,696,469,140,469,1112,182],
      ["wall",38,111,144,111,95,340,-11,340,212,458],
      ["shoulder",0,19,174,19,174,110,0,110,348,182],
      ["corner",0,340,140,340,140,469,0,469,280,258],
    ]]
  ]) {
    const {data,info} = await source(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    for (const [id,a,b,c,d,e,f,g,h,width=160,height=160] of patches) {
      const pixels = Buffer.alloc(width*height*4);
      for (let y=0;y<height;y++) for(let x=0;x<width;x++) {
        const u=(x+.5)/width, v=(y+.5)/height;
        const mix=(l,r)=>l+(r-l)*u;
        const sourceX=Math.max(0,2*(mix(a,c)*(1-v)+mix(g,e)*v));
        const sourceY=2*(mix(b,d)*(1-v)+mix(h,f)*v);
        const start=4*(Math.floor(sourceY)*info.width+Math.floor(sourceX));
        const dx=sourceX%1, dy=sourceY%1;
        for(let k=0;k<4;k++){
          const sample=i=>data[i+k]*(1-dx)+data[i+k+4]*dx;
          pixels[4*(y*width+x)+k]=Math.round(sample(start)*(1-dy)+sample(start+4*info.width)*dy);
        }
      }
      await save(sharp(pixels,{raw:{width,height,channels:4}}),id);
    }
  }
  for (const [id,points] of [
    ["barricade","81,297 99,229 110,220 115,219 149,130 149,111 154,104 152,102 171,56 225,51 263,72 409,59 423,42 479,35 519,54 540,104 539,143 531,151 555,221 562,228 581,312 527,322 477,326 469,306 336,323 318,346 216,365 186,348 138,351"],
    ["block","113,666 116,600 136,582 137,504 128,496 129,455 164,419 184,414 190,408 230,402 240,407 369,390 377,386 412,380 438,395 449,395 489,424 499,426 526,441 546,463 546,505 537,511 537,596 552,605 552,673 547,683 516,688 512,696 477,703 467,695 330,717 326,725 291,733 278,730 222,744 192,726 191,713 143,683 136,686"]
  ]) {
    const mask=Buffer.from('<svg width="768" height="1024" viewBox="0 0 600 800"><polygon fill="white" points="'+points+'"/></svg>');
    const cut = await source("07-obstacles").extract({left:0,top:0,width:768,height:1024})
      .composite([{input:mask,blend:"dest-in"}]).png().toBuffer();
    await save(sharp(cut).trim({threshold:1}).resize(256),id);
  }
}
exportArt().catch(e=>{console.error(e);process.exitCode=1});
