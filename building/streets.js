// OpenStreetMap footprints in metres. The first surveyed vertex is a stable
// key within almaty.json, independent of the order in which ways are returned.
// Profiles around the crossing were checked against Aiteke Bi street panoramas.
const profiles = {
  "-64,-1": [4, 1, 0xb59b81],  // 62, buff stone and ribbon windows
  "-10,62": [1, 2, 0x72adc2], // Shakhvorostov house, 99 Nazarbayev
  "-48,81": [1, 4, 0xe6dfce], // low shops opposite the showroom
  "-26,-20": [9, 0, 0xc8beaf], // 103, framed bays in concrete
  "46,8": [3, 3, 0xdacbb4],   // former garment factory
  "-1,84": [5, 3, 0xdecbb2],  // Voyage
  "40,78": [3, 0, 0xd8c8ad]
};

// Kerbs and markings are baked into the local road texture. The shaded
// sidewalks and moving objects use the same coordinates as the house.
export function paving(paper, scale, bearing) {
  const c = paper.getContext("2d");
  c.save();
  c.rotate(-bearing);
  c.scale(1 / scale, 1 / scale);
  c.lineCap = "butt";
  for (const [x,y,a,ends,gap,lanes] of [
    [-36.9,-26.9,.005,[-149,154],12,2],
    [-36.9,-26.9,Math.PI/2,[-124,128],8,4]
  ]) {
    c.save();
    c.translate(x,y);
    c.rotate(a);
    for (const sign of [-1,1]) {
      const start = sign * (gap + 5);
      for (const offset of lanes === 4 ? [-4.8,0,4.8] : [0]) {
        c.strokeStyle = "#f0eade";
        c.lineWidth = .32;
        c.setLineDash(lanes===4 && !offset ? [] : [2.6,4.1]);
        c.beginPath();
        c.moveTo(start,offset);
        c.lineTo(ends[sign===1 ? 1 : 0],offset);
        c.stroke();
      }
      const half = lanes===4 ? 9.7 : 5.4;
      c.fillStyle = "#e7e1d6";
      for (let j=-half+1; j<half-.4; j+=1.42) c.fillRect(sign*gap,j,sign*3.5,.75);
      c.fillRect(start,sign===1 ? 0 : -half,.34,half);
    }
    c.restore();
  }
  // Stone forecourt, inset apron and individual slabs leading to the door.
  c.fillStyle = "#e6dfd2";
  c.fillRect(-24,-20.4,51,6);
  c.strokeStyle="#b6a48a";
  c.lineWidth=.12;
  for(let x=-24; x<27; x+=2) c.strokeRect(x,-20.4,2,6);
  c.restore();
}

// Batch the walls, parapets, cornices, metal roofs and rooftop structures
// into one draw. Each wall has an integral number of bays, even at a corner.
export function architecture(T, data, material) {
  const pos=[], normals=[], uv=[], dye=[], types=[];
  const palette=[0xd9c8b2,0xc2b5a3,0xdacfc0,0xc3b49d,0xcebbab,0xd6c4ac];
  const roof=[0x959890,0xa7a398,0x938d84,0x969898];
  const rgb=new Map();
  function tri(a,b,c,n,paint,kind,u=0,v=0,w=0,h=v) {
    if (!rgb.has(paint)) rgb.set(paint,new T.Color(paint).toArray());
    const color=rgb.get(paint);
    pos.push(...a,...b,...c);
    for(const f of [a,b,c]){ normals.push(...n); dye.push(...color); types.push(kind); }
    uv.push(0,0,u,v,w,h);
  }
  const at=(p,z)=>[p[0],p[1],z];
  function top(points,z,paint) {
    const contour=points.map(([x,y])=>new T.Vector2(x,y));
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(contour,[]))
      tri(at(points[i],z),at(points[j],z),at(points[k],z),[0,0,1],paint,5);
  }
  function sides(p,base,z,paint,kind=6,floors=1,out=0) {
    const sign=Math.sign(p.reduce((sum,[x,y],i)=>sum+x*p[(i+1)%p.length][1]-y*p[(i+1)%p.length][0],0));
    for (let i=0;i<p.length;i++){
      const [x,y]=p[i], [X,Y]=p[(i+1)%p.length];
      const len=Math.hypot(X-x,Y-y);
      if(!len) continue;
      const nx=sign*(Y-y)/len, ny=sign*(x-X)/len, n=[nx,ny,0];
      const a=[x+nx*out,y+ny*out,base], b=[X+nx*out,Y+ny*out,base];
      const c=at(b,z), d=at(a,z);
      const bays=Math.max(1,Math.round(len/(kind===2 ? 3.2 : kind===1 ? 5.4 : 3.55)));
      const face=len<2.4 ? 6 : kind;
      tri(a,c,d,n,paint,face,bays,floors,0);
      tri(a,b,c,n,paint,face,bays,0,bays,floors);
      if(out>0) {
        tri(d,c,[X,Y,z],[0,0,1],paint,6);
        tri(d,[X,Y,z],[x,y,z],[0,0,1],paint,6);
      }
    }
  }
  function box(x,y,z,w,d,h,tone) {
    const p=[[x-w,y-d],[x+w,y-d],[x+w,y+d],[x-w,y+d]];
    sides(p,z,z+h,tone);
    top(p,z+h,tone);
  }
  function hip(p,z,h,tone) {
    const mid=(i,j)=>p[i].map((x,k)=>(x+p[j][k])/2);
    const m=mid(0,1), e=mid(2,3);
    const ridge=(a,b)=>[a[0]*.73+b[0]*.27,a[1]*.73+b[1]*.27,z+h];
    const a=ridge(m,e), b=ridge(e,m);
    for (let i=0;i<4;i++){
      const j=(i+1)%4, f=at(p[i],z), g=at(p[j],z);
      const r=i===0||i===3?a:b;
      const n=new T.Triangle(...[f,g,r].map(v=>new T.Vector3(...v))).getNormal(new T.Vector3());
      if(n.z<0)n.negate();
      tri(f,g,r,n.toArray(),tone,5);
      if(i%2)tri(f,r,i===1?a:b,n.toArray(),tone,5);
    }
  }
  data.blocks.forEach(([h,p],i)=>{
    const [floors,kind,paint]=profiles[p[0].join(",")] || [Math.max(1,Math.round(h/3)),i%4===0?1:i%3===0?3:0,palette[i%palette.length]];
    const near=Math.min(...p.map(([x,y])=>Math.hypot(x,y)))<125;
    const z=kind===2?6.4:kind===4?4.6:Math.min(30,floors*(near?3.35:2.8));
    const base=kind===2?1.42:.46;
    if(kind===2) p=p.slice(0,4);
    sides(p,0,base,0x938a7c,6,1,.12);
    sides(p,base,z,paint,kind,floors);
    top(p,z,kind===4 ? 0x6691aa : roof[i%4]);
    if (!near) return;
    sides(p,z-.36,z+.12,0xe5dac6,6,1,.27);
    if(kind===2) {
      hip(p,z,2.8,0x87969f);
      for(const [x,y] of p) box(x,y,base,.38,.38,z-base+.4,0xf0e7d7);
      for(let i=0;i<4;i++){
        const a=p[i], b=p[(i+1)%4], count=Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/3.2);
        for(let j=0;j<=count;j++) box(a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count,z,.12,.12,.65,0xd9d8cc);
      }
      sides(p,z+.53,z+.66,0x696962);
    } else if(kind===4) {
      hip([[-53,32],[-25,35],[-26,49],[-54,46]],z,2,0x517b96);
    } else {
      if(floors>1) sides(p,base+(z-base)/floors-.16,base+(z-base)/floors+.04,0xe2dacb,6,1,.18);
      const points=p.map(([x,y])=>new T.Vector2(x,y));
      for (const [a,b,c] of T.ShapeUtils.triangulateShape(points,[]).slice(0,4)){
        const t=new T.Triangle(...[a,b,c].map(j=>new T.Vector3(...p[j],0)));
        if(t.getArea()<58)continue;
        const q=t.getMidpoint(new T.Vector3());
        box(q.x,q.y,z,1.4,.96,1.1,0xbab7a9);
        box(q.x,q.y,z+1.1,1.56,1.07,.17,0x86847d);
      }
    }
  });
  const geo=new T.BufferGeometry();
  for(const [key,arr,n] of [["position",pos,3],["normal",normals,3],["uv",uv,2],["paint",dye,3],["kind",types,1]])
    geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  const mesh=new T.Mesh(geo,material);
  material.side=T.DoubleSide;
  return mesh;
}
