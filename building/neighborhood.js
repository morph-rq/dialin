// Local metres, Z up. A single illustrated ground plane serves both the 3D
// model and the north-up fallback. No tile server or geolocation is needed.
export function ground(data, highlight = true) {
  const paper = document.createElement("canvas");
  paper.width = paper.height = 2048;
  const ctx = paper.getContext("2d");
  ctx.translate(1024, 1024);
  ctx.scale(2, -2);
  ctx.fillStyle = "#e5ddce";
  ctx.fillRect(-512, -512, 1024, 1024);
  ctx.lineJoin = ctx.lineCap = "round";
  function path(points) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
  }
  for (const [margin, ink] of [[5, "#cbbda8"], [4, "#ede6d8"], [0, "#fbf7ee"]]) {
    ctx.strokeStyle = ink;
    for (const [width, points] of data.roads) {
      if (width < 6 && margin) continue;
      if (!highlight && margin === 0) ctx.strokeStyle = width >= 10 ? "#adacaa" : "#d7d2c8";
      path(points);
      ctx.lineWidth = width + margin;
      ctx.stroke();
    }
  }
  for (const [height, points] of data.blocks) {
    ctx.save();
    if (highlight) ctx.translate(-height * .18, height * .12);
    else ctx.translate(-height * .31, -height * .28);
    ctx.shadowColor = "#3b291956";
    ctx.shadowBlur = 8;
    path(points);
    ctx.fillStyle = highlight ? "#a999824d" : "#796d625e";
    ctx.fill();
    ctx.restore();
    path(points);
    ctx.fillStyle = "#f9f4e9";
    ctx.fill();
  }
  if (highlight) {
    for (const [x, y] of data.trees) {
      ctx.beginPath();
      ctx.arc(x, y, 3.7, 0, Math.PI * 2);
      ctx.fillStyle = "#a5a58b";
      ctx.fill();
    }
    ctx.fillStyle = "#ab8041";
    ctx.save();
    ctx.rotate(0.094);
    ctx.fillRect(-20, -16, 40, 30);
    ctx.restore();
  }
  return paper;
}

// Read the original building buffers without moving or changing any object in
// the showroom. These meshes use the compressed position format in residence/engine.js.
function house(T, pieces) {
  const group = new T.Group();
  // The full-size shader adds textures to a white base. Match the finishes at map scale.
  const palette = { slate: 0x505b68, "flat roof": 0x69717a, ashlar: 0xe0ccad,
    panels: 0xe1d4c2, "shop windows": 0x3b434e, windows: 0x373e4a, paving: 0xd8c5ae };
  for (const id of ["H-BASE", "H-F3", "H-F4", "H-TOP"]) {
    for (const source of pieces.get(id).meshes) {
      const { uColor, uSpan, uLo } = source.userData.mats[0].uniforms;
      const finish = source.userData.mat.split("/").pop();
      const base = palette[finish] ? { value: new T.Color(palette[finish]) } : uColor;
      const material = new T.ShaderMaterial({
        uniforms: { uColor: base, uSpan, uLo },
        vertexShader: `
          uniform vec3 uLo, uSpan;
          varying vec3 world;
          void main() {
            vec4 p = modelMatrix * vec4(uLo + position * uSpan, 1.);
            world = p.xyz;
            gl_Position = projectionMatrix * viewMatrix * p;
          }`,
        fragmentShader: `
          varying vec3 world;
          uniform vec3 uColor;
          void main() {
            vec3 n = normalize(cross(dFdx(world), dFdy(world)));
            float light = .52 + .68 * max(0., dot(n, normalize(vec3(.7,.45,1.))));
            vec3 stone = uColor * vec3(1.,.96,.89);
            gl_FragColor = vec4(stone * light,1.);
            #include <colorspace_fragment>
          }`
      });
      const mesh = new T.Mesh(source.geometry, material);
      mesh.frustumCulled = false;
      mesh.userData.borrowed = true;
      group.add(mesh);
    }
  }
  group.rotation.z = Math.PI + 0.094;
  group.position.z = 0.35;
  return group;
}

export function surroundings(T, data, stone, foliage) {
  const group = new T.Group();
  for (const [height, points] of data.blocks) {
    const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const depth = Math.min(25, height * 0.65);
    const geo = new T.ExtrudeGeometry(outline, { depth, bevelSize: 0.32, bevelThickness: 0.45, bevelSegments: 1 });
    group.add(new T.Mesh(geo, stone));
  }
  if (foliage) {
    const trees = new T.InstancedMesh(new T.IcosahedronGeometry(3.4, 1), foliage, data.trees.length);
    data.trees.forEach(([x, y], i) => trees.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, 3.2)));
    group.add(trees);
  }
  return group;
}

function city(T, data, paper, pieces, renderer) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 2400);
  camera.up.set(0, 0, 1);
  scene.background = new T.Color("#e5ddce");
  const sun = new T.DirectionalLight(0xfff5e0, 2.05);
  sun.position.set(4, 2, 6);
  scene.add(sun, new T.HemisphereLight(0xfffcf7, 0xceb996, 1.92));
  const map = new T.CanvasTexture(paper);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  scene.add(new T.Mesh(new T.PlaneGeometry(1024, 1024), new T.MeshBasicMaterial({ map })));
  const stone = new T.MeshLambertMaterial({ color: 0xeee7da });
  const blocks = surroundings(T, data, stone, new T.MeshLambertMaterial({ color: 0x99a184, flatShading: true }));
  scene.add(blocks, house(T, pieces));
  const point = new T.Vector3();
  const project = (x, y, z = 0) => {
    point.set(x, y, z).project(camera);
    return [(1 + point.x) / 2, (1 - point.y) / 2];
  };
  return {
    draw(w, h, angle, pitch, zoom) {
      const width = Math.max(406, 355 * w / h) / zoom;
      const height = width * h / w;
      const offset = Math.max(0, 1.85 - zoom) / 0.85;
      const x = -20 * offset, y = 38 * offset, z = 18;
      Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      camera.position.set(x + 900 * Math.sin(angle) * Math.cos(pitch),
                          y + 900 * Math.cos(angle) * Math.cos(pitch), z + 900 * Math.sin(pitch));
      camera.lookAt(x, y, z);
      camera.updateProjectionMatrix();
      if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
          renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
      renderer.render(scene, camera);
      return project;
    },
    dispose() {
      scene.traverse(obj => {
        if (obj.isInstancedMesh) obj.dispose();
        if (!obj.userData.borrowed) obj.geometry?.dispose();
        obj.material?.dispose();
      });
      map.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}

export function landmarks(data) {
  return [
    [data.metro, ["Жибек Жолы", "Zhibek Zholy"]],
    [[-66, 15], ["Айтеке би", "Aiteke Bi"], [1, 0.10]],
    [[18, 124], ["пр. Назарбаева", "Nazarbayev Ave"], [-0.10, 1]],
    [[-112, 84], ["Панфилова", "Panfilov"], [-0.10, 1]],
    [[103, 226], ["Гоголя", "Gogol"], [1, 0.10]],
    [[112, -155], ["Казыбек би", "Kazybek Bi"], [1, 0.10]]
  ];
}

export function neighborhood(surface, labels, pin, data, lang) {
  const paper = ground(data);
  const flat = document.createElement("canvas");
  surface.replaceChildren(flat);
  let model;
  const names = landmarks(data).map(([xy, text, direction]) => {
    const el = document.createElement("span");
    el.textContent = text[lang];
    if (!direction) el.className = "metro";
    labels.append(el);
    return { xy, direction, el };
  });
  return {
    attach(T, pieces) {
      const renderer = new T.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      try {
        model = city(T, data, paper, pieces, renderer);
      } catch (err) {
        renderer.dispose();
        throw err;
      }
      surface.replaceChildren(renderer.domElement);
      return true;
    },
    draw(angle, pitch, zoom) {
      const w = surface.clientWidth, h = surface.clientHeight;
      if (!w || !h) return;
      let project;
      if (model) project = model.draw(w, h, angle, pitch, zoom);
      else {
        const size = Math.min(w / 408, h / 392);
        flat.width = 2 * w;
        flat.height = 2 * h;
        const ctx = flat.getContext("2d");
        ctx.scale(2, 2);
        ctx.drawImage(paper, w / 2 - size * 492, h / 2 - size * 459, size * 1024, size * 1024);
        project = (x, y) => [0.5 + (x + 20) * size / w, 0.5 - (y - 53) * size / h];
      }
      const [px, py] = project(0, 0, 49);
      const pinY = Math.max(48, py * h - 8);
      pin.style.left = px * w + "px";
      pin.style.top = pinY + "px";
      const used = [[px * w - 50, pinY - 44, px * w + 50, pinY + 12],
        [w - 68, h - 202, w, h], [0, 0, 180, 48], [w - 70, 0, w, 70]];
      for (const { xy, direction, el } of names) {
        const [x, y] = project(...xy);
        let a = 0;
        if (direction) {
          const [u, v] = project(xy[0] + direction[0], xy[1] + direction[1]);
          a = Math.atan2((v - y) * h, (u - x) * w);
          if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI;
        }
        const rw = (Math.abs(Math.cos(a)) * el.offsetWidth + Math.abs(Math.sin(a)) * el.offsetHeight) / 2 + 3;
        const rh = (Math.abs(Math.sin(a)) * el.offsetWidth + Math.abs(Math.cos(a)) * el.offsetHeight) / 2 + 3;
        const cx = x * w, cy = y * h;
        const absent = cx < rw || cx + rw > w || cy < rh || cy + rh > h - (w > 810 ? 44 : 28) ||
          used.some(([l, t, r, b]) => cx + rw > l && cx - rw < r && cy + rh > t && cy - rh < b);
        el.style.visibility = absent ? "hidden" : "visible";
        if (!absent) {
          used.push([cx - rw, cy - rh, cx + rw, cy + rh]);
          el.style.transform = `translate(${cx}px,${cy}px) translate(-50%,-50%) rotate(${a}rad)`;
        }
      }
    },
    dispose() { model?.dispose(); }
  };
}
