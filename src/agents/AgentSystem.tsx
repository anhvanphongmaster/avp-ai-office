import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listBrowserTestTasks } from "../system/browserTestStore";
import { Html, RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AGENT_DEFINITIONS, departments, type AgentDefinition, type AreaId } from "./agentCatalog";


type AgentSystemProps = {
  selected: AreaId;
  onSelect: (id: AreaId) => void;
  onComputerSelect: (station: number) => void;
  compact: boolean;
};

type AgentTask = {
  agent_id: string;
  status: string;
  runtime_preference: string;
};
type RuntimeSnapshot = {
  taskExecution: string;
};

const AgentActor = memo(function AgentActor({
  definition,
  index,
  selected,
  compact,
  statusLabel,
  onSelect,
  onComputerSelect,
}: {
  definition: AgentDefinition;
  index: number;
  selected: boolean;
  compact: boolean;
  statusLabel: string;
  onSelect: (id: AreaId) => void;
  onComputerSelect: (station: number) => void;
}) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);

  const handleClick = useCallback(() => {
    if (definition.ceo) {
      onSelect("ceo");
      return;
    }
    if (definition.computerStation !== undefined) {
      onComputerSelect(definition.computerStation);
      return;
    }
    if (definition.roomId) onSelect(definition.roomId);
  }, [definition, onComputerSelect, onSelect]);

  const initialYaw = definition.kind === "cockpit"
    ? -Math.PI / 2
    : (definition.roomId && departments.find((room) => room.id === definition.roomId)?.side === "north" ? Math.PI : 0);

  // Decorative idle motion only. Agent position and task lifecycle are not
  // simulated here; a future runtime may publish real state separately.
  useFrame(({ clock }) => {
    const actor = root.current;
    if (!actor) return;
    const elapsed = clock.getElapsedTime();
    const phase = index * 0.73;
    actor.position.y = definition.homePosition[1] + Math.sin(elapsed * 1.25 + phase) * 0.009;
    if (head.current) head.current.rotation.y = Math.sin(elapsed * 0.42 + phase) * 0.055;
    if (leftArm.current) leftArm.current.rotation.z = 0.08 + Math.sin(elapsed * 1.1 + phase) * 0.012;
    if (rightArm.current) rightArm.current.rotation.z = -0.08 - Math.sin(elapsed * 1.1 + phase + 0.8) * 0.012;
  });

  return (
    <group
      ref={root}
      position={definition.homePosition}
      rotation={[0, initialYaw, 0]}
      scale={definition.ceo ? 1.42 : 1.12}
      onClick={(event) => { event.stopPropagation(); handleClick(); }}
    >
      {/* One authored torso shell and one chest plate: no duplicate white armor underneath. */}
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.29, 0.46, 20]} />
        <meshStandardMaterial color={definition.color} roughness={0.38} metalness={0.2} />
      </mesh>
      <RoundedBox args={[0.43, 0.285, 0.055]} radius={0.07} smoothness={6} position={[0, 0.205, 0.205]} castShadow>
        <meshStandardMaterial color="#05070b" metalness={0.58} roughness={0.27} />
      </RoundedBox>
      <RoundedBox args={[0.34, 0.105, 0.05]} radius={0.03} smoothness={6} position={[0, -0.025, 0.205]} castShadow>
        <meshStandardMaterial color="#05070b" metalness={0.58} roughness={0.27} />
      </RoundedBox>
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
        <RoundedBox args={[0.43, 0.205, 0.055]} radius={0.075} smoothness={6} position={[0, -0.025, 0.326]}>
          <meshBasicMaterial color="#05070b" toneMapped={false} />
        </RoundedBox>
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
        <group key={side} position={[side * 0.105, -0.11, 0]}>
          <mesh>
            <capsuleGeometry args={[0.09, 0.18, 5, 10]} />
            <meshStandardMaterial color={definition.color} roughness={0.42} metalness={0.14} />
          </mesh>
          <RoundedBox args={[0.18, 0.07, 0.29]} radius={0.025} smoothness={4} position={[0, -0.13, 0.055]}>
            <meshStandardMaterial color="#526b77" metalness={0.46} roughness={0.34} />
          </RoundedBox>
        </group>
      ))}
      <mesh position={[0, 0.57, 0.08]} onClick={(event) => { event.stopPropagation(); handleClick(); }}>
        <sphereGeometry args={[0.43, 20, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected && <pointLight position={[0, 0.7, 0.5]} color={definition.color} intensity={1.15} distance={2.8} />}
      {!compact && (
        <Html position={[0, 1.12, 0]} center zIndexRange={[30, 0]}>
          <div className={`bot-label ${definition.ceo ? "bot-ceo" : ""}`} style={{ "--bot-color": definition.color } as React.CSSProperties}>
            <i />{definition.title}
            <small className="agent-state-label">{statusLabel}</small>
          </div>
        </Html>
      )}
    </group>
  );
});

function AgentSystem({ selected, onSelect, onComputerSelect, compact }: AgentSystemProps) {
  const desktop = isTauri();
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [runtimeSnapshot, setRuntimeSnapshot] = useState<RuntimeSnapshot | null>(null);

  const refresh = useCallback(async () => {
    try {
      if (desktop) {
        const [rows, runtime] = await Promise.all([
          invoke<AgentTask[]>("list_tasks"),
          invoke<RuntimeSnapshot>("get_runtime_snapshot"),
        ]);
        setTasks(rows);
        setRuntimeSnapshot(runtime);
      } else {
        setTasks(listBrowserTestTasks());
        setRuntimeSnapshot(null);
      }
    } catch {
      setTasks([]);
      setRuntimeSnapshot(null);
    }
  }, [desktop]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const statusByAgent = useMemo(() => {
    const labels = new Map<string, string>();
    for (const definition of AGENT_DEFINITIONS) {
      const assigned = tasks.filter((task) => task.agent_id === definition.id);
      const running = assigned.find((task) => task.status === "running");
      const review = assigned.find((task) => task.status === "awaiting_review");
      const revision = assigned.find((task) => task.status === "revision_requested");
      const queued = assigned.find((task) => task.status === "queued");

      let label = desktop
        ? runtimeSnapshot?.taskExecution === "openai_text_only_ready"
          ? "SẴN SÀNG · CHỜ TASK"
          : runtimeSnapshot?.taskExecution === "openai_key_not_configured"
            ? "CHỜ OPENAI API KEY"
            : runtimeSnapshot?.taskExecution === "worker_not_ready"
              ? "CHỜ WORKER CORE"
              : "ĐANG ĐỒNG BỘ"
        : "BROWSER TEST · LOCAL";

      if (running) {
        label = running.runtime_preference === "open_ai_api"
          ? "ĐANG XỬ LÝ VĂN BẢN"
          : "ĐANG CHẠY TEST";
      } else if (review) {
        label = "CHỜ OWNER DUYỆT";
      } else if (revision) {
        label = "CHỜ CHẠY LẠI / SỬA";
      } else if (queued) {
        label = queued.runtime_preference === "open_ai_api"
          ? "ĐANG CHỜ OPENAI WORKER"
          : queued.runtime_preference === "simulation"
            ? "CHỜ CHẠY SIMULATION"
            : "CHỜ RUNTIME CHƯA CÓ";
      } else if (assigned.some((task) => task.status === "failed")) {
        label = "TASK LỖI · OWNER CẦN THỬ LẠI";
      }

      labels.set(definition.id, label);
    }
    return labels;
  }, [desktop, runtimeSnapshot, tasks]);

  return (
    <>
      {AGENT_DEFINITIONS.map((definition, index) => (
        <AgentActor
          key={definition.id}
          definition={definition}
          index={index}
          selected={definition.roomId ? selected === definition.roomId : false}
          compact={compact}
          statusLabel={statusByAgent.get(definition.id) ?? "ĐANG ĐỒNG BỘ"}
          onSelect={onSelect}
          onComputerSelect={onComputerSelect}
        />
      ))}
    </>
  );
}

export default memo(AgentSystem);
