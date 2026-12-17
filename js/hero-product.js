// --- Inside the orb: a product builds itself ---
// Loaded after scene.js and shares its renderer. Once the camera has flown
// into the drop, the sample bowl appears in the order the studio really works:
// the 3D mesh draws in, then the glaze fills it from the foot to the rim. It
// plays on its own in under three seconds, whatever the scrolling does.
// When it is finished it turns slowly and can be dragged round. Leaving the
// orb fades it out (js/scene.js decides when); the build never runs backwards.
//
// The model is a light copy of assets/3d/bowl.glb (34,000 triangles, plus a
// coarse one for the mesh lines), packed so no loader or decoder is needed.
// Layout: 4 uint32 counts (vertices, indices, line vertices, line indices),
// then normals int16x4 (the 4th value is how open that spot is to the light),
// indices uint16, line indices uint16, uv uint16x2,
// positions int16x3, line positions int16x3 (positions span -0.6 to 0.6).
// bowl-hero-detail.webp holds the surface: red and green are the relief (glaze
// crackle, throwing rings), blue is how rough it is.
(function () {
  if (prefersReducedMotion || typeof renderer === 'undefined') return; // CSS shows a still image instead

  // seconds after entering the orb that each part of the build starts and ends
  const MESH = [0.15, 1.25];
  const GLAZE = [1.1, 2.7];
  const LENGTH = 2.7;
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
  const shown = { value: 0 };     // fades everything when entering or leaving the orb
  let ready = false;

  // A dark studio for the glaze to reflect: tall soft lights either side, as in a
  // product shoot. They reach below the bowl because its walls lean outwards, so
  // seen from above they mirror what is low down.
  function studioLight() {
    const room = new THREE.Scene();
    const add = (geo, color, power, x, y, z) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    add(new THREE.SphereGeometry(9, 24, 16), 0x9fb4bd, 0.22, 0, 0, 0.001);
    add(new THREE.PlaneGeometry(2.6, 9), 0xfff3e2, 5.2, -6, -0.6, 2.2);   // main light, left
    add(new THREE.PlaneGeometry(0.8, 8), 0xd9f0ff, 8, 6, -0.6, 0.2);    // cool strip, right
    add(new THREE.PlaneGeometry(4, 3), 0xfffaf2, 4, -1.2, 7, -2);       // overhead, for the inside and the rim
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(room, 0.02).texture;
    pmrem.dispose();
    return map;
  }

  // bright areas roll off softly like film, so they never burn out to flat white
  const SOFT_HIGHLIGHTS = `
    vec3 over = max(gl_FragColor.rgb - 0.55, 0.0);
    gl_FragColor.rgb = min(gl_FragColor.rgb, 0.55) + 0.45 * (1.0 - exp(-over / 0.45));`;
  const EDGE = `
    float around = atan(vAt.z, vAt.x);
    float edge = uFill + 0.005 * sin(around * 5.0) + 0.003 * sin(around * 11.0 + 1.3);
    if (vAt.y > edge) discard;`;

  function build(buffer, colour, detail) {
    const [nv, ni, lv, li] = new Uint32Array(buffer, 0, 4);
    let at = 16;
    const take = (Type, count) => { const a = new Type(buffer, at, count); at += a.byteLength; return a; };
    const normal = take(Int16Array, nv * 4);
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

    colour.encoding = THREE.sRGBEncoding;
    for (const map of [colour, detail]) {
      map.flipY = false;
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    // Fired glaze: the coloured, slightly crackled body under a thin clear coat.
    const glaze = new THREE.MeshPhysicalMaterial({
      map: colour, normalMap: detail, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.1,
      envMap: studioLight(), envMapIntensity: 1.0, side: THREE.DoubleSide, toneMapped: false, transparent: true
    });
    glaze.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uFill: fill, uGlow: glow, uShown: shown });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying float vOpen;')
        .replace('void main() {', 'attribute vec4 normalOpen;\nvoid main() {\nvOpen = normalOpen.w;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying float vOpen;\nuniform float uFill;\nuniform float uGlow;\nuniform float uShown;')
        // the glaze climbs with a slightly uneven edge, as a real dip does
        .replace('#include <map_fragment>', `${EDGE}
          vec3 surface = texture2D(normalMap, vUv).rgb;
          #include <map_fragment>`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surface.b;')
        .replace('#include <normal_fragment_maps>', `
          vec2 relief = (surface.rg * 2.0 - 1.0) * 0.24;
          normal = perturbNormal2Arb(-vViewPosition, normal, vec3(relief, sqrt(1.0 - min(0.9, dot(relief, relief)))), faceDirection);`)
        // corners the light cannot reach stay dark, tinted by the glaze around them
        .replace('#include <aomap_fragment>', `
          vec3 open = pow(vec3(clamp(vOpen, 0.0, 1.0)), 1.15 - 0.6 * diffuseColor.rgb);
          reflectedLight.indirectDiffuse *= open;
          reflectedLight.indirectSpecular *= mix(vOpen * vOpen, 1.0, 0.15);`)
        .replace('#include <tonemapping_fragment>', SOFT_HIGHLIGHTS)
        .replace('#include <dithering_fragment>', `
          #include <dithering_fragment>
          gl_FragColor.rgb += vec3(0.30, 0.91, 1.0) * uGlow * exp(-(edge - vAt.y) * 60.0);
          gl_FragColor.a = uShown;`);
    };
    geo.setAttribute('normalOpen', geo.attributes.normal);
    const bowl = new THREE.Mesh(geo, glaze);
    bowl.castShadow = bowl.receiveShadow = true;
    bowl.renderOrder = 2;
    // only the finished part of the bowl casts a shadow
    const cutToFill = (material) => {
      material.side = THREE.DoubleSide;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uFill = fill;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform float uFill;')
          .replace('#include <map_fragment>', EDGE);
      };
      return material;
    };
    bowl.customDepthMaterial = cutToFill(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    // Laid down first, so a half faded bowl never shows its own far side.
    const solid = new THREE.Mesh(geo, cutToFill(new THREE.MeshBasicMaterial({ colorWrite: false })));
    solid.renderOrder = 1;

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(linePosition, (v) => v / 32767 * 0.6), 3));
    lineGeo.setIndex(new THREE.BufferAttribute(lineIndex, 1));
    const lines = new THREE.LineSegments(lineGeo, new THREE.ShaderMaterial({
      uniforms: { uFill: fill, uDrawn: drawn, uShown: shown },
      vertexShader: `
        varying float vY;
        varying float vNear;
        void main() {
          vY = position.y;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNear = 1.0 - smoothstep(-0.55, 0.55, length(p.xyz) - length(modelViewMatrix[3].xyz));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform float uFill;
        uniform float uDrawn;
        uniform float uShown;
        varying float vY;
        varying float vNear;
        void main() {
          if (vY > uDrawn || vY < uFill) discard;
          float tip = exp(-(uDrawn - vY) * 26.0) * step(uDrawn, 0.62);
          gl_FragColor = vec4(mix(vec3(0.20, 0.62, 0.86), vec3(0.55, 0.95, 1.0), vNear), (0.07 + 0.40 * vNear + 0.6 * tip) * uShown);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    lines.renderOrder = 3;

    // Its reflection in the polished floor: the same bowl upside down, dim, and
    // gone a little way below the foot.
    const mirrored = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { uFill: fill, uShown: shown, uMap: { value: colour } },
      vertexShader: `
        attribute vec4 normalOpen;
        varying vec2 vAtUv;
        varying vec3 vAt;
        varying float vOpen;
        void main() {
          vAtUv = uv; vAt = position; vOpen = normalOpen.w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uFill;
        uniform float uShown;
        varying vec2 vAtUv;
        varying vec3 vAt;
        varying float vOpen;
        void main() {
          ${EDGE}
          if (vAtUv.y < 0.485) discard; // the outside wall only
          vec3 c = pow(max(texture2D(uMap, vAtUv, 2.5).rgb, 0.001), vec3(0.75));
          float near = exp(-vAt.y * 9.0);
          c *= (0.35 + vOpen) * near * 0.24 * uShown;
          gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
        }`,
      side: THREE.FrontSide, depthWrite: false
    }));
    // same premultiplied blending as the water (js/scene.js): light over the
    // page, with an alpha to match, which every browser draws the same way
    blendOverPage(mirrored.material);
    mirrored.scale.y = -1;
    mirrored.renderOrder = 0;

    for (const part of [bowl, solid, lines, mirrored]) part.position.y = -TOP / 2;
    turntable.add(bowl, solid, lines, mirrored);

    // A faint pool of light on the floor, with the bowl's soft shadow falling
    // across it away from the window, and darkest right under the foot.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({
      uniforms: { uFill: fill, uShown: shown },
      vertexShader: `
        varying vec2 vFloor;
        void main() {
          vFloor = vec2(position.x, -position.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uFill;
        uniform float uShown;
        varying vec2 vFloor;
        void main() {
          float r = length(vFloor);
          float pool = exp(-r * r * 2.2) * (1.0 - smoothstep(0.9, 1.95, r));
          vec2 away = normalize(vec2(2.6, -2.2));
          float along = clamp(dot(vFloor, away), 0.0, 0.62);
          float gap = length(vFloor - away * along);
          float shade = 1.0 - (1.0 - 0.5 * along) * (1.0 - smoothstep(0.16, 0.50 + 0.35 * along, gap));
          float contact = smoothstep(0.12, 0.42, r);
          float built = clamp(uFill * 2.2, 0.0, 1.0);
          vec3 light = vec3(0.135, 0.185, 0.205) * pool * mix(1.0, shade * contact, built);
          // a touch of noise, or so dark a gradient shows as bands
          light += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - 0.5) / 255.0;
          light = max(light, 0.0) * uShown * smoothstep(-0.05, 0.4, uFill);
          gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
        }`,
      depthWrite: false
    }));
    blendOverPage(floor.material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -TOP / 2 - 0.001;
    floor.renderOrder = -1;
    bowlScene.add(floor);

    const key = new THREE.DirectionalLight(0xffeed9, 1.7);
    key.position.set(-2.6, 3.2, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: 1, far: 8 });
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.012;
    key.shadow.bias = -0.0008;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap; // the soft type that widens with radius
    const rim = new THREE.DirectionalLight(0x9ed8e6, 0.8);
    rim.position.set(3, 1.6, -3);
    bowlScene.add(key, rim);

    layout();
    ready = true;
  }

  // Wait until the page has settled: the bowl is only seen after some scrolling.
  const image = (url) => new Promise((ok, fail) => new THREE.TextureLoader().load(url, ok, undefined, fail));
  function load() {
    Promise.all([
      fetch('/assets/3d/bowl-hero.bin').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }),
      image('/assets/3d/bowl-hero-color.webp'),
      image('/assets/3d/bowl-hero-detail.webp')
    ]).then(([buffer, colour, detail]) => build(buffer, colour, detail))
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
  let started = 0;
  let prepared = false;
  // The graphics card prepares a material the first time it is drawn to the
  // screen, which shows as a pause. So the finished bowl is drawn once, tiny, in
  // the bottom corner that the hero's fade hides, while the orb is on show.
  function prepare() {
    prepared = true;
    drawn.value = fill.value = shown.value = 1;
    renderer.clearDepth();
    const whole = renderer.getViewport(new THREE.Vector4());
    renderer.setViewport(0, 0, 40, 24);
    renderer.render(bowlScene, bowlCamera);
    renderer.setViewport(whole);
  }
  window.AuraHeroProduct = function (dt, visible, seconds) {
    if (ready && !prepared && visible === 0) return prepare();
    // a bowl that arrives late (slow connection) still starts from the beginning
    if (!ready || visible === 0) { clock = 0; started = ready ? 0 : seconds; }
    else clock = Math.min(LENGTH, seconds - started);
    shown.value = visible;
    if (caption) caption.style.opacity = visible;
    const mesh = phase(clock, MESH);
    const coat = phase(clock, GLAZE);
    const done = clock >= LENGTH;
    if (done !== finished) {
      finished = done;
      // horizontal drags turn the bowl, vertical ones still scroll the page
      canvas.style.touchAction = done ? 'pan-y pinch-zoom' : '';
    }
    const next = mesh <= 0 || visible < 1 ? '' : coat <= 0 ? 'mesh' : coat < 1 ? 'glaze' : 'done';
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
