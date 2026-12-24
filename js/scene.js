const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Coarse low-end-device heuristic (narrow viewport or a low logical core
// count). The low tier gets fewer segments, no refraction pass (the water is
// simply see-through instead), one inner-light layer and a lower pixel ratio.
const isLowEndDevice = window.innerWidth < 760
  || (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4);
// 48x36 is the lowest resolution with a clean silhouette. Surface normals are
// computed per pixel, so segment count only affects that outline.
const SMOOTH_SHELL_SEGMENTS = isLowEndDevice ? [48, 36] : [64, 48];
const USE_REFRACTION = !isLowEndDevice;

// --- Aura 3D object ---
const canvas = document.getElementById('aura-canvas');
const heroStage = document.getElementById('hero-stage');
// The stage's own height, not the window's: a phone's window changes height
// every time its address bar slides away, and rebuilding the canvas in the
// middle of a scroll is a visible stutter.
let width = window.innerWidth, height = heroStage.clientHeight;

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
let pixelRatio = Math.min(window.devicePixelRatio, isLowEndDevice ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(width, height);
renderer.autoClear = false;

// bgScene holds whatever sits behind the water (grid, bubbles) so it can be
// rendered on its own into a texture for the orb to refract.
const bgScene = new THREE.Scene();
bgScene.fog = new THREE.Fog(0x000000, 4, 16);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 100);

// The orb's world size and camera distance are fixed, so it always subtends
// the same angle vertically. On a narrow/tall aspect ratio that same fixed
// vertical FOV maps to a much narrower horizontal FOV, so the (unchanged)
// orb crops against the screen edges. Widening only the FOV as the aspect
// ratio narrows gives it more horizontal room without touching camera
// distance, so the orb keeps the same close, dramatic scale as desktop
// (and the scroll fly-through, which is tuned against this same fixed
// distance, isn't thrown off) -- it just stops overflowing the edges.
const BASE_FOV = 45, BASE_DIST = 9.5;
const WIDE_REF_ASPECT = 1.3, NARROW_REF_ASPECT = 0.45;
function applyResponsiveCamera() {
  const aspect = width / height;
  const t = Math.min(1, Math.max(0, (WIDE_REF_ASPECT - aspect) / (WIDE_REF_ASPECT - NARROW_REF_ASPECT)));
  camera.fov = BASE_FOV + t * 13;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
applyResponsiveCamera();
camera.position.set(0, 0, BASE_DIST);

renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const grid = new THREE.GridHelper(80, 64, 0x1F8FE8, 0x0c2733);
grid.position.y = -2.0;
grid.material.transparent = true;
grid.material.opacity = 0.45;
// Distant lines fade to transparent. Fading them to the fog's black, as fog
// does by default, would draw dark lines across the page background.
grid.material.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>',
    'gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, fogDepth);');
};
bgScene.add(grid);
camera.lookAt(0, -0.9, 0);

// --- the orb's size and the stretch field ---
const ORB_RADIUS = 2.02;
// xyz = direction of the pull (world space), w = how far, in world units.
// Negative is the squash side of the wobble. Zero leaves everything as it was.
const stretchUniform = { value: new THREE.Vector4(1, 0, 0, 0) };
// How much the drop narrows as it lengthens. 0.6 keeps its volume steady.
const STRETCH_SQUEEZE = 0.6;
// One deformation of space, shared by every layer of the orb (water, wire,
// glow, motes) so none of them is left behind as a round shape. The side facing
// the pull moves the full distance and the far side stays put. It cannot fold:
// at the 30% limit the mapping stays well away from collapsing anywhere.
const stretchGLSL = `
  uniform vec4 uStretch;

  vec3 stretchPoint(vec3 x) {
    float a = uStretch.w;
    if (abs(a) < 0.00001) return x;
    vec3 e = uStretch.xyz;
    float r = length(x) + 0.00001;
    float along = dot(x, e);
    // fades out beyond the glow, and toward the centre
    float near = 1.0 - smoothstep(${(ORB_RADIUS * 1.3).toFixed(3)}, ${(ORB_RADIUS * 2.6).toFixed(3)}, r);
    float w = pow(smoothstep(-0.4, 1.0, along / r), 1.6) * near
      * smoothstep(${(ORB_RADIUS * 0.3).toFixed(3)}, ${(ORB_RADIUS * 0.95).toFixed(3)}, r);
    float squeeze = mix(1.0, inversesqrt(1.0 + ${STRETCH_SQUEEZE.toFixed(2)} * a / ${ORB_RADIUS.toFixed(3)}), near);
    return e * along + (x - e * along) * squeeze + e * (a * w);
  }

  // normal of a surface after stretching: the cofactor matrix of the mapping
  vec3 stretchNormal(vec3 x, vec3 n) {
    if (abs(uStretch.w) < 0.00001) return n;
    vec3 f = stretchPoint(x);
    vec3 cx = stretchPoint(x + vec3(0.01, 0.0, 0.0)) - f;
    vec3 cy = stretchPoint(x + vec3(0.0, 0.01, 0.0)) - f;
    vec3 cz = stretchPoint(x + vec3(0.0, 0.0, 0.01)) - f;
    return normalize(n.x * cross(cy, cz) + n.y * cross(cz, cx) + n.z * cross(cx, cy));
  }
`;

// --- bubbles / suspended particles ---
const particleCount = 340;
const particlePos = new Float32Array(particleCount * 3);
const particleSeed = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const r = 3 + Math.random() * 10;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos((Math.random() * 2) - 1);
  particlePos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  particlePos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
  particlePos[i * 3 + 2] = r * Math.cos(phi);
  particleSeed[i * 3] = Math.random();                    // rise speed
  particleSeed[i * 3 + 1] = Math.random();                // sway phase
  particleSeed[i * 3 + 2] = Math.pow(Math.random(), 3);   // size, mostly small
}
const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(particleSeed, 3));
const particleMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uStretch: stretchUniform },
  vertexShader: `
    attribute vec3 aSeed;
    uniform float uTime;
    uniform float uScale;
    varying float vFade;
    ${stretchGLSL}
    void main() {
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.06 + 0.14 * aSeed.x) + 8.0, 16.0) - 8.0;
      p.x += sin(uTime * 0.35 + aSeed.y * 6.283) * 0.14;
      p.z += cos(uTime * 0.28 + aSeed.y * 11.0) * 0.14;
      p = stretchPoint(p);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vFade = 1.0 - smoothstep(6.0, 8.0, abs(p.y));
      gl_PointSize = min((0.016 + 0.028 * aSeed.z) * uScale / -mv.z, 0.006 * uScale);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vFade;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float mote = 1.0 - smoothstep(0.1, 1.0, r);
      gl_FragColor = vec4(0.62, 0.85, 0.90, mote * 0.2 * vFade);
    }
  `,
  transparent: true,
  depthWrite: false
});
const particles = new THREE.Points(particleGeo, particleMat);
particles.frustumCulled = false;
bgScene.add(particles);

// --- the water orb ---
const MAX_RIPPLES = isLowEndDevice ? 3 : 4;
const RIPPLE_LIFETIME = 1.5; // seconds
// Gentle: well under what hovering over the orb used to produce (0.55).
const RIPPLE_STRENGTH = 0.35;
const RIPPLE_PEAK = 0.023 * RIPPLE_STRENGTH; // height, as a fraction of radius

const bufferSize = new THREE.Vector2();
const refractionTarget = USE_REFRACTION
  ? new THREE.WebGLRenderTarget(width, height, { depthBuffer: true, stencilBuffer: false })
  : null;
// Same output encoding as the screen, so the refracted grid matches the real one.
if (refractionTarget) refractionTarget.texture.encoding = THREE.sRGBEncoding;

const waterUniforms = {
  uTime: { value: 0 },
  uRippleTime: { value: 0 },
  uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 1, -100)) },
  uBackground: { value: refractionTarget ? refractionTarget.texture : null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uLens: { value: new THREE.Vector2(0, 0) },
  uImmersion: { value: 0 },
  uDim: { value: prefersReducedMotion ? 0.5 : 1 },
  uStretch: stretchUniform
};

// Shared height field: a few long, slow waves plus any pointer ripples, with
// the exact gradient so normals never need finite differences or textures.
const surfaceGLSL = `
  uniform float uTime;
  uniform float uRippleTime;
  uniform vec4 uRipples[${MAX_RIPPLES}];

  float wave(vec3 n, vec3 k, float speed, float amp, inout vec3 grad) {
    float p = dot(n, k) + uTime * speed;
    grad += amp * cos(p) * k;
    return amp * sin(p);
  }

  float rippleHeight; // click ripples alone, for the light on their crests
  float surfaceHeight(vec3 n, out vec3 grad) {
    grad = vec3(0.0);
    rippleHeight = 0.0;
    float h = 0.0;
    h += wave(n, vec3(2.1, 1.3, 0.4), 0.70, 0.0065, grad);
    h += wave(n, vec3(-0.7, 2.4, 1.6), -0.55, 0.0050, grad);
    h += wave(n, vec3(1.2, -0.9, 2.9), 0.86, 0.0040, grad);
    float envSum = 0.0;
    vec3 rippleGrad = vec3(0.0);
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      float age = uRippleTime - uRipples[i].w;
      if (age >= 0.0 && age < ${RIPPLE_LIFETIME.toFixed(1)}) {
        vec3 d = n - uRipples[i].xyz;
        float r = length(d) + 0.0001;
        float x = r - age * 1.5;
        float fade = 1.0 - age / ${RIPPLE_LIFETIME.toFixed(1)};
        // eases in over the first instants so nothing pops into place
        float env = exp(-x * x * 9.0) * fade * fade * smoothstep(0.0, 0.18, age) * ${RIPPLE_PEAK.toFixed(5)};
        envSum += env;
        rippleHeight += env * cos(x * 14.0);
        rippleGrad -= env * sin(x * 14.0) * 14.0 * (d / r);
      }
    }
    // where ripples overlap, together they stay as gentle as one
    float overlap = max(1.0, envSum / ${RIPPLE_PEAK.toFixed(5)});
    rippleHeight /= overlap;
    h += rippleHeight;
    grad += rippleGrad / overlap;
    return h;
  }
`;

const waterVertexShader = `
  ${surfaceGLSL}
  ${stretchGLSL}
  varying vec3 vDir;
  varying vec3 vWorld;
  varying vec3 vWorld0;
  varying mat3 vRotation;
  void main() {
    vec3 n = normalize(position);
    vec3 grad;
    float h = surfaceHeight(n, grad);
    vec4 world = modelMatrix * vec4(position * (1.0 + h), 1.0);
    vWorld0 = world.xyz; // before stretching: where the water's own pattern lives
    world.xyz = stretchPoint(world.xyz);
    vDir = n;
    vWorld = world.xyz;
    vRotation = mat3(modelMatrix);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const waterCommonGLSL = `
  #include <common>
  #include <dithering_pars_fragment>
  ${surfaceGLSL}
  ${stretchGLSL}
  uniform float uImmersion;
  uniform float uDim;
  uniform vec2 uResolution;
  varying vec3 vDir;
  varying vec3 vWorld0;
  varying mat3 vRotation;

  const vec3 VOID_COLOR = vec3(0.020, 0.024, 0.039);
  const vec3 ICE = vec3(0.620, 0.847, 0.902);
  const vec3 ICE_DEEP = vec3(0.435, 0.749, 0.847);

  // slow swirl about the view axis, wound tighter toward the middle
  vec3 twist(vec3 p, float t) {
    float a = t * 0.09 + (2.0 - min(length(p.xy), 2.0)) * 0.95;
    p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
    return p;
  }

  // folding web of light, like the pattern on the floor of a pool
  float caustic(vec3 p, float t) {
    vec3 q = p * 2.5;
    q += 0.8 * sin(q.yzx * 0.9 + t * 0.29);
    q += 0.4 * sin(q.zxy * 1.9 - t * 0.21);
    float web = sin(q.x) + sin(q.y) + sin(q.z);
    return pow(max(0.0, 1.0 - abs(web) * 0.66), 4.0);
  }
`;

const waterFrontShader = `
  ${USE_REFRACTION ? '#define REFRACTION' : ''}
  ${waterCommonGLSL}
  #ifdef REFRACTION
  uniform sampler2D uBackground;
  uniform vec2 uLens;

  // The page background is CSS, so it is not in the refraction texture. This
  // is a close match of it (see body::before), for the drop to bend.
  vec3 pageColor(vec2 uv) {
    float x = clamp(uv.x, 0.0, 1.0);
    vec3 c = mix(vec3(0.058, 0.115, 0.147), vec3(0.020, 0.032, 0.048), smoothstep(0.2, 0.9, x));
    float d = (x - mix(0.26, 0.15, clamp(uv.y, 0.0, 1.0))) / 0.13;
    return c + vec3(0.045, 0.080, 0.095) * exp(-d * d);
  }
  #endif

  // soft rounded shape on the reflected sky, like a window in a dark room
  float windowShape(vec3 r, vec3 c, vec2 halfSize, float corner, float soft) {
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), c));
    vec3 v = cross(c, u);
    vec2 d = abs(vec2(dot(r, u), dot(r, v))) - halfSize + corner;
    float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
    return (1.0 - smoothstep(-soft, soft, sd)) * step(0.0, dot(r, c));
  }

  void main() {
    vec3 n = normalize(vDir);
    vec3 grad;
    surfaceHeight(n, grad);
    // finer capillary detail, normals only
    wave(n, vec3(5.3, -3.1, 4.2), 1.10, 0.0016, grad);
    wave(n, vec3(-4.4, 5.8, -2.6), -0.90, 0.0013, grad);
    #ifdef REFRACTION
    wave(n, vec3(3.0, 4.1, -7.2), 1.35, 0.0008, grad);
    #endif
    vec3 nObj = normalize(n - (grad - n * dot(grad, n)));
    vec3 N = stretchNormal(vWorld0, normalize(vRotation * nObj));
    vec3 V = normalize(cameraPosition - stretchPoint(vWorld0));
    vec3 Nv = mat3(viewMatrix) * N;
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float edge = 1.0 - ndv;
    float fresnel = 0.02 + 0.98 * pow(edge, 4.0);
    float outside = 1.0 - uImmersion;

    // inner depth: swirling light sampled at two depths along the bent ray
    vec3 R = refract(-V, N, 0.75);
    float chord = max(0.0, -2.0 * dot(vWorld0, R));
    vec3 shallow = twist(vWorld0 + R * chord * 0.30, uTime);
    float inner = caustic(shallow, uTime) * 0.8;
    #ifdef REFRACTION
    inner += caustic(twist(vWorld0 + R * chord * 0.72, -uTime * 0.7) + 3.1, uTime * 0.8) * 0.5;
    #endif
    vec3 mid = twist(vWorld0 + R * chord * 0.5, uTime * 0.8);
    float swirl = 0.5 + 0.5 * sin(mid.x * 1.5 + mid.y * 1.1 + 1.8 * sin(mid.y * 1.3 + uTime * 0.2) + uTime * 0.16);

    // reflection of a procedural room: dark gradient, a window, two strips
    vec3 rv = mat3(viewMatrix) * reflect(-V, N);
    float a = sin(uTime * 0.13) * 0.26;
    float b = sin(uTime * 0.091 + 1.7) * 0.13;
    rv.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * rv.xz;
    rv.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * rv.yz;
    vec3 room = mix(VOID_COLOR, vec3(0.13, 0.27, 0.34), smoothstep(-0.5, 0.95, rv.y));
    room += ICE_DEEP * 0.28 * exp(-pow((rv.y + 0.55) * 9.0, 2.0));

    vec3 winDir = normalize(vec3(-0.62, 0.60, 0.52));
    float windowLight = windowShape(rv, winDir, vec2(0.21, 0.17), 0.125, 0.082);
    // brighter at the top, as daylight through a window is
    windowLight *= 0.6 + 0.4 * smoothstep(-0.2, 0.2, dot(rv, cross(winDir, normalize(cross(vec3(0.0, 1.0, 0.0), winDir)))));
    float dotAlign = max(dot(rv, normalize(vec3(-0.34, 0.30, 0.89))), 0.0);
    float dotLight = smoothstep(0.99935, 0.99975, dotAlign) + 0.18 * pow(dotAlign, 1400.0);
    float strip = windowShape(rv, normalize(vec3(0.86, 0.10, 0.50)), vec2(0.030, 0.40), 0.030, 0.075);
    float glow = pow(max(dot(rv, winDir), 0.0), 24.0);

    // transmitted light
    #ifdef REFRACTION
    // sampling outward from the centre wraps the grid around the drop
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 bend = Nv.xy * uLens * (0.30 + 0.62 * edge * edge) * outside;
    // a second, slightly wider sample gives a cool-toned fringe at the edge.
    // Both weights stay in the ice-blue family, so no stray reds or greens.
    float split = 0.008 + 0.075 * edge * edge;
    vec3 behind = (texture2D(uBackground, uv + bend).rgb * vec3(0.66, 0.58, 0.42)
      + texture2D(uBackground, uv + bend * (1.0 + split)).rgb * vec3(0.34, 0.42, 0.58)) * 0.35;
    behind += max(pageColor(uv + bend) - VOID_COLOR, 0.0) * 0.85;
    #else
    vec3 behind = vec3(0.0);
    #endif

    // clear in the middle, tinted toward the edge
    vec3 body = mix(VOID_COLOR, vec3(0.030, 0.105, 0.140), 0.25 + 0.75 * smoothstep(0.05, 0.85, edge));
    // soft gradient that shifts with the bent ray, so it reads as a volume
    body += vec3(0.014, 0.052, 0.068) * smoothstep(0.35, -0.9, R.y + Nv.y * 0.4) * swirl;

    vec3 col = body + behind * (1.0 - fresnel);
    float depthMask = 1.0 - 0.55 * smoothstep(0.5, 0.95, edge);
    col += (ICE_DEEP * inner * 0.34 + ICE_DEEP * swirl * swirl * 0.06) * depthMask * (1.0 - 0.5 * uImmersion);
    // a drop focuses the window's light into a crescent on the opposite side
    float crescent = pow(max(dot(normalize(Nv.xy + 0.0001), normalize(vec2(0.55, -0.83))), 0.0), 5.0)
      * smoothstep(0.18, 0.55, edge) * (1.0 - smoothstep(0.62, 0.95, edge));
    col += ICE * crescent * 0.30 * outside;
    col += room * fresnel * 0.9;
    vec3 daylight = mix(ICE, vec3(0.92, 0.97, 1.0), 0.75);
    col += daylight * (windowLight * 0.56 + dotLight * 0.9) * outside;
    col += ICE * (glow * 0.07 + strip * 0.20) * outside;

    // bright rim, split very slightly into cool tones
    vec3 rim = vec3(pow(edge, 3.7), pow(edge, 3.2), pow(edge, 2.8));
    col += rim * ICE * 0.92 * outside;

    col += ICE * max(rippleHeight, 0.0) * 5.0 * outside;

    col = mix(col, VOID_COLOR + (col - VOID_COLOR) * 0.45, uImmersion);
    col *= uDim;

    // Colour is premultiplied. As the camera reaches the surface the water
    // dissolves, leaving its light over the page background.
    #ifdef REFRACTION
    float alpha = 1.0;
    #else
    // no refraction pass: see-through, so the real grid and page show through
    // the clear middle while highlights stay bright
    float alpha = clamp(0.28 + 0.34 * edge + 0.6 * fresnel, 0.0, 0.96);
    #endif
    float dissolve = smoothstep(0.35, 1.0, uImmersion);
    col = mix(col, max(col - VOID_COLOR, 0.0), dissolve);
    gl_FragColor = vec4(col, mix(alpha, max(col.r, max(col.g, col.b)), dissolve));
    #include <dithering_fragment>
  }
`;

// Inside the drop, once the camera has flown through the surface. Only the
// moving light is drawn: the dark teal field and soft band behind it are the
// page background itself, so this view and the rest of the page are one.
const waterInnerShader = `
  ${waterCommonGLSL}
  void main() {
    vec2 screen = gl_FragCoord.xy / uResolution - 0.5;
    screen.x *= uResolution.x / uResolution.y;
    float rim = smoothstep(0.12, 0.95, length(screen));
    float c = caustic(twist(normalize(vDir) * 1.35, uTime * 0.5), uTime * 0.7);
    float up = smoothstep(0.0, 0.55, screen.y);
    vec3 col = ICE_DEEP * c * (0.025 + 0.15 * rim);
    col += vec3(0.020, 0.060, 0.078) * up * (0.6 + 0.4 * sin(screen.x * 11.0 + uTime * 0.3 + screen.y * 3.0)) * 0.5;
    col *= uDim;
    gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
    #include <dithering_fragment>
  }
`;

const waterGeometry = new THREE.SphereGeometry(ORB_RADIUS, ...SMOOTH_SHELL_SEGMENTS);
const waterMaterial = new THREE.ShaderMaterial({
  uniforms: waterUniforms,
  vertexShader: waterVertexShader,
  fragmentShader: waterFrontShader,
  side: THREE.FrontSide,
  dithering: true
});
// premultiplied alpha, so the page background can show through
function blendOverPage(material) {
  material.transparent = true;
  material.blending = THREE.CustomBlending;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
}
blendOverPage(waterMaterial);
if (!USE_REFRACTION) waterMaterial.depthWrite = false;
const water = new THREE.Mesh(waterGeometry, waterMaterial);
water.renderOrder = 1;
water.frustumCulled = false;
scene.add(water);

const innerMaterial = new THREE.ShaderMaterial({
  uniforms: waterUniforms,
  vertexShader: waterVertexShader,
  fragmentShader: waterInnerShader,
  side: THREE.BackSide,
  dithering: true
});
blendOverPage(innerMaterial);
innerMaterial.depthWrite = false;
const innerWater = new THREE.Mesh(waterGeometry, innerMaterial);
innerWater.frustumCulled = false;
innerWater.visible = false;

// Low tier: this light fills the whole screen but is very soft, so it is drawn
// at a quarter of the size and spread back over the page.
const INNER_SCALE = 0.25;
const innerScene = isLowEndDevice ? new THREE.Scene() : null;
const innerTarget = innerScene ? new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false }) : null;
(innerScene || scene).add(innerWater);

// Draws one shader over the whole canvas (or the bottom part of it).
const flatCamera = new THREE.Camera();
function screenLayer(fragmentShader, uniforms, top = 1) {
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vScreen;
      void main() {
        vScreen = vec2(uv.x, uv.y * ${top.toFixed(3)});
        gl_Position = vec4(vScreen * 2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader, depthTest: false, depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  const layer = new THREE.Scene();
  layer.add(mesh);
  return { layer, material };
}
const innerSpread = innerScene && screenLayer(`
  uniform sampler2D uLight;
  varying vec2 vScreen;
  void main() {
    vec4 c = texture2D(uLight, vScreen);
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - 0.5) / 255.0 * step(0.002, c.a);
    gl_FragColor = max(c, 0.0);
  }`, { uLight: { value: innerTarget.texture } });
if (innerSpread) blendOverPage(innerSpread.material);

// The picture dissolves into the page at the bottom, so the hero leaves no edge
// behind as it scrolls away. Done here because a CSS mask on a moving canvas
// makes phones composite the whole screen an extra time every frame.
const bottomFade = screenLayer(`
  varying vec2 vScreen;
  void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(vScreen.y / 0.16, 0.0, 1.0)); }`, {}, 0.16);
Object.assign(bottomFade.material, {
  transparent: true, blending: THREE.CustomBlending,
  blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor
});

// The wireframe stays as a faint trace of the brand signature, riding the
// same height field as the water so the two never separate.
const WIREFRAME_OPACITY = 0.016;
const wireGeometry = new THREE.IcosahedronGeometry(2.05, 5);
const wireMaterial = new THREE.ShaderMaterial({
  uniforms: Object.assign({ uOpacity: { value: WIREFRAME_OPACITY } }, waterUniforms),
  vertexShader: waterVertexShader,
  fragmentShader: `
    uniform float uOpacity;
    varying vec3 vDir;
    varying vec3 vWorld;
    varying mat3 vRotation;
    void main() {
      if (dot(vRotation * vDir, cameraPosition - vWorld) < 0.0) discard;
      gl_FragColor = vec4(0.620, 0.847, 0.902, uOpacity);
    }
  `,
  wireframe: true,
  transparent: true,
  depthWrite: false
});
const wire = new THREE.Mesh(wireGeometry, wireMaterial);
wire.renderOrder = 2;
wire.frustumCulled = false;
scene.add(wire);

// soft halo just outside the silhouette
const HALO_RADIUS = ORB_RADIUS * 1.16;
const haloMaterial = new THREE.ShaderMaterial({
  uniforms: { uImmersion: waterUniforms.uImmersion, uDim: waterUniforms.uDim, uStretch: stretchUniform },
  vertexShader: `
    ${stretchGLSL}
    varying vec3 vWorld;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      world.xyz = stretchPoint(world.xyz);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    #include <common>
    #include <dithering_pars_fragment>
    uniform float uImmersion;
    uniform float uDim;
    ${stretchGLSL}
    varying vec3 vWorld;
    void main() {
      // distance from the orb's centre to this pixel's view ray
      vec3 view = normalize(vWorld - cameraPosition);
      vec3 closest = cameraPosition - view * dot(cameraPosition, view);
      // While stretched, undo the stretch for that point first, so the glow
      // hugs the stretched outline. A few rounds are enough to converge.
      vec3 q = closest;
      for (int i = 0; i < 4; i++) q -= stretchPoint(q) - closest;
      float d = length(q);
      float falloff = 1.0 - smoothstep(${ORB_RADIUS.toFixed(2)}, ${HALO_RADIUS.toFixed(3)}, d);
      // while stretched the glow tucks a little under the edge, so the wobble
      // can't open a dark line between the two (the water hides the overlap)
      float tuck = 0.1 * smoothstep(0.0, 0.03, abs(uStretch.w));
      float a = pow(falloff, 2.4) * smoothstep(${(ORB_RADIUS - 0.04).toFixed(2)} - tuck, ${ORB_RADIUS.toFixed(2)} - tuck, d);
      gl_FragColor = vec4(0.435, 0.749, 0.847, a * 0.30 * (1.0 - uImmersion) * uDim);
      #include <dithering_fragment>
    }
  `,
  side: THREE.BackSide,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  dithering: true
});
const halo = new THREE.Mesh(new THREE.SphereGeometry(HALO_RADIUS, ...SMOOTH_SHELL_SEGMENTS), haloMaterial);
halo.renderOrder = 3;
scene.add(halo);

function syncBufferSizes() {
  renderer.getDrawingBufferSize(bufferSize);
  waterUniforms.uResolution.value.copy(bufferSize);
  particleMat.uniforms.uScale.value = bufferSize.y / 2;
  if (refractionTarget) refractionTarget.setSize(width, height);
  if (innerTarget) innerTarget.setSize(Math.ceil(bufferSize.x * INNER_SCALE), Math.ceil(bufferSize.y * INNER_SCALE));
}
syncBufferSizes();

// --- click / tap ripple ---
// A click or tap makes one soft ripple (press and hold is further down).
// Hover does nothing. Origins are stored as unit directions in the orb's local
// space, so a ripple stays on the spot it started from while the orb turns.
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let currentT = 0;

// Where on the orb a screen point lands, or null if it misses the orb's
// on-screen outline (or the camera has already flown inside).
function orbPointAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const { origin, direction } = raycaster.ray;
  if (origin.length() <= ORB_RADIUS) return null;
  const along = -origin.dot(direction);
  if (along <= 0) return null;
  const miss = origin.clone().addScaledVector(direction, along).length();
  if (miss > ORB_RADIUS) return null;
  return origin.clone().addScaledVector(direction, along - Math.sqrt(ORB_RADIUS * ORB_RADIUS - miss * miss));
}

function addRippleAt(worldPoint) {
  // Only a finished ripple's slot is reused. Cutting a live one short would
  // make the surface jump, so a burst of clicks beyond the limit is ignored.
  const ripples = waterUniforms.uRipples.value;
  const slot = ripples.findIndex(r => currentT - r.w >= RIPPLE_LIFETIME);
  if (slot === -1) return;
  water.updateMatrixWorld();
  const local = water.worldToLocal(worldPoint.clone()).normalize();
  ripples[slot].set(local.x, local.y, local.z, currentT);
}

// `click`, not `pointerdown`: a finger that starts a scroll on the orb is not
// a tap. No cursor or hover styling is added anywhere.
canvas.addEventListener('click', (e) => {
  if (prefersReducedMotion) return;
  // the click that ends a press and hold has already had its ripple
  if (stretch.swallowClick) { stretch.swallowClick = false; return; }
  const point = orbPointAt(e.clientX, e.clientY);
  if (point) addRippleAt(point);
});
// a quick second click, or a drag while holding, shouldn't highlight page text
canvas.addEventListener('mousedown', (e) => {
  if (e.detail > 1 || (stretchEnabled && e.button === 0 && orbPointAt(e.clientX, e.clientY))) e.preventDefault();
});

// --- press and hold: stretch the drop (mouse and trackpad only) ---
const STRETCH_HOLD_MS = 180;
const STRETCH_MAX = 0.30 * ORB_RADIUS;   // never further than this
const STRETCH_KNEE = 0.18 * ORB_RADIUS;  // resistance builds from here
const STRETCH_GAIN = 0.65;               // below 1, so the water feels weighty
const STRETCH_FOLLOW = 0.06;             // seconds of smoothing while held
const SPRING_OMEGA = 12.5;               // with the damping below: settles in
const SPRING_ZETA = 0.43;                // about 0.8s, two small overshoots

const stretch = {
  phase: 'idle',               // 'idle' | 'held' | 'spring'
  pull: new THREE.Vector3(),   // smoothed pull while held
  dir: new THREE.Vector3(1, 0, 0),
  amount: 0,
  velocity: 0,
  grab: new THREE.Vector3(),   // where on the orb the press landed
  pointer: { x: 0, y: 0 },
  pointerId: null,
  holdTimer: 0,
  swallowClick: false
};
const stretchTarget = new THREE.Vector3();
const viewDirection = new THREE.Vector3();
const dragPlane = new THREE.Plane();

// Resistance: follows the drag at first, then eases toward the limit.
function resist(length) {
  if (length <= STRETCH_KNEE) return length;
  const room = STRETCH_MAX - STRETCH_KNEE;
  return STRETCH_KNEE + room * (1 - Math.exp(-(length - STRETCH_KNEE) / room));
}

// The point on the orb nearest the pointer, even when the pointer is off it.
function nearestOrbPoint(clientX, clientY) {
  const hit = orbPointAt(clientX, clientY);
  if (hit) return hit;
  const { origin, direction } = raycaster.ray;
  if (origin.length() <= ORB_RADIUS) return null;
  const closest = origin.clone().addScaledVector(direction, Math.max(0, -origin.dot(direction)));
  return closest.setLength(ORB_RADIUS);
}

function updateStretch(dt) {
  if (stretch.phase === 'idle') return;
  if (stretch.phase === 'held') {
    // drag distance, measured in the plane facing the camera
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((stretch.pointer.x - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((stretch.pointer.y - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    camera.getWorldDirection(viewDirection);
    dragPlane.setFromNormalAndCoplanarPoint(viewDirection, stretch.grab);
    if (raycaster.ray.intersectPlane(dragPlane, stretchTarget)) {
      stretchTarget.sub(stretch.grab);
      stretchTarget.setLength(resist(stretchTarget.length() * STRETCH_GAIN));
      stretch.pull.lerp(stretchTarget, 1 - Math.exp(-dt / STRETCH_FOLLOW));
    }
    const before = stretch.amount;
    stretch.amount = stretch.pull.length();
    if (stretch.amount > 1e-5) stretch.dir.copy(stretch.pull).divideScalar(stretch.amount);
    stretch.velocity = dt > 0 ? (stretch.amount - before) / dt : 0;
  } else {
    // damped spring back to round, in small steps so a slow frame stays stable
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      stretch.velocity -= (SPRING_OMEGA * SPRING_OMEGA * stretch.amount
        + 2 * SPRING_ZETA * SPRING_OMEGA * stretch.velocity) * h;
      stretch.amount += stretch.velocity * h;
    }
    stretch.amount = THREE.MathUtils.clamp(stretch.amount, -STRETCH_MAX, STRETCH_MAX);
    if (Math.abs(stretch.amount) < 0.002 && Math.abs(stretch.velocity) < 0.02) {
      stretch.amount = 0;
      stretch.velocity = 0;
      stretch.phase = 'idle';
    }
  }
  stretchUniform.value.set(stretch.dir.x, stretch.dir.y, stretch.dir.z, stretch.amount);
}

function beginStretch() {
  stretch.holdTimer = 0;
  stretch.phase = 'held';
  // carries on from any wobble still running, so nothing jumps
  stretch.pull.copy(stretch.dir).multiplyScalar(stretch.amount);
  stretch.swallowClick = true;
}

// Ends the press. Before the hold time this is just a click, and the click
// handler above ripples. After it, the drop springs back and ripples from the
// point it was let go at.
function releaseStretch() {
  if (stretch.pointerId === null) return;
  const id = stretch.pointerId;
  stretch.pointerId = null;
  clearTimeout(stretch.holdTimer);
  STRETCH_EVENTS.forEach(([type, handler]) => canvas.removeEventListener(type, handler));
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  if (stretch.phase === 'held') {
    stretch.phase = 'spring';
    const point = nearestOrbPoint(stretch.pointer.x, stretch.pointer.y);
    if (point) addRippleAt(point);
    // if no click follows this release, don't swallow a later one
    setTimeout(() => { stretch.swallowClick = false; }, 0);
  }
}

function resetStretch() {
  releaseStretch();
  stretch.phase = 'idle';
  stretch.amount = 0;
  stretch.velocity = 0;
  stretchUniform.value.w = 0;
}

function onStretchMove(e) {
  if (e.pointerId !== stretch.pointerId) return;
  // leaving the window lets go (the last position inside is kept)
  if (e.clientX < 0 || e.clientY < 0 || e.clientX > window.innerWidth || e.clientY > window.innerHeight) {
    releaseStretch();
    return;
  }
  stretch.pointer.x = e.clientX;
  stretch.pointer.y = e.clientY;
}
function onStretchEnd(e) {
  if (e.pointerId === stretch.pointerId) releaseStretch();
}
const STRETCH_EVENTS = [
  ['pointermove', onStretchMove],
  ['pointerup', onStretchEnd],
  ['pointercancel', onStretchEnd],
  ['lostpointercapture', onStretchEnd]
];

// Only presses on the orb itself count. Move and release are listened for
// only while the button is down, so hovering still does nothing.
function onStretchDown(e) {
  stretch.swallowClick = false;
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  const point = orbPointAt(e.clientX, e.clientY);
  if (!point) return;
  releaseStretch();
  stretch.grab.copy(point);
  stretch.pointer.x = e.clientX;
  stretch.pointer.y = e.clientY;
  stretch.pointerId = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  STRETCH_EVENTS.forEach(([type, handler]) => canvas.addEventListener(type, handler));
  stretch.holdTimer = setTimeout(beginStretch, STRETCH_HOLD_MS);
}

// Phones and tablets get none of this, so scrolling is never touched.
const stretchQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
let stretchEnabled = false;
function syncStretchSupport() {
  stretchEnabled = stretchQuery.matches && !prefersReducedMotion;
  if (stretchEnabled) {
    canvas.addEventListener('pointerdown', onStretchDown);
  } else {
    canvas.removeEventListener('pointerdown', onStretchDown);
    resetStretch();
  }
}
if (stretchQuery.addEventListener) stretchQuery.addEventListener('change', syncStretchSupport);
syncStretchSupport();
window.addEventListener('blur', releaseStretch);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseStretch(); });

// --- data spark: a firefly-like light present only during the hero's
// pre-arrival scroll approach. Wanders freely around the orb, occasionally
// darting straight through its volume. ---
const SPARK_COLOR = 0x8FF3FF;
const SPARK_TRAIL_MAX = 14;
const SPARK_WANDER_TRAIL = 7;       // shorter trail while just drifting
const SPARK_THROUGH_TRAIL = 14;     // longer streak while crossing the interior (it's moving faster there)
const SPARK_MIN_RADIUS = 2.6;       // just outside the orb's own ~2.05 radius
const SPARK_MAX_RADIUS = 4.2;       // stays close enough to read as part of the hero scene
const SPARK_ORB_SURFACE_RADIUS = 2.05; // matches the wireframe's own radius
const SPARK_THROUGH_DIM = 0.4;      // dimmed, not hidden, while inside the orb's volume

// Visibility is tied directly to rawScrollProgress -- the same un-eased
// value that decides when the headline and the product inside the orb
// (js/hero-product.js) start, from 0.6. Retiring just before that
// means the spark is always gone by the time the product appears. This is
// the hard rule and takes priority over everything below: once retired,
// gone for good, regardless of where the on/off cycle happened to be.
const SPARK_FADE_START = 0.34;
const SPARK_FADE_END = 0.56;

// Recurring presence cycle, independent of scroll speed: visible for 30s,
// hidden for 2 minutes, repeating for as long as someone lingers before
// arrival -- rather than a single one-shot appearance (or the previous
// random per-visit chance), this gives anyone who dawdles at the top or
// scrolls slowly a couple of chances to notice it. Most people scrolling
// at a normal pace will simply arrive within the first on-window anyway.
const SPARK_CYCLE_ON_SECONDS = 30;
const SPARK_CYCLE_OFF_SECONDS = 120;
const SPARK_CYCLE_PERIOD = SPARK_CYCLE_ON_SECONDS + SPARK_CYCLE_OFF_SECONDS;
const SPARK_CYCLE_FADE_SECONDS = 0.6; // smooth fade at each on/off boundary, not an abrupt cut

// Firefly movement: mostly unhurried legs, occasionally a fast "burst" leg,
// linear (not eased) interpolation so direction changes at each waypoint
// read as sharp rather than gently settling in and out.
const SPARK_BURST_CHANCE = 0.22;
const SPARK_NORMAL_LEG_RANGE = [1.5, 3.4];
const SPARK_BURST_LEG_RANGE = [0.28, 0.55];

// The approach window is short (bounded by how long someone spends
// scrolling through the fly-through), so through-passes are triggered by
// scroll position, not a long random real-world interval that might not
// fire in time -- guarantees at least one, likely two, actually happen.
const SPARK_THROUGH_SCROLL_THRESHOLDS = [0.1, 0.27];

const sparkTrailPositions = new Float32Array(SPARK_TRAIL_MAX * 3);
const sparkTrailAlphas = new Float32Array(SPARK_TRAIL_MAX);
const sparkGeometry = new THREE.BufferGeometry();
sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkTrailPositions, 3));
sparkGeometry.setAttribute('aAlpha', new THREE.BufferAttribute(sparkTrailAlphas, 1));
sparkGeometry.setDrawRange(0, 0);

const sparkMaterial = new THREE.ShaderMaterial({
  uniforms: {
    color: { value: new THREE.Color(SPARK_COLOR) },
    uScale: particleMat.uniforms.uScale
  },
  vertexShader: `
    attribute float aAlpha;
    uniform float uScale;
    varying float vAlpha;
    void main() {
      vAlpha = aAlpha;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = (0.005 + 0.011 * aAlpha) * uScale;
    }
  `,
  fragmentShader: `
    varying float vAlpha;
    uniform vec3 color;
    void main() {
      vec2 c = gl_PointCoord - vec2(0.5);
      float glow = smoothstep(0.5, 0.0, length(c));
      if (glow <= 0.001) discard;
      gl_FragColor = vec4(color, glow * vAlpha * 0.45);
    }
  `,
  transparent: true,
  // Explicitly off, not just left at the default. This is what makes the
  // spark stay visible (dimmed via aAlpha below) while "inside" the orb --
  // previously depthTest:true meant the orb's own depth buffer discarded
  // the spark's fragments outright whenever it was behind the near
  // surface, regardless of the orb's own transparency. The "inside" look
  // is now produced entirely by SPARK_THROUGH_DIM, not by real occlusion.
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});
const sparkPoints = new THREE.Points(sparkGeometry, sparkMaterial);
sparkPoints.frustumCulled = false;
sparkPoints.visible = false;
// A child of the scene, not the rotating mesh: it flies through fixed space
// around the orb, independent of the orb's own spin.
scene.add(sparkPoints);

function randomPointOnShell() {
  const r = SPARK_MIN_RADIUS + Math.random() * (SPARK_MAX_RADIUS - SPARK_MIN_RADIUS);
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos((Math.random() * 2) - 1);
  return new THREE.Vector3(
    r * Math.sin(phi) * Math.cos(theta),
    r * Math.sin(phi) * Math.sin(theta) * 0.75, // flattened a little so it stays in typical frame
    r * Math.cos(phi)
  );
}

function pickLegDuration() {
  const [nMin, nMax] = SPARK_NORMAL_LEG_RANGE;
  const [bMin, bMax] = SPARK_BURST_LEG_RANGE;
  return Math.random() < SPARK_BURST_CHANCE ? bMin + Math.random() * (bMax - bMin) : nMin + Math.random() * (nMax - nMin);
}

const spark = {
  state: 'wander',          // 'wander' | 'through'
  wanderFrom: randomPointOnShell(),
  wanderTo: randomPointOnShell(),
  wanderProgress: 0,
  wanderDuration: pickLegDuration(),
  wobbleSeed: Math.random() * 100,
  throughFrom: new THREE.Vector3(),
  throughTo: new THREE.Vector3(),
  throughProgress: 0,
  throughDuration: 1,
  nextThroughIndex: 0,
  cycleStartT: null,        // reference point the 30s-on/2min-off cycle counts from
  retired: false,           // permanent once true -- never re-shown, even if scroll reverses
  trailHistory: []
};

function beginThroughPass(fromPos) {
  // Antipodal points on the wander shell, so the straight line between them
  // passes exactly through the origin -- i.e. through the orb's centre.
  const entry = randomPointOnShell();
  const exit = entry.clone().negate();
  spark.throughFrom.copy(entry);
  spark.throughTo.copy(exit);
  spark.throughProgress = 0;
  spark.throughDuration = 1.7 + Math.random() * 0.5;
  spark.state = 'through';
}

const _sparkHead = new THREE.Vector3();

function updateSpark(dt) {
  if (spark.cycleStartT === null) spark.cycleStartT = currentT;

  // Ratchet: once past the fade-end threshold, gone for good, regardless of
  // scrolling back up afterward. This hard rule takes priority over the
  // on/off cycle below -- it's checked first and, once true, nothing in
  // the cycle can bring the spark back.
  if (rawScrollProgress >= SPARK_FADE_END) spark.retired = true;

  // Recurring 30s-on/2min-off presence cycle, counted from cycleStartT
  // regardless of scroll -- so it keeps running even if someone lingers at
  // the very top of the hero before scrolling at all. cycleAlpha ramps
  // smoothly at each on/off boundary rather than cutting abruptly, and its
  // very first ramp-up (at cycleT=0) doubles as the spark's initial
  // entrance fade-in, so no separate one-shot entrance timer is needed.
  const cycleT = (currentT - spark.cycleStartT) % SPARK_CYCLE_PERIOD;
  const cycleAlpha = cycleT < SPARK_CYCLE_ON_SECONDS
    ? Math.min(1, cycleT / SPARK_CYCLE_FADE_SECONDS, (SPARK_CYCLE_ON_SECONDS - cycleT) / SPARK_CYCLE_FADE_SECONDS)
    : 0;

  // Stop doing any per-frame work when there's nothing to show -- either
  // permanently retired, or just in an "off" window of the presence cycle
  // -- *unless* a through-pass is still in flight, which needs to keep
  // running so it can actually finish (state transition back to 'wander')
  // instead of freezing mid-pass. Found via testing: an earlier version
  // returned unconditionally once retired, and retiring mid-pass left
  // throughProgress permanently stuck; the same trap would apply to the
  // off-cycle window if it weren't guarded the same way.
  if ((spark.retired || cycleAlpha <= 0.001) && spark.state !== 'through') {
    sparkPoints.visible = false;
    return;
  }

  const scrollAlpha = rawScrollProgress <= SPARK_FADE_START ? 1
    : Math.max(0, 1 - (rawScrollProgress - SPARK_FADE_START) / (SPARK_FADE_END - SPARK_FADE_START));
  const targetAlpha = spark.retired ? 0 : scrollAlpha * cycleAlpha;

  if (targetAlpha <= 0.001 && spark.state !== 'through') {
    sparkPoints.visible = false;
  } else {
    sparkPoints.visible = true;
  }

  let headPos;
  let dimFactor = 1.0;

  if (spark.state === 'wander') {
    // Scroll-triggered through-pass check happens before the normal leg
    // logic so it can interrupt an in-progress leg immediately rather than
    // waiting for it to finish -- the approach window is short enough that
    // waiting could eat into it meaningfully.
    if (spark.nextThroughIndex < SPARK_THROUGH_SCROLL_THRESHOLDS.length
        && rawScrollProgress >= SPARK_THROUGH_SCROLL_THRESHOLDS[spark.nextThroughIndex]) {
      spark.nextThroughIndex++;
      beginThroughPass(spark.wanderTo);
    } else {
      spark.wanderProgress += dt / spark.wanderDuration;
      if (spark.wanderProgress >= 1) {
        spark.wanderFrom.copy(spark.wanderTo);
        spark.wanderTo.copy(randomPointOnShell());
        spark.wanderProgress = 0;
        spark.wanderDuration = pickLegDuration();
      }
      // Linear, not eased: velocity changes abruptly at each waypoint
      // instead of easing in and out, reading as sharper firefly-like turns.
      const tt = Math.min(1, spark.wanderProgress);
      headPos = _sparkHead.copy(spark.wanderFrom).lerp(spark.wanderTo, tt);
      const s = spark.wobbleSeed;
      headPos.x += Math.sin(currentT * 0.85 + s) * 0.18;
      headPos.y += Math.sin(currentT * 0.6 + s * 1.7) * 0.13;
      headPos.z += Math.cos(currentT * 0.7 + s * 2.3) * 0.18;
    }
  }

  if (spark.state === 'through') {
    spark.throughProgress += dt / spark.throughDuration;
    const tt = Math.min(1, spark.throughProgress);
    headPos = _sparkHead.copy(spark.throughFrom).lerp(spark.throughTo, tt);
    if (headPos.length() < SPARK_ORB_SURFACE_RADIUS) dimFactor = SPARK_THROUGH_DIM;
    if (spark.throughProgress >= 1) {
      spark.wanderFrom.copy(spark.throughTo);
      spark.wanderTo.copy(randomPointOnShell());
      spark.wanderProgress = 0;
      spark.wanderDuration = pickLegDuration();
      spark.state = 'wander';
    }
  }

  if (!headPos) return; // through-pass just started this tick; nothing to draw yet this frame

  spark.trailHistory.unshift(headPos.clone());
  if (spark.trailHistory.length > SPARK_TRAIL_MAX) spark.trailHistory.length = SPARK_TRAIL_MAX;

  const activeTrailLen = spark.state === 'through' ? SPARK_THROUGH_TRAIL : SPARK_WANDER_TRAIL;
  let drawCount = 0;
  for (let i = 0; i < SPARK_TRAIL_MAX; i++) {
    const hp = spark.trailHistory[i];
    if (hp && i < activeTrailLen) {
      sparkTrailPositions[i * 3] = hp.x;
      sparkTrailPositions[i * 3 + 1] = hp.y;
      sparkTrailPositions[i * 3 + 2] = hp.z;
      const fadeT = 1 - i / activeTrailLen;
      sparkTrailAlphas[i] = fadeT * fadeT * targetAlpha * dimFactor;
      drawCount = i + 1;
    } else {
      sparkTrailAlphas[i] = 0;
    }
  }
  sparkGeometry.setDrawRange(0, drawCount);
  sparkGeometry.attributes.position.needsUpdate = true;
  sparkGeometry.attributes.aAlpha.needsUpdate = true;
}

// --- scroll progress: how far we've flown into the aura ---
const heroSection = document.getElementById('hero');
const lightWash = document.getElementById('light-wash');
const heroContent = document.getElementById('hero-content');
const introCaption = document.getElementById('intro-caption');
const scrollCue = document.getElementById('scroll-cue');

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

let flyProgress = 0;
// Scrolling only flies the camera into the drop. Once inside, the headline and
// the product (js/hero-product.js) play by themselves, on a clock.
const FLY_END = 0.8;
const ENTER_AT = 0.6, LEAVE_AT = 0.56;
let insideOrb = false;
// They belong to the inside of the drop and must never share the screen with
// its outline, however fast someone scrolls. So what counts is where the camera
// really is (it trails the scroll a little): nothing shows until it is through
// the surface, and everything is gone before it is back out. Leaving is a quick
// fade, never the build played backwards.
const INSIDE_Z = 1.45, OUTSIDE_Z = 1.95; // the drop's surface is at about 2
const insideView = { shown: 0, seconds: 0 };
// a phone's way in is short, so its words arrive sooner: a quick swipe mustn't carry an empty screen past
const phoneHero = window.__auraPhoneHero;
const ARRIVE_AFTER = phoneHero && phoneHero.matches ? 0.05 : 0.35;
const ARRIVE_TAKES = phoneHero && phoneHero.matches ? 0.5 : 0.9;
function updateInsideView(dt) {
  const through = 1 - THREE.MathUtils.smoothstep(camera.position.z, INSIDE_Z, OUTSIDE_Z);
  const fade = insideView.shown + (insideOrb ? dt / 0.12 : -dt / 0.16);
  insideView.shown = Math.max(0, Math.min(1, fade, through));
  if (insideView.shown === 0) insideView.seconds = 0;
  else if (insideOrb) insideView.seconds += dt;

  const arrive = 1 - Math.pow(1 - THREE.MathUtils.clamp((insideView.seconds - ARRIVE_AFTER) / ARRIVE_TAKES, 0, 1), 3);
  const visible = arrive * insideView.shown;
  if (visible === insideView.headline) return; // settled: leave the page alone
  insideView.headline = visible;
  heroContent.style.opacity = visible;
  heroContent.style.visibility = visible > 0.01 ? 'visible' : 'hidden';
  heroContent.style.pointerEvents = visible > 0.5 ? 'auto' : 'none';
  heroContent.style.transform = `translateY(${(1 - arrive) * 28}px)`;
}
// Raw (un-eased) scroll fraction through the hero, exposed at module level
// so the data-spark can tie its own visibility to the exact same value
// that starts the headline and product below, rather than
// duplicating scroll math or guessing at an equivalent threshold.
let rawScrollProgress = 0;
function updateScrollProgress() {
  if (prefersReducedMotion) { flyProgress = 0; return; }
  const rect = heroSection.getBoundingClientRect();
  const scrollable = heroSection.offsetHeight - height;
  let raw = scrollable > 0 ? -rect.top / scrollable : 0;
  raw = Math.max(0, Math.min(1, raw));
  rawScrollProgress = raw;
  flyProgress = easeInOutCubic(Math.min(1, raw / FLY_END));

  lightWash.style.opacity = Math.min(1, flyProgress * 1.6) * (flyProgress > 0.92 ? Math.max(0, 1 - (flyProgress - 0.92) / 0.08) : 1);

  // fade the centered hero logo out as the camera flies into the aura
  introCaption.style.opacity = Math.max(0, 1 - flyProgress / 0.5);

  if (raw >= ENTER_AT) insideOrb = true;
  else if (raw < LEAVE_AT) insideOrb = false;

  scrollCue.style.opacity = raw < 0.04 ? 1 : 0;
}
window.addEventListener('scroll', updateScrollProgress, { passive: true });
updateScrollProgress();

// --- render ---
let visualT = 0;
let firstFrameSignaled = false;

function renderFrame(dt) {
  currentT += dt;
  // reduced motion: the water barely moves
  visualT += dt * (prefersReducedMotion ? 0.06 : 1);

  if (!prefersReducedMotion) updateSpark(dt);

  waterUniforms.uTime.value = visualT;
  waterUniforms.uRippleTime.value = currentT;
  particleMat.uniforms.uTime.value = visualT;

  water.rotation.y = visualT * 0.07;
  water.rotation.x = visualT * 0.035;
  wire.rotation.copy(water.rotation);
  innerWater.rotation.copy(water.rotation);

  grid.material.opacity = 0.45 * Math.max(0, 1 - flyProgress * 0.85);
  // a drop pulled downward dips below the floor: don't let grid lines cut it
  grid.material.depthWrite = stretchUniform.value.w === 0;

  // fly the camera through the aura as the user scrolls
  const targetZ = BASE_DIST - flyProgress * 9;
  camera.position.z += (targetZ - camera.position.z) * 0.18;

  const distance = camera.position.length();
  // scrolled into the drop: nothing left to hold on to
  if (distance < ORB_RADIUS * 1.5) resetStretch();
  else updateStretch(dt);
  const immersion = 1 - THREE.MathUtils.smoothstep(distance, 2.2, 4.6);
  waterUniforms.uImmersion.value = immersion;
  wireMaterial.uniforms.uOpacity.value = WIREFRAME_OPACITY * (1 - 0.8 * immersion);
  innerWater.visible = distance < ORB_RADIUS * 1.3;
  // well inside, the drop's outer layers are all behind the camera or faded out
  water.visible = wire.visible = halo.visible = distance > ORB_RADIUS * 0.8;

  // on-screen radius of the orb, as a fraction of the viewport
  const lensY = Math.min(0.6, ORB_RADIUS / (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
  waterUniforms.uLens.value.set(lensY / camera.aspect, lensY);

  if (refractionTarget && distance > ORB_RADIUS) {
    renderer.setRenderTarget(refractionTarget);
    renderer.clear();
    // motes stay outside the drop: magnified through it they read as bubbles
    particles.visible = false;
    renderer.render(bgScene, camera);
    particles.visible = true;
    renderer.setRenderTarget(null);
  }
  if (innerScene && innerWater.visible) {
    waterUniforms.uResolution.value.set(innerTarget.width, innerTarget.height);
    renderer.setRenderTarget(innerTarget);
    renderer.clear();
    renderer.render(innerScene, camera);
    renderer.setRenderTarget(null);
    waterUniforms.uResolution.value.copy(bufferSize);
  }
  renderer.clear();
  renderer.render(bgScene, camera);
  if (innerScene && innerWater.visible) renderer.render(innerSpread.layer, flatCamera);
  renderer.render(scene, camera);
  if (!prefersReducedMotion) {
    updateInsideView(dt);
    if (window.AuraHeroProduct) window.AuraHeroProduct(dt, insideView.shown, insideView.seconds);
  }
  renderer.render(bottomFade.layer, flatCamera);

  // Signal that a real, fully set-up frame has actually been drawn (not
  // just that this script finished downloading), so the static HTML loader
  // can hand off to the scene. Fires exactly once.
  if (!firstFrameSignaled) {
    firstFrameSignaled = true;
    if (window.__auraSceneReady) window.__auraSceneReady();
  }
}

// If frames stay slow for a while, trade resolution for smoothness. When that
// does not help (a phone in low power mode is held at 30 frames a second
// whatever is drawn), the picture goes back to sharp and stays there.
const SLOW_SAMPLE = isLowEndDevice ? 45 : 120;
let slowSum = 0, slowCount = 0, slowBefore = 0, adapting = true;
function setPixelRatio(ratio) {
  pixelRatio = ratio;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  syncBufferSizes();
}
function adaptResolution(ms) {
  if (!adapting || ms > 200) return;
  slowSum += ms;
  if (++slowCount < SLOW_SAMPLE) return;
  const average = slowSum / slowCount;
  slowSum = slowCount = 0;
  if (slowBefore && average > slowBefore * 0.93) {
    adapting = false;
    setPixelRatio(pixelRatio + 0.25);
  } else if (average > 22 && pixelRatio > 1) {
    slowBefore = average;
    setPixelRatio(Math.max(1, pixelRatio - 0.25));
  } else {
    slowBefore = 0;
  }
}

// The loop only runs while the hero is on screen and the tab is visible.
let loopId = null;
let lastFrameTime = 0;
let heroOnScreen = true;
// reduced motion needs very few frames
const MIN_FRAME_MS = prefersReducedMotion ? 66 : 0;

function animate(now) {
  loopId = requestAnimationFrame(animate);
  const elapsed = now - lastFrameTime;
  if (elapsed < MIN_FRAME_MS) return;
  lastFrameTime = now;
  if (!MIN_FRAME_MS) adaptResolution(elapsed);
  // Clamped so a long pause can't hand the spark one giant jump.
  renderFrame(Math.max(0, Math.min(0.1, elapsed / 1000)));
}

function syncLoop() {
  const shouldRun = heroOnScreen && !document.hidden;
  if (shouldRun && loopId === null) {
    lastFrameTime = performance.now();
    loopId = requestAnimationFrame(animate);
  } else if (!shouldRun && loopId !== null) {
    cancelAnimationFrame(loopId);
    loopId = null;
  }
}

// Drawn once up front, even if the page opens already scrolled past the hero,
// so the loader never mistakes a paused scene for a failed one.
renderFrame(0);
document.addEventListener('visibilitychange', syncLoop);
if ('IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    heroOnScreen = entries[entries.length - 1].isIntersecting;
    syncLoop();
  }).observe(heroSection);
}
syncLoop();

window.addEventListener('resize', () => {
  if (window.innerWidth === width && heroStage.clientHeight === height) return;
  width = window.innerWidth;
  height = heroStage.clientHeight;
  applyResponsiveCamera();
  renderer.setSize(width, height);
  syncBufferSizes();
  renderFrame(0);
});
