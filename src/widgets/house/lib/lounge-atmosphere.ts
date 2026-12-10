// Photo-space effects share the owning plate's clock: no extra render loop.
export const loungeAtmosphere = `
float loungeTank(vec2 p){return region(p,vec4(.658,.448,.768,.610),.002);}
float loungeCandles(vec2 p){
  float wax=max(ellipse(p,vec2(.545,.823),vec2(.013,.040)),
    max(ellipse(p,vec2(.568,.805),vec2(.014,.051)),ellipse(p,vec2(.575,.842),vec2(.012,.024))));
  return smoothstep(.025,.38,wax);
}
float loungeEnergy(vec2 p){
  float wall=region(p,vec4(.166,.224,.628,.785),.004);
  float trees=max(region(p,vec4(.017,.214,.140,.774),.006),region(p,vec4(.910,.22,1.,.82),.012));
  float energy=mix(uLights.w,uLights.x,wall);
  energy=mix(energy,uLights.y,trees);
  energy=mix(energy,uLights.z,loungeTank(p));
  // Candle wax, flames and their local tabletop pool are never switched off.
  float pool=ellipse(p,vec2(.561,.858),vec2(.095,.033))*.60;
  return max(energy,max(loungeCandles(p),pool));
}
vec2 loungeFlameWind(vec2 p){
  float flame=max(ellipse(p,vec2(.545,.789),vec2(.003,.010)),
    max(ellipse(p,vec2(.568,.759),vec2(.003,.010)),ellipse(p,vec2(.575,.823),vec2(.003,.009))));
  float foliage=smoothstep(.18,.78,ellipse(p,vec2(.085,.36),vec2(.047,.12)));
  float sway=sin(uTime*.86+p.y*19.)*.00155*foliage;
  return vec2((sin(uTime*4.3)*.00065*flame+sway)*uMotion,0.);
}
vec3 loungeAtmosphereColor(vec2 p,vec3 color){
  float tank=loungeTank(p);
  if(tank>.001){
    // A narrow aerator stream: individual bubbles rise with independent phases,
    // sway, shrink with depth, and fade before they reach the waterline.
    for(int i=0;i<14;i++){
      float seed=float(i)*2.399963;
      float progress=fract(uTime*(.12+.025*sin(seed))+float(i)/14.);
      vec2 center=vec2(.746+sin(seed+uTime*1.1)*.0013,.598-progress*.137);
      float radius=.0009+.00035*sin(seed);
      vec2 q=(p-center)*vec2(1.777,1.);
      float distanceToBubble=length(q);
      float aa=max(fwidth(distanceToBubble),.00012);
      float ring=1.-smoothstep(aa,aa*2.,abs(distanceToBubble-radius));
      float highlight=exp(-dot(q-vec2(-radius*.35,-radius*.4),q-vec2(-radius*.35,-radius*.4))*2400000.);
      float fade=smoothstep(0.,.08,progress)*(1.-smoothstep(.90,1.,progress));
      color+=vec3(.33,.57,.63)*(ring*.28+highlight*.5)*fade*tank*uLights.z;
    }
    color+=vec3(.008,.018,.021)*tank*uLights.z*(.5+.5*sin(p.y*160.+uTime*.8))*uMotion;
  }
  float flicker=(.5+.5*sin(uTime*4.7)*sin(uTime*7.3))*uMotion;
  float halo=ellipse(p,vec2(.563,.796),vec2(.035,.066));
  color+=vec3(.032,.014,.003)*halo*flicker;
  return color;
}
`;
