import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type * as THREE_NS from 'three';
import SeatSilhouette from './SeatSilhouette';
import { cn } from '@/utils/cn';
import { toast } from '@/store/uiStore';
import { useSubscription } from '@/features/subscription/hooks';
import { SubscriptionTier } from '@/types/enums';
import type { WatchRoomParticipantDto } from '@/types/api';
// Vite emits the .glb as a hashed asset URL. It's ~2.9 MB and only ever fetched on desktop when the
// (already lazy) three.js chunk mounts, so it never touches the initial bundle.
import cinemaHallUrl from '@/assets/models/cinema-hall.glb?url';

/**
 * Seat index → seat object name, in the backend's fill order. The backend assigns the first free
 * 0-based seat (see WatchRoomService.FirstFreeSeat), so participant.seatNumber 0 → 'A1', 1 → 'A2', …
 * 24 → 'V5'. These are the node names inside cinema-hall.glb (5 rows × 5 seats). NOTE: glTF import
 * sanitises node names, but plain letter+digit names (A1…V5) are preserved as-is.
 */
const SEAT_NAMES = [
  'A1', 'A2', 'A3', 'A4', 'A5',
  'B1', 'B2', 'B3', 'B4', 'B5',
  'C1', 'C2', 'C3', 'C4', 'C5',
  'D1', 'D2', 'D3', 'D4', 'D5',
  'V1', 'V2', 'V3', 'V4', 'V5',
] as const;

type Vec3 = [number, number, number];
interface CameraView {
  pos: Vec3;
  target: Vec3;
}

const CAMERA_FOV = 50;

// --- establishing camera views (tuned against the model's real geometry) ---
// The room runs along +X toward the screen (centre ≈ [23.6, 13.8, 0]); seat rows recede from A
// (nearest the screen) back to D, with the elevated V (VIP) balcony highest and furthest back.
// ENTRANCE: just inside the green-marked entrance/exit door (front-right side wall), looking into the
// hall toward the screen — the seats fill the foreground and the green exit door sits by the screen,
// so it's the "just walked in" establishing shot, the "back to overview" home, AND keeps the exit in
// view/reachable.
const VIEW_ENTRANCE: CameraView = { pos: [-6, 12, -13], target: [16, 11, 9] };
// GROUND: a ground-floor eye-level rake over the A–D seats toward the screen (Plane.002 dest — the
// "come back down from VIP" home). NOTE: this used to sit at [-20, 18, 0] — Y=18 is ABOVE the VIP
// balcony eye (VIEW_VIP is Y=16), so a VIP→ground "Move" barely moved and read as "stuck at the top".
// Ground level is clearly LOWER (Y≈10) and less far back, so descending from VIP is unmistakable.
const VIEW_GROUND: CameraView = { pos: [-10, 10, 0], target: [12, 8, 0] };
// VIP: up in the balcony behind the V-row looking down it toward the screen (Plane.001 dest).
const VIEW_VIP: CameraView = { pos: [-18, 16, 9], target: [4, 11, -1] };

// Seated first-person view: eye just above/behind the seat's headrest, looking toward the screen. The
// stored target sits this far ahead along the eye→screen line; while seated we DON'T orbit around it —
// it only seeds the initial yaw/pitch (see the seated look-around handlers).
const SEATED_LOOK_DISTANCE = 14;
// Seated look-around: fixed camera position, drag rotates it in place. Sensitivity in rad/px; pitch is
// clamped (look up/down but never flip); yaw is unlimited (a full 360° turn in your seat).
const SEATED_LOOK_SENSITIVITY = 0.004;
const SEATED_PITCH_LIMIT = 1.35; // ~77°

// Establishing (OrbitControls) views orbit around a pivot anchored a SHORT distance AHEAD of the
// camera along its view direction — NOT the far screen. With a tight radius this keeps full 360°
// rotation sweeping only a small sphere near the standing spot, so the camera can never orbit out
// through a wall/ceiling/floor to an exterior vantage. (The far `view.target` is still used to set
// the initial LOOK direction; the pivot lies on that same ray so the framing is unchanged.)
const ORBIT_ANCHOR_DISTANCE = 8;
const ORBIT_MIN_DISTANCE = 6;
const ORBIT_MAX_DISTANCE = 10;

// The screen mesh (a dot in the raw glTF → 'Cube001' after import) that the CSS3D video is aligned to.
const SCREEN_MESH_NAMES = ['Cube001', 'Cube.001'];
// Nothing is name-hidden anymore. (`Plane`/QanCarpet — the native carpeted floor incl. the ground
// rake tiers + VIP balcony floor — used to be hidden because the OLD wide-orbit camera could sit
// outside its back wall and see it as a gray occluding fill. The room-escape fix keeps the camera
// anchored inside, so it renders as real floor decoration now. Plane.001/.002 are the VIP doors.)
const HIDDEN_MESH_NAMES: string[] = [];

// Material names inside the GLB (verified by dumping the glTF). Seats are grey bodies (QanBlack) with
// a red accent trim (QanRed) and chrome frames (Material.002); the room shell is Walls / Cıelıng /
// QanCarpet. Material.001 is the GREEN-emissive marker identifying the entrance/exit door.
const MAT_SEAT_BODY = 'QanBlack';
const MAT_SEAT_TRIM = 'QanRed';
const MAT_DOOR_MARKER = 'Material.001';
const DOOR_MARKER_EMISSIVE = 0x06ff05; // the intentional green entrance/exit marker
const DOOR_MARKER_INTENSITY = 1.1;
// The two VIP↔ground doors (Plane.001 / Plane.002) ship as unmarked dark panels; a crimson glow
// (brand reel-red) makes them discoverable and keeps the door accent on-brand. Their QanBlack
// material is shared, so it's cloned before glowing.
const VIP_DOOR_NAMES = new Set(['Plane001', 'Plane.001', 'Plane002', 'Plane.002']);
const VIP_DOOR_EMISSIVE = 0xef233c; // brand crimson (reel-red)
const VIP_DOOR_INTENSITY = 1.0;
// The ceiling ships pure white AND is UNLIT (ignores our lights) — SET it to a fixed near-black (a
// multiply can't win against sRGB gamma) or it reads as a flat grey slab filling a seated upward view.
const BRIGHT_SURFACE_NAMES = new Set(['Cıelıng', 'Cielıng', 'Cieling', 'Ceiling']);
const BRIGHT_SURFACE_COLOR = 0x0b0b0b;
// The floor carpet (QanCarpet, a LIT material). Kept a dark warm grey — clearly above pure black so the
// carpet + tier/rake geometry reads, but still firmly in the dark-cinema palette.
const MAT_CARPET = 'QanCarpet';
const FLOOR_COLOR = 0x2a2320;
// Room shell walls (near-black warm tint so the warm sconces bloom against them).
const WALL_WARM_TINT = 0x140a08;
// Cube.003 is a detailed decorative wall panel that shares the 'Walls' material — cloned + lifted a
// little out of near-black so its moulding detail is legible instead of reading as flat/missing.
const WALL_PANEL_NAMES = new Set(['Cube003', 'Cube.003']);
const WALL_PANEL_COLOR = 0x2c211b;

// The `QanRed` slot is the seat's red accent (the round headrest tag). We recolour it to on-brand
// crimson (reel-red) for in-capacity seats, with a low emissive so it reads as a clear crimson tag
// rather than a glowing blob. Seats beyond capacity fade the tag to near-body grey ("unlit").
const SEAT_TRIM_BASE_COLOR = 0xb3122e; // in-capacity: brand crimson (reel-red-deep) headrest tag
const SEAT_TRIM_UNLIT_COLOR = 0x161214; // out-of-capacity: near-body grey, so the seat reads "unlit"
const SEAT_TRIM_EMISSIVE = 0xef233c; // crimson (reel-red) glow
const SEAT_TRIM_EMISSIVE_INTENSITY = 0.1;
// Lift the projected occupant marker from the seat's origin up to roughly seated-head height.
const MARKER_LIFT_Y = 2.4;

// Warm point lights along both side walls near the ceiling — approximating the reference's baked point
// lights (dropped by the glTF export: no KHR_lights_punctual). Side walls sit at Z≈±18.7.
const WARM_LIGHT_COLOR = 0xff5a2a;
const WALL_LIGHT_X = [-15, -6, 3, 12];
const WALL_LIGHT_Z = 17;
const WALL_LIGHT_Y = 21;
const WALL_LIGHT_INTENSITY = 90;
const WALL_LIGHT_DISTANCE = 34;

// Door world centres (from the glTF): the green entrance/exit marker, and the two stacked VIP doors.
const DOOR_EXIT_POS: Vec3 = [16.6, 11.4, 18.1];
const DOOR_VIP_POS: Vec3 = [-19, 4.9, 16]; // Plane.001 — ground → VIP
const DOOR_GROUND_POS: Vec3 = [-19, 12.3, 16]; // Plane.002 — VIP → ground

// Fade-to-black ("eyes closing") duration for camera transitions, ms per half.
const FADE_MS = 380;

const isNarrow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

type DoorId = 'exit' | 'vip' | 'ground';
type Selection =
  | { kind: 'seat'; id: number; anchor: Vec3; label: string }
  | { kind: 'door'; id: DoorId; anchor: Vec3; label: string };

interface SeatScreenPos {
  index: number;
  x: number;
  y: number;
  scale: number;
  visible: boolean;
}
interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

// Temporarily hide the floating circular person-icon occupant markers above seats — a proper occupant
// indicator is coming in a future task. The seat-projection infra + SeatMarker3D stay in place behind
// this flag so re-enabling it is a one-line change. Flip to true to restore the old badge.
const SHOW_OCCUPANT_MARKERS = false;

/**
 * One occupant marker: the shared generic silhouette with a crimson glow ring (brighter for your own
 * seat), fading/scaling in on join and out on leave — absolutely positioned at the seat's projected
 * 2D screen coordinate over the WebGL canvas.
 */
function SeatMarker3D({ pos, participant, isMe }: { pos: SeatScreenPos; participant: WatchRoomParticipantDto; isMe: boolean }) {
  return (
    <div
      className="pointer-events-none absolute z-20"
      style={{ left: pos.x, top: pos.y, transform: `translate(-50%, -50%) scale(${pos.scale.toFixed(3)})` }}
      title={`${participant.username}${isMe ? ' (you)' : ''}`}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={participant.userId}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.22 }}
          className={cn('rounded-full ring-2 ring-reel-red/70 shadow-glow-sm', isMe && 'ring-reel-red')}
        >
          <SeatSilhouette size="sm" />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * The desktop 3D cinema hall. Loads cinema-hall.glb into a WebGL scene (lazy three.js), overlays a
 * CSS3DRenderer that pins the real {@link children} (WatchRoomPlayer — YouTube iframe or direct
 * <video>) flush onto the screen mesh, and projects each occupied seat to a 2D crimson marker.
 *
 * Interaction: full free-look OrbitControls from wherever the camera is; clicking a seat or a door
 * pops a floating "Move" button that runs a fade-to-black → snap-camera → fade-in transition to that
 * seat's first-person view (or a door's destination view / the Leave flow). Chrome (footer/leave) is
 * regular DOM around the canvas. Mobile falls back to the static CinemaHall (see caller).
 */
export default function CinemaHall3D({
  maxSeats,
  participants,
  mySeatNumber,
  fullscreen = false,
  onLeave,
  children,
}: {
  maxSeats: number;
  participants: WatchRoomParticipantDto[];
  mySeatNumber: number | null;
  fullscreen?: boolean;
  onLeave?: () => void;
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const css3dMountRef = useRef<HTMLDivElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [fading, setFading] = useState(true); // starts black → fades in on entry ("walked in")
  const [videoHost, setVideoHost] = useState<HTMLDivElement | null>(null);
  const [seatPositions, setSeatPositions] = useState<SeatScreenPos[]>([]);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [movePos, setMovePos] = useState<ScreenPoint | null>(null);

  const filled = participants.length;

  // VIP section (V-row seats, reached via the Plane.001 ground→VIP door) is gated behind an active
  // Pro / Pro Plus subscription — same source of truth used to gate the store discount, AI limits, and
  // the Platinum Aura frame. This is the SINGLE client-side access-control point (the door). NOTE: this
  // is client-side only for now; if VIP ever grants something server-authoritative (exclusive content,
  // seat reservations), add a server-side check on the room/seat endpoints — flagged for a future task.
  const { data: subscription } = useSubscription();
  const hasVipAccess =
    !!subscription?.isActive &&
    (subscription.tier === SubscriptionTier.Pro || subscription.tier === SubscriptionTier.ProPlus);

  // The anchor the Move button tracks, read imperatively by project() so it re-follows the camera on
  // every orbit change without threading React state through the render loop.
  const selectedAnchorRef = useRef<Vec3 | null>(null);
  const viewsRef = useRef<{ entrance: CameraView; ground: CameraView; vip: CameraView; seats: Map<number, CameraView> } | null>(null);
  const sceneRef = useRef<{
    project: () => void;
    render: () => void;
    setSeatCapacity: (n: number) => void;
    snapTo: (view: CameraView, seated?: boolean) => void;
  } | null>(null);
  // Latest onLeave, so the once-built scene's exit-door handler always calls the current one.
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;

  // ---- build the three.js scene once (desktop only) ----
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      const container = containerRef.current;
      const webglMount = webglMountRef.current;
      const css3dMount = css3dMountRef.current;
      if (!container || !webglMount || !css3dMount) return;

      const THREE = await import('three');
      const { GLTFLoader, CSS3DObject, CSS3DRenderer, OrbitControls } = await import('three-stdlib');
      if (disposed) return;

      const width = container.clientWidth || 1;
      const height = container.clientHeight || 1;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 2000);
      camera.position.set(...VIEW_ENTRANCE.pos);
      camera.lookAt(new THREE.Vector3(...VIEW_ENTRANCE.target));

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.style.pointerEvents = 'none';
      webglMount.appendChild(renderer.domElement);

      const css3d = new CSS3DRenderer();
      css3d.setSize(width, height);
      css3d.domElement.style.position = 'absolute';
      css3d.domElement.style.inset = '0';
      css3d.domElement.style.pointerEvents = 'none';
      css3dMount.appendChild(css3d.domElement);

      // Lighting (see WARM_LIGHT_* notes): low cool ambient + gentle key + warm screen spill + warm
      // sconces up both side walls near the ceiling.
      scene.add(new THREE.AmbientLight(0xbfc8ff, 0.28));
      const key = new THREE.DirectionalLight(0xffffff, 0.45);
      key.position.set(-16, 34, 8);
      scene.add(key);
      const screenGlow = new THREE.PointLight(0xff7a55, 45, 120, 2);
      screenGlow.position.set(20, 13, 0);
      scene.add(screenGlow);
      for (const z of [WALL_LIGHT_Z, -WALL_LIGHT_Z]) {
        for (const x of WALL_LIGHT_X) {
          const wl = new THREE.PointLight(WARM_LIGHT_COLOR, WALL_LIGHT_INTENSITY, WALL_LIGHT_DISTANCE, 2);
          wl.position.set(x, WALL_LIGHT_Y, z);
          scene.add(wl);
        }
      }

      const gltf = await new Promise<{ scene: THREE_NS.Group }>((resolve, reject) => {
        new GLTFLoader().load(cinemaHallUrl, (g) => resolve(g as unknown as { scene: THREE_NS.Group }), undefined, reject);
      }).catch((e) => {
        console.error('[CinemaHall3D] failed to load model', e);
        return null;
      });
      if (disposed || !gltf) {
        if (!disposed) setFailed(true);
        return;
      }

      const root = gltf.scene;
      root.updateWorldMatrix(true, true);

      const seatIndexOf = (o: THREE_NS.Object3D): number => {
        let p: THREE_NS.Object3D | null = o;
        while (p) {
          const i = SEAT_NAMES.indexOf(p.name as (typeof SEAT_NAMES)[number]);
          if (i !== -1) return i;
          p = p.parent;
        }
        return -1;
      };

      const findByNames = (names: string[]) => {
        for (const n of names) {
          const o = root.getObjectByName(n);
          if (o) return o;
        }
        return null;
      };

      // The screen: capture its world box BEFORE hiding it, so the CSS3D plane matches exactly.
      const screenMesh = findByNames(SCREEN_MESH_NAMES);
      const screenCenter = new THREE.Vector3(23.6, 13.8, 0);
      const screenSize = new THREE.Vector3(0.2, 18.8, 34);
      if (screenMesh) {
        const box = new THREE.Box3().setFromObject(screenMesh);
        box.getCenter(screenCenter);
        box.getSize(screenSize);
        screenMesh.visible = false; // CSS3D video takes its place; avoids z-fighting.
      }

      // Materials (see the big comment on the previous revision): clone seat materials for independence,
      // glow only the red trim, tone the white ceiling/carpet, warm-tint the walls, and RESTORE the
      // green entrance/exit door marker's emissive.
      const hidden = new Set(HIDDEN_MESH_NAMES);
      const disposables: Array<{ dispose: () => void }> = [];
      const editedShell = new Set<string>();
      root.traverse((o) => {
        const mesh = o as THREE_NS.Mesh;
        let a: THREE_NS.Object3D | null = o;
        while (a) {
          if (hidden.has(a.name)) {
            o.visible = false;
            break;
          }
          a = a.parent;
        }
        if (!mesh.isMesh || !mesh.material) return;
        if (mesh.geometry) disposables.push(mesh.geometry);
        const src = mesh.material as THREE_NS.MeshStandardMaterial;
        const seatIdx = seatIndexOf(o);
        let vipDoor = false;
        let wallPanel = false;
        for (let p: THREE_NS.Object3D | null = o; p; p = p.parent) {
          if (VIP_DOOR_NAMES.has(p.name)) vipDoor = true;
          if (WALL_PANEL_NAMES.has(p.name)) wallPanel = true;
        }
        if (seatIdx !== -1) {
          const mat = src.clone();
          const isTrim = mat.name === MAT_SEAT_TRIM;
          if ('metalness' in mat) mat.metalness = mat.name === MAT_SEAT_BODY ? 0.15 : 0.35;
          // Mute the cushion's inherently-saturated red albedo so it doesn't read as a bright red panel
          // up close under the warm lights; the subtle red comes from the (low) capacity emissive.
          if (isTrim && mat.color) mat.color.setHex(SEAT_TRIM_BASE_COLOR);
          mat.needsUpdate = true;
          mesh.material = mat;
          disposables.push(mat);
          const ud = o.userData as { seatIndex?: number; seatTrim?: boolean };
          ud.seatIndex = seatIdx;
          ud.seatTrim = isTrim;
        } else if (vipDoor) {
          // Clone (QanBlack is shared) and give the door a crimson (reel-red) glow so it's findable
          // and on-brand.
          const mat = src.clone();
          if ('emissive' in mat) {
            mat.emissive.setHex(VIP_DOOR_EMISSIVE);
            mat.emissiveIntensity = VIP_DOOR_INTENSITY;
          }
          mat.needsUpdate = true;
          mesh.material = mat;
          disposables.push(mat);
        } else if (wallPanel) {
          // Decorative wall panel — clone the shared 'Walls' material and lift it out of near-black.
          const mat = src.clone();
          if (mat.color) mat.color.setHex(WALL_PANEL_COLOR);
          mat.needsUpdate = true;
          mesh.material = mat;
          disposables.push(mat);
        } else {
          if (!editedShell.has(src.uuid)) {
            editedShell.add(src.uuid);
            if (src.name === MAT_DOOR_MARKER && src.emissive) {
              // Restore the intentional green entrance/exit marker.
              src.emissive.setHex(DOOR_MARKER_EMISSIVE);
              src.emissiveIntensity = DOOR_MARKER_INTENSITY;
            }
            if (src.name === MAT_CARPET && src.color) {
              src.color.setHex(FLOOR_COLOR); // the native carpeted floor + tiers
            } else if (BRIGHT_SURFACE_NAMES.has(src.name) && src.color) {
              src.color.setHex(BRIGHT_SURFACE_COLOR); // ceiling
            }
            if (src.name === 'Walls' && src.color) {
              src.color.setHex(WALL_WARM_TINT);
            }
            src.needsUpdate = true;
          }
          disposables.push(src);
        }
      });

      // Seat parent objects (one per seat) for projection + seated-view computation.
      const seatObjects: Array<{ index: number; object: THREE_NS.Object3D }> = [];
      for (let i = 0; i < SEAT_NAMES.length; i++) {
        const obj = root.getObjectByName(SEAT_NAMES[i]);
        if (obj) seatObjects.push({ index: i, object: obj });
      }

      // Per-seat first-person camera views: eye just above/behind the headrest (the seat's -X, top),
      // looking toward the screen; the orbit target sits a fixed distance ahead along that line.
      const seatViews = new Map<number, CameraView>();
      const tmpBox = new THREE.Box3();
      for (const { index, object } of seatObjects) {
        tmpBox.setFromObject(object);
        const eye = new THREE.Vector3(tmpBox.min.x - 0.2, tmpBox.max.y + 0.6, (tmpBox.min.z + tmpBox.max.z) / 2);
        const dir = screenCenter.clone().sub(eye).normalize();
        const target = eye.clone().addScaledVector(dir, SEATED_LOOK_DISTANCE);
        seatViews.set(index, { pos: [eye.x, eye.y, eye.z], target: [target.x, target.y, target.z] });
      }
      viewsRef.current = { entrance: VIEW_ENTRANCE, ground: VIEW_GROUND, vip: VIEW_VIP, seats: seatViews };

      const applySeatCapacity = (capacity: number) => {
        root.traverse((o) => {
          const ud = o.userData as { seatIndex?: number; seatTrim?: boolean };
          if (ud.seatIndex == null || !ud.seatTrim) return;
          const mat = (o as THREE_NS.Mesh).material as THREE_NS.MeshStandardMaterial;
          if (!('emissive' in mat)) return;
          if (ud.seatIndex < capacity) {
            mat.color.setHex(SEAT_TRIM_BASE_COLOR); // muted maroon accent
            mat.emissive.setHex(SEAT_TRIM_EMISSIVE);
            mat.emissiveIntensity = SEAT_TRIM_EMISSIVE_INTENSITY;
          } else {
            mat.color.setHex(SEAT_TRIM_UNLIT_COLOR); // fade to grey so the seat reads "not in this room"
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
          mat.needsUpdate = true;
        });
      };

      scene.add(root);

      // (The manual VIP-balcony platform + ledge that used to live here were a workaround for the
      // hidden `Plane`. Now that the native carpeted floor renders, its tiers provide the VIP balcony
      // floor directly, so the workaround is removed.)

      // Invisible, raycast-only proxy boxes over each door — larger than the small door meshes so
      // they're easy to click. Tagged so a pick resolves to the door id.
      const makeDoorProxy = (id: DoorId, pos: Vec3, size: Vec3) => {
        const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
        const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
        const proxy = new THREE.Mesh(g, m);
        proxy.position.set(pos[0], pos[1], pos[2]);
        (proxy.userData as { door?: DoorId }).door = id;
        scene.add(proxy);
        disposables.push(g, m);
        return proxy;
      };
      const doorProxies = [
        makeDoorProxy('exit', DOOR_EXIT_POS, [3, 4, 2.5]),
        makeDoorProxy('vip', DOOR_VIP_POS, [2.5, 6, 4.5]),
        makeDoorProxy('ground', DOOR_GROUND_POS, [2.5, 6, 4.5]),
      ];
      const pickTargets: THREE_NS.Object3D[] = [...seatObjects.map((s) => s.object), ...doorProxies];

      // The green entrance/exit marker is the GLB's own native Material.001 mesh (its emissive is
      // restored above). We no longer add a constructed door-shape marker over it.

      // CSS3D video host — pinned onto the screen mesh (see previous revision's notes).
      const host = document.createElement('div');
      const HOST_PX_W = 800;
      const hostPxH = Math.round(HOST_PX_W * (screenSize.z > 0 ? screenSize.y / screenSize.z : 0.5625));
      host.style.width = `${HOST_PX_W}px`;
      host.style.height = `${hostPxH}px`;
      host.style.pointerEvents = 'auto';
      const videoObject = new CSS3DObject(host);
      videoObject.position.copy(screenCenter);
      videoObject.rotation.y = -Math.PI / 2;
      videoObject.scale.setScalar(screenSize.z / HOST_PX_W);
      scene.add(videoObject);

      const renderScene = () => {
        renderer.render(scene, camera);
        css3d.render(scene, camera);
      };

      // Project seats (occupant markers) + the currently-selected object's Move-button anchor to 2D.
      const proj = new THREE.Vector3();
      const projectPoint = (x: number, y: number, z: number, w: number, h: number): ScreenPoint => {
        proj.set(x, y, z).project(camera);
        return { x: (proj.x * 0.5 + 0.5) * w, y: (-proj.y * 0.5 + 0.5) * h, visible: proj.z < 1 };
      };
      const project = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const v = new THREE.Vector3();
        const camPos = camera.position;
        const positions: SeatScreenPos[] = seatObjects.map(({ index, object }) => {
          object.getWorldPosition(v);
          const dist = camPos.distanceTo(v);
          const p = projectPoint(v.x, v.y + MARKER_LIFT_Y, v.z, w, h);
          return { index, x: p.x, y: p.y, scale: Math.max(0.7, Math.min(1.5, 26 / dist)), visible: p.visible };
        });
        if (disposed) return;
        setSeatPositions(positions);
        const anchor = selectedAnchorRef.current;
        setMovePos(anchor ? projectPoint(anchor[0], anchor[1], anchor[2], w, h) : null);
      };

      // The orbit pivot for an establishing view: a point ORBIT_ANCHOR_DISTANCE ahead of the camera
      // along its look direction (keeps the camera anchored near its standing spot — see the constant).
      const orbitPivot = (view: CameraView) => {
        const pos = new THREE.Vector3(...view.pos);
        const dir = new THREE.Vector3(...view.target).sub(pos).normalize();
        return pos.addScaledVector(dir, ORBIT_ANCHOR_DISTANCE);
      };

      // Full 360° look-around orbit, but ANCHORED near the standing spot (small pivot + tight radius)
      // so it can never escape the room. Polar clamped just shy of the poles so the view can't flip
      // upside-down or roll. Damping OFF → render on 'change'.
      let projectRaf = 0;
      const controls = new OrbitControls(camera, container);
      controls.target.copy(orbitPivot(VIEW_ENTRANCE));
      controls.enablePan = false;
      controls.enableDamping = false;
      controls.minDistance = ORBIT_MIN_DISTANCE;
      controls.maxDistance = ORBIT_MAX_DISTANCE;
      // Keep the orbit camera in a natural "stand and look around the room" band — never near a pole.
      // Approaching straight-overhead / straight-under makes OrbitControls' turntable view visibly ROLL
      // (the horizon spins), which read as a broken, tilted "looking up from underneath" shot. All
      // three establishing views' natural polar (~0.36π–0.49π) sit comfortably inside this range.
      controls.minPolarAngle = Math.PI * 0.34;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.rotateSpeed = 0.5; // gentler so free-look isn't twitchy
      controls.update();
      const onControlsChange = () => {
        renderScene();
        if (!projectRaf)
          projectRaf = requestAnimationFrame(() => {
            projectRaf = 0;
            project();
          });
      };
      controls.addEventListener('change', onControlsChange);

      // Seated first-person look-around: when active, OrbitControls is DISABLED and dragging rotates
      // the camera in place about a FIXED eye position (true "turn your head", not orbit-around-target).
      // null while in an orbit-around-target establishing view (entrance / VIP / ground).
      let seated: { eye: THREE_NS.Vector3; yaw: number; pitch: number } | null = null;
      const applySeatedLook = () => {
        if (!seated) return;
        const { eye, yaw, pitch } = seated;
        const cp = Math.cos(pitch);
        camera.position.copy(eye);
        camera.lookAt(eye.x + cp * Math.sin(yaw), eye.y + Math.sin(pitch), eye.z + cp * Math.cos(yaw));
      };

      const snapTo = (view: CameraView, asSeated = false) => {
        if (asSeated) {
          // Fix the camera at the seat eye; seed yaw/pitch from the stored look direction so we enter
          // facing the screen. OrbitControls off → only the drag-look handlers rotate the camera.
          controls.enabled = false;
          const eye = new THREE.Vector3(...view.pos);
          const dir = new THREE.Vector3(...view.target).sub(eye).normalize();
          seated = {
            eye,
            yaw: Math.atan2(dir.x, dir.z),
            pitch: Math.max(-SEATED_PITCH_LIMIT, Math.min(SEATED_PITCH_LIMIT, Math.asin(dir.y))),
          };
          applySeatedLook();
        } else {
          seated = null;
          controls.enabled = true;
          // Reset to a FULLY canonical upright orientation before handing back to OrbitControls. The
          // seated first-person look drove the camera via lookAt, which can leave an arbitrary
          // quaternion (and, in edge cases, a non-(0,1,0) up); OrbitControls' spherical math assumes a
          // clean up-vector, so we hard-reset up + quaternion + do an explicit level lookAt so there is
          // never any residual roll/tilt to skew it. Applies to every seated→orbit transition path.
          camera.up.set(0, 1, 0);
          camera.position.set(...view.pos);
          camera.quaternion.set(0, 0, 0, 1);
          camera.lookAt(new THREE.Vector3(...view.target));
          // Orbit around a pivot anchored just ahead (on the same look ray → framing unchanged), NOT
          // the far screen, so full rotation stays inside the room.
          controls.target.copy(orbitPivot(view));
          controls.update();
        }
        renderScene();
        project();
      };

      // Click detection (distinct from an orbit drag): a pointerup that barely moved from pointerdown.
      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let downX = 0;
      let downY = 0;
      let downT = 0;
      // Ignore gestures that start/end on an overlaid button (Move / Overview / Leave). Those use React
      // synthetic events, whose stopPropagation does NOT stop these native listeners — so without this
      // guard, clicking "Move" would also raycast the empty space behind it and deselect.
      const onButton = (e: Event) => !!(e.target as HTMLElement).closest?.('button');
      let lastX = 0;
      let lastY = 0;
      let dragging = false;
      const onPointerDown = (e: PointerEvent) => {
        if (onButton(e)) return;
        downX = e.clientX;
        downY = e.clientY;
        downT = performance.now();
        lastX = e.clientX;
        lastY = e.clientY;
        dragging = true;
        // While seated, capture the pointer so a fast look-drag keeps tracking even off the canvas.
        if (seated) container.setPointerCapture?.(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging || !seated) return; // orbit mode is handled by OrbitControls itself
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        seated.yaw -= dx * SEATED_LOOK_SENSITIVITY; // full 360° — no yaw clamp
        seated.pitch = Math.max(-SEATED_PITCH_LIMIT, Math.min(SEATED_PITCH_LIMIT, seated.pitch - dy * SEATED_LOOK_SENSITIVITY));
        applySeatedLook();
        renderScene();
        if (!projectRaf)
          projectRaf = requestAnimationFrame(() => {
            projectRaf = 0;
            project();
          });
      };
      const onPointerUp = (e: PointerEvent) => {
        dragging = false;
        if (container.hasPointerCapture?.(e.pointerId)) container.releasePointerCapture(e.pointerId);
        if (onButton(e)) return;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6 || performance.now() - downT > 500) return;
        const rect = container.getBoundingClientRect();
        ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(pickTargets, true);
        for (const hit of hits) {
          let p: THREE_NS.Object3D | null = hit.object;
          while (p) {
            const door = (p.userData as { door?: DoorId }).door;
            const seatIdx = (p.userData as { seatIndex?: number }).seatIndex;
            if (door) {
              const anchor: Vec3 =
                door === 'exit' ? [DOOR_EXIT_POS[0], DOOR_EXIT_POS[1] + 1, DOOR_EXIT_POS[2]]
                : door === 'vip' ? [DOOR_VIP_POS[0], DOOR_VIP_POS[1] + 2, DOOR_VIP_POS[2]]
                : [DOOR_GROUND_POS[0], DOOR_GROUND_POS[1] + 2, DOOR_GROUND_POS[2]];
              const label = door === 'exit' ? 'Leave the cinema' : door === 'vip' ? 'Go to VIP seats' : 'Go to ground floor';
              pick({ kind: 'door', id: door, anchor, label });
              return;
            }
            if (seatIdx != null) {
              const wp = new THREE.Vector3();
              (root.getObjectByName(SEAT_NAMES[seatIdx]) as THREE_NS.Object3D).getWorldPosition(wp);
              pick({ kind: 'seat', id: seatIdx, anchor: [wp.x, wp.y + 3.2, wp.z], label: `Sit in seat ${SEAT_NAMES[seatIdx]}` });
              return;
            }
            p = p.parent;
          }
        }
        pick(null); // clicked empty space → dismiss
      };
      // React setters + immediate re-projection so the Move button appears at the picked object at once.
      const pick = (sel: Selection | null) => {
        selectedAnchorRef.current = sel ? sel.anchor : null;
        setSelected(sel);
        project();
      };
      container.addEventListener('pointerdown', onPointerDown);
      container.addEventListener('pointermove', onPointerMove);
      container.addEventListener('pointerup', onPointerUp);

      // Video swallows its own pointer/scroll so dragging the player neither orbits nor deselects.
      const swallow = (e: Event) => e.stopPropagation();
      host.addEventListener('pointerdown', swallow);
      host.addEventListener('pointerup', swallow);
      host.addEventListener('wheel', swallow);

      const resize = () => {
        const w = container.clientWidth || 1;
        const h = container.clientHeight || 1;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        css3d.setSize(w, h);
        renderScene();
        project();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(container);

      sceneRef.current = { project, render: renderScene, setSeatCapacity: applySeatCapacity, snapTo };

      applySeatCapacity(maxSeats);
      renderScene();
      project();
      setVideoHost(host);
      setLoading(false);
      // Fade in from the black overlay once we're ready ("eyes opening" on entry).
      requestAnimationFrame(() => !disposed && setFading(false));

      cleanup = () => {
        ro.disconnect();
        if (projectRaf) cancelAnimationFrame(projectRaf);
        controls.removeEventListener('change', onControlsChange);
        controls.dispose();
        container.removeEventListener('pointerdown', onPointerDown);
        container.removeEventListener('pointermove', onPointerMove);
        container.removeEventListener('pointerup', onPointerUp);
        host.removeEventListener('pointerdown', swallow);
        host.removeEventListener('pointerup', swallow);
        host.removeEventListener('wheel', swallow);
        scene.remove(videoObject);
        renderer.dispose();
        for (const d of disposables) {
          try {
            d.dispose();
          } catch {
            /* already gone */
          }
        }
        renderer.domElement.remove();
        css3d.domElement.remove();
        host.remove();
        sceneRef.current = null;
        viewsRef.current = null;
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-light seats when the room capacity changes.
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    s.setSeatCapacity(maxSeats);
    s.render();
    s.project();
  }, [maxSeats, loading]);

  const seatPosByIndex = useMemo(() => new Map(seatPositions.map((p) => [p.index, p])), [seatPositions]);
  const viewerLabel = filled === 1 ? '1 person is watching' : `${filled} people are watching`;

  // Run a fade-to-black, perform `action` while black, then fade back in.
  const runTransition = (action: () => void, keepBlack = false) => {
    setSelected(null);
    selectedAnchorRef.current = null;
    setMovePos(null);
    setFading(true);
    window.setTimeout(() => {
      action();
      if (!keepBlack) window.setTimeout(() => setFading(false), 30);
    }, FADE_MS);
  };

  const onMove = () => {
    const sel = selected;
    const views = viewsRef.current;
    if (!sel || !views) return;
    if (sel.kind === 'door' && sel.id === 'exit') {
      // Fade to black, then leave (component unmounts → stays black through navigation).
      runTransition(() => onLeaveRef.current?.(), true);
      return;
    }
    // Gate the whole VIP section behind an active Pro / Pro Plus subscription. This covers BOTH the
    // ground→VIP door AND direct clicks on any V-row seat (V1–V5) — otherwise a free user could bypass
    // the door by clicking a V-row seat directly. Free tier gets an informative toast (pointing at
    // Pricing) and the camera stays put — no transition.
    const isVipTarget =
      (sel.kind === 'door' && sel.id === 'vip') ||
      (sel.kind === 'seat' && SEAT_NAMES[sel.id]?.startsWith('V'));
    if (isVipTarget && !hasVipAccess) {
      toast.info('VIP access requires an active Pro subscription. Upgrade on the Pricing page to unlock it.');
      setSelected(null);
      selectedAnchorRef.current = null;
      setMovePos(null);
      return;
    }
    const view =
      sel.kind === 'seat' ? views.seats.get(sel.id)
      : sel.id === 'vip' ? views.vip
      : views.ground;
    // Seats enter first-person look-around (fixed position); door destinations stay orbit views.
    if (view) runTransition(() => sceneRef.current?.snapTo(view, sel.kind === 'seat'));
  };

  const backToOverview = () => runTransition(() => sceneRef.current?.snapTo(VIEW_ENTRANCE));

  return (
    <div className={cn('w-full', fullscreen && 'flex h-full min-h-0 flex-1 flex-col')}>
      <div
        ref={containerRef}
        className={cn(
          'relative w-full overflow-hidden rounded-2xl border border-white/10 bg-black',
          fullscreen ? 'min-h-0 flex-1' : 'aspect-[4/3]',
        )}
      >
        {/* WebGL canvas (hall). */}
        <div ref={webglMountRef} className="absolute inset-0 z-0" />
        {/* CSS3D layer (video pinned to the screen mesh). */}
        <div ref={css3dMountRef} className="absolute inset-0 z-10" />

        {/* The real player, portalled into the 3D-positioned CSS3D host. */}
        {videoHost && createPortal(<div className="h-full w-full">{children}</div>, videoHost)}

        {/* Occupant markers, projected to 2D over the canvas. Hidden for now (SHOW_OCCUPANT_MARKERS). */}
        {SHOW_OCCUPANT_MARKERS &&
          !failed &&
          participants.map((p) => {
            const pos = seatPosByIndex.get(p.seatNumber);
            if (!pos || !pos.visible) return null;
            return <SeatMarker3D key={p.userId} pos={pos} participant={p} isMe={mySeatNumber === p.seatNumber} />;
          })}

        {/* Floating "Move" button anchored to the selected seat/door. */}
        {selected && movePos && movePos.visible && (
          <button
            type="button"
            onClick={onMove}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            className="absolute z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1.5 whitespace-nowrap rounded-full bg-reel-red px-3 py-1.5 text-xs font-semibold text-white shadow-glow ring-1 ring-white/20 transition-colors hover:bg-reel-red/90"
            style={{ left: movePos.x, top: movePos.y - 10 }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
            {selected.label}
          </button>
        )}

        {/* Persistent "Back to overview" control so a seated viewer is never stuck. */}
        {!loading && !failed && (
          <button
            type="button"
            onClick={backToOverview}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-[11px] font-semibold text-white/80 backdrop-blur-sm transition-colors hover:border-white/30 hover:text-white"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12l9-9 9 9M5 10v10h14V10" />
            </svg>
            Overview
          </button>
        )}

        {/* Fade-to-black overlay ("eyes closing/opening") for camera transitions + the entry fade-in. */}
        <div
          className="pointer-events-none absolute inset-0 z-40 bg-black"
          style={{ opacity: fading ? 1 : 0, transition: `opacity ${FADE_MS}ms ease`, pointerEvents: fading ? 'auto' : 'none' }}
        />

        {/* Loading / error state (above the fade so it reads during load). */}
        {loading && !failed && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-noir-100">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-reel-red" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-white/40">Entering the cinema…</span>
          </div>
        )}
        {failed && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-noir-100 px-6 text-center">
            <span className="font-mono text-[11px] uppercase tracking-widest text-white/40">Couldn’t load the 3D cinema.</span>
          </div>
        )}
      </div>

      {/* FOOTER STRIP — live count only. Leaving is handled inside the 3D hall by clicking the green
          entrance/exit door (green marker → Move → Leave flow), so no redundant standalone button. */}
      <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-noir-100/60 px-3 py-2 sm:px-4">
        <div className="flex flex-1 items-center gap-1.5 text-sm font-medium text-white/85">
          <span className="h-1.5 w-1.5 rounded-full bg-reel-red shadow-glow-sm" />
          {viewerLabel}
          <span className="ml-1 font-mono text-[11px] text-white/35">
            {filled} / {maxSeats}
          </span>
        </div>
      </div>
    </div>
  );
}

export { isNarrow };
