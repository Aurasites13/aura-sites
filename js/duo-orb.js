// --- the brand orb on the home page, between the two sides ---
// One small shader and no library, so the page stays light. It turns slowly, and stands still when less motion is asked for.
(function () {
  const canvas = document.getElementById('duo-orb');
  const gl = canvas && canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return;
  const vertex = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
  const fragment = `precision highp float;varying vec2 v;uniform float t;
    float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    void main(){
      vec2 p=v*1.28;float r=length(p);
      vec3 cyan=vec3(.45,.85,1.),blue=vec3(.12,.42,.75),deep=vec3(.02,.06,.10);
      float glow=exp(-max(r-1.,0.)*9.)*.42*smoothstep(1.28,1.05,r);
      vec4 o=vec4(cyan*glow,glow*.7);
      if(r<1.){
        float z=sqrt(1.-r*r);vec3 q=vec3(p,z);float a=t*.16;
        q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;
        vec3 w=q*1.5+vec3(n(q*1.7+t*.07),n(q*1.7+4.),n(q*1.7+9.))*1.5;
        float line=pow(1.-abs(2.*n(w)-1.),9.)*.8+pow(1.-abs(2.*n(w*1.3+7.)-1.),14.)*.5;
        float rim=pow(1.-z,2.3);
        vec3 c=deep+blue*(.16+.35*rim)+cyan*(rim*.95+line*.5);
        float s=smoothstep(.16,.0,length((p-vec2(-.38,.46))*vec2(1.,1.35)));
        c+=vec3(.9,.97,1.)*s*.75;
        float edge=smoothstep(1.,.985,r);
        o=mix(o,vec4(c,1.)*1.,edge*(.80+.20*rim));
      }
      gl_FragColor=o;}`;
  const make = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, make(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, make(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, 't');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let seen = true;
  const draw = (now) => { gl.uniform1f(time, 12 + now / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const fit = () => {
    const size = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    if (size && canvas.width !== size) { canvas.width = canvas.height = size; gl.viewport(0, 0, size, size); draw(performance.now()); }
  };
  new ResizeObserver(fit).observe(canvas);
  fit();
  new IntersectionObserver((entries) => { seen = entries[entries.length - 1].isIntersecting; }).observe(canvas);
  (function loop(now) { requestAnimationFrame(loop); if (seen && !calm.matches) draw(now); })(performance.now());
})();
