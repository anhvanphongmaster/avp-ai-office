import { useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AGENT_DEFINITIONS, departments, type AgentDefinition, type AreaId, type RoomId } from "./agentCatalog";
import { buildAgentRoute, chooseWorkRoom, getAgentModeLabel, type AgentMode, type Point3 } from "./agentSimulation";

type AgentSystemProps = {
  selected: AreaId;
  onSelect: (id: AreaId) => void;
  onComputerSelect: (station: number) => void;
  compact: boolean;
};

function seededRandom(seed: number) {
  let value = (seed >>> 0) || 1;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function AgentActor({
  definition,
  index,
  selected,
  compact,
  onClick,
}: {
  definition: AgentDefinition;
  index: number;
  selected: boolean;
  compact: boolean;
  onClick: () => void;
}) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const random = useRef(seededRandom(7919 + index * 104729));
  const currentRoom = useRef<RoomId | null>(definition.roomId ?? null);
  const destinationRoom = useRef<RoomId | null>(definition.roomId ?? null);
  const route = useRef<THREE.Vector3[]>([]);
  const routeIndex = useRef(0);
  const tripNumber = useRef(0);
  const returningHome = useRef(false);
  const timer = useRef(definition.kind === "department" ? 1.5 + index * 0.55 : 0);
  const [mode, setMode] = useState<AgentMode>(definition.kind === "cockpit" ? "STATIONED" : "IDLE");
  const modeRef = useRef<AgentMode>(definition.kind === "cockpit" ? "STATIONED" : "IDLE");

  const changeMode = (next: AgentMode) => {
    if (modeRef.current === next) return;
    modeRef.current = next;
    setMode(next);
  };

  const startRoute = (roomId: RoomId, destination: Point3, isReturn: boolean) => {
    if (!root.current || !currentRoom.current) return;
    destinationRoom.current = roomId;
    returningHome.current = isReturn;
    route.current = buildAgentRoute(currentRoom.current, roomId, destination).map(
      (point) => new THREE.Vector3(point[0], point[1], point[2]),
    );
    routeIndex.current = 0;
    changeMode("MOVING");
  };

  const startWorkTrip = () => {
    if (!definition.roomId) return;
    const targetId = chooseWorkRoom(definition.roomId, tripNumber.current);
    const targetRoom = departments.find((room) => room.id === targetId);
    if (!targetRoom) return;
    tripNumber.current += 1;
    const lateral = (random.current() - 0.5) * 0.72;
    const depth = targetRoom.side === "north" ? 0.72 : -0.72;
    startRoute(targetId, [targetRoom.position[0] + lateral, 0.48, targetRoom.position[2] + depth], false);
  };

  const startReturnHome = () => {
    if (!definition.roomId) return;
    startRoute(definition.roomId, definition.homePosition, true);
  };

  const initialYaw = definition.kind === "cockpit"
    ? -Math.PI / 2
    : (definition.roomId && departments.find((room) => room.id === definition.roomId)?.side === "north" ? Math.PI : 0);

  useFrame(({ clock }, delta) => {
    const actor = root.current;
    if (!actor) return;
    const elapsed = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const moving = modeRef.current === "MOVING";

    if (definition.kind === "cockpit") {
      actor.position.y = definition.homePosition[1] + Math.sin(elapsed * 1.6 + index) * 0.012;
      if (head.current) head.current.rotation.y = Math.sin(elapsed * 0.52 + index * 1.7) * 0.11;
      if (leftArm.current) leftArm.current.rotation.z = 0.08 + Math.sin(elapsed * 1.45 + index) * 0.035;
      if (rightArm.current) rightArm.current.rotation.z = -0.08 - Math.sin(elapsed * 1.45 + index * 1.4) * 0.035;
      return;
    }

    const activeMode = modeRef.current;
    if (activeMode === "IDLE" || activeMode === "BREAK") {
      timer.current -= dt;
      if (timer.current <= 0) startWorkTrip();
    } else if (activeMode === "MOVING") {
      const waypoint = route.current[routeIndex.current];
      if (waypoint) {
        const offset = waypoint.clone().sub(actor.position);
        const distance = offset.length();
        if (distance < 0.12) {
          routeIndex.current += 1;
          if (routeIndex.current >= route.current.length) {
            if (destinationRoom.current) currentRoom.current = destinationRoom.current;
            changeMode("ARRIVING");
            timer.current = 3;
          }
        } else {
          const direction = offset.multiplyScalar(1 / Math.max(distance, 0.0001));
          actor.position.addScaledVector(direction, Math.min(distance, 1.28 * dt));
          const desiredYaw = Math.atan2(direction.x, direction.z);
          const yawDelta = THREE.MathUtils.euclideanModulo(desiredYaw - actor.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          actor.rotation.y += yawDelta * Math.min(1, dt * 5.2);
        }
      } else {
        changeMode("ARRIVING");
        timer.current = 3;
      }
    } else if (activeMode === "ARRIVING") {
      timer.current -= dt;
      if (timer.current <= 0) {
        if (returningHome.current) {
          returningHome.current = false;
          changeMode("BREAK");
          timer.current = 3.5 + random.current() * 3.5;
        } else {
          changeMode("WORKING");
          timer.current = 6 + random.current() * 5;
        }
      }
    } else if (activeMode === "WORKING") {
      timer.current -= dt;
      if (timer.current <= 0) startReturnHome();
    }

    const walking = modeRef.current === "MOVING";
    actor.position.y = 0.48 + (walking ? Math.abs(Math.sin(elapsed * 9 + index)) * 0.025 : Math.sin(elapsed * 1.4 + index) * 0.012);
    const swing = walking ? Math.sin(elapsed * 8.2 + index) * 0.34 : Math.sin(elapsed * 1.25 + index) * 0.025;
    if (leftArm.current) leftArm.current.rotation.z = 0.08 + swing;
    if (rightArm.current) rightArm.current.rotation.z = -0.08 - swing;
    if (leftLeg.current) leftLeg.current.rotation.x = walking ? Math.sin(elapsed * 8.2 + index) * 0.38 : 0;
    if (rightLeg.current) rightLeg.current.rotation.x = walking ? -Math.sin(elapsed * 8.2 + index) * 0.38 : 0;
    if (head.current) head.current.rotation.y = Math.sin(elapsed * 0.48 + index * 1.9) * 0.075;
  });

  return (
    <group
      ref={root}
      position={definition.homePosition}
      rotation={[0, initialYaw, 0]}
      scale={definition.ceo ? 1.42 : 1.12}
      onClick={(event) => { event.stopPropagation(); onClick(); }}
    >
      {/* One authored torso shell and one chest plate: no duplicate white armor underneath. */}
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.29, 0.46, 20]} />
        <meshStandardMaterial color={definition.color} roughness={0.38} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.205, 0.205]} castShadow>
        <RoundedBoxForAgent />
      </mesh>
      <mesh position={[0, -0.025, 0.205]} castShadow>
        <RoundedAbdomenForAgent />
      </mesh>
      <mesh position={[0, 0.49, 0]} castShadow>
        <sphereGeometry args={[0.29, 24, 16]} />
        <meshStandardMaterial color={definition.color} roughness={0.34} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.79, 0]}>
        <cylinderGeometry args={[0.075, 0.09, 0.1, 20]} />
        <meshStandardMaterial color="#637f89" metalness={0.72} roughness={0.28} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.285, 0.34, 0]}>
          <sphereGeometry args={[0.105, 20, 16]} />
          <meshPhysicalMaterial color={definition.color} metalness={0.62} roughness={0.3} />
        </mesh>
      ))}
      <group ref={head} position={[0, 0.49, 0]}>
        <mesh position={[0, -0.025, 0.326]}>
          <RoundedBoxForVisor />
        </mesh>
        <mesh position={[-0.082, -0.02, 0.359]}>
          <sphereGeometry args={[0.032, 20, 16]} />
          <meshBasicMaterial color={definition.color} toneMapped={false} />
        </mesh>
        <mesh position={[0.082, -0.02, 0.359]}>
          <sphereGeometry args={[0.032, 20, 16]} />
          <meshBasicMaterial color={definition.color} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.025, 0.035, 0.18, 12]} />
          <meshStandardMaterial color="#a9bbc0" metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <sphereGeometry args={[0.055, 20, 14]} />
          <meshBasicMaterial color={definition.color} toneMapped={false} />
        </mesh>
      </group>
      <group ref={leftArm} position={[-0.29, 0.33, 0]}>
        <mesh position={[-0.02, -0.12, 0]} rotation={[0, 0, -0.16]}>
          <capsuleGeometry args={[0.075, 0.2, 5, 10]} />
          <meshStandardMaterial color={definition.color} roughness={0.4} metalness={0.16} />
        </mesh>
        <mesh position={[-0.04, -0.27, 0]}>
          <sphereGeometry args={[0.075, 16, 12]} />
          <meshStandardMaterial color="#637f89" />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.29, 0.33, 0]}>
        <mesh position={[0.02, -0.12, 0]} rotation={[0, 0, 0.16]}>
          <capsuleGeometry args={[0.075, 0.2, 5, 10]} />
          <meshStandardMaterial color={definition.color} roughness={0.4} metalness={0.16} />
        </mesh>
        <mesh position={[0.04, -0.27, 0]}>
          <sphereGeometry args={[0.075, 16, 12]} />
          <meshStandardMaterial color="#637f89" />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? leftLeg : rightLeg} position={[side * 0.105, -0.11, 0]}>
          <mesh>
            <capsuleGeometry args={[0.09, 0.18, 5, 10]} />
            <meshStandardMaterial color={definition.color} roughness={0.42} metalness={0.14} />
          </mesh>
          <mesh position={[0, -0.13, 0.055]}>
            <RoundedBoxForFoot />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.57, 0.08]} onClick={(event) => { event.stopPropagation(); onClick(); }}>
        <sphereGeometry args={[0.43, 20, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected && <pointLight position={[0, 0.7, 0.5]} color={definition.color} intensity={1.15} distance={2.8} />}
      {!compact && (
        <Html position={[0, 1.12, 0]} center zIndexRange={[30, 0]}>
          <div className={`bot-label ${definition.ceo ? "bot-ceo" : ""}`} style={{ "--bot-color": definition.color } as React.CSSProperties}>
            <i />{definition.title}
            <small className="agent-state-label">{getAgentModeLabel(mode)}</small>
          </div>
        </Html>
      )}
    </group>
  );
}

function RoundedBoxForAgent() {
  return (
    <>
      <RoundedBoxForBlackChest />
    </>
  );
}

function RoundedBoxForBlackChest() {
  return <RoundedBoxForVisor args={[0.43, 0.285, 0.055]} radius={0.07} />;
}

function RoundedAbdomenForAgent() {
  return <RoundedBoxForVisor args={[0.34, 0.105, 0.05]} radius={0.03} />;
}

function RoundedBoxForVisor({ args = [0.43, 0.205, 0.055], radius = 0.075 }: { args?: [number, number, number]; radius?: number }) {
  return (
    <>
      <meshStandardMaterial color="#05070b" metalness={0.58} roughness={0.27} />
      <RoundedBoxGeometryForAgent args={args} radius={radius} />
    </>
  );
}

function RoundedBoxGeometryForAgent({ args, radius }: { args: [number, number, number]; radius: number }) {
  // Implemented as a single rounded primitive mesh using the imported drei component.
  return <RoundedBox args={args} radius={radius} smoothness={6} />;
}

export default function AgentSystem({ selected, onSelect, onComputerSelect, compact }: AgentSystemProps) {
  return (
    <>
      {AGENT_DEFINITIONS.map((definition, index) => (
        <AgentActor
          key={definition.id}
          definition={definition}
          index={index}
          selected={definition.roomId ? selected === definition.roomId : false}
          compact={compact}
          onClick={() => {
            if (definition.computerStation !== undefined) onComputerSelect(definition.computerStation);
            else if (definition.roomId) onSelect(definition.roomId);
          }}
        />
      ))}
    </>
  );
}
