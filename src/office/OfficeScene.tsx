import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export type RoomId = "content" | "media" | "social" | "customer" | "research" | "technology";
export type AreaId = RoomId | "ceo" | "lounge" | null;

export const departments = [
  { id: "research" as const, title: "Research & Intelligence", color: "#85aeb9", locked: false, position: [-6.6, 0, -5.15] as [number, number, number], side: "north" as const },
  { id: "content" as const, title: "Planner & Content", color: "#62d9bc", locked: false, position: [0, 0, -5.15] as [number, number, number], side: "north" as const },
  { id: "media" as const, title: "Production Studio", color: "#82a8ff", locked: false, position: [6.6, 0, -5.15] as [number, number, number], side: "north" as const },
  { id: "customer" as const, title: "Client Desk", color: "#c4a0f0", locked: false, position: [-6.6, 0, 5.15] as [number, number, number], side: "south" as const },
  { id: "technology" as const, title: "Quality Control", color: "#9a9db6", locked: false, position: [0, 0, 5.15] as [number, number, number], side: "south" as const },
  { id: "social" as const, title: "Channel Operator", color: "#f0b76f", locked: false, position: [6.6, 0, 5.15] as [number, number, number], side: "south" as const },
];

const ROOM_W = 6.05;
const ROOM_D = 4.1;
const WALL_H = 1.42;
const activeRobots: RoomId[] = ["research", "content", "media", "customer", "technology", "social"];

function Robot({ position, color, label, ceo = false, selected = false, onClick, walking = false, facing = 0, working = false }: { position: [number, number, number]; color: string; label: string; ceo?: boolean; selected?: boolean; onClick?: () => void; walking?: boolean; facing?: number; working?: boolean }) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (root.current) {
      root.current.position.y = position[1] + Math.sin(t * (walking ? 7 : 1.7) + position[0]) * (walking ? 0.07 : 0.035);
      if (walking) root.current.rotation.y = Math.sin(t * 0.19 + position[2]) * 0.16;
    }
    if (head.current) head.current.rotation.y = Math.sin(t * 0.55 + position[2]) * 0.1;
    if (leftArm.current) leftArm.current.rotation.z = 0.1 + Math.sin(t * (working ? 7 : 1.6) + position[0]) * (working ? 0.22 : 0.055);
    if (rightArm.current) rightArm.current.rotation.z = -0.1 - Math.sin(t * (working ? 7 : 1.6) + position[0] + 1) * (working ? 0.22 : 0.055);
  });
  const body = ceo ? "#f0eadc" : "#e8f1ed";
  return (
    <group ref={root} position={position} rotation={[0, facing, 0]} scale={ceo ? 1.42 : 1.12} onClick={(event) => { event.stopPropagation(); onClick?.(); }}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.29, 0.46, 20]} />
        <meshStandardMaterial color={body} roughness={0.34} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.18, 0.015]}>
        <boxGeometry args={[0.2, 0.14, 0.235]} />
        <meshStandardMaterial color="#14303a" metalness={0.48} roughness={0.2} />
      </mesh>
      <mesh position={[-0.055, 0.2, 0.139]}><sphereGeometry args={[0.023, 16, 12]} /><meshBasicMaterial color={color} /></mesh>
      <mesh position={[0.055, 0.2, 0.139]}><sphereGeometry args={[0.023, 16, 12]} /><meshBasicMaterial color={color} /></mesh>
      <mesh position={[0, 0.49, 0]} castShadow>
        <sphereGeometry args={[0.29, 24, 16]} />
        <meshStandardMaterial color={body} roughness={0.32} metalness={0.16} />
      </mesh>
      <group ref={head} position={[0, 0.49, 0]}>
        <mesh position={[0, -0.025, 0.247]}>
          <RoundedBox args={[0.34, 0.17, 0.055]} radius={0.07} smoothness={3} />
          <meshStandardMaterial color="#102832" metalness={0.5} roughness={0.18} />
        </mesh>
        <mesh position={[-0.075, -0.02, 0.279]}><sphereGeometry args={[0.026, 16, 12]} /><meshBasicMaterial color={color} /></mesh>
        <mesh position={[0.075, -0.02, 0.279]}><sphereGeometry args={[0.026, 16, 12]} /><meshBasicMaterial color={color} /></mesh>
        <mesh position={[0, 0.29, 0]}><cylinderGeometry args={[0.025, 0.035, 0.18, 12]} /><meshStandardMaterial color="#ccd8d2" metalness={0.32} /></mesh>
        <mesh position={[0, 0.39, 0]}><sphereGeometry args={[0.055, 20, 14]} /><meshBasicMaterial color={color} /></mesh>
      </group>
      <group ref={leftArm} position={[-0.29, 0.33, 0]}>
        <mesh position={[-0.02, -0.12, 0]} rotation={[0, 0, -0.16]}><capsuleGeometry args={[0.075, 0.2, 5, 10]} /><meshStandardMaterial color={body} roughness={0.36} metalness={0.14} /></mesh>
        <mesh position={[-0.04, -0.27, 0]}><sphereGeometry args={[0.075, 16, 12]} /><meshStandardMaterial color={body} /></mesh>
      </group>
      <group ref={rightArm} position={[0.29, 0.33, 0]}>
        <mesh position={[0.02, -0.12, 0]} rotation={[0, 0, 0.16]}><capsuleGeometry args={[0.075, 0.2, 5, 10]} /><meshStandardMaterial color={body} roughness={0.36} metalness={0.14} /></mesh>
        <mesh position={[0.04, -0.27, 0]}><sphereGeometry args={[0.075, 16, 12]} /><meshStandardMaterial color={body} /></mesh>
      </group>
      <mesh position={[-0.105, -0.11, 0]}><capsuleGeometry args={[0.09, 0.18, 5, 10]} /><meshStandardMaterial color="#b8c7c1" /></mesh>
      <mesh position={[0.105, -0.11, 0]}><capsuleGeometry args={[0.09, 0.18, 5, 10]} /><meshStandardMaterial color="#b8c7c1" /></mesh>
      {selected && <pointLight position={[0, 0.7, 0.5]} color={color} intensity={1.4} distance={2.8} />}
      <Html position={[0, 1.12, 0]} center distanceFactor={15} zIndexRange={[30, 0]}>
        <div className={`bot-label ${ceo ? "bot-ceo" : ""}`} style={{ "--bot-color": color } as React.CSSProperties}>
          <i />{label}
        </div>
      </Html>
    </group>
  );
}

function Desk({ position, color = "#c58d58", facing = 0 }: { position: [number, number, number]; color?: string; facing?: number }) {
  return (
    <group position={position} rotation={[0, facing, 0]}>
      <mesh position={[0, 0.64, 0]} castShadow><boxGeometry args={[1.62, 0.13, 0.82]} /><meshStandardMaterial color={color} roughness={0.6} /></mesh>
      {[-0.68, 0.68].flatMap((x) => [-0.29, 0.29].map((z) => <mesh key={`${x}-${z}`} position={[x, 0.31, z]} castShadow><boxGeometry args={[0.09, 0.62, 0.09]} /><meshStandardMaterial color="#65442e" /></mesh>))}
      <mesh position={[0.05, 1.02, -0.22]}><boxGeometry args={[0.56, 0.37, 0.045]} /><meshStandardMaterial color="#17272e" roughness={0.2} metalness={0.3} /></mesh>
      <mesh position={[0.05, 1.02, -0.191]}><planeGeometry args={[0.48, 0.29]} /><meshBasicMaterial color={color} /></mesh>
      <mesh position={[0.05, 0.82, -0.2]}><boxGeometry args={[0.11, 0.07, 0.1]} /><meshStandardMaterial color="#313b3d" /></mesh>
      <group position={[0, 0, 0.83]}>
        <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.06, 0.07, 0.7, 14]} /><meshStandardMaterial color="#59666a" metalness={0.35} /></mesh>
        <mesh position={[0, 0.72, 0.12]}><RoundedBox args={[0.43, 0.1, 0.43]} radius={0.05} smoothness={3}><meshStandardMaterial color="#39484a" /></RoundedBox></mesh>
        <mesh position={[0, 0.48, -0.18]}><boxGeometry args={[0.45, 0.1, 0.1]} /><meshStandardMaterial color="#39484a" /></mesh>
      </group>
    </group>
  );
}

function Room({ room, selected, onSelect, dispatched }: { room: (typeof departments)[number]; selected: boolean; onSelect: () => void; dispatched: boolean }) {
  const frontZ = room.side === "north" ? ROOM_D / 2 : -ROOM_D / 2;
  const backZ = -frontZ;
  const roomFloor = room.locked ? "#313e43" : "#263f45";
  return (
    <group position={room.position} onClick={(event) => { event.stopPropagation(); onSelect(); }}>
      <mesh position={[0, 0, 0]} receiveShadow><boxGeometry args={[ROOM_W, 0.16, ROOM_D]} /><meshStandardMaterial color={roomFloor} roughness={0.72} /></mesh>
      <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[ROOM_W - 0.2, ROOM_D - 0.2]} /><meshStandardMaterial color={room.locked ? "#222e33" : room.color} roughness={0.82} metalness={0.04} /></mesh>
      <mesh position={[0, WALL_H / 2, backZ]}><boxGeometry args={[ROOM_W, WALL_H, 0.16]} /><meshStandardMaterial color={room.locked ? "#607078" : room.color} roughness={0.72} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * ROOM_W / 2, WALL_H / 2, 0]}><boxGeometry args={[0.16, WALL_H, ROOM_D]} /><meshStandardMaterial color={room.locked ? "#607078" : room.color} roughness={0.72} /></mesh>)}
      {!room.locked && <>
        <Desk position={[-0.45, 0.09, room.side === "north" ? -0.55 : 0.45]} color={room.color} facing={room.side === "north" ? 0 : Math.PI} />
        {!dispatched && <Robot position={[-0.45, 0.15, room.side === "north" ? 0.28 : -0.38]} facing={room.side === "north" ? Math.PI : 0} working color={room.color} label={room.title} selected={selected} onClick={onSelect} />}
      </>}
      <mesh position={[0, 0.13, frontZ + (room.side === "north" ? 0.12 : -0.12)]}><boxGeometry args={[1.44, 0.035, 0.4]} /><meshBasicMaterial color={room.color} /></mesh>
      <Html position={[0, 2.1, 0]} center distanceFactor={17} zIndexRange={[20, 0]}>
        <div className={`room-tag ${selected ? "room-tag-selected" : ""} ${room.locked ? "room-tag-locked" : ""}`} style={{ "--accent": room.color } as React.CSSProperties}><i />{room.title}{room.locked && <small>LOCKED</small>}</div>
      </Html>
    </group>
  );
}

function BilliardsTable() {
  return (
    <group position={[0.2, 0.14, 1.5]}>
      <mesh position={[0, 0.65, 0]} castShadow><boxGeometry args={[2.35, 0.2, 1.3]} /><meshStandardMaterial color="#7d5233" roughness={0.56} /></mesh>
      <mesh position={[0, 0.77, 0]}><boxGeometry args={[2.15, 0.08, 1.1]} /><meshStandardMaterial color="#19735f" roughness={0.72} /></mesh>
      {[-0.92, 0.92].flatMap((x) => [-0.44, 0.44].map((z) => <mesh key={`${x}-${z}`} position={[x, 0.31, z]}><cylinderGeometry args={[0.08, 0.1, 0.6, 12]} /><meshStandardMaterial color="#68442c" /></mesh>))}
      {[-0.72, -0.36, 0, 0.36, 0.72].map((x, i) => <mesh key={x} position={[x, 0.84, i % 2 ? 0.1 : -0.08]}><sphereGeometry args={[0.072, 16, 12]} /><meshStandardMaterial color={["#fff0ce", "#d66e43", "#dbb74f", "#385ba4", "#f4e7c6"][i]} roughness={0.35} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 1.12, 0.78, 0]}><torusGeometry args={[0.12, 0.04, 10, 18]} /><meshStandardMaterial color="#101d20" /></mesh>)}
    </group>
  );
}

function Lounge({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
  const w = 5.4; const d = 7.15; const h = 1.42; const opening = 1.45; const side = (d - opening) / 2;
  return (
    <group position={[13.25, 0, 0]} onClick={(event) => { event.stopPropagation(); onSelect(); }}>
      <mesh><boxGeometry args={[w, 0.16, d]} /><meshStandardMaterial color="#33473d" /></mesh>
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[w - 0.2, d - 0.2]} /><meshStandardMaterial color="#477b5c" /></mesh>
      <mesh position={[w / 2, h / 2, 0]}><boxGeometry args={[0.16, h, d]} /><meshStandardMaterial color="#c69d64" /></mesh>
      <mesh position={[0, h / 2, -d / 2]}><boxGeometry args={[w, h, 0.16]} /><meshStandardMaterial color="#c69d64" /></mesh>
      <mesh position={[0, h / 2, d / 2]}><boxGeometry args={[w, h, 0.16]} /><meshStandardMaterial color="#c69d64" /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[-w / 2, h / 2, s * (opening / 2 + side / 2)]}><boxGeometry args={[0.16, h, side]} /><meshStandardMaterial color="#c69d64" /></mesh>)}
      <BilliardsTable />
      <group position={[1.65, 0, -2.25]}>
        <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.045, 0.05, 2.8, 14]} /><meshStandardMaterial color="#77868a" metalness={0.45} /></mesh>
        <mesh position={[0, 0.74, 0]}><cylinderGeometry args={[0.32, 0.36, 0.95, 20]} /><meshStandardMaterial color="#c95648" roughness={0.6} /></mesh>
        <mesh position={[0, 1.25, 0]}><torusGeometry args={[0.34, 0.035, 10, 22]} /><meshStandardMaterial color="#dab779" metalness={0.35} /></mesh>
      </group>
      <group position={[-1.5, 0, -2.3]}>
        <mesh position={[0, 0.68, 0]}><boxGeometry args={[1.8, 0.2, 0.75]} /><meshStandardMaterial color="#d5bd9a" /></mesh>
        <mesh position={[-0.78, 1.05, 0]}><boxGeometry args={[0.22, 0.85, 0.78]} /><meshStandardMaterial color="#d5bd9a" /></mesh>
      </group>
      <Html position={[0, 2, 0]} center distanceFactor={17} zIndexRange={[20, 0]}><div className={`room-tag ${selected ? "room-tag-selected" : ""}`} style={{ "--accent": "#d7b575" } as React.CSSProperties}><i />Sảnh giải trí</div></Html>
    </group>
  );
}

function HallCourier({ index, color, destination = "ceo", onComplete }: { index: number; color: string; destination?: AreaId; onComplete: () => void }) {
  const root = useRef<THREE.Group>(null);
  const startedAt = useRef(0);
  const route = useMemo(() => {
    const room = departments.find((item) => item.id === activeRobots[index])!;
    const north = room.side === "north";
    const doorZ = north ? -3.1 : 3.1;
    const laneZ = north ? -2.35 : 2.35;
    const points = [
      new THREE.Vector3(room.position[0] - 0.45, 0.16, north ? -4.87 : 4.77),
      new THREE.Vector3(room.position[0] - 0.45, 0.16, doorZ),
      new THREE.Vector3(room.position[0], 0.16, laneZ),
    ];
    if (destination === "ceo") {
      points.push(new THREE.Vector3(-3.25, 0.16, laneZ), new THREE.Vector3(-3.25, 0.16, 0), new THREE.Vector3(-2.05, 0.16, 0));
    } else if (destination === "lounge") {
      points.push(new THREE.Vector3(8.45, 0.16, laneZ), new THREE.Vector3(10.6, 0.16, 0));
    } else {
      const targetRoom = departments.find((item) => item.id === destination)!;
      const targetNorth = targetRoom.side === "north";
      const targetLane = targetNorth ? -2.35 : 2.35;
      if (north !== targetNorth) points.push(new THREE.Vector3(3.35, 0.16, laneZ), new THREE.Vector3(3.35, 0.16, 0), new THREE.Vector3(3.35, 0.16, targetLane));
      points.push(new THREE.Vector3(targetRoom.position[0], 0.16, targetLane), new THREE.Vector3(targetRoom.position[0] - 0.45, 0.16, targetNorth ? -3.1 : 3.1), new THREE.Vector3(targetRoom.position[0] - 0.45, 0.16, targetNorth ? -4.87 : 4.77));
    }
    return new THREE.CatmullRomCurve3(points, false, "centripetal");
  }, [destination, index]);
  useFrame(({ clock }) => {
    if (!root.current) return;
    if (!startedAt.current) startedAt.current = clock.getElapsedTime();
    const elapsed = clock.getElapsedTime() - startedAt.current;
    const journey = Math.max(5.5, route.getLength() / 2.5);
    const turnaround = 1.5;
    if (elapsed >= journey * 2 + turnaround) { onComplete(); startedAt.current = clock.getElapsedTime(); return; }
    const returning = elapsed > journey + turnaround;
    const t = returning ? Math.max(0, 1 - (elapsed - journey - turnaround) / journey) : Math.min(1, elapsed / journey);
    const point = route.getPoint(t);
    const tangent = route.getTangent(t).multiplyScalar(returning ? -1 : 1);
    root.current.position.set(point.x, point.y + Math.abs(Math.sin(clock.getElapsedTime() * 8)) * 0.09, point.z);
    root.current.rotation.y = Math.atan2(tangent.x, tangent.z);
  });
  return <group ref={root}><Robot position={[0, 0, 0]} color={color} label="" walking /></group>;
}

function Hub({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
  const core = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const aura = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (core.current) { core.current.rotation.y = t * 0.22; core.current.rotation.x = Math.sin(t * 0.18) * 0.08; }
    if (rings.current) { rings.current.rotation.y = -t * 0.13; rings.current.rotation.x = Math.sin(t * 0.2) * 0.12; }
    if (aura.current) aura.current.scale.setScalar(1.62 + Math.sin(t * 1.05) * 0.045);
  });
  return <group onClick={(event) => { event.stopPropagation(); onSelect(); }}>
    <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[1.82, 1.82, 0.22, 56]} /><meshStandardMaterial color="#224b59" roughness={0.58} metalness={0.18} /></mesh>
    <mesh position={[0, 0.29, 0]}><torusGeometry args={[1.52, 0.045, 12, 56]} /><meshBasicMaterial color="#69e3cc" /></mesh>
    <group position={[0, 1.2, 0]}>
      <mesh ref={aura} scale={1.62}><sphereGeometry args={[0.76, 40, 32]} /><meshBasicMaterial color="#32d8e8" transparent opacity={0.075} depthWrite={false} /></mesh>
      <group ref={core}>
        <mesh castShadow><icosahedronGeometry args={[0.76, 4]} /><meshPhysicalMaterial color="#4ac6d1" emissive="#087995" emissiveIntensity={0.9} metalness={0.72} roughness={0.16} clearcoat={1} clearcoatRoughness={0.08} /></mesh>
        <mesh rotation={[0.32, 0.4, 0]} scale={0.78}><icosahedronGeometry args={[0.76, 2]} /><meshBasicMaterial color="#c8fff5" wireframe transparent opacity={0.34} /></mesh>
        <mesh rotation={[0.8, 0.15, 0.4]}><sphereGeometry args={[0.76, 32, 22]} /><meshBasicMaterial color="#60e4ec" wireframe transparent opacity={0.1} /></mesh>
        <mesh><sphereGeometry args={[0.25, 32, 24]} /><meshBasicMaterial color="#eaffff" /></mesh>
        <pointLight color="#4deaff" intensity={2.8} distance={3.8} />
      </group>
      <group ref={rings}>
        <mesh rotation={[Math.PI / 2.7, 0, 0]}><torusGeometry args={[1.03, 0.018, 8, 100]} /><meshBasicMaterial color="#5de2e4" /></mesh>
        <mesh rotation={[0, Math.PI / 2.5, Math.PI / 2]}><torusGeometry args={[1.2, 0.012, 8, 100]} /><meshBasicMaterial color="#84bfff" transparent opacity={0.8} /></mesh>
        <mesh rotation={[Math.PI / 2, 0.3, 0]}><torusGeometry args={[0.88, 0.01, 8, 100]} /><meshBasicMaterial color="#ffe095" /></mesh>
        <mesh rotation={[0.45, 0.2, 0.8]}><torusGeometry args={[1.38, 0.009, 8, 100]} /><meshBasicMaterial color="#64aaff" transparent opacity={0.62} /></mesh>
        {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 1.2, Math.sin(a * 1.5) * 0.42, Math.sin(a) * 1.2]}><sphereGeometry args={[0.045, 12, 10]} /><meshBasicMaterial color={i % 2 ? "#b1fff2" : "#ffd88e"} /></mesh>; })}
      </group>
    </group>
    {selected && <pointLight position={[0, 1.2, 0]} color="#55e4ed" intensity={3.5} distance={5} />}
    <Html position={[0, 2.65, -0.1]} center distanceFactor={16} zIndexRange={[25, 0]}><div className="ceo-sign">BOSS · AI CORE <span>TRUNG TÂM ĐIỀU PHỐI</span></div></Html>
  </group>;
}


function GalaxyBackdrop() {
  const stars = useMemo(() => {
    const points = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      const radius = 48 + Math.random() * 105;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 95;
      points[i * 3] = Math.cos(theta) * radius;
      points[i * 3 + 1] = y;
      points[i * 3 + 2] = Math.sin(theta) * radius;
    }
    return points;
  }, []);
  const dust = useMemo(() => {
    const points = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) {
      const radius = 36 + Math.random() * 75;
      const theta = Math.random() * Math.PI * 2;
      points[i * 3] = Math.cos(theta) * radius;
      points[i * 3 + 1] = (Math.random() - 0.5) * 32;
      points[i * 3 + 2] = Math.sin(theta) * radius;
    }
    return points;
  }, []);
  const drift = useRef<THREE.Group>(null);
  useFrame((_, delta) => { if (drift.current) drift.current.rotation.y += delta * 0.0018; });
  return <group ref={drift}>
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
      <pointsMaterial color="#d7f1ff" size={0.24} sizeAttenuation transparent opacity={0.92} depthWrite={false} />
    </points>
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[dust, 3]} /></bufferGeometry>
      <pointsMaterial color="#78b8ce" size={0.48} sizeAttenuation transparent opacity={0.24} depthWrite={false} />
    </points>
    <mesh position={[-58, 16, -74]} rotation={[0.25, 0.5, -0.18]} scale={[34, 18, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#315b9b" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[66, -13, -62]} rotation={[-0.2, -0.65, 0.22]} scale={[28, 15, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#713b88" transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[75, 24, 38]} rotation={[0.35, 0.8, 0.1]} scale={[30, 16, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#287b85" transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  </group>;
}

function SpaceDebris() {
  const debris = useRef<THREE.Group>(null);
  const rocks = useMemo(() => Array.from({ length: 13 }, (_, i) => ({
    position: [Math.cos(i * 2.4) * (34 + (i % 4) * 7), ((i * 13) % 23) - 11, Math.sin(i * 2.4) * (32 + (i % 5) * 6)] as [number, number, number],
    scale: 0.25 + (i % 4) * 0.13,
    spin: 0.12 + (i % 3) * 0.08
  })), []);
  useFrame((_, delta) => {
    if (!debris.current) return;
    debris.current.children.forEach((rock, i) => {
      rock.rotation.x += delta * rocks[i].spin;
      rock.rotation.y += delta * rocks[i].spin * 0.7;
    });
  });
  return <group ref={debris}>{rocks.map((rock, i) => <mesh key={i} position={rock.position} scale={rock.scale}>
    <dodecahedronGeometry args={[1, 1]} />
    <meshStandardMaterial color="#52616b" roughness={0.94} metalness={0.12} />
  </mesh>)}</group>;
}

function ShipCabin() {
  const pulse = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (pulse.current) (pulse.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.sin(clock.elapsedTime * 1.2) * 0.12; });
  return <group>
    {/* Reinforced spacecraft hull surrounding the office deck */}
    <mesh position={[0, -0.62, 0]} receiveShadow>
      <boxGeometry args={[34.8, 0.72, 22.8]} />
      <meshStandardMaterial color="#172d3b" metalness={0.82} roughness={0.3} />
    </mesh>
    <mesh position={[0, -0.22, 0]}>
      <boxGeometry args={[33.5, 0.12, 21.5]} />
      <meshStandardMaterial color="#284b5a" metalness={0.68} roughness={0.32} />
    </mesh>
    {[-1, 1].map((side) => <group key={side} position={[side * 16.25, 1.48, 0]}>
      <mesh><boxGeometry args={[0.62, 3.35, 21.4]} /><meshStandardMaterial color="#203b4a" metalness={0.78} roughness={0.28} /></mesh>
      <mesh position={[-side * 0.33, 0.15, 0]}><boxGeometry args={[0.06, 1.8, 15.8]} /><meshPhysicalMaterial color="#245d78" emissive="#123c5b" emissiveIntensity={0.45} roughness={0.12} metalness={0.25} transmission={0.28} transparent opacity={0.72} /></mesh>
      <mesh position={[-side * 0.37, 1.35, 0]}><boxGeometry args={[0.12, 0.1, 20.5]} /><meshStandardMaterial color="#70d9d2" emissive="#36a9aa" emissiveIntensity={0.8} /></mesh>
      {[-8.5, -4.3, 0, 4.3, 8.5].map((z) => <mesh key={z} position={[-side * 0.4, 0.15, z]}><boxGeometry args={[0.14, 2.05, 0.13]} /><meshStandardMaterial color="#527f91" metalness={0.8} /></mesh>)}
    </group>)}
    {[-1, 1].map((side) => <group key={side} position={[0, 1.45, side * 10.55]}>
      <mesh><boxGeometry args={[32.5, 3.3, 0.55]} /><meshStandardMaterial color="#203b4a" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0, 0.1, -side * 0.3]}><boxGeometry args={[24, 1.85, 0.06]} /><meshPhysicalMaterial color="#235b73" emissive="#0c344e" emissiveIntensity={0.5} transmission={0.32} transparent opacity={0.68} roughness={0.12} /></mesh>
      <mesh position={[0, 1.28, -side * 0.36]}><boxGeometry args={[31.5, 0.11, 0.12]} /><meshStandardMaterial color="#68d9cf" emissive="#319d9b" emissiveIntensity={0.7} /></mesh>
    </group>)}
    {/* Overhead structural ribs and luminous navigation rails */}
    {[-1, 1].map((side) => <mesh key={side} position={[side * 15.9, 3.15, 0]} rotation={[0, 0, side * -0.16]}>
      <boxGeometry args={[0.32, 0.24, 21.5]} /><meshStandardMaterial color="#557789" metalness={0.8} roughness={0.25} />
    </mesh>)}
    <mesh ref={pulse} position={[0, 3.18, 0]}>
      <boxGeometry args={[28.5, 0.08, 0.08]} />
      <meshStandardMaterial color="#73e4d2" emissive="#45c9c0" emissiveIntensity={0.5} />
    </mesh>
    <mesh position={[0, 0.13, -10.9]}><boxGeometry args={[33, 0.18, 0.28]} /><meshStandardMaterial color="#83a9b5" metalness={0.78} /></mesh>
    <mesh position={[0, 0.13, 10.9]}><boxGeometry args={[33, 0.18, 0.28]} /><meshStandardMaterial color="#83a9b5" metalness={0.78} /></mesh>
    <Html position={[0, 3.55, -10.35]} center distanceFactor={22} zIndexRange={[15, 0]}>
      <div style={{ color: "#8ce8df", fontSize: "10px", letterSpacing: "5px", fontWeight: 800, textShadow: "0 0 14px #3ccfc0" }}>AVP · DEEP SPACE OPERATIONS</div>
    </Html>
  </group>;
}

function Scene({ selected, onSelect, onBackground, dispatch, onDispatchComplete }: { selected: AreaId; onSelect: (id: AreaId) => void; onBackground: () => void; dispatch?: { from: RoomId; to: AreaId; key: number } | null; onDispatchComplete: () => void }) {
  return <Canvas
    shadows
    dpr={[0.9, 1.35]}
    camera={{ position: [20, 21, 23], fov: 38, near: 0.1, far: 100 }}
    gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
    onPointerMissed={onBackground}
  >
    <color attach="background" args={["#020812"]} />
    <fog attach="fog" args={["#071522", 78, 145]} />
    <GalaxyBackdrop />
    <SpaceDebris />
    <ambientLight intensity={1.45} />
    <hemisphereLight args={["#d3f5ff", "#1b2930", 1.1]} />
    <directionalLight position={[10, 19, 10]} intensity={2.45} castShadow shadow-mapSize={[1024, 1024]} />
    <pointLight position={[0, 6, 0]} intensity={18} distance={19} color="#52d8e4" />
    <ShipCabin />
    <mesh position={[0, -0.25, 0]} receiveShadow><boxGeometry args={[31, 0.4, 19.2]} /><meshStandardMaterial color="#123447" roughness={0.78} /></mesh>
    <mesh position={[0, -0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[29.8, 18]} /><meshStandardMaterial color="#15516c" roughness={0.72} /></mesh>
    <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[24.2, 3.05]} /><meshStandardMaterial color="#248cb2" roughness={0.64} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[0, 0.018, s * 1.42]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[23.8, 0.045]} /><meshBasicMaterial color="#68e7db" /></mesh>)}
    {departments.map((room) => <Room key={room.id} room={room} selected={selected === room.id} dispatched={dispatch?.from === room.id} onSelect={() => onSelect(room.id)} />)}
    {dispatch && <HallCourier key={dispatch.key} index={activeRobots.indexOf(dispatch.from)} color={departments.find((r) => r.id === dispatch.from)!.color} destination={dispatch.to} onComplete={onDispatchComplete} />}
    <Hub selected={selected === "ceo"} onSelect={() => onSelect("ceo")} />
    <Lounge selected={selected === "lounge"} onSelect={() => onSelect("lounge")} />
    <mesh position={[-12.45, 0.55, 0]}><boxGeometry args={[0.12, 1.1, 1.75]} /><meshStandardMaterial color="#62d9bc" emissive="#328a86" emissiveIntensity={0.5} /></mesh>
    <mesh position={[11.15, 0.55, 0]}><boxGeometry args={[0.12, 1.1, 1.75]} /><meshStandardMaterial color="#62d9bc" emissive="#328a86" emissiveIntensity={0.4} /></mesh>
    <Html position={[-12.2, 1.65, 0]} center distanceFactor={15} zIndexRange={[24, 0]}><div className="entry-sign">MAIN ENTRANCE</div></Html>
    <Html position={[10.9, 1.65, 0]} center distanceFactor={15} zIndexRange={[24, 0]}><div className="entry-sign">LOUNGE · EXIT</div></Html>
    <CameraRig selected={selected} />
  </Canvas>;
}

function CameraRig({ selected }: { selected: AreaId }) {
  const orbit = useRef<React.ElementRef<typeof OrbitControls>>(null);
  const { camera } = useThree();
  const destination = useRef(new THREE.Vector3(20, 21, 23));
  const target = useRef(new THREE.Vector3(0, 0, 0));
  const destinations = useMemo(() => new Map<AreaId, [THREE.Vector3, THREE.Vector3]>([
    [null, [new THREE.Vector3(20, 21, 23), new THREE.Vector3(0, 0, 0)]],
    ["ceo", [new THREE.Vector3(7.3, 7.5, 8.1), new THREE.Vector3(0, 0.6, 0)]],
    ["lounge", [new THREE.Vector3(20, 12, 13), new THREE.Vector3(13.2, 0.5, 0)]],
    ...departments.map((room) => [room.id, [new THREE.Vector3(room.position[0] + 5.2, 7.5, room.position[2] + (room.side === "north" ? 6.2 : -6.2)), new THREE.Vector3(room.position[0], 0.4, room.position[2])]] as [RoomId, [THREE.Vector3, THREE.Vector3]]),
  ]), []);
  useEffect(() => {
    const next = destinations.get(selected)!;
    destination.current.copy(next[0]);
    target.current.copy(next[1]);
  }, [destinations, selected]);
  useFrame((_, delta) => {
    const controls = orbit.current;
    if (!controls) return;
    const blend = 1 - Math.exp(-delta * 2.1);
    camera.position.lerp(destination.current, blend);
    controls.target.lerp(target.current, blend);
    controls.update();
  });
  return <OrbitControls ref={orbit} makeDefault enableDamping dampingFactor={0.08} minDistance={7} maxDistance={45} minPolarAngle={0.25} maxPolarAngle={Math.PI / 2.08} autoRotate={selected === null} autoRotateSpeed={0.12} />;
}

export default function OfficeScene({ selected, onSelect, onBackground, dispatch, onDispatchComplete }: { selected: AreaId; onSelect: (id: AreaId) => void; onBackground: () => void; dispatch?: { from: RoomId; to: AreaId; key: number } | null; onDispatchComplete: () => void }) {
  return <Scene selected={selected} onSelect={onSelect} onBackground={onBackground} dispatch={dispatch} onDispatchComplete={onDispatchComplete} />;
}

