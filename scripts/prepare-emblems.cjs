// Offline, optional Sharp tool. See docs/EMBLEM_LAB.md. Never overwrites a plate.
const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");

const [, , category, id, input, directory] = process.argv;
if (!["foundation","background","decoration","insignia"].includes(category) ||
    !/^[a-z][a-z0-9-]*$/.test(id ?? "") || !input || !directory) {
  throw Error("Usage: node scripts/prepare-emblems.cjs category id input.png output-directory");
}
const frame = category === "foundation";
const mark = category === "insignia";
const pattern = category === "background";

// Two-pass chamfer distance. Retain edge antialiasing while adding a continuous ink keyline.
function expand(alpha, w, h, radius) {
  const d = new Float32Array(w*h);
  for (let i=0; i<d.length; i++) d[i] = alpha[i] > 125 ? 0 : 9999;
  for (let i=w+1; i<d.length-w-1; i++)
    d[i] = Math.min(d[i], d[i-1]+1, d[i-w]+1, d[i-w-1]+1.414, d[i-w+1]+1.414);
  for (let i=d.length-w-2; i>w; i--)
    d[i] = Math.min(d[i], d[i+1]+1, d[i+w]+1, d[i+w-1]+1.414, d[i+w+1]+1.414);
  return alpha.map((a,i) => Math.max(a, Math.min(255, 255*(radius+.6-d[i]))));
}

function interior(alpha, w, h) {
  const area = Buffer.alloc(w*h);
  const stack = [Math.floor(h/2)*w + Math.floor(w/2)];
  while (stack.length) {
    const i = stack.pop();
    if (i<0 || i>=area.length || area[i] || alpha[i]>127) continue;
    if (i%w===0 || i%w===w-1 || i<w || i>=w*(h-1)) throw Error("Open aperture");
    area[i] = 255;
    stack.push(i-1,i+1,i-w,i+w);
  }
  const ratio = area.reduce((a,b) => a+b,0)/(255*w*h);
  if (ratio < .2 || ratio > .82) throw Error("Unexpected aperture area " + ratio);
  const fill = expand(area,w,h,5);
  const mask = Buffer.alloc(w*h*4);
  for (let i=0; i<w*h; i++) mask.set([11,8,16,fill[i]],4*i);
  return mask;
}

async function prepare() {
  const source = sharp(input).toColourspace("srgb").ensureAlpha();
  const {data,info:{width,height}} = await source.clone().raw().toBuffer({resolveWithObject:true});
  let left=width, right=0, top=height, bottom=0;
  for (let i=0; i<width*height; i++) {
    if (data[4*i+3] <= 110) continue;
    const x=i%width, y=Math.floor(i/width);
    left=Math.min(left,x); right=Math.max(right,x);
    top=Math.min(top,y); bottom=Math.max(bottom,y);
  }
  const side = mark ? 720 : frame ? 944 : pattern ? 700 : 1000;
  const pad = mark ? 16 : pattern ? 0 : 4;
  const {data:rgba,info:{width:w,height:h}} = await source
    .extract({left,top,width:right-left+1,height:bottom-top+1})
    .resize(side-2*pad,side-2*pad,{fit:"inside"})
    .extend({top:pad,bottom:pad,left:pad,right:pad,background:"#00000000"})
    .raw().toBuffer({resolveWithObject:true});
  const original = Buffer.alloc(w*h);
  for (let i=0; i<w*h; i++) original[i]=rgba[i*4+3];
  const alpha = pattern ? original : expand(original,w,h,mark ? 14 : 2);
  const line = mark && expand(original,w,h,10);
  const mask = frame && interior(alpha,w,h);
  const step = pattern ? 14 : 4;
  for (let i=0; i<w*h; i++) {
    const j=4*i, red=rgba[j], green=rgba[j+1], blue=rgba[j+2];
    const paper = Math.min(red,green*1.06,blue*1.29);
    const primary = Math.max(0,red-paper);
    const secondary = Math.max(0,Math.max(green,blue)-paper);
    const total = Math.max(255,paper+primary+secondary);
    // Limit print noise and keep pattern contrast lower than the mascot.
    function coverage(x) {
      const value = Math.min(255,Math.max(0,(x*255/total-8)*255/232));
      return Math.min(255, Math.round(value*original[i]/255*(pattern ? .72 : 1)/step)*step);
    }
    rgba[j]=coverage(primary);
    rgba[j+1]=coverage(secondary);
    rgba[j+2]=line && line[i]<175 && alpha[i]>70 ? 215 : coverage(paper);
    rgba[j+3]=alpha[i]<30 ? 0 : alpha[i];
  }

  fs.mkdirSync(directory,{recursive:true});
  async function write(buffer, name) {
    const image = sharp(buffer,{raw:{width:w,height:h,channels:4}});
    if (id==="bolts") image.resize(1000,790,{fit:"fill"});
    const output = await image.webp({lossless:true,effort:4}).toBuffer();
    fs.writeFileSync(path.join(directory,name+".webp"),output,{flag:"wx"});
  }
  if (mask) await write(mask,id+"-mask");
  await write(rgba,id);
}
prepare().catch(error => { console.error(error); process.exitCode=1; });
