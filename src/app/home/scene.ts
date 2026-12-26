import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  type BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  type Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { CENTRE, PAIRED } from "../body-shapes";
import letterShapes from "./letters.json";
import { drawings, INK, PAPER, pageTexture, SUN, texture, type Fonts } from "./pages";

const PAGE_W = 3;
const PAGE_H = 4;
const THICK = 0.46;
const BOARD = 0.07;
const TOP = THICK / 2;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Overshoots a little, like paper springing upright. */
const spring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2));
/** Value at t along a list of stops, eased between them. */
const track = (t: number, stops: number[]) => {
  const i = clamp(Math.floor(t), 0, stops.length - 1);
  return i >= stops.length - 1 ? stops[stops.length - 1] : mix(stops[i], stops[i + 1], smooth(0, 1, t - i));
};
/** Repeatable scatter. */
const rand = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export interface BookScene {
  /** Where the story is: 0 is the opening, 5 is the closed book at the end. */
  seek(t: number): void;
  resize(): void;
  setName(name: string, foot: string): void;
  point(x: number, y: number): void;
  spin(dx: number): void;
  setRunning(on: boolean): void;
  dispose(): void;
}

function letters(word: string, depth: number, front: MeshStandardMaterial, side: MeshStandardMaterial) {
  const loader = new SVGLoader();
  const group = new Group();
  const glyphs = letterShapes as Record<string, { w: number; d: string }>;
  const total = [...word].reduce((sum, ch) => sum + glyphs[ch].w, 0);
  const cache: Record<string, BufferGeometry> = {};
  let x = -total / 2;
  const items: Group[] = [];
  for (const ch of word) {
    const g = glyphs[ch];
    cache[ch] ??= new ExtrudeGeometry(
      loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${g.d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p)),
      { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 }
    ).translate(-g.w / 2, 0, -depth / 2);
    const mesh = new Mesh(cache[ch], [front, side]);
    mesh.castShadow = true;
    const item = new Group();
    item.add(mesh);
    item.position.x = x + g.w / 2;
    item.userData.x = item.position.x;
    x += g.w;
    items.push(item);
    group.add(item);
  }
  return { group, items, width: total };
}

/** A rotary tattoo pen. The needle tip is the origin and the body runs up +Y. */
function machine(): Group {
  const g = new Group();
  const black = new MeshStandardMaterial({ color: "#141416", roughness: 0.38, metalness: 0.3 });
  const yellow = new MeshStandardMaterial({ color: SUN, roughness: 0.32, metalness: 0.05 });
  const steel = new MeshStandardMaterial({ color: "#dfe5ea", roughness: 0.18, metalness: 1 });
  const add = (geo: BufferGeometry, mat: MeshStandardMaterial, y = 0) => {
    const m = new Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
  };
  const lathe = (pts: [number, number][]) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), 40);
  add(new CylinderGeometry(0.012, 0.002, 0.3, 12), steel, 0.15);
  add(lathe([[0.0, 0.2], [0.035, 0.2], [0.06, 0.34], [0.12, 0.62], [0.14, 0.68], [0.0, 0.68]]), steel);
  // Grip, ribbed
  const grip: [number, number][] = [[0, 0.66], [0.15, 0.66]];
  for (let i = 0; i < 9; i++) grip.push([0.2, 0.72 + i * 0.09], [0.2, 0.765 + i * 0.09], [0.178, 0.78 + i * 0.09], [0.178, 0.8 + i * 0.09]);
  grip.push([0.17, 1.56], [0, 1.56]);
  add(lathe(grip), black);
  add(lathe([[0, 1.55], [0.17, 1.55], [0.235, 1.68], [0.235, 2.42], [0.21, 2.48], [0, 2.48]]), yellow);
  add(new CylinderGeometry(0.242, 0.242, 0.05, 40), black, 1.86);
  add(new CylinderGeometry(0.242, 0.242, 0.05, 40), black, 2.24);
  add(lathe([[0, 2.47], [0.17, 2.47], [0.17, 2.62], [0.2, 2.64], [0.2, 2.8], [0.14, 2.86], [0, 2.86]]), black);
  add(new CylinderGeometry(0.05, 0.05, 0.16, 20), steel, 2.92);
  return g;
}

export function createBookScene(canvas: HTMLCanvasElement, fonts: Fonts, small: boolean): BookScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75));
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.z = 14;
  scene.add(new AmbientLight("#ffffff", 0.7));
  const sun = new DirectionalLight("#ffffff", 1.75);
  sun.position.set(-3.5, 6.5, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;
  scene.add(sun);

  const draw = drawings(fonts);
  const res = small ? 0.75 : 1.25;
  const flat = (map: Texture) => new MeshStandardMaterial({ map, roughness: 0.92, envMapIntensity: 0.3 });
  const black = new MeshStandardMaterial({ color: INK, roughness: 0.55 });
  const white = new MeshStandardMaterial({ color: PAPER, roughness: 0.9, envMapIntensity: 0.3 });
  // A little of their own light, so yellow stays yellow on faces turned from the lamp.
  const yellow = new MeshStandardMaterial({ color: SUN, roughness: 0.6, envMapIntensity: 0.3, emissive: SUN, emissiveIntensity: 0.42 });
  const signYellow = new MeshStandardMaterial({ color: "#dcc83a", roughness: 0.7, envMapIntensity: 0.15 });
  const edges = new MeshStandardMaterial({ color: SUN, roughness: 0.8, envMapIntensity: 0.2, emissive: SUN, emissiveIntensity: 0.3 });

  /* ---------- the book ---------- */
  const world = new Group();
  const book = new Group();
  world.add(book);
  scene.add(world);

  const page = (d: (c: CanvasRenderingContext2D) => void) => pageTexture(d, res);
  const left = [draw.messages, draw.spot, draw.month, draw.ticketLeft].map(page);
  const right = [draw.brief, draw.size, draw.monthRight, draw.ticketRight].map(page);

  const slab = (w: number, h: number, d: number, mats: MeshStandardMaterial | MeshStandardMaterial[]) => {
    const m = new Mesh(new BoxGeometry(w, h, d), mats);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const right0 = slab(PAGE_W + 0.1, PAGE_H + 0.18, BOARD, black);
  right0.position.set((PAGE_W + 0.1) / 2, 0, -BOARD / 2);
  const blockR = slab(PAGE_W, PAGE_H, TOP, [edges, edges, edges, edges, flat(right[3]), white]);
  blockR.position.set(PAGE_W / 2, 0, TOP / 2);
  book.add(right0, blockR);

  // The left half is hinged: 0 lies on top (closed), 1 lies flat (open).
  const hinge = new Group();
  hinge.position.z = TOP;
  const coverMap = texture(768, 1024, (c) => draw.cover(c, "Tattoos by appointment", "ink-book.com"), res);
  const coverFace = new MeshStandardMaterial({ map: coverMap, roughness: 0.55, color: "#dedede" });
  const cover = slab(PAGE_W + 0.1, PAGE_H + 0.18, BOARD, [black, black, black, black, coverFace, black]);
  cover.position.set((PAGE_W + 0.1) / 2, 0, TOP + BOARD / 2);
  const blockL = slab(PAGE_W, PAGE_H, TOP, [edges, edges, edges, edges, white, flat(left[0])]);
  blockL.position.set(PAGE_W / 2, 0, TOP / 2);
  hinge.add(cover, blockL);
  book.add(hinge);
  const spine = slab(BOARD, PAGE_H + 0.18, THICK + BOARD * 2, black);
  book.add(spine);

  // Three loose pages that turn between spreads.
  const SEG = 24;
  const leaves = [0, 1, 2].map((i) => {
    const geo = new PlaneGeometry(PAGE_W, PAGE_H, SEG, 1).translate(PAGE_W / 2, 0, 0);
    const front = new Mesh(geo, flat(right[i]));
    const backMap = left[i + 1].clone();
    backMap.wrapS = RepeatWrapping;
    backMap.repeat.x = -1;
    const backMat = flat(backMap);
    backMat.side = BackSide;
    const back = new Mesh(geo, backMat);
    front.castShadow = true;
    front.receiveShadow = back.receiveShadow = true;
    const g = new Group();
    g.add(front, back);
    book.add(g);
    return { g, geo, i, last: -1 };
  });

  function turnLeaf(leaf: (typeof leaves)[number], k: number) {
    leaf.g.position.z = TOP + mix(0.012 - leaf.i * 0.003, 0.004 + leaf.i * 0.003, k);
    if (leaf.last === k) return;
    leaf.last = k;
    const pos = leaf.geo.attributes.position as BufferAttribute;
    let x = 0;
    let z = 0;
    const base = k * Math.PI;
    const curl = Math.sin(k * Math.PI);
    const step = PAGE_W / SEG;
    for (let s = 0; s <= SEG; s++) {
      for (let r = 0; r < 2; r++) pos.setXYZ(r * (SEG + 1) + s, x, r ? -PAGE_H / 2 : PAGE_H / 2, z);
      // The free edge trails behind the turn.
      const a = clamp(base + curl * 0.85 * (0.45 - s / SEG), 0, Math.PI);
      x += Math.cos(a) * step;
      z += Math.sin(a) * step;
    }
    pos.needsUpdate = true;
    leaf.geo.computeVertexNormals();
  }

  /* ---------- what stands up off the pages ---------- */
  const floor = new Group();
  floor.position.z = TOP + 0.02;
  book.add(floor);

  // 1. Messages, falling into the brief.
  const chat: [string, boolean][] = [
    ["how much for a tattoo", false],
    ["Depends. What of?", true],
    ["a snake", false],
    ["How big? Where?", true],
    ["medium lol", false],
    ["Any photos?", true],
    ["when are you free", false],
    ["hello??", false],
  ];
  const bubbles = chat.map(([text, mine], i) => {
    const w = 0.5 + text.length * 0.088;
    const map = texture(Math.round(w * 200), 92, (c) => draw.bubble(c, text, Math.round(w * 200), 92, mine), small ? 1 : 1.5);
    const edge = mine ? black : white;
    const m = slab(w, 0.44, 0.12, [edge, edge, edge, edge, flat(map), edge]);
    floor.add(m);
    return { m, i, w, mine };
  });

  // 2. The body map, cut out and standing.
  const figure = new Group();
  const bodyBlack = new MeshStandardMaterial({ color: "#161618", roughness: 0.45 });
  const spotMat = yellow.clone();
  const loader = new SVGLoader();
  const cut = (d: string, mirrored: boolean, mat: MeshStandardMaterial) => {
    const shapes = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p));
    const geo = new ExtrudeGeometry(shapes, { depth: 13, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 1.4, bevelSegments: 3, curveSegments: 8 });
    geo.translate(-100, -412, -6.5);
    const m = new Mesh(geo, mat);
    m.scale.set(mirrored ? -1 : 1, -1, 1);
    m.castShadow = true;
    figure.add(m);
    return m;
  };
  bodyBlack.side = DoubleSide; // the mirrored half is wound the other way
  cut("M100 11C113 11 118 21 117 32C116 43 109 51 100 51C91 51 84 43 83 32C82 21 87 11 100 11Z", false, bodyBlack);
  CENTRE.front.forEach(([, d]) => cut(d, false, bodyBlack));
  let spotMesh: Mesh | null = null;
  PAIRED.front.forEach(([key, d]) => {
    const m = cut(d, false, key === "forearm" ? spotMat : bodyBlack);
    if (key === "forearm") spotMesh = m;
    cut(d, true, bodyBlack);
  });
  spotMat.side = DoubleSide;
  const FIG = 0.0094;
  figure.scale.setScalar(FIG);
  const figureStand = new Group();
  figureStand.add(figure);
  figureStand.position.set(0.1, -1.0, 0);
  floor.add(figureStand);

  // 3. Open days.
  const OPEN = new Set([2, 5, 9, 11, 15, 19, 24, 27]);
  const PICK = 19;
  const days = Array.from({ length: 28 }, (_, i) => {
    const n = i + 1;
    const open = OPEN.has(n);
    const face = flat(texture(128, 128, (c) => draw.day(c, n, open ? INK : "#d9e2e8", open ? PAPER : "#7b8a95")));
    const side = open ? black : new MeshStandardMaterial({ color: "#c3d0d8", roughness: 0.9 });
    const m = slab(0.68, 0.64, 0.7, [side, side, side, side, face, side]);
    m.userData.x = ((i % 7) - 3) * 0.79;
    m.userData.y = 0.6 - Math.floor(i / 7) * 0.75;
    floor.add(m);
    return { m, n, open };
  });
  const pickedFace = flat(texture(128, 128, (c) => draw.day(c, PICK, SUN, INK)));

  // 4. BOOKED, standing on its own ticket.
  const booked = letters("BOOKED", 0.24, signYellow, black);
  booked.group.scale.setScalar(1.36);
  booked.group.position.set(0, 0.1, 0);
  floor.add(booked.group);

  /* ---------- the opening ---------- */
  // Stacked on a tall screen, one line on a wide one; both exist so turning a phone just swaps them.
  const [stacked, oneLine] = [["INK", "BOOK"], ["INKBOOK"]].map((words) => {
    const group = new Group();
    const rows = words.map((word) => letters(word, 0.3, signYellow, black));
    rows.forEach((row) => group.add(row.group));
    scene.add(group);
    return { group, rows };
  });
  const pen = machine();
  scene.add(pen);

  /* ---------- layout and motion ---------- */
  let W = 1;
  let H = 7.5;
  let tall = small;
  let squat = 0; // 1 on phones too short to give the book its usual room
  let headroom = 0; // the site header, in scene units
  let target = 0;
  let t = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let turn = 0;
  let turnSpeed = 0;
  let running = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let since = 0;

  const v = new Vector3();
  const w = new Vector3();
  const inWorld = (o: Object3D, x: number, y: number, z: number, out: Vector3) => o.localToWorld(out.set(x, y, z));

  // By the end of the story the cover belongs to whoever is reading.
  let owner = ["Your name", "ink-book.com/you"];
  let ownCover: boolean | null = false;
  function letterCover() {
    const own = t > 3;
    if (own === ownCover) return;
    ownCover = own;
    const c = (coverMap.image as HTMLCanvasElement).getContext("2d")!;
    if (own) draw.cover(c, owner[0], owner[1]);
    else draw.cover(c, "Tattoos by appointment", "ink-book.com");
    coverMap.needsUpdate = true;
  }

  function pose() {
    letterCover();
    pointer.sx += (pointer.x - pointer.sx) * 0.07;
    pointer.sy += (pointer.y - pointer.sy) * 0.07;
    const tilt = tall ? 0.46 : 0.72;
    const bob = Math.sin(clock * 0.9) * 0.05;

    const open = smooth(0.25, 0.92, t) * (1 - smooth(4.12, 4.8, t));
    const end = smooth(4.1, 4.95, t);
    const side = tall ? 0 : W * 0.218;

    // Closed and facing you, then laid down and open, then closed again.
    const x = mix(mix(tall ? -0.05 : 0, side, smooth(0.1, 0.9, t)), tall ? 0 : side, end) - mix(PAGE_W / 2, 0, open) * scaleAt(t) * 0.96;
    const y = mix(mix(tall ? mix(-0.5, -0.32, squat) : mix(-1.3, -1, squat), tall ? mix(0.95, 1.25, squat) : -0.1, smooth(0.1, 0.9, t)), tall ? mix(1.35, 2.2, squat) : 0.1, end);
    world.position.set(x, y + bob * (1 - open * 0.6), 0);
    world.scale.setScalar(scaleAt(t));
    world.rotation.set(
      mix(mix(-0.36, -tilt, open), -0.12, end) + pointer.sy * 0.05,
      0,
      0
    );
    book.rotation.set(
      0,
      mix(mix(-0.5, 0, open), 0.42 + Math.sin(clock * 0.5) * 0.12, end) + pointer.sx * 0.1 * (1 - open) + turn * (1 - open),
      mix(mix(-0.16, tall ? 0.0 : 0.05, open), 0.03, end) + (pointer.sx * 0.07 + turn * 0.35) * open
    );

    hinge.rotation.y = -Math.PI * open;
    spine.position.set(mix(-BOARD / 2, 0, open), 0, mix(TOP, -BOARD / 2, open));
    spine.rotation.y = (-Math.PI / 2) * open;

    leaves.forEach((leaf) => {
      leaf.g.visible = open > 0.02;
      turnLeaf(leaf, smooth(leaf.i + 1.28, leaf.i + 1.8, t));
    });
    floor.visible = open > 0.6;

    // 1. Messages
    const pile = smooth(0.72, 0.98, t);
    const gone = smooth(1.42, 1.5, t);
    bubbles.forEach(({ m, i, w: bw, mine }) => {
      const fall = smooth(1.0 + i * 0.035, 1.14 + i * 0.035, t);
      m.visible = pile > 0 && gone < 1 && fall < 0.995;
      const a = rand(i + 1) * 6.28;
      const float = Math.sin(clock * 1.1 + i * 1.7) * 0.06;
      const hx = mine ? -0.95 : -2.0 + (rand(i + 9) - 0.5) * 0.3;
      const hy = 1.75 - i * 0.5;
      const hz = 0.35 + rand(i + 3) * 0.55;
      m.position.set(
        mix(hx, 1.5, fall),
        mix(hy, 0.9 - (i % 6) * 0.42, fall),
        mix(mix(4.5, hz + float, spring(pile)), 0.05, fall) + Math.sin(fall * Math.PI) * 1.1
      );
      const loose = 1 - fall;
      m.rotation.set((Math.cos(a) * 0.12 + 0.45) * loose, Math.sin(a) * 0.22 * loose, (rand(i + 5) - 0.5) * 0.26 * loose + fall * Math.PI * 2);
      m.scale.set(mix(1, 0.7 / bw, fall), mix(1, 0.2, fall), mix(1, 0.2, fall));
    });

    // 2. Body map: folds up from flat
    const stand = spring(smooth(1.66, 1.88, t)) * (1 - smooth(2.24, 2.42, t));
    figureStand.visible = stand > 0.001;
    figureStand.rotation.x = mix(0, tilt + 0.3, stand);
    figureStand.scale.z = Math.max(0.05, stand);
    figureStand.rotation.z = 0;
    const touch = smooth(1.92, 2.02, t);
    spotMat.color.set(INK).lerp(yellow.color, touch);
    if (spotMesh) (spotMesh as Mesh).position.z = Math.sin(touch * Math.PI) * 6;

    // 3. Days
    const rise = smooth(2.66, 2.92, t) * (1 - smooth(3.26, 3.44, t));
    days.forEach(({ m, n, open: free }, i) => {
      const k = clamp(rise * 1.7 - ((i % 7) + Math.floor(i / 7)) * 0.07);
      m.visible = k > 0.002;
      const up = spring(k);
      const chosen = n === PICK ? smooth(2.94, 3.04, t) : 0;
      const height = (free ? 0.5 : 0.1) + (n === PICK ? chosen * 0.6 : 0);
      m.scale.z = Math.max(0.01, (up * height) / 0.7);
      m.position.set(m.userData.x, m.userData.y, (up * height) / 2);
      if (n === PICK) {
        const mats = m.material as MeshStandardMaterial[];
        const on = chosen > 0.4;
        mats[4] = on ? pickedFace : (m.userData.face ??= mats[4]);
        for (const s of [0, 1, 2, 3]) mats[s] = on ? yellow : black;
      }
    });

    // 4. Booked
    booked.items.forEach((item, i) => {
      const k = spring(smooth(3.66 + i * 0.045, 3.8 + i * 0.045, t)) * (1 - smooth(4.1, 4.22, t));
      item.visible = k > 0.002;
      item.rotation.x = mix(0, tilt + 0.35, k);
      item.scale.set(1, Math.max(0.01, k), Math.max(0.02, k));
      item.position.z = 0.16 * k;
    });

    // Title: stands behind the book, then scatters.
    const away = smooth(0.06, 0.8, t);
    let shelf = Math.min(H * 0.394, H / 2 - headroom);
    stacked.group.visible = tall;
    oneLine.group.visible = !tall;
    (tall ? stacked : oneLine).rows.forEach((row, r) => {
      row.group.visible = away < 0.995;
      const s = Math.min((W * (tall ? 0.92 : 0.93)) / row.width, H * (tall ? 0.168 : 0.4));
      row.group.scale.setScalar(s);
      shelf -= s;
      row.group.position.set(0, shelf, -0.9);
      shelf -= 0.09;
      row.items.forEach((item, i) => {
        const n = i + r * 3;
        const dir = item.userData.x / row.width || 0.1;
        const go = smooth(rand(n + 2) * 0.25, 0.75 + rand(n + 2) * 0.25, away);
        item.position.set(
          item.userData.x + dir * go * 3.2,
          go * (1.6 + rand(n + 4) * 1.6) + Math.sin(clock * 0.8 + n * 0.9) * 0.012,
          go * 3 * (rand(n + 6) - 0.2)
        );
        // The flat word on the page jumps up into solid letters.
        const up = spring(clamp((since - 0.15 - n * 0.07) / 0.5));
        item.scale.set(1, 1, Math.max(0.02, up));
        item.position.z += (up - 1) * 0.15;
        item.rotation.set(
          go * (rand(n + 7) - 0.5) * 5 + pointer.sy * 0.08,
          Math.sin(clock * 0.55 + n * 0.75) * 0.13 + pointer.sx * 0.28 + go * (rand(n + 8) - 0.5) * 6,
          go * (rand(n + 9) - 0.5) * 3
        );
      });
    });

    movePen(open, end);
  }

  function scaleAt(at: number): number {
    // Spread of 6 across, plus air.
    const spread = tall ? Math.min((W * 0.94) / 6, 0.8) : Math.min((W * 0.44) / 6, (H * 0.82) / 4.6);
    const shut = tall ? Math.min((W * 0.38) / 3, 0.52) * mix(1, 0.84, squat) : Math.min(0.92, (W * 0.22) / 3) * mix(1, 0.72, squat);
    const last = tall ? Math.min((W * 0.56) / 3, 0.72) * mix(1, 0.68, squat) : 1.12;
    return mix(mix(shut, spread, smooth(0.15, 0.9, at)), last, smooth(4.1, 4.95, at));
  }

  // The tip visits whatever the page is about; between visits it swings clear.
  const tips: ((out: Vector3) => Vector3)[] = [
    (o) => o.set(tall ? W * 0.27 : W * 0.15, tall ? -1.55 : -1.9, 1.4),
    (o) => inWorld(floor, 2.2, 1.5, 0.05, o),
    (o) => {
      figureStand.updateWorldMatrix(true, false);
      return inWorld(figureStand, 50 * FIG, (412 - 182) * FIG, 9 * FIG, o);
    },
    (o) => inWorld(floor, (((PICK - 1) % 7) - 3) * 0.79, 0.6 - Math.floor((PICK - 1) / 7) * 0.75, mix(0.5, 1.1, smooth(2.94, 3.04, t)), o),
    (o) => inWorld(floor, mix(-2.5, 2.7, smooth(3.7, 4.04, t)), 0.28, 0.35, o),
    (o) => o.set(world.position.x + PAGE_W * world.scale.x + (tall ? 0.12 : 0.5), world.position.y - (tall ? 1.15 * mix(1, 0.7, squat) : 1.9), 0.6),
  ];
  const lean = [-0.5, -0.75, -1.0, -0.95, -0.7, -0.1];
  const pitch = [0.5, 0.55, 0.3, 0.75, 0.6, 0.35];

  function movePen(open: number, end: number) {
    scene.updateMatrixWorld();
    // Hold on a stop for a while either side of it, then travel.
    const next = Math.min(5, Math.floor(t) + 1);
    const prev = Math.floor(t);
    const k = smooth(0.34, 0.96, t - prev);
    tips[clamp(prev, 0, 5)](v);
    tips[next](w);
    v.lerp(w, k);
    const lift = Math.sin(k * Math.PI);
    v.z += lift * 1.6;
    v.y += lift * 0.7;
    const working = open > 0.9 && lift < 0.05;
    pen.position.copy(v);
    if (working) pen.position.addScaledVector(w.set(0, 1, 0.4), Math.abs(Math.sin(clock * 34)) * 0.018);
    else pen.position.y += Math.sin(clock * 1.1) * 0.05;
    const s = tall ? 0.72 : 1.02;
    pen.scale.setScalar(mix(tall ? 0.74 : 1.3, s, smooth(0.2, 0.9, t)) * mix(1, tall ? mix(1.1, 0.75, squat) : 1.1, end));
    pen.rotation.set(
      track(t, pitch) + pointer.sy * 0.06,
      clock * 0.25 * (1 - open),
      track(t, lean) + pointer.sx * 0.08 + lift * 0.35
    );
  }

  // On a device that can't keep up, trade sharpness and then shadows for smoothness.
  let pace = 0.016;
  let checked = 0;
  let quality = 2;
  function keepUp(dt: number) {
    pace += (dt - pace) * 0.05;
    if (quality === 0 || ++checked < 70 || pace < 0.03) return;
    checked = 0;
    pace = 0.016;
    quality -= 1;
    if (quality === 1) {
      renderer.setPixelRatio(1);
      resize();
    } else sun.castShadow = false;
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    since += dt;
    t += (target - t) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - t) < 0.0004) t = target;
    keepUp(dt);
    turn += turnSpeed * dt * 60;
    turnSpeed *= Math.exp(-dt * 3.2);
    turn *= Math.exp(-dt * 0.9);
    pose();
    renderer.render(scene, camera);
  }

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    H = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    W = H * camera.aspect;
    tall = camera.aspect < 0.95;
    squat = clamp((760 - height) / (tall ? 120 : 340));
    headroom = (84 / height) * H;
  }

  resize();

  return {
    seek(v) {
      target = v;
      if (running) return;
      t = v;
      pose();
      renderer.render(scene, camera);
    },
    resize,
    setName(name, foot) {
      owner = [name || "Your name", foot];
      ownCover = null;
    },
    point(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    spin(dx) {
      turnSpeed = clamp(turnSpeed + dx * 0.0011, -0.09, 0.09);
    },
    setRunning(on) {
      if (on === running) return;
      running = on;
      if (on) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    },
    dispose() {
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          (mat as MeshStandardMaterial).map?.dispose();
          mat.dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
