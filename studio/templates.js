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

export function vase({sections, floor, wall, styles}, style='slim'){
 const {profile,relief}=styles[style]
 // Each knot is [height, radius, dr/dz]. Cubic Hermite interpolation keeps the
 // shoulder tangent to the neck and gives the artwork a nearly straight belly.
 const rows=[]
 for(let i=1;i<profile.length;i++){
  const [z0,r0,m0]=profile[i-1], [z1,r1,m1]=profile[i]
  const dz=z1-z0, n=Math.ceil(dz)
  for(let j=0;j<n;j++){
   const t=j/n, u=1-t
   const r=(1+2*t)*u*u*r0 + t*u*u*dz*m0 + (1+2*u)*t*t*r1 - t*t*u*dz*m1
   rows.push([z0+dz*t,r])
  }
 }
 rows.push(profile.at(-1))
 const ring=([z,r],offset)=>Array.from({length:sections},(_,i)=>{
  const a=2*Math.PI*i/sections
  let radius=r-offset
  if(relief && !offset){
   // A low ceramic diamond relief, smoothly faded out at the flat foot and rim.
   const u=Math.min(1,z/relief.fade,(profile.at(-1)[0]-z)/relief.fade)
   const b=2*Math.PI*z/relief.pitch
   const q=Math.abs(Math.cos(relief.count*a)+Math.cos(b))/2
   radius+=relief.amplitude*u*u*(3-2*u)*q
  }
  return [radius*Math.cos(a),radius*Math.sin(a),z]
 })
 const outer=rows.map(row=>ring(row,0))
 const inner=rows.filter(([z])=>z>=floor).reverse().map(row=>ring(row,wall))
 return loft([...outer,...inner])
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
 // Follow the same shallow twist inside and outside to keep the wall uniform.
 const height=115, base=1.8, wall=1.85
 const ring=(z,offset)=>Array.from({length:144},(_,i)=>{
  const a=i*Math.PI/72
  const r=44.52-.9*Math.sin(Math.PI*z/height)+.48*Math.cos(8*a-z*.037)-offset
  return [r*Math.cos(a),r*Math.sin(a),z]
 })
 const heights=Array.from({length:41},(_,i)=>i*height/40)
 const outer=heights.map(z=>ring(z,0))
 const inner=heights.slice(1).reverse().map(z=>ring(z,wall))
 return loft([...outer,...inner,ring(base,wall)])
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

// Original print sample. Broad silhouettes and heavy contours survive two-tone sampling.
export function crowd(){
 const c=document.createElement('canvas'),p=c.getContext('2d')
 c.width=1920;c.height=1080
 p.scale(2,2)
 const ink='#191632',white='#fffcea'
 p.fillStyle=ink;p.fillRect(0,0,960,540)
 p.lineJoin=p.lineCap='round';p.strokeStyle=ink
 function shape(path,fill,width=9){
  const a=new Path2D(path)
  if(fill){p.fillStyle=fill;p.fill(a)}
  if(width){p.lineWidth=width;p.stroke(a)}
 }
 function dot(x,y,r,color,width=0,ry=r){
  p.beginPath();p.ellipse(x,y,r,ry,0,0,Math.PI*2);p.fillStyle=color;p.fill()
  if(width){p.lineWidth=width;p.stroke()}
 }
 const cast=[
  [96,136,-10,'#ffd72a'],[342,132,7,'#ff506b'],[581,120,-7,'#38e7cb'],[838,147,12,'#ff9829'],
  [88,410,9,'#6380ff'],[328,390,-10,'#a8f439'],[588,425,6,'#ff76ce'],[849,386,-9,'#ffe44c']
 ]
 cast.forEach(([x,y,a,color],i)=>{
  p.save();p.translate(x,y);p.rotate(a*Math.PI/180)
  if(i%3===0){
   shape('M0 -100 Q-30 -154 30 -170',null,12);dot(30,-170,21,'#ff5267',8)
  }else if(i%3===1){
   for(const side of [-1,1])dot(side*86,-104,43,color,11,57)
  }else shape('M-112 -48 L-118 -151 L-42 -95 L57 -95 L118 -147 L110 -36Z',white)
  shape('M-143 226 L-141 15 C-140 -164 132 -178 141 10 L150 226Z',color,12)
  for(const side of [-1,1]){
   dot(side*94,39,22,'#ed4855',0,12)
   if((i===3||i===5)&&side===1){shape('M26 -5 Q53 -41 80 -5',null,13);continue}
   const xx=side*51
   dot(xx,-12,51,white,10,57)
   const u=xx+[13,-12,8,-6,14,-8,-10,6][i],v=i>3?-21:0
   dot(u,v,25,ink);dot(u-7,v-8,8,white)
  }
  if(i===2||i===6)dot(0,79,22,ink,0,29)
  else if(i===1||i===4||i===7)shape('M-44 62 Q0 114 44 62',null,12)
  else{
   shape('M-57 58 Q0 70 57 58 C49 133 -44 133 -57 58Z',ink)
   shape('M-30 99 Q0 77 30 99 Q0 122 -30 99','#ff6686',0)
   shape('M-31 65 L-30 81 L-10 81 L-8 66',white,0)
  }
  p.restore()
 })
 return new Promise(resolve=>c.toBlob(resolve,'image/png'))
}
