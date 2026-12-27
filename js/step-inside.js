// --- "Step inside": a 360 degree picture of our own sauna, with steam drawn live over it ---
// The picture is a Blender render (one for dusk, one for daylight). Nothing but the still is fetched
// until the button is tapped.
(function () {
  const stage = document.getElementById('step-stage');
  if (!stage) return;
  const $ = (id) => document.getElementById(id);
  const label = (key) => window.AuraI18n.t('step.' + key);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const status = $('step-status');
  let view = null;
  let soundOn = true;

  function say(text, fade) {
    clearTimeout(say.timer);
    status.textContent = text;
    status.classList.remove('is-off');
    if (fade) say.timer = setTimeout(() => status.classList.add('is-off'), 4000);
  }

  // three.js is only fetched once someone taps the button
  let library = null;
  function threeReady() {
    if (window.THREE) return Promise.resolve(window.THREE);
    library = library || new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      script.onload = () => resolve(window.THREE);
      script.onerror = () => { script.remove(); library = null; reject(new Error('three.js did not load')); };
      document.head.appendChild(script);
    });
    return library;
  }

  // --- the pictures: the downloaded file is kept, but only one is ever unpacked in graphics memory ---
  const files = {};
  async function download(name, width) {
    if (files[name]) return files[name];
    const reply = await fetch(`/assets/3d/sauna/inside-${name}-${width}.webp`);
    if (!reply.ok) throw new Error('picture ' + reply.status);
    const total = Number(reply.headers.get('Content-Length')) || 0;
    const reader = reply.body.getReader();
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      say(total ? `${label('loading')} ${Math.min(99, Math.round((got / total) * 100))}%` : label('loading'));
    }
    files[name] = new Blob(parts, { type: 'image/webp' });
    return files[name];
  }

  function build(THREE) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label('view'));
    $('step-open').before(canvas);

    const save = navigator.connection && navigator.connection.saveData;
    const width = renderer.capabilities.maxTextureSize >= 6144 && !save ? 6144 : 4096;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(80, 1, 0.02, 60);
    const wall = new THREE.MeshBasicMaterial();
    const ball = new THREE.SphereGeometry(20, 64, 40);
    ball.scale(-1, 1, 1);
    scene.add(new THREE.Mesh(ball, wall));

    // yaw 0 looks at the door side, turning right is positive
    const toward = (yaw, pitch) => {
      const a = ((180 + yaw) * Math.PI) / 180;
      const b = (pitch * Math.PI) / 180;
      return new THREE.Vector3(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a));
    };
    const narrow = stage.clientWidth < 600; // on a phone, look lower so the buttons leave the stove free
    let yaw = narrow ? 16 : 10, pitch = narrow ? -34 : -28, wantYaw = yaw, wantPitch = pitch;

    // --- steam: soft sprites rise from the stones, meet the ceiling and roll towards the bench (metres, viewer at 0,0,0) ---
    const puff = document.createElement('canvas');
    puff.width = puff.height = 128;
    const ink = puff.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.3, d = Math.random() * 30, q = 14 + Math.random() * 20;
      const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
      const spot = ink.createRadialGradient(x, y, 0, x, y, q);
      spot.addColorStop(0, 'rgba(255,255,255,.16)');
      spot.addColorStop(1, 'rgba(255,255,255,0)');
      ink.fillStyle = spot;
      ink.fillRect(0, 0, 128, 128);
    }
    const puffMap = new THREE.CanvasTexture(puff);
    const ahead = toward(33, 0), side = toward(123, 0), CEILING = 0.36;
    const bits = Array.from({ length: 90 }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, color: 0xfff3e6, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      sprite.visible = false;
      sprite.renderOrder = 2;
      scene.add(sprite);
      return { sprite, t: 0, life: 0 };
    });
    const veil = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf3dfca, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false }));
    veil.renderOrder = 3;
    veil.visible = false;
    scene.add(veil);
    let pour = 0, due = 0, haze = 0;
    const j = () => Math.random() - 0.5;
    function spawn(big) {
      const b = bits.find((bit) => bit.t >= bit.life);
      if (!b) return;
      Object.assign(b, {
        t: 0, life: (big ? 5.5 : 4) + Math.random() * 2, strength: big ? 0.36 : 0.15,
        out: 0.95 + j() * 0.16, across: j() * 0.16, up: -1.22,
        vUp: (big ? 0.62 : 0.34) * (0.8 + Math.random() * 0.4), vOut: j() * 0.1, vAcross: j() * 0.16,
        size: big ? 0.24 : 0.16, grow: big ? 0.2 : 0.1, spin: j() * 0.5
      });
      b.sprite.material.rotation = Math.random() * 6.3;
      b.sprite.visible = true;
    }
    function fog(dt) {
      pour = Math.max(0, pour - dt);
      haze += ((pour > 0 ? 1 : 0) - haze) * dt * (pour > 0 ? 0.5 : 0.13);
      veil.material.opacity = haze * 0.34;
      veil.visible = haze > 0.01;
    }
    function steam(dt) {
      due += dt * (pour > 0 ? 20 : 2.2);
      while (due > 1) { due--; spawn(pour > 0); }
      bits.forEach((b) => {
        if (b.t >= b.life) { b.sprite.visible = false; return; }
        b.t += dt;
        const k = Math.min(1, b.t / b.life);
        if (b.up > CEILING - 0.35) { b.vUp *= Math.exp(-dt * 3.2); b.vOut -= dt * 0.13; b.vAcross *= 1 + dt * 0.5; }
        b.up = Math.min(CEILING, b.up + b.vUp * dt);
        b.out += b.vOut * dt;
        b.across += b.vAcross * dt;
        b.size += b.grow * dt;
        const s = b.sprite;
        s.material.rotation += b.spin * dt;
        s.position.copy(ahead).multiplyScalar(b.out).addScaledVector(side, b.across);
        s.position.y = b.up;
        s.scale.setScalar(b.size);
        s.material.opacity = b.strength * Math.min(1, k * 6) * Math.pow(1 - k, 1.3) * Math.min(1, Math.max(0, s.position.length() - 0.35) * 2.5);
      });
    }

    // --- looking by moving the phone ---
    const zee = new THREE.Vector3(0, 0, 1);
    const upright = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
    const held = new THREE.Quaternion(), turn = new THREE.Quaternion(), spinY = new THREE.Vector3(0, 1, 0), nose = new THREE.Vector3();
    let moving = false, reading = null, offset = null;
    function onTilt(e) { if (e.alpha !== null && e.beta !== null) reading = e; }
    function readPhone() {
      const rad = Math.PI / 180;
      const screenAngle = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * rad;
      held.setFromEuler(new THREE.Euler(reading.beta * rad, reading.alpha * rad, -reading.gamma * rad, 'YXZ'))
        .multiply(upright).multiply(turn.setFromAxisAngle(zee, -screenAngle));
    }
    async function moveWithPhone(on) {
      if (on) {
        const O = window.DeviceOrientationEvent;
        if (O && O.requestPermission && (await O.requestPermission()) !== 'granted') return false;
        window.addEventListener('deviceorientation', onTilt);
      } else {
        window.removeEventListener('deviceorientation', onTilt);
        if (moving && offset !== null) {   // carry on from where the phone was pointing
          camera.getWorldDirection(nose);
          yaw = wantYaw = (Math.atan2(nose.z, nose.x) * 180) / Math.PI - 180;
          pitch = wantPitch = Math.max(-80, Math.min(80, (Math.asin(nose.y) * 180) / Math.PI));
        }
      }
      moving = on; reading = null; offset = null;
      return on;
    }

    // --- drag and arrow keys ---
    const limit = (p) => Math.max(-80, Math.min(80, p));
    let press = null;
    canvas.addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch, offset }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!press) return;
      const perPixel = (camera.fov / stage.clientHeight) * 1.1;
      const dx = (e.clientX - press.x) * perPixel;
      if (moving && press.offset !== null) { offset = press.offset + (dx * Math.PI) / 180; return; }
      wantYaw = press.yaw - dx;
      wantPitch = limit(press.pitch + (e.clientY - press.y) * perPixel);
    });
    ['pointerup', 'pointercancel'].forEach((type) => canvas.addEventListener(type, () => { press = null; }));
    canvas.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key];
      if (!step) return;
      e.preventDefault();
      wantYaw += step[0];
      wantPitch = limit(wantPitch + step[1]);
    });

    // --- drawing, only while the view is on screen ---
    let seen = false, stale = true, last = performance.now();
    const fit = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      stale = true;
    };
    new ResizeObserver(fit).observe(stage);
    fit();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (!seen || !wall.map) return;
      if (moving && reading) {
        readPhone();
        if (offset === null) {
          nose.set(0, 0, -1).applyQuaternion(held);
          offset = Math.atan2(nose.z, nose.x) - ((180 + yaw) * Math.PI) / 180;
        }
        camera.quaternion.copy(turn.setFromAxisAngle(spinY, offset)).multiply(held);
        stale = true;
      } else {
        const a = wantYaw - yaw, b = wantPitch - pitch;
        if (Math.abs(a) + Math.abs(b) > 0.01) { const k = calm.matches ? 1 : 0.18; yaw += a * k; pitch += b * k; stale = true; }
        camera.lookAt(toward(yaw, pitch));
      }
      fog(dt);
      if (!calm.matches) steam(dt);
      if (!calm.matches || stale || veil.visible) { renderer.render(scene, camera); stale = false; }
    }
    new IntersectionObserver((entries) => { seen = entries[entries.length - 1].isIntersecting; }).observe(stage);
    requestAnimationFrame(frame);

    let wanted;
    async function show(name) {
      wanted = name;
      const file = await download(name, width);
      const picture = await createImageBitmap(file, { imageOrientation: 'flipY' });
      if (wanted !== name) { picture.close(); return false; }
      const map = new THREE.Texture(picture);
      map.flipY = false;
      map.anisotropy = 8;
      map.needsUpdate = true;
      const old = wall.map;
      wall.map = map;
      wall.needsUpdate = true;
      stale = true;
      if (old) { old.dispose(); old.image.close(); }
      return true;
    }
    return { show, canvas, moveWithPhone, pour() { pour = 2.6; } };
  }

  // --- the water on the stones, made from noise, so there is no sound file to fetch ---
  let audio = null;
  function hiss() {
    if (!soundOn) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const rate = audio.sampleRate, buffer = audio.createBuffer(1, rate * 4, rate), data = buffer.getChannelData(0);
      let crackle = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        if (Math.random() < 0.0009 * Math.exp(-t * 0.7)) crackle = 1;
        crackle *= 0.985;
        data[i] = (Math.random() * 2 - 1) * (0.5 * Math.exp(-t * 1.1) + crackle * 0.55);
      }
      const source = audio.createBufferSource(), band = audio.createBiquadFilter(), gain = audio.createGain();
      source.buffer = buffer;
      band.type = 'bandpass'; band.frequency.value = 5200; band.Q.value = 0.5;
      gain.gain.setValueAtTime(0, audio.currentTime);
      gain.gain.linearRampToValueAtTime(0.32, audio.currentTime + 0.12);
      gain.gain.linearRampToValueAtTime(0, audio.currentTime + 3.9);
      source.connect(band).connect(gain).connect(audio.destination);
      source.start();
    } catch (e) { /* no sound here, the steam still shows */ }
  }

  // --- the buttons ---
  $('step-open').addEventListener('click', async (e) => {
    const fromKeyboard = e.detail === 0;
    stage.dataset.state = 'loading';
    say(label('loading'));
    try {
      if (!view) view = build(await threeReady());
      await view.show('dusk');
      stage.dataset.state = 'live';
      $('step-bar').hidden = false;
      if (fromKeyboard) view.canvas.focus({ preventScroll: true });
      say(label('hint'), true);
    } catch (err) {
      stage.dataset.state = 'still';
      say(label('failed'));
    }
  });
  $('step-pour').addEventListener('click', () => { view.pour(); hiss(); });
  $('step-day').addEventListener('click', async (e) => {
    const button = e.currentTarget;
    const day = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(day));
    try { if (await view.show(day ? 'day' : 'dusk')) say(''); } catch (err) { button.setAttribute('aria-pressed', String(!day)); say(label('failed'), true); }
  });
  $('step-sound').addEventListener('click', (e) => {
    soundOn = !soundOn;
    e.currentTarget.setAttribute('aria-pressed', String(soundOn));
    if (!soundOn && audio) audio.suspend();
  });
  const move = $('step-move');
  move.hidden = !(window.DeviceOrientationEvent && window.matchMedia('(pointer: coarse)').matches);
  move.addEventListener('click', async () => {
    let on = false;
    try { on = await view.moveWithPhone(move.getAttribute('aria-pressed') !== 'true'); } catch (e) { /* refused: dragging still works */ }
    move.setAttribute('aria-pressed', String(on));
  });

  // --- AR: iPhones open the sauna in the camera, other phones go to its AR page, a computer shows a code ---
  const arPage = '/ar/tomoshi/' + (document.documentElement.lang === 'ja' ? '?lang=ja' : '?lang=en');
  const dialog = $('step-dialog'), code = $('step-code');
  $('step-ar').addEventListener('click', () => {
    const link = document.createElement('a');
    if (link.relList && link.relList.supports && link.relList.supports('ar')) {
      link.rel = 'ar';
      link.href = '/ar/tomoshi/tomoshi-sauna.usdz#allowsContentScaling=0'; // real size only
      link.appendChild(document.createElement('img')); // Safari asks for one
      link.click();
    } else if (/Android/i.test(navigator.userAgent)) {
      location.href = arPage;
    } else {
      dialog.showModal();
      if (code.firstChild) return;
      const draw = () => {
        const qr = window.qrcode(0, 'M');
        qr.addData(location.origin + arPage);
        qr.make();
        code.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
      };
      if (window.qrcode) { draw(); return; }
      const script = document.createElement('script');
      script.src = '/js/qrcode.js';
      script.onload = draw;
      document.head.appendChild(script);
    }
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
})();
