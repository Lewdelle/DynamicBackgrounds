// Darf auf nichts außerhalb zugreifen, weil der Quelltext als Ganzes in einen Worker geht.
function glutMotor(canvas, { gitter: GH = 150, druck: DRUCK = 26, takt: TAKT = 1 / 60 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const genau = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear') && gl.getExtension('EXT_float_blend');
  const kopf = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b;uniform vec2 t;uniform float s,d,k,f,z;uniform vec3 m;uniform vec4 v;';
  const shader = (art, text) => { const x = gl.createShader(art); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const vert = shader(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
  const programm = text => {
    const p = gl.createProgram();
    gl.attachShader(p, vert); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, kopf + text)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const ort = {};
    for (const n of ['a', 'b', 't', 's', 'd', 'k', 'f', 'z', 'm', 'v', 'n', 'i', 'j']) ort[n] = gl.getUniformLocation(p, n);
    return { p, ort };
  };
  const ortVon = (p, namen) => Object.fromEntries(namen.map(n => [n, gl.getUniformLocation(p, n)]));
  const RAUM = '.3', LUFT = 230;
  const FAHNE = 96, FL = 300, FQ = 64;
  const baueFahne = abgabe => {
    const p = gl.createProgram(), vtext = '#version 300 es\nprecision highp float;uniform vec4 K[96];uniform vec4 w,h,r,zi;uniform vec3 v;uniform float s;out float G,A,D;vec4 k(int i){return K[clamp(i,0,95)];}vec3 F(float y,float g){int i=int(floor(y));float f=y-float(i);vec4 p0=k(i-1),p1=k(i),p2=k(i+1),p3=k(i+2);vec4 P=.5*(2.*p1+(p2-p0)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(3.*p1-p0-3.*p2+p3)*f*f*f);float a=max(v.x-P.z,0.);vec2 d=normalize(mix(r.xy,r.zw,smoothstep(0.,1.6,a)));vec2 o=vec2(d.y,-d.x);float t=P.z*v.z+w.z,m=smoothstep(.0,w.w,a),W=max(P.w,.0004);float S=sin(t*2.1+g*2.2)*.46+sin(t*3.7+g*3.9+1.7)*.3+sin(t*6.1-g*5.3+.6)*.17*m+sin(t*9.7+g*7.1+2.2)*.04*m;float H=sin(t*2.9+g*2.7+4.)*.5+sin(t*5.3-g*4.6+.9)*.3+sin(t*8.3+g*6.4)*.16*m;vec2 X=P.xy*vec2(s,1.)+o*W*mix(g*.9,S+g*.32,m)+d*W*H*.85*m*m;return vec3(X,P.z);}void main(){int c=gl_VertexID/6,n=gl_VertexID-c*6,N=int(h.y),a=c/N,b=c-a*N;int da=(n==1||n==2||n==4)?1:0,db=(n==2||n==4||n==5)?1:0;float y=float(a+da)/h.x*v.y,g=float(b+db)/h.y*2.-1.;vec3 X=F(y,g),g1=F(y,g+.025),g0=F(y,g-.025),y1=F(y+.3,g),y0=F(max(y-.3,0.),g);vec2 dg=(g1-g0).xy/.05,dt=(y1-y0).xy/max(y0.z-y1.z,.012);D=1./(abs(dg.x*dt.y-dg.y*dt.x)+w.x+w.y*smoothstep(.1,3.,v.x-X.z));A=max(v.x-X.z,0.);if(h.w>0.){float E=(X.z-h.z)/h.w;D*=E<=0.||E>=1.?0.:smoothstep(0.,.06,E)*(1.-.25*E)*(1.-smoothstep(.6,1.,E));}G=g;gl_Position=vec4(X.xy*zi.xy+zi.zw,0.,1.);}';
    const ftext = abgabe ? '#version 300 es\nprecision highp float;in float G,A,D;out vec4 o;uniform vec3 n,u;void main(){float x=clamp((A-.33*u.x)/(.67*u.x),0.,1.),d=D*u.y*smoothstep(0.,.3,1.-G*G)*6.*x*(1.-x)/(.67*u.x)*u.z;o=vec4(n.xy*min(d,.5),0.,0.);}' : '#version 300 es\nprecision highp float;in float G,A,D;out vec4 o;uniform vec3 n,u;void main(){float d=D*u.y*smoothstep(0.,.3,1.-G*G)*(1.-smoothstep(.33*u.x,u.x,A))*smoothstep(0.,.05,A);float a=clamp(1.-exp(-d),0.,.85)*u.z;vec3 C=mix(vec3(.76,.8,.87),vec3(1.),clamp(.2+d*.9,0.,1.))*n;o=vec4(C*a,a);}';
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vtext)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, ftext)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, ort: ortVon(p, ['K', 'w', 'h', 'r', 'zi', 'v', 's', 'n', 'u']) };
  };
  const fahnenBild = baueFahne(false), fahnenAbgabe = baueFahne(true);
  const RING_N = 96, RING_Q = 8;
  const baueRing = abgabe => {
    const p = gl.createProgram(), von = abgabe ? fahnenAbgabe : fahnenBild;
    const vtext = '#version 300 es\nprecision highp float;uniform vec4 c,e,q,zi;out float G,A,D;vec2 P(float f){float w=1.+c.w*(.6*sin(3.*f+q.z)+.4*sin(5.*f-q.z*1.3+1.7)+.25*sin(2.*f+q.z*.7+4.));return(e.xy*cos(f)+e.zw*sin(f))*w;}void main(){int h=gl_VertexID/6,n=gl_VertexID-h*6,a=h/' + RING_Q + ',b=h-a*' + RING_Q + ';int da=(n==1||n==2||n==4)?1:0,db=(n==2||n==4||n==5)?1:0;float f=float(a+da)/' + RING_N + '.*6.2831853,g=float(b+db)/' + RING_Q + '.*2.-1.;vec2 T=(P(f+.02)-P(f-.02))/.04;vec2 N=vec2(T.y,-T.x)/(length(T)+1e-4)*sign(e.x*e.w-e.y*e.z);float W=c.z*(1.+.3*sin(2.*f+q.z*.8+2.)+.15*sin(4.*f-q.z));vec2 X=c.xy+P(f)+N*W*g;D=(1.+.3*sin(3.*f+q.z*1.1)+.2*sin(7.*f-q.z*.7))/(W+.004);A=q.y;G=g;gl_Position=vec4(X*zi.xy+zi.zw,0.,1.);}';
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vtext));
    gl.attachShader(p, gl.getAttachedShaders(von.p).find(s => gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, ort: ortVon(p, ['c', 'e', 'q', 'zi', 'n', 'u']) };
  };
  const ringBild = baueRing(false), ringAbgabe = baueRing(true);
  const FUNKEN = 48;
  const funkenProg = (() => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;uniform vec4 S[' + FUNKEN + '];out float B;void main(){vec4 q=S[gl_VertexID];B=q.w;gl_PointSize=q.z;gl_Position=vec4(q.x*2.-1.,q.y*2.-1.,0.,1.);}'));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in float B;out vec4 o;void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c),a=exp(-r*4.5)*smoothstep(1.,.6,r);vec3 C=mix(vec3(1.,.3,.06),vec3(1.,.88,.45),clamp(B*B,0.,1.));o=vec4(C*a*B,0.);}'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, ort: ortVon(p, ['S']) };
  })();
  const funkenFeld = new Float32Array(FUNKEN * 4);
  const N = 'vec2 g2(vec2 p){float n=sin(dot(p,vec2(127.1,311.7)))*43758.5453;float w=fract(n)*6.2832+z*(.6+fract(n*7.3)*1.2);return vec2(cos(w),sin(w));}float N(vec2 p){vec2 i=floor(p),q=fract(p),w=q*q*q*(q*(q*6.-15.)+10.);return mix(mix(dot(g2(i),q),dot(g2(i+vec2(1.,0.)),q-vec2(1.,0.)),w.x),mix(dot(g2(i+vec2(0.,1.)),q-vec2(0.,1.)),dot(g2(i+vec2(1.,1.)),q-vec2(1.,1.)),w.x),w.y);}';
  const K = N + 'vec2 K(vec2 p){float e=.05;return vec2(N(p+vec2(0.,e))-N(p-vec2(0.,e)),N(p-vec2(e,0.))-N(p+vec2(e,0.)))/(2.*e);}';
  const STROM = K + 'uniform vec3 n,j;float E(float a){return a<=0.||a>=1.?0.:smoothstep(0.,.07,a)*(1.-.22*a)*(1.-smoothstep(.62,1.,a));}float alter(float x){float q=clamp(x/m.z,0.,1.22);return v.z*q/(1.25-q);}float breit(float x,float t){return v.w+k*max(x,0.)+j.x*t*t/(t*t+1.2);}float S(out float t){vec2 p=(u-m.xy)*vec2(s,1.),Q=vec2(-v.y,v.x);float x=dot(p,v.xy);t=alter(x);float b=breit(x,min(t,4.)),a=smoothstep(.02,.45,x/m.z);p.y-=j.y*min(t,3.)*min(t,3.);vec2 g=p-v.xy*z*.12*m.z;p+=(K(g/(b*2.6+.02)+n.z)*.62+K(g/(b*1.1+.012)+n.z*1.7)*.3+K(g/(b*.45+.008)+n.z*.6)*.12)*b*.5*a;x=dot(p,v.xy);float y=dot(p,Q);t=alter(x);b=breit(x,min(t,4.));float h=y/b;vec2 l=vec2((f-t)*3.4+n.z,h*.9+n.z*.3);l+=vec2(N(l*.9),N(l*.9+7.))*.6*a;float r=.55+N(l*vec2(1.,1.2))*1.0+N(l*vec2(2.1,2.6)+3.)*.55+N(l*vec2(4.2,5.6)+9.)*.28;float c=exp(-h*h*mix(1.9,1.15,a));return E((f-t)/n.x)*c*mix(1.,smoothstep(.02,1.02,r),a*j.z)*pow(v.w/b,.36)*smoothstep(-v.w,v.w*.6,x)*n.y;}';
  const P = {
    trage: programm('void main(){vec2 w=texture(b,u).xy;o=vec4(texture(a,u-d*w/vec2(s,1.)).xy*k,0.,1.);}'),
    strahl: programm(K + 'uniform vec3 n;void main(){vec4 w=texture(a,u);vec2 p=(u-m.xy)*vec2(s,1.);float x=dot(p,v.xy),y=dot(p,vec2(-v.y,v.x)),q=clamp(x/m.z,0.,1.),b=v.w+k*max(x,0.);float U=v.z*(1.-.9*pow(q,1.25)),g=smoothstep(-b,b*.3,x)*(1.-smoothstep(f*.75,f+b,x))*(1.-smoothstep(.7,1.12,x/m.z));float h=g*exp(-y*y/(b*b)),j=g*exp(-y*y/(b*b*2.5));vec2 l=p*(1./(v.w*2.+k*m.z*.6+.03)),o2=p*17.;l=K(l+n.z)*.5+K(o2+n.z*.7)*.5;o=vec4(mix(w.xy,v.xy*U,h*(1.-exp(-d*n.x)))+l*j*v.z*q*n.y*d,w.z,1.);}'),
    quelle: programm('void main(){vec4 w=texture(a,u);vec2 p=(u-m.xy)*vec2(s,1.);w.z+=k*exp(-dot(p,p)/(m.z*m.z));o=w;}'),
    trageDunst: programm(K + 'vec4 cr(vec2 q){vec2 x=q/t-.5,f=fract(x),c=floor(x)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 p0=(c-1.)*t,p1=(c+w2/w)*t,p2=(c+2.)*t;float S=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;return (texture(a,vec2(p1.x,p0.y))*w.x*w0.y+texture(a,vec2(p0.x,p1.y))*w0.x*w.y+texture(a,p1)*w.x*w.y+texture(a,vec2(p2.x,p1.y))*w3.x*w.y+texture(a,vec2(p1.x,p2.y))*w.x*w3.y)/S;}void main(){vec2 F=vec2(s,1.)+2.*' + RAUM + ',p=u*F-' + RAUM + ',S=p/vec2(s,1.);vec2 w=texture(b,clamp(S,0.,1.)).xy*step(0.,S.x)*step(S.x,1.)*step(0.,S.y)*step(S.y,1.)+(K(p*1.15+3.)*.026+K(p*2.9)*.017+K(p*6.7+8.)*.012+K(p*14.)*.007)*(.25+.75*f)+(max(-p,0.)-max(p-vec2(s,1.),0.))*.16;vec2 q=clamp(u-d*w/F,t*.5,1.-t*.5),h=t*.5;vec4 A=texture(a,q-h),B=texture(a,q+h),C=texture(a,q+vec2(h.x,-h.y)),D=texture(a,q+vec2(-h.x,h.y));vec2 e=t*2.6,g=t*6.;vec4 M=(texture(a,q+vec2(e.x,0.))+texture(a,q-vec2(e.x,0.))+texture(a,q+vec2(0.,e.y))+texture(a,q-vec2(0.,e.y)))*.25;o=mix(clamp(cr(q),min(min(A,B),min(C,D)),max(max(A,B),max(C,D))),mix(M,(texture(a,q+vec2(g.x,g.y))+texture(a,q-vec2(g.x,g.y))+texture(a,q+vec2(g.x,-g.y))+texture(a,q+vec2(-g.x,g.y)))*.25,.35),1.-exp(-d*(.28+.62*f)))*k;}'),
    schiebe: programm('void main(){vec4 w=texture(a,u);vec2 p=(u-m.xy)*vec2(s,1.);w.xy+=v.xy*exp(-dot(p,p)/(m.z*m.z));o=w;}'),
    wirbel: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).y-texture(a,u-vec2(t.x,0.)).y-texture(a,u+vec2(0.,t.y)).x+texture(a,u-vec2(0.,t.y)).x)*.5/t.y,0.,0.,1.);}'),
    verstaerke: programm('void main(){vec4 w=texture(a,u);float l=abs(texture(b,u-vec2(t.x,0.)).x),r=abs(texture(b,u+vec2(t.x,0.)).x),n=abs(texture(b,u+vec2(0.,t.y)).x),q=abs(texture(b,u-vec2(0.,t.y)).x),c=texture(b,u).x;vec2 g=vec2(n-q,l-r);g/=length(g)+1e-3;o=vec4(w.xy+g*c*k*t.y*d,w.z,1.);}'),
    divergenz: programm('void main(){o=vec4((texture(a,u+vec2(t.x,0.)).x-texture(a,u-vec2(t.x,0.)).x+texture(a,u+vec2(0.,t.y)).y-texture(a,u-vec2(0.,t.y)).y)*.5/t.y-texture(a,u).z,0.,0.,1.);}'),
    loese: programm('void main(){o=vec4((texture(a,u-vec2(t.x,0.)).x+texture(a,u+vec2(t.x,0.)).x+texture(a,u-vec2(0.,t.y)).x+texture(a,u+vec2(0.,t.y)).x-texture(b,u).x*t.y*t.y)*.25,0.,0.,1.);}'),
    ziehe: programm('void main(){vec4 w=texture(a,u);o=vec4(w.xy-vec2(texture(b,u+vec2(t.x,0.)).x-texture(b,u-vec2(t.x,0.)).x,texture(b,u+vec2(0.,t.y)).x-texture(b,u-vec2(0.,t.y)).x)*.5/t.y,w.z,1.);}'),
    wand: programm('void main(){vec4 w=texture(a,u);vec2 q=smoothstep(vec2(0.),1.5*t,min(u,1.-u)-t*.5);o=vec4(w.xy*q,w.z,1.);}'),
    glut: programm('void main(){vec2 p=(u-m.xy)*vec2(s,1.);float r=length(p)/m.z,n=fract(sin(dot(floor(p*900.),vec2(12.9,78.2)))*43758.5);float e=exp(-r*r*2.2)*(.75+.35*n),g=exp(-r*1.05)*.34+exp(-r*.22)*.07;o=vec4((vec3(1.,.42,.1)*e+vec3(1.,.2,.04)*g+vec3(1.,.85,.5)*pow(e,4.)*.7)*k,0.);}'),
    zeige: programm('uniform vec3 n;vec2 R(vec2 q){return (q*vec2(s,1.)+' + RAUM + ')/(vec2(s,1.)+2.*' + RAUM + ');}void main(){vec2 q=R(u),e=t*1.1,l=t*2.5;vec4 T=texture(a,q)*.4+(texture(a,q+e)+texture(a,q-e)+texture(a,q+vec2(e.x,-e.y))+texture(a,q+vec2(-e.x,e.y)))*.15;vec2 L=texture(a,q+vec2(-l.x,l.y)).xy-texture(a,q+vec2(l.x,-l.y)).xy;vec2 i=clamp(L*-.9,-1.,1.);float A=1.-exp(-T.x*1.1),B=1.-exp(-T.y*1.1);vec3 F=mix(vec3(.72,.75,.81),vec3(.97,.98,1.),clamp(.6+i.x*.45+T.x*.2,0.,1.))*m,G=mix(vec3(.72,.75,.81),vec3(.97,.98,1.),clamp(.6+i.y*.45+T.y*.2,0.,1.))*n;float S=1.-(1.-A)*(1.-B);vec3 C=F*A*(1.-B)+G*B;float y=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;S=clamp(S*k+y/255.*step(.002,S),0.,.94);o=vec4(C*k,S);}'),
    strom: programm(STROM + 'uniform vec3 i;void main(){float t,D=S(t);D*=1.-smoothstep(.28,.95,t);float A=1.-exp(-D*2.1);float h=clamp(.55+D*.32,0.,1.);o=vec4(mix(vec3(.6,.63,.71),vec3(.98,.985,1.),h)*i*A,A);}'),
    kopie: programm('void main(){o=texture(a,u);}'),
    ueber: programm('void main(){vec2 e=t*.9;o=texture(a,u)*.28+(texture(a,u+vec2(e.x,0.))+texture(a,u-vec2(e.x,0.))+texture(a,u+vec2(0.,e.y))+texture(a,u-vec2(0.,e.y)))*.12+(texture(a,u+e)+texture(a,u-e)+texture(a,u+vec2(e.x,-e.y))+texture(a,u+vec2(-e.x,e.y)))*.06;}')
  };
  const puffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const feld = (b, h, art) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [n, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, w);
    const [innen, form] = art === 1 ? [gl.R16F, gl.RED] : art === 2 ? [gl.RG16F, gl.RG] : art === 32 ? [gl.RG32F, gl.RG] : art === 8 ? [gl.RGBA8, gl.RGBA] : [gl.RGBA16F, gl.RGBA];
    gl.texImage2D(gl.TEXTURE_2D, 0, innen, b, h, 0, form, art === 8 ? gl.UNSIGNED_BYTE : art === 32 ? gl.FLOAT : gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, b, h };
  };
  const paar = (b, h, art) => { const x = { vorn: feld(b, h, art), hinten: feld(b, h, art), tausche() { [x.vorn, x.hinten] = [x.hinten, x.vorn]; } }; return x; };
  let v, du, dr, di, wi, wo, akku, glatt, bildDauer = 1 / 60, seite = 0, staerke = 0.8, dt = TAKT;
  let artMund = null, artGlut = null;
  let punkte = [], aktiv = false, uhr = 0, glueh = 0, farbe = [1, 1, 1], farbeGlut = [0.78, 0.87, 1], abstand = 18, verweilen = 120, verteilen = 1, tempo = 1, uhrEcht = 0, vollGlut = 0, vollMund = 0;
  const felder = () => [v?.vorn, v?.hinten, du?.vorn, du?.hinten, dr?.vorn, dr?.hinten, di, wi, wo, akku].filter(Boolean);
  function baue() {
    for (const x of felder()) { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fb); }
    const gb = Math.round(GH * seite);
    v = paar(gb, GH, 4); dr = paar(gb, GH, 1); di = feld(gb, GH, 1); wi = feld(gb, GH, 1);
    // Volle Genauigkeit: Mit halber wäre der Rauch nach einer Minute weg.
    du = paar(Math.round((seite + 2 * RAUM) * LUFT), Math.round((1 + 2 * RAUM) * LUFT), genau ? 32 : 2);
    wo = feld(Math.round(720 * seite), 720, 8);
    akku = feld(wo.b, wo.h, 4);
    if (glatt) { gl.deleteRenderbuffer(glatt.rb); gl.deleteFramebuffer(glatt.fb); }
    glatt = { rb: gl.createRenderbuffer(), fb: gl.createFramebuffer() };
    gl.bindRenderbuffer(gl.RENDERBUFFER, glatt.rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, wo.b, wo.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, glatt.fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, glatt.rb);
  }
  function male(prog, ziel, A, B, w = {}) {
    gl.useProgram(prog.p);
    const bez = ziel || { fb: null, b: canvas.width, h: canvas.height };
    gl.bindFramebuffer(gl.FRAMEBUFFER, bez.fb); gl.viewport(0, 0, bez.b, bez.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(prog.ort.a, 0);
    if (B) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.uniform1i(prog.ort.b, 1); }
    gl.uniform2f(prog.ort.t, 1 / A.b, 1 / A.h); gl.uniform1f(prog.ort.s, seite); gl.uniform1f(prog.ort.d, dt);
    gl.uniform1f(prog.ort.k, w.k ?? 1); gl.uniform1f(prog.ort.f, w.f ?? 0); gl.uniform1f(prog.ort.z, w.z ?? 0);
    if (w.m) gl.uniform3f(prog.ort.m, ...w.m);
    if (w.v) gl.uniform4f(prog.ort.v, ...w.v);
    for (const x of ['n', 'i', 'j']) if (w[x]) gl.uniform3f(prog.ort[x], ...w[x]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function inLuft(prog, w) { male(prog, v.hinten, v.vorn, null, w); v.tausche(); }
  const weich = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const zufall = (a, b) => a + (b - a) * Math.random();
  // Höher schaukeln sich Zacken in Rastergröße auf.
  const VERSTAERKEN = 0.6;
  const ZUG = 2.1, HALTEN = 1.1;
  function eigen(q) {
    return { saat: zufall(0, 1000), w1: zufall(0.5, 1), w2: zufall(1.3, 2.4), w3: zufall(3, 5.5), tempo: zufall(0.85, 1.15), beginn: uhrEcht + q.ab, uG: uhr, uM: uhr, runde: 0, kraft: 1, lang: 1, weit: 0, marken: [], naechsteMarke: 0, atem: [], funken: [], funkenRest: 0 };
  }
  const atemDauer = (q, e) => (q.dauer ?? 3.2) * e.lang;
  function lage(q) {
    const e = q.e, t = uhrEcht - e.beginn;
    if (q.mx == null || t < 0) return { zug: 0, aus: 0, a: -1 };
    const a = (t - ZUG - HALTEN) / atemDauer(q, e);
    return {
      zug: t < ZUG + 0.7 ? weich(0, ZUG * 0.6, t) * (1 - weich(ZUG * 0.75, ZUG + 0.7, t)) : 0,
      aus: a > 0 && a < 1 ? weich(0, 0.07, a) * (1 - 0.22 * a) * (1 - weich(0.62, 1, a)) : 0, a
    };
  }
  const fertig = q => uhrEcht - q.e.beginn >= ZUG + HALTEN + atemDauer(q, q.e) + 1.2;
  function runde(q) {
    if (q.mx == null) return;
    const zusammen = q.sync ? punkte.filter(p => p.sync && p.mx != null) : [q], e = zusammen[0].e;
    if (zusammen[0] !== q || uhrEcht - e.beginn < abstand * (e.warte ?? 1) || !zusammen.every(fertig)) return;
    const warte = zufall(0.75, 1.25);
    for (const p of zusammen) Object.assign(p.e, { beginn: uhrEcht, runde: p.e.runde + 1, warte, kraft: zufall(0.85, 1.1), lang: zufall(0.85, 1.15), weit: 0 });
  }
  const atemTempo = L => 0.32 + 1.5 * L;
  function atemWeg(L, a) { const kern = L / atemTempo(L); return a < kern ? a / kern * L : L * Math.pow(1 + 2 * (a - kern) / kern, 0.42); }
  const tM = q => q.tempoMund ?? 1, tG = q => q.tempoGlut ?? 1;
  function rand(x, y, seit) {
    const E = -0.28, w = 0.05, sp = d => d > 12 * w ? 0 : d < -12 * w ? -d : w * Math.log1p(Math.exp(-d / w)), zur = o => 0.3 * (1 - Math.exp(-o * 0.8));
    let l = sp(x - E), r = sp(seite - E - x), u = sp(y - E), o = sp(1 - E - y);
    x += l + zur(l) - r - zur(r); y += u + zur(u) - o - zur(o);
    x += seit * 0.7 * (u + o); y += seit * 0.7 * (l + r);
    l = sp(x - E); r = sp(seite - E - x); u = sp(y - E); o = sp(1 - E - y);
    return [x + l - r, y + u - o];
  }
  const seitAb = (e, t) => Math.sin(t * 0.8 + e.saat) + 0.35 * Math.sin(t * 1.9 + e.saat * 2);
  function wind(x, y) {
    let wx = 0, wy = 0;
    for (const q of punkte) {
      if (q.mx == null || q.ringe) continue;
      const l = q.lage, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg, px = (x - q.mx) * seite, py = y - q.my;
      if (!l || l.aus <= 0.01) continue;
      const a = px * rx + py * ry, n = -px * ry + py * rx, zu = q.quillt ? 0 : q.zu ?? 0, g = q.groesse ?? 1;
      if (a > -0.02 && a < weg * 5) {
        const aus = Math.max(0, a - weg), b = 0.02 * g + 0.05 * Math.max(0, a) + 0.2 * aus, U = (q.quillt ? 0.1 + 0.3 * weg : atemTempo(weg)) * l.aus * tM(q) * (1 - 0.75 * zu) / (1 + 1.6 * aus / weg), s = Math.exp(-n * n / (b * b));
        wx += rx * U * s; wy += ry * U * s;
        wx += -ry * n * U * s * 2; wy += rx * n * U * s * 2;
      }
      if (zu > 0) { const d = Math.hypot(px, py) + 0.02, s = 0.5 * zu * l.aus * tM(q) * Math.exp(-d * d / 0.09); wx += px / d * s; wy += py / d * s; }
    }
    return [wx, wy];
  }
  function fahneStroemt(q, l) {
    const e = q.e, g = q.glutGroesse ?? q.groesse ?? 1, weg = Math.hypot(q.ex ?? 0, q.ey ?? 0), steigen = q.steigen ?? 1;
    const rx = weg > 0.004 ? q.ex / weg : 0, ry = weg > 0.004 ? q.ey / weg : 1, U = 0.17 * Math.sqrt(g) * steigen, trag = Math.min(1.6, Math.max(0.12, weg / U));
    if (e.uG >= e.naechsteMarke) {
      e.naechsteMarke = Math.max(e.uG, e.naechsteMarke + (fahnenZeit() + 0.4) / (FAHNE - 1));
      const z = (e.uG + e.saat) * e.tempo, w = 0.1 * Math.sin(z * e.w2) + 0.07 * Math.sin(z * e.w1 + 2);
      e.marken.unshift({ x: q.gx, y: q.gy, t: e.uG, vx: (rx * Math.cos(w) - ry * Math.sin(w)) * U, vy: (rx * Math.sin(w) + ry * Math.cos(w)) * U, k: (q.rauch ?? 1) * (1 - 0.6 * l.zug) });
      if (e.marken.length > FAHNE - 1) e.marken.length = FAHNE - 1;
    }
    const k = tG(q);
    for (const m of e.marken) {
      const a = e.uG - m.t, h = m.y * 5.2 - e.uG * 0.7 * e.tempo + e.saat, stark = Math.min(1, a / 1.3) * 0.17 * Math.sqrt(g) * (0.45 + 0.55 * Math.sqrt(verteilen));
      const quer = stark * (Math.sin(h * e.w1 * 1.6) * 0.65 + Math.sin(h * 1.7 + e.saat) * 0.5 + Math.sin(h * 2.4 + e.saat * 2) * 0.12);
      const auf = U * (0.9 + 0.35 * Math.min(a, 1)) / (1 + 0.16 * a), [wx, wy] = wind(m.x, m.y), f = 1 - Math.exp(-dt * k / trag);
      m.vx += (quer * 0.62 - m.vx) * f; m.vy += (auf - m.vy) * f;
      m.wx = (m.wx ?? 0) + (wx - (m.wx ?? 0)) * (1 - Math.exp(-dt / (Math.hypot(wx, wy) > Math.hypot(m.wx ?? 0, m.wy ?? 0) ? 0.06 : 0.7)));
      m.wy = (m.wy ?? 0) + (wy - (m.wy ?? 0)) * (1 - Math.exp(-dt / (Math.hypot(wx, wy) > Math.hypot(m.wx ?? 0, m.wy ?? 0) ? 0.06 : 0.7)));
      m.x += (m.vx * k + m.wx) * dt / seite; m.y += (m.vy * k + m.wy) * dt;
    }
  }
  const fahnenZeit = () => 1.8 + 10 * Math.pow(Math.min(1, Math.max(0, Math.log(verweilen / 3) / Math.log(200))), 2.6);
  const fahnenBreite = q => { const g = q.glutGroesse ?? q.groesse ?? 1, d = Math.sqrt(q.dicke ?? 1); return [Math.max(0.0012, 0.0026 * g * d) * (q.fuss ?? 1), 0.026 * Math.pow(g, 0.8) * d * (0.3 + 0.7 * Math.pow(verteilen, 0.8))]; };
  const insBild = () => [2 / seite, 2, -1, -1], inDieLuft = () => [2 / (seite + 2 * RAUM), 2 / (1 + 2 * RAUM), 2 * RAUM / (seite + 2 * RAUM) - 1, 2 * RAUM / (1 + 2 * RAUM) - 1];
  function fahneZeichne(q, ab) {
    const fahne = ab ? fahnenAbgabe : fahnenBild;
    const e = q.e, n = e.marken.length;
    if (n < 2) return;
    const K = new Float32Array(FAHNE * 4), b = fahnenBreite(q);
    const weg = Math.hypot(q.ex ?? 0, q.ey ?? 0), rx = weg > 0.004 ? q.ex / weg : 0, ry = weg > 0.004 ? q.ey / weg : 1;
    const breit = a => b[0] * (1 + a * 1.5) + b[1] * a * (0.35 + 0.65 * Math.min(a, 3) / 3), M = e.marken, alt = Math.min(e.uG - M[n - 1].t, fahnenZeit());
    const kopf = { x: q.gx, y: q.gy, t: e.uG }, bei = i => i < 0 ? kopf : M[Math.min(i, n - 1)];
    let i = 0;
    for (let k = 0; k < FAHNE; k++) {
      const t = e.uG - alt * k / (FAHNE - 1);
      while (i < n && M[i].t > t) i++;
      const p0 = bei(i - 2), p1 = bei(i - 1), p2 = bei(i), p3 = bei(i + 1), d = p1.t - p2.t, f = d > 1e-5 ? Math.min(1, Math.max(0, (p1.t - t) / d)) : 0;
      const s1 = p0.t - p2.t > 1e-5 ? d / (p0.t - p2.t) : 0, s2 = p1.t - p3.t > 1e-5 ? d / (p1.t - p3.t) : 0, f2 = f * f, f3 = f2 * f;
      const mische = (a, b1, c, e2) => (2 * f3 - 3 * f2 + 1) * b1 + (f3 - 2 * f2 + f) * (c - a) * s1 + (3 * f2 - 2 * f3) * c + (f3 - f2) * (e2 - b1) * s2;
      const [x, y] = rand(mische(p0.x, p1.x, p2.x, p3.x) * seite, mische(p0.y, p1.y, p2.y, p3.y), seitAb(e, t));
      K[k * 4] = x / seite; K[k * 4 + 1] = y; K[k * 4 + 2] = t; K[k * 4 + 3] = breit(e.uG - t);
    }
    gl.useProgram(fahne.p);
    gl.uniform4fv(fahne.ort.K, K); gl.uniform1f(fahne.ort.s, seite); gl.uniform4f(fahne.ort.zi, ...(ab ? inDieLuft() : insBild())); gl.uniform3f(fahne.ort.n, ...(ab ? [0, 1, 0] : farbeGlut));
    const m = Math.pow(q.rauch ?? 1, 0.7) * 0.0029 * Math.pow(q.glutGroesse ?? q.groesse ?? 1, 1.2) * Math.sqrt(q.fuss ?? 1);
    for (const [z, k] of [[0, 1], [37.7, 0.7]]) {
      gl.uniform4f(fahne.ort.w, 0.0008, 0.0034, (e.saat + z) % 100, 2.4);
      const fl = ab ? FL / 2 : FL, fq = ab ? FQ / 2 : FQ;
      gl.uniform4f(fahne.ort.h, fl, fq, 0, 0);
      gl.uniform4f(fahne.ort.r, rx, ry, rx * 0.12, 1);
      gl.uniform3f(fahne.ort.v, e.uG, FAHNE - 1, e.tempo);
      gl.uniform3f(fahne.ort.u, fahnenZeit(), m * k, ab ? ab * tempo * tG(q) * Math.max(0, 1 - vollGlut / VOLL) : staerke * Math.min(1, glueh * 1.5));
      gl.drawArrays(gl.TRIANGLES, 0, fl * fq * 6);
    }
  }
  const ATEM = 11, AL = 130, AQ = 30, Ka = new Float32Array(FAHNE * 4);
  const atemLebt = q => (q.quillt ? 6.5 : q.ringe ? 5.4 : 4.4) * (0.55 + 0.45 * Math.min(2, fahnenZeit() / 5.7));
  function merkeAtem(q, l) {
    const e = q.e, T = atemDauer(q, e);
    if (l.a > 0 && l.a < 1 && e.atem[0]?.runde !== e.runde) { const f = tempo * tM(q); e.atem.unshift({ runde: e.runde, beginn: e.uM - l.a * T * f, T: T * f, kraft: e.kraft }); }
    while (e.atem.length && e.uM - e.atem.at(-1).beginn > e.atem.at(-1).T + atemLebt(q)) e.atem.pop();
  }
  function atemZeichne(q, ab) {
    if (q.mx != null) for (let i = q.e.atem.length - 1; i >= 0; i--) (q.ringe ? ringeZeichne : zugZeichne)(q, q.e.atem[i], ab);
  }
  const zf = x => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s); };
  function ringeZeichne(q, zug, ab) {
    const prog = ab ? ringAbgabe : ringBild, e = q.e, T = zug.T, zeit = e.uM - zug.beginn, lebt = atemLebt(q);
    const g = (q.groesse ?? 1) * Math.sqrt(q.breite ?? 1), zu = q.zu ?? 0, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg;
    const L = Math.max(0.05, weg * zug.kraft), tau = 0.3 + 1.2 * L, zahl = 1 + Math.floor(zf(e.saat + zug.runde * 5.7) * 3), z0 = e.saat + zug.runde * 7.3;
    gl.useProgram(prog.p);
    gl.uniform4f(prog.ort.zi, ...(ab ? inDieLuft() : insBild())); gl.uniform3f(prog.ort.n, ...(ab ? [1, 0, 0] : farbe));
    for (let k = 0; k < zahl; k++) {
      const a = zeit - k * T * 0.2;
      if (a <= 0 || a >= lebt) continue;
      const h = a / lebt, z = z0 + k * 2.3 + a * 0.6, sk = 1 + 0.08 * k, Lk = L * (1 - 0.28 * k);
      const s = Lk * (1 - Math.exp(-a / tau)) + (0.008 + 0.05 * L) * a, vor = s * (1 - zu) + zu * Math.min(s, L * 1.2) * 0.45;
      const R = g * sk * (0.018 + 0.05 * (1 - Math.exp(-a / 2.4)) + 0.004 * a) * (1 + 1.1 * zu * (1 - Math.exp(-a / 1.4)));
      const w = 0.05 * (k - (zahl - 1) / 2) + 0.05 * Math.sin(z0 + k) + 0.09 * h * Math.sin(a * 0.8 + z0 * 1.7), cw = Math.cos(w), sw = Math.sin(w);
      const dx = rx * cw - ry * sw, dy = rx * sw + ry * cw, ratio = (0.5 + 0.5 * zu) * (1 + 0.1 * Math.sin(a * 0.9 + z0 + k));
      const [x, y] = rand(q.mx * seite + dx * vor, q.my + dy * vor + 0.004 * g * a * a * (1 - zu), 0.6 * Math.sin(z0 + k * 1.9 + a * 0.4));
      gl.uniform4f(prog.ort.c, x, y, R * (0.2 + 0.25 * h), 0.02 + 0.1 * h);
      gl.uniform4f(prog.ort.e, -dy * R, dx * R, dx * R * ratio, dy * R * ratio);
      gl.uniform4f(prog.ort.q, seite, a, z, 0);
      gl.uniform3f(prog.ort.u, lebt, 0.0085 * (q.menge ?? 1) * Math.sqrt(q.groesse ?? 1) * (1 - 0.12 * k), ab ? ab * tempo * tM(q) * Math.max(0, 1 - vollMund / VOLL) : staerke * Math.min(1, glueh * 2) * (1 - 0.25 * zu));
      gl.drawArrays(gl.TRIANGLES, 0, RING_N * RING_Q * 6);
    }
  }
  function funkenSchritt(q, l) {
    const e = q.e, g = q.glutGroesse ?? q.groesse ?? 1, ds = dt / tempo;
    if (q.funken) {
      e.funkenRest += ds * (2.2 + 6 * l.zug) * Math.sqrt(g) * zufall(0.6, 1.4);
      while (e.funkenRest >= 1) {
        e.funkenRest -= 1;
        if (e.funken.length >= 16) continue;
        const w = zufall(0, 6.2832), r = 0.003 * g * Math.sqrt(zufall(0, 1));
        e.funken.push({ x: q.gx * seite + Math.cos(w) * r, y: q.gy + Math.sin(w) * r, vx: zufall(-0.035, 0.035) * g, vy: zufall(0.05, 0.13) * g * (1 + 0.6 * l.zug), a: 0, L: zufall(0.25, 1.05), s: zufall(0.8, 1.3), ph: zufall(0, 6.28), f: zufall(18, 34) });
      }
    }
    for (const f of e.funken) {
      f.a += ds;
      f.vx += Math.sin(f.a * f.f * 0.4 + f.ph) * 0.2 * g * ds; f.vy *= Math.exp(-1.8 * ds);
      f.x += f.vx * ds; f.y += f.vy * ds;
    }
    e.funken = e.funken.filter(f => f.a < f.L);
  }
  function funkenZeichne() {
    let n = 0;
    for (const q of punkte) {
      if (q.gx == null || !q.funken) continue;
      const g = q.glutGroesse ?? q.groesse ?? 1, licht = Math.min(1.2, q.licht ?? 1);
      for (const f of q.e.funken) {
        if (n >= FUNKEN) break;
        const t = f.a / f.L, hell = Math.pow(1 - t, 1.3) * weich(0, 0.06, f.a) * (0.55 + 0.45 * Math.sin(f.a * f.f + f.ph)) * 1.25 * licht * glueh;
        funkenFeld[n * 4] = f.x / seite; funkenFeld[n * 4 + 1] = f.y; funkenFeld[n * 4 + 2] = Math.max(5, 0.0095 * g * f.s * (1 - 0.4 * t) * canvas.height); funkenFeld[n * 4 + 3] = hell;
        n++;
      }
    }
    if (!n) return;
    gl.useProgram(funkenProg.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform4fv(funkenProg.ort.S, funkenFeld);
    gl.drawArrays(gl.POINTS, 0, n);
  }
  function zugZeichne(q, zug, ab) {
    const fahne = ab ? fahnenAbgabe : fahnenBild;
    const e = q.e, T = zug.T, zeit = e.uM - zug.beginn, lebt = atemLebt(q);
    const g = q.groesse ?? 1, zu = q.quillt ? 0 : q.zu ?? 0, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg, breite = q.breite ?? 1, wolke = q.wolke ?? 1;
    const L = q.quillt ? Math.max(0.05, weg) : Math.max(0.04, weg * zug.kraft), brems = 1.7, kern = L / atemTempo(L), mund = (q.quillt ? 0.017 * breite : 0.0065 * Math.sqrt(breite)) * g, beginn = zug.beginn, von = Math.max(0, e.uM - beginn - T);
    gl.useProgram(fahne.p);
    gl.uniform1f(fahne.ort.s, seite); gl.uniform4f(fahne.ort.zi, ...(ab ? inDieLuft() : insBild())); gl.uniform3f(fahne.ort.n, ...(ab ? [1, 0, 0] : farbe)); gl.uniform4f(fahne.ort.r, rx, ry, rx, ry);
    for (let j = 0; j < ATEM; j++) {
      const u = ATEM > 1 ? j / (ATEM - 1) * 2 - 1 : 0, z = e.saat + zug.runde * 7.3 + j * 12.9, w0 = u * (q.quillt ? 0.16 : 0.15 * breite + 0.35 * zu) + 0.05 * Math.sin(z), zx = Math.cos(z * 2.4), zy = Math.sin(z * 2.4);
      const bis = Math.min(lebt, zeit);
      if (bis <= von) continue;
      for (let i = 0; i < FAHNE; i++) {
        const a = von + (bis - von) * i / (FAHNE - 1), t = zeit - a, h = a / lebt;
        const druck = t <= 0 || t >= T ? 0 : weich(0, 0.06, t / T) * (1 - 0.25 * t / T) * (1 - weich(0.6, 1, t / T));
        const s = q.quillt ? L * (1 - Math.exp(-a / brems)) + (0.015 + 0.09 * L) * a : atemWeg(L, a) * (0.62 + 0.38 * druck), f = q.quillt ? Math.min(1, s / L) : weich(0.45, 2.1, s / L), aus = Math.max(0, s - 0.75 * L);
        const B = mund + (q.quillt ? 0.16 * s : 0.04 * s + 0.2 * aus) * Math.sqrt(breite) + wolke * (0.015 * g + 0.05 * Math.min(0.6, s)) * h * 2, k = B * (q.quillt ? Math.min(1, f * 1.6) : 0.12 + 0.88 * f);
        const quer = k * (0.75 * Math.sin(t * 2.6 + z + a * 0.16) + 0.5 * Math.sin(t * 5.2 + z * 1.7 - a * 0.2) + 0.2 * Math.sin(t * 9.7 + z * 2.3)), laengs = k * (0.7 * Math.sin(t * 3.3 + z * 1.3 + a * 0.18) + 0.5 * Math.sin(t * 6.1 + z * 0.7 - a * 0.15));
        const w = w0 * (q.quillt ? 0.35 + 0.65 * f : 0.22 + 0.78 * f) + 0.04 * Math.sin(t * 1.7 + e.saat), cw = Math.cos(w), sw = Math.sin(w), tief = 1 / Math.max(0.14, 1 - 0.88 * zu * (1 - Math.pow(1 - h, 1.8)));
        const sx = rx * cw - ry * sw, sy = rx * sw + ry * cw, v0 = u * mund * (q.quillt ? 0.8 * (0.45 + 0.55 * weich(0, 0.45, a)) : 0.6);
        const vor = s * (1 - zu) + zu * Math.min(s, L * 1.2) * 0.45;
        let x = sx * (vor + laengs) - ry * (quer + v0), y = sy * (vor + laengs) + rx * (quer + v0);
        x = (x + zx * zu * 0.05 * f) * tief; y = (y + zy * zu * 0.05 * f) * tief + (q.quillt ? 0.022 : 0.009) * g * a * a * (1 - zu);
        [x, y] = rand(q.mx * seite + x, q.my + y, u * 1.3 + 0.35 * Math.sin(t * 2.1 + z));
        Ka[i * 4] = x / seite; Ka[i * 4 + 1] = y; Ka[i * 4 + 2] = e.uM - a; Ka[i * 4 + 3] = (mund * 0.7 * (q.quillt ? 0.25 + 0.75 * weich(0, 0.45, a) : 1) + (B - mund) * 0.62) * tief;
      }
      gl.uniform4fv(fahne.ort.K, Ka);
      gl.uniform4f(fahne.ort.w, 0.0014, 0.02, z % 100, q.quillt ? 1.3 : kern * 2.4 + 0.2);
      const al = ab ? AL / 2 : AL, aq = ab ? AQ / 2 : AQ;
      gl.uniform4f(fahne.ort.h, al, aq, beginn, T);
      gl.uniform3f(fahne.ort.v, e.uM, FAHNE - 1, q.quillt ? 0.9 : 1.6);
      gl.uniform3f(fahne.ort.u, lebt, (q.quillt ? 0.0022 : 0.0041) * (q.menge ?? 1) * Math.sqrt(g) * (1 - 0.2 * Math.abs(u)), ab ? ab * tempo * tM(q) * Math.max(0, 1 - vollMund / VOLL) : staerke * Math.min(1, glueh * 2) * (1 - 0.35 * zu));
      gl.drawArrays(gl.TRIANGLES, 0, al * aq * 6);
    }
  }
  function quelle(q, l) {
    const e = q.e, g = q.groesse ?? 1, weg = Math.hypot(q.dx, q.dy) || 1e-4, rx = q.dx / weg, ry = q.dy / weg, z = (e.uM + e.saat) * e.tempo;
    const a = Math.min(1, Math.max(0, l.a)), druck = weich(0, 0.12, a) * (1 - weich(0.7, 1, a)), L = Math.max(0.05, weg), w = 0.16 * Math.sin(z * 0.9) * Math.sin(z * 0.37 + 2) + 0.06 * Math.sin(z * 2.1);
    const dx = rx * Math.cos(w) - ry * Math.sin(w), dy = rx * Math.sin(w) + ry * Math.cos(w), U = (0.09 + 0.36 * L) * (0.35 + 0.65 * druck);
    const mund = 0.02 * g * (q.breite ?? 1);
    inLuft(P.strahl, { m: [q.mx, q.my, L * 1.1], v: [dx, dy, U, Math.max(0.011, mund * 1.5)], k: 0.12, f: L * 1.3, z: z * 0.7, n: [7, 4, e.saat % 89] });
  }
  function puste(q, l) {
    const e = q.e, g = q.groesse ?? 1, zu = q.zu ?? 0, menge = q.menge ?? 1, weg = Math.hypot(q.dx, q.dy) || 1e-4;
    const rx = q.dx / weg, ry = q.dy / weg, flach = 1 - 0.75 * zu;
    const L = Math.max(0.02, weg * e.kraft);
    const druck = l.aus, b = Math.max(0.0085, 0.0095 * g), U = atemTempo(L) * druck * flach;
    const breite = 0.09 * (q.breite ?? 1), z = e.uM * e.tempo + e.saat, w = 0.035 * Math.sin(z * 2.3) + 0.02 * Math.sin(z * 5.9);
    const dx = rx * Math.cos(w) - ry * Math.sin(w), dy = rx * Math.sin(w) + ry * Math.cos(w);
    const Lj = Math.max(0.02, 2.2 * L * (0.35 + 0.65 * Math.pow(druck, 0.6)));
    e.weit = Math.min(Lj, e.weit + Math.max(0.03, U / (1 + e.weit / L)) * dt);
    inLuft(P.strahl, { m: [q.mx, q.my, Lj], v: [dx, dy, U, b], k: breite, f: Math.min(e.weit, Lj), z: z * 3, n: [2.2, 6, e.saat + e.beginn % 89] });
    if (zu > 0) {
      inLuft(P.quelle, { m: [q.mx + rx * L * 0.3 / seite, q.my + ry * L * 0.3, 0.05 + 0.12 * L], k: 3.2 * zu * druck });
    }
  }
  function strom(q) {
    const e = q.e, l = lage(q), g = q.groesse ?? 1, T = atemDauer(q, e) * tempo * tM(q), t = l.a * T;
    if (q.mx == null || q.quillt || q.ringe || l.a <= 0 || t > T + 3) return null;
    const zu = q.zu ?? 0, weg = Math.hypot(q.dx, q.dy) || 1e-4, L = Math.max(0.03, weg * e.kraft);
    if (zu >= 1) return null;
    const z = e.uM * e.tempo + e.saat, w = 0.03 * Math.sin(z * 1.9) + 0.015 * Math.sin(z * 4.3), rx = q.dx / weg, ry = q.dy / weg;
    return {
      m: [q.mx, q.my, 2.4 * L], v: [rx * Math.cos(w) - ry * Math.sin(w), rx * Math.sin(w) + ry * Math.cos(w), 3 * L / atemTempo(L), Math.max(0.0045, 0.0078 * g * Math.sqrt(q.breite ?? 1))],
      n: [T, 1.5 * (q.menge ?? 1) * (1 - zu), (e.saat + e.beginn) % 61], k: 0.06 * (q.breite ?? 1), f: t, z: t,
      j: [(0.025 * g + 0.1 * L) * (q.wolke ?? 1), 0.006 * g, 1]
    };
  }
  const VOLL = 0.9;
  let offen = 0;
  function gibAb(dazu) {
    offen += dazu;
    if (offen < 1 / 25) return;
    const sekunden = offen; offen = 0;
    const halb = Math.exp(-(aktiv ? Math.LN2 / verweilen : 1.1) * sekunden), flaeche = (seite + 2 * RAUM) * (1 + 2 * RAUM);
    vollGlut *= halb; vollMund *= halb;
    if (!aktiv) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, du.vorn.fb); gl.viewport(0, 0, du.vorn.b, du.vorn.h);
    for (const q of punkte) {
      if (q.gx != null) { fahneZeichne(q, sekunden); vollGlut += 0.0035 * Math.pow(q.rauch ?? 1, 0.7) * Math.pow(q.glutGroesse ?? q.groesse ?? 1, 1.2) * Math.sqrt(q.fuss ?? 1) * Math.max(0, 1 - vollGlut / VOLL) * sekunden * tempo * tG(q) / flaeche; }
      atemZeichne(q, sekunden);
      if (q.mx != null && q.lage?.aus > 0) vollMund += (q.ringe ? 0.02 : 0.05) * (q.menge ?? 1) * Math.sqrt(q.groesse ?? 1) * q.lage.aus * Math.max(0, 1 - vollMund / VOLL) * sekunden * tempo * tM(q) / flaeche;
    }
    gl.disable(gl.BLEND);
  }
  function schritt() {
    uhr += dt; uhrEcht += dt / tempo;
    for (const q of punkte) { q.e.uG += dt * tG(q); q.e.uM += dt * tM(q); }
    male(P.trage, v.hinten, v.vorn, v.vorn, { k: Math.exp(-0.8 * dt) }); v.tausche();
    if (aktiv) for (const q of punkte) {
      runde(q);
      const l = lage(q);
      q.lage = l;
      if (q.mx != null) merkeAtem(q, l);
      if (q.gx != null) { fahneStroemt(q, l); funkenSchritt(q, l); }
      if (q.quillt) { if (l.a > 0 && l.a < 1) quelle(q, l); } else if (!q.ringe && l.aus > 0.01) puste(q, l);
    }
    male(P.trageDunst, du.hinten, du.vorn, v.vorn, { k: Math.exp(-(aktiv ? Math.LN2 / verweilen : 1.1) * dt / tempo), f: verteilen, z: uhr * 0.2 }); du.tausche();
    male(P.wirbel, wi, v.vorn);
    male(P.verstaerke, v.hinten, v.vorn, wi, { k: VERSTAERKEN }); v.tausche();
    inLuft(P.wand, {});
    male(P.divergenz, di, v.vorn);
    for (let i = 0; i < DRUCK; i++) { male(P.loese, dr.hinten, dr.vorn, di); dr.tausche(); }
    male(P.ziehe, v.hinten, v.vorn, dr.vorn); v.tausche();
    inLuft(P.wand, {});
  }
  function zeichne() {
    if (!du) return;
    male(P.zeige, null, du.vorn, null, { k: staerke, m: farbe, n: farbeGlut });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const stroeme = punkte.map(strom).filter(Boolean);
    if (punkte.length) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, glatt.fb); gl.viewport(0, 0, wo.b, wo.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const q of punkte) { if (q.gx != null) fahneZeichne(q); atemZeichne(q); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, glatt.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, wo.fb);
      gl.blitFramebuffer(0, 0, wo.b, wo.h, 0, 0, wo.b, wo.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      for (const w of stroeme) male(P.strom, wo, di, null, { ...w, n: [w.n[0], w.n[1] * 0.6 * staerke * Math.min(1, glueh * 2), w.n[2]], i: farbe });
      const neu = 1 - Math.exp(-bildDauer * 38);
      gl.blendColor(neu, neu, neu, neu); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      male(P.ueber, akku, wo, null);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      male(P.kopie, null, akku, null);
    }
    if (glueh >= 0.004) {
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const q of punkte) {
        if (q.gx == null) continue;
        const e = q.e, z = (uhrEcht + e.saat) * e.tempo, l = lage(q), ruhig = 0.5 + 0.5 * Math.sin(z * e.w2) * Math.sin(z * e.w1), zittern = 0.04 * Math.sin(z * 13) + 0.03 * Math.sin(z * 29);
        male(P.glut, null, di, null, { m: [q.gx, q.gy, (0.0105 + 0.004 * l.zug) * (q.glutGroesse ?? q.groesse ?? 1)], k: (0.28 + (q.mx == null ? 0.34 : 0.12) * ruhig + zittern + l.zug) * glueh * (q.licht ?? 1) });
      }
      funkenZeichne();
    }
    gl.disable(gl.BLEND);
  }
  function wische() {
    vollGlut = vollMund = 0;
    gl.clearColor(0, 0, 0, 0);
    for (const x of felder()) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  const WANDER = { rainbow: 40, galaxy: 36 };
  const STOPPS = [[139, 92, 246], [48, 82, 235], [255, 111, 181]];
  const hell = z => { const hoch = Math.max(...z, 1); return z.map(n => +(0.3 + 0.7 * n / hoch).toFixed(3)); };
  function farbeZu(art, t) {
    const p = ((t / WANDER[art]) % 1 + 1) % 1;
    if (art === 'rainbow') {
      const h = p * 6, f = n => { const k = (n + h) % 6; return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); };
      return hell([f(5), f(3), f(1)]);
    }
    const s = p * STOPPS.length, i = Math.floor(s), w = (1 - Math.cos(Math.PI * (s - i))) / 2, a = STOPPS[i], b = STOPPS[(i + 1) % STOPPS.length];
    return hell(a.map((n, j) => n + (b[j] - n) * w));
  }
  return {
    farbeZu,
    groesse(b, h) { canvas.width = b; canvas.height = h; const s = b / h; if (Math.abs(s - seite) > 0.01) { seite = s; baue(); } },
    staerke(x) { staerke = x; },
    punkte(liste, sofort) {
      aktiv = liste.length > 0;
      if (aktiv) punkte = liste.map(q => ({ ...q, e: eigen(q) }));
      if (sofort) { glueh = 0; if (!aktiv) punkte = []; if (du) wische(); }
    },
    verschiebe(liste) { if (punkte.length === liste.length) punkte = punkte.map((q, i) => ({ ...liste[i], e: q.e })); },
    werte(w) {
      if (w.farbe) { farbe = w.farbe; artMund = Object.hasOwn(WANDER, w.farbeArt) ? w.farbeArt : null; if (artMund) farbe = farbeZu(artMund, uhrEcht); }
      if (w.farbeGlut) { farbeGlut = w.farbeGlut; artGlut = Object.hasOwn(WANDER, w.farbeGlutArt) ? w.farbeGlutArt : null; if (artGlut) farbeGlut = farbeZu(artGlut, uhrEcht); }
      if (w.abstand) abstand = w.abstand; if (w.verweilen) verweilen = w.verweilen; if (w.verteilen != null) verteilen = w.verteilen;
      if (w.tempo > 0) tempo = w.tempo;
     },
    weiter(sekunden) { if (sekunden > 0) bildDauer = sekunden; const n = Math.max(1, Math.ceil(sekunden * Math.max(1, tempo) / TAKT - 1e-6)); if (sekunden > 0) { dt = sekunden * tempo / n; for (let i = 0; i < n; i++) schritt(); gibAb(sekunden); glueh += ((aktiv ? 1 : 0) - glueh) * (1 - Math.exp(-sekunden * 2.2)); } if (artMund) farbe = farbeZu(artMund, uhrEcht); if (artGlut) farbeGlut = farbeZu(artGlut, uhrEcht); zeichne(); },
    ende() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

