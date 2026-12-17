// --- Inside the orb: a product builds itself ---
// Loaded after scene.js and shares its renderer. Once the camera has flown
// into the drop, the sample bowl appears in the order the studio really works:
// the 3D mesh draws in, then the glaze fills it from the foot to the rim. It
// plays on its own in under three seconds, whatever the scrolling does.
// When it is finished it lands on a table in a living room, the way a customer
// would see it through a phone in AR, and can be dragged round. Leaving the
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
  // seconds after entering that the bowl moves into the room, and how long it takes
  const ROOM_AT = 3.9;
  const ROOM_MOVE = 1.3;
  // The camera that bowl-hero-room.webp was rendered with (a Blender scene with
  // the bowl's foot at its origin): how far from the bowl's middle, in bowl
  // widths, how high, how far it looks down, and how tall its view is. The live
  // camera ends up exactly there, which is why the bowl stands on the table.
  const ROOM = { distance: 2.7, above: 17, down: 9, view: 44 };

  // Phones and tablets get the same bowl with its light worked out by a short
  // formula instead of shadow maps and reflection textures: the same look for a
  // fraction of the work, with a 9,000 triangle model and smaller textures (the
  // -small files).
  const light = isLowEndDevice || window.matchMedia('(hover: none) and (pointer: coarse)').matches;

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
  const inRoom = { value: 0 };    // 0 in the dark studio, 1 standing in the living room
  const landing = { value: 0 };   // the ring that spreads on the table as it lands
  const card = { uCentre: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2() }, uScreen: { value: new THREE.Vector2(1, 1) } };
  let ready = false;
  let solid; // see build()
  let hasRoom = false;
  let onlyStudio = []; // parts with nothing to draw once the bowl is in the room
  let roomMesh = null;

  // A dark studio for the glaze to reflect: tall soft lights either side, as in a
  // product shoot. They reach below the bowl because its walls lean outwards, so
  // seen from above they mirror what is low down.
  const SOFTBOXES = [ // width, height, colour, power, position
    [2.6, 9, 0xfff3e2, 5.2, -6, -0.6, 2.2],  // main light, left
    [0.8, 8, 0xd9f0ff, 8, 6, -0.6, 0.2],     // cool strip, right
    [4, 3, 0xfffaf2, 4, -1.2, 7, -2]         // overhead, for the inside and the rim
  ];
  const WALLS = [0x9fb4bd, 0.22];
  const KEY = { color: 0xffeed9, power: 1.7, at: [-2.6, 3.2, 2.2] };
  const RIM = { color: 0x9ed8e6, power: 0.8, at: [3, 1.6, -3] };
  function studioLight() {
    const room = new THREE.Scene();
    const add = (geo, color, power, x, y, z) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    add(new THREE.SphereGeometry(9, 24, 16), ...WALLS, 0, 0, 0.001);
    for (const [w, h, ...rest] of SOFTBOXES) add(new THREE.PlaneGeometry(w, h), ...rest);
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

  const glsl = (v) => `vec3(${[...v].map((n) => n.toFixed(4)).join(', ')})`;
  const shade = ([hex, power]) => glsl(new THREE.Color(hex).multiplyScalar(power).toArray());
  // The same studio as above, as a formula. A soft light seen in a mirror is the
  // point where the reflected ray meets its rectangle; a rougher surface blurs
  // the rectangle's edge. What it adds to the body colour is nearly constant.
  function lightGlaze(colour, detail) {
    const up = new THREE.Vector3(0, 1, 0);
    const boxes = SOFTBOXES.map(([w, h, hex, power, ...at]) => {
      const c = new THREE.Vector3(...at);
      const far = c.length();
      const n = c.clone().negate().normalize();
      const u = up.clone().cross(n).normalize();
      const v = n.clone().cross(u);
      const solid = w * h / (far * far + (w * w + h * h) / 12);
      return {
        seen: `room += ${shade([hex, power])} * softbox(r, ${glsl(n.toArray())}, ${glsl(u.toArray())}, ${glsl(v.toArray())}, vec2(${(w / 2 / far).toFixed(4)}, ${(h / 2 / far).toFixed(4)}), soft);`,
        body: `body += ${shade([hex, power * solid / Math.PI])} * max(0.0, (dot(n, ${glsl(c.normalize().toArray())}) + 0.15) / 1.15);`
      };
    });
    const sun = new THREE.Vector3(...KEY.at).normalize();
    const back = new THREE.Vector3(...RIM.at).normalize();
    return new THREE.ShaderMaterial({
      uniforms: { uMap: { value: colour }, uDetail: { value: detail }, uFill: fill, uGlow: glow, uShown: shown },
      extensions: { derivatives: true },
      transparent: true,
      vertexShader: `
        attribute vec4 normalOpen;
        varying vec2 vAtUv;
        varying vec3 vAt;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying float vOpen;
        void main() {
          vAtUv = uv; vAt = position; vOpen = normalOpen.w;
          vNormalW = mat3(modelMatrix) * normalOpen.xyz;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform sampler2D uDetail;
        uniform float uFill;
        uniform float uGlow;
        uniform float uShown;
        varying vec2 vAtUv;
        varying vec3 vAt;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying float vOpen;

        float softbox(vec3 r, vec3 n, vec3 u, vec3 v, vec2 size, float soft) {
          float toward = -dot(r, n);
          if (toward < 0.05) return 0.0;
          vec2 d = abs(vec2(dot(r, u), dot(r, v))) / toward;
          vec2 s = vec2(soft) / toward;
          vec2 e = smoothstep(-s, s, size - d);
          return e.x * e.y * min(1.0, size.x / soft) * min(1.0, size.y / soft);
        }
        vec3 studio(vec3 r, float soft) {
          vec3 room = ${shade(WALLS)};
          ${boxes.map((b) => b.seen).join('\n          ')}
          return room;
        }
        float gloss(vec3 n, vec3 v, vec3 l, float rough) {
          float a = rough * rough;
          float nh = max(dot(n, normalize(l + v)), 0.0);
          float d = nh * nh * (a * a - 1.0) + 1.0;
          return a * a / (d * d) * 0.25; // times the mirror strength, 0.04
        }

        void main() {
          float edge = uFill;
          if (uFill < 0.6) { // still being glazed, with a slightly uneven edge
            float around = atan(vAt.z, vAt.x);
            edge += 0.005 * sin(around * 5.0) + 0.003 * sin(around * 11.0 + 1.3);
            if (vAt.y > edge) discard;
          }
          vec3 surface = texture2D(uDetail, vAtUv).rgb;
          vec3 base = texture2D(uMap, vAtUv).rgb;
          base = pow(base, vec3(2.2));
          float rough = clamp(surface.b, 0.08, 1.0);

          // relief from the detail picture
          vec3 smoothN = normalize(vNormalW);
          vec2 relief = (surface.rg * 2.0 - 1.0) * 0.24;
          vec3 q0 = dFdx(vWorld), q1 = dFdy(vWorld);
          vec2 st0 = dFdx(vAtUv), st1 = dFdy(vAtUv);
          vec3 q1p = cross(q1, smoothN), q0p = cross(smoothN, q0);
          vec3 T = q1p * st0.x + q0p * st1.x;
          vec3 B = q1p * st0.y + q0p * st1.y;
          float det = max(dot(T, T), dot(B, B));
          vec3 n = normalize((T * relief.x + B * relief.y) * (det == 0.0 ? 0.0 : inversesqrt(det)) + smoothN);

          vec3 v = normalize(cameraPosition - vWorld);
          float nv = clamp(dot(n, v), 0.0, 1.0);
          float coatNv = clamp(dot(smoothN, v), 0.0, 1.0);
          float coat = 0.9 * (0.04 + 0.96 * pow(1.0 - coatNv, 5.0));

          // the rim's shadow falling across the inside: does the way to the
          // light pass through the bowl's mouth?
          const vec3 sun = ${glsl(sun.toArray())};
          const vec3 back = ${glsl(back.toArray())};
          vec2 mouth = vWorld.xz + sun.xz * max(0.0, min(uFill, ${TOP.toFixed(3)}) - vAt.y) / sun.y;
          float lit = vAtUv.y < 0.485 ? 1.0 - smoothstep(0.42, 0.50, length(mouth)) : 1.0;

          vec3 sunColour = ${shade([KEY.color, KEY.power])} * max(dot(n, sun), 0.0) * lit;
          vec3 backColour = ${shade([RIM.color, RIM.power])} * max(dot(n, back), 0.0);
          vec3 body = ${shade(WALLS)};
          ${boxes.map((b) => b.body).join('\n          ')}

          // corners the light cannot reach stay dark, tinted by the glaze
          float openness = clamp(vOpen, 0.0, 1.0);
          vec3 c = base * body * pow(vec3(openness), 1.15 - 0.6 * base);
          c += base * (sunColour + backColour);
          float reach = mix(openness * openness, 1.0, 0.15);
          float fresnel = 0.04 + 0.5 * (1.0 - rough) * pow(1.0 - nv, 5.0);
          c += studio(reflect(-v, n), 0.1 + rough * 0.9) * fresnel * reach;
          c += (sunColour * gloss(n, v, sun, rough) + backColour * gloss(n, v, back, rough)) * 0.04;
          // the thin clear coat on top
          c *= 1.0 - coat;
          c += studio(reflect(-v, smoothN), 0.09) * coat * reach;
          c += (sunColour * gloss(smoothN, v, sun, 0.16) + backColour * gloss(smoothN, v, back, 0.16)) * 0.036;

          // bright areas roll off softly like film
          vec3 over = max(c - 0.55, 0.0);
          c = min(c, 0.55) + 0.45 * (1.0 - exp(-over / 0.45));
          c = pow(c, vec3(1.0 / 2.2));
          c += vec3(0.30, 0.91, 1.0) * uGlow * exp(-(edge - vAt.y) * 60.0);
          gl_FragColor = vec4(c, uShown);
        }`
    });
  }

  function build(buffer, colour, detail, room) {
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
      map.anisotropy = Math.min(light ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
    }
    // Fired glaze: the coloured, slightly crackled body under a thin clear coat.
    const glaze = light ? lightGlaze(colour, detail) : new THREE.MeshPhysicalMaterial({
      map: colour, normalMap: detail, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.1,
      envMap: studioLight(), envMapIntensity: 1.0, side: THREE.DoubleSide, toneMapped: false, transparent: true
    });
    if (!light) glaze.onBeforeCompile = (shader) => {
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
    solid = new THREE.Mesh(geo, cutToFill(new THREE.MeshBasicMaterial({ colorWrite: false })));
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
      uniforms: { uFill: fill, uShown: shown, uRoom: inRoom, uMap: { value: colour } },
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
        uniform float uRoom;
        varying vec2 vAtUv;
        varying vec3 vAt;
        varying float vOpen;
        void main() {
          ${EDGE}
          if (vAtUv.y < 0.485) discard; // the outside wall only
          vec3 c = pow(max(texture2D(uMap, vAtUv, 2.5).rgb, 0.001), vec3(0.75));
          float near = exp(-vAt.y * 9.0);
          c *= (0.35 + vOpen) * near * 0.24 * uShown * (1.0 - uRoom);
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
    onlyStudio = [lines, mirrored];

    // A faint pool of light on the floor, with the bowl's soft shadow falling
    // across it away from the window, and darkest right under the foot.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({
      uniforms: { uFill: fill, uShown: shown, uRoom: inRoom, uLanding: landing },
      vertexShader: `
        varying vec2 vFloor;
        void main() {
          vFloor = vec2(position.x, -position.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uFill;
        uniform float uShown;
        uniform float uRoom;
        uniform float uLanding;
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
          light *= 1.0 - uRoom;
          // in the room the table is already lit, so only the shadow is drawn
          float dark = 1.0 - mix(0.58, 1.0, shade) * mix(0.35, 1.0, smoothstep(0.17, 0.36, r));
          float a = mix(max(light.r, max(light.g, light.b)), dark * uShown, uRoom);
          // and a ring spreads from the spot where it lands
          float ring = r - mix(0.25, 0.80, uLanding);
          float pulse = exp(-ring * ring * 2600.0) * uLanding * (1.0 - uLanding) * 3.2 * uShown;
          light += vec3(0.72, 0.95, 1.0) * pulse;
          gl_FragColor = vec4(light, max(a, pulse));
        }`,
      depthWrite: false
    }));
    blendOverPage(floor.material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -TOP / 2 - 0.001;
    floor.renderOrder = -1;
    bowlScene.add(floor);
    if (room) bowlScene.add(roomCard(room));

    if (!light) {
      const key = new THREE.DirectionalLight(KEY.color, KEY.power);
      key.position.set(...KEY.at);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: 1, far: 8 });
      key.shadow.radius = 5;
      key.shadow.normalBias = 0.012;
      key.shadow.bias = -0.0008;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap; // the soft type that widens with radius
      const rim = new THREE.DirectionalLight(RIM.color, RIM.power);
      rim.position.set(...RIM.at);
      bowlScene.add(key, rim);
    }

    layout();
    ready = true;
  }

  // The living room: a picture in a rounded card, drawn behind the bowl.
  function roomCard(picture) {
    picture.encoding = THREE.LinearEncoding; // shown as it is
    const material = new THREE.ShaderMaterial({
      uniforms: { ...card, uPicture: { value: picture }, uShown: shown, uRoom: inRoom },
      vertexShader: `
        uniform vec2 uCentre;
        uniform vec2 uHalf;
        uniform vec2 uScreen;
        varying vec2 vPx;
        void main() {
          vPx = position.xy * (uHalf + 2.0);
          gl_Position = vec4((uCentre + vPx) / uScreen * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uPicture;
        uniform vec2 uHalf;
        uniform float uShown;
        uniform float uRoom;
        varying vec2 vPx;
        void main() {
          vec2 d = abs(vPx) - uHalf + 26.0;
          float outside = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 26.0;
          float inside = 1.0 - smoothstep(-0.5, 0.5, outside);
          // the picture is square and fills the card from the bottom up, so a
          // shallow card loses some wall, never the table
          vec3 c = texture2D(uPicture, vec2(vPx.x / (2.0 * max(uHalf.x, uHalf.y)) + 0.5, (vPx.y + uHalf.y) / (2.0 * max(uHalf.x, uHalf.y)))).rgb;
          c = mix(c, vec3(0.85, 0.96, 1.0), 0.5 * smoothstep(-2.0, -1.0, outside));
          float a = inside * uShown * smoothstep(0.0, 0.7, uRoom);
          gl_FragColor = vec4(c * a, a);
        }`,
      depthTest: false, depthWrite: false
    });
    blendOverPage(material);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -2;
    hasRoom = true;
    return (roomMesh = mesh);
  }

  // Wait until the page has settled: the bowl is only seen after some scrolling.
  const image = (url) => new Promise((ok, fail) => new THREE.TextureLoader().load(url, ok, undefined, fail));
  function load() {
    Promise.all([
      fetch(`/assets/3d/bowl-hero${light ? '-small' : ''}.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }),
      image(`/assets/3d/bowl-hero-color${light ? '-small' : ''}.webp`),
      image(`/assets/3d/bowl-hero-detail${light ? '-small' : ''}.webp`),
      image(`/assets/3d/bowl-hero-room${light ? '-small' : ''}.webp`).catch(() => null) // without it the bowl stays in the dark studio
    ]).then((files) => build(...files))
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
    // fit the bowl (about 1.1 wide with room to turn) into its share of the screen
    const tan = Math.tan(THREE.MathUtils.degToRad(bowlCamera.fov / 2));
    const byWidth = 1.1 / (2 * tan * aspect * (wide ? 0.42 : 0.84));
    const byHeight = 0.86 / (2 * tan * (wide ? 0.62 : 0.36));
    place.distance = Math.max(byWidth, byHeight);
    layoutCard(wide);
    aim(ease(inRoom.value));
  }
  // The card the living room is shown in, in page pixels: beside the headline,
  // or between the menu and the headline on a phone.
  const frame = { x: 0, y: 0, w: 0, h: 0 };
  function layoutCard(wide) {
    if (wide) {
      frame.w = Math.min(width * 0.43, height * 0.72, 640);
      frame.h = Math.min(frame.w * 1.02, height * 0.64);
      frame.x = width * 0.72 - frame.w / 2;
      frame.y = height * 0.5 - frame.h / 2;
    } else {
      const top = 84;
      frame.w = Math.min(width - 48, 460);
      frame.h = Math.max(150, Math.min(frame.w, heroContent.offsetTop - top - 44));
      frame.x = (width - frame.w) / 2;
      frame.y = top;
    }
    card.uScreen.value.set(width, height);
    card.uCentre.value.set(frame.x + frame.w / 2, height - frame.y - frame.h / 2);
    card.uHalf.value.set(frame.w / 2, frame.h / 2);
    for (const side of ['x', 'y', 'w', 'h']) stage.style.setProperty('--room-' + side, frame[side] + 'px');
  }
  // Points the camera: t = 0 is the studio view, t = 1 the living room's camera.
  function aim(t) {
    const mix = (a, b) => a + (b - a) * t;
    const rad = THREE.MathUtils.degToRad;
    const picture = Math.max(frame.w, frame.h) || 1;
    const studioTall = Math.tan(rad(bowlCamera.fov / 2));
    const roomTall = Math.tan(rad(ROOM.view / 2)) * height / picture;
    const tall = studioTall * Math.pow(roomTall / studioTall, t);
    const far = place.distance * Math.pow(ROOM.distance / place.distance, t);
    const x = mix(place.x, (frame.x + frame.w / 2) / width * 2 - 1);
    const y = mix(place.y, 1 - (frame.y + frame.h - picture / 2) / height * 2);
    const above = rad(mix(24, ROOM.above));
    const { near, far: end } = bowlCamera;
    bowlCamera.projectionMatrix.makePerspective(-tall * near * width / height, tall * near * width / height, tall * near, -tall * near, near, end);
    // shift the picture rather than the bowl, so it is not skewed at the side
    bowlCamera.projectionMatrix.elements[8] = -x;
    bowlCamera.projectionMatrix.elements[9] = -y;
    bowlCamera.projectionMatrixInverse.copy(bowlCamera.projectionMatrix).invert();
    bowlCamera.position.set(0, Math.sin(above) * far, Math.cos(above) * far);
    bowlCamera.rotation.set(-rad(mix(24, ROOM.down)), 0, 0);
  }
  layout();
  window.addEventListener('resize', layout);
  if (document.fonts) document.fonts.ready.then(layout); // the headline's height sets the card's

  // --- drag to turn, once it is finished ---
  const spin = { angle: 0, speed: 0, id: null, x: 0 };
  let finished = false;
  function overBowl(e) {
    const r = canvas.getBoundingClientRect();
    if (inRoom.value > 0) {
      const px = e.clientX - r.left - frame.x;
      const py = e.clientY - r.top - frame.y;
      return px > 0 && px < frame.w && py > 0 && py < frame.h;
    }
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
    inRoom.value = 0.01; // so the room's picture is loaded too
    renderer.render(bowlScene, bowlCamera);
    inRoom.value = 0;
    renderer.setViewport(whole);
  }
  window.AuraHeroProduct = function (dt, visible, seconds) {
    if (ready && !prepared && visible === 0) return prepare();
    // a bowl that arrives late (slow connection) still starts from the beginning
    if (!ready || visible === 0) { clock = 0; started = ready ? 0 : seconds; }
    else clock = Math.min(LENGTH, seconds - started);
    shown.value = visible;
    // into the living room, a moment after it is finished (never mid-drag)
    const before = inRoom.value;
    if (clock < LENGTH) inRoom.value = landing.value = 0;
    else if (hasRoom && seconds - started > ROOM_AT && (before > 0 || spin.id === null)) {
      inRoom.value = Math.min(1, before + dt / ROOM_MOVE);
      if (inRoom.value > 0.8) landing.value = Math.min(1, landing.value + dt / 1.1);
    }
    if (inRoom.value !== before) aim(ease(inRoom.value));
    if (roomMesh) roomMesh.visible = inRoom.value > 0;
    for (const part of onlyStudio) part.visible = inRoom.value < 1;
    stage.classList.toggle('in-room', inRoom.value > 0.75 && visible > 0.5);
    if (light && ready) solid.visible = visible < 1; // only a fading bowl needs it
    if (caption && caption.style.opacity !== String(visible)) caption.style.opacity = visible;
    const mesh = phase(clock, MESH);
    const coat = phase(clock, GLAZE);
    const done = clock >= LENGTH;
    if (done !== finished) {
      finished = done;
      // horizontal drags turn the bowl, vertical ones still scroll the page
      canvas.style.touchAction = done ? 'pan-y pinch-zoom' : '';
    }
    const next = mesh <= 0 || visible < 1 ? '' : coat <= 0 ? 'mesh' : coat < 1 ? 'glaze' : inRoom.value > 0 ? 'room' : 'done';
    if (caption && next !== label) {
      label = next;
      caption.dataset.phase = next;
    }
    if (mesh <= 0) {
      spin.angle = spin.speed = 0; // starts from its best side every time
      return;
    }

    if (done && spin.id === null) {
      spin.angle += (spin.speed + 0.22 * (1 - inRoom.value)) * dt; // in a room, things stay where they are put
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
