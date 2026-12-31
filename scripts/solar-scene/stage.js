/* Solar Day 3D scene: the picture only. Every fact (times, windows, heights) is shown
   by the native screen; this page draws the sky, the Sun, the light and the world for
   the minute the screen sends, and reports drags back as minutes.

   Messages in  (window.solarScene.receive): {type:'day', geo, windows:[{start,end,color}]},
                {type:'time', minutes}, {type:'motion', on}
   Messages out (ReactNativeWebView.postMessage): {type:'ready'}, {type:'unsupported'},
                {type:'drag', deltaMinutes} */
(function () {
  'use strict';
  var post = function (message) {
    try { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message)); } catch (_) {}
  };
  var TAU = Math.PI * 2, RAD = Math.PI / 180;
  var SQ = 0.5; // east-west squeeze so sunrise and sunset stay in view: a picture, not a map
  // three r155+ lights are physically based. These factors keep the prototype's look:
  // pi for sun and sky light, and a distance allowance for the small oil lamps.
  var LIGHT = Math.PI, LAMP_SCALE = 30;
  var G = window.SolarGeometry;
  THREE.ColorManagement.enabled = false; // the prototype converts its own colours with sRGB()

  var stage = document.getElementById('stage');
  var renderer = null;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (_) { renderer = null; }
  if (!renderer) { post({ type: 'unsupported' }); return; }

  var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(84, 1.6, 0.5, 400);
  var sRGB = function (hex) { return new THREE.Color(hex).convertSRGBToLinear(); };
  var geo = null, windows = [], minutes = 720, facing = Math.PI, motionOn = false;
  var moonPhaseFrac = 0.35, moonPeek = false, sceneMode = 'solar', cloudU, moonMat, moonMesh, moonHalo;
  var sunLight, hemi, sunCore, sunGlow, skyU, ground, hillMat, stars, arcGroup, labelEls = [];

  function wrapPi(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  // Real compass bearing -> bearing in the scene, where straight ahead is the side the
  // Sun culminates on (south from most of India, north south of the tropic).
  function sceneAz(az) { return Math.PI + wrapPi(az - facing) * SQ * (facing === Math.PI ? 1 : -1); }
  function dirFrom(altRad, az) {
    var s = sceneAz(az);
    return new THREE.Vector3(Math.cos(altRad) * Math.sin(s - Math.PI), Math.sin(altRad), -Math.cos(altRad) * Math.cos(s - Math.PI));
  }
  function sunDir(m) { return dirFrom(G.sunAltitudeDeg(m, geo) * RAD, G.sunAzimuthRad(m, geo)); }

  // Real atmospheric 24h palette: midnight slate -> Brahma sapphire -> dawn peach -> clear daylight blue -> sunset saffron
  var STOPS = [
    [-18, '#060913', '#161F32'],
    [-9,  '#0F172C', '#48384A'],
    [-3,  '#243052', '#C97B4B'],
    [2,   '#2F5C96', '#F4C992'],
    [12,  '#2866AC', '#D8E6F2'],
    [35,  '#1D5596', '#C9DFEF'],
    [90,  '#1A4B88', '#BFD9EC']
  ];
  function palette(alt) {
    var i = 0; while (i < STOPS.length - 2 && alt > STOPS[i + 1][0]) i++;
    var A = STOPS[i], B = STOPS[i + 1], t = Math.max(0, Math.min(1, (alt - A[0]) / (B[0] - A[0])));
    return { top: new THREE.Color(A[1]).lerp(new THREE.Color(B[1]), t), hor: new THREE.Color(A[2]).lerp(new THREE.Color(B[2]), t) };
  }

  /*WORLD*/

  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  stage.appendChild(renderer.domElement);
  camera.position.set(0, 1.5, 6); camera.rotation.order = 'YXZ'; camera.rotation.x = 0.15;
  scene.fog = new THREE.FogExp2(0xffffff, 0.0085);

  skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 hor;varying vec3 vP;void main(){float h=clamp(vP.y,0.,1.);gl_FragColor=vec4(mix(hor,top,pow(h,.52)),1.);}'
  })));

  // Volumetric drifting FBM cloud sky shell (1 batched draw call + Mie forward light scattering)
  (function () {
    var W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), img = x.createImageData(W, H);
    // A sin()-based hash relies on float32 precision loss to scramble its output; JS's float64
    // keeps too much of that structure, so neighbouring cells stayed visibly correlated and showed
    // as a soft "quilt" once the picture was shown larger. A plain lookup table built from the same
    // seeded PRNG the rest of this scene already uses (rng()) has no such structure.
    // HASH_N must equal the base sampling frequency below (16): the canvas is tiled edge-to-edge by
    // RepeatWrapping, so unless the sampled noise range is an exact whole number of hash periods,
    // the texture's own left and right edge don't match and the mismatch shows as a seam once it
    // scrolls across the sphere's UV wrap. Every added octave below (16, 32, 64, 128) stays a clean
    // multiple of 16, so each tiles too.
    var HASH_N = 16, hashTable = (function () { var r = rng(31), t = new Float64Array(HASH_N * HASH_N); for (var i = 0; i < t.length; i++) t[i] = r(); return t; })();
    function h2(ix, iy) { return hashTable[((iy % HASH_N + HASH_N) % HASH_N) * HASH_N + ((ix % HASH_N + HASH_N) % HASH_N)]; }
    function vn(px, py) {
      var ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      var a = h2(ix, iy), b = h2(ix + 1, iy), cx = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
      return a + (b - a) * ux + (cx - a) * uy + (a - b - cx + d) * ux * uy;
    }
    for (var py = 0; py < H; py++) for (var px = 0; px < W; px++) {
      var u = (px / W) * 16, v = (py / H) * 16;
      var n = vn(u, v) * 0.5 + vn(u * 2, v * 2) * 0.25 + vn(u * 4, v * 4) * 0.125 + vn(u * 8, v * 8) * 0.125;
      var idx = (py * W + px) * 4, val = Math.max(0, Math.min(255, Math.round(n * 255)));
      img.data[idx] = val; img.data[idx + 1] = val; img.data[idx + 2] = val; img.data[idx + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    var tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    // The dome is seen at extreme grazing angles near the horizon; its automatic mip chain picked
    // different prefiltered levels across neighbouring screen pixels there, showing as soft seams.
    tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter;
    cloudU = {
      uTex: { value: tx }, uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uCloudCol: { value: new THREE.Color('#E8EEF5') },
      uScatterCol: { value: new THREE.Color('#FFE2B0') },
      uScatterK: { value: 0.7 }
    };
    var cm = new THREE.Mesh(new THREE.SphereGeometry(132, 32, 16, 0, TAU, 0, Math.PI * 0.52), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: cloudU,
      vertexShader: 'varying vec3 vP;varying vec2 vUv;void main(){vP=normalize(position);vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D uTex;uniform float uTime;uniform vec3 uSunDir;uniform vec3 uCloudCol;uniform vec3 uScatterCol;uniform float uScatterK;varying vec3 vP;varying vec2 vUv;' +
        'void main(){' +
          'float elev=clamp(vP.y,0.,1.);if(elev<0.02)discard;' +
          'vec2 p1=vUv*vec2(2.6,1.8)+vec2(uTime*0.008,uTime*0.002);' +
          'vec2 p2=vUv*vec2(5.2,3.4)-vec2(uTime*0.004,uTime*0.003);' +
          'float n=texture2D(uTex,p1).r*0.65+texture2D(uTex,p2).r*0.35;' +
          'float dens=smoothstep(0.45,0.78,n)*smoothstep(0.02,0.22,elev)*(1.0-smoothstep(0.65,0.98,elev)*0.35);' +
          'float bloom=pow(max(dot(vP,normalize(uSunDir)),0.0),6.0)*uScatterK;' +
          'vec3 col=mix(uCloudCol,uScatterCol,clamp(bloom*1.1,0.0,0.9));' +
          'gl_FragColor=vec4(col,dens*0.58);' +
        '}'
    }));
    scene.add(cm);
  })();

  // Tidally-locked 3D Tithi Moon (procedural crater height + tangent bump relief + daylight atmospheric blend)
  (function () {
    var MW = 512, MH = 256, c = document.createElement('canvas'); c.width = MW; c.height = MH;
    var x = c.getContext('2d'), r = rng(11);
    x.fillStyle = '#c4beb2'; x.fillRect(0, 0, MW, MH);
    for (var m = 0; m < 10; m++) {
      var cx = r() * MW, cy = MH * (0.25 + r() * 0.5), sz = 28 + r() * 52;
      for (var j = 0; j < 10; j++) {
        var bx = cx + (r() - 0.5) * sz * 1.5, by = cy + (r() - 0.5) * sz, br = sz * (0.3 + r() * 0.45);
        var gr = x.createRadialGradient(bx, by, 0, bx, by, br);
        gr.addColorStop(0, 'rgba(72,66,58,0.52)'); gr.addColorStop(1, 'rgba(80,74,66,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(bx, by, br, 0, TAU); x.fill();
      }
    }
    for (var i = 0; i < 240; i++) {
      var kx = r() * MW, ky = r() * MH, kr = 1.5 + Math.pow(r(), 2.8) * 14;
      x.fillStyle = 'rgba(56,50,44,' + (0.2 + r() * 0.2) + ')'; x.beginPath(); x.arc(kx, ky, kr, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(255,248,236,' + (0.14 + r() * 0.16) + ')'; x.lineWidth = Math.max(0.8, kr * 0.16);
      x.beginPath(); x.arc(kx - kr * 0.1, ky - kr * 0.1, kr * 0.9, Math.PI * 0.85, Math.PI * 1.85); x.stroke();
    }
    var tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
    moonMat = new THREE.ShaderMaterial({
      transparent: true, fog: false, depthWrite: false,
      uniforms: {
        uTex: { value: tx }, uPhase: { value: moonPhaseFrac * TAU },
        uDayBlend: { value: 0.0 }, uSkyBg: { value: new THREE.Color('#0C0A07') }
      },
      vertexShader: 'varying vec3 vN;varying vec2 vUv;void main(){vUv=uv;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D uTex;uniform float uPhase;uniform float uDayBlend;uniform vec3 uSkyBg;varying vec3 vN;varying vec2 vUv;' +
        'void main(){' +
          'vec3 N0=normalize(vN);float h=texture2D(uTex,vUv).r;' +
          'float hx=texture2D(uTex,vUv+vec2(0.0025,0.)).r-h;float hy=texture2D(uTex,vUv+vec2(0.,0.005)).r-h;' +
          'vec3 N=normalize(vec3(N0.x-hx*1.8,N0.y-hy*1.8,N0.z));' +
          'vec3 L=normalize(vec3(sin(uPhase),-0.14,-cos(uPhase)));' +
          'float d=max(dot(N,L),0.0);float mask=smoothstep(-0.02,0.12,dot(N,L));' +
          'vec3 lit=mix(vec3(0.48,0.32,0.15),vec3(1.0,0.98,0.93),clamp(pow(d,0.85)*h*1.25,0.,1.));' +
          'float earth=0.09*h*(1.0-uDayBlend);' +
          'vec3 col=mix(uSkyBg+lit*earth,max(uSkyBg*uDayBlend*0.75,lit),mask);' +
          'float rim=pow(1.0-max(N0.z,0.),3.2)*0.18*(0.3+d);col+=vec3(0.85,0.65,0.35)*rim*(1.0-uDayBlend*0.7);' +
          'float alpha=mix(1.0,clamp(0.06+mask*0.88,0.,1.),uDayBlend);' +
          'gl_FragColor=vec4(col,alpha);' +
          '#include <colorspace_fragment>' +
        '}'
    });
    moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.8, 36, 24), moonMat);
    moonMesh.rotation.y = -0.5; // Tidally locked Moon face
    scene.add(moonMesh);

    var gc = document.createElement('canvas'); gc.width = gc.height = 128;
    var gx = gc.getContext('2d'), ggr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    ggr.addColorStop(0, 'rgba(250,242,222,0.9)'); ggr.addColorStop(0.38, 'rgba(216,178,112,0.28)'); ggr.addColorStop(1, 'rgba(216,178,112,0)');
    gx.fillStyle = ggr; gx.fillRect(0, 0, 128, 128);
    moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(moonHalo);
  })();

  (function () { // decorative stars, not a star map
    var r = rng(7), p = [];
    for (var i = 0; i < 420; i++) { var az = r() * TAU, el = Math.asin(0.05 + r() * 0.95); p.push(150 * Math.cos(el) * Math.sin(az), 150 * Math.sin(el), -150 * Math.cos(el) * Math.cos(az)); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(stars);
  })();

  ground = new THREE.Mesh(riverGroundGeometry(), new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  hillMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true });
  (function () {
    var r = rng(11);
    for (var i = 0; i < 26; i++) {
      var a = (i / 26) * TAU + r() * 0.2, R = 62 + r() * 10, w = 9 + r() * 10, h = 3 + r() * 5;
      var m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2), hillMat);
      m.scale.set(w, h, w * 0.8); m.position.set(R * Math.sin(a), 0, -R * Math.cos(a)); scene.add(m);
    }
  })();

  buildWorld();

  // A shaded disc, not a flat colour: limb darkening (bright centre, softer grazing edge, the real
  // look of a star seen through air) plus a slow animated granulation shimmer for surface motion.
  sunCore = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 24), new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color(0xffe08a) } },
    vertexShader: 'varying vec3 vN;varying vec3 vWorldPos;void main(){vN=normalize(normalMatrix*normal);vWorldPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform float uTime;uniform vec3 uTint;varying vec3 vN;varying vec3 vWorldPos;' +
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
      'float noise(vec2 p){vec2 i=floor(p),f=fract(p);float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),d=hash(i+vec2(1.,1.));vec2 u=f*f*(3.-2.*f);return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}' +
      'void main(){' +
        'vec3 vd=normalize(cameraPosition-vWorldPos);' +
        'float limb=pow(clamp(dot(normalize(vN),vd),0.0,1.0),0.4);' +
        'vec2 gp=vN.xz*6.0+vec2(uTime*0.06,uTime*0.04);' +
        'float gran=noise(gp)*0.5+noise(gp*2.3-uTime*0.03)*0.5;' +
        'vec3 col=uTint*mix(0.6,1.08,limb);col+=uTint*0.16*(gran-0.5);' +
        'gl_FragColor=vec4(col,1.0);' +
        '#include <colorspace_fragment>' +
      '}'
  }));
  scene.add(sunCore);
  (function () {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,230,160,.95)'); g.addColorStop(0.25, 'rgba(255,200,110,.4)'); g.addColorStop(1, 'rgba(255,180,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(sunGlow);
  })();
  sunLight = new THREE.DirectionalLight(0xfff1dc, 2 * LIGHT); sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 140 }); sunLight.shadow.bias = -0.0006;
  sunLight.target.position.set(0, 0, -18); scene.add(sunLight, sunLight.target);
  hemi = new THREE.HemisphereLight(0xcfe6ff, 0x8c7a5a, 0.6 * LIGHT); scene.add(hemi);
  arcGroup = new THREE.Group(); scene.add(arcGroup);

  function makeLabels() {
    var box = document.getElementById('labels'); box.innerHTML = ''; labelEls = [];
    box.style.display = sceneMode === 'panchang' ? 'none' : 'block';
    var names = facing === Math.PI ? ['East', 'South', 'West'] : ['West', 'North', 'East'];
    var bearings = facing === Math.PI ? [90, 180, 270] : [270, 0, 90];
    names.forEach(function (t, i) { var e = document.createElement('div'); e.className = 'lab'; e.textContent = t; box.appendChild(e); labelEls.push({ e: e, az: bearings[i] * RAD }); });
  }

  function rebuildArc() {
    while (arcGroup.children.length) { var o = arcGroup.children.pop(); if (o.geometry) o.geometry.dispose(); }
    var path = function (a, b) {
      var out = [], e = b < a ? b + 1440 : b;
      for (var m = a; m <= e; m += 4) { var mm = m % 1440; if (G.sunAltitudeDeg(mm, geo) >= 0) out.push(sunDir(mm).multiplyScalar(56)); }
      return out;
    };
    var full = path(0, 1439);
    if (full.length > 1) {
      var l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(full), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 1.2, gapSize: 1.2, transparent: true, opacity: 0.55, fog: false }));
      l.computeLineDistances(); arcGroup.add(l);
    }
    windows.forEach(function (w) {
      var p = path(w.start, w.end); if (p.length < 2) return;
      arcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), Math.max(4, p.length * 2), 0.55, 8, false),
        new THREE.MeshBasicMaterial({ color: sRGB(w.color), fog: false })));
    });
  }

  function draw() {
    if (!geo) return;
    var a = G.sunAltitudeDeg(minutes, geo), k = Math.max(0, Math.min(1, (a + 2) / 12)), pal = palette(a);
    skyU.top.value.copy(pal.top); skyU.hor.value.copy(pal.hor); scene.fog.color.copy(pal.hor).convertSRGBToLinear();
    var d = sunDir(minutes), P = d.clone().multiplyScalar(56);
    sunCore.position.copy(P); sunGlow.position.copy(P);
    var vis = a > -4; sunCore.visible = vis; sunGlow.visible = vis;
    var low = Math.max(0, Math.min(1, 1 - (a - 2) / 24));
    sunCore.material.uniforms.uTint.value.set(new THREE.Color('#FFE08A').lerp(new THREE.Color('#FF8A3D'), low));
    var pulse = 1 + 0.035 * Math.sin(animTime * 1.4);
    sunGlow.scale.setScalar((26 + 30 * low) * pulse); sunGlow.material.opacity = Math.max(0, Math.min(1, (a + 4) / 10));

    // Update 3D Moon position from real Tithi elongation + daylight scatter uniforms
    var moonMin = (minutes - moonPhaseFrac * 1440 + 1440) % 1440;
    var moonAltDeg = G.sunAltitudeDeg(moonMin, geo), moonD = sunDir(moonMin);
    var dayBlend = Math.max(0, Math.min(1, (a + 2) / 14));
    moonMat.uniforms.uPhase.value = moonPhaseFrac * TAU;
    moonMat.uniforms.uDayBlend.value = moonPeek ? Math.min(0.35, dayBlend) : dayBlend;
    moonMat.uniforms.uSkyBg.value.copy(pal.hor).lerp(pal.top, moonPeek ? 0.55 : Math.max(0, Math.min(1, moonAltDeg / 45)));
    if (moonPeek) {
      moonMesh.position.set(0, 14.5, -36); moonMesh.scale.setScalar(1.9); moonMesh.visible = true;
      moonHalo.position.copy(moonMesh.position); moonHalo.scale.setScalar(16); moonHalo.visible = true;
      moonHalo.material.opacity = 0.55 * (1 - dayBlend * 0.5);
    } else {
      var mPos = moonD.clone().multiplyScalar(62);
      var mVis = moonAltDeg > -6;
      moonMesh.position.copy(mPos); moonMesh.scale.setScalar(sceneMode === 'panchang' ? 1.25 : 1.0); moonMesh.visible = mVis;
      moonHalo.position.copy(mPos); moonHalo.scale.setScalar(sceneMode === 'panchang' ? 14 : 11); moonHalo.visible = mVis && dayBlend < 0.7;
      moonHalo.material.opacity = (1 - dayBlend) * 0.55 * Math.max(0, Math.min(1, (moonAltDeg + 6) / 14));
    }

    // Update volumetric cloud uniforms
    if (cloudU) {
      cloudU.uSunDir.value.copy(vis ? d : moonD);
      cloudU.uCloudCol.value.copy(new THREE.Color('#2D3648').lerp(new THREE.Color('#EEF3F8'), dayBlend));
      cloudU.uScatterCol.value.copy(vis ? new THREE.Color('#FFB878').lerp(new THREE.Color('#FFF8EC'), 1 - low) : new THREE.Color('#D8C094'));
      cloudU.uScatterK.value = vis ? 0.85 : 0.45 * (1 - dayBlend);
    }

    sunLight.position.copy(d.clone().multiplyScalar(60)).add(sunLight.target.position);
    sunLight.intensity = 1.5 * LIGHT * k;
    sunLight.color.copy(new THREE.Color('#FFB878').lerp(new THREE.Color('#FFF6E4'), 1 - low)).convertSRGBToLinear();
    hemi.intensity = (0.18 + 0.45 * k) * LIGHT; hemi.color.copy(pal.hor).convertSRGBToLinear(); hemi.groundColor.copy(sRGB('#7A6A4C'));
    var dayK = Math.max(0, Math.min(1, (a + 7) / 18));
    ground.material.color.copy(new THREE.Color('#1F283B').lerp(new THREE.Color('#B3A47E'), dayK)).convertSRGBToLinear();
    hillMat.color.copy(new THREE.Color('#161D2D').lerp(new THREE.Color('#8E8F68'), dayK)).convertSRGBToLinear();
    stars.material.opacity = Math.max(0, Math.min(1, (-a - 5) / 10));
    riverUpdate(a, d); lampUpdate(a);
    renderer.render(scene, camera);
    var w = stage.clientWidth, h = stage.clientHeight, v = new THREE.Vector3();
    labelEls.forEach(function (l) {
      var s = sceneAz(l.az);
      v.set(Math.sin(s - Math.PI), 0.02, -Math.cos(s - Math.PI)).multiplyScalar(56).project(camera);
      l.e.style.transform = 'translate(' + ((v.x * 0.5 + 0.5) * w) + 'px,' + ((-v.y * 0.5 + 0.5) * h + 6) + 'px) translate(-50%,0)';
    });
  }

  function resize() {
    var w = stage.clientWidth || 360, h = stage.clientHeight || Math.round(w / 1.6);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);

  // Breeze, flames and water move only while motion is on (the screen turns it off for reduced motion).
  var animId = 0, lastAnim = 0, animTime = 0;
  function anim(ts) {
    animId = 0; if (!motionOn || document.hidden) return;
    animId = requestAnimationFrame(anim); if (ts - lastAnim < 33) return; lastAnim = ts;
    animTime = ts / 1000;
    if (cloudU) cloudU.uTime.value = animTime;
    sunCore.material.uniforms.uTime.value = animTime;
    windU.value = ts / 1000; worldTick(ts / 1000); draw();
  }
  function setMotion(on) { motionOn = !!on; if (motionOn && !animId) animId = requestAnimationFrame(anim); else draw(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && motionOn && !animId) animId = requestAnimationFrame(anim); });

  // Drag left or right to move the time: one stage width is the whole day.
  var dragging = false, lastX = 0;
  stage.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; try { stage.setPointerCapture(e.pointerId); } catch (_) {} });
  stage.addEventListener('pointermove', function (e) {
    if (!dragging) return; var dx = e.clientX - lastX; lastX = e.clientX;
    if (dx) post({ type: 'drag', deltaMinutes: (dx / (stage.clientWidth || 1)) * 1440 });
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { stage.addEventListener(n, function () { dragging = false; }); });

  window.solarScene = {
    receive: function (msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'day' && msg.geo) {
        geo = msg.geo; windows = Array.isArray(msg.windows) ? msg.windows : [];
        var noonAz = G.sunAzimuthRad(geo.noonMinutes, geo);
        facing = Math.cos(noonAz) > 0 ? 0 : Math.PI;
        makeLabels(); rebuildArc(); resize();
      } else if (msg.type === 'time' && typeof msg.minutes === 'number' && isFinite(msg.minutes)) {
        minutes = ((msg.minutes % 1440) + 1440) % 1440; if (!motionOn) draw();
      } else if (msg.type === 'moon' && typeof msg.phaseFrac === 'number' && isFinite(msg.phaseFrac)) {
        moonPhaseFrac = ((msg.phaseFrac % 1) + 1) % 1;
        moonPeek = !!msg.peek;
        if (!motionOn) draw();
      } else if (msg.type === 'mode' && (msg.mode === 'solar' || msg.mode === 'panchang')) {
        sceneMode = msg.mode;
        if (sceneMode === 'panchang') {
          camera.position.set(0, 1.85, 7.6); camera.rotation.x = 0.24;
          arcGroup.visible = false;
        } else {
          camera.position.set(0, 1.5, 6); camera.rotation.x = 0.15;
          arcGroup.visible = true;
        }
        makeLabels(); draw();
      } else if (msg.type === 'motion') {
        setMotion(msg.on);
      }
    }
  };
  post({ type: 'ready' });
})();
