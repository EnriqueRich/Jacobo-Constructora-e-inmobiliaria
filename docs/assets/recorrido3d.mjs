const tour=document.querySelector('[data-tour]');
if (tour) {
  const open=tour.querySelector('[data-tour-open]');
  const stage=tour.querySelector('[data-tour-stage]');
  const status=tour.querySelector('[data-tour-status]');
  const options=[...tour.querySelectorAll('[data-tour-view]')];
  const controls=tour.querySelector('[data-tour-controls]');
  let initialized=false;
  open.addEventListener('click', async () => {
    if(initialized)return;
    initialized=true;open.disabled=true;
    status.textContent='Cargando el recorrido 3D…';
    try {
      const T=await import('./vendor/three.module.min.js');
      install(T);open.hidden=true;controls.hidden=false;
      options[0].focus({preventScroll:true});
    } catch (error) {
      console.warn('Recorrido Jacobo:',error.message);
      status.textContent='Este navegador no pudo abrir el 3D interactivo. Puedes seguir consultando la planta ilustrada.';
      open.hidden=true;
    }
  });
  function canvasRenderer(T) {
    // Dibuja las mismas geometrías si WebGL está deshabilitado.
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Canvas no disponible');
    let scale=1;
    const visible=[];
    const store=new WeakMap();
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const normal=new T.Vector3(), aux=new T.Vector3(), eye=new T.Vector3();
    const sun=new T.Vector3(-.33,.83,.45).normalize();
    function paths(mesh) {
      let data=store.get(mesh.geometry);
      if(data)return data;
      const geo=mesh.geometry,pos=geo.getAttribute('position'),idx=geo.index;
      const points=[...Array(pos.count)].map((_,i)=>new T.Vector3().fromBufferAttribute(pos,i));
      data=[];
      if(geo.type==='BoxGeometry'){
        for(let i=0;i<24;i+=4)data.push([i,i+2,i+3,i+1]);
      }else{
        for(let i=0;i<(idx?.count||pos.count);i+=3)data.push(idx?[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]:[i,i+1,i+2]);
      }
      data={points,faces:data};store.set(geo,data);return data;
    }
    function clip(pts){
      const out=[];
      for(let i=0;i<pts.length;i++){
        const b=pts[i],a=pts[(i+pts.length-1)%pts.length];
        const v=b.z<-.12,w=a.z<-.12;
        if(v!==w)out.push(a.clone().lerp(b,(-.12-a.z)/(b.z-a.z)));
        if(v)out.push(b);
      }
      return out;
    }
    return {
      domElement:canvas,shadowMap:{},
      setPixelRatio(p){scale=Math.min(p,1.25);},
      setSize(w,h){canvas.width=Math.max(1,Math.floor(w*scale));canvas.height=Math.max(1,Math.floor(h*scale));},
      render(scene,camera){
        const w=canvas.width,h=canvas.height;
        scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
        const f=h/(2*Math.tan(camera.fov*Math.PI/360));
        const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#adc9c3');sky.addColorStop(1,'#e4e6c8');
        ctx.globalAlpha=1;ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
        visible.length=0;
        scene.traverseVisible(mesh=>{
          if(!mesh.isMesh)return;
          const {points,faces}=paths(mesh);
          const world=points.map(v=>v.clone().applyMatrix4(mesh.matrixWorld));
          const projected=world.map(v=>v.clone().applyMatrix4(camera.matrixWorldInverse));
          for(const [a,b,c,...rest] of faces){
            normal.subVectors(world[b],world[a]).cross(aux.subVectors(world[c],world[a])).normalize();
            const facing=normal.dot(eye.subVectors(camera.position,world[a]));
            if(facing<=0&&!mesh.material.transparent)continue;
            const poly=clip([a,b,c,...rest].map(i=>projected[i]));
            if(poly.length<3)continue;
            const coordinates=poly.map(v=>[clamp(w/2+v.x*f/(-v.z),-w*4,w*5),clamp(h/2-v.y*f/(-v.z),-h*4,h*5)]);
            if(coordinates.every(p=>p[0]<0)||coordinates.every(p=>p[0]>w)||coordinates.every(p=>p[1]<0)||coordinates.every(p=>p[1]>h))continue;
            const depth=poly.reduce((sum,p)=>sum-p.z,0)/poly.length+(mesh.geometry.parameters?.width>=30?1000:0);
            const color=mesh.material.color.clone().multiplyScalar(.67+Math.max(0,normal.dot(sun))*.46);
            visible.push({coordinates,depth,fill:'#'+color.getHexString(),alpha:mesh.material.opacity});
          }
        });
        visible.sort((a,b)=>b.depth-a.depth);
        for(const {coordinates,fill,alpha} of visible){
          ctx.beginPath();coordinates.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
          ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.fill();
        }
        ctx.globalAlpha=1;
      }
    };
  }

  function install(T) {
    const scene=new T.Scene();
    scene.background=new T.Color('#cddbc3');
    const cam=new T.PerspectiveCamera(56,1,.05,100);
    let renderer;
    try {
      renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    } catch {
      renderer=canvasRenderer(T);
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.7));
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.28;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene.add(new T.HemisphereLight('#fff4d7','#707a57',2.4));
    const sun=new T.DirectionalLight('#fff0d5',3.1);
    sun.position.set(-5,10,9);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.2,far:38});
    sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.035;
    scene.add(sun);
    const mat=(c,r=.79)=>new T.MeshStandardMaterial({color:c,roughness:r});
    const m={grass:mat('#748358'),stone:mat('#c5b89a'),walls:mat('#e8dec7'),roof:mat('#ad9778'),terracotta:mat('#b87555'),wood:mat('#a36b3f'),shade:mat('#3f412f'),sand:mat('#d4ba91'),glass:new T.MeshStandardMaterial({color:'#a3c6b7',transparent:true,opacity:.23,roughness:.13,depthWrite:false}),sofa:mat('#9fa486'),cream:mat('#f2e3bd'),tile:mat('#cdd3bd'),deep:mat('#38452e')};
    const roof=new T.Group();scene.add(roof);
    function box(x,y,z,w,h,d,material,parent=scene){
      const g=new T.Mesh(new T.BoxGeometry(w,h,d),material);
      g.position.set(x,y,z);g.castShadow=material!==m.glass;g.receiveShadow=true;parent.add(g);return g;
    }
    const yFloor=.10, H=3.2;
    function wallX(x0,x1,z,h=H){return box((x0+x1)/2,yFloor+h/2,z,x1-x0,h,.17,m.walls);}
    function wallZ(x,z0,z1,h=H){return box(x,yFloor+h/2,(z0+z1)/2,.17,h,z1-z0,m.walls);}
    function glassX(x0,x1,z,base,top){
      const cx=(x0+x1)/2,w=x1-x0;
      box(cx,(base+top)/2,z,w,top-base,.046,m.glass);
      for(let i=0;i<=3;i++) box(x0+w*i/3,(base+top)/2,z,.066,top-base,.093,m.shade);
      for(const y of [base,top]) box(cx,y,z,w+.05,.055,.093,m.shade);
    }
    function table(x,z,w,d,h=.75){
      box(x,h,z,w,.10,d,m.wood);
      for(const a of [-1,1])for(const b of [-1,1])box(x+a*w*.35,h/2,z+b*d*.35,.13,h,.13,m.shade);
    }
    box(0,-.28,0,36,.40,32,m.grass);
    box(0,-.03,0,13.0,.25,9.2,m.stone);
    box(0,.09,0,12.7,.075,8.85,m.sand);
    box(0,.015,-6.3,11,.23,3.3,m.stone);
    for(let i=0;i<5;i++)box(3.35,.005,5.4+i*.65,2.3,.19,.57,m.stone);
    for(let i=0;i<16;i++)box(-5.6+i*.72,.133,.03,.012,.006,8.64,m.stone);
    wallZ(-6.35,-4.4,4.4);wallZ(6.35,-4.4,4.4);
    wallX(-6.35,-5.55,4.4);wallX(-1.05,1.85,4.4);wallX(3.52,6.35,4.4);
    box(-3.3,.38,4.4,4.5,.56,.17,m.walls);
    glassX(-5.54,-1.07,4.4,.67,2.72);
    box(-3.3,3.03,4.4,4.5,.54,.17,m.walls);
    box(2.7,2.98,4.4,1.72,.63,.17,m.walls);
    box(1.89,1.30,4.4,.09,2.40,.18,m.wood);box(3.51,1.30,4.4,.09,2.40,.18,m.wood);
    wallX(-6.35,-1.72,-4.4);wallX(3.63,6.35,-4.4);
    glassX(-1.70,.37,-4.4,.14,2.73);glassX(1.62,3.60,-4.4,.14,2.73);
    box(.96,3.03,-4.4,5.36,.54,.17,m.walls);
    wallZ(-1.85,-4.4,-1.6);wallX(-6.35,-3.10,-.53);wallX(-2.16,-1.85,-.53);wallZ(-1.85,-1.6,-.53);
    wallZ(4.10,-4.4,-1.4);wallX(4.10,4.55,-1.4);wallX(5.49,6.35,-1.4);
    box(0,3.37,0,13.2,.31,9.3,m.roof,roof);
    box(-3.5,3.70,2.6,6.35,.57,4.76,m.walls,roof);
    box(-3.5,4.05,2.6,6.60,.16,4.95,m.roof,roof);
    box(2.74,2.90,5.04,4.1,.18,1.7,m.wood,roof);
    box(4.6,1.5,5.66,.22,2.9,.22,m.wood);
    for(let i=0;i<11;i++)box(4.73+i*.156,1.59,4.52,.075,3.0,.31,m.wood);
    for(const x of [-4.7,4.65])box(x,1.47,-6.78,.16,2.83,.16,m.wood);
    for(let i=0;i<13;i++)box(-4.7+i*.78,2.95,-5.70,.105,.15,2.35,m.wood,roof);
    box(-3.8,.147,1.7,4.18,.036,3.16,m.terracotta);
    box(-4.78,.48,1.65,.96,.56,2.65,m.sofa);
    box(-5.17,.75,1.65,.32,.61,2.70,m.sofa);
    for(const z of [.84,1.65,2.46])box(-4.58,.78,z,.41,.26,.49,m.cream);
    table(-3.45,1.65,.95,1.35,.48);
    box(-1.86,.45,1.34,.45,.61,2.6,m.wood);
    box(5.84,.62,.43,.85,1.04,3.04,m.wood);
    box(5.84,1.17,.43,.88,.10,3.11,m.tile);
    box(2.79,.62,.17,1.15,1.04,2.62,m.terracotta);
    box(2.79,1.17,.17,1.30,.10,2.72,m.tile);
    table(.88,-2.38,1.55,1.08,.88);
    for(const x of [0.35,1.43])for(const z of [-3.13,-1.59])box(x,.48,z,.44,.69,.41,m.wood);
    box(-4.43,.43,-2.98,1.85,.61,2.28,m.wood);
    box(-4.43,.80,-2.98,1.81,.24,2.21,m.cream);
    box(-4.43,.99,-3.72,1.39,.19,.46,m.tile);
    box(5.72,.58,-3.68,.67,.91,.66,m.tile);
    box(4.65,.32,-2.55,.62,.38,.69,m.tile);
    table(-2.6,-6.24,1.9,1.0,.79);
    for(const z of [-7.14,-5.43])box(-2.6,.45,z,1.75,.65,.48,m.wood);
    function tree(x,z,size){
      box(x,size*.44,z,.21,size*.86,.22,m.wood);
      for(const [dx,dz,dy] of [[0,0,.99],[-.39,.33,.86],[.47,.16,.82],[.25,-.42,.89]]){
        const g=new T.Mesh(new T.IcosahedronGeometry(size*.31,1),m.deep);
        g.position.set(x+dx,size*dy,z+dz);g.castShadow=true;scene.add(g);
      }
    }
    tree(-7.4,1.3,3.6);tree(8.5,-1.1,4.3);tree(-6.3,-6.5,3.1);tree(6.7,-6.5,3.6);tree(8.4,5.45,2.65);
    for(const [x,z] of [[2.65,-7],[-4.2,-7.43],[-6.8,4.7],[6.7,4.55]]){
      box(x,.29,z,.67,.52,.67,m.terracotta);
      for(let i=0;i<7;i++){const f=box(x,.83,z,.13,.64,.08,m.deep);f.rotation.y=i*.89;f.rotation.z=.29*(i%3-1);}
    }
    const stops=[
      {p:[10,6.1,11.7],t:[0,1.38,.7],text:'Exterior · Concreto claro, celosía de madera y acceso cubierto.',ext:true},
      {p:[-.2,1.69,3.77],t:[-3.8,1.0,1.65],text:'Sala · La estancia se comunica con comedor y acceso.'},
      {p:[.42,1.72,1.47],t:[3.4,1.12,.04],text:'Cocina · Isla central y barra sobre el muro lateral.'},
      {p:[-3.02,1.68,-1.53],t:[-4.62,.96,-3.64],text:'Recámara · Espacio privado al fondo; en planta se ve su relación con la sala.'},
      {p:[5.35,2.1,-8.15],t:[1.0,1.18,-3.88],text:'Patio · Terraza y pérgola frente al área social.',ext:true},
      {p:[.001,18.5,.01],t:[0,.02,0],text:'Planta sin techo · Acceso al frente, áreas sociales al centro y patio al fondo.',plan:true}
    ];
    const el=renderer.domElement;
    el.setAttribute('aria-label','Vista tridimensional interactiva. Elige una parada o arrastra para mirar alrededor.');
    el.setAttribute('role','img');stage.appendChild(el);stage.dataset.ready='true';
    let i=0;let yaw=0,pitch=0,raf=0,move=null;
    const draw=()=>{raf=0;renderer.render(scene,cam);};
    const refresh=()=>{if(!raf)raf=requestAnimationFrame(draw);};
    function resize(){
      const w=stage.clientWidth,h=stage.clientHeight;
      if(!w||!h)return;
      cam.aspect=w/h;cam.fov=(stops[i].plan&&w<h)?66:56;
      cam.updateProjectionMatrix();renderer.setSize(w,h,false);refresh();
    }
    function orient(){
      const s=stops[i], pos=new T.Vector3(...s.p), point=new T.Vector3(...s.t);
      if(s.ext){
        const orbit=new T.Spherical().setFromVector3(pos.clone().sub(point));
        orbit.theta+=yaw;orbit.phi=Math.min(1.54,Math.max(.4,orbit.phi+pitch));
        cam.position.copy(point).add(new T.Vector3().setFromSpherical(orbit));cam.lookAt(point);
      }else if(s.plan){
        cam.position.copy(pos);cam.up.set(0,0,-1);cam.lookAt(point);cam.up.set(0,1,0);
      }else{
        const look=new T.Spherical().setFromVector3(point.sub(pos));
        look.theta+=yaw;look.phi=Math.min(2.25,Math.max(.72,look.phi+pitch));
        cam.position.copy(pos);cam.lookAt(pos.clone().add(new T.Vector3().setFromSpherical(look)));
      }
      refresh();
    }
    function stop(k){
      i=(k+stops.length)%stops.length;yaw=0;pitch=0;
      roof.visible=!stops[i].plan;stage.dataset.plan=stops[i].plan?'true':'false';
      if(stops[i].plan){
        const a=Math.min(1,stage.clientWidth/Math.max(1,stage.clientHeight));
        stops[i].p[1]=Math.max(17.9,12.5/a);
      }
      options.forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
      status.textContent=stops[i].text;resize();orient();
    }
    options.forEach((b,k)=>b.addEventListener('click',()=>stop(k)));
    tour.querySelector('[data-tour-prev]').addEventListener('click',()=>stop(i-1));
    tour.querySelector('[data-tour-next]').addEventListener('click',()=>stop(i+1));
    el.addEventListener('pointerdown',(e)=>{
      if(stops[i].plan||e.button!==0)return;
      move={x:e.clientX,y:e.clientY};el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove',(e)=>{
      if(!move)return;
      yaw+=(e.clientX-move.x)*-.006;
      pitch=Math.max(-.62,Math.min(.62,pitch+(e.clientY-move.y)*-.004));
      move={x:e.clientX,y:e.clientY};orient();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,()=>{move=null;});
    if(window.ResizeObserver)new ResizeObserver(()=>{if(stops[i].plan)stop(i);else resize();}).observe(stage);
    else window.addEventListener('resize',resize,{passive:true});
    el.addEventListener('webglcontextlost',(e)=>{
      e.preventDefault();delete stage.dataset.ready;el.remove();controls.hidden=true;
      status.textContent='El visor 3D se interrumpió. La planta ilustrada sigue disponible.';
    },{once:true});
    stop(0);
  }
}
