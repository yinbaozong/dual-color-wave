import {crowd,frame,penCup,target,vase} from './templates.js'
import {paintSwatch} from './swatch.js'
import * as T from 'three'
import {bindLanguage, language, tr} from './language.js'
import {bindWorkspace, localPhoto, printEstimate, selectPane} from './workflow.js'
import {OrbitControls} from './OrbitControls.js'
import {STLLoader} from './STLLoader.js'
const $=id=>document.getElementById(id), q=s=>document.querySelector(s)
const icons={
photos:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M14 8h1',
printer:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM18 11h1',
cube:'M12 2 3 7v10l9 5 9-5V7L12 2M3 7l9 5 9-5M12 12v10',
stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
adjust:'M3 6h5m4 0h9M3 17h10m4 0h4M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
image:'M3 3h18v18H3zM3 17l5-5 4 4 5-6 4 4M8 7h1v1H8z',
reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',replace:'M3 9a9 9 0 0 1 16-3l2 3m0-6v6h-6M21 15a9 9 0 0 1-16 3l-2-3m0 6v-6h6',
help:'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M9.5 9a2.5 2.5 0 1 1 4 2l-1.5 1.5v1M12 16.5v.2',
upload:'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',close:'M5 5l14 14M5 19 19 5',
swap:'M3 8h17l-4-4M21 16H4l4 4',check:'M3 12l6 6L21 5',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
fit:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M8 8h8v8H8z',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
spin:'M8 7C-4 10 3 18 12 18s15-7 4-11M8 3v5H3M12 10v4',
move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
wave:'M2 7q5-5 10 0t10 0M2 12q5-5 10 0t10 0M2 17q5-5 10 0t10 0'}
for(const el of document.querySelectorAll('[data-i]'))el.insertAdjacentHTML('afterbegin','<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+icons[el.dataset.i]+'"/></svg>')
const defaultGamma=.9, defaultTilt=20
const fields={
uv:[['angle_offset','水平位置',-180,180,1,0,'°'],['offset_v','垂直位置',-1,1,.01,0,'%'],['scale_u','横向缩放',.1,3,.01,1,'%'],['scale_v','纵向缩放',.1,3,.01,1,'%'],['rotation','图案旋转',-180,180,1,0,'°'],['gamma','灰度校正',.2,3,.05,defaultGamma,''],['contrast','图案对比度',.5,2,.05,1.2,'']],
surface:[['max_amplitude','凸起高度',.3,4,.01,.6,' mm'],['wavelength','纹路间距',1,6,.01,1.6,' mm'],['tilt','纹路倾角',-80,80,1,defaultTilt,'°'],['roundness','峰形圆润度',0,1,.05,.7,'%'],['droop','绒毛下垂感',0,1,.05,.35,'%']],
print:[['first_height','首层高度 (mm)',.06,.4,.01,.2],['layer_height','普通层高 (mm)',.06,.4,.01,.28]]}
let fuzz=0
for(const [group,list] of Object.entries(fields))for(const [id,name,min,max,step,value] of list){
 let input='<input id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" '
 const host=['gamma','contrast'].includes(id)?'tone':group
 $(host).insertAdjacentHTML('beforeend','<div class="control"><div><label for="'+id+'">'+name+'</label>'+(group==='print'?input+'class="num" type="number"></div>':'<output></output></div>'+input+'type="range">')+'</div>')
}
// Keep the slider as the single source for preview and export.
for(const [id,name,,,,,unit] of [...fields.uv,...fields.surface]){
 const slider=$(id)
 const editor=document.createElement('input')
 editor.type='number'
 editor.className='exact'
 editor.dataset.slider=id
 editor.setAttribute('aria-label',name)
 const output=slider.previousElementSibling.querySelector('output')
 output.replaceChildren(editor,document.createTextNode(unit))
 editor.onchange=()=>{
  if(editor.value!==''){
   slider.value=Number(editor.value)/(unit==='%'?100:1)
   slider.dispatchEvent(new Event('input',{bubbles:true}))
  }
  sync()
 }
 editor.onkeydown=event=>{
  if(event.key==='Enter')editor.blur()
 }
}
const surfaces=[
 ['smooth','平滑',.6,2,'沿灰度连续起伏，不添加周期纹路。'],
 ['micro','微凸',.6,1.6,'连续细纹，适合保留照片轮廓和小字。'],
 ['fur','绒毛',.8,4.8,'波峰逐层错开并向下收尖，适合突出毛簇触感。'],
 ['diamond','菱格',.6,5.2,'交叉的斜纹围出菱形，适合表现规则的几何质感。'],
 ['scale','鱼鳞',.6,4.5,'成排弧纹层叠，适合曲面容器。'],
 ['pearl','珠点',.6,4.2,'在间隔的层上形成错落圆点。'],
 ['chevron','人字',.6,3.8,'反复改变纹路方向，形成折线。'],
 ['check','棋盘',.6,5.6,'方块交替凸起，适合大面积几何装饰。'],
 ['carbon','碳纤维',.8,4.8,'黑灰斜纹，两上两下错位交织。使用灰色和黑色耗材，图片会淡化。']
]
let styleIndex=1,options={},currentResult=null
function hint(el,text){
 const box=$('hint')
 const showTip=()=>{
  if(matchMedia('(hover:none)').matches)return
  const r=el.getBoundingClientRect()
  box.textContent=tr(text);box.hidden=false
  box.style.left=(r.left>245?r.left-235:Math.min(innerWidth-235,r.right+6))+'px'
  box.style.top=Math.max(6,Math.min(innerHeight-box.offsetHeight-6,r.top))+'px'
 }
 el.dataset.hint=text
 el.onmouseenter=el.onfocusin=showTip
 el.onmouseleave=el.onfocusout=()=>box.hidden=true
}
document.addEventListener('scroll',()=>$('hint').hidden=true,true)
for(const [id,text] of Object.entries({
 angle_offset:'沿模型周向移动图片。正面与侧面模式下为水平平移。',
 offset_v:'调整图片上下位置，超出区域按白色处理。',
 scale_u:'单张模式控制宽度，整圈平铺模式会按缩放比例取整数份。',
 scale_v:'调节图案高度，100% 对齐模型全高。',
 rotation:'旋转纹理图案，模型本身不会旋转。',
 gamma:'小于 1 提亮中间灰度，大于 1 压暗。',
 contrast:'放大亮部和暗部的差异。过高时中间灰度细节会减少。',
 max_amplitude:'单层外轮廓向外伸出的最大距离。过大容易形成悬空、毛刺或细碎路径。',
 wavelength:'纹路在模型最宽处的近似周期。数值越大，纹路越疏。',
 roundness:'增大后凸起峰顶更宽、更圆，间距保持原值。',
 droop:'让绒毛凸起朝下逐层收尾。仅在绒毛纹理中生效。',
 tilt:'纹路随高度偏移的角度。0° 为直纹，正负改变方向。',
 first_height:'导出几何和 3MF 的首层共用这个值。更换切片工艺后需要核对。',
 layer_height:'降低层高会增加换色次数，黑白照片的暗部也可能变重。'
}))hint($(id).closest('.control'),text)
surfaces.forEach(([key,label,,,description],i)=>{
 let button=document.createElement('button')
 let svg='<svg viewBox="0 0 80 36" preserveAspectRatio="none"><rect width="80" height="36" fill="#192433"/>'
 if(key==='carbon'){
  svg+='<rect width="80" height="36" fill="#202327"/>'
  for(let y=0;y<6;y++)for(let x=-4;x<14;x++){
   if((x+y+4)%4!==0)continue
   svg+='<rect x="'+x*6+'" y="'+y*6+'" width="11.6" height="5.6" rx="1" fill="#777c81"/>'
   for(let j=1;j<6;j+=2)svg+='<path d="M'+x*6+' '+(y*6+j)+'h11" stroke="#44484b" stroke-width=".7"/>'
  }
 }else for(let y=0;y<36;y+=2){
  let path=''
  for(let x=0;x<=80;x++){
   const a=x*.39,h=y*.31
   let t=i===0?0:i===2?.7:1
   let v=[Math.cos(h),Math.sin(a),Math.sin(a+2*Math.sin(y*7.3)+Math.cos(x)),Math.sin(a)*Math.cos(h),Math.sin(a+2.2*Math.abs(Math.cos(h*.5))),2*(.5+.5*Math.sin(a)*Math.cos(h*.5))**2-1,Math.sin(a+2.4*Math.asin(Math.sin(h*.5))),Math.tanh(3*Math.sin(a))*Math.tanh(3*Math.cos(h))][i]
   path+=(x?'L':'M')+x+' '+(y+1+v*t*2).toFixed(2)
  }
  svg+='<path d="'+path+'" fill="none" stroke="#93dcd6" stroke-width="1.05"/>'
 }
 button.innerHTML=svg+'</svg>'+label
 if(i===styleIndex)button.className='on'
 hint(button,description);$('style').append(button)
})
$('styleHelp').textContent=surfaces[1][4]
hint($('swatch'),'橙色标记处从侧面看，虚线是原墙面。线条越过虚线越远，凸起越明显。')
hint($('thinWall'),'为薄壁杯应用绒毛、平滑和可变线宽。建议在切片器里试两圈墙。')
const nozzleHeights={'0.2':[.12,.12],'0.4':[.28,.2],'0.6':[.32,.24],'0.8':[.4,.32]}
const referenceNozzle=.4
function textureScale(nozzle=$('nozzle').value){
 return +nozzle/referenceNozzle
}
let smoothAmount=.45
const carbonColors=['#939699','#17191b']
let priorColors
function tuneLimits(){
 const scale=textureScale()
 const pitch=$('wavelength')
 pitch.min=((styleIndex===8?3.2:1)*scale).toFixed(2)
 pitch.max=((styleIndex===1?2.5:6)*scale).toFixed(2)
 const relief=$('max_amplitude')
 const nozzle=+$('nozzle').value
 relief.min=(.3*scale).toFixed(2)
 relief.max=(styleIndex===2?Math.min(4,7.5*nozzle):5*nozzle).toFixed(2)
}
function applySurface(i,amp,spacing,roundness=.7,droop=.35,smoothing=.45){
 const scale=textureScale()
 const colors=[$('color1'),$('color2')]
 if(i===8&&styleIndex!==8){
  priorColors=colors.map(el=>el.value)
  colors.forEach((el,k)=>el.value=carbonColors[k])
 }else if(i!==8&&styleIndex===8&&colors.every((el,k)=>el.value===carbonColors[k])){
  colors.forEach((el,k)=>el.value=priorColors[k])
 }
 styleIndex=i;fuzz=i===2?1:0
 ;[...$('style').children].forEach((button,k)=>button.classList.toggle('on',k===i))
 tuneLimits()
 $('wavelength').value=(spacing*scale).toFixed(2)
 tuneLimits()
 $('max_amplitude').value=(amp*scale).toFixed(2)
 $('roundness').value=roundness;$('droop').value=droop;smoothAmount=smoothing
 $('tilt').value=defaultTilt
 $('styleHelp').textContent=tr(surfaces[i][4])
 sync()
}
$('thinWall').onclick=()=>{
 $('wall_generator').value='arachne';$('gap_filter').checked=false
 applySurface(2,.8,4.8,.35,.85,.45)
}
function chooseNozzle(value){
 const [height,first]=nozzleHeights[value]
 const previous=$('nozzle').dataset.previous||referenceNozzle
 const ratio=textureScale(value)/textureScale(previous)
 const nextPitch=+$('wavelength').value*ratio
 const nextRelief=+$('max_amplitude').value*ratio
 const width=$('line_width')
 const nextWidth=+width.value*ratio
 width.min=(.8*value).toFixed(2)
 width.max=(1.6*value).toFixed(2)
 width.value=Math.min(+width.max,Math.max(+width.min,nextWidth)).toFixed(2)
 $('nozzle').value=value
 $('nozzle').dataset.previous=value
 $('layer_height').value=height
 $('first_height').value=first
 tuneLimits()
 $('wavelength').value=nextPitch.toFixed(2)
 tuneLimits()
 $('max_amplitude').value=nextRelief.toFixed(2)
}
function setProcesses(){
 const machine=$('machine').value,items=options[machine]?.processes||{}
 $('process').replaceChildren()
 for(const [key,[h]] of Object.entries(items))$('process').add(new Option(key,key))
 const matched=Object.keys(items).find(k=>items[k][0]===+$('layer_height').value)
 if(matched)$('process').value=matched
 else if(machine){
  const closest=Object.keys(items).sort((a,b)=>Math.abs(items[a][0]-$('layer_height').value)-Math.abs(items[b][0]-$('layer_height').value))[0]
  if(closest)$('process').value=closest
 }
 $('process').hidden=!machine||$('format').value!=='bambu'
}
const isStatic = !!document.querySelector('meta[name="static-studio"]')
let worker, workerReady=false, startupTimer, workerSerial=0, onProgress=()=>{}
const pending=new Map()
const progress=$('loadState').querySelector('progress')
function working(active,cancellable=false){
 $('loadState').hidden=!active
 $('cancelWork').hidden=!cancellable
 $('tryPrint').disabled=active
 $('save').setAttribute('aria-busy',String(active))
 progress.removeAttribute('value')
}
$('cancelWork').onclick=()=>resetWorker(Error(tr('已取消，设置已保留。','Cancelled. Your settings are intact.')))
function resetWorker(error){
 clearTimeout(startupTimer)
 if(worker){
  worker.onmessage=worker.onerror=worker.onmessageerror=null
  worker.terminate()
 }
 worker=null
 workerReady=false
 // Generated files live in the worker. Do not link to stale meshes after a reset.
 currentResult=null
 $('mesh').disabled=true
 if(mode===2)show(0)
 for(const task of pending.values())task.reject(error)
 pending.clear()
}
function browserTask(action,payload={},transfer=[]){
 if(!worker){
  worker=new Worker('./browser-worker.js')
  startupTimer=setTimeout(()=>resetWorker(Error(tr('计算模块连接超时。请重试，或使用本地版导出。'))),120000)
  worker.onmessage=({data})=>{
   if(data.ready){
    clearTimeout(startupTimer)
    workerReady=true
    return
   }
   if(data.startupError){
    resetWorker(Error(tr('计算模块未能启动。请重试，或使用本地版导出。')))
    return
   }
   if(data.progress)return onProgress(data.progress)
   const task=pending.get(data.id)
   if(!task)return
   pending.delete(data.id)
   if(data.error)task.reject(Error(data.error))
   else task.resolve(data)
  }
  worker.onerror=()=>resetWorker(Error(tr('计算模块未能启动。请重试，或使用本地版导出。')))
  worker.onmessageerror=worker.onerror
 }
 return new Promise((resolve,reject)=>{
  const id=++workerSerial
  pending.set(id,{resolve,reject})
  if(action==='model'||action==='run')working(true,true)
  worker.postMessage({id,action,payload,language},transfer)
 })
}
async function outputBlob(name){
 if(isStatic)return new Blob([(await browserTask('file',{name})).bytes])
 const response=await fetch('/file?name='+name)
 if(!response.ok)throw Error(tr('读取文件失败'))
 return response.blob()
}
function changeFormat(){
 const bambu=$('format').value==='bambu'
 $('wallSettings').hidden=!bambu
 $('machineLabel').hidden=$('machine').hidden=!bambu||!Object.keys(options).length
 $('process').hidden=!bambu||!$('machine').value
 $('formatHelp').textContent=bambu?tr('在 Bambu Studio 中打开为项目，并核对层高与耗材。'):tr('通用文件只带模型和颜色。请在切片器核对层高、擦拭塔和空驶路径。','Generic exports contain geometry and colors. Check layer heights, wipe tower and travel paths in your slicer.')
}
$('format').onchange=()=>{changeFormat();sync()}
async function addDownload(parent,name,label,filename=name,automatic=false){
 const link=document.createElement('a')
 link.textContent=tr(label)
 link.dataset.translation=label
 link.download=filename
 if(isStatic){
  link.href='#'
  link.onclick=async event=>{
   event.preventDefault()
   try{
    const url=URL.createObjectURL(await outputBlob(name))
    const download=document.createElement('a')
    download.href=url;download.download=filename;download.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
   }catch(error){$('info').textContent=error.message}
  }
 }else link.href='/file?name='+name
 parent.append(link)
 if(automatic)link.click()
}
const lastPrinterKey='weave-last-printer'
function rememberPrinter(){
 try {
  localStorage.setItem(lastPrinterKey,$('machine').value)
 } catch {
  // Printing is still available when browser storage is disabled.
 }
}
function printerList(selected){
 const machine=$('machine')
 machine.replaceChildren()
 const models=[...new Set(Object.values(options).map(profile=>profile.model))].sort()
 for(const model of models){
  const keys=Object.keys(options).filter(key=>options[key].model===model)
  const exact=keys.find(key=>key===model+' '+$('nozzle').value+' nozzle')
  const key=options[selected]?.model===model?selected:exact||keys.find(k=>options[k].nozzle===+$('nozzle').value)
  // Keep every model visible. If this nozzle variant is absent, selecting the model
  // uses its 0.4 mm variant or the closest available size.
  const fallback=keys.find(k=>options[k].nozzle===referenceNozzle)
   ||keys.reduce((a,b)=>Math.abs(options[a].nozzle-referenceNozzle)<=Math.abs(options[b].nozzle-referenceNozzle)?a:b)
  const label=model.replace('Bambu Lab ','')
  machine.add(new Option(key?label:`${label} · ${options[fallback].nozzle} mm`,key||fallback))
 }
 if(options[selected])machine.value=selected
}
async function initProfiles(){
 const url=isStatic?'./studio/printers.json'+new URL(import.meta.url).search:'/profiles'
 const data=await fetch(url).then(res=>res.ok?res.json():null).catch(()=>null)
 options=data?.options||{}
 let saved=null
 try {saved=localStorage.getItem(lastPrinterKey)} catch {}
 const fallback=isStatic?'Bambu Lab A1 0.4 nozzle':data?.recent
 const selected=options[saved]?saved:options[fallback]?fallback:'Bambu Lab A1 0.4 nozzle'
 if(options[selected])chooseNozzle(String(options[selected].nozzle))
 printerList(selected)
 setProcesses();changeFormat()
}
$('machine').onchange=()=>{
 const selected=$('machine').value
 const nozzle=String(options[selected].nozzle)
 if(nozzle!==$('nozzle').value){
  chooseNozzle(nozzle)
  printerList(selected)
 }
 rememberPrinter()
 setProcesses();sync()
}
$('nozzle').onchange=()=>{
 const profile=options[$('machine').value],value=$('nozzle').value
 const match=Object.keys(options).find(key=>options[key].model===profile?.model&&options[key].nozzle===+value)
 if(profile&&!match&&$('format').value==='bambu'){
  $('nozzle').value=String(profile.nozzle)
  alert(tr('没有匹配的机型预设，请先选择通用。','No matching printer profile. Select Generic first.'))
  sync();return
 }
 chooseNozzle(value)
 printerList(match)
 if($('format').value==='bambu')rememberPrinter()
 setProcesses();changeFormat();sync()
}
$('process').onchange=()=>{
 const pair=options[$('machine').value].processes[$('process').value]
 $('layer_height').value=pair[0];$('first_height').value=pair[1];sync()
}
const palettes={mono:['#ffffff','#111111'],ink:['#f9eed7','#123f48']}
for(const [id,colors] of Object.entries(palettes)){
 $(id).onclick=()=>{
  ;[$('color1').value,$('color2').value]=colors
  if(id==='mono'){
   const [height,first]=nozzleHeights[$('nozzle').value]
   const profile=$('format').value==='bambu'?options[$('machine').value]:null
   $('layer_height').value=Math.min(height,profile?.max??height)
   $('first_height').value=first
   $('gamma').value=chart?1:defaultGamma;$('contrast').value=1
   setProcesses()
  }
  sync()
 }
}
function updatePrintGuide(){
 for(const [id,colors] of Object.entries(palettes)){
  const active=colors.every((color,i)=>$('color'+(i+1)).value===color)
  $(id).classList.toggle('chosen',active)
  $(id).setAttribute('aria-pressed',active)
 }
 const guide=$('layerGuide'),nozzle=+$('nozzle').value
 const low=+$('layer_height').value<.28
 guide.classList.toggle('warn',low&&nozzle>=.4)
 guide.textContent=nozzle===.2
  ?tr('0.2 mm 喷嘴请按工艺层高打印。黑白照片偏暗时可调低灰度校正。','Follow the 0.2 mm nozzle profile. Lower gamma if monochrome prints look dark.')
  :low?tr('黑白照片用低层高可能偏暗。工艺允许时，试用 0.28 mm 后重新导出。','Low layers may darken monochrome prints. Try 0.28 mm if supported and export again.')
  :tr('黑白照片建议从 0.28 mm 起试。先平视看灰阶，偏暗时可调低灰度校正。','Try 0.28 mm for monochrome. View straight on and lower gamma if needed.')
}
function warnings(){
 const profile=$('format').value==='bambu'?options[$('machine').value]:null,messages=[]
 const nozzle=+$('nozzle').value
 const {min,max}=profile||{min:+(nozzle*.2).toFixed(3),max:+(nozzle*.7).toFixed(3)}
 if(['first_height','layer_height'].some(key=>+$(key).value<min||+$(key).value>max))
  messages.push(tr(`参考层高范围 ${min}–${max} mm。请核对喷嘴工艺。`,`Suggested range ${min}–${max} mm. Verify the nozzle profile.`))
 $('caution').textContent=messages.join(' ')
 $('changes').classList.toggle('warn',!!messages.length)
 if(messages.length)$('changes').textContent+=' '+messages[0]
}

const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,10000),renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
const canvas=renderer.domElement,view=$('view')
view.append(canvas)
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
camera.up.set(0,0,1)
const controls=new OrbitControls(camera,canvas)
controls.autoRotateSpeed=1
const grid=new T.GridHelper(800,80,0x74eade,0x7895b8)
function setTheme(day){
 document.body.classList.toggle('day',day)
 $('theme').title=tr('切换日夜模式','Toggle light / dark mode')
 $('theme').setAttribute('aria-label',$('theme').title)
 $('theme').setAttribute('aria-pressed',String(!day))
 grid.material.opacity=day?.19:.16
}
let theme
try{theme=localStorage.getItem('studioTheme')}catch{}
setTheme(theme?theme==='day':!matchMedia('(prefers-color-scheme: dark)').matches)
$('theme').onclick=()=>{
 const day=!document.body.classList.contains('day')
 setTheme(day)
 try{localStorage.setItem('studioTheme',day?'day':'night')}catch{}
 draw()
}
grid.rotation.x=Math.PI/2
grid.material.transparent=true
const shadowCanvas=document.createElement('canvas')
shadowCanvas.width=shadowCanvas.height=256
let ctx=shadowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(128,128,0,128,128,128)
gradient.addColorStop(0,'#14272bcc');gradient.addColorStop(.48,'#192b3035');gradient.addColorStop(1,'#13232800')
ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256)
const shadow=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}))
const light=new T.DirectionalLight(0xffffff,2.4)
light.position.set(-40,-70,90)
scene.add(grid,shadow,light,new T.HemisphereLight(0xffffff,0xbec3ce,1.65))
let model,size,distance,texture,modelBlob,imageBlob,mode=0,mapping=0,drag=false,start,busy=false,version=0
const actual=new T.Group()
scene.add(actual)
const uniforms={}
for(const k of 'mapTex dims bright dark plain mapping angle_offset offset_v scale_u scale_v rotation gamma flip_u flip_v invert contrast first_height layer_height max_amplitude wavelength tilt fuzz kind roundness droop wrapMode smoothing nozzle photo'.split(' '))uniforms[k]={value:0}
const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
vertexShader:`varying vec3 pos,n;
void main(){pos=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 pos,n;
uniform vec3 dims,bright,dark;
uniform sampler2D mapTex;
uniform float plain,mapping,angle_offset,offset_v,scale_u,scale_v,rotation,gamma,flip_u,flip_v,invert,contrast,first_height,layer_height,max_amplitude,wavelength,tilt,fuzz,kind,roundness,droop,wrapMode,smoothing,nozzle,photo;
float readGray(float x,float y,float width,float a){
 vec2 uv=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(x,y)/vec2(width,scale_v)+.5;
 if(mapping==0.&&wrapMode==2.)uv.x=fract(uv.x);
 uv=mix(uv,1.-uv,vec2(flip_u,flip_v));
 float gray=texture2D(mapTex,uv).r;
 vec2 edge=.5-abs(uv-.5);
 if(mapping==0.&&wrapMode<2.){
  float margin=wrapMode==1.?edge.y:min(min(edge.x,edge.y),.5-abs(x));
  return mix(1.,gray,smoothstep(0.,.025,margin));
 }
 return min(edge.x,edge.y)<0.?1.:gray;
}
void main(){
float theta=atan(pos.y,pos.x);
float u=mapping==0.?fract(theta/6.2831853+angle_offset/360.):(mapping==1.?pos.x/dims.x:pos.y/dims.y)+.5+angle_offset/360.;
float a=radians(rotation);
bool tiled=mapping==0.&&wrapMode==1.;
float count=tiled?max(1.,floor(1./scale_u+.5)):1.;
float x=mapping==0.&&wrapMode<2.?fract((u+.25)*count+.5)-.5:u-.5;
float y=pos.z/dims.z-.5-offset_v;
if(photo>0.){
 x=pos.x/(dims.x-6.)+angle_offset/360.;
 y=(pos.z-.5*dims.z)/(dims.z-6.)-offset_v;
 theta=0.;
}
float g=readGray(x,y,tiled?1.:scale_u,a);
if(tiled)g=mix(g,readGray(-x,y,1.,a),.5*smoothstep(.43,.5,abs(x)));
g=pow(mix(g,1.-g,invert),gamma);
vec3 N=normalize(n),V=normalize(cameraPosition-pos);
float z=pos.z<first_height ? pos.z/first_height : 1.+(pos.z-first_height)/layer_height;
g=clamp((g-.5)*contrast+.5,0.,1.);
float b=floor(z);
float cycles=max(1.,floor(1.5707963*(dims.x+dims.y)/wavelength+.5));
float rate=6.2831853*tan(radians(tilt))/wavelength;
float phase=(photo>0.?6.2831853*pos.x/wavelength:theta*cycles)-pos.z*rate;
float attenuation=1.-smoothstep(.12,.84,fwidth(z));
float detail=1.-smoothstep(1.,5.,fwidth(phase));
float h=6.2831853*pos.z/wavelength;
float fly=sin(13.*theta+h*.5)*.65+1.5*sin(h);
if(kind==4.)phase+=2.2*abs(cos(h*.5));
if(kind==6.)phase+=2.4*asin(sin(h*.5));

float offset=mod(b,2.)*3.14159265;
phase+=offset*attenuation;
float pattern=phase+fuzz*fly;
float peakHeight=pow(.5+.5*sin(pattern),mix(1.+1.5*fuzz,.65,roundness));
if(kind==0.)peakHeight=.5;
if(kind==3.)peakHeight=pow(.5+.5*sin(phase)*cos(h),1.6-roundness);
if(kind==5.)peakHeight=pow(.5+.5*sin(phase)*cos(h*.5),3.-1.5*roundness);
if(kind==7.){
 float k=5.-3.*roundness;
 peakHeight=.5+.5*tanh(k*sin(phase))*tanh(k*cos(h));
}
if(kind==8.){
 float row=floor(2.*h/3.14159265);
 float weave=tanh((5.-3.*roundness)*sin(phase-row*1.57079633));
 peakHeight=.5+.5*weave*(.83+.17*cos(8.*phase));
 g=.5+.32*(g-.5);
}
if(kind==2.){
 float row=fract(h/6.2831853+.1*sin(pattern));
 float peak=.5+.28*droop;
 float d=row<peak?(peak-row)/peak:(row-peak)/(1.-peak);
 float envelope=.5+.5*cos(3.14159265*d);
 peakHeight*=1.-.65*droop*(1.-envelope);
}
float blur=6.2831853*nozzle*smoothing/(photo>0.?wavelength:max(.01,6.2831853*length(pos.xy)/cycles));
float ridge=(2.*peakHeight-1.)*exp(-.5*blur*blur);
float band=-cos(3.14159265*(z+.5));
float line=cos(6.2831853*z)*attenuation;
float strength=2.*max_amplitude/(.37+max_amplitude);
if(photo>0.&&kind!=8.)ridge*=.45;
float tone=clamp(.5+(g-.5)*min(1.,.22+strength)+ridge*(kind==8.?.36:.115)*strength*detail,0.,1.);
tone=mix(tone,step(.0,band),attenuation*.83);
float relief=detail*strength*(.22*ridge);
vec3 base=mix(dark,bright,tone)*(1.+relief-.11*line);
if(photo>0.&&(pos.y>1.01-.5*dims.y||abs(pos.x)>.5*dims.x-3.||abs(pos.z-.5*dims.z)>.5*dims.z-3.))
 base=mix(dark,bright,.5+.35*attenuation*band);
if(plain>0.)base=vec3(.68,.71,.72);
float key=dot(N,normalize(vec3(-.6,-.75,.85)));
float facing=max(0.,dot(N,V));
float shade=.43+.61*max(key,0.)+.14*facing+.16*N.z;
gl_FragColor=vec4(base*shade+.035*pow(1.-facing,3.),1.);
#include <colorspace_fragment>
}`})
function draw(){
 // Keep the depth buffer precise enough to separate the inner and outer wall
 // on a phone, where fitting a tall vase puts the camera several hundred mm away.
 const d=controls.getDistance()
 const near=Math.max(.01,d*.004)
 if(Math.abs(camera.near-near)>near*.01){
  camera.near=near
  camera.updateProjectionMatrix()
 }
 renderer.render(scene,camera)
 $('zoom').textContent=Math.round(100*distance/d)+'%'
}
const braceMaterial=new T.MeshStandardMaterial({color:0x9eaeb0,roughness:.85})
function addFrameBraces(frameModel,dimensions){
 const face=dimensions.y/2
 const ribCenter=dimensions.x/2-1.35
 const axes=new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0))
 for(const sideX of [-1,1])for(const sideY of [-1,1]){
  const ribProfile=new T.Shape()
  const inner=sideY*(face+.8)
  ribProfile.moveTo(inner,0)
  ribProfile.lineTo(sideY*(face+16),0)
  ribProfile.lineTo(sideY*(face+2.6),32)
  ribProfile.lineTo(inner,32)
  ribProfile.closePath()
  const rib=new T.ExtrudeGeometry(ribProfile,{depth:2.2,bevelEnabled:false})
  rib.applyMatrix4(axes)
  rib.translate(sideX*ribCenter-1.1,0,0)
  frameModel.add(new T.Mesh(rib,braceMaterial))
  for(const height of [0,7.5,15,22.5,30,31.6]){
   const tab=new T.Mesh(new T.BoxGeometry(1,1.3,1),braceMaterial)
   tab.position.set(sideX*ribCenter,sideY*(face+.4),height)
   tab.userData.snapTab=height===0?'base':'upper'
   frameModel.add(tab)
  }
 }
}
function fit(){
 // Reserve the space occupied by both floating toolbars, even in short viewports.
 const height=view.clientHeight
 const available=Math.max(.42,Math.min(.82,1-2*Math.max(q('.modes').offsetTop+q('.modes').offsetHeight,height-$('tools').offsetTop)/height))
 const vertical=template===frameTemplate ? 1.82*size.z : 1.72*size.z+.8*size.y
 distance=Math.max(size.z*2.68,vertical/available,Math.hypot(size.x,size.y)*(template===frameTemplate?2.15:1.5)/camera.aspect)
 controls.target.set(0,0,size.z*.49)
 if(template===frameTemplate){controls.target.z=size.z*.5;camera.position.set(size.z>150&&$('frame_braces').checked?distance*.2:0,-distance,size.z*.5)}
 else camera.position.set(0,-distance*.97077,controls.target.z+distance*.24)
 controls.update();draw()
}
new ResizeObserver(()=>{camera.aspect=view.clientWidth/view.clientHeight;camera.updateProjectionMatrix();renderer.setSize(view.clientWidth,view.clientHeight);if(model)fit()}).observe(view)
controls.addEventListener('change',draw)
function spin(){if(controls.autoRotate){controls.update();requestAnimationFrame(spin)}}
function show(i){
 mode=i;model.visible=i!==2;actual.visible=i===2;uniforms.plain.value=i===1?1:0
 ;[...q('.modes').children].forEach((b,k)=>{
  b.classList.toggle('on',i===k);b.setAttribute('aria-pressed',String(i===k))
 })
 draw()
}
let lastSwatch='',lastPeak
function updateSwatch(){
 $('wrapOptions').hidden=mapping!==0
 const count=Math.max(1,Math.round(1/+$('scale_u').value))
 $('wrapNote').textContent=$('wrap_mode').value==='blend'?tr(`整圈 ${count} 份 · 边缘渐变衔接`,`${count} copies per turn · blended edges`):''
 $('wallNote').textContent=$('wall_generator').value==='arachne'?tr('薄壁杯建议先试两圈墙，检查墙间碎线。','For thin cups try two walls and check for short infill paths.'):''
 const gap=(2*+$('nozzle').value).toFixed(1)
 $('gapNote').textContent=$('gap_filter').checked?tr(`阈值 ${gap} mm。可能留下空隙，不建议用于密封件。`,`${gap} mm threshold. May leave voids. Avoid for sealed parts.`):''
 const params=Object.fromEntries(Object.keys(uniforms).map(k=>[k,uniforms[k].value]))
 const key=[language,params.kind,params.nozzle,params.wavelength,params.max_amplitude,params.roundness,
  params.droop,params.tilt,params.smoothing,params.first_height,params.layer_height,
  $('color1').value,$('color2').value].join('/')
 if(key!==lastSwatch){
  lastPeak=paintSwatch($('sample'),params,$('color1').value,$('color2').value)
  lastSwatch=key
 }
 const result=lastPeak
 $('swatchScale').textContent=styleIndex===0?'':tr(`间距 ${params.wavelength} mm`,`Pitch ${params.wavelength} mm`)
 $('sampleCaption').textContent=tr(`向外凸起约 ${result} mm · 不含实际下坠`,`Sample peak ${result} mm · excludes physical sag`)
}
function sync(){
 tuneLimits()
 version++
 $('mesh').disabled=true
 if($('loadState').hidden)$('info').textContent=''
 for(const [id,,,,,,unit] of Object.values(fields).flat()){
  let el=$(id),v=+el.value
  if(el.type==='range'){
   el.style.setProperty('--p',100*(v-el.min)/(el.max-el.min)+'%')
   const editor=el.previousElementSibling.querySelector('.exact')
   const factor=unit==='%'?100:1
   for(const key of ['min','max','step','value'])editor[key]=+(el[key]*factor).toFixed(3)
   editor.setAttribute('aria-label',el.previousElementSibling.querySelector('label').textContent)
  }
  if(uniforms[id])uniforms[id].value=v
 }
 for(const k of ['flip_u','flip_v','invert'])uniforms[k].value=+$(k).checked
 for(const [key,id] of [['bright','color1'],['dark','color2']]){
  uniforms[key].value=new T.Color($(id).value)
  $(id).parentNode.lastChild.textContent=$(id).value.toUpperCase()
 }
 $('gradient').style.background='linear-gradient(90deg,'+$('color1').value+','+$('color2').value+')'
 $('droop').closest('.control').hidden=styleIndex!==2;
 uniforms.kind.value=styleIndex;uniforms.fuzz.value=fuzz;uniforms.mapping.value=mapping;uniforms.mapTex.value=texture;uniforms.dims.value=size
 uniforms.photo.value=+(template===frameTemplate)
 updateGuide()
 uniforms.nozzle.value=+$('nozzle').value
 uniforms.wrapMode.value=$('wrap_mode').selectedIndex
 uniforms.smoothing.value=smoothAmount
 updateSwatch()
 if(model){
 // Same float32 STL rounding allowance as the geometry generator, in mm.
 const heightTolerance=Math.max(1e-6,size.z*2**-23)
 let layers=1+Math.max(0,Math.ceil((size.z-$('first_height').value-heightTolerance)/$('layer_height').value))
 updateLayerNote(layers)
 show(0)
 }
}
function exportSummary(stats, outdated){
 if(outdated)return tr('参数已变更 · 上次导出')
 if(stats.invalid_inner||stats.skipped)return tr('轮廓异常，请检查切片')
 return tr(`已生成 ${stats.layers} 层 · 整层交替`, `Generated ${stats.layers} layers · alternating colors`)
}
function reliefSummary(count){
 return tr(` · ${count} 处已减弱凸起`, ` · Reduced relief on ${count} contours`)
}
let lastPreviewLayers;
function updateLayerNote(layers = lastPreviewLayers){
 if(layers===undefined)return
 lastPreviewLayers=layers
 updatePrintGuide()
 const first=$('first_height').value, regular=$('layer_height').value
 const suffix=$('format').value==='generic'
  ? tr('手动匹配层高，关闭自适应层高。','Match layer heights and disable adaptive layers.')
    +(template===frameTemplate?' '+tr('相框请在切片器开启 5 mm 外侧防翘边。','For photo frames, enable a 5 mm outer brim in your slicer.'):'')
  : tr('写入 3MF 工程。关闭自适应层高。','Written to the 3MF project. Disable adaptive layers.')
 $('changes').textContent=tr(`${layers} 层 · 首层 ${first} / 普通 ${regular} mm。`, `${layers} layers · first ${first} / regular ${regular} mm. `)+suffix
 warnings()
 printEstimate(layers)
 if(Number.isFinite(layers)&&layers>=2)$('changes').textContent+=tr(` 预计换色 ${layers-1} 次，实际以切片为准。`,` About ${layers-1} changes. Verify in your slicer.`)
 else $('changes').textContent=tr('请检查首层和普通层高。','Check both layer heights.')
}
const frameTemplate=0, cupTemplate=1, vaseTemplate=2
let sampleName='怪兽合照.png',template=vaseTemplate,chart=false,pitchChosen=false
const modelNames=['立式相框.stl','旋纹笔筒.stl','花瓶.stl']
let vaseProfile, vaseShape='slim'
const vaseTips={
 slim:['高肩窄底。把画面放在较直的瓶身，接缝留在背面。','Place the image below the high shoulder and the seam at the back.'],
 bloom:['细颈撇口。让主体落在瓶腹，细枝向上延伸。','Keep the subject on the belly. Fine stems can extend up the flared neck.'],
 quilt:['瓶身自带菱纹。建议搭配平滑纹理和大轮廓图案。','Built-in diamond relief. Try Smooth with a bold motif.'],
}
async function roundVase(style){
 if(!vaseProfile){
  const response=await fetch('./studio/vase-profile.json'+new URL(import.meta.url).search)
  if(!response.ok)throw Error(tr('花瓶轮廓加载失败，请重试。','Could not load the vase profile. Try again.'))
  vaseProfile=await response.json()
 }
 return vase(vaseProfile,style)
}
let previousLength='120 mm'
let sourceImage,frameSideways=false
async function useImage(sideways){
 if(sideways&&!sourceImage.rotated){
  const canvas=document.createElement('canvas')
  canvas.width=sourceImage.element.naturalHeight
  canvas.height=sourceImage.element.naturalWidth
  const ctx=canvas.getContext('2d')
  ctx.translate(canvas.width,0)
  ctx.rotate(Math.PI/2)
  ctx.drawImage(sourceImage.element,0,0)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error(tr('无法旋转图片。','Could not rotate the image.'))
  sourceImage.rotated={element:canvas,blob}
 }
 const selected=sideways?sourceImage.rotated:sourceImage
 if(imageBlob===selected.blob)return
 texture?.dispose()
 texture=new T.Texture(selected.element)
 texture.needsUpdate=true
 imageBlob=selected.blob
}
function pitchChoices(){
 const values=styleIndex===8?[3.2,4,4.8,6]:styleIndex===1?[1,1.4,1.6,2.5]:[1,1.6,2.5,4.8]
 return values.map(value=>+(value*textureScale()).toFixed(2))
}
function updateGuide(){
 const pitch=+$('wavelength').value
 const pitches=pitchChoices()
 const idx=pitches.indexOf(pitch)
 $('reliefGuide').textContent=styleIndex===0?tr('平滑模式的理论最大外凸约为设定值的 61%。','Smooth mode peaks at about 61% of the setting.'):''
 for(const id of ['wavelength','tilt','roundness'])$(id).closest('.control').hidden=styleIndex===0
 $('pitch').hidden=$('pitchNote').hidden=styleIndex===0
 const labels=styleIndex===8?tr('密织 紧致 标准 宽织','Dense Tight Regular Wide'):tr('精细 细腻 均衡 质感','Fine Soft Even Bold')
 ;[...$('pitch').children].forEach((el,i)=>{
  el.classList.toggle('chosen',i===idx)
  el.firstChild.textContent=labels.split(' ')[i]
  el.lastChild.textContent=pitches[i]+' mm'
 })
 $('pitchNote').textContent=styleIndex===8?tr('每格约 ','Each cell ≈ ')+(pitch/4).toFixed(2)+' mm':pitch/textureScale()<1.4?tr('细节优先 · 适合照片和小字'):pitch/textureScale()<2.3?tr('兼顾灰度过渡和纹理'):tr('波峰更明显 · 适合大图案和编织')
 if(!size)return
 const h=size.z-(template===frameTemplate?6:0)
 const pairs=Math.floor(h/(2*Math.max(.06,+$('layer_height').value)))
 const flat=pairs<70||size.z<Math.max(size.x,size.y)*.18
 $('suitability').classList.toggle('warn',flat)
 $('suitability').textContent=tr(`约 ${pairs} 对亮暗层 · `,`~${pairs} layer pairs · `)+(flat?tr('侧面偏矮，细节容易丢失。建议竖放或使用相框。'):tr('高而连续的侧壁更适合灰度成像。'))
 $('frameInfo').textContent=tr('画芯','Print')+' '+(size.x-6).toFixed(1)+' × '+h.toFixed(1)+' mm · '+tr('边宽 3 mm · 板厚 3 mm · 框厚 4 mm')
 $('mapping').hidden=template===frameTemplate
 $('frameOptions').hidden=template!==frameTemplate
 $('orientationHelp').hidden=!(sourceImage?.element.naturalHeight>sourceImage?.element.naturalWidth)
 $('modelFile').hidden=template>=0
 $('presetInfo').hidden=template<=0
 $('vaseOptions').hidden=template!==vaseTemplate
 $('presetInfo').textContent=tr('尺寸 ','Size ')+$('dims').textContent
 if(template===vaseTemplate){
  for(const button of $('vaseOptions').children)button.classList.toggle('on',button.dataset.shape===vaseShape)
  $('suitability').textContent=tr(...vaseTips[vaseShape])
 }
 for(const button of document.querySelectorAll('#templates button,#vaseOptions button,#examples button,#pitch button,#style button,#mapping button')){
  button.setAttribute('aria-pressed',String(button.matches('.on,.chosen')))
 }
 const photo=template===frameTemplate
 $('speedNote').textContent=photo
  ?tr('相框限速 · 外墙 80、内墙 200、空驶 500 mm/s · 加速度上限 5000 mm/s²')
  :tr('速度和加速度沿用所选切片工艺。')
 $('textureNotice').hidden=styleIndex!==8
 const braced=template===frameTemplate&&size.z>150.0001&&$('frame_braces').checked
 $('braceHelp').hidden=!braced
 if(model){
  const first=+$('first_height').value
  for(const part of model.children){
   part.visible=braced
   if(part.userData.snapTab){
    part.scale.x=Math.max(.68,1.35*+$('nozzle').value)
    part.scale.z=part.userData.snapTab==='base'?first:.7
    if(part.userData.snapTab==='base')part.position.z=first/2
   }
  }
  $('dims').textContent=[size.x,braced?size.y+32:size.y,size.z].map(x=>+x.toFixed(1)).join(' × ')+' mm'
 }
 $('chartNote').hidden=!chart
 if(template>=0)$('mn').textContent=tr(modelNames[template])
 if(chart)$('pn').textContent=tr('灰度测试卡')+'.png'
}
;[...$('pitch').children].forEach((el,i)=>{
 el.append(document.createTextNode(''),document.createElement('span'))
 el.onclick=()=>{pitchChosen=true;$('wavelength').value=pitchChoices()[i];sync()}
})
;[...$('templates').children].forEach((el,i)=>el.onclick=()=>load('model',null,i))
for(const button of $('vaseOptions').children){
 button.onclick=()=>load('model',null,vaseTemplate,button.dataset.shape)
}
$('length').onchange=()=>load('model',null,frameTemplate)
$('frameOrientation').onchange=()=>{
 if(busy){
  $('frameOrientation').value=frameSideways?'side':'original'
  return
 }
 load('model',null,frameTemplate)
}
$('chart').onclick=()=>load('image',null,1)
$('mountain').onclick=()=>load('image',null,2)
$('crowd').onclick=()=>load('image')

function translateProgress(message){
 const match=message.match(/截面 (\d+) \/ (\d+)/)
 if(match)return tr(match[0],`Cross sections ${match[1]} / ${match[2]}`)
 return tr('正在生成双色 3MF…')
}
function landscape(){
 const c=document.createElement('canvas'),p=c.getContext('2d')
 c.width=2048;c.height=1024
 p.fillStyle='#fafafa';p.fillRect(0,0,2048,1024)
 p.fillStyle='#777';p.beginPath();p.arc(1460,328,76,0,7);p.fill()
 let seed=32
 function rand(){return (seed=seed*16807%2147483647)/2147483647}
 for(let j=0;j<6;j++){
  let gray=[204,170,125,82,42,9][j],noise=0
  p.fillStyle='rgb('+[gray,gray,gray]+')'
  for(let x=0;x<2048;x++){
   noise=noise*.96+rand()*5-2.5
   let y=442+j*86+84*Math.sin(x*.01227+2*j)+30*Math.cos(x*.031+3*j)+noise
   p.fillRect(x,y,1,1024)
   if(j>2&&rand()<.083){
    let h=15+rand()**3*(j-2)*52
    p.fillRect(x-1,y-h,2,h+10)
    for(let k=1;k<h;k+=2){
     let w=k*.21*rand()
     p.beginPath();p.moveTo(x-w,y-h+k);p.lineTo(x,y-h+k-10);p.lineTo(x+w,y-h+k+3);p.fill()
    }
   }
  }
 }
 return new Promise(r=>c.toBlob(r))
}
async function request(url,file){
 if(isStatic){
  if(url==='/model'&&/\.stl$/i.test(file.name))return file
  const bytes=await file.arrayBuffer()
  const format=file?.name.split('.').pop().toLowerCase()
  const result=await browserTask(url.slice(1),{bytes,format},bytes?[bytes]:[])
  return new Blob([result.bytes], {type:url==='/image'?'image/png':'application/octet-stream'})
 }
 let res=await fetch(url,file?{method:'POST',body:file,headers:{Format:file.name.split('.').pop()}}:{})
 if(!res.ok)throw Error(await res.text())
 return res.blob()
}
async function load(kind,file,preset=0,shape=vaseShape){
 if(busy||kind==='model'&&!sourceImage)return
 busy=true;$('save').disabled=true
 try{
 if(file){
  const needsWorker=isStatic&&kind==='model'&&!/\.stl$/i.test(file.name)
  $('info').textContent=needsWorker&&!workerReady?tr('正在启动导出模块…'):tr('正在加载…')
  working(true)
 }
 if(kind==='image'){
 const photo=file&&isStatic ? await localPhoto(file,Math.min(8192,renderer.capabilities.maxTextureSize)) : null
 const blob=photo?.blob??(file?await request('/image',file):preset===1?await target():preset===2?await landscape():await crowd())
 const url=URL.createObjectURL(blob),img=new Image()
 try{
  img.src=url;await img.decode()
  if(template===frameTemplate&&parseFloat($('length').value)*Math.min(img.width/img.height,img.height/img.width)<2)throw Error(tr('照片过窄，请裁剪后重试'))
 }catch(error){URL.revokeObjectURL(url);throw error}
 $('fileNote').hidden=!photo?.scaled
  if(photo?.scaled)$('fileNote').textContent=tr('已缩小工作副本以节省内存。','Working copy resized to save memory.')
 URL.revokeObjectURL($('pic').src)
 if(chart&&preset!==1){$('gamma').value=defaultGamma;$('contrast').value=1.2}
 chart=preset===1
 sampleName=file?null:['怪兽合照.png','灰度测试卡','远山松林.png'][preset]
 $('pic').src=url;$('pn').textContent=file?.name||tr(sampleName)+(chart?'.png':'')
 ;[...$('examples').children].forEach(b=>b.classList.toggle('chosen',!file&&b.id===['crowd','chart','mountain'][preset]))
 $('pixels').textContent=img.width+' × '+img.height+' px'
 sourceImage={element:img,blob}
 if(chart){$('gamma').value=1;$('contrast').value=1;$('invert').checked=false}
 if(template===frameTemplate){busy=false;working(false);return await load('model',null,frameTemplate)}
 await useImage(false)
 }else{
 const nextTemplate=file?-1:preset
 const imageRatio=sourceImage.element.naturalWidth/sourceImage.element.naturalHeight
 const sideways=nextTemplate===frameTemplate&&$('frameOrientation').value==='side'
 const ratio=sideways?1/imageRatio:imageRatio
 const length=parseFloat($('length').value)
 if(nextTemplate===frameTemplate&&length*Math.min(ratio,1/ratio)<2){
  $('length').value=previousLength
  if(template===frameTemplate){modelBlob=null;$('mesh').disabled=true}
  throw Error(tr('照片过窄，请裁剪后重试'))
 }
 if(nextTemplate===frameTemplate)previousLength=$('length').value
 let blob=file?await request('/model',file)
  :preset===cupTemplate?penCup():preset===frameTemplate?frame(ratio,length):await roundVase(shape)
 let geo=new STLLoader().parse(await blob.arrayBuffer())
 geo.computeBoundingBox()
 const next=geo.boundingBox.getSize(new T.Vector3())
 if(!next.toArray().every(x=>Number.isFinite(x)&&x>0))throw Error(tr('模型尺寸无效'))
 await useImage(sideways)
 frameSideways=sideways
 const wasTall=template===frameTemplate&&size?.z>150.0001
 const wasFrame=template===frameTemplate
 template=nextTemplate
 if(template===vaseTemplate)vaseShape=shape
 if(wasFrame!==(template===frameTemplate))$('brim').checked=template===frameTemplate
 ;[...$('templates').children].forEach((el,i)=>el.classList.toggle('on',i===template))
 mapping=template===frameTemplate?1:0
 ;[...$('mapping').children].forEach((el,i)=>el.classList.toggle('on',i===mapping))
 if(template===frameTemplate||wasFrame){
  for(const [id,,,,,v] of fields.uv)if(!['gamma','contrast'].includes(id))$(id).value=v
 }
 if(template===frameTemplate&&!wasFrame){
  pitchChosen=false
  applySurface(1,.6,1,.75,0,.25)
 }
 size=next;modelBlob=blob;geo.center();geo.translate(0,0,size.z/2);geo.computeVertexNormals()
 if(model){scene.remove(model);model.traverse(part=>part.geometry.dispose())}
 model=new T.Mesh(geo,shader);scene.add(model)
 const tall=template===frameTemplate&&size.z>150.0001
 if(tall!==wasTall)$('frame_braces').checked=tall
 $('braceOption').hidden=!tall
 if(tall)addFrameBraces(model,size)
 $('mn').textContent=file?.name||tr(modelNames[template])
 $('dims').textContent=size.toArray().map(x=>+x.toFixed(1)).join(' × ')+' mm'
 shadow.scale.set(size.x*1.45,size.y*1.45,1)
 grid.scale.setScalar(Math.max(...size.toArray())/70)
 uniforms.dims.value=size;uniforms.bright.value=uniforms.dark.value=new T.Color('white')
 uniforms.plain.value=1;actual.visible=false
 let visible=grid.visible;grid.visible=false;fit()
 let c=document.createElement('canvas');c.width=120;c.height=134
 let w=Math.min(canvas.width,canvas.height*.9)
 c.getContext('2d').drawImage(canvas,(canvas.width-w)/2,0,w,canvas.height,0,0,120,134)
 $('thumb').src=c.toDataURL();grid.visible=visible
 }
 working(false);sync()
 }catch(e){
  $('frameOrientation').value=frameSideways?'side':'original'
  $('info').textContent=tr('加载失败 · ')+e.message
 }
 finally{working(false);busy=false;$('save').disabled=!(imageBlob&&modelBlob)}
}
bindWorkspace(i=>load('model',null,i))
$('uploadModel').onclick=()=>$('model').click()
for(let id of ['model','image']){
 let input=$(id)
 input.onchange=()=>{if(input.files.length)load(id,input.files[0]);input.value=''}
}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)load(/\.(stl|obj|3mf)$/i.test(f.name)?'model':'image',f)}
document.oninput=e=>{
 // The nozzle change handler scales the previous values before applying new limits.
 if(e.target.id!=='nozzle'&&e.target.type!=='file'&&!e.target.dataset.slider)sync()
}
function tabs(el,fn){[...el.children].forEach((b,i)=>b.onclick=()=>{for(let t of el.children)t.classList.toggle('on',t===b);fn(i)})}
tabs(q('.modes'),async i=>{
 if(i!==2||actual.children.length===2)return show(i)
 const stats=currentResult,v=version
 if(!stats||busy)return show(0)
 busy=true;$('save').disabled=true;$('mesh').disabled=true
 const note=document.createElement('span');note.textContent=tr(' · 加载网格中');$('info').append(note)
 try{
  for(const key of Object.keys(stats.outputs)){
   const res=await outputBlob(key+'.stl')
   const geo=new STLLoader().parse(await res.arrayBuffer())
   actual.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:stats.params[key==='wave_white'?'color1':'color2']})))
  }
  show(version===v?2:0)
 }catch(e){$('info').textContent=e.message;show(0)}
 finally{note.remove();busy=false;$('save').disabled=false;$('mesh').disabled=v!==version}
})
tabs($('mapping'),i=>{mapping=i;sync()})
$('wavelength').oninput=()=>{pitchChosen=true}
tabs($('style'),i=>{
 if([0,2,7,8].includes(i)||[2,7,8].includes(styleIndex))pitchChosen=false
 const photo=template===frameTemplate&&i===1
 const spacing=pitchChosen&&i!==8?+$('wavelength').value/textureScale():photo?1:surfaces[i][3]
 applySurface(i,surfaces[i][2],spacing,i===2?.35:photo?.75:.7,i===2?.85:.35,photo?.25:.45)
})
$('swap').onclick=()=>{let a=$('color1');[a.value,$('color2').value]=[$('color2').value,a.value];sync()}
$('reset').onclick=()=>{for(let [k,,,,,v] of fields.uv)$(k).value=v;for(let k of ['flip_u','flip_v','invert'])$(k).checked=false;$('wrap_mode').value='single';$('mapping').children[template===frameTemplate?1:0].click()}
$('example').onclick=()=>location.assign(location.pathname)
$('help').onclick=()=>$('guide').showModal()
q('.full').onclick=()=>document.fullscreenElement?document.exitFullscreen():q('article').requestFullscreen()
for(let b of $('tools').children)b.onclick=()=>{
 let k=b.dataset.i
 if(k==='fit')fit()
 if(k==='plus'||k==='minus'){camera.position.sub(controls.target).multiplyScalar(k==='plus'?.8:1.25).add(controls.target);controls.update()}
 if(k==='grid'){grid.visible=b.classList.toggle('active');draw()}
 if(k==='spin'){controls.autoRotate=b.classList.toggle('active');spin()}
 if(k==='move'){drag=b.classList.toggle('active');controls.enableRotate=!drag;canvas.style.cursor=drag?'move':'';if(drag)show(0)}
}
canvas.addEventListener('pointerdown',e=>{if(drag&&!e.button){canvas.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,+$('angle_offset').value,+$('offset_v').value]}})
canvas.onpointermove=e=>{if(start){
 $('angle_offset').value=start[2]-(e.clientX-start[0])*180/view.clientWidth
 $('offset_v').value=start[3]-(e.clientY-start[1])*1.35/view.clientHeight
 sync()
}}
canvas.onlostpointercapture=()=>start=null
$('save').onclick=async()=>{
 if(busy)return
 let began=performance.now(),form=new FormData(),v=version,info=$('info')
 for(let el of document.querySelectorAll('input')){
  if(el.dataset.slider)continue
  if(el.id==='line_width'&&$('format').value==='generic')continue
  if(el.type==='file'||el.type==='checkbox'&&!el.checked)continue
  if(el.value===''||!el.reportValidity())return
  form.set(el.id,el.value)
 }
 if(size.z<=+$('first_height').value){info.textContent=tr('模型不足两层，请减小首层高度');return}
 if($('color1').value===$('color2').value){info.textContent=tr('请为两种耗材选择不同颜色');return}
 if($('format').value==='bambu'&&options[$('machine').value]&&$('changes').classList.contains('warn')&&!confirm($('caution').textContent+tr(' 仍按当前参数生成？')))return
 form.set('format',$('format').value)
 if(template===frameTemplate)form.set('photo_frame','1')
 form.set('nozzle',$('nozzle').value)
 form.set('wrap_mode',$('wrap_mode').value)
 form.set('wall_generator',$('wall_generator').value)
 form.set('fuzz',fuzz)
 form.set('smoothing',smoothAmount)
 form.set('frame_braces',$('frame_braces').checked?'1':'0')
 form.set('brim',$('brim').checked?'1':'0')
 form.set('skip_overhang',$('skipOverhang').checked?'1':'0')
 form.set('prime_tower',$('prime_tower').checked?'1':'0')
 form.set('texture',surfaces[styleIndex][0])
 form.set('machine',$('machine').value);form.set('process',$('process').value)
 form.set('model_file',modelBlob,'input.stl');form.set('image_file',imageBlob,'image.png')
 form.set('mapping',mapping?'planar':'cylindrical');form.set('planar_axis',mapping===2?'y':'x')
 form.set('min_amplitude','0')
 busy=true;$('save').disabled=true;info.textContent=tr('正在计算截面…')
 working(true)
 try{
 let stats
 if(isStatic){
  if(!workerReady)info.textContent=tr('正在启动导出模块…')
  const model=await modelBlob.arrayBuffer(),image=await imageBlob.arrayBuffer()
  form.delete('model_file');form.delete('image_file')
  onProgress=message=>{
   info.textContent=translateProgress(message)
   const match=message.match(/截面 (\d+) \/ (\d+)/)
   if(match){progress.max=+match[2];progress.value=+match[1]}
   else progress.removeAttribute('value')
  }
  stats=(await browserTask('run',{model,image,fields:Object.fromEntries(form)},[model,image])).result
 }else{
  let r=await (await fetch('/run',{method:'POST',body:form})).json()
  if(!r.ok)throw Error(r.error)
  do{
   await new Promise(resolve=>setTimeout(resolve,450))
   r=await (await fetch('/status')).json()
   info.textContent=r.logs.at(-1)?.startsWith('截面')?translateProgress(r.logs.at(-1))+' · '+Math.round((performance.now()-began)/1000)+tr(' 秒',' s'):tr('正在生成双色 3MF…')
  }while(r.running)
  if(r.error)throw Error(r.error)
  stats=r.result
 }
 working(true)
 const summary=document.createElement('span')
 summary.id='exportSummary'
 summary.dataset.outdated=String(version!==v)
 summary.textContent=exportSummary(stats,version!==v)
 info.replaceChildren(summary)
 await addDownload(info,'Wave.3mf','下载 3MF','Wave_L'+stats.params.layer_height+'_F'+stats.params.first_height+'.3mf',version===v)
 for(const key of Object.keys(stats.outputs))
  await addDownload(info,key+'.stl',key==='wave_white'?'亮色 STL':'暗色 STL')
 while(actual.children.length){let m=actual.children[0];actual.remove(m);m.geometry.dispose();m.material.dispose()}
 currentResult=stats
 $('mesh').disabled=v!==version
 if(stats.reduced){
  const relief=document.createElement('span')
  relief.id='reliefSummary'
  relief.textContent=reliefSummary(stats.reduced)
  info.append(relief)
 }
 }catch(e){info.textContent=e.message}
 finally{working(false);busy=false;$('save').disabled=false;onProgress=()=>{}}
}
bindLanguage($('language'),()=>{
 setTheme(document.body.classList.contains('day'))
 changeFormat()
 updateLayerNote()
 if(model)updateSwatch()
 $('styleHelp').textContent=tr(surfaces[styleIndex][4])
 const summary=$('exportSummary')
 if(summary&&currentResult)summary.textContent=exportSummary(currentResult,summary.dataset.outdated==='true')
 if($('reliefSummary')&&currentResult)$('reliefSummary').textContent=reliefSummary(currentResult.reduced)
 $('hint').hidden=true
 if(sampleName)$('pn').textContent=tr(sampleName)+(chart?'.png':'')
 updateGuide()
 for(const element of document.querySelectorAll('[data-hint]'))
  element.setAttribute('aria-description', tr(element.dataset.hint))
 for(const link of document.querySelectorAll('[data-translation]'))
  link.textContent=tr(link.dataset.translation)
 for(const button of document.querySelectorAll('button[title]'))button.setAttribute('aria-label',button.title)
 for(const editor of document.querySelectorAll('input.exact'))
  editor.setAttribute('aria-label',editor.closest('.control').querySelector('label').textContent)
 for(const id of ['galleryOpen','help','save'])$(id).setAttribute('aria-label',$(id).textContent.trim())
 $('documentation').href='https://github.com/yinbaozong/dual-color-wave/blob/main/'+(language==='en'?'README.en.md':'README.md')
})
await initProfiles()
const query=new URLSearchParams(location.search)
const testCard=query.get('sample')==='chart'
if(testCard)$('length').value='60 mm'
await load('image',null,testCard?1:0)
if(!testCard&&Object.hasOwn(vaseTips,query.get('vase'))){
 await load('model',null,vaseTemplate,query.get('vase'))
 if(model){show(1);selectPane('model')}
}else await load('model')
if(testCard)$('mono').click()

