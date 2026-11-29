import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {foldChart,sampleMesh} from './quotient-fold.js';
import {seamColor} from './quotient-2d.js';

const vertexShader = `
varying vec3 eye;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  eye = -p.xyz;
  gl_Position = projectionMatrix * p;
}`;
const fragmentShader = `
varying vec3 eye;
void main() {
  vec3 normal = normalize(cross(dFdx(eye),dFdy(eye)));
  vec3 light = normalize(vec3(-0.35,0.75,0.65));
  float diffuse = max(0.0,dot(normal,light));
  float rim = pow(1.0-abs(dot(normal,normalize(eye))),2.5);
  vec3 pigment = gl_FrontFacing ? vec3(0.14,0.68,0.56) : vec3(0.90,0.52,0.32);
  gl_FragColor=vec4(pigment*(0.47+0.68*diffuse)+vec3(0.23,0.32,0.28)*rim,0.93);
}`;
const steps=28, rings=22;
function outline(poly) {
  const curves=[];
  for(let i=0;i<poly.sides;i++){
    curves.push({edge:i, samples:Array.from({length:steps+1},(_,k)=>[i,k/steps,1])});
    for(const t of [0,.25,.5,.75])curves.push({edge:null,samples:Array.from({length:rings+1},(_,k)=>[i,t,k/rings])});
  }
  for(let k=2;k<rings;k+=2){
    const samples=[];
    for(let i=0;i<poly.sides;i++)for(let j=0;j<steps;j++)samples.push([i,j/steps,k/rings]);
    samples.push(samples[0]);curves.push({edge:null,samples});
  }
  return curves;
}
function portal(chart,i,j,t,amount){
  const a=chart.at(i,.5,1,0),b=chart.at(j,.5,1,0);
  const p=a.map((x,k)=>x*(1-t)+b[k]*t);
  p[2]+=Math.sin(Math.PI*t)*(.9+.13*i)*amount;return p;
}

// A projected mesh remains scrubbable when WebGL is unavailable.
function projection(canvas) {
  const alt=document.createElement('canvas');
  alt.setAttribute('aria-label','Projected surface preview');canvas.after(alt);
  canvas.hidden=true;
  const ctx=alt.getContext('2d');
  return function draw(chart,poly,amount,selected) {
    const width=alt.clientWidth,height=alt.clientHeight;
    if(!width||!height||!ctx)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    alt.width=width*dpr;alt.height=height*dpr;ctx.scale(dpr,dpr);
    const project=([x,y,z])=>[width/2+(x-.45*z)*Math.min(width,height)*.18,height*.46-(y+.38*z)*Math.min(width,height)*.18];
    const curves=outline(poly);
    function stroke(points,color,w){
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();
      points.forEach((v,i)=>{const p=project(v);if(i)ctx.lineTo(...p);else ctx.moveTo(...p);});ctx.stroke();
    }
    for(const c of curves)stroke(c.samples.map(p=>chart.at(...p,amount)),c.edge===null?'#79b5a378':seamColor(poly.edges[c.edge].label),c.edge===null?.65:c.edge===selected?4:2);
    if(chart.portals)chart.info.partner.forEach((j,i)=>{if(j!==null&&i<j)stroke(Array.from({length:33},(_,k)=>portal(chart,i,j,k/32,amount)),seamColor(poly.edges[i].label),2);});
  };
}

export function createViewer(canvas,stage) {
  let renderer;
  try { renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true}); }
  catch { /* Software projection uses the same parameter samples. */ }
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(33,1,.1,80);
  const group=new THREE.Group();scene.add(group);
  const controls=renderer?new OrbitControls(camera,canvas):null;
  const drawProjection=renderer?null:projection(canvas);
  canvas.dataset.renderer=renderer?'webgl':'projection';
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,side:THREE.DoubleSide,transparent:true,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  let chart,poly,mesh,sheet,curves=[],arcs=[],seams=[],amount=1,selected=null,animation=0,pulseEnd=0,blind=false;
  const badge=document.createElement('span');badge.dataset.schematic='';stage.append(badge);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function reset() {
    camera.position.set(2.9,3.3,5.6);
    camera.lookAt(0,0,0);
    if(controls){controls.target.set(0,0,0);controls.update();}
    requestDraw();
  }
  function requestDraw(){
    if(!animation)animation=requestAnimationFrame(draw);
  }
  function draw(now) {
    animation=0;
    if(!chart||blind)return;
    if(!renderer){drawProjection(chart,poly,amount,selected);return;}
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const glow=Math.max(0,Math.min(1,(pulseEnd-now)/650));
    for(const c of seams){
      const bright=selected!==null&&(c.edge===selected||chart.info.partner[c.edge]===selected);
      c.object.material.color.set(seamColor(poly.edges[c.edge].label));
      c.object.material.color.lerp(new THREE.Color('#fff3bd'),bright?.35+.6*glow:.12);
    }
    for(const arc of arcs){
      const phase=reduced.matches ? .52 : (now/3500+arc.i*.17)%1;
      arc.marker.position.fromArray(portal(chart,arc.i,arc.j,phase,amount));
      arc.marker.visible=amount>0;
    }
    renderer.render(scene,camera);
    if(glow>0||(arcs.length&&amount>0&&!reduced.matches&&!document.hidden))requestDraw();
  }
  if(renderer){renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));controls.enablePan=false;controls.minDistance=3;controls.maxDistance=17;controls.addEventListener('change',requestDraw);}
  new ResizeObserver(requestDraw).observe(stage);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestDraw();});
  const buffer=(n)=>new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
  function fill(attr,samples){
    samples.forEach(([i,t,r],k)=>attr.setXYZ(k,...chart.at(i,t,r,amount)));attr.needsUpdate=true;
  }
  function geometry(n) {
    const g=new THREE.BufferGeometry();g.setAttribute('position',buffer(n));return g;
  }
  function makeLine(n,color,opacity){
    const object=new THREE.Line(geometry(n),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
    object.frustumCulled=false;group.add(object);object.renderOrder=2;return object;
  }
  const tangent=new THREE.Vector3(),normal=new THREE.Vector3(),binormal=new THREE.Vector3();
  function buildSeam(c){
    const sides=6,n=c.samples.length,indices=[];
    for(let k=0;k<n-1;k++)for(let j=0;j<sides;j++){
      const a=k*sides+j,b=k*sides+(j+1)%sides;
      indices.push(a,b,b+sides,a,b+sides,a+sides);
    }
    const g=geometry(n*sides);g.setIndex(indices);
    const obj=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    obj.frustumCulled=false;group.add(obj);
    return {...c,object:obj};
  }
  function fitSeam(c){
    const attr=c.object.geometry.attributes.position;
    const points=c.samples.map(p=>new THREE.Vector3(...chart.at(...p,amount)));
    for(let k=0;k<points.length;k++){
      tangent.subVectors(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]).normalize();
      normal.set(0,1,0);if(Math.abs(tangent.y)>.9)normal.set(1,0,0);
      normal.cross(tangent).normalize();binormal.crossVectors(tangent,normal);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3, x=.018*Math.cos(a),y=.018*Math.sin(a),p=points[k];
        attr.setXYZ(k*6+j,p.x+x*normal.x+y*binormal.x,p.y+x*normal.y+y*binormal.y,p.z+x*normal.z+y*binormal.z);
      }
    }
    attr.needsUpdate=true;
    const mate=chart.info.partner[c.edge];
    c.object.visible=chart.portals||amount!==1||mate===null||mate>c.edge;
  }
  function fold(v){
    amount=v;canvas.dataset.fold=String(Math.round(100*v));
    if(!chart)return;
    if(renderer){
      const weld=v===1&&!chart.portals;
      if(sheet.userData.weld!==weld){sheet.geometry.setIndex(weld?mesh.welded:mesh.indices);sheet.userData.weld=weld;}
      fill(sheet.geometry.attributes.position,mesh.samples);
      sheet.geometry.computeBoundingSphere();
      const bounds=sheet.geometry.boundingSphere;
      const maxExtent=bounds.radius+bounds.center.length();
      group.scale.setScalar(Math.min(1,2.35/maxExtent));
      for(const c of curves)fill(c.object.geometry.attributes.position,c.samples);
      for(const c of seams)fitSeam(c);
      for(const arc of arcs){
        const attr=arc.object.geometry.attributes.position;
        for(let k=0;k<=32;k++)attr.setXYZ(k,...portal(chart,arc.i,arc.j,k/32,v));
        attr.needsUpdate=true;arc.object.visible=v>0;
      }
    }
    requestDraw();
  }
  function setPolygon(p,projectiveModel) {
    poly=p;chart=foldChart(p,projectiveModel);selected=null;pulseEnd=0;
    if(renderer){
      for(const object of [...group.children]){group.remove(object);object.geometry.dispose();if(object.material!==material)object.material.dispose();}
      mesh=sampleMesh(p,steps,rings);
      sheet=new THREE.Mesh(geometry(mesh.samples.length),material);sheet.frustumCulled=false;group.add(sheet);
      const outlines=outline(p);
      curves=outlines.filter(c=>c.edge===null).map(c=>({...c,object:makeLine(c.samples.length,'#173e38',.25)}));
      seams=outlines.filter(c=>c.edge!==null).map(buildSeam);
      arcs=[];
      if(chart.portals)chart.info.partner.forEach((j,i)=>{
        if(j===null||i>j)return;
        const color=seamColor(p.edges[i].label),marker=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),new THREE.MeshBasicMaterial({color}));
        group.add(marker);arcs.push({i,j,object:makeLine(33,color,.95),marker});
      });
    }
    fold(amount);return chart;
  }
  function setBlind(hide) {
    blind=hide;stage.classList.toggle('blind',hide);badge.hidden=hide||!chart?.portals;
    if(!hide&&chart?.portals)badge.textContent=chart.info.orientable?'◎ '.repeat(chart.info.genus)+chart.info.genus+' handles':'⊗ '.repeat(chart.info.crosscaps)+chart.info.crosscaps+' crosscaps';
    requestDraw();
  }
  reset();
  return {setPolygon,fold,setBlind,reset,highlight(i){selected=i;pulseEnd=performance.now()+(reduced.matches?0:650);requestDraw();}};
}
