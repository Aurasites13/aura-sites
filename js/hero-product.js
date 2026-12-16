// --- Inside the orb: a product builds itself ---
// Loaded after scene.js and shares its renderer. Once the camera has flown
// into the drop, the sample bowl appears in the order the studio really works:
// the 3D mesh draws in, then the glaze fills it from the foot to the rim. It
// plays on its own in under three seconds, whatever the scrolling does.
// When it is finished it turns slowly and can be dragged round.
//
// The model is a light copy of assets/3d/bowl.glb (26,000 triangles, plus a
// coarse one for the mesh lines), packed so no loader or decoder is needed.
// Layout: 4 uint32 counts (vertices, indices, line vertices, line indices),
// then normals int8x4, indices uint16, line indices uint16, uv uint16x2,
// positions int16x3, line positions int16x3 (positions span -0.6 to 0.6).
(function () {
  if (prefersReducedMotion || typeof renderer === 'undefined') return; // CSS shows a still image instead

  // seconds after entering the orb that each part of the build starts and ends
  const MESH = [0.15, 1.25];
  const GLAZE = [1.1, 2.7];
  const LENGTH = 2.7;
  const REWIND = 3; // how much faster it undoes itself when you scroll back out
  const TOP = 0.578; // height of the bowl in model units, its width is 1

  const stage = document.getElementById('hero-stage');
  const caption = document.getElementById('hero-build-label');
  const phase = (v, [from, to]) => Math.min(1, Math.max(0, (v - from) / (to - from)));
  const ease = (x) => x * x * (3 - 2 * x);

  const bowlScene = new THREE.Scene();
  const bowlCamera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const turntable = new THREE.Group();
  bowlScene.add(turntable);

  const fill = { value: -0.05 };  // glaze is drawn below this height
  const drawn = { value: -0.05 }; // mesh lines are drawn below this height
  const glow = { value: 1 };      // light on the moving edge, gone once finished
  let ready = false;

  // A dim studio for the glaze to reflect: warm walls, one big soft window.
  function studioLight() {
    const room = new THREE.Scene();
    const add = (geo, color, power, x, y, z) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    add(new THREE.SphereGeometry(9, 24, 16), 0xb9b2aa, 0.62, 0, 0, 0.001);
    add(new THREE.PlaneGeometry(5, 4), 0xfff4e6, 7, -4.5, 4.5, 3.5);
    add(new THREE.PlaneGeometry(1.4, 6), 0xe8f2ff, 4, 6, 2, -1.5);
    add(new THREE.PlaneGeometry(6, 6), 0xffffff, 1.6, 0, 7, 0);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(room, 0.03).texture;
    pmrem.dispose();
    return map;
  }

  function build(buffer, colour) {
    const [nv, ni, lv, li] = new Uint32Array(buffer, 0, 4);
    let at = 16;
    const take = (Type, count) => { const a = new Type(buffer, at, count); at += a.byteLength; return a; };
    const normal = take(Int8Array, nv * 4);
    const index = take(Uint16Array, ni);
    const lineIndex = take(Uint16Array, li);
    const uv = take(Uint16Array, nv * 2);
    const position = take(Int16Array, nv * 3);
    const linePosition = take(Int16Array, lv * 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(position, (v) => v / 32767 * 0.6), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    geo.setIndex(new THREE.BufferAttribute(index, 1));

    colour.flipY = false;
    colour.encoding = THREE.sRGBEncoding;
    colour.anisotropy = 4;
    const glaze = new THREE.MeshStandardMaterial({
      map: colour, roughness: 0.36, metalness: 0, envMap: studioLight(), envMapIntensity: 0.95,
      side: THREE.DoubleSide, toneMapped: false
    });
    glaze.onBeforeCompile = (shader) => {
      shader.uniforms.uFill = fill;
      shader.uniforms.uGlow = glow;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform float uFill;\nuniform float uGlow;')
        // the glaze climbs with a slightly uneven edge, as a real dip does
        .replace('#include <map_fragment>', `
          float edge = uFill + 0.005 * sin(atan(vAt.z, vAt.x) * 5.0) + 0.003 * sin(atan(vAt.z, vAt.x) * 11.0 + 1.3);
          if (vAt.y > edge) discard;
          #include <map_fragment>`)
        .replace('#include <dithering_fragment>', `
          #include <dithering_fragment>
          gl_FragColor.rgb += vec3(0.30, 0.91, 1.0) * uGlow * exp(-(edge - vAt.y) * 60.0);`);
    };
    const bowl = new THREE.Mesh(geo, glaze);

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(linePosition, (v) => v / 32767 * 0.6), 3));
    lineGeo.setIndex(new THREE.BufferAttribute(lineIndex, 1));
    const lines = new THREE.LineSegments(lineGeo, new THREE.ShaderMaterial({
      uniforms: { uFill: fill, uDrawn: drawn },
      vertexShader: `
        varying float vY;
        varying float vNear;
        void main() {
          vY = position.y;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNear = smoothstep(0.55, -0.55, length(p.xyz) - length(modelViewMatrix[3].xyz));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform float uFill;
        uniform float uDrawn;
        varying float vY;
        varying float vNear;
        void main() {
          if (vY > uDrawn || vY < uFill) discard;
          float tip = exp(-(uDrawn - vY) * 26.0) * step(uDrawn, 0.62);
          gl_FragColor = vec4(mix(vec3(0.20, 0.62, 0.86), vec3(0.55, 0.95, 1.0), vNear), 0.07 + 0.40 * vNear + 0.6 * tip);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    bowl.position.y = lines.position.y = -TOP / 2;
    turntable.add(bowl, lines);

    const key = new THREE.DirectionalLight(0xfff1df, 1.5);
    key.position.set(-2.5, 3.5, 3);
    const rim = new THREE.DirectionalLight(0x9ed8e6, 0.9);
    rim.position.set(3, 1.5, -3);
    bowlScene.add(key, rim);

    // Draw it once, off screen and complete, while the visitor is still at the
    // top. Otherwise the graphics card prepares it on the way in, as a pause.
    layout();
    drawn.value = fill.value = 1;
    const warm = new THREE.WebGLRenderTarget(16, 16);
    warm.texture.encoding = THREE.sRGBEncoding; // same as the screen, so the same shaders
    renderer.setRenderTarget(warm);
    renderer.render(bowlScene, bowlCamera);
    renderer.setRenderTarget(null);
    warm.dispose();
    ready = true;
  }

  // Wait until the page has settled: the bowl is only seen after some scrolling.
  function load() {
    Promise.all([
      fetch('/assets/3d/bowl-hero.bin').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }),
      new Promise((ok, fail) => new THREE.TextureLoader().load('/assets/3d/bowl-hero-color.webp', ok, undefined, fail))
    ]).then(([buffer, colour]) => build(buffer, colour))
      .catch(() => stage.classList.add('no-product')); // a still image takes its place
  }
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, { once: true });

  // --- where the bowl sits: beside the headline, or above it on a phone ---
  const place = { x: 0, y: 0, distance: 3 };
  function layout() {
    const aspect = width / height;
    const wide = width >= 860;
    place.x = wide ? 0.44 : 0;
    place.y = wide ? 0.0 : 0.36;
    bowlCamera.aspect = aspect;
    // fit the bowl (about 1.1 wide with room to turn) into its share of the screen
    const tan = Math.tan(THREE.MathUtils.degToRad(bowlCamera.fov / 2));
    const byWidth = 1.1 / (2 * tan * aspect * (wide ? 0.42 : 0.84));
    const byHeight = 0.86 / (2 * tan * (wide ? 0.62 : 0.36));
    place.distance = Math.max(byWidth, byHeight);
    bowlCamera.updateProjectionMatrix();
    // shift the picture rather than the bowl, so it is not skewed at the side
    bowlCamera.projectionMatrix.elements[8] = -place.x;
    bowlCamera.projectionMatrix.elements[9] = -place.y;
    bowlCamera.projectionMatrixInverse.copy(bowlCamera.projectionMatrix).invert();
    const tilt = THREE.MathUtils.degToRad(24);
    bowlCamera.position.set(0, Math.sin(tilt) * place.distance, Math.cos(tilt) * place.distance);
    bowlCamera.lookAt(0, 0, 0);
  }
  layout();
  window.addEventListener('resize', layout);

  // --- drag to turn, once it is finished ---
  const spin = { angle: 0, speed: 0, id: null, x: 0 };
  let finished = false;
  function overBowl(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = 1 - ((e.clientY - r.top) / r.height) * 2;
    return Math.abs(x - place.x) < (width >= 860 ? 0.45 : 1) && Math.abs(y - place.y) < (width >= 860 ? 0.65 : 0.45);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!finished || e.button !== 0 || !overBowl(e)) return;
    spin.id = e.pointerId;
    spin.x = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== spin.id) {
      canvas.style.cursor = finished && e.pointerType === 'mouse' && overBowl(e) ? 'grab' : '';
      return;
    }
    const step = (e.clientX - spin.x) * 0.009;
    spin.x = e.clientX;
    spin.angle += step;
    spin.speed = step * 40;
  });
  const letGo = (e) => { if (e.pointerId === spin.id) { spin.id = null; canvas.style.cursor = ''; } };
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);

  // --- one frame, called by scene.js after it has drawn the water ---
  let label = '';
  let clock = 0;
  window.AuraHeroProduct = function (dt, inside) {
    if (ready) clock = Math.min(LENGTH, Math.max(0, clock + (inside ? dt : -dt * REWIND)));
    const mesh = phase(clock, MESH);
    const coat = phase(clock, GLAZE);
    const done = clock >= LENGTH;
    if (done !== finished) {
      finished = done;
      // horizontal drags turn the bowl, vertical ones still scroll the page
      canvas.style.touchAction = done ? 'pan-y pinch-zoom' : '';
    }
    const next = mesh <= 0 || !inside ? '' : coat <= 0 ? 'mesh' : coat < 1 ? 'glaze' : 'done';
    if (caption && next !== label) {
      label = next;
      caption.dataset.phase = next;
    }
    if (mesh <= 0) {
      spin.angle = spin.speed = 0; // starts from its best side every time
      return;
    }

    if (done && spin.id === null) {
      spin.angle += (spin.speed + 0.22) * dt;
      spin.speed *= Math.exp(-dt * 3.2);
    }
    drawn.value = -0.02 + ease(mesh) * (TOP + 0.06);
    fill.value = -0.05 + ease(coat) * (TOP + 0.1);
    glow.value = 1 - phase(coat, [0.86, 1]);
    // swings round as it builds, slowing to the gentle turn it keeps
    const left = 1 - clock / LENGTH;
    turntable.rotation.y = -0.1 + spin.angle - 2.2 * left * left - 0.22 * LENGTH * left;
    renderer.clearDepth();
    renderer.render(bowlScene, bowlCamera);
  };
})();
