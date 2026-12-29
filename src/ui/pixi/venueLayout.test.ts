import {describe,expect,it} from "vitest";
import {arenaTile,boardPoint,boardQuad,boardTileCentre,scenePoint,venueLayout,fitScene,handPlacement,cardFace,cardPreviewPlacement,cardPreviewSize} from "./layout";
import {pitGeometry,printedScale} from "./pitGeometry";

describe("approved arena projection and interaction",()=>{
  it.each([[320,568,165.42,252.97,44],[360,800,260.63,356.78,44],
    [390,844,282.36,370,44.46],[430,932,311.32,410,49.02],[450,900,285.3,402,51.3]])
  ("round trips the visible mesh at %i × %i including the distant corners",(width,height,top,depth,dock)=>{
    const layout=venueLayout(width,height,top,depth,dock);
    const {scale,arena}=layout;
    const lab=pitGeometry(depth/scale);
    const bounds={left:127.5,top:13,width,height};
    expect(layout.dockRail.y*scale).toBeCloseTo(top+depth);
    for(let y=0;y<7;y++)for(let x=0;x<7;x++){
      const centre=boardTileCentre({x,y},arena);
      const corners=boardQuad(arena,{x,y});
      expect(printedScale(corners[1].x-corners[0].x,lab.row)*52).toBeLessThan(lab.row);
      for(const fraction of [.01,.5,.99]){
        const p=lab.point(x+fraction,y+fraction);
        const pos=scenePoint({x:p.x*scale+bounds.left,y:p.y*scale+bounds.top+top},bounds,layout);
        expect(arenaTile(pos,arena,7,7)).toEqual({x,y});
        if(fraction===.5){
          expect(pos.x).toBeCloseTo(centre.x);
          expect(pos.y).toBeCloseTo(centre.y);
        }
      }
    }
    expect(arenaTile(boardPoint(arena,2,-.01),arena,7,7)).toBeUndefined();
    for(const count of [1,5,10])for(let i=0;i<count;i++){
      const card=handPlacement(i,count,layout.handGap,layout.handScale,layout.fanRatio);
      const held=cardPreviewPlacement(card,layout);
      // CSS coordinates after the scene transform, with clearance for both edges.
      expect(held.y*scale).toBeLessThanOrEqual(top+depth-6);
      expect((held.y-held.scale*cardPreviewSize.height)*scale).toBeGreaterThan(0);
      expect(held.x-held.scale*cardPreviewSize.width/2).toBeGreaterThanOrEqual(0);
      expect(held.x+held.scale*cardPreviewSize.width/2).toBeLessThanOrEqual(420);
      const extent=card.scale*(Math.abs(cardFace.y)*Math.cos(card.rotation)+39*Math.abs(Math.sin(card.rotation)));
      expect((card.y-extent)*scale).toBeGreaterThanOrEqual(top+depth+dock-1);
      expect((card.y+extent)*scale).toBeLessThanOrEqual(height+1);
    }
  });
  it("retains the square tile mapping for old checkpoints",()=>{
    const {arena}=fitScene(390,770,8,12);
    for(let x=0;x<8;x++)for(let y=0;y<12;y++){
      expect(arenaTile(boardTileCentre({x,y},arena),arena,8,12)).toEqual({x,y});
    }
  });
});
