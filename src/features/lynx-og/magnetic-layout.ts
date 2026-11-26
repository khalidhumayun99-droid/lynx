/** Original seeded scatter + balanced magnetic lanes, ported from approved HTML.
 * Coordinates are computed on measured stable DOM nodes, not a second list.
 */
export type Rect={left:number;right:number;top:number;bottom:number;width:number;height:number}
type Box={left:number;right:number;top:number;bottom:number}
export type NameSize={id:string;name:string;width:number;height:number}
export type ScatterHome={x:number;y:number;hidden?:boolean}
export type Placement={x:number;y:number;opacity:number;scale:number;match:boolean;rotate:number}
export const word=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim()
export const seeded=(seed:number)=>{const n=Math.sin(seed*183.642+72.714)*43758.5453;return n-Math.floor(n)}
export function prefixMatches<T extends {name:string}>(people:T[],query:string){const q=word(query);return q?people.filter(p=>word(p.name).startsWith(q)):[]}
export function scatterHomes(people:NameSize[],w:number,h:number,r:Rect){
 const compact=w<=760,top=compact?80:86,bottom=compact?Math.max(top+40,h-25):Math.max(top+40,h-47),gutter=compact?9:12
 const clear={left:r.left-(compact?10:25),right:r.right+(compact?10:25),top:r.top-22,bottom:r.bottom+22}
 const occupied:Box[]=[],homes:ScatterHome[]=[]
 people.forEach((p,index)=>{
  const pw=Math.max(65,Math.ceil(p.width||145)),ph=Math.max(30,Math.ceil(p.height||38))
  if(compact){const slot=Math.floor(index/19);homes.push({x:slot%2?Math.max(9,w-pw-12):12,y:slot<2?79:h-ph-12});return}
  const maxX=Math.max(gutter,w-pw-gutter),maxY=Math.max(top,bottom-ph)
  let winner:{x:number;y:number;box:Box|null}|null=null,least=Infinity
  for(let attempt=0;attempt<240;attempt++){
   const sx=seeded(1001+index*19.27+attempt*41.37),sy=seeded(481+index*31.61+attempt*53.93)
   const x=gutter+sx*(maxX-gutter),y=top+sy*(maxY-top),a={left:x-5,right:x+pw+5,top:y-4,bottom:y+ph+4}
   const ox=Math.max(0,Math.min(a.right,clear.right)-Math.max(a.left,clear.left)),oy=Math.max(0,Math.min(a.bottom,clear.bottom)-Math.max(a.top,clear.top))
   if(ox*oy>0)continue
   let penalty=0
   for(const b of occupied){const dx=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left)),dy=Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));penalty+=dx*dy;if(penalty>least)break}
   if(penalty<least){least=penalty;winner={x,y,box:a}}
   if(penalty===0)break
  }
  if(!winner)winner={x:gutter+seeded(901+index)*Math.max(1,maxX-gutter),y:top+seeded(601+index)*Math.max(1,maxY-top),box:null}
  const hidden=!winner.box||least>0
  homes.push(hidden?{x:winner.x,y:winner.y,hidden:true}:{x:winner.x,y:winner.y});if(!hidden&&winner.box)occupied.push(winner.box)
 })
 return homes
}
export function magneticPlacements(people:NameSize[],homes:ScatterHome[],w:number,h:number,r:Rect,query:string,chosen:boolean){
 const q=word(query),mobile=w<=760,matches=prefixMatches(people,q)
 const result=new Map<string,Placement>()
 people.forEach((p,i)=>result.set(p.id,{...homes[i],opacity:!q&&!chosen&&!homes[i]?.hidden&&(!mobile||i%19===0)?.15:0,scale:q?.86:1,match:false,rotate:(seeded(i+91)-.5)*2.7}))
 if(!q||chosen||mobile)return {placements:result,shown:mobile?matches.length:0}
 const maxRows=Math.max(1,Math.floor((h-164)/38)),shown=matches.slice(0,maxRows*2),countLeft=Math.ceil(shown.length/2),countRight=Math.floor(shown.length/2),maxLane=Math.max(countLeft,countRight)
 const spacing=Math.min(52,Math.max(37,(h-167)/Math.max(1,maxLane-1))),top=Math.max(85,Math.min(h-56-(maxLane-1)*spacing,r.top+r.height*.47-(maxLane-1)*spacing/2))
 shown.forEach((p,i)=>{
  const lane=i%2,row=Math.floor(i/2),offset=(maxLane-(lane?countRight:countLeft))*spacing/2,width=p.width||155,depth=q.length===1?83:q.length===2?44:q.length===3?23:14
  const x=Math.max(8,Math.min(w-width-8,lane===0?r.left-width-depth:r.right+depth))
  if(lane===0?x+width>r.left-5:x<r.right+5)return
  result.set(p.id,{x,y:top+offset+row*spacing,opacity:q.length===1?.52:q.length===2?.77:q.length===3?.92:1,scale:q.length>=4?1.065:q.length===3?1.04:q.length===2?1.02:1,match:true,rotate:0})
 })
 return {placements:result,shown:[...result.values()].filter(p=>p.match).length}
}
