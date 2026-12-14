/* NGABRAG Living Traffic: lightweight driving simulation, no network schema changes. */
(function(root){
  'use strict';
  const STATION=Object.freeze({x:-35,z:-185,radius:14,price:10000});
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const capacity=v=>v?.noEngine||['horse','bicycle'].includes(v?.type)?0:v?.type==='motorbike'?12:45;
  const fuel=(v)=>capacity(v)?clamp(Number.isFinite(v.fuel)?v.fuel:capacity(v),0,capacity(v)):0;
  // Game-time seconds keep the signal phase consistent with shared room clock.
  function phase(hour,index=0){const t=((Number.isFinite(hour)?hour:12)*60+index*11)%24;return t<9?'ns':t<12?'stop':t<21?'ew':'stop';}
  function mustStop(hour,index,fx,fz){const p=phase(hour,index);return p==='stop'||(Math.abs(fz)>=Math.abs(fx)?p!=='ns':p!=='ew');}
  function limitForGap(speed,ahead,buffer=5.6){return Math.min(speed,Math.sqrt(2*3.8*Math.max(0,ahead-buffer)));}
  function signalLimit(target,v,signals,hour){const fx=Math.sin(v.yaw),fz=Math.cos(v.yaw);for(let i=0;i<signals.length;i++){const s=signals[i],dx=s.x-v.pos.x,dz=s.z-v.pos.z,a=dx*fx+dz*fz,b=Math.abs(dx*fz-dz*fx);if(a>=7.2&&a<32&&b<6&&mustStop(hour,i,fx,fz))target=limitForGap(target,a,8);}return target;}
  function consume(v,dt,throttle,nitro){const cap=capacity(v);if(!cap)return 0;dt=clamp(Number.isFinite(dt)?dt:0,0,.25);const rate=(.0015+Math.abs(v.speed||0)*.0018+Math.abs(throttle||0)*.004)*(nitro?1.7:1)*(cap===12?.38:1);v.fuel=clamp(fuel(v)-rate*dt,0,cap);return v.fuel;}
  function atStation(v){return Boolean(v?.pos&&Math.hypot(v.pos.x-STATION.x,v.pos.z-STATION.z)<=STATION.radius&&Math.abs(v.pos.y||0)<2.5);}
  function quote(g,v){const cap=capacity(v);if(!cap||!Number.isFinite(g.cash)||g.cash<0)return {liters:0,cost:0};const missing=cap-fuel(v);const liters=Math.min(Math.floor((missing+1e-8)*10),Math.floor(g.cash/1000))/10;return {liters,cost:Math.round(liters*STATION.price)};}
  function refuel(g,v){if(!g.started||g.paused||!g.inVehicle||g.activeVehicle!==v||g.vehicleRole==='passenger'||g.vehicleTransition||v.disabled||v.physicsBusy||!atStation(v)||Math.abs(v.speed)>.5)return null;const q=quote(g,v);if(!q.liters)return null;g.cash-=q.cost;v.fuel=Math.min(capacity(v),fuel(v)+q.liters);return q;}
  function attach(v,THREE){if(!capacity(v)||v.trafficLamps)return;v.fuel=fuel(v);const bike=v.type==='motorbike',x=bike?.17:.72,z=bike?.86:2.10,y=bike?.66:.63;const make=(c,sx,sz,w)=>{const m=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.08,roughness:.45});const o=new THREE.Mesh(new THREE.BoxGeometry(w,.12,.07),m);o.position.set(sx,y,sz);v.mesh.add(o);return m;};v.trafficLamps={brake:[make(0xef4444,-x,-z,bike?.12:.27),make(0xef4444,x,-z,bike?.12:.27)],left:[make(0xf59e0b,-x*1.22,z,.13),make(0xf59e0b,-x*1.22,-z,.13)],right:[make(0xf59e0b,x*1.22,z,.13),make(0xf59e0b,x*1.22,-z,.13)],reverse:[make(0xf8fafc,0,-z-.04,.15)],front:bike?[make(0xfef3c7,0,z,.24)]:[]};}
  function lights(v,dt,hour,{steer=0,brake=false,remote=false}={}){const l=v.trafficLamps;if(!l)return;v.lampClock=((v.lampClock||0)+dt)%1;const blink=v.lampClock<.5;const previous=v.lampSpeed??Math.abs(v.speed);const braking=brake||Math.abs(v.speed)<previous-.09;v.lampSpeed=Math.abs(v.speed);const night=hour<6||hour>=18;const off=v.disabled;const set=(a,n)=>a.forEach(m=>{m.emissiveIntensity=n;});set(l.brake,off?.04:braking?2.2:night?.65:.12);set(l.reverse,!off&&!remote&&v.speed<-.3?1.7:.04);set(l.left,!off&&!remote&&steer>.22&&blink?2.5:.05);set(l.right,!off&&!remote&&steer<-.22&&blink?2.5:.05);set(l.front,off?.04:night?1.9:.25);for(const h of v.headlights||[])h.material.emissiveIntensity=off?0:night?1.9:.3;}
  root.NgabragTraffic=Object.freeze({STATION,capacity,fuel,phase,mustStop,limitForGap,signalLimit,consume,atStation,quote,refuel,attach,lights});
})(window);
