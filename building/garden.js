// An illustrated planting scheme in showroom coordinates, supplemented
// with the trees recorded on the neighborhood map.
export function garden(T, paper, scale, bearing, material, mapped) {
  const group = new T.Group();
  group.position.z = -.21;
  const ctx = paper.getContext("2d");
  ctx.save();
  ctx.rotate(-bearing);
  ctx.scale(1 / scale, 1 / scale);
  let seed = 56;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const circle = Math.PI * 2;
  const branches = [], leaves = [], edges = [];
  const bark = [0.19, 0.13, 0.085], bronze = [.105, .09, .06];
  const greens = [[.19,.28,.155], [.265,.345,.15], [.16,.255,.195],
    [.36,.395,.185], [.125,.235,.16], [.255,.345,.23]];

  function shade(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(.5);
    ctx.scale(w, h);
    const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    wash.addColorStop(0, "#49371e5e");
    wash.addColorStop(.5, "#53452f37");
    wash.addColorStop(1, "#53452f00");
    ctx.fillStyle = wash;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function pole(x, y, z, w, h, color, dx = 0, dy = 0) {
    branches.push([x + dx/2, y + dy/2, z + h/2, w, w, h, color, dx, dy]);
  }
  function tree(x, y, h, r, tint, count = 11) {
    shade(x + h*.32, y + h*.2, r*1.9, r*1.22);
    shade(x, y, 2.3, 1.6);
    pole(x, y, 0, h * .021, h*.62, bark);
    const bottom = Math.min(h*.36, 3.3), deep = (h - bottom) / 2;
    const z = h - deep;
    leaves.push([x, y, z, r*.8, r*.8, deep, tint]);
    // Overlapping clusters on separate boughs keep the silhouette irregular
    // from the street as well as from directly above.
    for (let i = 0; i < count; i++) {
      const a = i*2.4 + rand()*.45, t = i/count;
      const reach = r * (.42 + rand()*.22) * (1 - .45*t*t);
      const dx = Math.cos(a)*reach, dy = Math.sin(a)*reach;
      const spread = (.45 + .19*rand()) * (1 - .2*t);
      const light = .67 + .51*t + rand()*.11;
      if (count > 5 && i < 5) pole(x, y, bottom*.45, h*.009, deep*.84, bark, dx, dy);
      leaves.push([x+dx, y+dy, z + deep*(t*1.15-.5), r*spread, r*spread,
        deep*spread, tint.map(c => c * light)]);
      // Break up the outer silhouette of the foreground trees.
      if (Math.abs(x) < 30 && Math.abs(y) < 20) {
        const tip = reach + spread*r*.75, b = a + .18;
        leaves.push([x+Math.cos(b)*tip, y+Math.sin(b)*tip, z + deep*(t*1.3-.57),
          r*.235,r*.215,deep*.28,tint.map(c=>c*(light+.09))]);
      }
    }
  }
  // The planted strips flank the forecourt, leaving the middle open to
  // the street. Heights taper towards the doors and their touch targets.
  for (const [x,y,h,r,i] of [
    [-23,10,15,4.5,0], [-24,.6,11,3.3,3], [-24,-9,9,3,2],
    [-21,-16.9,8.1,3,1], [-13.5,-17.1,6.4,2.4,4],
    [16.7,-17,6.8,2.6,1], [25,-17,9.3,3.4,0],
    [27.6,-7,12.5,3.9,3], [27.7,3.5,9.8,3.1,4], [27.4,11.6,14,4,1],
    [-19,14.7,12,2.5,4], [-11,15,15,3.5,1], [-2,15,10,3.1,0],
    [8,15,14,3.8,2], [17,15,12,2.5,4]
  ]) tree(x,y,h,r,greens[i]);
  for (const side of [-1,1]) {
    const x = 2 + side * 18.2;
    shade(x, -17, 11, 2);
    edges.push([x,-17,.21,15.3,2.6,.42,[.66,.52,.36]]);
    edges.push([x,-17,.44,14.9,2.2,.08,[.135,.16,.078]]);
    for (let i = -9; i <= 9; i++) {
      const size = .78 + .33*rand();
      leaves.push([x+i*.74,-17+rand()*.55-.26,.75,size,.87,size*.92,greens[i%3 ? 4 : 0]]);
      for (let k = 0; k < 4; k++) {
        const bloom = rand()*.09+.085;
        leaves.push([x+i*.74+rand()*.67,-17.6+rand()*.55, .65+size*.86+rand()*.21,
          bloom,bloom,bloom,k===2 ? [.82,.47,.34] : [1,.92,.74]]);
      }
    }
    // Cast bronze lanterns with a stepped foot, collar and opal globe.
    for (const lx of [2 + side * 8.2, 2 + side * 27.1]) {
      const y = -17.1;
      shade(lx, y, 1.4, 1);
      pole(lx, y, 0, .32, .33, bronze);
      pole(lx, y, .3, .19, .95, bronze);
      pole(lx, y, 1.2, .084, 3.75, bronze);
      pole(lx, y, 4.7, .26, .26, bronze);
      leaves.push([lx, y, 5.25, .36, .36, .46, [2,1.14,.44]]);
      pole(lx, y, 5.65, .28, .12, bronze);
      pole(lx, y, 5.76, .08, .23, bronze);
    }
  }
  for (let i = 0; i < 9; i++) {
    tree(-51,-14+i*11,10+rand()*5,3+rand(),greens[i%6]);
    tree(-22+i*.12,28+i*9,7+rand()*5,2.5+rand(),greens[(i+2)%6]);
  }
  const c = Math.cos(bearing)*scale, s = Math.sin(bearing)*scale;
  for (const [east,north] of mapped) {
    const x = c*east - s*north, y = s*east + c*north;
    const d = Math.hypot(x,y);
    if (d > 410) continue;
    const h = d < 45 ? 6 + rand() : 8 + rand()*3;
    tree(x,y,h,h*.335,greens[Math.floor(rand()*greens.length)],d < 95 ? 9 : 4);
  }
  // Leave the footpaths clear between the clipped roadside hedge at 62
  // and the shop fronts, and leave breaks for vehicle entrances.
  for (const x of [34.5,44,61.5,71]) {
    edges.push([x,-20.94,.13,9,.96,.26,[.62,.53,.39]]);
    for(let j=-7;j<=7;j++) {
      const u=x+j*.56;
      if(j%3===0) shade(u,-20.77,1.46,.86);
      edges.push([u,-20.94,.65,.67,.8,.99+rand()*.14,greens[rand()>.42?1:4]]);
    }
  }
  // Slender metal railings on the opposite side of Aiteke Bi, with
  // masonry piers and a break between the two properties.
  const iron=[.18,.17,.16], limestone=[.72,.67,.55];
  for(const [start,n] of [[-19,8],[25,9]]) {
    const y=-42.45;
    edges.push([start+n*2,y,.27,n*4,.46,.54,limestone]);
    for(const z of [.66,1.94]) edges.push([start+n*2,y,z,n*4,.11,.1,iron]);
    for(let j=0;j<=n*8;j++) {
      const x=start+j*.5;
      if(j%8) edges.push([x,y,1.32,.067,.067,1.6,iron]);
      else {
        edges.push([x,y,1.1,.49,.49,2.2,limestone]);
        edges.push([x,y,2.22,.65,.65,.16,iron]);
      }
    }
  }
  for(const [x,y] of [[-18,-52],[-18,-66],[15,-49],[20,-59],[17,-70],[23,-80],[65,-48],[68,-59]]) {
    tree(x,y,9+rand()*4,2.5+rand(),greens[Math.floor(rand()*6)],8);
  }
  // Light the kerbs along both streets. Keep the crossing and its sight
  // lines clear, with the heads of the lamps extending over the road.
  for (const [x,y,dx,dy] of [[-26.7,-18,-2.5,0],[-26.7,9,-2.5,0],[-26.7,36,-2.5,0],
      [-26.7,63,-2.5,0],[31,-20.9,0,-2.5],[58,-20.9,0,-2.5],[85,-20.9,0,-2.5]]) {
    shade(x,y,1,.68);
    pole(x,y,0,.155,7.4,iron);
    pole(x,y,7.3,.095,.82,iron,dx,dy);
    edges.push([x+dx,y+dy,8.1,dx ? 1.24 : .46,dy ? 1.24 : .46,.24,iron]);
    edges.push([x+dx,y+dy,7.96,dx ? 1.09 : .37,dy ? 1.09 : .37,.12,[1.65,1.12,.58]]);
  }
  ctx.restore();
  function add(geometry, instances) {
    const mesh = new T.InstancedMesh(geometry, material, instances.length);
    const matrix = new T.Matrix4();
    instances.forEach(([x,y,z,w,d,h,tint,dx=0,dy=0], i) => {
      matrix.makeScale(w, d, h);
      matrix.elements[8] = dx;
      matrix.elements[9] = dy;
      mesh.setMatrixAt(i, matrix.setPosition(x,y,z));
      mesh.setColorAt(i, new T.Color(...tint));
    });
    group.add(mesh);
  }
  add(new T.CylinderGeometry(.69,1,1,7).rotateX(Math.PI/2), branches);
  add(new T.IcosahedronGeometry(1,1), leaves);
  add(new T.BoxGeometry(), edges);
  return group;
}
