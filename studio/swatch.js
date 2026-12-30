const {sin,cos,PI,abs}=Math, tau=PI*2

// Unroll a small straight wall. Use the same wave and phase convention as
// sections.py, but at a fixed azimuth and without mesh collision correction.
function ridge(p,phase,z){
 const h=tau*z/p.wavelength
 const r=p.roundness
 if(p.kind===0)return .5
 if(p.kind===3)return (.5+.5*sin(phase)*cos(h))**(1.6-r)
 if(p.kind===4)phase+=2.2*abs(cos(h*.5))
 if(p.kind===5)return (.5+.5*sin(phase)*cos(h*.5))**(3-1.5*r)
 if(p.kind===6)phase+=2.4*Math.asin(sin(h*.5))
 if(p.kind===7)return .5+.5*Math.tanh((5-3*r)*sin(phase))*Math.tanh((5-3*r)*cos(h))
 if(p.kind===8){
  const weave=Math.tanh((5-3*r)*sin(phase-Math.floor(2*h/PI)*PI/2))
  return .5+.5*weave*(.83+.17*cos(8*phase))
 }
 phase+=p.fuzz*(1.5*sin(h)+.65*sin(h*.5))
 let v=(.5+.5*sin(phase))**((1-r)*(1+1.5*p.fuzz)+.65*r)
 if(p.kind===2){
  const u=z/p.wavelength+.1*sin(phase), row=u-Math.floor(u), peak=.5+.28*p.droop
  const d=row<peak?(peak-row)/peak:(row-peak)/(1-peak)
  v*=1-.65*p.droop*(.5-.5*cos(PI*d))
 }
 return v
}

function blur(values,sigma){
 const radius=Math.round(3*sigma)
 if(!radius)return values
 const weights=Array.from({length:radius+1},(_,i)=>Math.exp(-.5*(i/sigma)**2))
 const sum=2*weights.reduce((s,w)=>s+w)-1
 return values.map((value,i)=>{
  for(let j=1;j<=radius;j++)
   value+=weights[j]*(values[Math.max(0,i-j)]+values[Math.min(i+j,values.length-1)])
  return value/sum
 })
}

export function paintSwatch(canvas,p,light,dark){
 const ctx=canvas.getContext('2d')
 const width=380, height=216
 const pitch=p.wavelength, layer=Math.max(.06,p.layer_height)
 const span=12, scale=width/span
 const rows=14
 const step=height/rows, count=Math.min(320,Math.ceil(span/.065))
 const profiles=[]
 let max=0,cut=0
 for(let b=0;b<rows;b++){
  const z=p.first_height+(b+.5)*layer
  const phase=PI*((b+1)%2)
  const values=Array.from({length:count+1},(_,i)=>{
   const x=i/count
   let g=Math.max(0,Math.min(1,1.5-2*x))
   if(p.kind===8)g=.5+.32*(g-.5)
   const a=tau*(x*span-z*Math.tan(p.tilt*PI/180))/pitch+phase
   return p.max_amplitude*(b%2?g:1-g)*(.22+.78*ridge(p,a,z))
  })
  const profile=blur(values,p.smoothing*p.nozzle*count/span)
  profile.forEach((v,i)=>{if(v>max){max=v;cut=i}})
  profiles.push(profile)
 }
 ctx.fillStyle='#243936';ctx.fillRect(0,0,canvas.width,height)
 ctx.save();ctx.translate(0,60);ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip()
 // Oblique view, lit along the upper edge of each strand.
 profiles.forEach((profile,b)=>{
  const y=height-step*(b+.5)
  ctx.beginPath()
  profile.forEach((v,i)=>ctx.lineTo(width*i/count,y+v*scale*.45))
  ctx.lineJoin='round'
  ctx.lineWidth=step*1.1;ctx.strokeStyle=b%2?light:dark;ctx.stroke()
  ctx.lineWidth=step*.32;ctx.strokeStyle='#0004';ctx.translate(0,step*.38);ctx.stroke()
  ctx.lineWidth=step*.22;ctx.strokeStyle='#fff5';ctx.translate(0,-step*.6);ctx.stroke()
  ctx.translate(0,step*.22)
 })
 ctx.restore()
 // Cross section through the tallest sample. Dashed datum = original wall.
 const zero=width+80
 ctx.save();ctx.translate(0,60)
 ctx.fillStyle='#d6e3de';ctx.fillRect(width,0,canvas.width-width,height)
 profiles.forEach((profile,b)=>{
  ctx.fillStyle=b%2?light:dark
  const extent=profile[cut]*126/Math.max(.7,p.max_amplitude)
  ctx.fillRect(width+5,height-step*(b+1),zero-width-5+extent,step-.6)
 })
 ctx.save();ctx.setLineDash([5,5]);ctx.strokeStyle='#77928a';ctx.lineWidth=2
 ctx.beginPath();ctx.moveTo(zero,0);ctx.lineTo(zero,height);ctx.stroke();ctx.restore();ctx.restore()
 const en=document.documentElement.lang==='en'
 ctx.fillStyle='#f0f5f3';ctx.fillRect(0,0,600,60)
 ctx.font='bold 23px sans-serif';ctx.fillStyle='#254c42'
 ctx.fillText(en?'Front · 12 mm':'正面 · 12 mm',12,37)
 ctx.fillText(en?'Side · relief →':'侧面 · 外凸 →',391,37)
 ctx.fillStyle='#ef944a'
 ctx.beginPath();ctx.moveTo(cut*width/count-8,46);ctx.lineTo(cut*width/count+8,46)
 ctx.lineTo(cut*width/count,60);ctx.fill()
 return max.toFixed(2)
}
