// toonkit.js (12-28, owner: "I hate how ugly she is in /3d"): draws a Hunter the way the GAME does, not with the plain .glb material.
// It is shaders/hero_toon.gdshader (the look every Hunter surface wears) in WebGL, lit by the pick screen's own lights (content/rules/hunter_stage.json,
// scripts/ui/hunter_stage.gd) and put through the same tone curve (Godot filmic, white 6, contrast 1.1, saturation 1.05).
// The numbers per material come from toon_look.py (built with the models), so a colour change in the game's data shows here by itself.
//   const tk = toonKit(THREE);  tk.dress(root, look, anchor);  tk.tick(seconds, camera, target) every frame
//   look = {m:{material name:{uniform:value}}, two:true|[mesh names]};  anchor = the object whose place the lights stand around (the model's root)
// Left out on purpose: the far-camera terms (zero closer than 8 m), hits, ultimates, fog, bloom and particle extras (wisps, smoke).
const VERT = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vU; varying vec3 vC;
void main(){
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vL=transformed; vU=uv; vC=vec3(1.0);
  #if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)
    vC=color.rgb;
  #endif
  vec4 w=modelMatrix*vec4(transformed,1.0); vW=w.xyz; vN=mat3(modelMatrix)*objectNormal;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
#define LUM vec3(0.3,0.59,0.11)
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vU; varying vec3 vC;
uniform sampler2D tCol,tNrm,tEmi; uniform vec4 cell; uniform float T,az; uniform vec3 org;
uniform vec3 albedo,rim_color,shadow_tint,light_tint,sss_color,fres_color,own_ambient,shade_floor,emit_tint,glow_core,glow_edge,char_col,paint_glow_color,cardSheen;
uniform float rim_amount,glow,shade,paint,sky_ao,gloss,sss,sheen,ramp,shadow_sat,fres,fres_tint,top_light,light_neutral,light_neutral_warm,desat,dark_lift,edge_dark,normal_k,
  paint_glow,paint_glow_width,emit,emit_flicker,char_k,char_reach,hue_key_sat,hue_key_val,alpha_k,irid,tex_bias,stage_key;
uniform vec4 hue_key,hue_key_sv;
float h21(vec2 p){uvec2 q=uvec2(ivec2(floor(p)));uint x=q.x*1597334677u^q.y*3812015801u;x=(x^(x>>16u))*2246822519u;x=(x^(x>>13u))*3266489917u;x^=x>>16u;return float(x>>8u)*(1.0/16777216.0);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
vec3 r2h(vec3 c){vec4 K=vec4(0.0,-1.0/3.0,2.0/3.0,-1.0);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));
  float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.0*d+1e-10)),d/(q.x+1e-10),q.x);}
vec3 h2r(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.0,2.0/3.0,1.0/3.0))*6.0-3.0);return c.z*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),c.y);}
vec3 film(vec3 x){return ((x*(0.88*x+0.06)+0.002)/(x*(0.88*x+0.6)+0.06))-0.0333333;}
vec3 toScreen(vec3 c){c=max(c,vec3(0.0));c=clamp(film(c)/film(vec3(6.0)),0.0,1.0);
  c=mix(1.055*pow(c,vec3(1.0/2.4))-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));
  c=mix(vec3(0.5),c,1.1); c=mix(vec3(dot(c,vec3(1.0))*0.33333),c,1.05); return clamp(c,0.0,1.0);}
vec3 neutral(vec3 l){float cool=step(l.r,l.b);return mix(l,vec3(dot(l,LUM)),light_neutral*cool+light_neutral_warm*(1.0-cool));}
vec3 turn(vec3 v){float s=sin(az),c=cos(az);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
#ifdef PARTS
// hero_parts.gdshaderinc (Susu's new look): skin, hair, metal and eyes each answer the light in their own way
uniform sampler2D tPart; uniform vec3 ramp_hi,ramp_lo,ramp_skin_lo; uniform float form_ramp,skin_k,hair_k,metal_k,sheen_k,eye_k,roll;
vec3 hero_parts(vec3 c, vec4 part, vec3 n, vec3 view, mat3 inv_view, float keep) {
	part.a = 1.0 - part.a;
	vec3 wn = normalize(inv_view * n);
	vec3 wv = normalize(inv_view * view);
	vec3 right = inv_view[0];
	vec3 toward = normalize(cross(right, vec3(0.0, 1.0, 0.0)));
	vec3 key = normalize(-0.5 * right + vec3(0.0, 0.8, 0.0) + 0.55 * toward);
	vec3 hv = normalize(key + wv);
	float nk = dot(wn, key) * 0.5 + 0.5;
	float nh = max(dot(wn, hv), 0.0);
	float edge = 1.0 - clamp(dot(n, view), 0.0, 1.0);
	float lit = smoothstep(0.45, 0.8, nk);
	float cloth = clamp(1.0 - part.r - part.g - part.b - part.a, 0.0, 1.0);
	float lum = dot(c, vec3(0.3, 0.59, 0.11));
	vec3 o = c;
	vec3 lo = mix(ramp_lo, ramp_skin_lo, clamp(part.r + part.a, 0.0, 1.0));
	// (white hair, fur and cloth have no room over them: their own colour steps down, so light still shows on them)
	float white = smoothstep(0.3, 0.75, lum);
	vec3 mid = vec3(1.0 - 0.16 * white, 1.0 - 0.14 * white, 1.0 - 0.09 * white);
	vec3 hi = mix(ramp_hi, vec3(1.0), white);
	vec3 tone = mix(mix(lo, mid, smoothstep(0.28, 0.6, nk)), hi, smoothstep(0.7, 0.92, nk));
	o *= mix(vec3(1.0), tone, form_ramp * (1.0 - part.a * 0.7));
	float turn = smoothstep(0.3, 0.5, nk) * (1.0 - smoothstep(0.5, 0.72, nk));
	o *= mix(vec3(1.0), vec3(1.05, 0.92, 0.89), turn * skin_k * part.r);
	if (hair_k * part.g > 0.001) {
		vec3 t = normalize(vec3(0.0, 1.0, 0.0) - wn * wn.y + vec3(0.0001));
		float sh = (sqrt(lum) - 0.4) * 0.35;      // the painted locks break the band up
		float a = dot(normalize(t + wn * (0.05 + sh)), hv);
		float b = dot(normalize(t + wn * (-0.22 + sh)), hv);
		float s1 = pow(max(1.0 - a * a, 0.0), 90.0);
		float s2 = pow(max(1.0 - b * b, 0.0), 26.0);
		o *= 1.0 - 0.14 * white * hair_k * part.g;
		o += (mix(c, vec3(1.0), 0.45) * s1 * 0.5 + c * s2 * 0.7) * (1.0 - 0.72 * white) * lit * hair_k * part.g;
	}
	if (metal_k * part.b > 0.001) {
		float ry = reflect(-wv, wn).y;
		float env = mix(0.58, 1.5, smoothstep(-0.18, 0.1, ry)) - 0.5 * smoothstep(0.15, 0.95, ry);
		env = mix(env, 0.92, 0.6 * white);
		vec3 m = c * env + mix(c, vec3(1.0), 0.5) * smoothstep(0.90, 0.985, nh) * 0.55;
		o = mix(o, m * mix(vec3(1.0), tone, form_ramp * 0.5), metal_k * part.b);
	}
	float up = smoothstep(-0.1, 0.6, n.y - 0.25 * n.x);   // the top of the picture, a little to the left
	o += (c * 0.8 + 0.05) * pow(edge, 3.0) * up * cloth * (1.0 - 0.7 * white) * sheen_k;
	o += (o * 0.45 * (1.0 - white) + vec3(0.9) * smoothstep(0.93, 0.99, nh)) * part.a * eye_k;
	o *= (1.0 + 0.12 * roll) / (1.0 + roll * max(o.r, max(o.g, o.b)));
	return mix(c, o, keep);
}
#endif
#ifdef BALL
const vec3 spot_c=vec3(0.0890,0.2957,0.9114),light_c=vec3(0.0196,0.0470,0.2049),dark_c=vec3(0.0027,0.0035,0.0301),rimc=vec3(0.0732,0.2957,0.6739);
vec2 rand2(vec2 p) {
	return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

// the facet at p: xy = its middle, z = its own shade 0..1, w = how near its edge
vec4 facet(vec2 p, float cells) {
	vec2 q = p * cells;
	vec2 id = floor(q);
	float best = 9.0, next = 9.0;
	vec2 mid = q;
	for (int y = -1; y <= 1; y++) {
		for (int x = -1; x <= 1; x++) {
			vec2 c = id + vec2(float(x), float(y));
			vec2 at = c + 0.12 + 0.76 * rand2(c);
			float d = length(q - at);
			if (d < best) {
				next = best;
				best = d;
				mid = at;
			} else if (d < next) {
				next = d;
			}
		}
	}
	return vec4(mid / cells, rand2(floor(mid) + 7.0).x, 1.0 - smoothstep(0.0, 0.10, next - best));
}

#endif
void main(){
  vec3 wn=normalize(vN); if(!gl_FrontFacing)wn=-wn; vec3 N=wn;
  vec3 V=normalize(cameraPosition-vW);
  vec2 uv=vU;
  #ifdef CELL
    uv=clamp(vU,0.0,1.0)*cell.xy+cell.zw;
  #endif
  #ifdef NRM
    vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 s0=dFdx(uv),s1=dFdy(uv);
    vec3 a1=cross(q1,wn),a0=cross(wn,q0); vec3 tg=a1*s0.x+a0*s1.x, bt=a1*s0.y+a0*s1.y; float dt=max(dot(tg,tg),dot(bt,bt));
    float ks=dt==0.0?0.0:inversesqrt(dt); vec3 nt=texture2D(tNrm,uv).xyz*2.0-1.0; nt.xy*=normal_k; nt.z=sqrt(max(0.0,1.0-dot(nt.xy,nt.xy)));
    N=normalize(tg*ks*nt.x+bt*ks*nt.y+wn*nt.z);
  #endif
  vec3 c=albedo; float heat=1.0; vec3 tx=vec3(1.0); float al=1.0;
  #ifdef COL
    vec4 t4=texture2D(tCol,uv,tex_bias); tx=t4.rgb; al=t4.a;
    #ifdef CELL
      if(al<0.5)discard;
    #endif
    c*=tx;
    #ifdef HOT
      heat=smoothstep(0.42,0.66,tx.r)*smoothstep(0.14,0.32,tx.r-tx.b)*smoothstep(-0.04,0.01,tx.g-tx.b);
    #endif
  #endif
  #ifdef CARD
    float fo=abs(dot(N,V)),e1=1.0-fo; c+=mix(cardSheen,vec3(1.0,0.8,0.95),0.5+0.5*sin(uv.y*9.0+uv.x*5.0))*sheen*e1*e1;
    vec3 fl3=0.5+0.5*cos(6.2832*(vec3(0.0,0.33,0.67)+fo*3.0+uv.y*4.0+uv.x*2.0)); c=mix(c,c*(0.55+0.9*fl3),irid);
    gl_FragColor=vec4(toScreen(c*c*1.6+c*glow),clamp(al*alpha_k,0.0,1.0)); return;
  #endif
  vec3 em=vec3(0.0);
  #ifdef EMI
    em=texture2D(tEmi,uv).rgb;
    if(char_k>0.0){vec3 nr=textureLod(tEmi,uv,char_reach).rgb;float cr=smoothstep(0.004,0.14,max(nr.r,max(nr.g,nr.b)));float cu=smoothstep(0.12,0.3,tx.r-max(tx.g,tx.b));
      float ch=char_k*max(cr,cu);c=mix(c,char_col,ch);heat*=1.0-ch;}
    #ifdef ETINT
      float ek=max(em.r,max(em.g,em.b)),yel=smoothstep(0.08,0.2,min(em.r,em.g)-em.b);
      c=mix(c,emit_tint,smoothstep(0.2,0.7,ek)*0.85*(1.0-yel)); em=mix(emit_tint*ek,em,yel);
    #endif
  #endif
  #ifdef GCORE
    if(glow>0.0){vec3 hot=mix(glow_edge,glow_core,smoothstep(0.35,0.9,heat));
    #ifdef HOT
      c=mix(c,hot,heat);
    #else
      c=hot;
    #endif
    }
  #endif
  #ifdef VAO
    c*=clamp(vC,0.0,1.0);
  #endif
  #ifdef HKEY
    vec3 hk=r2h(c); float dh=abs(fract(hk.x-hue_key.x+0.5)-0.5);
    float w=(1.0-smoothstep(hue_key.y*0.6,hue_key.y,dh))*smoothstep(hue_key_sat,hue_key_sat+0.1,hk.y)*hue_key.w;
    if(hue_key_sv.z>0.0)w*=smoothstep(hue_key_sv.z,hue_key_sv.z+0.08,hk.z);
    if(hue_key_val>0.0)w*=smoothstep(hue_key_val,hue_key_val*2.0,hk.z);
    float th=hk.x+(fract(hue_key.z-hue_key.x+0.5)-0.5),ts=clamp(hk.y*hue_key_sv.x,0.0,1.0);
    if(hue_key_sv.w>0.0){w=hue_key.w*(hue_key_sv.z>0.0?smoothstep(hue_key_sv.z,hue_key_sv.z+0.08,hk.z):1.0);th=hue_key.z;ts=max(ts,hue_key_sv.w);}
    c=mix(c,h2r(vec3(fract(th),ts,hk.z*hue_key_sv.y)),w);
  #endif
  c=mix(c,vec3(dot(c,LUM)),desat);
  if(dark_lift>0.0){float dl=dot(c,LUM);c+=max(vec3(dark_lift)-c,vec3(0.0))*(1.0-smoothstep(0.0,dark_lift*2.5,dl));}
  if(paint>0.0){float n=vnoise(vL.xz*7.0+vL.y*4.0)*0.6+vnoise(vL.xy*15.0+3.1)*0.4;c*=1.0+(n-0.5)*2.0*paint;}
  c*=mix(1.0-sky_ao,1.0+sky_ao*0.3,wn.y*0.5+0.5);
  float nv=clamp(dot(N,V),0.0,1.0);
  c*=1.0-smoothstep(0.45,0.95,1.0-nv)*edge_dark;
  #if SURF>0
    float nk=1.0-smoothstep(0.35,1.2,fwidth(vL.y)*60.0); vec3 rr=reflect(-V,N);
    #if SURF==1
      c*=1.0+(vnoise(vec2((vL.x+vL.z)*38.0,vL.y*7.0))-0.5)*0.16*nk;
    #elif SURF==2
      c*=1.0+(vnoise(vL.xz*46.0+vL.y*31.0)*0.6+vnoise(vL.xy*90.0)*0.4-0.55)*0.22*nk;
    #elif SURF==3
      c*=mix(0.55,1.35,smoothstep(-0.35,0.55,rr.y)); c*=1.0+(vnoise(vec2(vL.x*6.0,(vL.y+vL.z)*70.0))-0.5)*0.14*nk;
    #elif SURF==5
      c*=1.0+(vnoise(vec2((vL.x-vL.z)*70.0,vL.y*9.0))-0.5)*0.2*nk;
    #elif SURF==6
      c*=0.8+0.6*smoothstep(0.1,0.8,rr.y);
    #endif
  #endif
  float fl=dot(shade_floor,LUM); if(fl>0.0){float toe=1.0-clamp(dot(c,LUM)/(fl*3.0),0.0,1.0);c+=shade_floor*toe*toe;}
  #ifdef PARTS
    {mat3 iv=transpose(mat3(viewMatrix)); c=hero_parts(c,texture2D(tPart,uv),normalize(mat3(viewMatrix)*N),normalize(mat3(viewMatrix)*V),iv,glow>0.0?1.0-heat:1.0);}
  #endif
  // what the surface gives by itself
  float side=1.0-abs(dot(wn,normalize(vec3(V.x,0.0,V.z)+vec3(0.0001))));
  float fr=smoothstep(0.62,0.84,1.0-nv)*mix(0.55,1.0,side);
  vec3 fc=mix(fres_color,min(c*1.7+vec3(0.12),vec3(1.4)),fres_tint);
  vec3 E=c*glow*heat+c*own_ambient+rim_color*pow(1.0-nv,3.0)*rim_amount*0.12+fc*fr*fres*0.55+c*smoothstep(0.35,0.95,wn.y)*top_light*0.18;
  #ifdef EMI
    float fk=vnoise(vec2(T*7.0+vL.y*5.0,vL.x*3.0+vL.z*3.0)); E+=em*emit*(1.0-emit_flicker*(1.0-smoothstep(0.25,0.6,fk)));
  #endif
  if(paint_glow>0.0)E+=c*paint_glow*(1.0-smoothstep(paint_glow_width,paint_glow_width*2.0,distance(c,paint_glow_color)));
  // the stage's key light
  vec3 D=vec3(0.0),S=vec3(0.0);
  {vec3 L=turn(vec3(0.46359,0.55919,-0.68731)); vec3 lc=neutral(vec3(1.0,0.871367,0.715694)*1.25*stage_key);
    float ndl=dot(N,L),lit=smoothstep(-0.03*ramp,0.16*ramp,ndl),band=smoothstep(mix(0.42,0.2,ramp),mix(0.58,0.8,ramp),lit),face=smoothstep(0.42,0.78,ndl);
    vec3 tone=mix(shade*shadow_tint,light_tint,band)*mix(0.93,1.06,face);
    tone+=sss_color*smoothstep(-0.34,0.02,ndl)*(1.0-smoothstep(0.02,0.32,ndl))*sss;
    vec3 a=c; if(shadow_sat>0.0){float lm=dot(a,LUM);a=mix(max(mix(vec3(lm),a,1.0+shadow_sat),vec3(0.0)),a,band);}
    D+=a*lc*tone; D+=rim_color*lc*3.14159*smoothstep(0.7,0.8,1.0-nv)*smoothstep(-0.25,0.45,ndl)*rim_amount*0.24;
    float nh=max(dot(N,normalize(L+V)),0.0); S+=lc*3.14159*pow(nh,16.0)*sheen*band;
    if(gloss>0.0){float sp=pow(nh,mix(14.0,110.0,gloss));S+=lc*3.14159*(smoothstep(0.42,0.52,sp)*0.55+sp*0.25)*gloss*band;}}
  // the two rim lights behind (range 9, no fall-off but the window)
  for(int i=0;i<2;i++){vec3 at=i==0?vec3(-1.9,2.4,1.5):vec3(1.9,2.0,1.7); vec3 lc=neutral(i==0?vec3(0.623960,0.715694,1.0)*3.0:vec3(1.0,0.791298,0.552011)*1.8);
    vec3 d=org+turn(at)-vW; float r=length(d),k=r/9.0; k*=k;k*=k;k=max(1.0-k,0.0);k*=k; D+=c*lc*smoothstep(-0.1,0.4,dot(N,d/r))*k;}
  vec3 O=D*c+S+E;
  #ifdef BALL
  { // ball_light.gdshader: the painted light that stays at one place of the picture while the ball turns
    vec3 nw=normalize(mat3(viewMatrix)*wn),vw=normalize(mat3(viewMatrix)*V),right=normalize(cross(vec3(0.0,1.0,0.0),vw)); vec2 p=vec2(dot(nw,right),dot(nw,cross(vw,right)));
	vec4 big = facet(p + 3.1, 3.4);
	vec4 small = facet(p + 5.7, 6.5);
	vec2 bm = big.xy - 3.1, sm = small.xy - 5.7;
	// the broad light lies in big facets, the spot in small ones
	float l = (1.0 - smoothstep(0.10, 0.80, length((bm - vec2(0.31,0.58) + vec2(0.02, 0.10)) * vec2(0.85, 1.0)))) * (0.55 + 0.6 * big.z);
	float far = length((mix(sm, p, 0.45) - vec2(0.31,0.58)) * vec2(0.9, 1.0));
	float s = (1.0 - smoothstep(0.03, 0.38, far)) * (0.40 + 0.70 * small.z);
	s = max(s, 1.0 - smoothstep(0.02, 0.17, length(p - vec2(0.31,0.58))));
	float d = smoothstep(0.0, 1.0, dot(p, vec2(-0.72, -0.55)));
	float w = smoothstep(1.0 - 0.06 * 2.6, 1.0 - 0.06 * 0.4, length(p)) * smoothstep(0.30, 0.95, dot(p, vec2(-0.12, -0.99)));
	l = clamp(l * 0.75 + 0.08 * big.w * l, 0.0, 1.0);
	s = clamp(s * 0.75, 0.0, 1.0);
	float b = max(l, d * 0.55);
	vec3 q = mix(dark_c,light_c, l / max(l + d * 0.55, 0.001));
	float a = b + s * (1.0 - b);
	q = mix(q,spot_c, s / max(a, 0.001));
	q = mix(q,rimc,w);
    float ba=mix(a,0.8,w);
    #ifdef EMI
      ba*=1.0-smoothstep(0.10,0.22,texture2D(tEmi,uv).r);
    #endif
    O=mix(O,q,ba); }
  #endif
  gl_FragColor=vec4(toScreen(O),1.0);
}`;
// the surfaces that are no toon at all (warden_look "own_shader"): face_marks.gdshader (glowing eyes and mouth on see-through paper) and well_mist.gdshader
// (Albert's deep brick well with mist flowing in it), as written there
const OWNV = VERT.replace("void main(){", "varying vec3 at,vP;\nvoid main(){").replace(/}\s*$/, `
  float ws=min(uv.y/0.86,1.0),wk=uv.y<=0.8601?1.0-0.32*ws:0.68*(1.0-uv.y)/0.14; at=vec3(vec2(cos(uv.x*6.2831853),sin(uv.x*6.2831853))*vec2(0.2474,0.2257)*wk,0.55*ws); vP=(viewMatrix*w).xyz; }`);
const OWN = {
face_marks: `uniform sampler2D tCol; uniform float glow,T;
vec3 film(vec3 x){return ((x*(0.88*x+0.06)+0.002)/(x*(0.88*x+0.6)+0.06))-0.0333333;}
vec3 toScreen(vec3 c){c=max(c,vec3(0.0));c=clamp(film(c)/film(vec3(6.0)),0.0,1.0);
  c=mix(1.055*pow(c,vec3(1.0/2.4))-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));
  c=mix(vec3(0.5),c,1.1); c=mix(vec3(dot(c,vec3(1.0))*0.33333),c,1.05); return clamp(c,0.0,1.0);}
varying vec2 vU; void main(){vec4 c=texture2D(tCol,vU); gl_FragColor=vec4(toScreen(c.rgb*glow),c.a);}`,
well_mist: `#define STEPS 7
#define wall_v 0.86
#define mist 1.0
#define ball vec4(0.0,0.050,-0.150,0.155)
#define mist_color vec3(0.0331,0.3185,0.2957)
#define mist_light vec3(0.2633,0.9114,0.7484)
varying vec3 at,vP; varying vec2 vU;
uniform sampler2D tCol; uniform float glow,T;
vec3 film(vec3 x){return ((x*(0.88*x+0.06)+0.002)/(x*(0.88*x+0.6)+0.06))-0.0333333;}
vec3 toScreen(vec3 c){c=max(c,vec3(0.0));c=clamp(film(c)/film(vec3(6.0)),0.0,1.0);
  c=mix(1.055*pow(c,vec3(1.0/2.4))-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));
  c=mix(vec3(0.5),c,1.1); c=mix(vec3(dot(c,vec3(1.0))*0.33333),c,1.05); return clamp(c,0.0,1.0);}
float hash3(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yxz + 33.33);
	return fract((p.x + p.y) * p.z);
}

float swirl(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec4 a = vec4(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)));
	vec4 b = vec4(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0)));
	a = mix(a, b, f.z);
	a.xy = mix(a.xy, a.zw, f.y);
	return mix(a.x, a.y, f.x);
}

// the pool of mist low in the shaft: 0 at the mouth, soft billows that turn about it
float pool(vec3 p, float t) {
	float a = t * 0.16 + p.z * 2.0;
	vec3 q = vec3(mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * p.xy, p.z);
	float n = swirl(q * 9.0 + vec3(0.0, 0.0, t * 0.30));
	n = 0.62 * n + 0.38 * swirl(q * 19.0 + vec3(n * 2.5, -t * 0.22, t * 0.45));
	return smoothstep(0.48, 0.80, n) * smoothstep(0.16, 0.34, p.z + 0.06 * n) * (1.0 - smoothstep(0.40, 0.54, p.z));
}

// strands that climb the wall, curling as they rise: u round the wall 0..1, d m down
float strands(float u, float d, float t) {
	float s = 0.0;
	for (int k = 0; k < 7; k++) {
		float f = float(k);
		float mid = (f + 0.35 * sin(f * 5.1)) / 7.0 + 0.026 * sin(d * 21.0 + t * 0.75 + f * 2.1) + 0.012 * sin(d * 47.0 + t * 1.15 + f * 4.3);
		float x = abs(fract(u - mid + 0.5) - 0.5) * 1.42;
		float top = 0.05 + 0.075 * (0.5 + 0.5 * sin(t * 0.23 + f * 1.9));
		float wide = mix(0.009, 0.040, smoothstep(top, 0.33, d));
		float thick = 0.40 + 0.60 * swirl(vec3(f * 7.0, d * 13.0 + t * 0.55, 3.0));
		s = max(s, exp(-x * x / (wide * wide)) * smoothstep(top, top + 0.11, d) * thick);
	}
	return s * (1.0 - smoothstep(0.30, 0.46, d));
}

void main(){ float t=T;
	// the line of sight in the well's own space, from how both change across the pixel (so it follows any pose)
	vec3 a = dFdx(vP), b = dFdy(vP), la = dFdx(at), lb = dFdy(at);
	vec3 n = normalize(cross(a, b)), ln = -normalize(cross(la, lb));
	vec3 v = normalize(vP);
	float aa = dot(a, a), ab = dot(a, b), bb = dot(b, b), va = dot(v, a), vb = dot(v, b);
	float det = max(aa * bb - ab * ab, 1e-20);
	vec3 dir = la * ((va * bb - vb * ab) / det) + lb * ((vb * aa - va * ab) / det) + ln * dot(v, n) * length(la) / length(a);
	dir = normalize(dir);
	float way = min(at.z / max(dir.z, 0.12), 0.75);  // m from the mouth to this pixel
	vec3 from = at - dir * way;
	vec3 c = texture2D(tCol,vU).rgb;
	// the head keeps the light from the wall under it
	vec3 up = normalize(vec3(0.20, 0.55, -0.75));
	vec3 to = ball.xyz - at;
	float past = length(to - up * dot(to, up));
	c *= mix(0.32, 1.0, smoothstep(ball.w * 0.55, ball.w * 1.5, past));
	float strand = strands(vU.x, at.z, t) * step(vU.y, wall_v);
	c = mix(c, mix(mist_color, mist_light, strand * 0.85), clamp(strand * 0.95 * mist, 0.0, 1.0));
	float clear = 1.0;
	vec3 lit = vec3(0.0);
	for (int i = 0; i < STEPS; i++) {
		vec3 p = from + dir * way * (float(i) + 0.5) / float(STEPS);
		float m = 1.0 - exp(-pool(p, t) * way / float(STEPS) * 9.0 * mist);
		float under = mix(0.55, 1.0, smoothstep(ball.w * 0.4, ball.w * 1.3, length((ball.xyz - p).xy)));
		lit += clear * m * mix(mist_color, mist_light, m * 0.9) * under * mix(1.0, 0.45, smoothstep(0.2, 0.5, p.z));
		clear *= 1.0 - m;
	}
	c = c * clear + lit;
  gl_FragColor=vec4(toScreen(c),1.0);}`,
};
const V3 = ["albedo", "rim_color", "shadow_tint", "light_tint", "sss_color", "fres_color", "own_ambient", "shade_floor", "emit_tint", "glow_core", "glow_edge", "char_col", "paint_glow_color", "ramp_hi", "ramp_lo", "ramp_skin_lo"];
const V4 = ["hue_key", "hue_key_sv"];
const F = "rim_amount,glow,shade,paint,sky_ao,gloss,sss,sheen,ramp,shadow_sat,fres,fres_tint,top_light,light_neutral,light_neutral_warm,desat,dark_lift,edge_dark,normal_k,paint_glow,paint_glow_width,emit,emit_flicker,char_k,char_reach,hue_key_sat,hue_key_val,irid,tex_bias,form_ramp,skin_k,hair_k,metal_k,sheen_k,eye_k,roll".split(",");
export function toonKit(THREE) {
  const T = { value: 0 }, az = { value: 0 };
  function mat(src, u, two, org, hasColor, cell) {
    if (u.own) {
      if (!OWN[u.own]) return src; const see = u.own === "face_marks";
      if (src.map) { src.map.wrapS = src.map.wrapT = see ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; src.map.needsUpdate = true; }
      return new THREE.ShaderMaterial({ name: src.name, uniforms: { T, tCol: { value: src.map }, glow: { value: u.glow || 1.25 } }, vertexShader: OWNV, fragmentShader: OWN[u.own], transparent: see, depthWrite: !see, toneMapped: false });
    }
    const tCol = src.map || null, tNrm = src.normalMap || null, tEmi = u.use_emit && src.emissiveMap || null, d = { SURF: Math.round(u.surface || 0) };
    if (tCol) d.COL = 1; if (tNrm) d.NRM = 1; if (tEmi) d.EMI = 1; if (u.glow_key) d.HOT = 1; if (u.glow_core) d.GCORE = 1; if (u.emit_tint) d.ETINT = 1; if (u.hue_key) d.HKEY = 1; if (u.ball) d.BALL = 1;
    const tPart = u.parts && src.metalnessMap || null; if (tPart) d.PARTS = 1; // (what each texel is sits in the metallic-roughness slot)
    const vao = !!(u.vertex_ao && hasColor); if (vao) d.VAO = 1; if (cell !== undefined) d.CELL = 1;
    const card = src.name.startsWith("card"); if (card) d.CARD = 1;
    const un = { T, az, org: { value: org }, tCol: { value: tCol }, tNrm: { value: tNrm }, tEmi: { value: tEmi }, tPart: { value: tPart }, stage_key: { value: u.stage_key === undefined ? 1 : u.stage_key }, cell: { value: new THREE.Vector4(0.25, 0.5, ((cell || 0) % 4) / 4, Math.floor((cell || 0) / 4) / 2) },
      alpha_k: { value: u.alpha_k === undefined ? 1 : u.alpha_k }, cardSheen: { value: new THREE.Vector3(0.6939, 0.8228, 1) } };
    for (const k of V3) { const v = u[k] || [0, 0, 0]; un[k] = { value: new THREE.Vector3(v[0], v[1], v[2]) }; }
    for (const k of V4) { const v = u[k] || [0, 0, 0, 0]; un[k] = { value: new THREE.Vector4(v[0], v[1], v[2], v[3]) }; }
    for (const k of F) un[k] = { value: +u[k] || 0 };
    if (card) { un.glow.value = 0.12; un.sheen.value = 0.35; }
    for (const t of [tCol, tNrm, tEmi, tPart]) if (t) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 1; t.needsUpdate = true; }
    const m = new THREE.ShaderMaterial({ name: src.name, uniforms: un, defines: d, vertexShader: VERT, fragmentShader: FRAG, vertexColors: vao, side: card || two ? THREE.DoubleSide : THREE.FrontSide,
      transparent: card, depthWrite: !card, toneMapped: false });
    return m;
  }
  return {
    // true when at least one surface got the game's look (a model the build has no look for keeps its .glb material)
    dress(root, look, anchor, cells) {
      if (!look || !look.m) return false; let n = 0; const two = look.two, org = (anchor || root).position;
      root.traverse(o => {
        if (!o.isMesh) return;
        const one = !Array.isArray(o.material), ts = Array.isArray(two) ? two.includes(o.name) || (o.parent && two.includes(o.parent.name)) : !!two;
        const out = (one ? [o.material] : o.material).map(m => {
          const u = look.m[m.name]; if (!u || m.isShaderMaterial) return m;
          const mood = /^eyes-mood_(\w+)$/.exec(m.name), cell = mood && cells ? cells[mood[1]] : undefined; n++;
          return mat(m, u, ts, org, !!o.geometry.attributes.color, cell);
        });
        o.material = one ? out[0] : out;
      });
      return n > 0;
    },
    // the lights stay with the camera, like the pick screen where the Hunter turns and the lamps do not
    tick(t, camera, target) { T.value = t; az.value = Math.atan2(-(camera.position.x - target.x), -(camera.position.z - target.z)); },
  };
}
