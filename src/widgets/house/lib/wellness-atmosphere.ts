// Masks use the existing wellness photograph; no generated replacement plate.
export const wellnessAtmosphere = `
float wellnessPool(vec2 p){
  float depth=clamp((p.y-.478)/.388,0.,1.);
  float width=.090+depth*.372;
  return smoothstep(.478,.490,p.y)*(1.-smoothstep(.857,.867,p.y))
    *(1.-smoothstep(width-.012,width,abs(p.x-.5)));
}
float wellnessFall(vec2 p){return region(p,vec4(.446,.403,.551,.461),.002);}
float wellnessGlass(vec2 p){
  float across=clamp((p.x-.724)/.276,0.,1.);
  float top=mix(.172,.034,across), bottom=mix(.478,.546,across);
  float pane=smoothstep(.727,.735,p.x)*smoothstep(top+.007,top+.018,p.y)
    *(1.-smoothstep(bottom-.014,bottom-.005,p.y));
  // Clear mullions and the central handle remain sharp in front of the mist.
  pane*=smoothstep(.001,.004,abs(p.x-.794));
  pane*=smoothstep(.002,.005,abs(p.x-.850));
  pane*=1.-region(p,vec4(.837,.307,.859,.392),.004);
  return pane;
}
vec2 wellnessRefraction(vec2 p){
  float water=wellnessPool(p);
  float depth=clamp((p.y-.478)/.388,0.,1.);
  float perspective=mix(.32,1.,depth);
  float waveA=sin(p.x*71.+p.y*43.-uTime*2.2);
  float waveB=sin(p.x*117.-p.y*64.+uTime*1.6);
  vec2 ripple=vec2(waveA*.0030+waveB*.0012,
    cos(p.x*65.+p.y*81.-uTime*1.9)*.0021)*water*perspective;
  float cascade=wellnessFall(p);
  // Flow downward only between the stone spillway lip and its existing basin.
  ripple+=vec2(sin(p.x*950.+uTime*2.8)*.00045,
    sin(p.y*580.-uTime*24.+sin(p.x*780.))*.0018)*cascade;
  return ripple*uMotion;
}
vec3 wellnessAtmosphereColor(vec2 p,vec3 color){
  float pool=wellnessPool(p);
  if(pool>.001){
    float depth=clamp((p.y-.478)/.388,0.,1.);
    float ripples=sin(p.y*135.-uTime*2.7+sin(p.x*52.+uTime*.45)*1.7);
    float crossWave=sin(p.x*97.+p.y*66.+uTime*1.75);
    float shimmer=pow(max(0.,ripples*.75+crossWave*.25),7.);
    float impact=length((p-vec2(.5,.487))*vec2(1.0,2.4));
    float rings=pow(max(0.,sin(impact*220.-uTime*3.6)),7.)*exp(-impact*17.);
    color*=1.+ripples*.085*pool*uMotion;
    color+=vec3(.065,.14,.15)*(shimmer*(.35+.65*depth)+rings)*pool
      *(.10+.90*uLights.y)*uMotion;
  }
  float fall=wellnessFall(p);
  if(fall>.001){
    float descent=clamp((p.y-.403)/.058,0.,1.);
    float strands=pow(.5+.5*sin(p.x*1650.+sin(p.y*110.-uTime*8.)*.45),2.);
    float flow=.45+.55*atmosphereNoise(vec2(p.x*780.,p.y*340.-uTime*12.));
    float foam=exp(-pow((p.y-.458)/.003,2.))
      *(.55+.45*sin(p.x*1120.+uTime*9.)*sin(p.x*780.-uTime*11.));
    color+=vec3(.15,.16,.15)*(strands*flow*(.45+.55*descent)+foam*.8)
      *fall*(.12+.88*uLights.x)*uMotion;
  }
  float glass=wellnessGlass(p);
  if(glass>.001){
    // Two translucent layers ascend at different speeds, behind the glazing.
    vec2 drift=vec2(p.x*15.+sin(uTime*.32+p.y*9.)*.32,p.y*12.+uTime*.24);
    float steam=atmosphereNoise(drift)*.65
      +atmosphereNoise(drift*2.2+vec2(sin(uTime*.23)*.6,uTime*.07)+4.)*.35;
    steam=smoothstep(.27,.70,steam);
    float rising=1.-smoothstep(.14,.52,p.y);
    float plume=ellipse(p,vec2(.90+sin(uTime*.27)*.012,.31),vec2(.10,.22));
    float haze=(.045+steam*(.18+.20*rising)+plume*steam*.12)*glass;
    float saunaLight=.12+.88*uLights.z;
    color=mix(color,vec3(.58,.57,.53)*saunaLight,haze);
    // Fixed-position beads plus occasional short sliding drops, all confined
    // to glass. Cell hashing prevents a regular dotted pattern.
    vec2 grid=p*vec2(110.,64.);
    vec2 cell=floor(grid), local=fract(grid);
    float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
    vec2 center=vec2(.18+fract(seed*73.1)*.64,.18+fract(seed*139.7)*.64);
    float slide=step(.972,seed)*uMotion;
    center.y+=sin(uTime*.27+seed*200.)*.12*slide;
    vec2 q=(local-center)*vec2(1.,1.35);
    float radius=mix(.045,.11,fract(seed*93.));
    float distanceToDrop=length(q);
    float aa=max(fwidth(distanceToDrop),.018);
    float rim=1.-smoothstep(aa,aa*2.,abs(distanceToDrop-radius));
    float inside=1.-smoothstep(radius-aa,radius+aa,distanceToDrop);
    float bead=step(.84,seed)*glass;
    float glint=exp(-dot(q-vec2(-radius*.3,-radius*.4),q-vec2(-radius*.3,-radius*.4))*850.);
    color*=1.-inside*bead*.08;
    color+=vec3(.26,.24,.20)*(rim*.22+glint*.45)*bead*saunaLight;
  }
  return color;
}
`;
