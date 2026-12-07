import * as THREE from '../vendor/three.module.js';
import {buildCellExhibit} from './cell-exhibit.js';

// Procedural teaching geometry. Scene dimensions and particle traffic are illustrative,
// never industrial measurements. Numerical learning models live outside this renderer.
const DEFAULTS={feed:55,oxygen:65,allocation:45,intervention:45,cofactor:65,switchTime:18,phase:0,chassis:'ecoli',sensor:false,recovery:.9,bottleneck:'enzyme',layer:'flux',running:true,view:'vessel'};
const PALETTE={teal:0x61efc2,cyan:0x77d5ff,gold:0xffc882,purple:0xc4a1ff,red:0xff8777,steel:0xb2c4cb};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,x)=>a+(b-a)*x;
const LABELS={
  feed:['碳源进料','Carbon feed'],oxygen:['供氧 / 传质','Oxygen transfer'],vessel:['发酵罐剖面','Reactor cutaway'],chassis:['底盘细胞','Chassis cell'],emp:['EMP · 中央碳流','EMP · central carbon'],ppp:['PPP · 还原力供给','PPP · reducing power'],tca:['TCA · 前体与能量','TCA · precursors & energy'],
  precursor:['前体分配','Precursor split'],enzyme:['催化与瓶颈','Catalysis & bottleneck'],cofactor:['NADPH / ATP 资源池','NADPH / ATP pool'],transport:['膜转运','Membrane transport'],product:['产物流出','Product export'],sensor:['感知 → 决策 → 执行','Sense → decide → act'],recovery:['下游回收','Downstream recovery'],dna:['遗传设计','Genetic design'],rna:['RNA 丰度层','RNA abundance'],protein:['蛋白层','Protein layer'],flux:['通量层','Flux layer'],balance:['稳态与支路','Steady state & branches']
};
const WORLD_POINTS={feed:[-5,5,0],oxygen:[-4,.8,1],vessel:[0,3.5,0],chassis:[0,3.8,0],recovery:[9,1.8,1.5],sensor:[2.6,6.2,.6],product:[5,1.8,0]};
const CELL_POINTS={feed:[-4.7,4,0],chassis:[-3.1,4.9,.4],precursor:[-1.8,4.1,.3],enzyme:[.2,4.15,.2],cofactor:[-.9,5.35,-.45],transport:[3.7,4.05,0],product:[5.1,4,0],dna:[-.7,3.55,-.8],sensor:[1.8,5.05,.5],rna:[-1.4,4.4,.4],protein:[1.2,4.5,.3],flux:[2.2,4,0],balance:[.3,3.25,.2],emp:[-2.9,4.35,.3],ppp:[-2.2,4.9,-.3],tca:[.1,2.85,.8]};

export function createFactoryScene(host,options={}) {
  const lang=options.lang==='en'?'en':'zh', T=(zh,en)=>lang==='en'?en:zh, week=clamp(Number(options.week)||1,1,8);
  let state={...DEFAULTS,...options.initial},disposed=false,playing=state.running!==false,selected=null;
  host.classList.add('factory-scene');host.dataset.week=String(week);
  host.innerHTML='<canvas class="factory-canvas" tabindex="0" aria-label="'+T('交互式细胞工厂三维场景。拖动旋转，滚轮缩放，点击热点探索。','Interactive 3D cell factory. Drag to orbit, scroll to zoom, and select a hotspot.')+'"></canvas><div class="factory-label-layer"></div><div class="factory-scene-status"><span class="factory-live-dot"></span><span data-scene-status>'+T('工业现场 · 教学仿真','INDUSTRIAL SCENE · TEACHING SIMULATION')+'</span></div><div class="factory-view-hint">'+T('拖动旋转 · 滚轮 / 双指缩放 · 点击部件','DRAG TO ORBIT · SCROLL / PINCH TO ZOOM · SELECT A PART')+'</div><div class="factory-scene-credit">'+T('几何与粒子为可操作教学示意，非工厂实测或分子动力学。','Interactive teaching geometry and particles, not plant measurements or molecular dynamics.')+'</div>';
  const canvas=host.querySelector('canvas'),labelLayer=host.querySelector('.factory-label-layer');
  let renderer;
  try {const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!context)throw new Error('WebGL2 unavailable');renderer=new THREE.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:'high-performance'});}catch {
    return fallbackScene(host,canvas,{...options,lang,initial:state});
  }
  host.dataset.renderer='webgl';
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<700?1.4:1.8));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  // Procedural contact shadows keep the hall legible without a second scene-wide render pass.
  renderer.shadowMap.enabled=false;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x06121a);scene.fog=new THREE.FogExp2(0x081821,.023);
  const camera=new THREE.PerspectiveCamera(42,1,.1,160);
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),interactive=[],geometries=new Set(),materials=new Set();
  const plant=new THREE.Group(),cell=new THREE.Group();scene.add(plant,cell);
  let desiredTarget=new THREE.Vector3(0,3.7,0),lookTarget=desiredTarget.clone(),desiredYaw=.65,desiredPitch=.24,desiredRadius=16,yaw=.65,pitch=.24,radius=16,fitScale=1;
  const pickTargets=new Map(),labels=[],cleanup=[];let dragging=false,lastFrame=performance.now(),clock=0,lastMetrics=-1,activeView='';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const steel=mat({color:PALETTE.steel,metalness:.9,roughness:.25,envMapIntensity:1.45,clearcoat:.5});
  const brushed=mat({color:0x69858f,metalness:.85,roughness:.38});
  const dark=mat({color:0x152b34,metalness:.65,roughness:.42});
  const warmMetal=mat({color:0xc3a07c,metalness:.85,roughness:.24});
  const railMat=mat({color:0x83a2ac,metalness:.75,roughness:.32});
  const glass=mat({color:0x91dace,metalness:.12,roughness:.12,transparent:true,opacity:.13,side:THREE.DoubleSide,depthWrite:false});
  const glowing={};for(const [key,color]of Object.entries(PALETTE)){glowing[key]=mat({color,emissive:color,emissiveIntensity:.85,roughness:.4,metalness:.1,toneMapped:false});glowing[key].color.multiplyScalar(.14);}
  const liquidMat=mat({color:0x1d9f77,roughness:.23,metalness:.12,transparent:true,opacity:.39,depthWrite:false});
  const objects={impellers:[],bubbles:null,cellShell:null,dna:[],enzymes:[],membranePorts:[],warning:null,productTank:null,recoveryUnits:[],layerGroups:{},sensors:[]};
  const paths=[],particleSystems=[];
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
  const sx=shadowCanvas.getContext('2d'),sg=sx.createRadialGradient(32,32,0,32,32,32);sg.addColorStop(0,'rgba(0,6,10,.7)');sg.addColorStop(.45,'rgba(0,6,10,.35)');sg.addColorStop(1,'rgba(0,6,10,0)');sx.fillStyle=sg;sx.fillRect(0,0,64,64);
  const shadowTexture=new THREE.CanvasTexture(shadowCanvas),shadowMaterial=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,opacity:.72});materials.add(shadowMaterial);cleanup.push(()=>shadowTexture.dispose());
  const brushedCanvas=document.createElement('canvas');brushedCanvas.width=brushedCanvas.height=128;const bx=brushedCanvas.getContext('2d');for(let y=0;y<128;y++){const shade=160+Math.floor(Math.sin(y*4.14)*18+Math.sin(y*19.1)*14);bx.fillStyle=`rgb(${shade},${shade},${shade})`;bx.fillRect(0,y,128,1);}const brushedTexture=new THREE.CanvasTexture(brushedCanvas);brushedTexture.wrapS=brushedTexture.wrapT=THREE.RepeatWrapping;brushedTexture.repeat.set(2,7);steel.roughnessMap=brushedTexture;steel.roughness=.43;cleanup.push(()=>brushedTexture.dispose());

  function mat(parameters){const m=new THREE.MeshPhysicalMaterial(parameters);materials.add(m);return m;}
  function geom(g){geometries.add(g);return g;}
  function mesh(g,m,parent=plant,position=null,rotation=null){const o=new THREE.Mesh(geom(g),m);if(position)o.position.set(...position);if(rotation)o.rotation.set(...rotation);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
  function cylinder(r,height,m,parent,position,top=r,segments=36){return mesh(new THREE.CylinderGeometry(top,r,height,segments,1),m,parent,position);}
  function ball(r,m,parent,position,segments=16){return mesh(new THREE.SphereGeometry(r,segments,segments),m,parent,position);}
  function lineTube(points,r,m,parent=plant,closed=false){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed,'catmullrom',.25);const tube=mesh(new THREE.TubeGeometry(curve,Math.max(14,points.length*(points.length>20?2:8)),r,8,closed),m,parent);return {tube,curve};}
  function beam(a,b,r,m,parent=plant){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),d=end.clone().sub(start);const o=cylinder(r,d.length(),m,parent,start.add(end).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;}
  function ring(radius,tube,m,parent,position,rotation=[Math.PI/2,0,0]){return mesh(new THREE.TorusGeometry(radius,tube,8,54),m,parent,position,rotation);}
  function pick(o,id){o.userData.hotspot=id;interactive.push(o);if(!pickTargets.has(id))pickTargets.set(id,o);return o;}
  function contactShadow(parent,size){const o=mesh(new THREE.PlaneGeometry(size,size),shadowMaterial,parent,[0,-.06,0],[-Math.PI/2,0,0]);o.castShadow=false;o.receiveShadow=false;}
  function label(id,position,scope){const el=document.createElement('button');el.type='button';el.className='factory-hotspot';el.dataset.hotspot=id;el.innerHTML='<i></i><span>'+LABELS[id][lang==='en'?1:0]+'</span>';el.setAttribute('aria-label',LABELS[id][lang==='en'?1:0]);el.onclick=e=>{e.stopPropagation();selectObject(({emp:'precursor',ppp:'cofactor',tca:'balance'})[id]||id,true);};labelLayer.append(el);labels.push({el,point:new THREE.Vector3(...position),scope,id});}
  function environment(){
    const colors=['#aec6ca','#65838a','#e5ecde','#091922','#8fb5bc','#4b6874'];
    const faces=colors.map((c,i)=>{const cv=document.createElement('canvas');cv.width=cv.height=32;const x=cv.getContext('2d'),g=x.createLinearGradient(0,0,0,32);g.addColorStop(0,c);g.addColorStop(.4,i===2?'#d9e6de':'#7eacb6');g.addColorStop(.55,i===3?'#091922':'#a8bdba');g.addColorStop(1,'#1c3945');x.fillStyle=g;x.fillRect(0,0,32,32);return cv;});
    const cube=new THREE.CubeTexture(faces);cube.needsUpdate=true;
    const generator=new THREE.PMREMGenerator(renderer),target=generator.fromCubemap(cube);scene.environment=target.texture;
    cleanup.push(()=>{generator.dispose();target.dispose();cube.dispose();});
  }
  environment();
  const fillLight=new THREE.HemisphereLight(0xb6e1eb,0x132d35,1.15);scene.add(fillLight);
  const keyLight=new THREE.DirectionalLight(0xd8ece9,2.1);keyLight.position.set(5,15,6);scene.add(keyLight);
  const rim=new THREE.DirectionalLight(0x47c5d7,2.7);rim.position.set(-12,7,-8);scene.add(rim);
  const warm=new THREE.PointLight(0xffbb73,45,25,1.4);warm.position.set(4,8,3);scene.add(warm);
  const specimenKey=new THREE.DirectionalLight(0xffe5bc,2.1);specimenKey.position.set(-5,7,4);specimenKey.target.position.set(0,4,0);cell.add(specimenKey,specimenKey.target);
  const outletKey=new THREE.PointLight(0xffbc76,7,5,2);outletKey.position.set(3.7,1.3,1.5);cell.add(outletKey);
  const reactorLight=new THREE.PointLight(0x44e9b5,13,8,2);reactorLight.position.set(0,3,1.7);plant.add(reactorLight);
  const cellLight=new THREE.PointLight(0x65ffce,28,16,1.5);cellLight.position.set(1,6,2);scene.add(cellLight);
  buildHall();
  objects.hallGroup=new THREE.Group();
  for(const child of [...plant.children])objects.hallGroup.add(child);
  plant.add(objects.hallGroup);
  buildHero();
  const exhibit=buildCellExhibit({cell,objects,mat,geom,mesh,ball,lineTube,ring,pick,flowPath,glass,steel,cleanup});
  const plantBackground=scene.background;
  buildRecovery();
  for(const [id,p]of Object.entries(WORLD_POINTS))label(id,p,'plant');
  for(const [id,p]of Object.entries(CELL_POINTS))if(!['rna','protein','flux','balance'].includes(id)||week>=6)label(id,p,'cell');

  function buildHall(){
    mesh(new THREE.PlaneGeometry(100,100),mat({color:0x102831,roughness:.28,metalness:.62}),plant,[0,-.1,0],[-Math.PI/2,0,0]);
    const grid=new THREE.GridHelper(80,40,0x33515c,0x1a3641);grid.position.y=-.07;plant.add(grid);
    for(let i=-1;i<=1;i++){
      const x=i*10;
      mesh(new THREE.BoxGeometry(.4,12,.45),dark,plant,[x,5.8,-18]);
      beam([x,10,-18],[x,10,-8],.11,railMat);
      beam([x,10,-18],[x+7,10,-8],.045,dark);
      const lightBox=mesh(new THREE.BoxGeometry(5,.05,.24),mat({color:0x95d5dc,emissive:0x7dd8e2,emissiveIntensity:1.4}),plant,[x,9.6,-9]);lightBox.castShadow=false;
      for(const z of [-13,-3])if(x!==0||z!==-3)smallFermenter(x,z);
    }
    for(let j=0;j<3;j++)lineTube([[-23,7+j*.32,-17],[-15,7+j*.32,-17],[-15,7+j*.32,-9],[23,7+j*.32,-9]],.085,brushed);
    for(let i=0;i<14;i++)mesh(new THREE.BoxGeometry(2.3,.07,.45),railMat,plant,[-5,.15+i*.22,5.8-i*.42]);
    for(let z=-12;z<=-4;z+=3){beam([-6,3.1,z],[-6,4.2,z],.045,railMat);beam([6,3.1,z],[6,4.2,z],.045,railMat);}
    beam([-6,4.2,-13],[-6,4.2,-4],.055,railMat);beam([6,4.2,-13],[6,4.2,-4],.055,railMat);
    mesh(new THREE.BoxGeometry(15,.16,1.3),dark,plant,[0,3,-5]);
    mesh(new THREE.BoxGeometry(1.2,.16,5.4),dark,plant,[-5,3,-2.5]);
    for(let j=0;j<3;j++){
      const group=new THREE.Group();group.position.set(-8+j*1.1,1.1,4);plant.add(group);
      mesh(new THREE.BoxGeometry(.85,2.2,.5),brushed,group,[0,0,0]);
      mesh(new THREE.BoxGeometry(.68,.48,.025),mat({color:0x22556d,emissive:0x258aaf,emissiveIntensity:.8}),group,[0,.45,.27]);
      for(let k=0;k<4;k++)ball(.055,k===0?glowing.teal:glowing.gold,group,[-.23+k*.15,-.08,.28],8);
    }
  }
  function smallFermenter(x,z){
    const g=new THREE.Group();g.position.set(x,0,z);plant.add(g);
    contactShadow(g,4.7);
    cylinder(1.25,4.4,steel,g,[0,3,0]);const top=ball(1.25,steel,g,[0,5.2,0],20);top.scale.y=.38;
    const bottom=ball(1.25,brushed,g,[0,.8,0],20);bottom.scale.y=.38;
    ring(1.29,.055,railMat,g,[0,1.3,0]);ring(1.29,.055,railMat,g,[0,4.7,0]);
    cylinder(.28,.55,dark,g,[0,5.9,0]);cylinder(.13,1.1,brushed,g,[0,5.55,0]);
    for(const sx of [-.8,.8])cylinder(.11,1.1,railMat,g,[sx,.35,.35]);
    lineTube([[1.2,3.9,0],[1.8,3.9,0],[1.8,6.5,0]],.09,brushed,g);
    const sight=mesh(new THREE.CircleGeometry(.23,20),glowing.cyan,g,[0,3,1.27]);sight.material=mat({color:0x214a56,emissive:0x20617b,emissiveIntensity:.3,roughness:.15});
    ring(.28,.055,railMat,g,[0,3,1.29],[0,0,0]);
  }
  function buildHero(){
    const g=new THREE.Group();plant.add(g);objects.hero=g;
    contactShadow(g,7.4);
    // Back shell is deliberately cut away; the front is transparent so the process remains visible.
    const back=mesh(new THREE.CylinderGeometry(2,2,4.8,64,1,true,Math.PI*.48,Math.PI*1.04),steel,g,[0,3.4,0]);pick(back,'vessel');
    const front=mesh(new THREE.CylinderGeometry(2,2,4.8,48,1,true,-Math.PI*.53,Math.PI*1.03),glass,g,[0,3.4,0]);front.castShadow=false;
    const cap=ball(2,steel,g,[0,5.8,0],32);cap.scale.y=.35;pick(cap,'vessel');
    const bottom=ball(2,brushed,g,[0,1,0],32);bottom.scale.y=.37;
    ring(2.06,.085,railMat,g,[0,1.2,0]);ring(2.06,.085,railMat,g,[0,5.65,0]);ring(2.02,.035,brushed,g,[0,3.2,0]);
    for(const a of [.6,2.7,4.8]){const x=Math.cos(a)*1.5,z=Math.sin(a)*1.5;cylinder(.18,1.2,brushed,g,[x,.43,z]);}
    objects.liquid=cylinder(1.91,3.1,liquidMat,g,[0,2.75,0],1.91,48);
    objects.surface=mesh(new THREE.CircleGeometry(1.9,64),mat({color:0x55bd94,metalness:.35,roughness:.17,transparent:true,opacity:.35,depthWrite:false}),g,[0,4.31,0],[-Math.PI/2,0,0]);
    ring(2.02,.026,glowing.teal,g,[0,1.25,0]);ring(2.02,.026,glowing.cyan,g,[0,5.58,0]);
    const shaft=cylinder(.065,5.2,brushed,g,[0,3.7,0]);shaft.castShadow=false;
    cylinder(.42,.7,dark,g,[0,6.6,0]);cylinder(.29,.22,steel,g,[0,7.03,0]);
    for(const y of [2,3.6]){const rotor=new THREE.Group();rotor.position.y=y;g.add(rotor);cylinder(.25,.19,steel,rotor,[0,0,0]);for(let j=0;j<6;j++){const blade=mesh(new THREE.BoxGeometry(.76,.19,.13),railMat,rotor,[Math.cos(j*Math.PI/3)*.55,0,Math.sin(j*Math.PI/3)*.55]);blade.rotation.y=-j*Math.PI/3;}objects.impellers.push(rotor);}
    const sparger=ring(1.12,.06,railMat,g,[0,1.3,0]);pick(sparger,'oxygen');
    const inlet=lineTube([[-5,5.05,0],[-3.5,5.05,0],[-3,6.25,0],[-1,6.25,0],[-1,5.5,0]],.14,brushed,g);pick(inlet.tube,'feed');
    const oxygenPipe=lineTube([[-5,.5,1],[-3,.5,1],[-2.8,1.35,1],[0,1.35,0]],.11,warmMetal,g);pick(oxygenPipe.tube,'oxygen');
    objects.feedFlow=flowPath([[-5,5.05,.17],[-3.5,5.05,.17],[-3,6.25,.17],[-1,6.25,.17],[-1,5.5,.17]],PALETTE.teal,18,'feed',.65,plant);
    objects.aerationFlow=flowPath([[-5,.5,1.14],[-3,.5,1.14],[-2.8,1.35,1.14],[0,1.35,.14]],PALETTE.cyan,16,'oxygen',.7,plant);
    lineTube([[1.2,6,0],[1.2,7.6,0],[4,7.6,0],[4,6.5,0]],.1,brushed,g);
    const out=lineTube([[0,.8,0],[0,.38,0],[4.6,.38,0],[4.6,1.8,0],[6.2,1.8,0]],.15,brushed,g);pick(out.tube,'product');
    for(const [x,y,z]of [[-3.55,5.05,0],[-3.9,.5,1],[4.6,1.3,0]]){const valve=ring(.27,.045,warmMetal,g,[x,y+.3,z],[0,0,0]);beam([x,y,z],[x,y+.3,z],.045,railMat,g);pick(valve,x<0?(y>2?'feed':'oxygen'):'transport');}
    const gauge=mesh(new THREE.CircleGeometry(.33,32),mat({color:0xe2e7dc,roughness:.5}),g,[1.3,5.9,1.25]);ring(.35,.055,brushed,g,[1.3,5.9,1.27],[0,0,0]);objects.gaugeNeedle=beam([1.3,5.9,1.3],[1.18,6.1,1.3],.018,dark,g);pick(gauge,'sensor');
    const sensor=ball(.14,glowing.teal,g,[1.85,4.75,.65]);objects.sensors.push(sensor);pick(sensor,'sensor');
    const bubbleMaterial=mat({color:0xbcefe7,transparent:true,opacity:.43,metalness:.1,roughness:.1,depthWrite:false});
    objects.bubbles=new THREE.InstancedMesh(geom(new THREE.SphereGeometry(.055,8,6)),bubbleMaterial,130);objects.bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);g.add(objects.bubbles);
    const viewing=ball(.22,glowing.teal,g,[.8,3.55,1.82]);pick(viewing,'chassis');
    const halo=ring(.42,.025,glowing.teal,g,[.8,3.55,1.84],[0,0,0]);objects.hotspotHalo=halo;
  }
  function flowPath(points,color,count,id,speed=1,parent=cell){
    const inCell=parent===cell;
    const material=mat({color,emissive:color,emissiveIntensity:inCell?.18:.65,roughness:.56,transparent:true,opacity:.72,toneMapped:inCell});
    if(!inCell)material.color.multiplyScalar(.18);
    const {tube,curve}=lineTube(points,inCell?.018:.035,material,parent);if(id)pick(tube,id);
    let pointMaterial=inCell?mat({color,emissive:color,emissiveIntensity:.38,roughness:.37}):glowing[Object.keys(PALETTE).find(k=>PALETTE[k]===color)]||glowing.teal;
    const cargo=inCell?new THREE.ConeGeometry(id==='product'?.085:.061,id==='product'?.24:.15,7):new THREE.SphereGeometry(.065,8,6);
    const pointsMesh=new THREE.InstancedMesh(geom(cargo),pointMaterial,count);
    pointsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);parent.add(pointsMesh);
    const item={curve,tube,points:pointsMesh,count,id,speed,color,inCell};paths.push(item);particleSystems.push(item);return item;
  }
  function buildRecovery(){
    const g=new THREE.Group();g.position.set(8,0,1.5);plant.add(g);objects.recovery=g;
    const sep=cylinder(.8,1.2,steel,g,[0,1.8,0],.55);pick(sep,'recovery');cylinder(.25,1,brushed,g,[0,.65,0],.8);cylinder(.75,.18,dark,g,[0,2.5,0]);
    const column=cylinder(.55,3.4,glass,g,[2.7,2.3,0]);pick(column,'recovery');for(let i=0;i<5;i++)ring(.57,.03,brushed,g,[2.7,.75+i*.65,0]);
    objects.columnFill=cylinder(.45,2.8,mat({color:0x7ddbbb,transparent:true,opacity:.4,emissive:0x184d3d,emissiveIntensity:.3}),g,[2.7,2.1,0]);
    const product=cylinder(.87,1.65,glass,g,[5.2,1.1,0]);pick(product,'product');objects.productTank=cylinder(.79,1.3,mat({color:0x7ce6ad,emissive:0x1e704c,emissiveIntensity:.4,metalness:.3,roughness:.18,transparent:true,opacity:.75}),g,[5.2,.9,0]);
    ring(.89,.06,steel,g,[5.2,.26,0]);ring(.89,.06,steel,g,[5.2,1.95,0]);
    lineTube([[-3.4,1.8,-1.5],[-.8,1.8,0],[0,1.8,0],[1.2,1.8,0],[1.2,3.2,0],[2.7,3.2,0],[4,3.2,0],[4,1.5,0],[5.2,1.5,0]],.105,brushed,g);
    const flow=flowPath([[4.6,1.8,0],[8,1.8,1.5],[9.3,3.2,1.5],[10.7,3.2,1.5],[12,1.5,1.5],[13.2,1.5,1.5]],PALETTE.teal,36,'recovery',.6,plant);objects.recoveryFlow=flow;
    const waste=flowPath([[8,1.8,1.5],[8.6,.6,2.5],[10,.4,3.6]],PALETTE.gold,16,'recovery',.5,plant);objects.wasteFlow=waste;
    for(let j=0;j<3;j++)mesh(new THREE.BoxGeometry(.2,1.3,.2),brushed,g,[j*2.6,.1,.5]);
    objects.recoveryUnits.push(sep,column,product);
  }

  const dummy=new THREE.Object3D();const temp=new THREE.Vector3();
  function diagnostics(){
    const oxygen=clamp(Number(state.oxygen)/100,0,1),feed=clamp(Number(state.feed)/100,0,1),cofactor=clamp(Number(state.cofactor)/100,0,1),intervention=clamp(Number(state.intervention)/100,0,1),allocation=clamp(Number(state.allocation)/100,0,1);
    const capacities={enzyme:.32+.68*intervention,cofactor:.12+.88*cofactor,transport:.28+.72*oxygen};
    let flow=feed*Math.min(.2+.8*oxygen,capacities[state.bottleneck]??1);
    if(week===4){const production=Number(state.phase)>=Number(state.switchTime);flow*=production?1.05:.5;if(state.sensor)flow*=.85+.15*cofactor;}
    if(Number.isFinite(Number(state.fluxFactor)))flow=clamp(Number(state.fluxFactor),0,1);
    return {flowRatio:clamp(flow,0,1),stress:clamp(feed-flow,0,1),oxygen,feed,cofactor,intervention,allocation,running:playing,view:activeView};
  }
  const directionAxis=new THREE.Vector3(0,1,0),tangent=new THREE.Vector3();
  function drawInstances(mesh,count,positionAt,scaleAt=()=>1){
    dummy.quaternion.identity();
    for(let i=0;i<count;i++){positionAt(i,temp);dummy.position.copy(temp);const s=scaleAt(i);dummy.scale.setScalar(s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.instanceMatrix.needsUpdate=true;
  }
  function animate(dt){
    const d=diagnostics();
    if(playing&&!reduced)clock+=Math.min(dt,.05);
    objects.impellers.forEach((o,i)=>o.rotation.y=clock*(1.8+d.oxygen*4)*(i?-.85:1));
    drawInstances(objects.bubbles,130,(i,p)=>{const a=i*2.39996+clock*.17,r=.18+(i%13)/13*1.45;const y=1.35+((i*.139+clock*(.32+d.oxygen*.95))%2.8);p.set(Math.cos(a)*r,y,Math.sin(a)*r);},i=>i<15+d.oxygen*110?.65+(i%4)*.15:0);
    objects.surface.position.y=4.31+Math.sin(clock*2.3)*.025;objects.surface.rotation.z=Math.sin(clock)*.015;
    liquidMat.color.setHex(d.stress>.4?0x8b7f36:0x1d9f77);objects.hotspotHalo.scale.setScalar(1+Math.sin(clock*2)*.08);
    objects.gaugeNeedle.rotation.z=(d.oxygen-.5)*.5;
    objects.enzymes.forEach((o,i)=>{o.rotation.x=Math.sin(clock*.7+i)*.17;o.rotation.z=Math.sin(clock+i)*.14;const c=i===1?.75+d.intervention*.65:1;o.scale.setScalar(c*(1+Math.sin(clock*3+i)*.04));});
    objects.pool.scale.setScalar(.65+d.cofactor*.65);objects.pool.rotation.y=Math.sin(clock*.65)*.13;objects.warning.visible=d.stress>.22||selected==='enzyme';objects.warning.material.opacity=.3+Math.sin(clock*4)*.2;objects.warning.scale.setScalar(1.05+Math.sin(clock*3)*.07);
    const production=week===4&&Number(state.phase)>=Number(state.switchTime);
    for(const item of particleSystems){
      let speed=.05+item.speed*(.05+d.feed*.12),visible=item.count;
      if(item.id==='feed')visible=Math.round(item.count*d.feed);
      if(item.id==='oxygen'){visible=Math.round(item.count*d.oxygen);speed=.04+d.oxygen*.18;}
      if(item.id==='product'){speed=.04+d.flowRatio*.29;visible=d.flowRatio===0?0:Math.max(1,Math.round(item.count*d.flowRatio*(week===1||week===2?(.4+d.allocation*.6):1)));}
      if(item.id==='product'){const productColor=state.caseProduct==='lycopene'?0xce7959:state.caseProduct==='lactate'?0x83bbd0:0xedbd69;item.points.material.color.setHex(productColor);item.points.material.emissive.setHex(productColor);item.tube.material.color.setHex(productColor);item.tube.material.emissive.setHex(productColor);}
      if(item.id==='cofactor'){speed=.05+d.cofactor*.15;visible=Math.round(item.count*d.cofactor);}
      if(item.id==='balance'&&(week===1||week===2))visible=Math.round(item.count*(1-d.allocation)*1.25);
      if(item===objects.recoveryFlow){visible=week===8?Math.round(item.count*Number(state.recovery)):10;speed=.075+d.flowRatio*.1;}
      if(item===objects.wasteFlow)visible=week===8?Math.round(item.count*(1-Number(state.recovery))*4):3;
      const traffic=week===7&&state.layer!=='flux'?.24:1;
      item.tube.material.opacity=(selected===item.id?.98:item.inCell?.73:.42)*traffic;
      drawInstances(item.points,item.count,(i,p)=>{const u=(i/Math.max(visible,1)+clock*speed)%1;item.curve.getPointAt(u,p);if(item.inCell){item.curve.getTangentAt(u,tangent);dummy.quaternion.setFromUnitVectors(directionAxis,tangent);}},i=>i<visible?(item.inCell?1:.68+(i%4)*.12)*traffic:0);
    }
    drawInstances(objects.accumulation,12,(i,p)=>{const a=i*2.39996+clock*.15,r=.17+(i%9)*.045;const x=state.bottleneck==='transport'?3.1:state.bottleneck==='cofactor'?-.7:-.45;p.set(x+Math.cos(a)*r,.15+Math.sin(i*1.7+clock*.45)*r,Math.sin(a)*r);},i=>i<d.stress*12?1:0);
    const isolation=state.isolate&&state.isolate!=='chassis'?state.isolate:null;
    const chassis=state.chassis;objects.exhibitStage.position.y=chassis==='yeast'?-.47:0;objects.cellShell.visible=!isolation&&chassis!=='yeast'&&chassis!=='cellfree';objects.yeast.visible=!isolation&&chassis==='yeast';objects.cellfree.visible=!isolation&&chassis==='cellfree';objects.portsGroup.visible=chassis!=='cellfree'&&(!isolation||['transport','product'].includes(isolation));
    const retention=state.caseProduct==='lycopene'&&chassis!=='cellfree';const destination=chassis==='cellfree'?'mixture':retention?'retention':'export';objects.portContext.visible=chassis!=='cellfree'&&['transport','product','flux'].includes(isolation);
    objects.retained.visible=retention&&(!isolation||isolation==='product');
    objects.membrane.visible=objects.cellShell.visible;objects.cytoplasm.visible=!isolation&&chassis!=='cellfree';
    objects.cellShell.scale.set(1,chassis==='coryne'?.91:1,1);objects.membrane.scale.copy(objects.cellShell.scale);
    objects.sensorGroup.visible=(!isolation&&(week===4||selected==='sensor'))||isolation==='sensor';objects.sensorGroup.scale.setScalar(state.sensor?1.15:.8);objects.sensorGroup.rotation.y=clock*.5;
    objects.layerGroups.rna.visible=week===7&&(state.layer==='rna'||isolation==='rna');objects.layerGroups.protein.visible=week===7&&(state.layer==='protein'||isolation==='protein');objects.layerGroups.balance.visible=week===6;
    objects.layers.visible=!isolation||['rna','protein','balance'].includes(isolation);
    if(week===6){const bad=Array.isArray(state.residual)?state.residual.some(x=>Math.abs(x)>.001):d.stress>.4;objects.layerGroups.balance.children.forEach(o=>o.material=bad?glowing.red:glowing.cyan);}
    objects.productTank.scale.y=.35+Number(state.recovery)*.7;objects.productTank.position.y=.24+.65*objects.productTank.scale.y;
    objects.columnFill.material.opacity=.22+Number(state.recovery)*.3;
    objects.recovery.visible=week===8||selected==='recovery';
    objects.hallGroup.visible=!isolation;
    objects.hero.visible=!isolation||isolation!=='recovery';
    objects.pool.visible=!isolation||isolation==='cofactor'||isolation==='enzyme';
    objects.dnaGroup.visible=chassis!=='cellfree'&&(!isolation||isolation==='dna');objects.dnaGroup.scale.x=chassis==='yeast'?.65:1;
    objects.tcaNodes.visible=chassis!=='cellfree'&&(!isolation||isolation==='balance');
    objects.enzymes.forEach((o,i)=>o.visible=!isolation||(isolation==='enzyme'&&i===1)||(isolation==='precursor'&&i===0)||(isolation==='transport'&&i===2));
    if(isolation){
      const relevant=id=>id===isolation||isolation==='enzyme'&&['precursor','product','cofactor'].includes(id)||isolation==='transport'&&id==='product'||isolation==='flux'&&id==='product';
      particleSystems.forEach(item=>{item.tube.visible=relevant(item.id);item.points.visible=relevant(item.id);});
      objects.accumulation.visible=['enzyme','cofactor','transport'].includes(isolation);
      objects.warning.visible=['enzyme','cofactor','transport'].includes(isolation);
      if(plant.visible){objects.recovery.visible=isolation==='recovery';objects.hero.children.forEach(o=>{o.visible=isolation==='vessel'||o.userData.hotspot===isolation;});}
    } else {
      particleSystems.forEach(item=>{item.tube.visible=true;item.points.visible=true;});objects.accumulation.visible=true;objects.hero.children.forEach(o=>o.visible=true);
      if(week!==8&&selected!=='recovery')for(const item of [objects.recoveryFlow,objects.wasteFlow]){item.tube.visible=false;item.points.visible=false;}
    }
    for(const item of particleSystems){if(item.route&&item.route!==destination){item.points.visible=false;item.tube.visible=false;}}
    if(chassis==='cellfree')for(const item of particleSystems.filter(p=>p.id==='balance')){item.tube.visible=false;item.points.visible=false;}
    plant.visible=activeView==='plant'||activeView==='vessel';cell.visible=!plant.visible;
    scene.background=cell.visible?exhibit.backdrop:plantBackground;scene.fog.color.setHex(cell.visible?0x293c40:0x081821);fillLight.intensity=cell.visible?.62:1.15;
    scene.environmentIntensity=cell.visible?.50:1;keyLight.intensity=cell.visible?1.2:2.1;rim.intensity=cell.visible?1.55:2.7;
    cellLight.intensity=cell.visible?1.6:7;scene.fog.density=cell.visible?.040:.023;
    if(week===4){glowing.teal.emissiveIntensity=production?1.25:.55;glowing.gold.emissiveIntensity=state.sensor?1.1:.45;}
    if(clock-lastMetrics>1||lastMetrics<0){lastMetrics=clock;options.onMetrics?.({flowRatio:d.flowRatio,stress:d.stress,running:playing,view:activeView,illustrative:true});}
  }
  const ns='http://www.w3.org/2000/svg';
  const callout=document.createElementNS(ns,'svg'),leader=document.createElementNS(ns,'path'),dot=document.createElementNS(ns,'circle');
  callout.setAttribute('aria-hidden','true');callout.setAttribute('style','position:absolute;inset:0;width:100%;height:100%;pointer-events:none');
  leader.setAttribute('stroke','#e2cfac');leader.setAttribute('opacity','.85');leader.setAttribute('fill','none');leader.setAttribute('stroke-width','1');
  dot.setAttribute('r','2.1');dot.setAttribute('fill','#f0c78a');callout.append(leader,dot);labelLayer.prepend(callout);
  function positionLabels(){
    const width=host.clientWidth,height=host.clientHeight,margin=width<700?8:10;
    callout.style.display='none';
    for(const l of labels){const visible=l.scope==='plant'?(activeView==='plant'||activeView==='vessel'):(activeView==='cell'||activeView==='pathway');const show=visible&&(l.scope==='plant'?['feed','oxygen','vessel','chassis',...(week===8?['recovery','product']:[])].includes(l.id):['product',week===3||week===5?'ppp':week===4?'sensor':week===6?'balance':week===7?state.layer:'emp',selected||'enzyme',...(selected==='product'?['transport']:[])].includes(l.id));
      if(l.scope==='cell'&&l.id==='product'){const retained=state.caseProduct==='lycopene'&&state.chassis!=='cellfree';l.point.set(...exhibit.productSites[retained?'retention':state.chassis==='cellfree'?'mixture':'export']);const product=state.caseProduct==='lycopene'?T('番茄红素','Lycopene'):state.caseProduct==='lactate'?T('乳酸','Lactate'):state.caseProduct==='lysine'?T('赖氨酸','Lysine'):T('目标产物','Target product');l.el.querySelector('span').textContent=product+' · '+(retained?T('膜内蓄积','membrane retention'):state.chassis==='cellfree'?T('反应液','reaction mixture'):T('输出','export'));}
      if(l.id==='emp')l.el.querySelector('span').textContent=state.chassis==='cellfree'?T('底物 → 酶级联','Substrate → enzyme cascade'):LABELS.emp[lang==='en'?1:0];
      if(l.id==='ppp')l.el.querySelector('span').textContent=state.chassis==='cellfree'?T('辅因子再生','Cofactor regeneration'):LABELS.ppp[lang==='en'?1:0];
      if(l.el.getAttribute('aria-label')!==l.el.textContent)l.el.setAttribute('aria-label',l.el.textContent);
      if(!show||state.chassis==='cellfree'&&['tca','transport'].includes(l.id)||state.isolate&&state.isolate!=='chassis'&&l.id!==state.isolate){l.el.hidden=true;continue;}temp.copy(l.point).project(camera);l.el.hidden=temp.z>1||temp.z<-1||Math.abs(temp.x)>1||Math.abs(temp.y)>1;
      if(!l.el.hidden){
        l.el.classList.toggle('is-selected',selected===l.id);
        const halfWidth=Math.min(l.el.offsetWidth/2,Math.max(0,width/2-margin)),halfHeight=Math.min(l.el.offsetHeight/2,Math.max(0,height/2-margin));
        const x=(temp.x*.5+.5)*width,y=(-temp.y*.5+.5)*height;
        const annotate=l.scope==='cell'&&selected===l.id;
        const left=clamp(x,margin+halfWidth,width-margin-halfWidth);
        const top=clamp(y+(annotate?(l.id==='tca'||l.id==='balance'?1:-1)*Math.min(63,height*.115):0),margin+halfHeight,height-margin-halfHeight);
        l.el.style.left=left+'px';l.el.style.top=top+'px';
        if(annotate){callout.style.display='';leader.setAttribute('d',`M${x},${y} L${left},${top}`);dot.setAttribute('cx',x);dot.setAttribute('cy',y);}
      }
    }
  }
  function frame(now){if(disposed)return;const dt=Math.max(0,Math.min((now-lastFrame)/1000,.1));lastFrame=now;const easing=reduced?1:1-Math.exp(-dt*6);yaw=mix(yaw,desiredYaw,easing);pitch=mix(pitch,desiredPitch,easing);radius=mix(radius,desiredRadius,easing);lookTarget.lerp(desiredTarget,easing);camera.position.set(lookTarget.x+Math.sin(yaw)*Math.cos(pitch)*radius,lookTarget.y+Math.sin(pitch)*radius,lookTarget.z+Math.cos(yaw)*Math.cos(pitch)*radius);camera.lookAt(lookTarget);camera.rotateZ(cellRoll());animate(dt);renderer.render(scene,camera);positionLabels();raf=requestAnimationFrame(frame);}
  let raf=0;
  // Fit the full selected specimen in the actual viewport. Viewers may then freely orbit or zoom.
  function fitPoints(points) {
    const sinY=Math.sin(desiredYaw),cosY=Math.cos(desiredYaw),sinP=Math.sin(desiredPitch),cosP=Math.cos(desiredPitch);
    const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*(activeView==='cell'||activeView==='pathway'?.94:.85),tanH=tanV*camera.aspect;
    let distance=3.3;
    for(const [x,y,z] of points){
      const dx=x-desiredTarget.x,dy=y-desiredTarget.y,dz=z-desiredTarget.z,along=sinY*dx+cosY*dz;
      const depth=along*cosP+dy*sinP;
      const right=cosY*dx-sinY*dz,up=dy*cosP-along*sinP;
      const roll=cellRoll();
      distance=Math.max(distance,depth+Math.abs(right*Math.cos(roll)+up*Math.sin(roll))/tanH,depth+Math.abs(up*Math.cos(roll)-right*Math.sin(roll))/tanV);
    }
    desiredRadius=clamp(distance,3.3,90);
  }
  function fitBox(lo,hi){
    const points=[];for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])points.push([x,y,z]);
    fitPoints(points);
  }
  function cellRoll(){return activeView==='cell'||activeView==='pathway'?camera.aspect<.9?-.27:-.105:0;}
  function cellComposition(id=null) {
    desiredYaw=id==='transport'||id==='product'?.35:.26;
    desiredPitch=activeView==='pathway'?.22:.31;
    desiredTarget.set(id==='product'||id==='transport'?.28:0,4.02,0);
    if(state.isolate && state.isolate!=='chassis'){
      const point=CELL_POINTS[state.isolate]||CELL_POINTS.enzyme;
      desiredTarget.set(...point);
      if(['product','transport','flux'].includes(state.isolate)){
        desiredTarget.set(2.62,3.95,.12);fitBox([-.64,2.32,-.73],[5.45,5.58,1.1]);
      }else{fitBox([point[0]-1.55,point[1]-1.2,point[2]-.8],[point[0]+1.55,point[1]+1.2,point[2]+.8]);}
    }else{
      const points=[[-5.23,4.04,.16],[5.25,4.28,.22],[-4.12,4.32,.2],[4.34,4.4,.4]];
      for(const x of [-2.65,0,2.65])for(let i=0;i<14;i++){
        const angle=i*Math.PI/7,r=state.chassis==='yeast'?2.06:1.6;
        points.push([x,4+Math.cos(angle)*r,Math.sin(angle)*r]);
      }
      fitPoints(points);
    }
  }
  function setView(view){if(!['plant','vessel','cell','pathway'].includes(view))return;if(activeView&&activeView!==view)state.isolate=null;activeView=view;state.view=view;selected=null;host.dataset.view=view;
    if(view==='plant'){desiredTarget.set(week===8?4.2:.3,3.6,0);desiredYaw=.39;desiredPitch=.24;fitBox(week===8?[-6,-.1,-3]:[-9,-.1,-8],week===8?[14.4,8,3]:[9,9,4]);}
    if(view==='vessel'){desiredTarget.set(.2,3.55,0);desiredYaw=.36;desiredPitch=.14;fitBox([-5.15,.1,-1.8],[5.2,7.4,2]);}
    if(view==='cell'||view==='pathway')cellComposition();
    host.querySelector('[data-scene-status]').textContent=T(view==='plant'?'工业现场 · 全厂视角':view==='vessel'?'反应器 · 过程剖面':view==='cell'?'细胞内部 · 资源与反应':'代谢网络 · 通量与证据',view==='plant'?'PLANT · PROCESS OVERVIEW':view==='vessel'?'REACTOR · PROCESS CUTAWAY':view==='cell'?'CELL · RESOURCES & REACTIONS':'PATHWAY · FLUX & EVIDENCE');
    options.onState?.({view,isolate:state.isolate||null});
  }
  function selectObject(id,withFocus=false){selected=id;options.onSelect?.(id);options.onAction?.('judge',id);if(id==='chassis'&&plant.visible){setView('cell');selected='chassis';}else if(withFocus)focus(id);}
  function focus(id){
    if(!LABELS[id])return;
    const intracellular=(id==='product'&&week<=2)||['chassis','precursor','enzyme','cofactor','transport','dna','rna','protein','flux','balance'].includes(id);
    if(intracellular&&['plant','vessel'].includes(activeView))setView('cell');
    if(['vessel','oxygen','recovery'].includes(id)&&!['plant','vessel'].includes(activeView))setView(id==='recovery'?'plant':'vessel');
    if(state.isolate&&state.isolate!==id){state.isolate=null;options.onState?.({isolate:null});}
    if(['plant','vessel'].includes(activeView)){
      if(id==='recovery'||id==='product'&&week===8){
        desiredTarget.set(9,2.2,1);desiredYaw=.19;desiredPitch=.21;fitBox([4.4,-.1,-.7],[14.25,4.3,3.4]);
      }else if(WORLD_POINTS[id]){
        const point=WORLD_POINTS[id];desiredTarget.set(point[0]*.15,3.55,0);desiredYaw=.32;desiredPitch=.19;
        fitBox([-5.2,.1,-1.7],[5.2,7.3,2]);
      }
    }else cellComposition(id);
    selected=id;
  }
  const normalizedYaw=value=>value>=-Math.PI&&value<=Math.PI?value:((value+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  function getCameraPose(){const canonicalYaw=normalizedYaw(desiredYaw);return {composition:2,target:desiredTarget.toArray(),yaw:canonicalYaw,pitch:desiredPitch,radius:desiredRadius,fitScale,view:activeView,current:{target:lookTarget.toArray(),yaw:canonicalYaw+normalizedYaw(yaw-desiredYaw),pitch,radius}};}
  function restoreCameraPose(pose,snap=false){
    if(!pose||typeof pose!=='object'||Array.isArray(pose)||!Array.isArray(pose.target)||pose.target.length!==3||!pose.target.every(Number.isFinite)||![pose.yaw,pose.pitch,pose.radius].every(Number.isFinite))return false;
    if(pose.view!==undefined&&!['plant','vessel','cell','pathway'].includes(pose.view))return false;
    if(pose.fitScale!==undefined&&(!Number.isFinite(pose.fitScale)||pose.fitScale<=0))return false;
    if(pose.view&&pose.view!==activeView)setView(pose.view);
    // Migrate the exact automatic close-up emitted by the earlier renderer; keep free camera poses intact.
    if(!pose.composition&&!state.isolate&&['cell','pathway'].includes(activeView)&&pose.radius===6.4&&pose.pitch===.15){
      const automatic=Object.keys(CELL_POINTS).find(k=>CELL_POINTS[k].every((v,i)=>v===pose.target[i]));
      if(automatic){cellComposition(automatic);pose={...pose,target:desiredTarget.toArray(),radius:desiredRadius,yaw:desiredYaw,pitch:desiredPitch,fitScale,current:null};}
    }
    desiredTarget.set(clamp(pose.target[0],-45,45),clamp(pose.target[1],-3,22),clamp(pose.target[2],-45,45));
    desiredYaw=normalizedYaw(pose.yaw);desiredPitch=clamp(pose.pitch,-.45,1.1);
    desiredRadius=clamp(pose.radius*fitScale/(pose.fitScale||fitScale),3.3,90);
    if(snap){
      const cur=pose.current,hasCurrent=cur&&Array.isArray(cur.target)&&cur.target.length===3&&cur.target.every(Number.isFinite)&&[cur.yaw,cur.pitch,cur.radius].every(Number.isFinite);
      yaw=hasCurrent?desiredYaw+normalizedYaw(cur.yaw-pose.yaw):desiredYaw;pitch=hasCurrent?clamp(cur.pitch,-.45,1.1):desiredPitch;radius=hasCurrent?clamp(cur.radius*fitScale/(pose.fitScale||fitScale),3.3,90):desiredRadius;
      if(hasCurrent)lookTarget.set(clamp(cur.target[0],-45,45),clamp(cur.target[1],-3,22),clamp(cur.target[2],-45,45));else lookTarget.copy(desiredTarget);
      camera.position.set(lookTarget.x+Math.sin(yaw)*Math.cos(pitch)*radius,lookTarget.y+Math.sin(pitch)*radius,lookTarget.z+Math.cos(yaw)*Math.cos(pitch)*radius);camera.lookAt(lookTarget);
    }
    state.cameraPose=getCameraPose();return true;
  }
  function setState(patch={}){const previousIsolate=state.isolate,previousChassis=state.chassis,previousProduct=state.caseProduct,previousLayer=state.layer;state={...state,...patch};for(const key of ['feed','oxygen','allocation','intervention','cofactor'])if(key in patch)state[key]=clamp(Number(patch[key])||0,0,100);if('recovery'in patch)state.recovery=clamp(Number(patch.recovery)||0,.01,1);if('phase'in patch)state.phase=clamp(Number(patch.phase)||0,0,48);if('running'in patch){playing=patch.running!==false;host.classList.toggle('is-paused',!playing);}if(patch.view&&patch.view!==activeView)setView(patch.view);if(['cell','pathway'].includes(activeView)&&(state.isolate!==previousIsolate||state.chassis!==previousChassis))cellComposition(selected);if(patch.cameraPose!==undefined)restoreCameraPose(patch.cameraPose);if(previousChassis!==state.chassis||previousProduct!==state.caseProduct||previousLayer!==state.layer)positionLabels();return {...state};}
  function setPlaying(on){playing=!!on;state.running=playing;host.classList.toggle('is-paused',!playing);options.onState?.({running:playing});}
  function resize(){const rect=host.getBoundingClientRect(),w=Math.max(1,rect.width),height=Math.max(200,rect.height);renderer.setSize(w,height,false);camera.aspect=w/height;const nextFit=Math.max(1,1.65/camera.aspect);desiredRadius=clamp(desiredRadius*nextFit/fitScale,3.3,90);fitScale=nextFit;camera.updateProjectionMatrix();}
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  const pointers=new Map();let down=null,pinch=0;
  function pointerDown(e){canvas.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});down={x:e.clientX,y:e.clientY,moved:0};dragging=true;canvas.classList.add('is-dragging');if(pointers.size===2){const a=[...pointers.values()];pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}e.preventDefault();}
  function pointerMove(e){if(!pointers.has(e.pointerId))return;const previous=pointers.get(e.pointerId),dx=e.clientX-previous.x,dy=e.clientY-previous.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(down)down.moved+=Math.abs(dx)+Math.abs(dy);if(pointers.size===2){const a=[...pointers.values()],next=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);desiredRadius=clamp(desiredRadius*pinch/Math.max(5,next),3.3,65);pinch=next;}else if(e.shiftKey||e.buttons===2){const right=new THREE.Vector3().setFromMatrixColumn(camera.matrix,0),up=new THREE.Vector3(0,1,0);desiredTarget.addScaledVector(right,-dx*desiredRadius*.0015);desiredTarget.addScaledVector(up,dy*desiredRadius*.0015);}else{desiredYaw-=dx*.006;desiredPitch=clamp(desiredPitch+dy*.005,-.45,1.1);}e.preventDefault();}
  function pointerUp(e){const click=down&&down.moved<7&&pointers.size===1;pointers.delete(e.pointerId);if(!pointers.size){dragging=false;canvas.classList.remove('is-dragging');}if(click){const box=canvas.getBoundingClientRect();pointer.set((e.clientX-box.left)/box.width*2-1,-(e.clientY-box.top)/box.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(interactive,false).find(x=>{let o=x.object;while(o){if(!o.visible)return false;o=o.parent;}return true;});if(hit)selectObject(hit.object.userData.hotspot,true);}down=null;}
  function wheel(e){desiredRadius=clamp(desiredRadius*Math.exp(e.deltaY*.001),3.3,65);e.preventDefault();}
  function key(e){const delta=.12;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')desiredYaw-=delta;if(e.key==='ArrowRight')desiredYaw+=delta;if(e.key==='ArrowUp')desiredPitch=clamp(desiredPitch+delta,-.45,1.1);if(e.key==='ArrowDown')desiredPitch=clamp(desiredPitch-delta,-.45,1.1);if(e.key==='+')desiredRadius=clamp(desiredRadius*.9,3.3,65);if(e.key==='-')desiredRadius=clamp(desiredRadius*1.1,3.3,65);if(e.key===' ')setPlaying(!playing);}
  const prevent=e=>e.preventDefault();
  for(const [name,fn,opts]of [['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',pointerUp],['pointercancel',pointerUp],['wheel',wheel,{passive:false}],['keydown',key],['contextmenu',prevent]]){canvas.addEventListener(name,fn,opts);cleanup.push(()=>canvas.removeEventListener(name,fn,opts));}
  setView(state.view||DEFAULTS.view);
  setState(state);
  restoreCameraPose(options.initial?.cameraPose,true);
  // Restore the inspected part without moving the camera or recording a learner action.
  if(Object.hasOwn(LABELS,options.initial?.selectedObject))selected=options.initial.selectedObject;
  positionLabels();
  raf=requestAnimationFrame(frame);
  const api={setState,getState:()=>({...state}),getCameraPose,focus,setView,setPlaying,capture(){renderer.render(scene,camera);return canvas.toDataURL('image/png');},getDiagnostics:()=>({renderer:'webgl',calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,camera:camera.position.toArray(),view:activeView,clock,playing}),reset(){setState({...DEFAULTS,view:activeView,isolate:null,cameraPose:undefined});setView(activeView);},dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();cleanup.forEach(f=>f());scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();host.replaceChildren();host.classList.remove('factory-scene');}};
  return api;
}

function fallbackScene(host,original,options){
  const canvas=original.cloneNode(false);original.replaceWith(canvas);
  const ctx=canvas.getContext('2d'),lang=options.lang,T=(zh,en)=>lang==='en'?en:zh;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state={...DEFAULTS,...options.initial},view=state.view,selected=Object.hasOwn(LABELS,state.selectedObject)?state.selectedObject:null,clock=0,raf=0,last=performance.now(),disposed=false;
  host.classList.add('factory-canvas-fallback');host.dataset.renderer='canvas2d';host.dataset.view=view;
  host.querySelector('[data-scene-status]').textContent=T('二维交互示意','INTERACTIVE 2D DIAGRAM');
  canvas.setAttribute('aria-label',T('二维教学示意。选择部件查看位置与流向。','Interactive teaching diagram. Select a component to locate it and trace its flow.'));
  host.querySelector('.factory-view-hint').textContent=T('选择部件 · 方向键切换 · 空格播放或暂停','Select a part · arrow keys to explore · space to play or pause');
  const layer=host.querySelector('.factory-label-layer'),buttons=new Map();
  const inside=()=>view==='cell'||view==='pathway';
  const retains=()=>state.caseProduct==='lycopene'&&state.chassis!=='cellfree';
  function name(id){
    if(id==='product'&&inside()){
      const product=state.caseProduct==='lycopene'?T('番茄红素','Lycopene'):state.caseProduct==='lactate'?T('乳酸','Lactate'):state.caseProduct==='lysine'?T('赖氨酸','Lysine'):T('产物','Product');
      return product+' · '+(retains()?T('膜内蓄积','membrane retention'):state.chassis==='cellfree'?T('反应液','reaction mixture'):T('输出','export'));
    }
    if(id==='ppp'&&state.chassis==='cellfree')return T('辅因子再生','Cofactor regeneration');
    return LABELS[id]?.[lang==='en'?1:0]||id;
  }
  const cellPoints={feed:[.07,.53],chassis:[.32,.27],emp:[.27,.52],ppp:[.39,.42],tca:[.44,.66],
    precursor:[.32,.52],cofactor:[.41,.42],enzyme:[.52,.54],transport:[.80,.53],product:[.89,.53],
    dna:[.32,.63],rna:[.37,.45],protein:[.57,.42],flux:[.63,.54],balance:[.52,.66],sensor:[.68,.41]};
  const industrial={feed:[.13,.33],oxygen:[.18,.64],vessel:[.44,.50],chassis:[.51,.62],sensor:[.52,.37],product:[.74,.63],recovery:[.82,.59]};
  function points(){
    return inside()?{...cellPoints,product:retains()?[.70,.71]:state.chassis==='cellfree'?[.7,.59]:cellPoints.product}:industrial;
  }
  function focus(id){
    if(!LABELS[id])return;
    if(!inside()&&(!Object.hasOwn(industrial,id)||id==='chassis'||id==='product'&&options.week<=2))setView('cell');
    if(inside()&&['vessel','oxygen','recovery'].includes(id))setView(id==='recovery'?'plant':'vessel');
    if(state.isolate&&state.isolate!==id){state.isolate=null;options.onState?.({isolate:null});}
    selected=id;syncLabels();
  }
  function choose(id){focus(id);options.onSelect?.(id);options.onAction?.('judge',id);}
  function syncLabels(){
    const positions=points(),active=inside()?['feed','enzyme',state.chassis==='cellfree'?'ppp':'transport','product']:['feed','vessel','chassis','product',...(options.week===8?['recovery']:[])];
    if(selected&&positions[selected]&&!active.includes(selected))active.push(selected);
    for(const [id,el] of buttons)el.hidden=!active.includes(id)||!!(state.isolate&&state.isolate!==id);
    for(const id of active){
      let el=buttons.get(id);
      if(!el){el=document.createElement('button');el.type='button';el.className='factory-hotspot';el.dataset.hotspot=id;el.innerHTML='<i></i><span></span>';el.onclick=()=>choose(id);layer.append(el);buttons.set(id,el);}
      el.hidden=!!(state.isolate&&state.isolate!==id);
      el.querySelector('span').textContent=name(id);el.setAttribute('aria-label',name(id));el.classList.toggle('is-selected',selected===id);
      const [x,y]=positions[id];el.style.left=clamp(x*host.clientWidth,el.offsetWidth/2+6,host.clientWidth-el.offsetWidth/2-6)+'px';
      el.style.top=(y*100+(id==='product'?9:id==='enzyme'?-11:0))+'%';
    }
  }
  function setView(value){
    if(!['plant','vessel','cell','pathway'].includes(value))return;
    if(view!==value){state.isolate=null;selected=null;}
    state.view=view=value;host.dataset.view=view;syncLabels();options.onState?.({view,isolate:state.isolate||null});
  }
  function draw(now){
    if(disposed)return;
    if(state.running&&!reduced)clock+=Math.min(.05,Math.max(0,now-last)/1000);
    last=now;
    const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(devicePixelRatio||1,1.5);
    if(w<=0||h<=0){raf=requestAnimationFrame(draw);return;}
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;syncLabels();}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const bg=ctx.createRadialGradient(w*.45,h*.48,3,w*.5,h*.47,Math.max(w,h)*.75);bg.addColorStop(0,'#354b42');bg.addColorStop(1,'#122522');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#b4cfb717';ctx.lineWidth=.7;ctx.beginPath();
    for(let i=1;i<14;i++){ctx.moveTo(w*i/14,h*.18);ctx.lineTo(w*i/14,h*.82);}
    for(let i=1;i<=7;i++){ctx.moveTo(w*.05,h*(.13+i*.092));ctx.lineTo(w*.95,h*(.13+i*.092));}ctx.stroke();
    const positions=points();
    function line(a,b,color,width=2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a[0]*w,a[1]*h);ctx.lineTo(b[0]*w,b[1]*h);ctx.stroke();}
    function shell(x,y,ww,hh,r,fill,stroke,width=1){ctx.beginPath();ctx.roundRect(x*w,y*h,ww*w,hh*h,r);ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
    const flow=Number.isFinite(Number(state.fluxFactor))?clamp(Number(state.fluxFactor),0,1):clamp(state.feed/100*(.2+.8*state.oxygen/100)*(.2+.8*state.cofactor/100),0,1);
    if(inside()){
      const cellfree=state.chassis==='cellfree';
      const radius=cellfree?12:Math.min(w*.17,h*.20);
      shell(.15,.27,.66,.46,radius,'#40584a','#b1b49a',2);
      shell(.161,.285,.638,.43,radius,'#19392e',cellfree?'#74adb0':'#cdae77',4);
      for(let i=0;i<35&&!cellfree;i++){const x=w*(.29+i*.011),y=h*.724;ctx.fillStyle='#bcb99a';ctx.fillRect(x,y,Math.max(1,w*.004),3);}
      ctx.fillStyle='#8d765e';ctx.strokeStyle='#dac8a1';ctx.lineWidth=2;
      for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse((.50+.024*k)*w,(.55+.017*Math.sin(4*k))*h,.017*w,.038*h,k*.83,0,2*Math.PI);ctx.fill();ctx.stroke();}
      line(positions.feed,positions.enzyme,'#9bbcaf',2);line(positions.cofactor,positions.enzyme,'#b8ad88',1.6);
      const end=positions.product;line(positions.enzyme,end,retains()?'#d78b69':'#d4b47b',2.3);
      if(!cellfree&&!retains()){for(const a of [-1,1])line([.78,.53+.016*a],[.83,.53+.016*a],'#bc8c68',3);}
      if(retains())for(let i=0;i<5;i++)line([.65+i*.013,.693],[.67+i*.013,.719],'#d48968',3);
      if(flow>0)for(let i=0;i<4;i++){
        const u=(clock*(.08+.15*flow)+i/4)%1,origin=positions.enzyme;
        const x=w*mix(origin[0],end[0],u),y=h*mix(origin[1],end[1],u);
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(h*(end[1]-origin[1]),w*(end[0]-origin[0])));ctx.fillStyle='#efcf8d';ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(-3,-3);ctx.lineTo(-3,3);ctx.closePath();ctx.fill();ctx.restore();
      }
    }else{
      shell(.32,.28,.24,.44,Math.min(w*.06,28),'#647e74','#a6b5aa',2.5);
      shell(.338,.39,.204,.30,Math.min(w*.04,18),'#365f53','#bcbea1',1.4);
      line([.44,.26],[.44,.65],'#c3c8ae',3);line([.39,.55],[.49,.56],'#d1c4a4',4);
      line(industrial.feed,[.35,.33],'#acc9bc',3);line(industrial.oxygen,[.34,.64],'#91b4c2',2);
      line([.49,.68],[.71,.68],'#c8ad75',3);line([.71,.68],industrial.product,'#c8ad75',3);
      if(options.week===8||selected==='recovery')shell(.75,.43,.13,.28,11,'#566c61','#d7c196',2);
    }
    if(selected&&positions[selected]){const [x,y]=positions[selected];ctx.strokeStyle='#f6d595';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x*w,y*h,9,0,Math.PI*2);ctx.stroke();}
    raf=requestAnimationFrame(draw);
  }
  function click(e){
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const nearest=Object.entries(points()).reduce((a,b)=>Math.hypot(a[1][0]*r.width-x,a[1][1]*r.height-y)<Math.hypot(b[1][0]*r.width-x,b[1][1]*r.height-y)?a:b);
    choose(nearest[0]);
  }
  function key(e){
    if(e.key===' '){e.preventDefault();setPlaying(!state.running);return;}
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();const ids=[...buttons].filter(([,el])=>!el.hidden).map(([id])=>id);
    choose(ids[(ids.indexOf(selected)+(e.key==='ArrowLeft'?-1:1)+ids.length)%ids.length]);
  }
  function setPlaying(on){state.running=!!on;host.classList.toggle('is-paused',!on);options.onState?.({running:!!on});}
  canvas.addEventListener('click',click);canvas.addEventListener('keydown',key);syncLabels();raf=requestAnimationFrame(draw);
  return {
    setState(p){state={...state,...p};if(p.view&&p.view!==view)setView(p.view);if('running' in p)host.classList.toggle('is-paused',!state.running);syncLabels();},
    getState:()=>({...state}),getCameraPose:()=>({view}),getDiagnostics:()=>({renderer:'canvas2d',view,clock,playing:state.running,selected}),
    focus,setView,setPlaying,capture:()=>canvas.toDataURL('image/png'),
    reset(){state={...DEFAULTS};selected=null;setView(DEFAULTS.view);},
    dispose(){disposed=true;cancelAnimationFrame(raf);canvas.removeEventListener('click',click);canvas.removeEventListener('keydown',key);host.replaceChildren();host.classList.remove('factory-scene','factory-canvas-fallback');}
  };
}
