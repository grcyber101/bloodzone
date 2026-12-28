import {boardPoint, pitGrid, rearRail, frontRail} from "./layout";

export const blockers = { B3:"barricade", F5:"block" } as const;

export const tiles = Array.from({length:49}, (_,i) => {
  const x = i % 7, y = Math.floor(i/7);
  const corner = y===6 && (x===0 || x===6);
  return { x,y,cell:String.fromCharCode(65+x)+(y+1), texture:corner ? "warning" : "steel"+([8,26,41].includes(i) ? 5 : [12,28].includes(i) ? 2 : [0,1,3,4,1,0,3][(x*3+y*2+Math.floor(i/3))%7]) };
});

export function pitGeometry(height:number){
  const grid=pitGrid(height);
  return {point:(x:number,y:number)=>boardPoint(grid,x,y),rear:rearRail,front:frontRail,row:grid.height/7};
}
export const printedScale=(width:number,row:number)=>Math.min(width*.93/46,row*.99/52);
