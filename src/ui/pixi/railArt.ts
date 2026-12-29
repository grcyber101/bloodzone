import type { Graphics } from "pixi.js";
import type { Projection } from "./intelligence";

const ink=0x090815, gold=0xffdf34;
export function drawRail(g:Graphics, entries:Projection["conditions"], standard:boolean) {
  const y=standard?-13:-11;
  entries.forEach(({kind,change},i)=>{
    const x=(i-(entries.length-1)/2)*12.6;
    const add=change==="add";
    const color=add?ink:kind==="shield"?0x85ecff:kind==="freeze"?0xfffce9:0xe2a2ff;
    g.roundRect(x-6.2,y-6.3,12.4,12.6,2).fill(add?gold:ink).stroke({color:ink,width:1});
    if(kind==="shield"){
      g.poly([x-4.5,y-4,x,y-5,x+4.5,y-4,x+4,y+1,x,y+5,x-4,y+1]).fill(color);
      g.poly([x,y-3,x+3,y-2,x+2,y+1,x,y+3]).fill(add?gold:ink);
    } else if(kind==="freeze"){
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3, dx=Math.sin(a),dy=Math.cos(a);
        g.moveTo(x,y).lineTo(x+5*dx,y+5*dy);
        for(const sign of [-1,1]) g.moveTo(x+2.7*dx,y+2.7*dy)
          .lineTo(x+4*dx+sign*1.5*dy,y+4*dy-sign*1.5*dx);
      }
      g.stroke({color,width:1.4});
    } else {
      for(const sign of [-1,1]){
        const a=x+sign*2.1,b=y-sign*2.1;
        g.moveTo(a-sign*2.5,b).lineTo(a,b-sign*2.5).lineTo(a+sign*2.5,b)
          .lineTo(a,b+sign*2.5).closePath();
      }
      g.moveTo(x-2,y+2).lineTo(x+2,y-2).stroke({color,width:1.8,join:"round"});
    }
    if(add){
      g.circle(x+4,y+4,3.4).fill(ink);
      g.moveTo(x+1.5,y+4).lineTo(x+6.5,y+4).moveTo(x+4,y+1.5).lineTo(x+4,y+6.5).stroke({color:gold,width:1.6});
    } else if(change==="remove"){
      for(const [color,width] of [[ink,3.8],[0xff4853,2]]) g.moveTo(x-5,y+5).lineTo(x+5,y-5).stroke({color,width});
    }
  });
}

// A cut corner and twin slashes distinguish a proposal even without colour.
export function predictedWell(g:Graphics,x:number,ko:boolean){
  const color=ko?0xff4956:gold;
  g.poly([x-10,10,x-6,5,x+10,5,x+10,18,x+6,23,x-10,23]).fill(color).stroke({color:ink,width:1});
  g.moveTo(x-10,7).lineTo(x-7,4).moveTo(x+7,24).lineTo(x+10,21).stroke({color,width:1.6});
}
