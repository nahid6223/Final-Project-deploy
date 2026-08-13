import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Center, useGLTF } from '@react-three/drei';
import { PMREMGenerator, Scene, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { RoomEnvironment as RoomEnvironmentImpl } from 'three-stdlib';

// three-stdlib ships RoomEnvironment without a usable construct signature in its
// types; it is a Scene subclass at runtime, so re-type it as one.
const RoomEnvironment = RoomEnvironmentImpl as unknown as new () => Scene;

const MODEL_URL = '/assets/models/robot-avatar.glb';

// Warm the cache as soon as this (lazy) chunk evaluates, so the model is ready
// by the time the Canvas mounts. drei enables the (bundled) meshopt decoder by
// default, which the .glb is compressed with — no external decoder fetch needed.
useGLTF.preload(MODEL_URL);

// Resting yaw = the model's true head-on (its face is at y=0), so the cursor tracking
// is centred on "facing the viewer". This MUST be 0 for symmetry: a non-zero offset
// (we previously used ~20°) makes the leftward extreme land near head-on — reading as
// "still facing forward" — while the right extreme turns clearly. Centre on 0 and the
// two directions mirror exactly.
const RESTING_ROTATION_Y = 0;

// Head-tracking limits — kept subtle so the robot still mostly faces the viewer.
const MAX_YAW = (20 * Math.PI) / 180; // ±20° horizontal, symmetric about head-on
const MAX_PITCH = (9 * Math.PI) / 180; // ±9° vertical (smaller, less exaggerated)
const ROT_SMOOTH = 5; // lerp rate — lower is smoother/lazier, higher snappier

/** Normalized cursor position, -1..1 on each axis (0,0 = screen centre). */
type Pointer = { x: number; y: number };

/**
 * The robot mesh. It gently turns to "look toward" the cursor (subtle yaw + pitch,
 * lerped so it glides rather than snaps) while otherwise resting facing the viewer.
 * Hovering additionally scales it up. Both are applied on the outer group wrapping
 * <Center> so rotation/scale pivot about the model's bounding-box centre.
 */
function RobotModel({ hovered, pointer }: { hovered: boolean; pointer: RefObject<Pointer> }) {
  const { scene } = useGLTF(MODEL_URL);
  const outer = useRef<Group>(null);

  // The GLB ships with metallicFactor=1 (a pygltflib export default), which turns
  // the painted light-blue albedo into a near-black mirror. The base-colour map is
  // clearly a diffuse texture, so dial metalness right down so the real colours
  // read; a little env reflection keeps the plastic from looking dead flat.
  useMemo(() => {
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as MeshStandardMaterial;
      if (mat && 'metalness' in mat) {
        mat.metalness = 0.15;
        mat.envMapIntensity = 1;
        mat.needsUpdate = true;
      }
    });
  }, [scene]);

  useFrame((_, delta) => {
    const g = outer.current;
    if (!g) return;
    const p = pointer.current ?? { x: 0, y: 0 };

    // Look toward the cursor: yaw from resting by ±MAX_YAW, pitch by ±MAX_PITCH.
    // p.x>0 (cursor right) → positive Y (turn right). For this model a positive X
    // rotation tilts the face DOWN, so cursor near the top (p.y<0) must map to a
    // negative X → use +p.y*MAX_PITCH: top → look up, bottom → look down.
    const targetY = RESTING_ROTATION_Y + p.x * MAX_YAW;
    const targetX = p.y * MAX_PITCH;
    const kr = Math.min(1, delta * ROT_SMOOTH);
    g.rotation.y += (targetY - g.rotation.y) * kr;
    g.rotation.x += (targetX - g.rotation.x) * kr;

    // Ease scale toward the hover target instead of snapping (independent of look).
    const target = hovered ? 1.1 : 1;
    g.scale.x += (target - g.scale.x) * Math.min(1, delta * 10);
    g.scale.y = g.scale.z = g.scale.x;
  });

  return (
    <group ref={outer} rotation={[0, RESTING_ROTATION_Y, 0]}>
      <Center>
        <primitive object={scene} />
      </Center>
    </group>
  );
}

/**
 * Builds an image-based-lighting environment from three's RoomEnvironment and
 * assigns it to scene.environment. Even at low metalness the PBR surface needs
 * something to reflect to look lit; RoomEnvironment is procedural, so there's no
 * HDR/CDN fetch (works fully offline).
 */
function EnvLighting() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    return () => {
      scene.environment = null;
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

interface RobotToggleProps {
  onClick: () => void;
  label: string;
}

/**
 * Drop-in replacement for the floating chat toggle button — a small 3D robot in
 * a transparent canvas, sitting in the same bottom-right spot. Clicking anywhere
 * on it fires `onClick` (the click bubbles from the <canvas> to the wrapping
 * button). Rendered lazily by ChatWidget so R3F/three never touch initial load.
 */
export default function RobotToggle({ onClick, label }: RobotToggleProps) {
  const [hovered, setHovered] = useState(false);
  // Cursor position (normalized -1..1), updated outside React so mousemove never
  // triggers a re-render. The Canvas's useFrame reads it each frame.
  const pointer = useRef<Pointer>({ x: 0, y: 0 });

  useEffect(() => {
    // Track the cursor across the whole page. rAF-coalesced: many mousemove events
    // collapse into at most one ref write per frame, so it's cheap even on low-end
    // devices (no layout thrash, no state updates).
    let frame = 0;
    let latest: MouseEvent | null = null;
    const flush = () => {
      frame = 0;
      if (!latest) return;
      pointer.current.x = (latest.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (latest.clientY / window.innerHeight) * 2 - 1;
    };
    const onMove = (e: MouseEvent) => {
      latest = e;
      if (!frame) frame = requestAnimationFrame(flush);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      aria-label={label}
      className="fixed bottom-5 right-4 z-[60] h-24 w-24 cursor-pointer rounded-full transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-reel-red/70 sm:bottom-6 sm:right-5 sm:h-32 sm:w-32 md:bottom-8 md:right-6 md:h-40 md:w-40"
      style={{ touchAction: 'manipulation' }}
    >
      <Canvas
        // Transparent so the robot floats over the page. Cap dpr at 2 so
        // high-density mobile screens don't render a needlessly large buffer.
        // camera z is pulled back (vs. the tight framing) so the model has
        // padding on all sides and never looks cut off inside the round button.
        gl={{ alpha: true, antialias: true }}
        dpr={[1, 2]}
        camera={{ position: [0, 0, 4.7], fov: 30 }}
        style={{ background: 'transparent', pointerEvents: 'none' }}
      >
        {/* Env map lifts the whole surface; the directional light adds a crisp
            key highlight, ambient softens the shadow side. */}
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 5]} intensity={1.6} />
        <Suspense fallback={null}>
          <EnvLighting />
          <RobotModel hovered={hovered} pointer={pointer} />
        </Suspense>
      </Canvas>
    </button>
  );
}
