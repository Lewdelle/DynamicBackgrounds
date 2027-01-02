function rauchLaeufer(motorBau, planen, abbrechen, melde) {
  let motor = null, raf = 0, zuletzt = 0, tempo = 1, pause = true;
  function bild(jetzt) {
    raf = planen(bild);
    if (jetzt - zuletzt < 12) return;
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    motor.weiter(dt * tempo);
  }
  function stelle() {
    if (pause && raf) { abbrechen(raf); raf = 0; }
    if (!pause && !raf && motor) { zuletzt = 0; raf = planen(t => { zuletzt = t; raf = planen(bild); }); }
  }
  return function befehl(m) {
    if (m.canvas) {
      motor = motorBau(m.canvas);
      if (!motor) melde?.('unmoeglich');
      m.canvas.addEventListener?.('webglcontextlost', () => { if (motor) melde?.('verloren'); });
    }
    if (m.tempo != null) tempo = m.tempo;
    if (m.pause != null) pause = m.pause;
    if (!motor) return;
    if (m.b) motor.groesse(m.b, m.h);
    if (m.staerke != null) motor.staerke(m.staerke);
    if (m.werte) motor.werte(m.werte);
    if (m.punkte) motor.punkte(m.punkte, m.sofort);
    if (m.verschiebe) motor.verschiebe(m.verschiebe);
    if (m.standbild) { pause = true; for (let i = 0; i < 14; i++) motor.weiter(1); }
    else if (pause && (m.b || m.staerke != null)) motor.weiter(0);
    if (m.ende) { const alt = motor; pause = true; motor = null; stelle(); alt.ende(); return; }
    stelle();
  };
}


// Der Worker bekommt nur den Motor und ausschnitt als Quelltext.
function bildRauchMotor(canvas, { hoehe: DH = 560, gitter: GH = 144, druck: DRUCK = 22, takt: TAKT = 1 / 50 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const vs = '#version 300 es\nin vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const kopf = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b,c;uniform vec2 t;uniform vec4 q;uniform float s,d,k,f,g,z;'
    + 'float in1(vec2 p){return step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);}'
    + 'vec2 g2(vec2 p){float n=sin(dot(p,vec2(127.1,311.7)))*43758.5453,w=fract(n)*6.2832+z*(.6+fract(n*7.3)*1.2);return vec2(cos(w),sin(w));}'
    + 'float N(vec2 p){vec2 i=floor(p),r=fract(p),w=r*r*r*(r*(r*6.-15.)+10.);return mix(mix(dot(g2(i),r),dot(g2(i+vec2(1.,0.)),r-vec2(1.,0.)),w.x),mix(dot(g2(i+vec2(0.,1.)),r-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),r-vec2(1.,1.)),w.x),w.y);}'
    + 'vec4 B(sampler2D m,vec2 p){vec2 w=vec2(p.x,1.-p.y);return vec4(texture(m,w*q.xy+q.zw).rgb,1.);}'
    + 'float T(vec2 p){vec2 r=p*vec2(s,1.);float n=.5+.62*(N(r*2.3+f)+.5*N(r*5.1+f*1.7)+.28*N(r*11.+f*2.3));return p.y*.5+n*.5;}'
    + 'float M(vec2 p,float w){return smoothstep(w-.035,w+.035,T(p));}';
  const shader = (art, text) => { const x = gl.createShader(art); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const vert = shader(gl.VERTEX_SHADER, vs);
  const programm = text => {
    const p = gl.createProgram();
    gl.attachShader(p, vert); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, kopf + text)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const ort = {};
    for (const n of ['a', 'b', 'c', 't', 'q', 's', 'd', 'k', 'f', 'g', 'z']) ort[n] = gl.getUniformLocation(p, n);
    return { p, ort };
  };
  const P = {
    trage: programm('void main(){o=texture(a,u-d*texture(b,u).xy/vec2(s,1.))*k;}'),
    loeseAus: programm('void main(){float r=max(0.,M(u,g)-M(u,k));o=texture(a,u)+vec4(B(b,u).rgb*r*(1.-d),r);}'),
    treibe: programm('vec2 K(vec2 p){float e=.04;return vec2(N(p+vec2(0.,e))-N(p-vec2(0.,e)),N(p-vec2(e,0.))-N(p+vec2(e,0.)))/(2.*e);}void main(){float r=texture(b,u).a,w=smoothstep(0.,.5,r);vec2 p=u*vec2(s,1.);vec2 x=K(p*2.1)*.5+K(p*5.+3.)*.6+K(p*12.+9.)*.75;o=vec4(texture(a,u).xy+(vec2(.12,.62)*w+x*w*1.5)*d,0.,1.);}'),
    wirbel: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).y-texture(a,u-vec2(t.x,0.)).y-texture(a,u+vec2(0.,t.y)).x+texture(a,u-vec2(0.,t.y)).x)*.5/t.y,0.,0.,1.);}'),
    verstaerke: programm('void main(){vec2 x=vec2(abs(texture(b,u+vec2(0.,t.y)).x)-abs(texture(b,u-vec2(0.,t.y)).x),abs(texture(b,u-vec2(t.x,0.)).x)-abs(texture(b,u+vec2(t.x,0.)).x));x/=length(x)+1e-3;o=vec4(texture(a,u).xy+x*texture(b,u).x*k*t.y*d,0.,1.);}'),
    divergenz: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).x-texture(a,u-vec2(t.x,0.)).x+texture(a,u+vec2(0.,t.y)).y-texture(a,u-vec2(0.,t.y)).y)*.5/t.y,0.,0.,1.);}'),
    loese: programm('float Q(vec2 p){return texture(a,p).x*in1(p);}void main(){o=vec4((Q(u-vec2(t.x,0.))+Q(u+vec2(t.x,0.))+Q(u-vec2(0.,t.y))+Q(u+vec2(0.,t.y))-texture(b,u).x*t.y*t.y)*.25,0.,0.,1.);}'),
    ziehe: programm('float Q(vec2 p){return texture(b,p).x*in1(p);}void main(){o=vec4(texture(a,u).xy-vec2(Q(u+vec2(t.x,0.))-Q(u-vec2(t.x,0.)),Q(u+vec2(0.,t.y))-Q(u-vec2(0.,t.y)))*.5/t.y,0.,1.);}'),
    trageRauch: programm('void main(){vec2 p=u-d*texture(b,u).xy/vec2(s,1.);vec2 w=t*2.6;vec4 x=texture(a,p),y=(texture(a,p+vec2(w.x,0.))+texture(a,p-vec2(w.x,0.))+texture(a,p+vec2(0.,w.y))+texture(a,p-vec2(0.,w.y)))*.25;x=mix(x,y,(1.-exp(-d*7.))*(1.-.6*smoothstep(.3,1.,x.a)))*in1(p);float l=dot(x.rgb,vec3(.3,.59,.11));o=vec4(mix(x.rgb,vec3(l*.2)+x.a*vec3(.81,.815,.825),g),x.a)*k;}'),
    zeige: programm('void main(){float m=M(u,k);vec4 x=texture(b,u);float A=(1.-exp(-x.a*2.5))*g*.96;vec2 e=t*5.;float li=clamp((texture(b,u+vec2(e.x,-e.y)).a-texture(b,u+vec2(-e.x,e.y)).a)*.45,-.5,.5);vec3 R=x.rgb/max(x.a,1e-3)*(1.+li*.5*(1.-m))+smoothstep(.0,.5,1.-m)*smoothstep(0.,.15,x.a)*.05;A*=1.-m;o=vec4(B(a,u).rgb*m*(1.-d)+min(R,vec3(1.))*A,m+A);}')
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textur = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [n, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, w);
    return tex;
  };
  const feld = (b, h, art) => {
    const tex = textur();
    const [innen, form] = { 1: [gl.R16F, gl.RED], 2: [gl.RG16F, gl.RG], 4: [gl.RGBA16F, gl.RGBA] }[art];
    gl.texImage2D(gl.TEXTURE_2D, 0, innen, b, h, 0, form, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, b, h };
  };
  const paar = (b, h, art) => { const x = { vorn: feld(b, h, art), hinten: feld(b, h, art), tausche() { [x.vorn, x.hinten] = [x.hinten, x.vorn]; } }; return x; };
  let v, c, dr, di, wi, seite = 0, dt = TAKT, zeit = 0, anteil = 1, dauer = 1, samen = 0, dunkel = 0, vorher = 0;
  let bild = null, sichtfeld = [1, 1, 0, 0];
  const alle = () => [v?.vorn, v?.hinten, c?.vorn, c?.hinten, dr?.vorn, dr?.hinten, di, wi].filter(Boolean);
  function baue() {
    for (const f of alle()) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fb); }
    const gb = Math.round(GH * seite), db = Math.round(DH * seite);
    v = paar(gb, GH, 2); dr = paar(gb, GH, 1); di = feld(gb, GH, 1); wi = feld(gb, GH, 1); c = paar(db, DH, 4);
    wische();
  }
  function wische() {
    gl.clearColor(0, 0, 0, 0);
    for (const f of alle()) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function male(prog, ziel, A, B, w = {}) {
    gl.useProgram(prog.p);
    const z = ziel || { fb: null, b: canvas.width, h: canvas.height }, raster = w.raster || A;
    gl.bindFramebuffer(gl.FRAMEBUFFER, z.fb); gl.viewport(0, 0, z.b, z.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(prog.ort.a, 0);
    if (B) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.uniform1i(prog.ort.b, 1); }
    gl.uniform2f(prog.ort.t, 1 / raster.b, 1 / raster.h); gl.uniform4f(prog.ort.q, ...sichtfeld);
    gl.uniform1f(prog.ort.s, seite); gl.uniform1f(prog.ort.d, w.d ?? dt); gl.uniform1f(prog.ort.k, w.k ?? 1); gl.uniform1f(prog.ort.g, w.g ?? 0); gl.uniform1f(prog.ort.f, samen); gl.uniform1f(prog.ort.z, w.z ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const front = () => 0.1 + 0.86 * Math.min(1, anteil / 0.64);
  function schritt() {
    zeit += dt;
    male(P.trage, v.hinten, v.vorn, v.vorn, { k: Math.exp(-0.5 * dt) }); v.tausche();
    const jetzt = front();
    male(P.loeseAus, c.hinten, c.vorn, bild, { k: jetzt, g: vorher, d: dunkel }); c.tausche();
    vorher = jetzt;
    male(P.treibe, v.hinten, v.vorn, c.vorn, { z: zeit * 0.9 }); v.tausche();
    male(P.wirbel, wi, v.vorn);
    male(P.verstaerke, v.hinten, v.vorn, wi, { k: 5 }); v.tausche();
    male(P.divergenz, di, v.vorn);
    for (let i = 0; i < DRUCK; i++) { male(P.loese, dr.hinten, dr.vorn, di); dr.tausche(); }
    male(P.ziehe, v.hinten, v.vorn, dr.vorn); v.tausche();
    male(P.trageRauch, c.hinten, c.vorn, v.vorn, { k: Math.exp(-0.28 * dt), g: 1 - Math.exp(-2 * dt) }); c.tausche();
  }
  function zeichne() {
    const x = Math.min(1, Math.max(0, (anteil - 0.7) / 0.3));
    male(P.zeige, null, bild, c.vorn, { k: front(), g: 1 - x * x * (3 - 2 * x), d: dunkel, raster: c.vorn });
  }
  return {
    groesse(b, h) { canvas.width = b; canvas.height = h; const s = b / h; if (Math.abs(s - seite) > 0.01) { seite = s; baue(); this.halt(); } else if (bild && anteil < 1) zeichne(); },
    beginne({ bild: quelle, dauer: sekunden, dunkel: ab = 0, x = 50, y = 50 }) {
      if (!bild) bild = { tex: textur(), b: 1, h: 1 };
      gl.bindTexture(gl.TEXTURE_2D, bild.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
      bild.b = quelle.width; bild.h = quelle.height;
      const teil = ausschnitt(quelle, { width: seite, height: 1 }, x, y);
      sichtfeld = [teil.width, teil.height, teil.x, teil.y];
      dauer = Math.max(0.05, sekunden); dunkel = ab; anteil = 0; vorher = 0; samen = Math.random() * 50; zeit = 0;
      wische();
      zeichne();
    },
    weiter(sekunden) {
      if (anteil >= 1 || !bild) return false;
      const ganz = sekunden / dauer * 5, n = Math.max(1, Math.ceil(ganz / TAKT - 1e-6)), je = sekunden / dauer / n;
      dt = ganz / n;
      for (let i = 0; i < n && anteil < 1; i++) { anteil = Math.min(1, anteil + je); schritt(); }
      if (anteil >= 1) { this.halt(); return false; }
      zeichne();
      return true;
    },
    dunkel(d) { dunkel = d; },
    halt() { anteil = 1; if (bild) { gl.deleteTexture(bild.tex); bild = null; } if (c) wische(); },
    ende() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

// "bild" erst nach zwei Bildern melden, vorher ist die Fläche noch unsichtbar.
function bildRauchLaeufer(motorBau, planen, abbrechen, melde) {
  let motor = null, raf = 0, zuletzt = 0, nr = 0;
  const stopp = () => { if (raf) abbrechen(raf); raf = 0; };
  function bild(jetzt) {
    raf = planen(bild);
    if (jetzt - zuletzt < 6) return;
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    if (!motor.weiter(dt)) { stopp(); melde({ nr, was: 'fertig' }); }
  }
  return function befehl(m) {
    if (m.canvas) {
      motor = motorBau(m.canvas);
      if (!motor) return melde({ was: 'unmoeglich' });
      m.canvas.addEventListener?.('webglcontextlost', () => melde({ was: 'verloren' }));
    }
    if (!motor) return;
    if (m.b) motor.groesse(m.b, m.h);
    if (m.dunkel != null) motor.dunkel(m.dunkel);
    if (m.halt) { stopp(); motor.halt(); }
    if (m.beginne) {
      stopp();
      nr = m.nr;
      motor.beginne(m.beginne);
      m.beginne.bild.close?.();
      raf = planen(() => { raf = planen(t => { melde({ nr, was: 'bild' }); zuletzt = t; raf = planen(bild); }); });
    }
  };
}

function zeichneRauchbild(ctx, b, h) {
  const c = document.createElement('canvas');
  const m = rauchMotor(c, { hoehe: h, gitter: 64, druck: 10, takt: 1 / 30 });
  if (!m) return;
  m.groesse(b, h); m.staerke(0.9);
  m.weiter(5.2);
  ctx.drawImage(c, 0, 0);
  m.ende();
}

function zeichneRauchmaske(ctx, b, h) {
  const grob = rauschfeld(b, h, 3, 9, 5, 5, 0.58);
  const fein = rauschfeld(b, h, 9, 27, 3, 9, 0.5);
  const bild = ctx.createImageData(b, h);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const w = Math.min(1, Math.max(0, (0.25 - Math.abs(v - 0.5)) / 0.12));
    for (let x = 0; x < b; x++) {
      const i = y * b + x;
      const n = Math.min(1, Math.max(0, 0.5 + (0.7 * grob[i] + 0.3 * fein[i] - 0.5) * 3));
      const g = 0.5 + (0.5 - v) * 4 + (n - 0.5) * 2.6 * w;
      bild.data[i * 4 + 3] = Math.round(glatt(0, 1, g) * 255);
    }
  }
  ctx.putImageData(bild, 0, 0);
}

function zeichneFunken(ctx, b, h, art, seed) {
  const z = zufall(seed);
  const spez = { A: { n: 1500, r: [0.9, 1.9], stern: false }, B: { n: 520, r: [1.8, 3.6], stern: false },
    C: { n: 55, r: [4, 8], stern: true }, D: { n: 10, r: [9, 15], stern: true } }[art];
  const farben = ['255,250,235', '255,236,190', '215,235,255', '255,222,235'];
  const kreis = (x, y, r, stops) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([p, c]) => g.addColorStop(p, c));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  };
  for (let i = 0; i < spez.n; i++) {
    const x = z() * b, y = z() * h, r = spez.r[0] + z() * (spez.r[1] - spez.r[0]);
    const f = farben[Math.floor(z() * farben.length)], a = 0.6 + z() * 0.4;
    kreis(x, y, r * 3.4, [[0, 'rgba(40,30,70,0.32)'], [1, 'rgba(40,30,70,0)']]);
    kreis(x, y, r * 2.6, [[0, 'rgba(' + f + ',' + a + ')'], [0.3, 'rgba(' + f + ',' + a * 0.5 + ')'], [1, 'rgba(' + f + ',0)']]);
    if (spez.stern) {
      const L = r * 3.8, w = r * 0.3;
      ctx.save(); ctx.translate(x, y); ctx.rotate((z() - 0.5) * 0.5);
      ctx.fillStyle = 'rgba(' + f + ',' + a + ')';
      for (const [dx, dy] of [[0, 1], [1, 0]]) {
        ctx.beginPath(); ctx.moveTo(-dx * L, -dy * L); ctx.lineTo(dy * w, dx * w); ctx.lineTo(dx * L, dy * L); ctx.lineTo(-dy * w, -dx * w); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    kreis(x, y, r * 0.7, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0.7)']]);
  }
}

function zeichneSchnee(ctx, b, h, art, seed) {
  const z = zufall(seed);
  const spez = { fern: { n: 620, r: [1.0, 1.9], a: 0.75 }, mitte: { n: 260, r: [1.9, 3.4], a: 0.85 }, nah: { n: 55, r: [4.5, 8.5], a: 0.8 } }[art];
  const flocke = (x, y, r, a) => {
    const mal = (rr, stops) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      stops.forEach(([p, c]) => g.addColorStop(p, c));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.fill();
    };
    mal(r * 1.9, [[0, 'rgba(70,95,140,0.26)'], [1, 'rgba(70,95,140,0)']]);
    mal(r, [[0, 'rgba(255,255,255,' + a + ')'], [0.55, 'rgba(255,255,255,' + a * 0.8 + ')'], [1, 'rgba(255,255,255,0)']]);
  };
  for (let i = 0; i < spez.n; i++) {
    const x = z() * b, y = z() * h, r = spez.r[0] + z() * (spez.r[1] - spez.r[0]), a = spez.a * (0.7 + z() * 0.3);
    for (const dy of [0, -h, h]) if (y + dy > -r * 2 && y + dy < h + r * 2) flocke(x, y + dy, r, a);
  }
}

function zeichneBlatt(ctx, g, variante) {
  const farben = [['#fff6f8', '#ffc4d6'], ['#ffe4ec', '#ff9db9'], ['#ffd9e5', '#f58cae']][variante] || ['#fff6f8', '#ffc4d6'];
  ctx.clearRect(0, 0, g, g);
  ctx.save(); ctx.translate(g / 2, g / 2);
  const grad = ctx.createLinearGradient(0, -g * 0.45, 0, g * 0.46);
  grad.addColorStop(0, farben[0]); grad.addColorStop(1, farben[1]);
  ctx.beginPath();
  ctx.moveTo(0, g * 0.46);
  ctx.bezierCurveTo(g * 0.5, g * 0.3, g * 0.42, -g * 0.36, g * 0.09, -g * 0.45);
  ctx.lineTo(0, -g * 0.33);
  ctx.lineTo(-g * 0.09, -g * 0.45);
  ctx.bezierCurveTo(-g * 0.42, -g * 0.36, -g * 0.5, g * 0.3, 0, g * 0.46);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = g * 0.018; ctx.strokeStyle = 'rgba(200,80,115,0.4)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, g * 0.4); ctx.lineTo(0, -g * 0.18);
  ctx.lineWidth = g * 0.02; ctx.strokeStyle = 'rgba(225,110,145,0.35)'; ctx.stroke();
  ctx.restore();
}

function zeichneLeuchtkaefer(ctx, g, variante) {
  const f = [['255,226,130', '255,190,64'], ['228,255,140', '170,230,86']][variante] || ['255,226,130', '255,190,64'];
  const kreis = (r, stops) => {
    const gr = ctx.createRadialGradient(g / 2, g / 2, 0, g / 2, g / 2, r);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(g / 2, g / 2, r, 0, 6.2832); ctx.fill();
  };
  ctx.clearRect(0, 0, g, g);
  kreis(g * 0.5, [[0, 'rgba(50,30,60,0.24)'], [1, 'rgba(50,30,60,0)']]);
  kreis(g * 0.5, [[0, 'rgba(' + f[0] + ',0.6)'], [0.16, 'rgba(' + f[1] + ',0.45)'], [0.42, 'rgba(' + f[1] + ',0.14)'], [1, 'rgba(' + f[1] + ',0)']]);
  kreis(g * 0.1, [[0, 'rgba(255,255,246,1)'], [0.6, 'rgba(' + f[0] + ',0.92)'], [1, 'rgba(' + f[0] + ',0)']]);
}

function zeichneHerz(ctx, g, variante) {
  const f = [['#ffc2d4', '#ff4f86'], ['#ffd9e3', '#ff7aa8'], ['#ffffff', '#ffb2d0']][variante] || ['#ffc2d4', '#ff4f86'];
  const s = g * 0.4;
  ctx.clearRect(0, 0, g, g);
  ctx.save(); ctx.translate(g / 2, g / 2 + g * 0.03);
  const pfad = () => {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.92);
    ctx.bezierCurveTo(-s * 0.25, s * 0.68, -s * 1.12, s * 0.12, -s * 1.04, -s * 0.4);
    ctx.bezierCurveTo(-s * 0.98, -s * 0.98, -s * 0.3, -s * 1.1, 0, -s * 0.48);
    ctx.bezierCurveTo(s * 0.3, -s * 1.1, s * 0.98, -s * 0.98, s * 1.04, -s * 0.4);
    ctx.bezierCurveTo(s * 1.12, s * 0.12, s * 0.25, s * 0.68, 0, s * 0.92);
    ctx.closePath();
  };
  ctx.shadowColor = 'rgba(70,10,45,0.4)'; ctx.shadowBlur = g * 0.07;
  const grad = ctx.createLinearGradient(-s * 0.6, -s, s * 0.6, s);
  grad.addColorStop(0, f[0]); grad.addColorStop(1, f[1]);
  pfad(); ctx.fillStyle = grad; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = g * 0.018; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; pfad(); ctx.stroke();
  const gl = ctx.createRadialGradient(-s * 0.5, -s * 0.52, 0, -s * 0.5, -s * 0.52, s * 0.42);
  gl.addColorStop(0, 'rgba(255,255,255,0.9)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); pfad(); ctx.clip(); ctx.fillStyle = gl; ctx.fillRect(-s * 1.2, -s * 1.2, s * 2.4, s * 2.4); ctx.restore();
  ctx.restore();
}

function zeichneSternschnuppe(ctx, b, h) {
  const m = h / 2, kopf = b * 0.94;
  ctx.clearRect(0, 0, b, h);
  const keil = (halb, stops) => {
    const gr = ctx.createLinearGradient(0, 0, b, 0);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, m); ctx.lineTo(kopf, m - halb); ctx.lineTo(kopf, m + halb); ctx.closePath(); ctx.fill();
  };
  keil(h * 0.34, [[0, 'rgba(30,40,90,0)'], [1, 'rgba(30,40,90,0.2)']]);
  keil(h * 0.22, [[0, 'rgba(170,200,255,0)'], [0.6, 'rgba(190,210,255,0.16)'], [1, 'rgba(220,232,255,0.34)']]);
  keil(h * 0.085, [[0, 'rgba(210,225,255,0)'], [0.5, 'rgba(225,236,255,0.4)'], [0.9, 'rgba(255,255,255,0.92)'], [1, 'rgba(255,255,255,1)']]);
  ctx.save(); ctx.translate(kopf, m); ctx.scale(1, 0.55);
  const sch = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.9);
  sch.addColorStop(0, 'rgba(255,255,255,0.8)'); sch.addColorStop(0.25, 'rgba(210,225,255,0.3)'); sch.addColorStop(1, 'rgba(210,225,255,0)');
  ctx.fillStyle = sch; ctx.beginPath(); ctx.arc(0, 0, h * 0.9, 0, 6.2832); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(kopf, m, h * 0.075, 0, 6.2832); ctx.fill();
}

function zeichneWassertropfen(ctx, x, y, r, dehn = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, dehn);
  const kreis = (cx, cy, rr, stops) => {
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.fill();
  };
  kreis(r * 0.1, r * 0.34, r * 1.55, [[0.55, 'rgba(0,0,0,0.26)'], [1, 'rgba(0,0,0,0)']]);
  kreis(0, -r * 0.15, r, [[0, 'rgba(255,255,255,0.03)'], [0.65, 'rgba(255,255,255,0.08)'], [0.92, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0.3)']]);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.clip();
  kreis(r * 0.05, r * 0.62, r * 0.75, [[0, 'rgba(255,255,255,0.42)'], [1, 'rgba(255,255,255,0)']]);
  ctx.restore();
  const rand = ctx.createLinearGradient(-r, -r, r, r);
  rand.addColorStop(0, 'rgba(0,0,0,0.38)'); rand.addColorStop(0.5, 'rgba(255,255,255,0.08)'); rand.addColorStop(1, 'rgba(255,255,255,0.7)');
  ctx.lineWidth = Math.max(0.8, r * 0.13); ctx.strokeStyle = rand;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, 6.2832); ctx.stroke();
  ctx.save(); ctx.translate(-r * 0.36, -r * 0.42); ctx.rotate(-0.6); ctx.scale(1, 0.58);
  kreis(0, 0, r * 0.3, [[0, 'rgba(255,255,255,0.98)'], [0.6, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  ctx.restore();
  kreis(r * 0.4, r * 0.45, r * 0.1, [[0, 'rgba(255,255,255,0.65)'], [1, 'rgba(255,255,255,0)']]);
  ctx.restore();
}

function zeichneRegen(ctx, b, h, art, seed) {
  const z = zufall(seed);
  const spez = { A: { dichte: 430, r: [1.3, 2.8], dehn: [1, 1.12] }, B: { dichte: 58, r: [3.6, 8.2], dehn: [1, 1.34] } }[art];
  const n = Math.round(spez.dichte * b * h / 1e6);
  for (let i = 0; i < n; i++) {
    zeichneWassertropfen(ctx, z() * b, z() * h, spez.r[0] + z() * (spez.r[1] - spez.r[0]), spez.dehn[0] + z() * (spez.dehn[1] - spez.dehn[0]));
  }
}

const PIXEL_B = 160, PIXEL_H = 90, PIXEL_BILDER = 28;

function pixelFolge(seed = 17) {
  const z = zufall(seed), N = PIXEL_B * PIXEL_H, steht = new Uint8Array(N).fill(1), folge = [Uint8Array.from(steht)];
  const baueReihe = g => {
    const l = [];
    for (let y = 0; y < PIXEL_H; y += g) for (let x = 0; x < PIXEL_B; x += g) if (steht[y * PIXEL_B + x]) l.push(y * PIXEL_B + x);
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  };
  let weg = 0, g = 0, reihe = [];
  for (let k = 1; k < PIXEL_BILDER - 1; k++) {
    const p = k / (PIXEL_BILDER - 1), ziel = Math.round(N * p), neu = p < 0.45 ? 4 : p < 0.8 ? 2 : 1;
    if (neu !== g) { g = neu; reihe = baueReihe(g); }
    while (weg < ziel && reihe.length) {
      const i = reihe.pop(), x0 = i % PIXEL_B, y0 = (i / PIXEL_B) | 0;
      for (let y = y0; y < Math.min(y0 + g, PIXEL_H); y++) for (let x = x0; x < Math.min(x0 + g, PIXEL_B); x++) if (steht[y * PIXEL_B + x]) { steht[y * PIXEL_B + x] = 0; weg++; }
    }
    folge.push(Uint8Array.from(steht));
  }
  folge.push(new Uint8Array(N));
  return folge;
}

function zeichnePixelmaske(ctx, b, h) {
  const bild = ctx.createImageData(b, h), d = bild.data;
  pixelFolge().forEach((karte, f) => { for (let i = 0; i < karte.length; i++) d[(f * karte.length + i) * 4 + 3] = karte[i] ? 255 : 0; });
  ctx.putImageData(bild, 0, 0);
}

const pixelTexel = (breite, hoehe) => Math.round(Math.max(breite / PIXEL_B, hoehe / PIXEL_H, 1) * 100) / 100;

const TINTE_FLECKEN = 6;
const TINTE_TEXTUREN = ['tinteA', 'tinteB', 'tinteC', 'tinteB', 'tinteC', 'tinteA'];
const TINTE_VERZUG = [0, 0.06, 0.11, 0.17, 0.22, 0.28];

function tintenPlan(seed = 3) {
  const z = zufall(seed), l = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) l.push({ x: (i + 0.2 + z() * 0.6) / 3, y: (j + 0.2 + z() * 0.6) / 2 });
  for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(z() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
  return l;
}

function zeichneTinte(ctx, b, h, seed) {
  const z = zufall(seed), m = b / 2, zw = (lo, hi) => lo + z() * (hi - lo), ZWEI_PI = 6.2832;
  const wellen = Array.from({ length: 6 }, (_, i) => ({ k: i + 2, a: 0.1 / (1 + i * 0.5) * zw(0.6, 1.4), p: zw(0, ZWEI_PI) }));
  const roh = w => wellen.reduce((s, q) => s + q.a * Math.sin(q.k * w + q.p), 1);
  let hoch = 1, tief = 1;
  for (let i = 0; i < 720; i++) { const r = roh(i / 720 * ZWEI_PI); hoch = Math.max(hoch, r); tief = Math.min(tief, r); }
  const f = Math.min(1, 0.2 / Math.max(hoch - 1, 1 - tief, 1e-6)), R = 0.46 * b / 1.2;
  const rad = w => R * (1 + f * (roh(w) - 1));
  ctx.clearRect(0, 0, b, h);
  ctx.filter = 'blur(' + (b * 0.008).toFixed(1) + 'px)';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  for (let i = 0; i <= 360; i++) { const w = i / 360 * ZWEI_PI, r = rad(w); i ? ctx.lineTo(m + Math.cos(w) * r, m + Math.sin(w) * r) : ctx.moveTo(m + r, m); }
  ctx.closePath(); ctx.fill();
  const n = 4 + Math.floor(z() * 3);
  for (let i = 0; i < n; i++) {
    const w = (i + zw(0.1, 0.9)) / n * ZWEI_PI, br = zw(0.1, 0.17), r0 = rad(w) * 0.9, spitze = b * zw(0.43, 0.485), bog = zw(-0.35, 0.35);
    const pt = (ww, r) => [m + Math.cos(ww) * r, m + Math.sin(ww) * r];
    const [ax, ay] = pt(w - br, r0), [cx, cy] = pt(w + br, r0), [sx, sy] = pt(w + bog * 0.3, spitze), [kx, ky] = pt(w + bog * 0.5 - br * 0.4, (r0 + spitze) / 2), [lx, ly] = pt(w + bog * 0.5 + br * 0.4, (r0 + spitze) / 2);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(kx, ky, sx, sy); ctx.quadraticCurveTo(lx, ly, cx, cy); ctx.closePath(); ctx.fill();
  }
  for (let i = 0, t = 5 + Math.floor(z() * 5); i < t; i++) {
    const w = zw(0, ZWEI_PI), r = Math.min(rad(w) * zw(1.04, 1.18), b * 0.46), tr = b * zw(0.012, 0.03);
    ctx.beginPath(); ctx.arc(m + Math.cos(w) * r, m + Math.sin(w) * r, tr, 0, ZWEI_PI); ctx.fill();
  }
  ctx.filter = 'none';
}

function schneidePolygon(pts, b, h) {
  let aus = pts;
  const kante = (innen, schnitt) => {
    const eing = aus; aus = [];
    eing.forEach((p, i) => {
      const q = eing[(i + 1) % eing.length], pin = innen(p), qin = innen(q);
      if (pin) aus.push(p);
      if (pin !== qin) aus.push(schnitt(p, q));
    });
  };
  kante(p => p[0] >= 0, (p, q) => [0, p[1] + (q[1] - p[1]) * (0 - p[0]) / (q[0] - p[0])]);
  if (aus.length) kante(p => p[0] <= b, (p, q) => [b, p[1] + (q[1] - p[1]) * (b - p[0]) / (q[0] - p[0])]);
  if (aus.length) kante(p => p[1] >= 0, (p, q) => [p[0] + (q[0] - p[0]) * (0 - p[1]) / (q[1] - p[1]), 0]);
  if (aus.length) kante(p => p[1] <= h, (p, q) => [p[0] + (q[0] - p[0]) * (h - p[1]) / (q[1] - p[1]), h]);
  return aus;
}
const polygonFlaeche = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

function scherbenPlan(b, h, seed = 9) {
  const z = zufall(seed), zw = (lo, hi) => lo + z() * (hi - lo), ZWEI_PI = 6.2832;
  const ix = b * zw(0.3, 0.7), iy = h * zw(0.28, 0.62);
  const dmax = Math.max(Math.hypot(ix, iy), Math.hypot(b - ix, iy), Math.hypot(ix, h - iy), Math.hypot(b - ix, h - iy));
  const RINGE = [0.06, 0.14, 0.25, 0.38, 0.53, 0.7, 0.88, 1.08, 1.3], STRAHLEN = 11, a0 = zw(0, ZWEI_PI);
  const punkt = RINGE.map(rr => Array.from({ length: STRAHLEN }, (_, i) => {
    const w = a0 + (i + zw(-0.3, 0.3)) / STRAHLEN * ZWEI_PI, r = rr * dmax * zw(0.88, 1.12);
    return [ix + Math.cos(w) * r, iy + Math.sin(w) * r];
  }));
  const zellen = [];
  for (let i = 0; i < STRAHLEN; i++) {
    const j = (i + 1) % STRAHLEN;
    zellen.push([[ix, iy], punkt[0][i], punkt[0][j]]);
    for (let k = 1; k < RINGE.length; k++) zellen.push([punkt[k - 1][i], punkt[k][i], punkt[k][j], punkt[k - 1][j]]);
  }
  const plan = [];
  for (const zelle of zellen) {
    const pts = schneidePolygon(zelle, b, h);
    if (pts.length < 3 || polygonFlaeche(pts) < 40) continue;
    const sx = pts.reduce((s, p) => s + p[0], 0) / pts.length, sy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const gross = pts.map(p => { const d = Math.hypot(p[0] - sx, p[1] - sy) || 1; return [p[0] + (p[0] - sx) / d * 0.8, p[1] + (p[1] - sy) / d * 0.8]; });
    const x0 = Math.floor(Math.min(...gross.map(p => p[0]))), y0 = Math.floor(Math.min(...gross.map(p => p[1])));
    const x1 = Math.ceil(Math.max(...gross.map(p => p[0]))), y1 = Math.ceil(Math.max(...gross.map(p => p[1])));
    const abstand = Math.min(1, Math.hypot(sx - ix, sy - iy) / dmax);
    plan.push({
      pts: gross.map(p => [Math.round((p[0] - x0) * 10) / 10, Math.round((p[1] - y0) * 10) / 10]),
      x: x0, y: y0, w: x1 - x0, h: y1 - y0, ox: Math.round(sx - x0), oy: Math.round(sy - y0),
      dx: Math.round((sx - ix) / dmax * b * 0.14 + zw(-0.05, 0.05) * b), dy: Math.round(h * zw(0.5, 1.1)),
      dr: Math.round((z() < 0.5 ? -1 : 1) * zw(25, 140)),
      beginn: Math.round((0.04 + 0.34 * Math.pow(abstand, 0.9) + zw(0, 0.03)) * 1000) / 1000, dauer: 0.58
    });
  }
  return plan;
}

const TEXTUR_BAU = {
  rauchMaske: () => ({ b: 256, h: 768, zeichne: zeichneRauchmaske }),
  pixelMaske: () => ({ b: PIXEL_B, h: PIXEL_H * PIXEL_BILDER, zeichne: zeichnePixelmaske }),
  tinteA: () => ({ b: 512, h: 512, zeichne: (c, b, h) => zeichneTinte(c, b, h, 71) }),
  tinteB: () => ({ b: 512, h: 512, zeichne: (c, b, h) => zeichneTinte(c, b, h, 72) }),
  tinteC: () => ({ b: 512, h: 512, zeichne: (c, b, h) => zeichneTinte(c, b, h, 73) }),
  rauchBild: () => ({ b: 360, h: 226, zeichne: zeichneRauchbild }),
  glitzerA: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'A', 11) }),
  glitzerB: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'B', 23) }),
  glitzerC: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'C', 37) }),
  glitzerD: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneFunken(c, b, h, 'D', 51) }),
  schneeFern: m => ({ b: m.b, h: Math.round(m.h * 0.6), zeichne: (c, b, h) => zeichneSchnee(c, b, h, 'fern', 5) }),
  schneeMitte: m => ({ b: m.b, h: Math.round(m.h * 0.6), zeichne: (c, b, h) => zeichneSchnee(c, b, h, 'mitte', 6) }),
  schneeNah: m => ({ b: m.b, h: Math.round(m.h * 0.6), zeichne: (c, b, h) => zeichneSchnee(c, b, h, 'nah', 7) }),
  blatt0: () => ({ b: 96, h: 96, zeichne: (c, b) => zeichneBlatt(c, b, 0) }),
  blatt1: () => ({ b: 96, h: 96, zeichne: (c, b) => zeichneBlatt(c, b, 1) }),
  blatt2: () => ({ b: 96, h: 96, zeichne: (c, b) => zeichneBlatt(c, b, 2) }),
  leuchtA: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneLeuchtkaefer(c, b, 0) }),
  leuchtB: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneLeuchtkaefer(c, b, 1) }),
  herz0: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneHerz(c, b, 0) }),
  herz1: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneHerz(c, b, 1) }),
  herz2: () => ({ b: 128, h: 128, zeichne: (c, b) => zeichneHerz(c, b, 2) }),
  sternschnuppe: () => ({ b: 512, h: 32, zeichne: zeichneSternschnuppe }),
  regenA: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneRegen(c, b, h, 'A', 41) }),
  regenB: m => ({ b: m.b, h: m.h, zeichne: (c, b, h) => zeichneRegen(c, b, h, 'B', 43) }),
  regenTropfen: () => ({ b: 96, h: 96, zeichne: c => zeichneWassertropfen(c, 48, 48, 24, 1) })
};

