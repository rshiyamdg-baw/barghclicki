export const entranceAtmosphere = `
float plantingMask(vec2 p){
  float tree=ellipse(p,vec2(.10,.46),vec2(.16,.18));
  float willow=ellipse(p,vec2(.94,.45),vec2(.09,.19));
  float grasses=ellipse(p,vec2(.23,.87),vec2(.13,.10));
  float border=ellipse(p,vec2(.79,.68),vec2(.19,.037));
  return max(max(tree,willow),max(grasses,border));
}
vec2 entranceWind(vec2 p){
  float t=uTime*uMotion;
  float canopy=smoothstep(.15,.85,plantingMask(p));
  float breeze=sin(t*.82+p.y*12.)*.7+sin(t*1.53+p.x*23.)*.3;
  vec2 wind=vec2(breeze*.00235,sin(t*1.1+p.x*30.)*.0006)*canopy;
  float sky=smoothstep(.32,.36,p.x)*(1.-smoothstep(.14,.18,p.y));
  float moon=1.-smoothstep(.025,.06,length((p-vec2(.937,.096))*vec2(1.777,1.)));
  wind.x+=sin(t*.055)*.008*sky*(1.-moon);
  return wind*uMotion;
}
vec3 entranceAtmosphereColor(vec2 p,vec3 original){
  // Independent surface masks avoid nearest-light blending between circuits.
  float facadeTop=mix(.104,.300,clamp((p.x-.119)/.218,0.,1.));
  // Pixel-traced top of the stone ledge, from (200,390) to (563,458).
  float facadeBottom=mix(.4160,.4882,clamp((p.x-.1196)/.2171,0.,1.));
  float facade=region(p,vec4(.1196,facadeTop,.3367,facadeBottom),.0012);
  float redLeaves=smoothstep(.08,.18,original.r-original.g)
    *(1.-smoothstep(.34,.48,original.g/max(original.r,.001)))
    *region(p,vec4(.10,.30,.30,.52),.012);
  facade*=1.-redLeaves;
  float entry=region(p,vec4(.372,.386,.511,.710),.006);
  // Foreground foliage crosses the lower window and climbs up its right edge.
  float plantTop=.684-.020*smoothstep(.575,.650,p.x)
    +.008*smoothstep(.65,.70,p.x)-.012*smoothstep(.72,.79,p.x)
    -.047*smoothstep(.785,.827,p.x);
  float foreground=region(p,vec4(.584,plantTop,.863,.744),.004);
  float living=region(p,vec4(.542,.457,.828,.680),.003)*(1.-foreground);
  float gardenLeft=ellipse(p,vec2(.13,.67),vec2(.18,.15))*.85;
  float gardenRight=max(region(p,vec4(.565,.725,1.,.779),.004),ellipse(p,vec2(.92,.65),vec2(.09,.09))*.85);
  gardenRight=max(gardenRight,foreground*smoothstep(.60,.73,p.y)*.8);
  float architecture=max(facade,max(entry,living));
  gardenLeft*=1.-architecture;
  gardenRight*=1.-architecture;
  float off=facade*(1.-uLights.x)+entry*(1.-uLights.z)+living*(1.-uLights.w)
    +gardenLeft*(1.-uLights.y)+gardenRight*(1.-uGardenRight);
  // Reflections follow their source and remain confined to the paving below it.
  float paving=smoothstep(.78,.84,p.y);
  off=max(off,paving*max(ellipse(p,vec2(.44,.83),vec2(.075,.14))*(1.-uLights.z)*.8,
    ellipse(p,vec2(.71,.85),vec2(.16,.13))*(1.-uLights.w)*.5));
  vec3 ambient=original*vec3(.30,.39,.54);
  float warm=smoothstep(.02,.18,original.r-original.b);
  ambient=mix(ambient,vec3(dot(ambient,vec3(.2126,.7152,.0722)))*vec3(.83,.96,1.12),warm*.8);
  vec3 color=mix(original,ambient,clamp(off,0.,1.));
  float t=uTime*uMotion;
  float sky=smoothstep(.32,.36,p.x)*(1.-smoothstep(.145,.185,p.y));
  float moon=1.-smoothstep(.025,.065,length((p-vec2(.937,.096))*vec2(1.777,1.)));
  if(sky>.001){
    vec2 drift=vec2(p.x*6.-t*.025,p.y*19.);
    float clouds=atmosphereNoise(drift)*.65+atmosphereNoise(drift*2.1+4.)*.35;
    float bank=smoothstep(.35,.73,clouds);
    vec3 cloudColor=vec3(.24,.30,.39);
    color=mix(color,cloudColor,bank*.32*sky*(1.-moon*.85));
    for(int i=0;i<4;i++){
      float seed=float(i);
      float flight=fract(t*.027+.11+seed*.19);
      vec2 center=vec2(.36+flight*.53,.125+seed*.012+sin(t*.45+seed)*.006);
      vec2 q=(p-center)*vec2(1.777,1.);
      float span=.0046+seed*.00035;
      float wing=-.001+sin(t*(5.+seed*.21)+seed)*.0028;
      vec2 left=vec2(-span,wing), right=vec2(span,wing), body=vec2(0.,.0005);
      vec2 ab=body-left, bc=right-body;
      float dl=length(q-left-ab*clamp(dot(q-left,ab)/dot(ab,ab),0.,1.));
      float dr=length(q-body-bc*clamp(dot(q-body,bc)/dot(bc,bc),0.,1.));
      float distanceToWing=min(dl,dr);
      float silhouette=1.-smoothstep(.00045,.00045+max(fwidth(distanceToWing),.0002),distanceToWing);
      float edge=smoothstep(0.,.07,flight)*(1.-smoothstep(.93,1.,flight));
      color=mix(color,vec3(.018,.025,.034),silhouette*edge*sky*.95);
    }
  }
  if(uMotion<.5||uLights.w<.001) return color;
  // Leaf-shaped shadows move only over the rear living-room wall.
  float wall=region(p,vec4(.765,.515,.799,.610),.006);
  if(wall<.001) return color;
  float shadow=0.;
  for(int i=0;i<4;i++){
    float seed=float(i);
    vec2 center=vec2(.774+seed*.005+sin(t*.65+seed)*.002,
      .533+seed*.017+sin(t*.43+seed)*.003);
    vec2 q=(p-center)*vec2(1.777,1.);
    q=mat2(.8,-.6,.6,.8)*q;
    shadow+=exp(-dot(q/vec2(.009,.0038),q/vec2(.009,.0038))*2.);
  }
  color*=1.-min(shadow,.9)*wall*.13*uLights.w*uMotion;
  return color;
}
`;
