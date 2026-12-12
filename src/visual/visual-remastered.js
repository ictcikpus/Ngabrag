/* NGABRAG Visual Remastered — local rendering only, no gameplay or network state. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
  const damp = (rate, dt) => 1 - Math.exp(-Math.max(0, rate) * clamp(finite(dt), 0, .125));
  const levels = Object.freeze([
    Object.freeze({ rain: .45, anisotropy: 2, sky: true, pools: false, shadow: 0 }),
    Object.freeze({ rain: .72, anisotropy: 4, sky: true, pools: true, shadow: 0 }),
    Object.freeze({ rain: 1, anisotropy: 8, sky: true, pools: true, shadow: 2048 })
  ]);
  const profile = index => levels[clamp(Math.round(finite(index)), 0, 2)];
  const rainCount = (total, index, amount) => Math.max(0, Math.min(total, Math.floor(total * profile(index).rain * (.35 + .65 * clamp(finite(amount), 0, 1)))));
  const wetTarget = level => clamp((finite(level) - .22) / .78, 0, 1);
  function random(seed) { let n = seed >>> 0; return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }; }
  function roadDetail(ctx, vertical) {
    const rng = random(94721 + Number(vertical));
    ctx.fillStyle = '#333943'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.11)';
      ctx.fillRect(rng()*256, rng()*256, 1+rng()*2, 1+rng()*2);
    }
    // Subtle tyre tracks; lane markings are painted afterwards by TextureFactory.
    for (const offset of [48, 83, 173, 208]) {
      ctx.fillStyle = 'rgba(8,12,18,0.12)';
      if (vertical) ctx.fillRect(offset, 0, 12, 256); else ctx.fillRect(0, offset, 256, 12);
    }
  }
  function facadeDetail(ctx, wx, wy) {
    ctx.fillStyle = 'rgba(255,255,255,0.17)'; ctx.fillRect(wx+2, wy+2, 34, 2);
    ctx.fillStyle = 'rgba(10,20,30,0.30)'; ctx.fillRect(wx+17, wy, 3, 30); ctx.fillRect(wx, wy+19, 38, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(wx-3, wy+31, 44, 3);
  }
  // Beveled corners without altering rig pivots or collision dimensions.
  // Each rig owns its geometry: remote-player disposal cannot affect other characters.
  function roundedBox(T, w, h, d, radius) {
    const g = new T.BoxGeometry(w,h,d,4,4,4), pos=g.attributes.position, norm=g.attributes.normal;
    const half=[w/2,h/2,d/2], r=Math.min(radius,...half)*.99;
    for(let i=0;i<pos.count;i++) {
      const v=[pos.getX(i),pos.getY(i),pos.getZ(i)];
      const edge=v.map((n,k)=>{const q=Math.abs(n)/half[k];return Math.sign(n)*(q>.75?half[k]:q>.25?half[k]-r:0);});
      const core=edge.map((n,k)=>clamp(n,-half[k]+r,half[k]-r));
      const delta=edge.map((n,k)=>n-core[k]); const len=Math.hypot(...delta);
      if(len>0){pos.setXYZ(i,...core.map((n,k)=>n+r*delta[k]/len));norm.setXYZ(i,...delta.map(n=>n/len));}
    }
    pos.needsUpdate=true;norm.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();return g;
  }
  class Visual {
    constructor(app, THREE, state) {
      Object.assign(this, {app, THREE, state, index: -1, wet: 0, elapsed: 0});
      this.roads = (app.world.roadVisualMaterials || []).map(mat => ({ mat, color: mat.color.clone(), roughness: mat.roughness }));
      const uniforms = {
        zenith: {value: new THREE.Color()}, horizon: {value: new THREE.Color()},
        lightDir: {value: new THREE.Vector3(0,1,0)}, sunColor: {value: new THREE.Color()}, glow: {value: 0}, stars: {value: 0}
      };
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
        uniforms, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
        vertexShader: `varying vec3 vDir; void main(){vDir=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position=p.xyww;}`,
        fragmentShader: `varying vec3 vDir; uniform vec3 zenith,horizon,lightDir,sunColor; uniform float glow,stars;
          void main(){vec3 d=normalize(vDir); float h=smoothstep(-0.13,0.75,d.y); vec3 c=mix(horizon,zenith,h);
          float sun=max(0.0,dot(d,lightDir)); c+=sunColor*glow*(0.14*pow(sun,8.0)+0.42*pow(sun,100.0));
          vec2 uv=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.0,1.0)))*95.0; vec2 cell=floor(uv); vec2 f=fract(uv)-0.5;
          float r=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453); float star=step(0.989,r)*(1.0-smoothstep(0.03,0.13,length(f)));
          c+=vec3(star*stars*smoothstep(0.0,0.35,d.y)); gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);}`
      }));
      this.sky.frustumCulled = false; this.sky.renderOrder = -10000; app.scene.add(this.sky);
      this.sunDir = new THREE.Vector3();
      this.pools = this.buildPools(app.world.streetVisualLights || []);
      this.applyQuality(app.qualityIndex);
    }
    buildPools(positions) {
      if (!positions.length) return null;
      const T = this.THREE, pixels = new Uint8Array(64*64*4);
      for (let y=0;y<64;y++) for(let x=0;x<64;x++) {
        const i=(y*64+x)*4, r=Math.hypot((x-31.5)/31.5,(y-31.5)/31.5);
        pixels[i]=255; pixels[i+1]=216; pixels[i+2]=143; pixels[i+3]=Math.round(255*Math.pow(Math.max(0,1-r),1.7));
      }
      const tex = new T.DataTexture(pixels,64,64,T.RGBAFormat); tex.magFilter=T.LinearFilter; tex.minFilter=T.LinearFilter; tex.needsUpdate=true;
      const mesh = new T.InstancedMesh(new T.PlaneGeometry(12,12), new T.MeshBasicMaterial({map:tex,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,blending:T.AdditiveBlending}), positions.length);
      const obj = new T.Object3D(); obj.rotation.x=-Math.PI/2;
      positions.forEach(([x,z],i)=>{obj.position.set(x,.044,z);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);});
      mesh.instanceMatrix.needsUpdate=true; mesh.frustumCulled=false; mesh.visible=false; mesh.renderOrder=2; this.app.scene.add(mesh); return mesh;
    }
    applyQuality(index) {
      index = clamp(Math.round(finite(index)),0,2); if(index===this.index) return;
      this.index=index; const p=profile(index), a=this.app;
      const max = a.renderer.capabilities.getMaxAnisotropy?.() || 1;
      for(const {mat} of this.roads) if(mat.map){mat.map.anisotropy=Math.min(max,p.anisotropy);mat.map.needsUpdate=true;}
      const shadow=a.sunLight.shadow;
      if(p.shadow && shadow.mapSize.x!==p.shadow){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(p.shadow,p.shadow);shadow.needsUpdate=true;}
      this.sky.visible=p.sky;
      if(this.pools && !p.pools) this.pools.visible=false;
    }
    update(dt) {
      const a=this.app, s=this.state, T=this.THREE, p=profile(this.index);
      const special=!!(a.forest?.active || a.learningArena?.active || a.sky?.inArena || a.recovery?.active || a.forest?.chapterScene || a.sky?.carrying || s.currentBuilding);
      const background=a.scene.background;
      this.sky.visible=p.sky && !special && !!background?.isColor && !!a.scene.fog?.color;
      const weather=clamp(finite(a.weather?.level),0,1), night=clamp(finite(s.dark),0,1);
      if(this.sky.visible){
        const u=this.sky.material.uniforms;
        u.zenith.value.copy(background).multiplyScalar(.76 + .17*weather);
        u.horizon.value.copy(a.scene.fog.color).lerp(background,.14);
        this.sunDir.copy(a.sunLight.position).sub(a.sunLight.target.position).normalize(); u.lightDir.value.copy(this.sunDir);
        u.sunColor.value.copy(a.sunLight.color); u.glow.value=(1-weather)*(.85-.70*night); u.stars.value=night*(1-weather)*.65;
      }
      this.wet += (wetTarget(weather)-this.wet)*damp(0.32,dt);
      // Shared material references only: no per-road or per-frame allocations.
      for(const {mat,color,roughness} of this.roads){mat.color.copy(color).multiplyScalar(1-.29*this.wet);mat.roughness=roughness*(1-.60*this.wet);}
      if(this.pools){this.pools.visible=p.pools && !special && night>.12;this.pools.material.opacity=night*(.24+.15*this.wet);}
    }
  }
  root.NgabragVisual=Object.freeze({Visual,profile,rainCount,wetTarget,damp,roadDetail,facadeDetail,roundedBox});
})(window);
