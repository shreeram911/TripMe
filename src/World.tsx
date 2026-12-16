import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  Component,
  type ReactNode,
} from "react";
import * as T from "three";
import { Pause, Play, Mountain, Camera, Trees } from "lucide-react";

const V = T.Vector3;
const water = (z: number) => 0.85 + 0.55 * Math.sin(z * 1.15);
const terrain = (x: number, z: number) => {
  const river = Math.abs(x - water(z)),
    back = Math.max(0, -z - 0.35);
  const wave = 0.05 * Math.sin(x * 3 + z * 2) + 0.048 * Math.cos(z * 4 - x * 2);
  return (
    Math.min(0.41, 0.09 + Math.pow(Math.abs(x) / 7, 2) * 0.4) +
    wave +
    back * 0.19 +
    0.47 * Math.sin(x * 2.1) ** 2 * Math.min(1, back) +
    0.12 * Math.cos(x + z) -
    Math.max(0, 1.27 - river) * 0.81
  );
};
function model(low: boolean) {
  const scene = new T.Group(),
    staticGroup = new T.Group();
  scene.add(staticGroup);
  let seed = 401;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const mat = (color: string) =>
    new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });
  function shape(
    g: T.BufferGeometry,
    c: string,
    x = 0,
    y = 0,
    z = 0,
    parent: T.Object3D = staticGroup,
  ) {
    const mesh = new T.Mesh(g, mat(c));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    parent: T.Object3D = staticGroup,
  ) => shape(new T.BoxGeometry(w, h, d), c, x, y, z, parent);
  const disk = (x: number, z: number) => Math.hypot(x / 6.45, z / 4.45);
  const n = low ? 70 : 124;
  const surface = new T.BufferGeometry(),
    vertices: number[] = [],
    colors: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= n / 2 + 3; i++) {
    const r = Math.min(1, (i * 2) / n);
    for (let j = 0; j <= n; j++) {
      const a = (2 * Math.PI * j) / n,
        scale =
          (1 + 0.025 * Math.sin(a * 7) + 0.014 * Math.cos(a * 13)) *
          (i > n / 2 + 1 ? 0.945 : 1);
      const x = Math.cos(a) * r * 6.45 * scale,
        z = Math.sin(a) * r * 4.45 * scale,
        h = terrain(x, z);
      const y =
        i > n / 2
          ? i === n / 2 + 1
            ? -0.47
            : i === n / 2 + 2
              ? -0.95
              : -1.16
          : h;
      vertices.push(x, y, z);
      const col = new T.Color(
        i > n / 2
          ? i === n / 2 + 1
            ? "#a99269"
            : "#715c49"
          : h < -0.18
            ? "#dfc48e"
            : h > 0.65
              ? "#658044"
              : z > 0
                ? "#a5bf56"
                : "#82a444",
      ).multiplyScalar(0.78 + 0.32 * rand());
      colors.push(...col.toArray());
      if (i && j) {
        const k = i * (n + 1) + j;
        idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
    }
  }
  surface.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  surface.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  surface.setIndex(idx);
  surface.computeVertexNormals();
  const ground = shape(surface, "white");
  ground.material.vertexColors = true;
  ground.material.side = T.DoubleSide;
  const lake = shape(
    new T.CylinderGeometry(1, 1, 0.12, 96),
    "#27b8b6",
    0,
    -0.28,
    0,
  );
  lake.scale.set(6.12, 1, 4.2);
  const path = new T.CatmullRomCurve3(
    [
      [-5.64, 0.4, 1.65],
      [-4.35, 0.47, 0.16],
      [-3.35, 0.46, 0.34],
      [-2.7, 0.48, 2.1],
      [-1.5, 0.5, 2.52],
      [0.18, 0.54, 1.26],
      [1.88, 0.54, 1.12],
      [3.6, 0.52, 1.72],
      [4.28, 0.52, 0.95],
      [3.61, 0.57, -0.24],
      [4.59, 0.61, -1.12],
      [5.42, 0.65, -1.4],
    ].map((a) => new V(...a)),
  );
  function strip(width: number, dy: number, color: string) {
    const v: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= 200; i++) {
      const pos = path.getPointAt(i / 200),
        dir = path.getTangentAt(i / 200);
      for (const f of [-width, width])
        v.push(pos.x + dir.z * f, pos.y + dy, pos.z - dir.x * f);
      const k = i * 2;
      if (i) idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = shape(g, color);
    m.material.side = T.DoubleSide;
    return m;
  }
  strip(0.39, -0.028, "#decaa1");
  strip(0.335, 0, "#424852");
  const trail = strip(0.069, 0.015, "#ffb42e");
  trail.material.emissive.set("#ed670f");
  scene.attach(trail);
  for (let i = 0; i < 74; i++) {
    const a = i / 74,
      p = path.getPointAt(a),
      d = path.getTangentAt(a);
    const dash = block(p.x, p.y + 0.009, p.z, 0.12, 0.01, 0.029, "#fffbdf");
    dash.rotation.y = -Math.atan2(d.z, d.x);
    if (i % 3 === 0) {
      const y = terrain(p.x, p.z);
      if (p.y - y > 0.07)
        block(
          p.x,
          (p.y + y) / 2 - 0.06,
          p.z,
          0.19,
          p.y - y,
          0.48,
          "#9c866c",
        ).rotation.y = dash.rotation.y;
    }
    if (a > 0.415 && a < 0.62)
      for (const f of [-0.35, 0.35]) {
        const x = p.x + f * d.z,
          z = p.z - f * d.x;
        block(x, p.y + 0.12, z, 0.32, 0.046, 0.048, "#f0e5d0").rotation.y =
          dash.rotation.y;
        block(x, p.y + 0.05, z, 0.04, 0.13, 0.04, "#d8d4c4");
      }
  }
  function peak(x: number, z: number, h: number, w: number) {
    const sides = 12,
      g = new T.BufferGeometry(),
      v: number[] = [],
      c: number[] = [],
      idx: number[] = [];
    const ridges = Array.from({ length: sides }, () => 0.68 + rand() * 0.5);
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < sides; j++) {
        const t = i / 8,
          a = (j * Math.PI) / 6,
          r = (1 - t) * w * ridges[j] * (0.9 + rand() * 0.25);
        v.push(
          Math.cos(a) * r + t * w * 0.18,
          h * (t + (i && i < 8 ? (rand() - 0.5) * 0.12 : 0)),
          Math.sin(a) * r * 0.73,
        );
        const col = new T.Color(
          i >= 7
            ? "#fffcf2"
            : i === 6
              ? "#dee5de"
              : i > 3
                ? "#898b7b"
                : i > 1
                  ? "#596e50"
                  : "#365934",
        ).multiplyScalar(0.77 + 0.3 * rand());
        c.push(...col.toArray());
        const k = i * sides + j,
          next = i * sides + ((j + 1) % sides);
        if (i) idx.push(k - sides, k, next, next, next - sides, k - sides);
      }
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mountain = shape(g, "white", x, 0.1, z);
    mountain.material.vertexColors = true;
    mountain.material.side = T.DoubleSide;
  }
  peak(-3.9, -1.95, 2.65, 1.75);
  peak(-2, -2.38, 3.91, 2.34);
  peak(0.06, -3.05, 3.25, 1.91);
  peak(2.4, -2.4, 2.95, 1.83);
  peak(3.7, -2.16, 2, 1.2);
  const treePaths = path.getSpacedPoints(70);
  for (let i = 0; i < (low ? 370 : 770); i++) {
    const x = rand() * 12.5 - 6.25,
      z = rand() * 8.5 - 4.25,
      h = terrain(x, z);
    if (
      disk(x, z) > 0.965 ||
      h < -0.08 ||
      Math.abs(x - water(z)) < 0.78 ||
      treePaths.some((p) => Math.hypot(p.x - x, p.z - z) < 0.56) ||
      Math.hypot(x + 1.5, z - 0.45) < 1.08 ||
      Math.hypot(x - 3, z - 2.48) < 0.77
    )
      continue;
    const size = 0.25 + rand() * 0.67,
      shade = ["#154937", "#185737", "#30734a", "#57963f", "#719c38"][
        Math.floor(rand() * 5)
      ];
    block(x, h + 0.08, z, 0.055, 0.23, 0.055, "#695137");
    for (let j = 0; j < 2; j++)
      shape(
        new T.ConeGeometry(size * (0.26 - 0.052 * j), size * 0.74, 7),
        shade,
        x,
        h + size * (0.48 + 0.28 * j),
        z,
      );
  }
  for (let i = 0; i < 45; i++) {
    const z = rand() * 6.7 - 3,
      s = 0.07 + rand() * 0.27,
      x = water(z) + (rand() > 0.5 ? 1 : -1) * (0.48 + rand() * 0.22);
    shape(
      new T.DodecahedronGeometry(s),
      rand() > 0.5 ? "#859595" : "#9e9f8d",
      x,
      terrain(x, z),
      z,
    );
  }
  for (let i = 0; i < 8; i++) {
    const x = 0.57 + i * 0.084;
    const curve = new T.CatmullRomCurve3([
      new V(x, 1.92, -2.5),
      new V(x, 1.82, -1.92),
      new V(x, 1.38, -1.6),
      new V(x, -0.16, -1.38),
    ]);
    shape(
      new T.TubeGeometry(curve, 12, 0.06, 6),
      i % 3 ? "#d7fcff" : "#79d9e8",
    );
    shape(
      new T.IcosahedronGeometry(0.17),
      "#f2ffff",
      x,
      -0.18,
      -1.31 + rand() * 0.14,
    );
  }
  for (const [x, z] of [
    [-1.9, 0.37],
    [-1.14, 0.64],
    [2.86, 2.59],
    [3.48, 2.33],
  ]) {
    const h = terrain(x, z);
    block(x, h + 0.28, z, 0.51, 0.55, 0.47, "#fff2cc");
    shape(
      new T.ConeGeometry(0.49, 0.4, 4),
      "#cf5728",
      x,
      h + 0.72,
      z,
    ).rotation.y = Math.PI / 4;
    block(x + 0.12, h + 0.2, z + 0.244, 0.13, 0.31, 0.02, "#5f4339");
    block(x - 0.13, h + 0.3, z + 0.244, 0.14, 0.14, 0.02, "#287284");
    block(x - 0.15, h + 0.77, z - 0.1, 0.08, 0.39, 0.09, "#985738");
  }
  for (let i = 0; i < 25; i++) {
    const x = 0.7 + Math.sin(i * 7) * 0.52;
    const z = (i / 25) * 4.34 - 0.35;
    if (Math.abs(x - water(z)) < 0.4 && terrain(x, z) < -0.3)
      block(x, -0.208, z, 0.07 + rand() * 0.26, 0.008, 0.022, "#b4fcf5");
  }
  for (const [x, z] of [
    [-4.85, -2.3],
    [3.7, -3.15],
  ]) {
    for (let i = 0; i < 5; i++) {
      const o = shape(
        new T.SphereGeometry(0.24 + rand() * 0.18, 10, 8),
        "#fffef3",
        x + i * 0.29,
        2.75 + 0.13 * Math.sin(i),
        z,
      );
      o.scale.y = 0.65;
      o.castShadow = false;
    }
  }
  const car = new T.Group();
  scene.add(car);
  block(0, 0.19, 0, 0.38, 0.2, 0.66, "#ff7d11", car);
  block(0, 0.34, -0.02, 0.34, 0.16, 0.39, "#163946", car);
  block(0, 0.44, -0.02, 0.37, 0.055, 0.42, "#fff0ca", car);
  for (const x of [-0.19, 0.19])
    for (const z of [-0.205, 0.205])
      shape(
        new T.CylinderGeometry(0.096, 0.096, 0.08, 12),
        "#212420",
        x,
        0.097,
        z,
        car,
      ).rotation.z = Math.PI / 2;
  for (const x of [-0.12, 0.12])
    block(x, 0.22, 0.335, 0.085, 0.07, 0.02, "#fff9b0", car);
  const mist = new T.Group();
  scene.add(mist);
  for (let i = 0; i < 28; i++)
    shape(
      new T.SphereGeometry(0.02 + rand() * 0.048, 6, 5),
      "#edffff",
      0.54 + rand() * 0.67,
      rand() * 1.83,
      -1.36 - rand() * 0.22,
      mist,
    );
  const markers = [0.024, 0.34, 0.68, 0.974].map((t, i) => {
    const group = new T.Group();
    group.position.copy(path.getPointAt(t));
    if (i === 0 || i === 3) return group;
    scene.add(group);
    const color = i === 0 ? "#137854" : i === 3 ? "#e85325" : "#ffaa14";
    shape(new T.SphereGeometry(0.215, 14, 9), color, 0, 0.85, 0, group);
    shape(
      new T.ConeGeometry(0.196, 0.47, 14),
      color,
      0,
      0.54,
      0,
      group,
    ).rotation.z = Math.PI;
    shape(new T.SphereGeometry(0.092, 12, 8), "white", 0, 0.88, 0.196, group);
    return group;
  });
  // Batch repeated scenery by primitive and colour to keep draw calls bounded.
  const batches = new Map<string, T.Mesh[]>();
  for (const child of [...staticGroup.children] as T.Mesh[]) {
    const g = child.geometry as T.BoxGeometry;
    if (
      !["ConeGeometry", "BoxGeometry", "DodecahedronGeometry"].includes(g.type)
    )
      continue;
    const id =
      g.type + (child.material as T.MeshStandardMaterial).color.getHexString();
    const a = batches.get(id) || [];
    a.push(child);
    batches.set(id, a);
  }
  for (const a of batches.values()) {
    if (a.length < 5) continue;
    const type = a[0].geometry.type,
      geom =
        type === "BoxGeometry"
          ? new T.BoxGeometry()
          : type === "ConeGeometry"
            ? new T.ConeGeometry(1, 1, 7)
            : new T.DodecahedronGeometry();
    const inst = new T.InstancedMesh(geom, a[0].material, a.length);
    a.forEach((m, i) => {
      const p = (
        m.geometry as T.BoxGeometry & { parameters: { radius: number } }
      ).parameters;
      const scale =
        type === "BoxGeometry"
          ? new V(p.width, p.height, p.depth)
          : new V(p.radius, p.height || p.radius, p.radius);
      inst.setMatrixAt(
        i,
        new T.Matrix4().compose(m.position, m.quaternion, scale),
      );
      staticGroup.remove(m);
      m.geometry.dispose();
      if (i) (m.material as T.Material).dispose();
    });
    inst.castShadow = inst.receiveShadow = true;
    staticGroup.add(inst);
  }
  return { scene, car, trail, path, mist, markers };
}
function Flag({ x, z, label }: { x: number; z: number; label: string }) {
  const texture = useMemo(() => {
    const el = document.createElement("canvas");
    el.width = el.height = 128;
    const ctx = el.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(64, 64, 59, 0, Math.PI * 2);
    ctx.fillStyle = label === "A" ? "#066d50" : "#dc5720";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.font = "bold 76px sans-serif";
    ctx.fillText(label, 64, 90);
    const tex = new T.CanvasTexture(el);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }, [label]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <Billboard position={[x, 1.48, z]}>
      <mesh renderOrder={4}>
        <planeGeometry args={[0.63, 0.63]} />
        <meshBasicMaterial map={texture} transparent depthTest={false} />
      </mesh>
    </Billboard>
  );
}
function Landscape({
  low,
  still,
  onStop,
}: {
  low: boolean;
  still: boolean;
  onStop: (v: number) => void;
}) {
  const m = useMemo(() => model(low), [low]),
    elapsed = useRef(still ? 9.53 : 0),
    last = useRef(-1);
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as T.OrthographicCamera;
    cam.zoom = Math.min(size.width / 14.3, size.height / 10.4);
    cam.updateProjectionMatrix();
  }, [camera, size]);
  useEffect(
    () => () => {
      m.scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
          if (obj instanceof T.InstancedMesh) obj.dispose();
        }
      });
    },
    [m],
  );
  useFrame(({ pointer }, delta) => {
    if (!still) elapsed.current += Math.min(delta, 0.09);
    const time = elapsed.current,
      progress = Math.min(0.997, Math.max(0, ((time % 22) - 0.6) / 19));
    camera.position.x +=
      ((still ? 0 : pointer.x * 1.85 + Math.sin(time * 0.22) * 0.85) -
        camera.position.x) *
      0.035;
    camera.position.y = 10.25 + (still ? 0 : pointer.y * 0.55);
    camera.lookAt(0, 1.03, 0);
    m.trail.geometry.setDrawRange(
      0,
      Math.floor(Math.min(1, time * 0.38) * 200) * 6,
    );
    m.car.position.copy(m.path.getPointAt(progress));
    m.car.lookAt(m.path.getPointAt(Math.min(0.9999, progress + 0.002)));
    m.markers.forEach((v, i) => {
      v.scale.setScalar(
        i === 0 || i === 3
          ? 1
          : Math.max(0, Math.min(1, (progress - (i === 1 ? 0.18 : 0.51)) * 10)),
      );
      v.position.y = 0.54 + Math.sin(time * 2 + i) * 0.043;
    });
    if (!still)
      m.mist.children.forEach((o) => {
        o.position.y -= Math.min(0.1, delta) * 1.55;
        if (o.position.y < -0.19) o.position.y = 1.6;
      });
    const step = progress < 0.52 ? 0 : 1;
    if (last.current !== step) {
      last.current = step;
      onStop(step);
    }
  });
  return (
    <>
      <hemisphereLight args={["#fffdf5", "#92bda9", 1.82]} />
      <directionalLight
        position={[-5, 9, 5]}
        color="#ffe2ad"
        intensity={2.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
      />
      <primitive object={m.scene} />
      <Flag label="A" x={-5.64} z={1.65} />
      <Flag label="Z" x={5.42} z={-1.4} />
    </>
  );
}
const fallback = (
  <img
    className="fallback"
    src="/world.webp"
    alt="Illustrated mountain route"
  />
);
class Boundary extends Component<{ children: ReactNode }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? fallback : this.props.children;
  }
}
export default function World() {
  const host = useRef<HTMLDivElement>(null),
    [visible, setVisible] = useState(true),
    [step, stop] = useState(0),
    [paused, toggle] = useState(
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  const [low, lowerQuality] = useState(
    innerWidth < 750 || navigator.hardwareConcurrency <= 4,
  );
  const [webgl] = useState(() => {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      return !!gl;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!host.current) return;
    let onScreen = true;
    const visibility = () => setVisible(onScreen && !document.hidden);
    document.addEventListener("visibilitychange", visibility);
    const observer = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      visibility();
    });
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  if (!webgl) return fallback;
  return (
    <Boundary>
      <div className="terrain" ref={host}>
        <Canvas
          orthographic
          frameloop={!visible ? "never" : paused ? "demand" : "always"}
          camera={{ position: [0, 10, 15], zoom: 40, near: 0.1, far: 80 }}
          onCreated={({ gl }) => {
            if (gl.capabilities.maxTextureSize < 4096) lowerQuality(true);
          }}
          shadows={!low}
          dpr={[1, low ? 1.15 : 1.65]}
          gl={{ antialias: true, alpha: true }}
        >
          <Landscape low={low} still={paused} onStop={stop} />
        </Canvas>
        <button
          type="button"
          className={"floatNote " + (step ? "right" : "")}
          onClick={() =>
            document
              .getElementById("demo")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          {step ? <Trees /> : <Camera />}
          <span>
            {step ? "Forest trail" : "Scenic overlook"}
            <small>Example visit · {step ? "45" : "20"} min</small>
          </span>
        </button>
        <button
          type="button"
          className="motionToggle"
          aria-label={paused ? "Play journey" : "Pause journey"}
          onClick={() => toggle(!paused)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
    </Boundary>
  );
}
