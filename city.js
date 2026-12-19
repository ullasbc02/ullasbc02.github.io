import * as T from './assets/three.module.min.js'

const canvas = document.querySelector('.skyline canvas')
const skyline = document.querySelector('.skyline img')
const gl = !new URLSearchParams(location.search).has('lite') &&
  canvas.getContext('webgl2',{alpha:true,antialias:true})
const renderer = gl ? new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}) : null
const ctx = renderer ? null : canvas.getContext('2d')
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(61,1,.1,220)
const smooth = T.MathUtils.smoothstep
let seed = 893
function random(){
  seed = (Math.imul(seed,1664525)+1013904223)>>>0
  return seed / 4294967296
}

// Every building is placed in world space along the same winding avenue.
const avenue = d => 5*Math.sin(d*.029)+2.5*Math.sin(d*.052)
const altitude = d => 3.4*Math.sin(.037*d)+1.7*Math.cos(.067*d)
const blocks=[]
const structure = new T.BoxGeometry()
const dummy = new T.Object3D()
function block(x,y,z,w,h,l,kind){
  blocks.push({x,y,z,w,h,l,kind})
}
for(let d=10;d<680;d+=8+random()*7){
  for(const side of [-1,1]){
    const width=4+random()*6, depth=4+random()*5
    const x=avenue(d)+side*(10+width/2+random()*7)
    const top=altitude(d)+(random()>.56?random()*16+3:-random()*12-2)
    block(x,top-32,-d,width,64,depth,0)
    block(x,top+.45,-d,width*.78,.9,depth*.82,1)
    block(x,top-.22,-d,width*1.01,.075,depth*1.01,2)
    block(x-side*width*.47,top-10,-d+depth*.505,.07,19,.05,2)
    if(random()>.38){
      block(x,top+2,-d,.11,4,.11,1)
      block(x,top+4,-d,.16,.19,.16,3)
    }
  }
}
// Skybridges and light strips sweep overhead as the camera moves forward.
for(let d=36;d<645;d+=72){
  const y=altitude(d)+7
  block(avenue(d),y,-d,110,.95,1.8,0)
  block(avenue(d),y-.5,-d,110,.08,1.86,2)
  block(avenue(d),y+.5,-d,110,.08,1.86,2)
}

// A generated facade atlas keeps hundreds of individual windows in one draw call.
function facade(){
  const sheet=document.createElement('canvas')
  sheet.width=256
  sheet.height=2048
  const c=sheet.getContext('2d')
  const glass=c.createLinearGradient(0,0,256,0)
  for(const [x,col] of [[0,'#163145'],[.2,'#254961'],[.23,'#0c2335'],[.78,'#102b40'],[1,'#284963']])glass.addColorStop(x,col)
  c.fillStyle=glass
  c.fillRect(0,0,256,2048)
  for(let y=0;y<2048;y+=16){
    c.fillStyle='#061324'
    c.fillRect(0,y,256,4)
    for(let x=0;x<256;x+=12){
      c.fillStyle=random()>.83?(random()>.85?'#ffd7ab':'#88dcff'):'#071829'
      c.globalAlpha=.14+random()*.63
      c.fillRect(x,y+5,9,6)
    }
    c.globalAlpha=1
  }
  for(let x=0;x<256;x+=64){
    c.fillStyle='#061727'
    c.fillRect(x,0,6,2048)
    c.fillStyle='#5683a1'
    c.fillRect(x+6,0,2,2048)
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
if(renderer){
  const materials=[{map:facade()},{color:0x122637},{color:0x8fe9ff},{color:0xff9364}]
  materials.forEach((options,kind)=>{
    const material=new T.MeshBasicMaterial({...options,transparent:true})
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float depth = gl_FragCoord.z / gl_FragCoord.w;
        diffuseColor.a *= 1.0 - smoothstep(18.0, 79.0, depth);
        outgoingLight = mix(outgoingLight,vec3(.13,.32,.50),smoothstep(9.0,75.0,depth)*.65);
        #include <opaque_fragment>`)
    }
    const group=blocks.filter(b=>b.kind===kind)
    const towers=new T.InstancedMesh(structure,material,group.length)
    group.forEach((b,i)=>{
      dummy.position.set(b.x,b.y,b.z)
      dummy.scale.set(b.w,b.h,b.l)
      dummy.updateMatrix()
      towers.setMatrixAt(i,dummy.matrix)
    })
    scene.add(towers)
  })
  new T.TextureLoader().load(skyline.src,tex=>{
    tex.mapping=T.EquirectangularReflectionMapping
    tex.colorSpace=T.SRGBColorSpace
    scene.environment=tex
    invalidate()
  })
}
const pod=new T.Group()
scene.add(pod)
const shell=new T.MeshStandardMaterial({color:0x607f95,metalness:.83,roughness:.23})
const cubes=new T.InstancedMesh(new T.BoxGeometry(.52,.52,.52),shell,64)
cubes.frustumCulled=false
pod.add(cubes)
const core=new T.Mesh(new T.BoxGeometry(1.62,1.62,1.62),new T.MeshBasicMaterial({color:0x88eeff}))
pod.add(core)
const sun=new T.DirectionalLight(0xd4f6ff,3.5)
sun.position.set(4,8,4)
scene.add(sun,new T.HemisphereLight(0xe2faff,0x173555,1.9))
const pulse=new T.PointLight(0x49cbff,15)
pod.add(pulse)
pulse.position.set(-1.6,-1.8,1.6)

const lanes=new T.InstancedMesh(structure,new T.MeshBasicMaterial({color:0xbbf5ff,transparent:true,opacity:.86}),150)
lanes.frustumCulled=false
scene.add(lanes)
const traffic=Array.from({length:150},()=>({phase:random()*100,side:random()>.5?1:-1,x:4+random()*6,y:random()*15-9}))

let width,height,phone,goal=0,position=0,clock=0,frame=0,last=0,started=false
let mouseX=0,mouseY=0,lookX=0,lookY=0
const paused=()=>document.body.classList.contains('paused')
function invalidate(){
  if(!frame && !document.hidden) frame=requestAnimationFrame(render)
}
function resize(){
  width=innerWidth
  height=innerHeight
  phone=width<=760
  if(renderer){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
    renderer.setSize(width,height,false)
  }else{
    canvas.width=width
    canvas.height=height
  }
  invalidate()
}

// The cube separates into four quadrants. Each flies past the lens before
// the next assembly comes into view farther down the same flight path.
function assembly(t,blend,speed){
  const spread=smooth(blend,.34,.81)
  const spin=1-smooth(blend,.38,.72)
  const depth=phone?8.6:7.9
  const distance=depth+14*(1-smooth(blend,0,.36))-spread*(depth+2)
  pod.position.set(0,.12*Math.sin(t),-distance)
  pod.position.applyQuaternion(camera.quaternion).add(camera.position)
  pod.rotation.set(.42*spin,(.67+.55*Math.sin(t*.42))*spin,.23*spin)
  pod.scale.setScalar((phone?Math.min(1.38,width/height*2.95):1.82)*smooth(blend,0,.17))
  core.scale.setScalar(Math.max(.001,1-spread*2))
  dummy.rotation.set(0,0,0)
  dummy.scale.setScalar(1)
  for(let i=0;i<64;i++){
    const x=i%4-1.5,y=(i>>2)%4-1.5,z=(i>>4)-1.5
    const gap=.62+.07*Math.sin(t*1.3+i%4)
    dummy.position.set(x*gap+Math.sign(x)*spread*3.6,y*gap+Math.sign(y)*spread*2.6,z*gap)
    dummy.rotation.set(spread*y,spread*x,spread*z)
    dummy.updateMatrix()
    cubes.setMatrixAt(i,dummy.matrix)
  }
  cubes.instanceMatrix.needsUpdate=true
  dummy.rotation.set(0,0,0)
  for(let i=0;i<traffic.length;i++){
    const lane=traffic[i]
    const d=(lane.phase+t*(lane.side===1?6:3))%100
    dummy.position.set(avenue(d-camera.position.z)+lane.x*lane.side,camera.position.y+lane.y,camera.position.z-d)
    dummy.scale.set(.022,.022,.28+speed*1.8)
    dummy.updateMatrix()
    lanes.setMatrixAt(i,dummy.matrix)
  }
  lanes.instanceMatrix.needsUpdate=true
}

// Lightweight projection for browsers without WebGL.
const point=new T.Vector3()
function software(){
  ctx.clearRect(0,0,width,height)
  camera.updateMatrixWorld()
  pod.updateMatrixWorld()
  const project=()=>[(point.x+1)*width/2,(1-point.y)*height/2]
  for(let i=blocks.length-1;i>=0;i--){
    const b=blocks[i], d=camera.position.z-b.z
    if(d<2||d>65)continue
    point.set(b.x,b.y,b.z).project(camera)
    const [x,y]=project(),scale=height*.8/d
    ctx.globalAlpha=(1-d/65)*.85
    ctx.fillStyle=b.kind===2?'#73daff':'#102d47'
    ctx.fillRect(x-b.w*scale/2,y-b.h*scale/2,b.w*scale,b.h*scale)
  }
  ctx.globalAlpha=1
  const cells=[]
  for(let i=0;i<64;i++){
    cubes.getMatrixAt(i,dummy.matrix)
    point.setFromMatrixPosition(dummy.matrix).applyMatrix4(pod.matrixWorld).project(camera)
    if(point.z>0&&point.z<1)cells.push([...project(),point.z])
  }
  cells.sort((a,b)=>b[2]-a[2])
  for(const [x,y,z] of cells){
    const size=Math.min(100,(1-z)*height*2.1)
    ctx.fillStyle='#123751'
    ctx.strokeStyle='#78e1ff'
    ctx.fillRect(x-size,y-size,2*size,2*size)
    ctx.strokeRect(x-size,y-size,2*size,2*size)
  }
}

function render(now){
  frame=0
  const dt=Math.min(.05,(now-last)/1000)
  last=now
  const still=paused()
  if(!still)clock+=dt
  const follow=1-Math.exp(-dt*9)
  if(!still)position+=(goal-position)*follow
  lookX=still?0:lookX+(mouseX-lookX)*follow
  lookY=still?0:lookY+(mouseY-lookY)*follow
  const speed=still?0:Math.min(1,Math.abs(goal-position)*4)
  const d=position*72
  const center=.5
  const level=.48
  camera.fov=59+speed*9
  camera.setViewOffset(width,height,(.5-center)*width,(.5-level)*height,width,height)
  camera.position.set(avenue(d)+lookX,altitude(d)+lookY,-d)
  camera.lookAt(avenue(d+18),altitude(d+18),-d-18)
  camera.rotateZ(.034*Math.sin(d*.054)+lookX*.025)
  camera.updateMatrixWorld()
  skyline.style.transform='translate('+(-camera.position.x*.48)+'%,'+(-camera.position.y*.6)+'%) scale('+(1.09+speed*.05)+')'
  const blend=still?.36:(position+.36)%1
  assembly(clock,blend,speed)
  if(renderer)renderer.render(scene,camera)
  else software()
  if(!still)invalidate()
}
window.addEventListener('flight',({detail})=>{
  goal=Math.min(7.13,detail.position)
  if(!started){position=goal;started=true}
  invalidate()
})
window.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse')return
  mouseX=(event.clientX/width-.5)*1.3
  mouseY=(event.clientY/height-.5)*.75
})
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',invalidate)
resize()
window.dispatchEvent(new Event('scroll'))
