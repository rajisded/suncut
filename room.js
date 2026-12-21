import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export function room(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 90);
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(0xffde9a, 3);
  const sky = new T.HemisphereLight(0xfff7ed, 0xc1b098, 2);
  scene.add(sky, sun, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -7,
    right: 7,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 40,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 3;
  const aperture = { value: new T.Vector4() },
    slope = { value: new T.Vector2() };
  // Intersect each fragment's ray to the sun with the plane of the glass.
  function shade(shader) {
    Object.assign(shader.uniforms, { aperture, slope });
    shader.vertexShader =
      "varying vec3 worldP;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nworldP=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 worldP; uniform vec4 aperture; uniform vec2 slope;\n" +
      shader.fragmentShader.replace(
        "#include <lights_fragment_begin>",
        T.ShaderChunk.lights_fragment_begin.replace(
          "getDirectionalLightInfo( directionalLight, directLight );",
          `
    getDirectionalLightInfo( directionalLight, directLight );
    vec2 hit=worldP.xy+worldP.z*slope;
    float dist=min(aperture.x-abs(hit.x), min(hit.y-aperture.y, aperture.z-hit.y));
    float penumbra=.015+max(0.,worldP.z)*.009;
    directLight.color*=smoothstep(-penumbra,penumbra,dist);
   `,
        ),
      );
  }
  let group,
    glass,
    wall,
    angle = 0.6,
    tilt = 0.56,
    zoom = 1,
    config,
    beam,
    signature;
  let seed = 1;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(w, h, fn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    fn(c.getContext("2d"), w, h);
    const m = new T.CanvasTexture(c);
    m.colorSpace = T.SRGBColorSpace;
    m.anisotropy = 4;
    return m;
  }
  const shadow = texture(128, 128, (g) => {
    const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    a.addColorStop(0, "#2416078f");
    a.addColorStop(0.48, "#3018094d");
    a.addColorStop(1, "#39250b00");
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
  });
  function rebuild(s) {
    if (group) {
      group.traverse((obj) => {
        obj.geometry?.dispose();
        if (obj.material?.map && obj.material.map !== shadow)
          obj.material.map.dispose();
        obj.material?.dispose();
      });
      scene.remove(group);
    }
    seed = 591;
    group = new T.Group();
    scene.add(group);
    const w = s.width,
      d = s.depth,
      a = w / 2,
      l = s.opening / 2,
      H = 3;
    const mats = new Map();
    function mesh(geo, x, y, z, color, cast = true) {
      if (!mats.has(color)) {
        const mat = color.isMaterial
          ? color
          : new T.MeshLambertMaterial(
              color.isTexture ? { map: color } : { color },
            );
        if (!color.isMaterial) mat.onBeforeCompile = shade;
        mats.set(color, mat);
      }
      const o = new T.Mesh(geo, mats.get(color));
      o.position.set(x, y, z);
      o.receiveShadow = true;
      o.castShadow = cast;
      group.add(o);
      return o;
    }
    const box = (x, y, z, u, v, q, c, r = 0, cast = true) =>
      mesh(
        r ? new RoundedBoxGeometry(u, v, q, 3, r) : new T.BoxGeometry(u, v, q),
        x,
        y,
        z,
        c,
        cast,
      );
    const cyl = (x, y, z, rt, rb, h, c) =>
      mesh(new T.CylinderGeometry(rt, rb, h, 40), x, y, z, c);
    const blob = (x, y, z, u, v, opacity = 1) => {
      const o = mesh(
        new T.PlaneGeometry(u, v),
        x,
        y,
        z,
        new T.MeshBasicMaterial({
          map: shadow,
          depthWrite: false,
          transparent: true,
          opacity,
        }),
        false,
      );
      o.rotation.x = -Math.PI / 2;
    };
    blob(0, -0.26, d / 2, w * 1.65, d * 1.7, 0.54);
    box(
      -0.06,
      -0.125,
      d / 2 - 0.06,
      w + 0.12,
      0.24,
      d + 0.12,
      0x957759,
      0.012,
      false,
    );
    const oak = texture(1536, 1024, (g, W, D) => {
      const size = D / Math.round(d / 0.16);
      for (let y = 0; y < D; y += size) {
        for (let x = -rand() * 500; x < W;) {
          let wide = 380 + rand() * 450;
          g.fillStyle = "hsl(32 41% " + (64 + rand() * 7) + "%)";
          g.fillRect(x, y, wide, size + 1);
          g.strokeStyle = "#61432150";
          g.strokeRect(x, y, wide, size);
          for (let i = 0; i < 80; i++) {
            g.fillStyle = rand() > 0.5 ? "#6b410e14" : "#fff7de1f";
            g.fillRect(
              x + rand() * wide,
              y + rand() * size,
              rand() * 95,
              rand() * 1.6,
            );
          }
          x += wide;
        }
      }
      for (const [x, y, u, v] of [
        [0, 0, 90, 0],
        [0, 0, 0, 125],
      ]) {
        const grad = g.createLinearGradient(x, y, u, v);
        grad.addColorStop(0, "#3a231277");
        grad.addColorStop(1, "#371a0000");
        g.fillStyle = grad;
        g.fillRect(0, 0, W, D);
      }
    });
    mesh(new T.PlaneGeometry(w, d), 0, 0, d / 2, oak, false).rotation.x =
      -Math.PI / 2;
    const ivory = 0xf3e9d5,
      white = 0xfffaee,
      wood = 0x935637,
      dark = 0x46372b;
    box(-a - 0.07, H / 2, d / 2, 0.14, H, d, ivory, 0, false);
    box(-a + 0.012, 0.05, d / 2, 0.024, 0.1, d, white);
    for (const side of [-1, 1])
      box((side * (a + l)) / 2, H / 2, -0.07, a - l, H, 0.14, white, 0, false);
    box(0, s.sill / 2, -0.07, l * 2, s.sill, 0.14, white, 0, false);
    box(0, (H + s.head) / 2, -0.07, l * 2, H - s.head, 0.14, white, 0, false);
    const mid = (s.head + s.sill) / 2,
      h = s.head - s.sill;
    for (const side of [-1, 1])
      box(side * (l + 0.025), mid, 0.005, 0.05, h, 0.11, dark, 0, false);
    box(0, s.head + 0.025, 0, l * 2 + 0.1, 0.05, 0.1, dark, 0, false);
    box(0, s.sill - 0.025, 0.035, l * 2 + 0.16, 0.05, 0.22, wood, 0.01, false);
    const horizon = texture(512, 512, (g) => {
      const grad = g.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, "#add3ef");
      grad.addColorStop(0.65, "#fef9e9");
      grad.addColorStop(1, "#fff4db");
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#ffffff30";
      for (const [x, w] of [
        [135, 70],
        [216, 16],
        [437, 115],
      ]) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + w, 0);
        g.lineTo(x + w - 225, 512);
        g.lineTo(x - 225, 512);
        g.fill();
      }
    });
    glass = new T.MeshBasicMaterial({ map: horizon });
    box(0, mid, -0.09, l * 2, h, 0.01, glass, 0, false);
    const obstruction = new T.MeshBasicMaterial();
    wall = box(0, mid, -0.075, l * 2, 1, 0.01, obstruction, 0, false);
    // Abstract framed print on the side wall
    const art = texture(420, 520, (g) => {
      g.fillStyle = "#faf1d8";
      g.fillRect(0, 0, 420, 520);
      g.fillStyle = "#d34418";
      g.beginPath();
      g.arc(220, 195, 129, 0, 7);
      g.fill();
      g.fillStyle = "#242e29";
      g.beginPath();
      g.moveTo(46, 385);
      g.lineTo(300, 177);
      g.lineTo(374, 385);
      g.fill();
      g.fillStyle = "#a58454";
      g.fillRect(46, 405, 328, 28);
    });
    box(-a + 0.035, 1.88, d * 0.55, 0.072, 1.22, 1.0, dark);
    mesh(
      new T.PlaneGeometry(0.955, 1.175),
      -a + 0.073,
      1.88,
      d * 0.55,
      art,
    ).rotation.y = Math.PI / 2;
    // Furniture is illustrative. Its shadows affect only the rendered view.
    const f = Math.min(w / 4.6, d / 3.9, 1.1),
      x = -a + 0.56 * f,
      z = d * 0.55;
    const start = group.children.length;
    blob(0.94, 0.031, 0, 2.3, 3.7);
    box(1.46, 0.017, 0, 2.95, 0.029, 2.44, 0xd2bd9b, 0.014);
    for (const k of [-1, 1])
      for (let i = 0; i < 3; i++)
        box(1.46, 0.032, k * (1.04 + i * 0.044), 2.91, 0.004, 0.014, 0x81674d);
    for (const t of [-1, 1])
      for (const k of [-1, 1])
        cyl(t * 0.34, 0.106, k * 0.97, 0.047, 0.035, 0.21, dark);
    box(0, 0.27, 0, 0.94, 0.22, 2.4, 0xac501f, 0.067);
    box(-0.395, 0.57, 0, 0.22, 0.75, 2.4, 0xb96033, 0.085);
    for (const k of [-1, 1]) {
      box(0.075, 0.44, k * 0.51, 0.78, 0.217, 1.01, 0xe28248, 0.075);
      box(
        -0.229,
        0.722,
        k * 0.51,
        0.24,
        0.63,
        1.01,
        0xcf6b3a,
        0.107,
      ).rotation.z = 0.13;
      box(0.04, 0.47, k * 1.117, 0.94, 0.56, 0.2, 0xc66b36, 0.08);
      const pillow = box(
        0.01,
        0.79,
        k * 0.78,
        0.26,
        0.49,
        0.5,
        k < 0 ? 0x445444 : 0xfdf1ce,
        0.117,
      );
      pillow.rotation.z = 0.36;
      pillow.rotation.x = k * 0.19;
    }
    blob(1.46, 0.036, 0, 1.7, 1.7);
    cyl(1.48, 0.245, 0, 0.17, 0.32, 0.43, wood);
    cyl(1.48, 0.47, 0, 0.54, 0.54, 0.075, 0x9e6039);
    box(1.55, 0.527, 0.1, 0.32, 0.034, 0.235, ivory).rotation.y = 0.21;
    box(1.52, 0.556, 0.09, 0.29, 0.022, 0.21, 0x314341).rotation.y = 0.14;
    cyl(1.33, 0.574, -0.16, 0.063, 0.059, 0.13, white);
    cyl(1.33, 0.64, -0.16, 0.052, 0.052, 0.004, dark);
    for (const obj of group.children.slice(start)) {
      obj.position.multiplyScalar(f).add(new T.Vector3(x, 0, z));
      obj.scale.multiplyScalar(f);
    }
    const px = a - 0.48,
      pz = 0.55;
    blob(px, 0.01, pz, 1.14, 1.05);
    cyl(px, 0.21, pz, 0.24, 0.19, 0.42, 0xe2c6a1);
    cyl(px, 0.425, pz, 0.22, 0.22, 0.012, dark);
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.4,
        height = 0.6 + rand() * 0.83;
      const stem = cyl(
        px + 0.095 * Math.cos(angle),
        0.4 + height / 2,
        pz + 0.095 * Math.sin(angle),
        0.009,
        0.014,
        height,
        0x453b21,
      );
      stem.rotation.z = (-0.19 * Math.cos(angle)) / height;
      stem.rotation.x = (0.19 * Math.sin(angle)) / height;
      for (let j = 0; j < 8; j++) {
        const dir = angle + j * 2.39;
        const leaf = mesh(
          new T.SphereGeometry(1, 12, 8),
          px + 0.19 * Math.cos(angle) + 0.127 * Math.cos(dir),
          0.4 + height - 0.053 * j,
          pz + 0.19 * Math.sin(angle) + 0.127 * Math.sin(dir),
          [0x49672e, 0x274a23, 0x789044, 0x4c6222][j % 4],
        );
        leaf.scale.set(0.17, 0.021, 0.074);
        leaf.rotation.order = "YXZ";
        leaf.rotation.y = -dir;
        leaf.rotation.z = rand() - 0.41;
      }
    }
  }
  function draw() {
    if (!config || !canvas.clientWidth) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      renderer.setSize(w, h, false);
    const s = config,
      center = new T.Vector3(0, 1.37, s.depth / 2);
    camera.position
      .set(
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(angle) * Math.cos(tilt),
      )
      .multiplyScalar(18)
      .add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    const bounds = new T.Box3();
    for (const x of [-s.width / 2 - 0.15, s.width / 2])
      for (const z of [-0.15, s.depth])
        for (const y of [-0.28, ...(x < 0 || z < 0 ? [3] : [])])
          bounds.expandByPoint(
            new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse),
          );
    const c = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    const scale = Math.max(size.x / (w * 0.88), size.y / (h * 0.85)) / zoom;
    Object.assign(camera, {
      left: c.x - (w * scale) / 2,
      right: c.x + (w * scale) / 2,
      bottom: c.y - (h * scale) / 2,
      top: c.y + (h * scale) / 2,
    });
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function update(s, b) {
    const key = [s.width, s.depth, s.opening, s.sill, s.head].join(",");
    config = s;
    beam = b;
    if (signature !== key) {
      rebuild(s);
      signature = key;
    }
    const r = Math.PI / 180,
      az = (b.azimuth - s.face) * r,
      el = b.altitude * r;
    const light = T.MathUtils.clamp((b.altitude + 8) / 20, 0, 1);
    sky.intensity = 0.64 + 1.62 * light;
    sky.color.set(0xa2b6df).lerp(new T.Color(0xfff8ef), light);
    glass.color.set(0x35405a).lerp(new T.Color(0xfff9ea), light);
    wall.material.color.set(0x303747).lerp(new T.Color(0xd1cbc1), light);
    const visibleHeight = T.MathUtils.clamp(b.low - s.sill, 0, s.head - s.sill);
    wall.visible = visibleHeight > 0;
    wall.scale.y = visibleHeight;
    wall.position.y = s.sill + visibleHeight / 2;
    sun.intensity =
      el > 0 && Math.cos(az) > 0 && b.low < s.head
        ? 5.2 * Math.min(1, el * 8)
        : 0;
    sun.color.set(0xffac54).lerp(new T.Color(0xffe4b9), light);
    sun.target.position.set(0, 0, s.depth / 2);
    sun.position
      .set(
        Math.sin(az) * Math.cos(el),
        Math.sin(el),
        -Math.cos(az) * Math.cos(el),
      )
      .multiplyScalar(16)
      .add(sun.target.position);
    aperture.value.set(s.opening / 2, b.low, s.head, 0);
    slope.value.set(Math.tan(az), Math.tan(el) / Math.cos(az));
    draw();
  }
  let drag;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, angle, tilt];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    angle = T.MathUtils.clamp(
      drag[2] - (e.clientX - drag[0]) * 0.009,
      0.02,
      1.52,
    );
    tilt = T.MathUtils.clamp(
      drag[3] + (e.clientY - drag[1]) * 0.008,
      0.15,
      1.5,
    );
    draw();
  };
  canvas.onlostpointercapture = () => (drag = null);
  new ResizeObserver(draw).observe(canvas);
  return {
    update,
    reset() {
      angle = 0.6;
      tilt = 0.56;
      zoom = 1;
      draw();
    },
    zoom(n) {
      zoom = T.MathUtils.clamp(zoom + n, 0.75, 1.8);
      draw();
    },
  };
}
