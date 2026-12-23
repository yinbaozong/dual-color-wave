// Ring lofts shared by the viewport and the STL sent to either exporter.
function loft(rings){
 const faces=[], n=rings[0].length
 for(let j=1;j<rings.length;j++){
  const a=rings[j-1],b=rings[j]
  for(let i=0;i<n;i++){
   const k=(i+1)%n
   faces.push([a[i],a[k],b[k]],[a[i],b[k],b[i]])
  }
 }
 for(let i=1;i<n-1;i++){
  const a=rings[0],b=rings.at(-1)
  faces.push([a[0],a[i+1],a[i]],[b[0],b[i],b[i+1]])
 }
 const data=new DataView(new ArrayBuffer(84+50*faces.length))
 data.setUint32(80,faces.length,true)
 faces.forEach(([a,b,c],i)=>{
  const u=b.map((v,j)=>v-a[j]),v=c.map((w,j)=>w-a[j])
  const normal=u.map((_,j)=>u[(j+1)%3]*v[(j+2)%3]-u[(j+2)%3]*v[(j+1)%3])
  const len=Math.hypot(...normal)
  ;[...normal.map(w=>w/len),...a,...b,...c].forEach((w,j)=>data.setFloat32(84+50*i+4*j,w,true))
 })
 return new Blob([data.buffer])
}

export function vase(){
 // Radii sampled at 1 mm intervals from the original demo vase.
 const radii=[
  16.0, 16.7151, 17.4063, 18.0, 18.5246, 19.0557, 19.59, 20.1241, 20.6548, 21.1788, 21.6929, 22.1936,
  22.6778, 23.1422, 23.5834, 23.9982, 24.3832, 24.7353, 25.0511, 25.3274, 25.5607, 25.748, 25.8858, 25.9709,
  26.0, 25.9859, 25.9453, 25.8811, 25.7959, 25.6926, 25.5739, 25.4425, 25.3013, 25.1528, 25.0, 24.8062,
  24.5374, 24.2, 23.8006, 23.3454, 22.8411, 22.294, 21.7107, 21.0975, 20.461, 19.8076, 19.1437, 18.4759,
  17.8106, 17.1542, 16.5132, 15.894, 15.3032, 14.7472, 14.2324, 13.7653, 13.3523, 13.0, 12.6692, 12.3277,
  11.9923, 11.6801, 11.4079, 11.1926, 11.051, 11.0, 11.0204, 11.0853, 11.1999, 11.3697, 11.6
 ]
 const ring=(z,r)=>Array.from({length:144},(_,i)=>{
  const a=i*Math.PI/72
  return [r*Math.cos(a),r*Math.sin(a),z]
 })
 const outside=radii.map((r,z)=>ring(z,r))
 const inside=radii.slice(1).map((r,i)=>ring(i+1,r-1)).reverse()
 return loft([...outside,...inside,ring(.6,15)])
}

export function frame(ratio,longSide){
 const w=longSide*Math.min(1,ratio),h=longSide*Math.min(1,1/ratio)
 const rect=(gap,y)=>{
  const x=w/2+gap,z=h/2+gap
  return [[-x,y,-z],[x,y,-z],[x,y,z],[-x,y,z]]
 }
 // A 3 mm border with a 45-degree inner bevel and a flat back.
 return loft([rect(3,2),rect(3,-2),rect(1,-2),rect(0,-1)])
}

export function penCup(){
 // Shallow scallops with a gently twisting waist, circular inner bore.
 const ring=(z,r,depth=0)=>Array.from({length:144},(_,i)=>{
  const a=i*Math.PI/72,d=r+depth*Math.cos(8*a-z*.037)
  return [d*Math.cos(a),d*Math.sin(a),z]
 })
 const rings=Array.from({length:41},(_,i)=>ring(i*2.4,34-2*Math.sin(i*Math.PI/40),.48))
 return loft([...rings,ring(96,29.5),ring(2,29.5)])
}

// Deterministic 8-bit test target: steps, ramp, sphere, frequency bars.
export async function target(){
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=1440;c.height=960
 const rect=(x,y,w,h,g)=>{ctx.fillStyle='rgb('+[g,g,g]+')';ctx.fillRect(x,y,w,h)}
 rect(0,0,1440,960,238)
 for(let i=0;i<11;i++)rect(60+i*120,48,120,156,Math.round(25.5*i))
 for(let x=0;x<1320;x++)rect(60+x,220,1,116,Math.round(255*x/1319))
 const grad=ctx.createRadialGradient(205,492,10,305,630,252)
 for(const [k,v] of [[0,'white'],[.45,'#aaa'],[.9,'#181818'],[1,'#444']])grad.addColorStop(k,v)
 ctx.fillStyle=grad;ctx.beginPath();ctx.arc(305,630,245,0,2*Math.PI);ctx.fill()
 for(let i=0;i<5;i++){
  const pitch=[48,32,20,12,6][i],x=600+i*160
  rect(x,390,144,235,255);rect(x,645,144,235,255)
  for(let t=0;t<144;t+=pitch)rect(x+t,390,Math.min(144-t,pitch/2),235,0)
  for(let t=0;t<235;t+=pitch)rect(x,645+t,144,Math.min(235-t,pitch/2),0)
 }
 return new Promise(resolve=>c.toBlob(resolve))
}
