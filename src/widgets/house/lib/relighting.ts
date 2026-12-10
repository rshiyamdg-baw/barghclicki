import { entranceAtmosphere } from './entrance-atmosphere';
import { loungeAtmosphere } from './lounge-atmosphere';
import { wellnessAtmosphere } from './wellness-atmosphere';
import { projectAtmosphere } from './project-atmosphere';
import { journalAtmosphere } from './journal-atmosphere';
export const plateVertex = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;

export const plateFragment = `
varying vec2 vUv;
uniform sampler2D uPlate;
uniform vec4 uLights;
uniform float uTelevision;
uniform float uGardenRight;
uniform float uKind;
uniform float uTime;
uniform float uMotion;
uniform float uOpacity;
uniform vec3 uClick;
float ellipse(vec2 p,vec2 center,vec2 radius){vec2 q=(p-center)/radius;return exp(-dot(q,q)*2.);}
float region(vec2 p,vec4 bounds,float soft){
 return smoothstep(bounds.x-soft,bounds.x+soft,p.x)*(1.-smoothstep(bounds.z-soft,bounds.z+soft,p.x))*smoothstep(bounds.y-soft,bounds.y+soft,p.y)*(1.-smoothstep(bounds.w-soft,bounds.w+soft,p.y));
}
float atmosphereNoise(vec2 p){
  vec2 cell=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  float a=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
  float b=fract(sin(dot(cell+vec2(1.,0.),vec2(127.1,311.7)))*43758.5453);
  float c=fract(sin(dot(cell+vec2(0.,1.),vec2(127.1,311.7)))*43758.5453);
  float d=fract(sin(dot(cell+1.,vec2(127.1,311.7)))*43758.5453);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
${entranceAtmosphere}
${loungeAtmosphere}
${wellnessAtmosphere}
${journalAtmosphere}
${projectAtmosphere}
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y);
  vec2 motion=vec2(0.);
  if(uMotion>.5){
    if(uKind<.5) motion=entranceWind(p);
    else if(uKind<1.5) motion=loungeFlameWind(p);
    else if(uKind<2.5) motion=projectWind(p);
    else if(uKind<3.5) motion=journalCloudDrift(p);
    else motion=wellnessRefraction(p);
  }
  vec3 original=texture2D(uPlate,vUv+vec2(motion.x,-motion.y)).rgb;
  vec3 color;
  if(uKind<.5){
    color=entranceAtmosphereColor(p,original);
  } else if(uKind<1.5){
    float energy=loungeEnergy(p);
    float luma=dot(original,vec3(.2126,.7152,.0722));
    vec3 unlit=mix(vec3(luma),original,.28)*vec3(.07,.085,.11);
    color=mix(unlit,original,energy);
    if(uMotion>.5) color=loungeAtmosphereColor(p,color);
    color+=vec3(.018,.028,.035)*ellipse(p,vec2(.397,.45),vec2(.23,.26))*uTelevision*(1.-energy*.8);
  } else if(uKind<2.5){
    color=projectRelight(p,original);
    if(uMotion>.5) color=projectAtmosphereColor(p,color);
  } else if(uKind<3.5){
    color=journalRelight(p,original);
    if(uMotion>.5) color=journalAtmosphereColor(p,color);
  } else {
    float pool=wellnessPool(p);
    float sauna=smoothstep(.69,.77,p.x)*(1.-smoothstep(.53,.66,p.y));
    float gym=(1.-smoothstep(.23,.32,p.x))*(1.-smoothstep(.5,.65,p.y));
    float local=max(pool,max(sauna,gym));
    float own=pool*uLights.y+sauna*uLights.z+gym*uLights.w;
    float energy=clamp(uLights.x*(1.-local*.9)+own,0.,1.);
    float luma=dot(original,vec3(.2126,.7152,.0722));
    float emitter=smoothstep(.64,.96,max(original.r,max(original.g,original.b)));
    vec3 unlit=mix(vec3(luma),original,.28)*vec3(.07,.085,.11)*mix(1.,.15,emitter);
    color=mix(unlit,original,energy);
    if(uMotion>.5) color=wellnessAtmosphereColor(p,color);
  }
  // Six short rays expand from the click and fade within half a second.
  if(uClick.z<.48){
    float age=clamp(uClick.z/.48,0.,1.);
    float travel=1.-pow(1.-age,3.);
    vec2 q=(p-uClick.xy)*vec2(1.777,1.);
    float rays=0.;
    for(int i=0;i<6;i++){
      float angle=float(i)*1.0472+.3;
      vec2 direction=vec2(cos(angle),sin(angle));
      float start=.009+travel*.024;
      float along=clamp(dot(q,direction),start,start+.010*(1.-age*.5));
      float distanceToRay=length(q-direction*along);
      float aa=max(fwidth(distanceToRay),.00025);
      rays=max(rays,1.-smoothstep(.00065,.00065+aa,distanceToRay));
    }
    color=mix(color,vec3(.95,.84,.50),rays*(1.-age)*.95);
  }
  gl_FragColor=vec4(color,uOpacity);
}
`;
