// Le ciel (peint une seule fois par monde dans une image, donc gratuit ensuite) et la mer.
import * as THREE from 'three'; import { COURBE } from './bati.js';
const BRUIT = `float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
 float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
 float fb(vec3 p){ float a=.5, s=0.; for(int i=0;i<6;i++){ s+=a*n3(p); p=p*2.03+3.1; a*=.5; } return s; }
 float bouffe(vec3 x){ vec3 i=floor(x), f=fract(x); float d=9.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 g=vec3(a,b,c); vec3 r=g+vec3(h3(i+g),h3(i+g+7.7),h3(i+g+3.3))-f; d=min(d,dot(r,r)); } return 1.-sqrt(d); }
 float cumulus(vec3 p){ return .55*bouffe(p)+.3*bouffe(p*2.1+4.)+.15*bouffe(p*4.3+9.)+.16*fb(p*6.)-.08; }`;
// peint le ciel bande par bande : on peut en préparer un pendant le jeu sans à-coup
export function peindreCiel(R, c, L = 2048, bandes = 1) {
  const rt = new THREE.WebGLRenderTarget(L, L / 2, { type: THREE.HalfFloatType, generateMipmaps: false }); rt.texture.mapping = THREE.EquirectangularReflectionMapping; rt.texture.wrapS = THREE.RepeatWrapping;
  const col = (x) => ({ value: new THREE.Color(x) }), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { haut: col(c.haut), milieu: col(c.milieu), bas: col(c.bas), nuage: col(c.nuage), ombre: col(c.ombre), astre: col(c.astre), dir: { value: c.soleil.clone().normalize() }, couv: { value: c.couverture }, etoiles: { value: c.etoiles || 0 }, aurore: { value: c.aurore || 0 }, disque: { value: c.disque || 0.9994 } },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 u; uniform vec3 haut,milieu,bas,nuage,ombre,astre,dir; uniform float couv,etoiles,aurore,disque; ${BRUIT}
    void main(){ float a=(u.x-.5)*6.2831853, e=(u.y-.5)*3.14159265; vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)); float y=max(d.y,0.);
      vec3 c=mix(bas,milieu,smoothstep(0.,.22,y)); c=mix(c,haut,smoothstep(.12,.8,y)); float s=max(dot(d,dir),0.); c+=astre*(pow(s,6.)*.22+pow(s,60.)*.5); c=mix(c,astre*3.2,smoothstep(disque-.0004,disque+.0002,s));
      if(etoiles>0.){ vec3 q=d*150.; float h=h3(floor(q)); vec3 f=fract(q)-.5; c+=etoiles*step(.988,h)*smoothstep(.28,.0,length(f))*vec3(1.,.95,.85)*(.5+2.*fract(h*731.))*smoothstep(.02,.25,y); float v=fb(d*3.+vec3(0.,d.x*2.,0.)); float b=exp(-pow((d.y-.55-d.x*.5),2.)*9.); c+=etoiles*b*(vec3(.24,.12,.42)*v*v*2.2+vec3(.05,.16,.3)*fb(d*7.)); }
      if(aurore>0.){ float w=fb(vec3(d.x*2.2,0.,d.z*2.2)+1.); float r=sin(a*3.+w*7.)*.12+.34; float k=smoothstep(r-.02,r+.01,y)*exp(-(y-r)*6.5)*(.45+.55*n3(vec3(a*26.,0.,w*5.))); c+=aurore*k*mix(vec3(.15,1.,.55),vec3(.65,.25,1.),smoothstep(r,r+.3,y)); }
      // trois rideaux de gros nuages, éclairés du côté du soleil
      for(int i=0;i<3;i++){ float k=float(i); vec3 p=vec3(cos(a),0.,sin(a))*(5.6-k*1.35)+vec3(k*7.3,(y*(9.5-k*1.8)),k*3.1); float h=.085+.15*k; float masse=fb(vec3(cos(a),k*2.,sin(a))*1.7+k*9.); float dens=cumulus(p)-smoothstep(h*.25,h+.33*masse,y)*.95-(1.-couv)*.55+masse*.42-.3; float al=smoothstep(0.,.055,dens)*smoothstep(-.02,.035,y); if(al>.001){ float lum=cumulus(p+dir*.42)-smoothstep(h*.25,h+.33*masse,y)*.95-(1.-couv)*.55+masse*.42-.3; float l=clamp(.72+(dens-lum)*1.9+(y-h*.5)*1.6,0.,1.); vec3 n=mix(ombre,nuage,l); n+=astre*pow(s,9.)*(1.-smoothstep(0.,.32,dens))*.55; n=mix(n,bas,.5-.17*k-smoothstep(0.,.12,y)*.2); c=mix(c,n,al); } }
      c=mix(c,bas,smoothstep(.03,-.02,d.y)); gl_FragColor=vec4(c,1.); }` });
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), cam = new THREE.Camera(); q.frustumCulled = false; s.add(q); rt.scissorTest = true; let i = 0;
  return { rt, suite() { const tm = R.toneMapping, ac = R.autoClear, h = L / 2 / bandes; rt.scissor.set(0, i * h, L, h); R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.setRenderTarget(rt); R.render(s, cam); R.setRenderTarget(null); R.toneMapping = tm; R.autoClear = ac; if (++i < bandes) return false; m.dispose(); q.geometry.dispose(); return true; } };
}
export class Ciel {
  constructor() { this.m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { A: { value: null }, B: { value: null }, k: { value: 0 }, tour: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform sampler2D A,B; uniform float k,tour; void main(){ vec3 v=normalize(d); float a=atan(v.z,v.x)+tour; vec2 u=vec2(a/6.2831853+.5,asin(clamp(v.y,-1.,1.))/3.14159265+.5); gl_FragColor=vec4(mix(textureLod(A,u,0.).rgb,textureLod(B,u,0.).rgb,k),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` }); this.M = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), this.m); this.M.frustumCulled = false; this.M.renderOrder = -10; }
}
export class Mer {
  constructor() { const u = this.u = { uT: { value: 0 }, uD: { value: 0 }, profond: { value: new THREE.Color() }, clair: { value: new THREE.Color() }, sable: { value: new THREE.Color() }, ecume: { value: new THREE.Color('#ffffff') }, lueur: { value: new THREE.Color(0, 0, 0) }, fond: { value: 0.5 }, glace: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0, envMapIntensity: 1 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { uB: COURBE.uB });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uB; uniform float uT,uD; varying vec2 vQ;').replace('#include <begin_vertex>', `vec3 transformed=position; vQ=vec2(position.x,position.z-uD); transformed.y+=.13*sin(vQ.x*.42+uT*1.1)+.1*sin(vQ.y*.55-uT*1.3+vQ.x*.2);`)
        .replace('#include <project_vertex>', 'vec4 mvPosition=vec4(transformed,1.); vec4 wB=modelMatrix*mvPosition; float qB=wB.z*wB.z; wB.x+=uB.x*qB; wB.y-=uB.y*qB; mvPosition=viewMatrix*wB; gl_Position=projectionMatrix*mvPosition;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vQ; uniform float uT,fond,glace; uniform vec3 profond,clair,sable,ecume,lueur; float hM(vec2 x){ return fract(sin(dot(x,vec2(41.3,289.1)))*45758.5453); } float nM(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hM(i),hM(i+vec2(1,0)),f.x),mix(hM(i+vec2(0,1)),hM(i+vec2(1,1)),f.x),f.y); }
        vec2 wM(vec2 x){ return vec2(hM(x),hM(x+17.3)); } float cau(vec2 x){ vec2 i=floor(x),f=fract(x); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec2 g=vec2(y,z),r=g+.5+.42*sin(uT*.9+6.28*wM(i+g))-f; float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return 1.-smoothstep(.0,.16,sqrt(b)-sqrt(a)); }
        float bM; float haM(vec2 q){ return nM(q*.55+uT*.32)*.6+nM(q*1.35-uT*.45)*.3+nM(q*3.4+uT*.8)*.13; }`)
        .replace('#include <color_fragment>', `{ float a=nM(vQ*.045+3.)*.65+nM(vQ*.13)*.35; bM=smoothstep(.62-fond*.45,.95-fond*.3,a); float loin=smoothstep(70.,8.,length(vViewPosition)); vec3 c=mix(profond,clair,bM); c=mix(c,sable,smoothstep(.72,1.,bM)*.55);
          float r=smoothstep(.56,.74,nM(vQ*.34+40.))*bM; c=mix(c,mix(vec3(.24,.1,.24),vec3(.1,.25,.2),nM(vQ*.9)),r*.42*(1.-glace)); float k=cau(vQ*.52+nM(vQ*.4+uT*.2)); c+=clair*k*(.1+bM*.34)*loin; c+=lueur*k*(.35+nM(vQ*.2+uT*.1)*1.5)*(.3+loin);
          float h=haM(vQ), e=smoothstep(.66,.74,h)*smoothstep(.35,.7,nM(vQ*2.6+uT*.3)); c=mix(c,ecume,e*.75*loin); if(glace>0.){ vec2 q=vQ*.2; vec2 i=floor(q),f=fract(q); float m1=9.,m2=9.; for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec2 g=vec2(y,z); float d=length(g+wM(i+g)*.85-f); if(d<m1){m2=m1;m1=d;} else m2=min(m2,d); } float pl=smoothstep(.12,.17,m2-m1)*smoothstep(.42,.5,nM(vQ*.07+9.)); c=mix(c,vec3(.8,.92,1.)*(.86+.2*nM(vQ*1.7)),pl*glace*.92); }
          diffuseColor.rgb=c; }`)
        .replace('#include <normal_fragment_maps>', `{ vec2 e=vec2(.09,0.); float l=length(vViewPosition), f=.62/(1.+l*.022), h0=haM(vQ); vec3 w=normalize(vec3((h0-haM(vQ+e.xy))*f/e.x,1.,(h0-haM(vQ+e.yx))*f/e.x)); normal=normalize((viewMatrix*vec4(w,0.)).xyz); }`); }; m.customProgramCacheKey = () => 'mer';
    const g = new THREE.PlaneGeometry(320, 230, 90, 110); g.rotateX(-Math.PI / 2); g.translate(0, 0, -60); this.M = new THREE.Mesh(g, m); this.M.receiveShadow = true; this.M.frustumCulled = false; }
}
