// The v2 balcony uses three bounded linear fixtures and a small sky opening.
export const journalAtmosphere = `
float journalSegment(vec2 p,vec2 a,vec2 b){
  vec2 ab=b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/max(dot(ab,ab),.000001),0.,1.));
}
float journalSky(vec2 p){
  return smoothstep(.575,.600,p.x)*(1.-smoothstep(.715,.726,p.x))*(1.-smoothstep(.310,.335,p.y));
}
vec2 journalCloudDrift(vec2 p){
  vec2 clouds=vec2(sin(uTime*.030)*.014,sin(uTime*.021)*.003)*journalSky(p);
  float leaves=ellipse(p,vec2(.440,.267),vec2(.075,.155))*(1.-smoothstep(.39,.45,p.y));
  vec2 breeze=vec2(sin(uTime*.73+p.y*19.)*.0030,sin(uTime*.57+p.x*31.)*.00082)*leaves;
  return (clouds+breeze)*uMotion;
}
vec3 journalRelight(vec2 p,vec3 original){
  float niche=region(p,vec4(.034,.008,.284,.553),.004);
  float planter=region(p,vec4(.355,.420,.493,.559),.008);
  float benchTop=mix(.690,.746,clamp((p.x-.751)/.249,0.,1.));
  float bench=smoothstep(.742,.755,p.x)*smoothstep(benchTop-.005,benchTop+.006,p.y)
    *(1.-smoothstep(benchTop+.105,benchTop+.130,p.y));
  float warm=smoothstep(.025,.15,original.r-original.b);
  float removed=max(niche*(1.-uLights.x),max(planter*(1.-uLights.y),bench*(1.-uLights.z)));
  float luma=dot(original,vec3(.2126,.7152,.0722));
  vec3 ambient=mix(original,vec3(luma)*vec3(.65,.71,.80),warm*.72);
  vec3 color=mix(original,ambient,removed);
  float nicheLine=1.-smoothstep(.0008,.0028,journalSegment(p,vec2(.039,.010),vec2(.267,.073)));
  float planterLine=(1.-smoothstep(.001,.003,abs(p.y-.547)))*region(p,vec4(.375,.539,.477,.553),.001);
  float benchLine=(1.-smoothstep(.002,.005,abs(p.y-benchTop)))*smoothstep(.745,.756,p.x);
  float emitter=max(nicheLine*(1.-uLights.x),max(planterLine*(1.-uLights.y),benchLine*(1.-uLights.z)));
  return mix(color,vec3(.10,.095,.083),emitter*warm);
}
vec3 journalAtmosphereColor(vec2 p,vec3 color){
  // Steam is anchored to the new coffee rim, independent of electric switches.
  if(p.x>.545&&p.x<.610&&p.y>.587&&p.y<.715){
    float height=clamp((.712-p.y)/.125,0.,1.);
    float steam=0.;
    for(int i=0;i<3;i++){
      float seed=float(i)*2.1;
      float center=.574+sin(height*10.-uTime*.95+seed)*(.0015+height*.007)+(float(i)-1.)*.003;
      float width=.003+height*.0045;
      steam+=exp(-pow((p.x-center)/width,2.))*(.62+.38*sin(height*15.-uTime*1.7+seed));
    }
    float fade=smoothstep(0.,.10,height)*(1.-smoothstep(.60,1.,height));
    color=mix(color,vec3(.87,.88,.87),clamp(steam*fade*.32,0.,.46));
  }
  if(p.y>.11&&p.y<.29&&p.x>.580&&p.x<.715){
    for(int i=0;i<3;i++){
      float seed=float(i), flight=fract(uTime*.022+.16+seed*.26);
      vec2 center=vec2(.600+flight*.112,.170+seed*.027+sin(uTime*.28+seed)*.008);
      vec2 q=(p-center)*vec2(1.777,1.);
      float span=.0042+seed*.00030;
      float wing=-.0009-sin(uTime*(3.3+seed*.24)+seed*2.)*.0020;
      float d=min(journalSegment(q,vec2(-span,wing),vec2(0.,.0004)),journalSegment(q,vec2(0.,.0004),vec2(span,wing)));
      float silhouette=1.-smoothstep(.00040,.00040+max(fwidth(d),.00020),d);
      float edge=smoothstep(0.,.08,flight)*(1.-smoothstep(.92,1.,flight));
      color=mix(color,vec3(.025,.034,.043),silhouette*edge*.90);
    }
  }
  return color;
}
`;
