import * as THREE from '../vendor/three.module.js';

// Stylized cutaway of a teaching specimen. Positions, thicknesses and protein folds are schematic.
export function buildCellExhibit({cell,objects,mat,geom,mesh,ball,lineTube,ring,pick,flowPath,glass,steel,cleanup}) {
  const group=(parent=cell)=>{const child=new THREE.Group();parent.add(child);return child;};
  const make=(color,roughness=.5,extra={})=>mat({color,roughness,metalness:.12,...extra});
  const shell=make(0x668375,.4,{side:THREE.DoubleSide,clearcoat:.4});
  const cytosol=make(0x243d36,.61,{side:THREE.DoubleSide});
  const wall=make(0xd3b580,.55,{side:THREE.DoubleSide});
  const lining=make(0x86a994,.55,{side:THREE.DoubleSide});
  const pearl=make(0xd9c9a4,.45), clay=make(0xbb805a,.47), jade=make(0x6baca1,.46);
  const violet=make(0x868096,.54), slate=make(0x507b77,.51);
  const amber=make(0xcf9958,.36), rimLight=make(0xe4bd7a,.36,{emissive:0xad753a,emissiveIntensity:.28});
  // Mineral-like grain and interwoven fibres give the exposed envelope a shaded relief at close zoom.
  const tissue=document.createElement('canvas');tissue.width=512;tissue.height=256;
  const tc=tissue.getContext('2d'),pixels=tc.createImageData(512,256);
  let seed=709;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let y=0;y<256;y++)for(let x=0;x<512;x++){
    const wave=Math.sin(x*.081+y*.17+3*Math.sin(y*.049)+2*Math.sin(x*.053))+Math.sin(y*.19-x*.036+2*Math.sin(x*.09+y*.031));
    const shade=166+wave*9+random()*45;
    const i=(512*y+x)*4;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=shade;pixels.data[i+3]=255;
  }
  tc.putImageData(pixels,0,0);
  for(let i=0;i<1700;i++){const x=random()*512,y=random()*256;tc.strokeStyle=i%3?'#b8b8b87a':'#64646475';tc.lineWidth=.6+random()*1.6;tc.beginPath();tc.moveTo(x,y);tc.quadraticCurveTo(x+2,y-3,x+4+random()*8,y-1);tc.stroke();}
  const grain=new THREE.CanvasTexture(tissue);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(3,2);cleanup.push(()=>grain.dispose());
  for(const material of [shell,cytosol,lining,clay,jade,slate]){material.bumpMap=grain;material.bumpScale=.032;material.roughnessMap=grain;}
  cytosol.map=grain;shell.map=grain;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=384;
  const ctx=canvas.getContext('2d');
  const glow=ctx.createRadialGradient(260,158,12,253,171,340);
  glow.addColorStop(0,'#344d52');glow.addColorStop(.58,'#24383c');glow.addColorStop(1,'#101d23');
  ctx.fillStyle=glow;ctx.fillRect(0,0,512,384);
  const backdrop=new THREE.CanvasTexture(canvas);backdrop.colorSpace=THREE.SRGBColorSpace;cleanup.push(()=>backdrop.dispose());
  // A ruled specimen stage and a soft contact shadow provide a depth reference while orbiting.
  const base=group();
  objects.exhibitStage=base;
  const plateCanvas=document.createElement('canvas');plateCanvas.width=512;plateCanvas.height=384;
  const pc=plateCanvas.getContext('2d');
  pc.fillStyle='#354a48';pc.fillRect(0,0,512,384);
  pc.strokeStyle='#a3b6aa23';pc.lineWidth=.65;pc.beginPath();
  for(let n=0;n<=512;n+=19){pc.moveTo(n,0);pc.lineTo(n,384);pc.moveTo(0,n);pc.lineTo(512,n);}pc.stroke();
  pc.globalCompositeOperation='destination-in';
  const fade=pc.createRadialGradient(256,192,22,256,192,195);fade.addColorStop(0,'rgba(0,0,0,.82)');fade.addColorStop(.6,'rgba(0,0,0,.56)');fade.addColorStop(1,'transparent');pc.fillStyle=fade;pc.fillRect(0,0,512,384);
  const plateTexture=new THREE.CanvasTexture(plateCanvas);plateTexture.colorSpace=THREE.SRGBColorSpace;cleanup.push(()=>plateTexture.dispose());
  const plateMaterial=new THREE.MeshBasicMaterial({map:plateTexture,transparent:true,depthWrite:false});cleanup.push(()=>plateMaterial.dispose());
  const deck=mesh(new THREE.PlaneGeometry(31,23),plateMaterial,base,[0,-1.86,0],[-Math.PI/2,0,0]);deck.renderOrder=-2;
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=256;shadowCanvas.height=128;
  const sc=shadowCanvas.getContext('2d');sc.scale(2,1);
  const shade=sc.createRadialGradient(64,64,3,64,64,64);shade.addColorStop(0,'rgba(9,20,17,.78)');shade.addColorStop(.56,'rgba(9,20,17,.48)');shade.addColorStop(1,'rgba(9,20,17,0)');
  sc.fillStyle=shade;sc.fillRect(0,0,128,128);
  const shadow=new THREE.CanvasTexture(shadowCanvas);cleanup.push(()=>shadow.dispose());
  mesh(new THREE.PlaneGeometry(13,5.5),mat({map:shadow,transparent:true,depthWrite:false,roughness:1}),base,[.12,-1.84,0],[-Math.PI/2,0,0]);
  cell.position.y=4;

  // A capsule cut along its near face. Four envelope bands meet the exposed edges continuously.
  function surface(u,v,depth,lip,shape) {
    const x=(u*2-1)*4.04;
    const cap=Math.max(0,Math.abs(x)-2.48);
    const radius=shape==='yeast'
      ? Math.sqrt(Math.max(0,1-(x/4.04)**2))*2.05
      : Math.sqrt(Math.max(0,1.56**2-cap**2));
    const endFraction=Math.min(1,Math.max(0,(Math.abs(x)-2.54)/1.17));
    const taper=1-endFraction*endFraction*(3-2*endFraction);
    const upper=.84*taper,lower=1.17*taper;
    const angle=lip===1?upper:lip===-1?Math.PI*2-lower:upper+v*(Math.PI*2-upper-lower);
    // Leave a small axial lumen at each pole for the transport channel.
    const r=Math.max(.27,radius)*depth;
    return [x,Math.sin(angle)*r,Math.cos(angle)*r*.94];
  }
  function patch(parent,material,n,m,point) {
    const pos=[],idx=[],uv=[];
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){pos.push(...point(i/n,j/m));uv.push(i/n,j/m);}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;idx.push(a,b,a+1,b,b+1,a+1);}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(idx);geometry.computeVertexNormals();return mesh(geometry,material,parent);
  }
  function envelope(parent,shape) {
    pick(patch(parent,shell,48,38,(u,v)=>surface(u,v,1,0,shape)),'chassis');
    pick(patch(parent,cytosol,48,34,(u,v)=>surface(u,v,.812,0,shape)),'chassis');
    for(const side of [-1,1]) {
      for(const [outer,inner,material] of [[1,.963,lining],[.963,.894,wall],[.894,.855,slate],[.855,.812,lining]]){
        patch(parent,material,48,1,(u,v)=>surface(u,v,outer+(inner-outer)*v,side,shape));
      }
    }
  }
  const bacterium=group();objects.cellShell=bacterium;envelope(bacterium,'bacillus');
  const outletSection=group();objects.portContext=outletSection;
  for(const [depth,m] of [[1,shell],[.83,cytosol]])patch(outletSection,m,18,24,(u,v)=>surface(.74+.26*u,v,depth,0,'bacillus'));
  for(const side of [-1,1])patch(outletSection,wall,18,1,(u,v)=>surface(.74+.26*u,0,.83+.17*v,side,'bacillus'));
  const yeast=group();objects.yeast=yeast;envelope(yeast,'yeast');
  const bud=ball(.84,shell,yeast,[2.63,1.22,-.49],24);bud.scale.set(1.15,.93,1);pick(bud,'chassis');
  const nucleus=ball(.51,slate,yeast,[-1.05,-.35,-.73],20);nucleus.scale.set(1.22,.84,.76);pick(nucleus,'dna');
  const membrane=group();objects.membrane=membrane;
  // Ordered phospholipid rows expose the membrane cross-section without filling the bath with dots.
  const count=83;
  const heads=new THREE.InstancedMesh(geom(new THREE.SphereGeometry(1,8,5)),pearl,count*4);
  const tails=new THREE.InstancedMesh(geom(new THREE.CylinderGeometry(.012,.012,1,5)),clay,count*2);
  membrane.add(heads,tails);
  const d=new THREE.Object3D(),from=new THREE.Vector3(),to=new THREE.Vector3(),dy=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  for(let i=0;i<count;i++)for(let k=0;k<2;k++){
    const u=(i+1)/(count+1),side=k===0?-1:1;
    from.fromArray(surface(u,0,.900,side,'bacillus'));to.fromArray(surface(u,0,.839,side,'bacillus'));
    for(const [offset,v] of [from,to].entries()){d.position.copy(v);d.quaternion.identity();d.scale.set(.032,.036,.03);d.updateMatrix();heads.setMatrixAt(4*i+2*k+offset,d.matrix);}
    dy.subVectors(to,from);d.position.copy(from).lerp(to,.5);d.scale.set(1,dy.length(),1);d.quaternion.setFromUnitVectors(up,dy.normalize());d.updateMatrix();tails.setMatrixAt(2*i+k,d.matrix);
  }
  objects.cytoplasm=group();
  // Peripheral ribonucleoprotein relief sits against the recessed matrix rather than on the reaction path.
  const ribo=new THREE.InstancedMesh(geom(new THREE.DodecahedronGeometry(1,1)),slate,90);
  objects.cytoplasm.add(ribo);
  for(let j=0;j<45;j++){
    const u=.12+.76*random(),v=.21+.55*random(),xyz=surface(u,v,.80,0,'bacillus');
    d.position.fromArray(xyz);d.rotation.set(random(),random(),random());d.scale.set(.098,.052,.069);d.updateMatrix();ribo.setMatrixAt(2*j,d.matrix);
    d.position.x+=.063;d.position.y+=.021;d.scale.set(.059,.055,.05);d.updateMatrix();ribo.setMatrixAt(2*j+1,d.matrix);
  }
  // Compact rope-like nucleoid, shown behind the catalytic pathway.
  const dnaGroup=group();objects.dnaGroup=dnaGroup;
  for(let j=0;j<2;j++){
    const ps=[];for(let i=0;i<=50;i++){const a=i/50*2*Math.PI;ps.push([-1.86+.73*Math.cos(a)+.24*Math.sin(3*a+j),-.61+.20*Math.sin(2*a+j*.4),-.52+.23*Math.sin(3*a+j)]);}
    pick(lineTube(ps,.032,j===0?violet:slate,dnaGroup,true).tube,'dna');
  }
  function foldedProtein(parent,material,id,scale=1) {
    // Three helical domains joined by a continuous folded backbone.
    const protein=group(parent);protein.scale.setScalar(scale);
    const backbone=[];
    // An asymmetric pair of folded lobes leaves the front binding cleft visible.
    for(let i=0;i<2;i++){
      const geo=new THREE.SphereGeometry(.34,28,18),positions=geo.getAttribute('position');
      for(let j=0;j<positions.count;j++){
        const x=positions.getX(j),y=positions.getY(j),z=positions.getZ(j);
        const swell=1+.17*Math.sin(x*10+y*8+i)+.11*Math.cos(z*11-y*9);
        positions.setXYZ(j,x*swell*(i?.70:1),y*swell*(i?1.15:1.04),z*swell*.82);
      }
      geo.computeVertexNormals();pick(mesh(geo,material,protein,[i?.23:-.16,i?.16:-.08,-.07]),id);
    }
    const band=make(material.color.getHex(),.38,{side:THREE.DoubleSide});
    band.color.lerp(new THREE.Color(0xe8dbb6),.30);
    patch(protein,band,60,2,(u,v)=>{
      const a=u*2.5*Math.PI,h=.14*(v-.5);
      return [.45*Math.cos(a)+h*.35,-.34+.72*u+h,.29*Math.sin(a)+.09+h*Math.sin(a)];
    });
    for(let j=0;j<3;j++){
      const a=j*2.15;
      for(let i=0;i<=27;i++){
        const u=i/27,ang=u*2*Math.PI*2.4+j;
        backbone.push([Math.cos(a)*.23+Math.cos(ang)*.13+u*.08,-.36+u*.72,Math.sin(a)*.22+Math.sin(ang)*.12]);
      }
      if(j<2)backbone.push([Math.cos(a+.8)*.35,.16,Math.sin(a+.8)*.23]);
    }
    pick(lineTube(backbone,.034,material,protein).tube,id);
    return protein;
  }
  for(const [i,p] of [[-1.92,.10,.07],[.08,.09,.15],[1.92,.11,.18]].entries()){
    const g=group();g.position.set(...p);objects.enzymes.push(g);
    foldedProtein(g,[jade,clay,slate][i],i===1?'enzyme':'precursor',i===1?1.25:.88);
    if(i===1){const pocket=ring(.14,.024,rimLight,g,[.12,.04,.31],[.15,.3,-.4]);pick(pocket,'enzyme');}
  }
  const pool=group();pool.position.set(-1.04,.88,-.12);objects.pool=pool;
  for(let j=0;j<3;j++){
    const ctr=[-.3+.28*j,.06*Math.sin(j),.05*j],p=[];
    for(let i=0;i<6;i++){const a=2*Math.PI*i/6;p.push([ctr[0]+Math.cos(a)*.145,ctr[1]+Math.sin(a)*.145,ctr[2]]);}
    pick(lineTube(p,.035,j===1?amber:pearl,pool,true).tube,'cofactor');
  }
  const ports=group();objects.portsGroup=ports;
  function channel(x,radius,material,id) {
    const port=group(ports);port.position.set(x,.04,.16);const helices=7;
    for(let j=0;j<helices;j++){
      const a=j/helices*Math.PI*2,path=[];
      for(let i=0;i<=27;i++){
        const t=i/27,b=a+.25*(t-.5),w=Math.sin(t*Math.PI)*.055;
        const h=t*Math.PI*4.5;
        path.push([-.40+t*.80,(radius+w+.042*Math.cos(h))*Math.sin(b)+.035*Math.sin(h)*Math.cos(b),(radius+w+.042*Math.cos(h))*Math.cos(b)-.035*Math.sin(h)*Math.sin(b)]);
      }
      pick(lineTube(path,.058,material,port).tube,id);
      const helix=ball(.12,material,port,[0,(radius+.025)*Math.sin(a),(radius+.025)*Math.cos(a)],12);
      helix.scale.set(2.95,.88,.86);helix.rotation.x=-a;pick(helix,id);
    }
    objects.membranePorts.push(port);
  }
  channel(3.95,.29,clay,'transport');channel(-3.95,.22,jade,'feed');
  const flow=(points,color,count,id,speed)=>flowPath(points,color,count,id,speed,cell);
  flow([[-5.18,.04,.16],[-4,.04,.16],[-3.12,.05,.16],[-1.94,.10,.12]],0x7ebbb0,5,'feed',1);
  flow([[-1.91,.1,.12],[-1.32,.22,.2],[-.61,.15,.24],[.05,.12,.22]],0x91bfb4,4,'precursor',.9);
  flow([[.06,.12,.22],[1.12,.33,.16],[2.23,.15,.2],[3.25,.04,.16],[3.95,.04,.16],[4.5,.04,.16],[5.15,.28,.22]],0xe6b86f,8,'product',.9).route='export';
  flow([[.06,.12,.22],[.97,.23,.16],[2.03,.08,.32],[2.55,-.30,.53]],0xdab976,5,'product',.73).route='mixture';
  const deposit=surface(.84,0,.92,-1,'bacillus');
  flow([[.06,.12,.22],[.92,.20,.24],[1.68,-.17,.26],[2.18,-.58,.34],deposit],0xe98d66,8,'product',.8).route='retention';
  const retained=group();objects.retained=retained;
  const pigment=make(0xb04d34,.42,{emissive:0x9c4027,emissiveIntensity:.16});
  for(let i=0;i<14;i++){
    const u=.77+i*.012,center=surface(u,0,.926,-1,'bacillus');
    const rod=lineTube([[-.13,-.02,0],[-.06,.035,.02],[0,.004,0],[.076,.054,.024],[.13,.02,0]],.027,pigment,retained).tube;
    rod.position.set(...center);rod.rotation.z=.6+Math.sin(i*3.1)*.25;pick(rod,'product');
  }
  flow([[-1.92,.14,.1],[-2.09,.59,.0],[-1.62,.87,-.08],[-1.04,.88,-.12]],0xb99d79,3,'cofactor',.6);
  flow([[-1.04,.88,-.12],[-.47,.72,-.02],[.06,.12,.12]],0xb99d79,3,'cofactor',.66);
  const cycle=[[-.99,-.36,.12],[-.74,-.83,.20],[.48,-.91,.18],[1.05,-.52,.16],[.31,-.32,.14],[-.99,-.36,.12]];
  flow(cycle,0xa4bfa9,5,'balance',.75);objects.tcaNodes=group();
  const sensorGroup=group();sensorGroup.position.set(1.72,.80,.36);objects.sensorGroup=sensorGroup;
  foldedProtein(sensorGroup,amber,'sensor',.65);
  const warning=ring(.62,.018,rimLight,cell,[.07,.09,.16],[0,0,0]);objects.warning=warning;
  objects.accumulation=new THREE.InstancedMesh(geom(new THREE.OctahedronGeometry(.055,0)),clay,12);cell.add(objects.accumulation);
  const well=group();objects.cellfree=well;
  mesh(new THREE.CylinderGeometry(3.98,3.76,1.45,64,1,true),glass,well,[0,-.36,0]);
  const bed=mesh(new THREE.CylinderGeometry(3.75,3.75,.12,64),lining,well,[0,-1.08,0]);pick(bed,'chassis');
  ring(3.98,.048,steel,well,[0,.36,0]);ring(3.76,.044,steel,well,[0,-1.08,0]);
  objects.layers=group();
  const rn=group(objects.layers);objects.layerGroups.rna=rn;
  for(let i=0;i<2;i++){const pts=[];for(let j=0;j<28;j++)pts.push([-2.29+j*.07,.56+i*.15+Math.sin(j*.6)*.085,.3+Math.cos(j*.7)*.10]);pick(lineTube(pts,.045,violet,rn).tube,'rna');}
  const pn=group(objects.layers);objects.layerGroups.protein=pn;
  for(let j=0;j<2;j++){const p=foldedProtein(pn,j===1?pearl:jade,'protein',.60);p.position.set(.97+j*.76,.73,.04);}
  const bn=group(objects.layers);objects.layerGroups.balance=bn;
  for(let i=0;i<3;i++)pick(ring(.27,.025,slate,bn,[-1.3+i*1.32,-.75,.3],[0,0,0]),'balance');
  return {backdrop,productSites:{export:[4.92,4.17,.2],retention:[deposit[0],4+deposit[1],deposit[2]],mixture:[2.55,3.70,.53]}};
}
