import { projectLightAreas, projectLightStrips } from '@/shared/config/lighting';
import type { PhotoPoint } from '@/shared/config/scene-plates';

const vector = (point: PhotoPoint) => `vec2(${point.map((value) => value.toFixed(6)).join(',')})`;
const area = (index: number) =>
  `projectQuad(p,${projectLightAreas[index].map(vector).join(',')},.0015)`;
const strip = (index: number) =>
  `projectSegment(p,${projectLightStrips[index].map(vector).join(',')})`;

export const projectAtmosphere = `
float projectSegment(vec2 p,vec2 a,vec2 b){
  vec2 ab=b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
}
float projectEdge(vec2 p,vec2 a,vec2 b){
  vec2 edge=b-a;
  return (edge.x*(p.y-a.y)-edge.y*(p.x-a.x))/length(edge);
}
float projectQuad(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d,float feather){
  float distanceToEdge=min(min(projectEdge(p,a,b),projectEdge(p,b,c)),min(projectEdge(p,c,d),projectEdge(p,d,a)));
  return smoothstep(-feather,feather,distanceToEdge);
}
vec2 projectWind(vec2 p){
  float canopy=ellipse(p,vec2(.46,.16),vec2(.18,.19));
  float grasses=ellipse(p,vec2(.46,.48),vec2(.10,.08));
  float trailing=ellipse(p,vec2(.187,.387),vec2(.021,.105));
  float garden=ellipse(p,vec2(.68,.46),vec2(.065,.07));
  float mask=max(max(canopy,grasses),max(trailing,garden));
  float gust=sin(uTime*.72+p.y*14.)*.7+sin(uTime*1.24+p.x*27.)*.3;
  vec2 wind=vec2(gust*.00255,sin(uTime*.64+p.x*23.)*.0006)*mask;
  float sky=region(p,vec4(.71,.025,.98,.23),.025);
  wind.x+=sin(uTime*.06)*.004*sky;
  return wind*uMotion;
}
vec3 projectRelight(vec2 p,vec3 original){
  float interior=${area(1)};
  float gardenRoom=${area(2)};
  float counter=${area(3)};
  float shelfDistance=${strip(0)};
  float counterDistance=${strip(1)};
  float shelfLine=1.-smoothstep(.0020,.0040,shelfDistance);
  float counterLine=1.-smoothstep(.0040,.0075,counterDistance);
  float warmth=smoothstep(.035,.18,original.r-original.b);
  float shelfWall=region(p,vec4(.043,.402,.175,.65),.003);
  float shelfSpill=shelfWall*(1.-smoothstep(.435,.635,p.y));
  float counterSpill=counter*exp(-max(0.,p.y-mix(.582,.631,clamp((p.x-.736)/.264,0.,1.)))*7.);
  float removed=max(max(shelfSpill*(1.-uLights.x),interior*(1.-uLights.y)),
    max(gardenRoom*(1.-uLights.z),counterSpill*(1.-uLights.w)))*warmth;
  float luma=dot(original,vec3(.2126,.7152,.0722));
  vec3 ambient=mix(original,vec3(luma)*vec3(.87,.94,1.),warmth*.86);
  ambient*=mix(.68,.38,max(interior,gardenRoom));
  vec3 shelfAmbient=vec3(luma)*vec3(1.02,1.,.95)*.82;
  ambient=mix(ambient,shelfAmbient,shelfWall);
  vec3 color=mix(original,ambient,clamp(removed,0.,1.));
  float emitter=max(shelfLine*(1.-uLights.x),counterLine*(1.-uLights.w));
  return mix(color,vec3(.14,.15,.15),emitter*warmth);
}
vec3 projectAtmosphereColor(vec2 p,vec3 color){
  float sky=region(p,vec4(.69,.07,.96,.225),.012);
  if(sky>.001){
    for(int i=0;i<3;i++){
      float seed=float(i), flight=fract(uTime*.025+seed*.23+.12);
      vec2 center=vec2(.69+flight*.27,.125+seed*.021+sin(uTime*.4+seed)*.005);
      vec2 q=(p-center)*vec2(1.777,1.);
      float span=.0037+seed*.0003;
      float wing=-.0006+sin(uTime*(5.+seed*.23)+seed)*.0021;
      float d=min(projectSegment(q,vec2(-span,wing),vec2(0.,.0003)),projectSegment(q,vec2(0.,.0003),vec2(span,wing)));
      float bird=1.-smoothstep(.00035,.00035+max(fwidth(d),.0002),d);
      float fade=smoothstep(0.,.06,flight)*(1.-smoothstep(.94,1.,flight));
      color=mix(color,vec3(.045,.052,.058),bird*fade*sky*.9);
    }
  }
  return color;
}
`;
