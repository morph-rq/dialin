// The house renderer accumulates a sharp still when the camera stops. Reuse
// that picture and its linear eye depth for the small moving street scene.
// This avoids ghosting and keeps the expensive sun and stone passes at rest.
export function traffic(T, stage, map) {
  const e = stage.e, scene = new T.Scene();
  const uniforms = {
    under: { value: null }, size: { value: new T.Vector2() }, night: { value: 0 },
    frame: map.frame, amount: map.amount, closeup: map.closeup, portrait: map.portrait
  };
  const material = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:true,
    vertexShader:`
      varying vec3 dye, normalW, point;
      varying vec2 st;
      void main(){
        mat3 m = mat3(instanceMatrix);
        normalW = normalize(m * (normal / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        point = (instanceMatrix * vec4(position,1.)).xyz;
        dye = instanceColor;
        st = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
      }`,
    fragmentShader:`
      uniform sampler2D under;
      uniform vec2 size;
      uniform float night, amount, closeup;
      uniform bool portrait;
      uniform vec4 frame;
      varying vec3 dye, normalW, point;
      varying vec2 st;
      void main() {
        vec2 screen = gl_FragCoord.xy / size;
        if (1./gl_FragCoord.w > texture2D(under,screen).a + .34) discard;
        vec2 q = (screen-frame.xy) / frame.zw;
        float a = smoothstep(-.09,.12,q.x)*smoothstep(-.045,.085,1.-q.x)
                * smoothstep(.035,.142,q.y)*smoothstep(.035,.18,1.-q.y)*amount;
        if (!portrait) a *= mix(1.,smoothstep(-.025,.11,q.x),closeup);
        a *= 1.-smoothstep(84.,122.,length(point.xy));
        if (a<.01) discard;
        #ifdef SHADOW
          float d = length(st*2.-1.);
          if (dye.r>1.) {
            float beam=1.-smoothstep(.15,.97,d);
            gl_FragColor=vec4(vec3(1.,.79,.48),a*night*.31*beam*(1.-st.x));
          } else gl_FragColor = vec4(vec3(.085,.063,.044),a*.46*(1.-smoothstep(.31,1.,d)));
        #else
          vec3 n = normalize(normalW), eye = normalize(cameraPosition-point);
          vec3 sun = normalize(vec3(-.72,-.47,1.));
          float key = max(0.,dot(sun,n));
          vec3 col = dye*(.61+.25*n.z+.33*key);
          float gleam = pow(max(0.,dot(normalize(eye+sun),n)),22.);
          col += .18*gleam + .09*pow(1.-abs(dot(n,eye)),3.);
          col *= mix(vec3(1.),vec3(.59,.55,.47),night);
          if (dye.r>1.) col=vec3(1.,.86,.64)*(.89+.16*night);
          if (dye.b>1.) col=vec3(.95,.18,.075);
          gl_FragColor=vec4(col,a);
        #endif
      }`
  });
  const shade=material.clone();
  shade.uniforms=uniforms;
  shade.defines={SHADOW:1};
  shade.depthWrite=false;
  const batches=[];
  function batch(name,geometry,n,mat=material) {
    const mesh=new T.InstancedMesh(geometry,mat,n);
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;
    if(mat===shade) mesh.renderOrder=1;
    batches.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  // A set of chamfered cross-sections forms the bonnet, beltline and cabin.
  // Units are metres. Forward is local +X, so both lanes share the same model.
  function shell(sections){
    const verts=[], index=[];
    sections.forEach(([lo,hi,w,z],i)=>{
      const o=i*8;
      for(const [x,y] of [[lo+.19,-w],[hi-.21,-w],[hi,-w+.21],[hi,w-.21],
                            [hi-.21,w],[lo+.19,w],[lo,w-.21],[lo,-w+.21]]) verts.push(x,y,z);
      if(i) for(let j=0;j<8;j++){
        const u=o+j, v=o+(j+1)%8;
        index.push(u-8,v-8,v,v,u,u-8);
      }
      if(i===sections.length-1) for(let j=1;j<7;j++) index.push(o,o+j,o+j+1);
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));
    geo.setIndex(index);
    const faceted=geo.toNonIndexed();
    faceted.computeVertexNormals();
    return faceted;
  }
  const body=batch("Car bodies",shell([[-2.23,2.27,.87,.24],[-2.35,2.39,.96,.49],
    [-2.29,2.32,.965,.79],[-2.04,1.73,.91,.97]]),16);
  const glass=batch("Windscreens",shell([[-1.85,1.45,.89,.955],[-1.16,.71,.71,1.52]]),16);
  const tire=batch("Wheels",new T.CylinderGeometry(1,1,1,14),112);
  const box=batch("Details",new T.BoxGeometry(),256);
  const ball=batch("Figures",new T.SphereGeometry(1,9,7),240);
  const limb=batch("Walking",new T.CylinderGeometry(.83,1,1,8).rotateX(Math.PI/2),260);
  const shadow=batch("Contact shadows",new T.PlaneGeometry(1,1),72,shade);
  const matrix=new T.Matrix4(), base=new T.Matrix4(), color=new T.Color();
  const paint=new Map();
  let scale=1;
  function begin(x,y,a,s) {
    scale=s;
    base.makeRotationZ(a).setPosition(x,y,-.215);
  }
  function piece(mesh,rgb,x,y,z,w=1,d=1,h=1,tilt=0) {
    matrix.makeRotationY(tilt);
    const m=matrix.elements;
    m[0]*=w*scale; m[2]*=w*scale; m[5]*=d*scale; m[8]*=h*scale; m[10]*=h*scale;
    matrix.setPosition(x*scale,y*scale,z*scale).premultiply(base);
    if(!paint.has(rgb)){
      if(rgb===-1) color.setRGB(2,1,0);
      else if(rgb===-2) color.setRGB(0,0,2);
      else color.setRGB((rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255);
      paint.set(rgb,color.clone());
    }
    mesh.setMatrixAt(mesh.count,matrix);
    mesh.setColorAt(mesh.count++,paint.get(rgb));
  }
  function car(tone,high) {
    piece(shadow,0,0,0,.025,6.6,3.15,1);
    piece(body,tone,0,0,0);
    const stretch=high?1.29:1;
    piece(glass,0x384960,0,0,.955*(1-stretch),1,1,stretch);
    const roof=high?1.69:1.53;
    piece(box,tone,-.22,0,roof,1.9,1.42,.09);
    piece(box,0x262929,2.375,0,.54,.05,1.1,.26);
    for (const s of [-1,1]) {
      if(stage.dusk>.01) piece(shadow,-1,5.25,s*.81,.046,7.8,2.6,1);
      piece(box,0x1e252d,-.31,s*.81,(roof+.95)*.5,.095,.12,roof-.95);
      piece(box,tone,1.05,s*1.01,1.05,.24,.22,.13);
      piece(box,-1,2.33,s*.64,.705,.095,.4,.13);
      piece(box,-2,-2.30,s*.64,.71,.1,.41,.16);
      for(const x of [-1.48,1.48]){
        piece(tire,0x252528,x,s*.88,.355,.355,.24,.355);
        piece(tire,0xb3b1a9,x,s*1.012,.355,.216,.025,.216);
      }
    }
  }
  const tau=Math.PI*2;
  // Each entry specifies time at the intersection, direction and lane.
  // Crossing streams pass in separate intervals, with space for both axles.
  const vehicles=[
    [0,0,2.6,0x354956], [2,2,2.6,0xe4dbcc], [7,1,2.6,0x81524a],
    [8,3,6.85,0x394748], [10,1,6.8,0xece7d9], [15,2,2.6,0x27413e],
    [17,0,2.6,0xc2b2a1], [22,3,2.7,0xc3c8ca], [23,1,6.85,0x39455a],
    [25,3,6.8,0x3b3939], [30,0,2.6,0x873d35], [32,2,2.6,0xb2bbc0],
    [37,1,2.7,0x2b343e], [39,3,6.9,0xb39169], [40,1,6.8,0xede8df]
  ];
  function drive(t) {
    for(const [phase,axis,lane,tone] of vehicles){
      const a=axis*Math.PI/2, travel=((t-phase+67.5)%45-22.5)*(axis%2?8.45:7.25);
      const x=-36.9 + travel*Math.cos(a)+lane*Math.sin(a);
      const y=-26.9 + travel*Math.sin(a)-lane*Math.cos(a);
      if(Math.hypot(x,y)>126)continue;
      begin(x,y,a,1.15);
      car(tone,phase%3===1);
    }
  }
  const coats=[0x496052,0xb45639,0x303948,0xc19968,0x69413a,0xbdb3a0,0x315862];
  function rod(c,y,x,z,X,Z,w) {
    piece(limb,c,(x+X)/2,y,(z+Z)/2,w,w,Math.hypot(x-X,z-Z)+.04,Math.atan2(X-x,Z-z));
  }
  function walker(i,phase) {
    const coat=coats[i%coats.length], skin=i%3?0xd4a37f:0xad7e60;
    const hip=.9-.036*Math.cos(phase*2), hair=i%4?0x35251b:0x76502d;
    piece(shadow,0,0,0,.025,1.1,.79,1);
    piece(limb,coat,0,0,hip+.27,.172,.215,.69,.04);
    piece(ball,coat,.016,0,hip+.48,.15,.24,.144);
    piece(ball,skin,.045,0,hip+.752,.123,.11,.155);
    piece(ball,hair,.01,0,hip+.808,.137,.123,.126);
    if(i%3===0)piece(ball,hair,-.09,0,hip+.69,.075,.121,.15);
    for(const s of [-1,1]){
      const swing=Math.cos(phase)*s, lift=Math.max(0,-Math.sin(phase)*s);
      const ankle=.324*swing, height=.105+.145*lift;
      const dx=ankle, dz=height-hip, len=Math.hypot(dx,dz);
      const bend=Math.sqrt(Math.max(.0004,.445**2-len*len/4));
      const knee=dx*.5-bend*dz/len, kz=hip+dz*.5+bend*dx/len;
      rod(0x34343d,s*.088,0,hip,knee,kz,.092);
      rod(0x34343d,s*.088,knee,kz,ankle,height,.07);
      piece(ball,0x312621,ankle+.045,s*.09,height-.04,.144,.076,.066);
      const elbow=-.15*swing, hand=-.235*swing+.085;
      rod(coat,s*.213,.012,hip+.5,elbow,hip+.226,.072);
      rod(coat,s*.218,elbow,hip+.226,hand,hip+.016,.055);
      piece(ball,skin,hand,s*.218,hip-.024,.047,.045,.076);
      if(s===1 && i%3===1)piece(box,0x956440,hand,.25,hip-.22,.28,.115,.26);
    }
  }
  function walk(t) {
    // Closed sidewalk circuits. Long sides run alongside the two roads,
    // and short sides turn away from the kerb, outside the flower beds.
    const paths=[[-22,-19.88,99,.92],[-21,-18.89,91,-.91],
                 [-23,-38.25,100,-1.16],[-24,-39.52,98,1.02],
                 [-25.55,-17,105,1.07],[-48.8,-17,108,-1.22]];
    let i=0;
    for(const [x,y,len,speed] of paths){
      const vertical=i>=12;
      for (const start of [7,32,57]){
        const r=.32, half=len+Math.PI*r;
        const u=((start+i*3.23+speed*t)%(2*half)+2*half)%(2*half);
        const reverse=u>=half, along=reverse ? u-half : u;
        const bend=Math.max(0,(along-len)/r);
        const advance=Math.min(len,along)+r*Math.sin(bend);
        const dist=reverse?len-advance:advance, offset=(reverse?1:-1)*r*Math.cos(bend);
        const angle=(vertical?Math.PI/2:0)+(reverse?Math.PI:0)+(speed<0?Math.PI:0)+bend;
        begin(x+(vertical?-offset:dist),y+(vertical?dist:offset),angle,1.13+(i%4)*.037);
        walker(i,tau*(Math.abs(speed)*t/1.6+i*.29));
        i++;
      }
    }
  }
  let time=0, last=0, previous=0;
  return function animate(now, drawn, paused) {
    if(!drawn && (paused || now-last<1/30-.001))return;
    if(!paused && previous && now-previous<.25) time+=now-previous;
    previous=paused?0:now;
    last=now;
    for(const mesh of batches)mesh.count=0;
    drive(time);
    walk(time);
    for(const mesh of batches) {
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    if(!drawn) {
      e.P.copy.uniforms.uA.value=e.sum.texture;
      e.P.copy.uniforms.uMix.value=1;
      e.pass(e.P.copy,null);
    }
    uniforms.under.value=e.main.texture;
    uniforms.size.value.set(e.CW,e.CH);
    uniforms.night.value=stage.dusk;
    e.gl.state.buffers.depth.setMask(true);
    e.gl.clearDepth();
    e.gl.render(scene,e.cam);
  };
}
