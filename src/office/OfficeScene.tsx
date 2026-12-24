import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export type RoomId = "content" | "media" | "social" | "customer" | "research" | "technology";
export type AreaId = RoomId | "ceo" | null;
export type CleaningJob = { cycleKey:number; agent:RoomId; phase:"pickup"|"sweeping"|"returning"; zoneIndex:number };
export type CleaningEvent = { cycleKey:number; agent:RoomId; type:"picked"|"zone-complete"|"returned"|"interrupted-return"; zoneIndex?:number };
export type NavigationEvent = { agent:RoomId; reason:string; from:[number,number,number]; to:[number,number,number] };
export type AiViewStage = "off" | "revealing" | "settling" | "entering" | "active" | "despawning";

export const departments = [
  { id: "research" as const, title: "Quality Assurance", color: "#85aeb9", locked: false, position: [-6.6, 0, -5.15] as [number, number, number], side: "north" as const },
  { id: "content" as const, title: "Content & Education", color: "#62d9bc", locked: false, position: [0, 0, -5.15] as [number, number, number], side: "north" as const },
  { id: "media" as const, title: "Media Production", color: "#82a8ff", locked: false, position: [6.6, 0, -5.15] as [number, number, number], side: "north" as const },
  { id: "customer" as const, title: "Client & Projects", color: "#c4a0f0", locked: false, position: [-6.6, 0, 5.15] as [number, number, number], side: "south" as const },
  { id: "technology" as const, title: "Web & Technology", color: "#9a9db6", locked: false, position: [0, 0, 5.15] as [number, number, number], side: "south" as const },
  { id: "social" as const, title: "Social & Communications", color: "#f0b76f", locked: false, position: [6.6, 0, 5.15] as [number, number, number], side: "south" as const },
];

const ROOM_W = 6.05;
const ROOM_D = 4.1;
const WALL_H = 1.42;
const activeRobots: RoomId[] = ["research", "content", "media", "customer", "technology", "social"];

function Robot({ position, color, label, ceo = false, selected = false, onClick, walking = false, facing = 0, working = false, cleaning = false, interactive = true, showLabel = true, warningCount = 0, gesture = null }: { position: [number, number, number]; color: string; label: string; ceo?: boolean; selected?: boolean; onClick?: () => void; walking?: boolean; facing?: number; working?: boolean; cleaning?: boolean; interactive?: boolean; showLabel?: boolean; warningCount?: number; gesture?: "handoff" | "receive" | null }) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (root.current) {
      root.current.position.y = position[1] + Math.sin(t * (walking ? 4.2 : 1.7) + position[0]) * (walking ? 0.025 : 0.035);
    }
    if (head.current) head.current.rotation.y = Math.sin(t * 0.55 + position[2]) * 0.1;
    if (leftArm.current) leftArm.current.rotation.z = gesture ? .95 + Math.sin(t*5.2)*.18 : .1 + Math.sin(t * (working ? 4.2 : 1.6) + position[0]) * (working ? .12 : .045);
    if (rightArm.current) rightArm.current.rotation.z = gesture ? -.95 - Math.sin(t*5.2+.7)*.18 : -.1 - Math.sin(t * (working ? 4.2 : 1.6) + position[0] + 1) * (working ? .12 : .045);
  });
  const body = ceo ? "#f0eadc" : "#e8f1ed";
  return (
    <group ref={root} position={position} rotation={[0, facing, 0]} scale={ceo ? 1.42 : 1.12} onClick={(event) => { event.stopPropagation(); if (interactive) onClick?.(); }}>
      {/* Refined service-robot shell: layered chest armor, identity light and precision joints. */}
      <mesh position={[0,.245,.255]}>
        <RoundedBox args={[.29,.23,.035]} radius={.055} smoothness={5}/>
        <meshStandardMaterial color="#030609" metalness={.82} roughness={.12}/>
      </mesh>
      <mesh position={[0,.25,.278]}>
        <boxGeometry args={[.17,.018,.008]}/>
        <meshBasicMaterial color={color}/>
      </mesh>
      <mesh position={[0,.055,.245]}>
        <RoundedBox args={[.24,.055,.035]} radius={.018} smoothness={3}/>
        <meshStandardMaterial color="#536a70" metalness={.78} roughness={.24}/>
      </mesh>
      <mesh position={[0,.405,0]}>
        <torusGeometry args={[.105,.025,10,28]}/>
        <meshStandardMaterial color="#9fb4b3" metalness={.82} roughness={.22}/>
      </mesh>
      <mesh position={[0,.49,.275]}>
        <RoundedBox args={[.39,.19,.045]} radius={.075} smoothness={6}/>
        <meshPhysicalMaterial color="#020407" metalness={.86} roughness={.1} clearcoat={1}/>
      </mesh>
      <mesh position={[0,.49,.302]}>
        <boxGeometry args={[.25,.012,.008]}/>
        <meshBasicMaterial color={color}/>
      </mesh>
      <mesh position={[0,.79,0]}>
        <cylinderGeometry args={[.075,.09,.1,24]}/>
        <meshStandardMaterial color="#667c80" metalness={.78} roughness={.22}/>
      </mesh>
      <mesh position={[-.285,.34,0]}>
        <sphereGeometry args={[.105,20,16]}/>
        <meshPhysicalMaterial color="#8fa5a5" metalness={.65} roughness={.26}/>
      </mesh>
      <mesh position={[.285,.34,0]}>
        <sphereGeometry args={[.105,20,16]}/>
        <meshPhysicalMaterial color="#8fa5a5" metalness={.65} roughness={.26}/>
      </mesh>
      <mesh position={[-.11,-.285,.035]}>
        <RoundedBox args={[.19,.09,.29]} radius={.035} smoothness={4}/>
        <meshStandardMaterial color="#263d48" metalness={.58} roughness={.28}/>
      </mesh>
      <mesh position={[.11,-.285,.035]}>
        <RoundedBox args={[.19,.09,.29]} radius={.035} smoothness={4}/>
        <meshStandardMaterial color="#263d48" metalness={.58} roughness={.28}/>
      </mesh>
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
      <group position={[0, 1.015, 0]}>
        <mesh><sphereGeometry args={[0.075, 20, 16]} /><meshBasicMaterial color={working ? new THREE.Color(color).multiplyScalar(1.65) : color} toneMapped={false} /></mesh>
        <mesh><sphereGeometry args={[0.125, 20, 16]} /><meshBasicMaterial color={color} transparent opacity={working ? 0.42 : 0.08} toneMapped={false} depthWrite={false} /></mesh>
        {working && <pointLight color={color} intensity={1.65} distance={2.35} />}
      </group>
      <group ref={head} position={[0, 0.49, 0]}>
        {/* Wraparound black optical visor: visible from either camera-facing side. */}
        {[0].map((side) => (
          <group key={side} rotation={[0, side, 0]}>
            <mesh position={[0, -0.025, 0.326]}>
              <RoundedBox args={[0.43, 0.205, 0.055]} radius={0.082} smoothness={6} />
              <meshPhysicalMaterial color="#010306" metalness={0.72} roughness={0.16} clearcoat={1} clearcoatRoughness={0.08} />
            </mesh>
            <mesh position={[-0.082, -0.02, 0.359]}>
              <sphereGeometry args={[0.032, 20, 16]} />
              <meshBasicMaterial color={color} toneMapped={false} />
            </mesh>
            <mesh position={[0.082, -0.02, 0.359]}>
              <sphereGeometry args={[0.032, 20, 16]} />
              <meshBasicMaterial color={color} toneMapped={false} />
            </mesh>
          </group>
        ))}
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
      {cleaning && <group position={[.42,.02,-.28]}>
        <RoundedBox args={[.22,.15,.24]} radius={.045} smoothness={4} castShadow>
          <meshStandardMaterial color="#263e49" metalness={.72} roughness={.28}/>
        </RoundedBox>
        <mesh position={[0,.085,0]}><cylinderGeometry args={[.055,.055,.025,20]}/><meshStandardMaterial color="#67e4db" emissive="#2aa89f" emissiveIntensity={.65}/></mesh>
        {[-.085,.085].map(x=><mesh key={x} position={[x,-.075,.055]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.035,.035,.035,16]}/><meshStandardMaterial color="#111d25" metalness={.5}/></mesh>)}
        <mesh><tubeGeometry args={[new THREE.CatmullRomCurve3([new THREE.Vector3(.08,.05,-.06),new THREE.Vector3(.2,.18,-.12),new THREE.Vector3(.22,.42,-.1),new THREE.Vector3(.13,.62,-.08)]),18,.018,7,false]}/><meshStandardMaterial color="#d7e4df" metalness={.5} roughness={.34}/></mesh>
        <mesh position={[.13,.65,-.08]} rotation={[0,0,-.22]}><cylinderGeometry args={[.022,.022,.22,10]}/><meshStandardMaterial color="#738a8c" metalness={.7}/></mesh>
        <mesh position={[.13,.76,-.08]} rotation={[0,0,Math.PI/2]}><boxGeometry args={[.28,.045,.065]}/><meshStandardMaterial color="#263e49" metalness={.68}/></mesh>
      </group>}
      {/* Generous invisible head hit-area: selection follows the Agent, not its room or desk. */}
      <mesh position={[0, 0.57, 0.08]}>
        <sphereGeometry args={[0.43, 20, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected && <pointLight position={[0, 0.7, 0.5]} color={color} intensity={1.4} distance={2.8} />}
      {showLabel && <Html position={[0, 1.12, 0]} center zIndexRange={[30, 0]}>
        <div className={`bot-label ${ceo ? "bot-ceo" : ""}`} style={{ "--bot-color": color } as React.CSSProperties}>
          <i />{label}{warningCount>3&&<strong className="bot-overload-mark">!</strong>}
        </div>
      </Html>}
    </group>
  );
}

function Desk({ position, color = "#c58d58", facing = 0 }: { position: [number, number, number]; color?: string; facing?: number }) {
  return <group position={position} rotation={[0,facing,0]}>
    <RoundedBox args={[1.78,.13,.94]} radius={.075} smoothness={5} position={[0,.67,0]} castShadow receiveShadow><meshPhysicalMaterial color={color} roughness={.34} metalness={.12} clearcoat={.65}/></RoundedBox>
    <mesh position={[0,.738,0]}><boxGeometry args={[1.58,.012,.72]}/><meshStandardMaterial color="#263b42" roughness={.76}/></mesh>
    {[-.69,.69].map(x=><group key={x} position={[x,.32,0]}><RoundedBox args={[.085,.61,.76]} radius={.025} smoothness={3}><meshStandardMaterial color="#43545b" metalness={.72} roughness={.28}/></RoundedBox><mesh position={[0,-.285,0]}><boxGeometry args={[.13,.035,.82]}/><meshStandardMaterial color="#253943" metalness={.68}/></mesh></group>)}
    <mesh position={[0,.54,-.34]}><boxGeometry args={[1.42,.045,.045]}/><meshStandardMaterial color="#243943" metalness={.72}/></mesh>
    <RoundedBox args={[.72,.48,.055]} radius={.035} smoothness={5} position={[.02,1.075,-.27]} castShadow><meshStandardMaterial color="#101b24" metalness={.78} roughness={.2}/></RoundedBox>
    <mesh position={[.02,1.075,-.239]}><planeGeometry args={[.65,.405]}/><meshBasicMaterial color="#102e3b"/></mesh>
    <mesh position={[-.13,1.13,-.235]}><boxGeometry args={[.28,.012,.006]}/><meshBasicMaterial color={color}/></mesh>
    {[-.22,-.12,-.02,.08,.18].map((x,i)=><mesh key={x} position={[x,.99+(i%2)*.045,-.234]}><boxGeometry args={[.045,.06+(i%2)*.05,.006]}/><meshBasicMaterial color={i%2?"#65d9cb":"#8db8d1"}/></mesh>)}
    <mesh position={[.02,.82,-.27]}><boxGeometry args={[.055,.13,.06]}/><meshStandardMaterial color="#71858c" metalness={.76}/></mesh>
    <RoundedBox args={[.34,.025,.18]} radius={.025} smoothness={3} position={[.02,.755,-.23]}><meshStandardMaterial color="#52656c" metalness={.7}/></RoundedBox>
    <RoundedBox args={[.48,.025,.16]} radius={.025} smoothness={3} position={[.02,.765,.16]}><meshStandardMaterial color="#17232b" roughness={.5}/></RoundedBox>
    {Array.from({length:4},(_,r)=><mesh key={r} position={[.02,.78,.105+r*.035]}><boxGeometry args={[.4,.004,.004]}/><meshBasicMaterial color="#7b9298"/></mesh>)}
    <mesh position={[.42,.78,.12]}><sphereGeometry args={[.045,16,12]}/><meshStandardMaterial color="#263943" roughness={.35}/></mesh>
    
  </group>;
}

function DepartmentFitout({ room, backZ }: { room: (typeof departments)[number]; backZ: number }) {
  const face = room.side === "north" ? 1 : -1;
  const panelZ = backZ + face * 0.14;
  const accent = room.color;
  return <group>
    {/* A recessed information wall, with actual display glass and status lighting. */}
    <group position={[0, 0, panelZ]}>
      <RoundedBox args={[2.55, 0.98, 0.12]} radius={0.09} smoothness={5} position={[0, 0.93, 0]}>
        <meshStandardMaterial color="#101f2a" metalness={0.72} roughness={0.25} />
      </RoundedBox>
      <mesh position={[0, 0.94, face * 0.067]}>
        <planeGeometry args={[2.34, 0.76]} />
        <meshPhysicalMaterial color="#102c3b" emissive={accent} emissiveIntensity={0.12} roughness={0.22} metalness={0.3} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.51, face * 0.073]}>
        <boxGeometry args={[2.1, 0.018, 0.012]} />
        <meshBasicMaterial color={accent} />
      </mesh>
      {[-0.94, -0.62, -0.3, 0.02, 0.34, 0.66, 0.98].map((x, i) => <mesh key={i} position={[x, 0.72 + (i % 3) * 0.075, face * 0.076]}>
        <boxGeometry args={[0.12, 0.025 + (i % 3) * 0.04, 0.012]} />
        <meshBasicMaterial color={accent} transparent opacity={0.62} />
      </mesh>)}
      {[-1, 1].map(side => <mesh key={side} position={[side * 1.19, 0.94, face * 0.078]}>
        <circleGeometry args={[0.025, 16]} /><meshBasicMaterial color={accent} />
      </mesh>)}
    </group>

    {room.id === "research" && <group>
      {/* Research: paired data terminals, floating analysis plots and reference archive. */}
      {[-1.95, 1.95].map((x, i) => <group key={x} position={[x, 0, backZ + face * 0.48]}>
        <mesh position={[0, 0.72, 0]} rotation={[-0.12, 0, 0]}><RoundedBox args={[0.78, 0.55, 0.055]} radius={0.035}><meshStandardMaterial color="#172d3b" metalness={0.5} /></RoundedBox></mesh>
        <mesh position={[0, 0.72, face * 0.031]} rotation={[-0.12, 0, 0]}><planeGeometry args={[0.68, 0.43]} /><meshBasicMaterial color={i ? "#174a59" : "#183c55"} /></mesh>
        {[0,1,2,3].map(n=><mesh key={n} position={[-0.23+n*.15, 0.61+(n%2)*.09, face*.036]}><boxGeometry args={[.055,.018+(n%2)*.08,.008]}/><meshBasicMaterial color={accent}/></mesh>)}
        <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.035,0.05,0.65,12]}/><meshStandardMaterial color="#607781" metalness={.7}/></mesh>
      </group>)}
      <mesh position={[0, 0.42, backZ + face * 0.52]}><boxGeometry args={[4.2, .035, .42]}/><meshStandardMaterial color="#263c48" metalness={.65}/></mesh>
      {[-1.7,-1.15,-.6,.6,1.15,1.7].map(x=><mesh key={x} position={[x,.58,backZ+face*.74]}><boxGeometry args={[.36,.25,.24]}/><meshStandardMaterial color="#263b48" roughness={.45}/></mesh>)}
    </group>}

    {room.id === "content" && <group>
      {/* Content planning: editorial moodboard, pinned concepts and colour chips. */}
      <RoundedBox args={[3.9, 0.82, 0.09]} radius={0.045} position={[0, 0.95, backZ + face*.42]}>
        <meshStandardMaterial color="#263b3d" roughness={.75}/>
      </RoundedBox>
      {[-1.35,-.45,.45,1.35].map((x,i)=><group key={x} position={[x,.96,backZ+face*.475]}>
        <mesh><planeGeometry args={[.66,.56]}/><meshStandardMaterial color={["#e7d8bd","#b7d9ce","#d5c2e8","#e6c49d"][i]} roughness={.9}/></mesh>
        <mesh position={[0,-.2,face*.006]}><boxGeometry args={[.42,.025,.01]}/><meshBasicMaterial color="#26343b"/></mesh>
        <mesh position={[0,.04,face*.007]}><boxGeometry args={[.5,.018,.01]}/><meshBasicMaterial color={accent}/></mesh>
      </group>)}
      {[-1.55,-.95,-.35,.35,.95,1.55].map((x,i)=><mesh key={x} position={[x,.35,backZ+face*.62]} rotation={[0,0,(i%2?-.16:.16)]}><boxGeometry args={[.22,.28,.035]}/><meshStandardMaterial color={["#e9c76f","#a5c5d2","#d9a9a4"][i%3]} roughness={.7}/></mesh>)}
    </group>}

    {room.id === "media" && <group>
      {/* Studio: broadcast camera, lens, softbox and acoustic treatment. */}
      <group position={[-1.55,0,backZ+face*.68]}>
        <mesh position={[0,.9,0]}><boxGeometry args={[.55,.62,.12]}/><meshStandardMaterial color="#202e38" metalness={.65}/></mesh>
        <mesh position={[0,.9,face*.075]}><circleGeometry args={[.17,32]}/><meshPhysicalMaterial color="#0c1a22" metalness={.75} roughness={.16}/></mesh>
        <mesh position={[0,.9,face*.09]}><circleGeometry args={[.105,32]}/><meshBasicMaterial color="#6bc9ed"/></mesh>
        <mesh position={[0,.48,0]}><cylinderGeometry args={[.035,.055,.78,12]}/><meshStandardMaterial color="#687a85" metalness={.7}/></mesh>
        {[-.2,.2].map(x=><mesh key={x} position={[x,.12,0]} rotation={[0,0,x*1.8]}><boxGeometry args={[.045,.34,.045]}/><meshStandardMaterial color="#687a85" metalness={.7}/></mesh>)}
      </group>
      <group position={[1.45,1.02,backZ+face*.62]}>
        <mesh><boxGeometry args={[.76,.9,.08]}/><meshStandardMaterial color="#f0e9d9" emissive="#f6e6c5" emissiveIntensity={.35} roughness={.5}/></mesh>
        <mesh position={[0,0,face*.05]}><planeGeometry args={[.6,.74]}/><meshBasicMaterial color="#fff2d5"/></mesh>
        <mesh position={[0,-.55,0]}><cylinderGeometry args={[.025,.035,.85,10]}/><meshStandardMaterial color="#526572" metalness={.65}/></mesh>
      </group>
      {[-1.8,-1.25,1.1,1.65].map((x)=><mesh key={x} position={[x,1.15,backZ+face*.105]}><boxGeometry args={[.18,.52,.08]}/><meshStandardMaterial color="#253642" roughness={.95}/></mesh>)}
    </group>}

    {room.id === "customer" && <group>
      {/* Client desk: welcoming reception console, service bell and waiting seats. */}
      <RoundedBox args={[1.7,.78,.42]} radius={.1} position={[0,.47,backZ+face*.62]}>
        <meshPhysicalMaterial color="#293b49" roughness={.32} metalness={.48} clearcoat={.8}/>
      </RoundedBox>
      <mesh position={[0,.88,backZ+face*.62]}><boxGeometry args={[1.72,.045,.45]}/><meshStandardMaterial color={accent} metalness={.45} roughness={.3}/></mesh>
      <mesh position={[0,.67,backZ+face*.84]}><planeGeometry args={[.92,.22]}/><meshBasicMaterial color="#9bd8e0"/></mesh>
      <mesh position={[.58,.94,backZ+face*.7]}><cylinderGeometry args={[.07,.09,.08,20]}/><meshStandardMaterial color="#d7bd82" metalness={.65}/></mesh>
      {[-1,1].map(x=><group key={x} position={[x*1.85,0,backZ+face*.82]}>
        <mesh position={[0,.34,0]}><RoundedBox args={[.66,.16,.62]} radius={.08}><meshStandardMaterial color="#9aacc0" roughness={.7}/></RoundedBox></mesh>
        <mesh position={[0,.67,-face*.22]}><RoundedBox args={[.66,.62,.13]} radius={.07}><meshStandardMaterial color="#b9c8d1" roughness={.75}/></RoundedBox></mesh>
        {[-.22,.22].map(z=><mesh key={z} position={[0,.12,z]}><cylinderGeometry args={[.025,.025,.24,10]}/><meshStandardMaterial color="#687781" metalness={.6}/></mesh>)}
      </group>)}
    </group>}

    {room.id === "technology" && <group>
      {/* Quality lab: precision inspection microscope, sample stage and instrument rack. */}
      <group position={[-1.7,0,backZ+face*.58]}>
        <mesh position={[0,.52,0]}><cylinderGeometry args={[.24,.28,.12,24]}/><meshStandardMaterial color="#657a83" metalness={.75}/></mesh>
        <mesh position={[0,.9,0]} rotation={[0,0,-.18]}><cylinderGeometry args={[.09,.13,.62,18]}/><meshStandardMaterial color="#c1d0d2" metalness={.68} roughness={.24}/></mesh>
        <mesh position={[.08,1.19,face*.08]} rotation={[0,0,-.55]}><cylinderGeometry args={[.065,.08,.32,18]}/><meshStandardMaterial color="#273c48" metalness={.72}/></mesh>
        <mesh position={[.08,1.36,face*.16]}><cylinderGeometry args={[.1,.1,.06,24]}/><meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={.18}/></mesh>
      </group>
      <group position={[1.55,0,backZ+face*.58]}>
        <RoundedBox args={[.72,1.1,.5]} radius={.06}><meshStandardMaterial color="#263b47" metalness={.6}/></RoundedBox>
        {[0,1,2].map(i=><mesh key={i} position={[0,.34-i*.3,face*.26]}><boxGeometry args={[.52,.018,.018]}/><meshBasicMaterial color={accent}/></mesh>)}
        <mesh position={[0,.58,face*.27]}><circleGeometry args={[.08,24]}/><meshBasicMaterial color="#69f2d4"/></mesh>
      </group>
      <mesh position={[0,.28,backZ+face*.56]}><boxGeometry args={[1.05,.12,.58]}/><meshStandardMaterial color="#b8c6c9" metalness={.52}/></mesh>
      {[-.32,0,.32].map(x=><mesh key={x} position={[x,.37,backZ+face*.7]}><cylinderGeometry args={[.09,.09,.09,20]}/><meshStandardMaterial color={["#c9d8dc","#d8c08c","#9bc9d2"][Math.round((x+.32)*3)]} metalness={.4}/></mesh>)}
    </group>}

    {room.id === "social" && <group>
      {/* Channel operations: on-air camera, ring light and acoustic wall panels. */}
      <group position={[-1.55,0,backZ+face*.65]}>
        <mesh position={[0,.85,0]}><boxGeometry args={[.42,.36,.3]}/><meshStandardMaterial color="#1b2d39" metalness={.7}/></mesh>
        <mesh position={[0,.85,face*.17]}><cylinderGeometry args={[.12,.12,.08,24]}/><meshStandardMaterial color="#101b25" metalness={.8}/></mesh>
        <mesh position={[0,.85,face*.22]}><circleGeometry args={[.075,24]}/><meshBasicMaterial color="#76d9f4"/></mesh>
        <mesh position={[0,.48,0]}><cylinderGeometry args={[.035,.045,.7,12]}/><meshStandardMaterial color="#71818a" metalness={.7}/></mesh>
      </group>
      <mesh position={[1.45,1.05,backZ+face*.56]}><torusGeometry args={[.42,.055,12,48]}/><meshStandardMaterial color="#d6c18f" metalness={.65} roughness={.24}/></mesh>
      <mesh position={[1.45,1.05,backZ+face*.56+face*.035]}><torusGeometry args={[.32,.025,10,48]}/><meshBasicMaterial color="#ffe6a8"/></mesh>
      {[-2.1,-1.45,-.8,.8,1.45,2.1].map((x,i)=><group key={x} position={[x,1.05,backZ+face*.12]}>
        <mesh><boxGeometry args={[.34,.58,.08]}/><meshStandardMaterial color={i%2?"#263b47":"#304957"} roughness={.96}/></mesh>
        <mesh position={[0,0,face*.045]}><boxGeometry args={[.12,.42,.012]}/><meshBasicMaterial color={accent} transparent opacity={.35}/></mesh>
      </group>)}
    </group>}
  </group>;
}


function makeTileTexture(grout: string, tile: string) {
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext("2d")!;ctx.fillStyle=grout;ctx.fillRect(0,0,512,512);
  for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=128){ctx.fillStyle=tile;ctx.fillRect(x+3,y+3,122,122);ctx.strokeStyle="rgba(255,255,255,.16)";ctx.lineWidth=2;ctx.strokeRect(x+6,y+6,116,116);ctx.fillStyle="rgba(255,255,255,.06)";ctx.fillRect(x+10,y+10,108,2);}
  const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,2);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}

function Room({ room }: { room: (typeof departments)[number] }) {
  const frontZ = room.side === "north" ? ROOM_D / 2 : -ROOM_D / 2;
  const backZ = -frontZ;
  const tileTexture = useMemo(() => makeTileTexture("#263944", room.color), [room.color]);
  const glassMaterial = <meshPhysicalMaterial color="#a8d8e2" transparent opacity={0.2} roughness={0.12} metalness={0.16} clearcoat={1} clearcoatRoughness={0.06} side={THREE.DoubleSide} depthWrite={false} />;
  return (
    <group position={room.position}>
      <RoundedBox args={[ROOM_W+0.18,.24,ROOM_D+.18]} radius={.16} smoothness={4} position={[0,-.015,0]} receiveShadow castShadow><meshStandardMaterial color="#172b37" roughness={.34} metalness={.66}/></RoundedBox>
      <mesh position={[0,.112,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[ROOM_W-.22,ROOM_D-.22]}/><meshPhysicalMaterial map={tileTexture} roughness={.29} metalness={.12} clearcoat={.55} clearcoatRoughness={.2}/></mesh>
      {/* Transparent architectural glass walls with slim alloy mullions. */}
      <mesh position={[0,WALL_H/2,backZ]}><boxGeometry args={[ROOM_W-.12,WALL_H-.08,.045]}/>{glassMaterial}</mesh>
      <mesh position={[0,.12,backZ]}><boxGeometry args={[ROOM_W-.12,.055,.12]}/><meshStandardMaterial color="#263e4b" metalness={.78} roughness={.24}/></mesh>
      <mesh position={[0,WALL_H-.035,backZ]}><boxGeometry args={[ROOM_W,.07,.15]}/><meshStandardMaterial color="#263e4b" metalness={.82} roughness={.2}/></mesh>
      {[-1,1].map(side=><group key={side} position={[side*(ROOM_W/2-.035),0,0]}>
        <mesh position={[0,WALL_H/2,0]}><boxGeometry args={[.045,WALL_H-.08,ROOM_D-.1]}/>{glassMaterial}</mesh>
        <mesh position={[0,.12,0]}><boxGeometry args={[.12,.055,ROOM_D-.08]}/><meshStandardMaterial color="#263e4b" metalness={.78} roughness={.24}/></mesh>
        <mesh position={[0,WALL_H-.035,0]}><boxGeometry args={[.15,.07,ROOM_D]}/><meshStandardMaterial color="#263e4b" metalness={.82} roughness={.2}/></mesh>
        <mesh position={[0,WALL_H/2,0]}><boxGeometry args={[.025,WALL_H-.16,.035]}/><meshStandardMaterial color={room.color} metalness={.48} roughness={.24}/></mesh>
      </group>)}
      {[-2.02,0,2.02].map(x=><mesh key={x} position={[x,WALL_H/2,backZ]}><boxGeometry args={[.035,WALL_H-.08,.07]}/><meshStandardMaterial color="#263e4b" metalness={.82} roughness={.2}/></mesh>)}
      <mesh position={[0,WALL_H-.13,backZ+(room.side==="north"?.035:-.035)]}><boxGeometry args={[ROOM_W-.28,.018,.012]}/><meshBasicMaterial color={room.color}/></mesh>
      {[-1, 1].map((side) => <mesh key={side} position={[side * (ROOM_W / 2 - 0.42), 0.145, frontZ + (room.side === "north" ? 0.38 : -0.38)]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.055, 20]} /><meshBasicMaterial color={room.color} />
      </mesh>)}
      <DepartmentFitout room={room} backZ={backZ} />
      {!room.locked && <>
        <Desk position={[-0.45, 0.09, room.side === "north" ? -0.55 : 0.45]} color={room.color} facing={room.side === "north" ? 0 : Math.PI} />
        
      </>}
      <mesh position={[0, 0.13, frontZ + (room.side === "north" ? 0.12 : -0.12)]}><boxGeometry args={[1.44, 0.035, 0.4]} /><meshBasicMaterial color={room.color} /></mesh>
    </group>
  );
}

function BilliardsTable() {
  return <group position={[.2,.14,1.5]}>
    <RoundedBox args={[2.55,.22,1.48]} radius={.13} smoothness={5} position={[0,.68,0]} castShadow receiveShadow><meshPhysicalMaterial color="#4b3022" roughness={.3} metalness={.18} clearcoat={.72}/></RoundedBox>
    <mesh position={[0,.805,0]}><boxGeometry args={[2.25,.055,1.18]}/><meshStandardMaterial color="#c3a06c" metalness={.42} roughness={.3}/></mesh>
    <mesh position={[0,.842,0]}><boxGeometry args={[2.12,.035,1.05]}/><meshStandardMaterial color="#17634f" roughness={.78}/></mesh>
    {[-1,1].map(x=><group key={x}><RoundedBox args={[.13,.13,1.2]} radius={.035} smoothness={3} position={[x*1.12,.88,0]}><meshStandardMaterial color="#70472d" roughness={.32}/></RoundedBox><mesh position={[x*1.045,.895,0]}><boxGeometry args={[.018,.045,1.02]}/><meshStandardMaterial color="#182c29"/></mesh></group>)}
    {[-1,1].map(z=><RoundedBox key={z} args={[2.22,.13,.13]} radius={.035} smoothness={3} position={[0,.88,z*.57]}><meshStandardMaterial color="#70472d" roughness={.32}/></RoundedBox>)}
    {[-1,0,1].flatMap(x=>[-1,1].map(z=><group key={x+":"+z} position={[x*1.08,.91,z*.55]}><mesh><cylinderGeometry args={[.095,.095,.035,28]}/><meshStandardMaterial color="#b58a4e" metalness={.78} roughness={.22}/></mesh><mesh position={[0,.02,0]}><cylinderGeometry args={[.067,.067,.04,28]}/><meshBasicMaterial color="#101b1b"/></mesh></group>))}
    {[-.72,-.36,0,.36,.72].map((x,i)=><mesh key={x} position={[x,.91,i%2?.12:-.1]}><sphereGeometry args={[.067,24,18]}/><meshPhysicalMaterial color={["#f2ead6","#d65b3c","#d8b64c","#315b9a","#eee2c6"][i]} roughness={.2} metalness={.12} clearcoat={.8}/></mesh>)}
    {[-.92,.92].flatMap(x=>[-.48,.48].map(z=><group key={x+":"+z} position={[x,.34,z]}><mesh><cylinderGeometry args={[.075,.105,.58,20]}/><meshStandardMaterial color="#4b3022" roughness={.3}/></mesh><mesh position={[0,-.28,0]}><cylinderGeometry args={[.11,.11,.045,20]}/><meshStandardMaterial color="#b58a4e" metalness={.65}/></mesh></group>))}
    <mesh position={[0,.28,0]}><boxGeometry args={[1.9,.07,.08]}/><meshStandardMaterial color="#533622"/></mesh>
  </group>;
}

function Lounge() {
  const w = 7.1; const d = 8.8; const h = 1.42; const opening = 1.45; const side = (d - opening) / 2;
  const loungeTiles = useMemo(() => makeTileTexture("#38291f", "#9b7658"), []);
  const brownGlass = <meshPhysicalMaterial color="#b88960" transparent opacity={0.25} roughness={0.14} metalness={0.12} clearcoat={1} side={THREE.DoubleSide} depthWrite={false}/>;
  return (
    <group position={[13.25, 0, 0]}>
      <RoundedBox args={[w+.18,.24,d+.18]} radius={.15} smoothness={4} position={[0,-.015,0]} receiveShadow castShadow><meshStandardMaterial color="#30251e" roughness={.35} metalness={.58}/></RoundedBox>
      <mesh position={[0,.112,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[w-.2,d-.2]}/><meshPhysicalMaterial map={loungeTiles} roughness={.3} metalness={.08} clearcoat={.5}/></mesh>
      <mesh position={[w/2,h/2,0]}><boxGeometry args={[.045,h-.08,d-.08]}/>{brownGlass}</mesh>
      <mesh position={[0,h/2,-d/2]}><boxGeometry args={[w-.08,h-.08,.045]}/>{brownGlass}</mesh>
      <mesh position={[0,h/2,d/2]}><boxGeometry args={[w-.08,h-.08,.045]}/>{brownGlass}</mesh>
      {[-1,1].map(v=><mesh key={v} position={[-w/2,h/2,v*(opening/2+side/2)]}><boxGeometry args={[.045,h-.08,side]}/>{brownGlass}</mesh>)}
      <mesh position={[w/2,h-.035,0]}><boxGeometry args={[.14,.07,d]}/><meshStandardMaterial color="#493426" metalness={.72} roughness={.25}/></mesh>
      <mesh position={[0,h-.035,-d/2]}><boxGeometry args={[w,.07,.14]}/><meshStandardMaterial color="#493426" metalness={.72} roughness={.25}/></mesh>
      {[-1,1].map(v=><mesh key={v} position={[v*(w/2-.03),h/2,0]}><boxGeometry args={[.035,h-.08,.045]}/><meshStandardMaterial color="#6f4b32" metalness={.72} roughness={.22}/></mesh>)}
      <BilliardsTable />
      {/* Heavy bag: reinforced ceiling mount, chain links, stitched leather shell and weighted base. */}
      <group position={[1.65,0,-2.25]}>
        <mesh position={[0,2.88,0]}><cylinderGeometry args={[.19,.19,.12,32]}/><meshStandardMaterial color="#5e6d70" metalness={.82} roughness={.22}/></mesh>
        <mesh position={[0,2.48,0]}><cylinderGeometry args={[.028,.028,.72,12]}/><meshStandardMaterial color="#9ba9a9" metalness={.9} roughness={.2}/></mesh>
        {[-.12,0,.12].map(x=><mesh key={x} position={[x,2.08,0]}><torusGeometry args={[.055,.012,8,16]}/><meshStandardMaterial color="#b6c3c0" metalness={.9}/></mesh>)}
        <mesh position={[0,1.43,0]}><cylinderGeometry args={[.34,.39,1.12,32]}/><meshPhysicalMaterial color="#75452f" roughness={.38} metalness={.08} clearcoat={.5}/></mesh>
        <mesh position={[0,2.0,0]}><sphereGeometry args={[.34,32,16,0,Math.PI*2,0,Math.PI/2]}/><meshPhysicalMaterial color="#8d5939" roughness={.4} clearcoat={.4}/></mesh>
        <mesh position={[0,.87,0]} rotation={[Math.PI,0,0]}><sphereGeometry args={[.39,32,16,0,Math.PI*2,0,Math.PI/2]}/><meshPhysicalMaterial color="#593522" roughness={.42}/></mesh>
        {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <mesh key={i} position={[Math.cos(a)*.345,1.43,Math.sin(a)*.345]}><boxGeometry args={[.012,.92,.012]}/><meshBasicMaterial color="#d3a77b" transparent opacity={.72}/></mesh>;})}
        {[1.02,1.82].map(y=><mesh key={y} position={[0,y,0]}><torusGeometry args={[.36,.018,8,40]}/><meshStandardMaterial color="#c69a65" metalness={.65} roughness={.28}/></mesh>)}
        <mesh position={[0,.82,0]}><cylinderGeometry args={[.25,.3,.09,32]}/><meshStandardMaterial color="#3c2b22" metalness={.45}/></mesh>
        <pointLight position={[0,1.5,.48]} color="#d99a6d" intensity={.32} distance={2}/>
      </group>
      {/* Lounge entrance furniture removed to leave the access zone clear. */}
      {/* Rest bunk removed to keep the lounge entrance unobstructed. */}
      {/* Two-bay robot charging dock with illuminated contact rails. */}
      <group position={[-2.45,0,-2.65]}>
        <RoundedBox args={[1.45,.24,.82]} radius={.12} smoothness={5} position={[0,.18,0]} castShadow><meshStandardMaterial color="#263b43" metalness={.72} roughness={.28}/></RoundedBox>
        <mesh position={[0,.315,0]}><boxGeometry args={[1.18,.035,.58]}/><meshStandardMaterial color="#101e27" metalness={.35} roughness={.42}/></mesh>
        {[-.38,.38].map(x=><group key={x} position={[x,.36,0]}>
          <mesh><cylinderGeometry args={[.19,.19,.035,32]}/><meshStandardMaterial color="#142b34" metalness={.65}/></mesh>
          <mesh position={[0,.025,0]}><torusGeometry args={[.145,.018,8,32]}/><meshStandardMaterial color="#55e5d4" emissive="#35d9d0" emissiveIntensity={1.1}/></mesh>
          <mesh position={[0,.13,-.2]}><boxGeometry args={[.12,.28,.06]}/><meshStandardMaterial color="#6e8589" metalness={.8}/></mesh>
        </group>)}
        <mesh position={[0,.34,.39]}><boxGeometry args={[.42,.035,.035]}/><meshBasicMaterial color="#62e9d8"/></mesh>
      </group>

    </group>
  );
}

function SideEngine({ side }: { side: -1 | 1 }) {
  const z = side * 6.65;
  const glow = side < 0 ? "#59dff5" : "#63e8d1";
  return (
    <group position={[13.25, 0, z]}>
      {/* Floor-mounted propulsion assembly: 1.42 units tall, matching the lounge glass walls. */}
      <RoundedBox args={[6.15,.14,3.55]} radius={.16} smoothness={5} position={[0,.182,0]} castShadow receiveShadow>
        <meshStandardMaterial color="#203846" metalness={.82} roughness={.3}/>
      </RoundedBox>
      <mesh position={[0,.263,0]}>
        <boxGeometry args={[5.82,.025,3.24]}/>
        <meshStandardMaterial color="#314e5c" metalness={.72} roughness={.34}/>
      </mesh>
      {/* Longitudinal turbine shaft, kept fully inside the side bay. */}
      <mesh position={[0,.762,0]} rotation={[0,0,Math.PI/2]} castShadow>
        <cylinderGeometry args={[.645,.645,5.48,40,1,true]}/>
        <meshPhysicalMaterial color="#425f6c" metalness={.9} roughness={.22} clearcoat={.7} side={THREE.DoubleSide}/>
      </mesh>
      <mesh position={[0,.762,0]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[.29,.29,5.22,32]}/>
        <meshStandardMaterial color="#102a38" metalness={.82} roughness={.2} emissive={glow} emissiveIntensity={.16}/>
      </mesh>
      <mesh position={[0,.762,0]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[.12,.12,5.34,24]}/>
        <meshBasicMaterial color={glow} transparent opacity={.82}/>
      </mesh>
      {[-2.78,2.78].map((x) => <group key={x} position={[x,.762,0]} rotation={[0,Math.PI/2,0]}>
        <mesh>
          <torusGeometry args={[.62,.105,12,40]}/>
          <meshStandardMaterial color="#8aaeba" metalness={.86} roughness={.2} emissive={glow} emissiveIntensity={.22}/>
        </mesh>
        <mesh>
          <torusGeometry args={[.43,.035,8,36]}/>
          <meshBasicMaterial color={glow}/>
        </mesh>
        <mesh rotation={[0,0,0]}>
          <circleGeometry args={[.34,32]}/>
          <meshBasicMaterial color="#0b1b27" transparent opacity={.92}/>
        </mesh>
        {Array.from({length:8},(_,i) => {
          const a = i * Math.PI / 4;
          return <mesh key={i} position={[0,Math.cos(a)*.34,Math.sin(a)*.34]} rotation={[a,0,0]}>
            <boxGeometry args={[.075,.13,.035]}/>
            <meshStandardMaterial color="#7896a2" metalness={.78} roughness={.25}/>
          </mesh>;
        })}
      </group>)}
      {[-2.35,-1.55,-.75,.75,1.55,2.35].map((x,i) => <mesh key={x} position={[x,.34,side*.0]} rotation={[0,0,0]}>
        <boxGeometry args={[.11,.32,2.72]}/>
        <meshStandardMaterial color={i%2 ? "#526f7c" : "#344e5b"} metalness={.78} roughness={.28}/>
      </mesh>)}
      {[-1,1].map((edge) => <mesh key={edge} position={[0,.29,edge*1.58]}>
        <boxGeometry args={[5.82,.08,.08]}/>
        <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={.48} metalness={.5}/>
      </mesh>)}
      <pointLight position={[0,.82,0]} color={glow} intensity={.8} distance={5}/>
    </group>
  );
}

function SideEngines() {
  return <group>
    <SideEngine side={-1}/>
    <SideEngine side={1}/>
  </group>;
}

function PowerConduits() {
  const systems = useMemo(() => ([-1, 1] as const).map((side) => {
    const points = [
      new THREE.Vector3(-10.12, .78, side * 8.05),
      new THREE.Vector3(-9.35, .78, side * 8.05),
      new THREE.Vector3(7.9, .78, side * 8.05),
      new THREE.Vector3(8.85, .78, side * 7.98),
      new THREE.Vector3(9.65, .78, side * 7.55),
      new THREE.Vector3(10.28, .78, side * 6.92),
      new THREE.Vector3(10.62, .78, side * 6.65),
      new THREE.Vector3(11.1, .78, side * 6.65)
    ];
    const main = new THREE.CatmullRomCurve3(points, false, "centripetal", .35);
    const upper = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p.x, p.y + .27, p.z)), false, "centripetal", .35);
    const lower = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p.x, p.y - .25, p.z + side * .24)), false, "centripetal", .35);
    return { side, main, upper, lower };
  }), []);
  return <group>
    {systems.map(({ side, main, upper, lower }) => <group key={side}>
      <mesh castShadow receiveShadow>
        <tubeGeometry args={[main, 120, .43, 18, false]} />
        <meshPhysicalMaterial color="#24485b" metalness={.88} roughness={.23} clearcoat={.9} />
      </mesh>
      <mesh>
        <tubeGeometry args={[main, 120, .31, 16, false]} />
        <meshStandardMaterial color="#102b3b" metalness={.82} roughness={.2} emissive={side < 0 ? "#174e69" : "#165b55"} emissiveIntensity={.35} />
      </mesh>
      <mesh><tubeGeometry args={[upper, 120, .055, 10, false]} /><meshBasicMaterial color={side < 0 ? "#63dcf5" : "#6be7cf"} /></mesh>
      <mesh><tubeGeometry args={[lower, 120, .075, 10, false]} /><meshStandardMaterial color="#8aaebc" metalness={.9} roughness={.2} /></mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const x = -8.2 + i * 1.9;
        return <group key={x} position={[x, .78, side * 8.05]}>
          <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[.445, .075, 10, 28]} /><meshStandardMaterial color="#8aaebb" metalness={.9} roughness={.2} /></mesh>
          <mesh position={[0, -.36, 0]}><boxGeometry args={[.22, .28, .2]} /><meshStandardMaterial color="#355667" metalness={.82} roughness={.28} /></mesh>
          <mesh position={[0, -.205, 0]}><boxGeometry args={[.42, .045, .34]} /><meshStandardMaterial color="#69d9dc" emissive="#2c9eaa" emissiveIntensity={.35} metalness={.72} /></mesh>
        </group>;
      })}
      <group position={[10.62, .78, side * 6.65]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[.54, .13, 14, 36]} /><meshStandardMaterial color="#9abac4" metalness={.92} roughness={.18} emissive="#24586a" emissiveIntensity={.22} /></mesh>
        <mesh><sphereGeometry args={[.22, 20, 16]} /><meshBasicMaterial color={side < 0 ? "#63dcf5" : "#6be7cf"} /></mesh>
      </group>
      <pointLight position={[2.5, 1.05, side * 8.05]} color={side < 0 ? "#43c9ed" : "#48d9bf"} intensity={.42} distance={7} />
    </group>)}
  </group>;
}


// Grid A* navigation over the office floor. Obstacles are authored from the scene geometry
// and inflated by the robot's collision radius; agents are intentionally not obstacles.
type NavRect = { minX:number; maxX:number; minZ:number; maxZ:number };
const NAV_CELL = 0.25;
const NAV_MIN_X = -16.75;
const NAV_MAX_X = 16.75;
const NAV_MIN_Z = -8.85;
const NAV_MAX_Z = 8.85;
const NAV_COLS = Math.floor((NAV_MAX_X-NAV_MIN_X)/NAV_CELL)+1;
const NAV_ROWS = Math.floor((NAV_MAX_Z-NAV_MIN_Z)/NAV_CELL)+1;
// Includes the robot's extended shoulder/arm envelope at its rendered 1.12 scale.
const NAV_AGENT_RADIUS = 0.46;
const navRects:NavRect[] = [];
const addNavRect=(cx:number,cz:number,w:number,d:number)=>navRects.push({minX:cx-w/2,maxX:cx+w/2,minZ:cz-d/2,maxZ:cz+d/2});
const addNavWall=(cx:number,cz:number,w:number,d:number)=>addNavRect(cx,cz,w,d);

// Static room walls and furniture. The open front of each room remains the valid doorway.
for(const room of departments){
  const north=room.side==="north";
  const halfW=ROOM_W/2;
  const halfD=ROOM_D/2;
  addNavWall(room.position[0]-halfW,room.position[2],.14,ROOM_D);
  addNavWall(room.position[0]+halfW,room.position[2],.14,ROOM_D);
  addNavWall(room.position[0],room.position[2]+(north?-halfD:halfD),ROOM_W,.14);
  const deskX=room.position[0]-.45;
  const deskZ=room.position[2]+(north?-.55:.45);
  addNavRect(deskX,deskZ,1.92,1.08);
  // Desk-mounted chair / pedestal.
  addNavRect(deskX,deskZ+(north?.88:-.88),.68,.72);
  // Rear fitout: the wall display, shelving and room-specific equipment.
  const rearZ=room.position[2]+(north?-1.56:1.56);
  addNavRect(room.position[0],rearZ,4.85,.92);
  const face=north?1:-1;
  const backZ=north?-ROOM_D/2:ROOM_D/2;
  if(room.id==="research"){
    for(const offset of [-1.95,1.95]) addNavRect(room.position[0]+offset,room.position[2]+backZ+face*.48,.92,.82);
    addNavRect(room.position[0],room.position[2]+backZ+face*.52,4.35,.5);
  }else if(room.id==="media"){
    addNavRect(room.position[0]-1.55,room.position[2]+backZ+face*.68,.82,.82);
    addNavRect(room.position[0]+1.45,room.position[2]+backZ+face*.62,1.02,.92);
  }else if(room.id==="customer"){
    addNavRect(room.position[0],room.position[2]+backZ+face*.62,2.0,.95);
    for(const offset of [-1.85,1.85]) addNavRect(room.position[0]+offset,room.position[2]+backZ+face*.82,.92,1.02);
  }else if(room.id==="technology"){
    addNavRect(room.position[0]-1.7,room.position[2]+backZ+face*.58,.82,.92);
    addNavRect(room.position[0]+1.55,room.position[2]+backZ+face*.58,1.02,.95);
    addNavRect(room.position[0],room.position[2]+backZ+face*.56,1.25,.82);
  }else if(room.id==="social"){
    addNavRect(room.position[0]-1.55,room.position[2]+backZ+face*.65,.78,.82);
    addNavRect(room.position[0]+1.45,room.position[2]+backZ+face*.56,1.02,.82);
  }
}
// Cockpit bulkheads, doorway and three command workstations (global coordinates).
addNavWall(-16.53,0,.2,17.72);
addNavWall(-13.16,-8.82,6.62,.16);
addNavWall(-13.16,8.82,6.62,.16);
addNavWall(-9.73,-6.25,.2,5.35);
addNavWall(-9.73,6.25,.2,5.35);
for(const z of [-5.55,0,5.55]){
  addNavRect(-12.69,z,1.96,2.58); // cockpit console and desk
  addNavRect(-10.89,z,1.04,1.08); // pilot chair and pedestal
}
// Central hub and lounge boundary / furniture.
const NAV_CIRCLES=[{x:0,z:0,r:2.02}];
addNavWall(16.8,0,.16,8.8);
addNavWall(13.25,-4.4,7.1,.16);
addNavWall(13.25,4.4,7.1,.16);
addNavWall(9.7,-2.56,.16,3.68);
addNavWall(9.7,2.56,.16,3.68);
addNavRect(13.45,1.5,2.85,1.78);       // billiards table and rails
NAV_CIRCLES.push({x:14.9,z:-2.25,r:.52}); // punching bag
addNavRect(10.8,-2.65,1.7,1.08);       // charging station
addNavRect(13.25,-6.65,1.2,1.2);       // side engine
addNavRect(13.25,6.65,1.2,1.2);

const navBlocked=(x:number,z:number)=>{
  if(x<NAV_MIN_X+NAV_AGENT_RADIUS||x>NAV_MAX_X-NAV_AGENT_RADIUS||z<NAV_MIN_Z+NAV_AGENT_RADIUS||z>NAV_MAX_Z-NAV_AGENT_RADIUS)return true;
  if(NAV_CIRCLES.some(circle=>(x-circle.x)**2+(z-circle.z)**2<(circle.r+NAV_AGENT_RADIUS)**2))return true;
  return navRects.some(rect=>x>=rect.minX-NAV_AGENT_RADIUS&&x<=rect.maxX+NAV_AGENT_RADIUS&&z>=rect.minZ-NAV_AGENT_RADIUS&&z<=rect.maxZ+NAV_AGENT_RADIUS);
};
const NAV_BLOCKED_CELLS=new Uint8Array(NAV_COLS*NAV_ROWS);
for(let row=0;row<NAV_ROWS;row++)for(let col=0;col<NAV_COLS;col++){
  if(navBlocked(NAV_MIN_X+col*NAV_CELL,NAV_MIN_Z+row*NAV_CELL))NAV_BLOCKED_CELLS[row*NAV_COLS+col]=1;
}
const navCellBlocked=(col:number,row:number)=>col<0||row<0||col>=NAV_COLS||row>=NAV_ROWS||NAV_BLOCKED_CELLS[row*NAV_COLS+col]===1;
const navIndex=(col:number,row:number)=>row*NAV_COLS+col;
const navCoords=(index:number)=>({col:index%NAV_COLS,row:Math.floor(index/NAV_COLS)});
const navWorld=(col:number,row:number)=>new THREE.Vector3(NAV_MIN_X+col*NAV_CELL,.16,NAV_MIN_Z+row*NAV_CELL);
const navCell=(point:THREE.Vector3)=>({
  col:THREE.MathUtils.clamp(Math.round((point.x-NAV_MIN_X)/NAV_CELL),0,NAV_COLS-1),
  row:THREE.MathUtils.clamp(Math.round((point.z-NAV_MIN_Z)/NAV_CELL),0,NAV_ROWS-1)
});
const nearestWalkable=(point:THREE.Vector3)=>{
  const origin=navCell(point);
  if(!navCellBlocked(origin.col,origin.row))return navIndex(origin.col,origin.row);
  for(let radius=1;radius<=16;radius++){
    let best=-1,bestDistance=Infinity;
    for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==radius)continue;
      const col=origin.col+dx,row=origin.row+dz;
      if(col<0||row<0||col>=NAV_COLS||row>=NAV_ROWS)continue;
      const candidate=navWorld(col,row);
      if(navCellBlocked(col,row))continue;
      const distance=(candidate.x-point.x)**2+(candidate.z-point.z)**2;
      if(distance<bestDistance){bestDistance=distance;best=navIndex(col,row);}
    }
    if(best>=0)return best;
  }
  return -1;
};
const navSegmentClear=(a:THREE.Vector3,b:THREE.Vector3)=>{
  const distance=a.distanceTo(b);
  const steps=Math.max(2,Math.ceil(distance/(NAV_CELL*.35)));
  for(let i=0;i<=steps;i++){
    const p=a.clone().lerp(b,i/steps);
    if(navBlocked(p.x,p.z))return false;
  }
  return true;
};
function findOfficePath(from:THREE.Vector3,to:THREE.Vector3){
  const startIndex=nearestWalkable(from),goalIndex=nearestWalkable(to);
  if(startIndex<0||goalIndex<0){console.warn("[AVP NAV] Start or goal is outside the walkable map.",{from:from.toArray(),to:to.toArray()});return [];}
  const total=NAV_COLS*NAV_ROWS;
  const gScore=new Float64Array(total);gScore.fill(Infinity);
  const cameFrom=new Int32Array(total);cameFrom.fill(-1);
  const closed=new Uint8Array(total);
  const open:{index:number;score:number}[]=[];
  const fScore=new Float64Array(total);fScore.fill(Infinity);
  const heuristic=(a:number,b:number)=>{
    const p=navCoords(a),q=navCoords(b);
    const dx=Math.abs(p.col-q.col),dz=Math.abs(p.row-q.row);
    return Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz);
  };
  // Heap entries keep an immutable score snapshot so improved nodes cannot corrupt heap order.
  const push=(index:number)=>{
    const entry={index,score:fScore[index]};
    open.push(entry);let i=open.length-1;
    while(i>0){const parent=(i-1)>>1;if(open[parent].score<=entry.score)break;open[i]=open[parent];i=parent;}
    open[i]=entry;
  };
  const pop=()=>{
    const first=open[0],last=open.pop()!;
    if(open.length){let i=0;while(true){const left=i*2+1,right=left+1;if(left>=open.length)break;let child=left;if(right<open.length&&open[right].score<open[left].score)child=right;if(last.score<=open[child].score)break;open[i]=open[child];i=child;}open[i]=last;}
    return first;
  };
  gScore[startIndex]=0;fScore[startIndex]=heuristic(startIndex,goalIndex);push(startIndex);
  const neighbors=[[-1,0,1],[1,0,1],[0,-1,1],[0,1,1],[-1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[1,-1,Math.SQRT2],[1,1,Math.SQRT2]] as const;
  let found=false;
  while(open.length){
    const entry=pop();
    const current=entry.index;
    if(entry.score>fScore[current]||closed[current])continue;
    if(current===goalIndex){found=true;break;}
    closed[current]=1;
    const {col,row}=navCoords(current);
    for(const [dx,dz,cost] of neighbors){
      const nc=col+dx,nr=row+dz;
      if(nc<0||nr<0||nc>=NAV_COLS||nr>=NAV_ROWS)continue;
      const next=navIndex(nc,nr);
      if(closed[next])continue;
      if(navCellBlocked(nc,nr))continue;
      if(dx!==0&&dz!==0){
        if(navCellBlocked(col+dx,row)||navCellBlocked(col,row+dz))continue;
      }
      const tentative=gScore[current]+cost;
      if(tentative>=gScore[next])continue;
      cameFrom[next]=current;gScore[next]=tentative;fScore[next]=tentative+heuristic(next,goalIndex);push(next);
    }
  }
  if(!found){console.warn("[AVP NAV] No collision-free route was found.",{from:from.toArray(),to:to.toArray()});return [];}
  const cells:number[]=[];
  for(let cursor=goalIndex;cursor!==-1;cursor=cameFrom[cursor]){cells.push(cursor);if(cursor===startIndex)break;}
  cells.reverse();
  const raw=cells.map(index=>{const p=navCoords(index);return navWorld(p.col,p.row);});
  const smooth:THREE.Vector3[]=[];
  let anchor=0;
  while(anchor<raw.length-1){
    let next=raw.length-1;
    while(next>anchor+1&&!navSegmentClear(raw[anchor],raw[next]))next--;
    smooth.push(raw[next]);anchor=next;
  }
  const start=from.clone();start.y=.16;
  const end=to.clone();end.y=.16;
  if(smooth.length>0&&!navSegmentClear(start,smooth[0])){
    console.warn("[AVP NAV] Start connector intersects an obstacle.",{from:from.toArray(),first:smooth[0].toArray()});
    return [];
  }
  if(navBlocked(end.x,end.z)){
    console.warn("[AVP NAV] Destination lies inside an obstacle.",{to:to.toArray()});
    return [];
  }
  const points=[start,...smooth.filter(p=>p.distanceTo(start)>.18)];
  const last=points[points.length-1];
  if(last.distanceTo(end)>.12){
    if(!navSegmentClear(last,end)){
      console.warn("[AVP NAV] Destination connector intersects an obstacle.",{last:last.toArray(),to:end.toArray()});
      return [];
    }
    points.push(end);
  }
  return points.length>1?points:(start.distanceTo(end)<=.08?[start,end]:[]);
}
// Agent stands at the former chair position, nudged slightly toward the workstation.
const roomHome=(room:(typeof departments)[number])=>new THREE.Vector3(
  room.position[0]-.45,.16,room.position[2]+(room.side==="north"?.31:-.41)
);
const roomVisitPoint=(room:(typeof departments)[number],variant:number)=>new THREE.Vector3(
  room.position[0]+[-1.45,-.25,1.15,.75,-1.0,.2][variant%6],.16,
  room.position[2]+(room.side==="north"?1.7:-1.7)
);
function buildHallRoute(from:THREE.Vector3,to:RoomId){
  const target=departments.find(item=>item.id===to);
  return findOfficePath(from,target?roomVisitPoint(target,Math.abs(Math.round(from.x*10))):from);
}
// Safe approach point outside the globe pedestal and the inflated collision envelope.
const HUB_PICKUP_POINT=new THREE.Vector3(2.9,.16,0);
const CLEANING_ZONES:THREE.Vector3[]=[
  // Cockpit: left aisle and clear centre passages, avoiding consoles and pilot chairs.
  ...[-7.2,-3,3,7.2].map(z=>new THREE.Vector3(-15.3,.16,z)),
  ...[-3,3].map(z=>new THREE.Vector3(-10.25,.16,z)),
  // Each department: both side lanes, first in the front section and then the centre aisle.
  ...departments.flatMap(room=>{
    const front=room.position[2]+(room.side==="north"?1.55:-1.55);
    const middle=room.position[2]+(room.side==="north"?.45:-.45);
    return [-2.35,2.35].flatMap(offset=>[
      new THREE.Vector3(room.position[0]+offset,.16,front),
      new THREE.Vector3(room.position[0]+offset,.16,middle)
    ]);
  }),
  // Main corridor: both sides of the hub and the outer passage.
  ...[[-9,0],[-6,0],[6,0],[9,0]].map(([x,z])=>new THREE.Vector3(x,.16,z)),
  // Leisure area: perimeter passes around the billiards table, punching bag and charging dock.
  ...[[10.45,.1],[10.45,3.85],[16.1,3.85],[16.1,-3.85],[11.7,-3.85]].map(([x,z])=>new THREE.Vector3(x,.16,z))
];
export const CLEANING_ZONE_COUNT=CLEANING_ZONES.length;

function HallCourier({ index, color, label, task, workTask, commandSignalKey, cleaningJob, onCleaningEvent, onNavigationError, onCommandReady, onWorkComplete, warningCount, onComplete, onSelect, selected, compact }: { index: number; color: string; label: string; task?: { to: RoomId; key: number }; workTask?: { agent: RoomId; key: number; taskId: string }; commandSignalKey: number | null; cleaningJob:CleaningJob|null; onCleaningEvent:(event:CleaningEvent)=>void; onNavigationError:(event:NavigationEvent)=>void; onCommandReady: (agent:RoomId)=>void; onWorkComplete: (key: number, taskId: string) => void; warningCount: number; onComplete: (key: number) => void; onSelect: (agent:RoomId)=>void; selected: boolean; compact: boolean }) {
  const root=useRef<THREE.Group>(null);
  const movementHold=useRef(true);
  const position=useRef(new THREE.Vector3());
  const route=useRef<THREE.Vector3[]>([]);
  const routeIndex=useRef(0);
  const waitUntil=useRef(0);
  const activeTaskKey=useRef<number|null>(null);
  const activeWorkKey=useRef<number|null>(null);
  const workUntil=useRef(0);
  const workReturning=useRef(false);
  const workStage=useRef<"idle"|"toDesk"|"starting"|"running"|"returningToDesk"|"finishing"|"done"|"routeFailed">("idle");
  const seenCommandSignal=useRef<number|null>(null);
  const returningForCommand=useRef(false);
  const commandPauseUntil=useRef(0);
  const loungeIndex=useRef(0);
  const cleaningCycleKey=useRef<number|null>(null);
  const cleaningState=useRef<"idle"|"toPickup"|"pickupWait"|"awaitSweep"|"toZone"|"zoneWait"|"toHub"|"dropWait"|"interruptedToHub"|"interruptedDropWait"|"routeFailed">("idle");
  const cleaningZoneIndex=useRef(0);
  const cleaningWaitUntil=useRef(0);
  const waitingCleaning=useRef(false);
  const waitingCleaningUntil=useRef(0);
  const [carryingVacuum,setCarryingVacuum]=useState(false);
  const destinationIndex=useRef<number|null>(null);
  const stopPhase=useRef<"destination"|"home"|null>(null);
  const idleMode=useRef<"working"|"toBreak"|"resting"|"returning"|"visiting"|"returningVisit"|"lounging">("working");
  const idleTargetRoom=useRef<RoomId|null>(null);
  const idleStarted=useRef(false);
  const workingUntil=useRef(0);
  const [gesture,setGesture]=useState<"handoff"|"receive"|null>(null);
  const [idleWalking,setIdleWalking]=useState(false);
  const idleWalkingState=(value:boolean)=>setIdleWalking(value);
  // 1.5x baseline movement speed (0.62 -> 0.93 world units/second).
  const speed=.93;
  const room=departments.find(item=>item.id===activeRobots[index])!;
  const home=useMemo(()=>roomHome(room),[room]);
  const desk=useMemo(()=>roomHome(room),[room]);
  const randomBetween=(min:number,max:number)=>min+Math.random()*(max-min);
  // Six distinct lounge loops. A* connects each stop around fixed lounge furniture.
  const loungeLoops:THREE.Vector3[][]=[
    [[10.45,.16,.1],[10.45,.16,3.85],[16.1,.16,3.85],[16.1,.16,-3.85],[11.7,.16,-3.85]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),
    [[10.45,.16,.1],[12.2,.16,3.85],[16.1,.16,2.95],[16.1,.16,-3.85],[12.0,.16,-3.85]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),
    [[10.45,.16,.1],[11.5,.16,3.85],[16.1,.16,3.85],[15.9,.16,-.1],[16.1,.16,-3.85]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),
    [[10.45,.16,.1],[12.0,.16,-.1],[11.8,.16,-3.85],[16.1,.16,-3.85],[16.1,.16,3.85]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),
    [[10.45,.16,.1],[10.45,.16,3.85],[14.5,.16,3.85],[16.1,.16,-3.85],[11.9,.16,-3.85]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),
    [[10.45,.16,.1],[11.7,.16,-3.85],[16.1,.16,-3.85],[16.1,.16,3.85],[12.0,.16,3.85]].map(([x,y,z])=>new THREE.Vector3(x,y,z))
  ];
  const loungeRoute=(from:THREE.Vector3, returning:boolean)=>{
    if(returning)return findOfficePath(from,home);
    const points=loungeLoops[index];
    const target=points[loungeIndex.current%points.length];
    loungeIndex.current=(loungeIndex.current+1)%points.length;
    return findOfficePath(from,target);
  };
  const installRoute=(next:THREE.Vector3[],from:THREE.Vector3,to:THREE.Vector3,reason:string)=>{
    if(next.length<2){
      onNavigationError({agent:activeRobots[index],reason,from:from.toArray() as [number,number,number],to:to.toArray() as [number,number,number]});
      route.current=[];routeIndex.current=0;idleWalkingState(false);
      return false;
    }
    route.current=next;routeIndex.current=1;
    return true;
  };
  const beginCommandReturn=()=>{
    returningForCommand.current=true;
    commandPauseUntil.current=0;
    idleStarted.current=false;
    const from=position.current.clone();
    if(!installRoute(findOfficePath(from,desk),from,desk,"Quay về workstation"))commandPauseUntil.current=-1;
    setGesture(null);
  };
  const beginLoungeAfterDesk=()=>{
    returningForCommand.current=false;commandPauseUntil.current=0;
    idleMode.current="toBreak";idleTargetRoom.current=null;idleStarted.current=true;
    const from=position.current.clone(),next=loungeRoute(from,false),to=next[next.length-1]??from;
    if(!installRoute(next,from,to,"Đi tới khu giải trí")){idleMode.current="working";workingUntil.current=0;}
    workingUntil.current=0;setGesture(null);
  };

  useEffect(()=>{
    if(position.current.lengthSq()<.001) position.current.copy(home);
    const self=activeRobots[index];
    if(cleaningJob?.agent===self){
      waitingCleaning.current=false;
      if(cleaningCycleKey.current!==cleaningJob.cycleKey){
        cleaningCycleKey.current=cleaningJob.cycleKey;
        cleaningZoneIndex.current=0;
        cleaningState.current="toPickup";
        cleaningWaitUntil.current=0;
        const from=position.current.clone();
        if(installRoute(findOfficePath(from,HUB_PICKUP_POINT),from,HUB_PICKUP_POINT,"Đến quả địa cầu nhận máy hút bụi")){
          cleaningState.current="toPickup";
        }else{
          cleaningState.current="routeFailed";
        }
        returningForCommand.current=false;
        idleStarted.current=false;
        setGesture(null);
      }else if(cleaningJob.phase==="sweeping" && cleaningState.current==="awaitSweep"){
        cleaningZoneIndex.current=cleaningJob.zoneIndex;
        const zone=CLEANING_ZONES[cleaningJob.zoneIndex];
        const from=position.current.clone();
        if(zone&&installRoute(findOfficePath(from,zone),from,zone,`Vệ sinh khu vực ${cleaningJob.zoneIndex+1}`)){
          cleaningState.current="toZone";cleaningWaitUntil.current=0;
        }else{
          cleaningState.current="routeFailed";
        }
      }else if(cleaningJob.phase==="returning" && cleaningState.current!=="toHub" && cleaningState.current!=="dropWait"){
        const from=position.current.clone();
        if(installRoute(findOfficePath(from,HUB_PICKUP_POINT),from,HUB_PICKUP_POINT,"Quay về quả địa cầu trả máy hút bụi")){
          cleaningState.current="toHub";cleaningWaitUntil.current=0;
        }else{
          cleaningState.current="routeFailed";
        }
      }
    }else if(cleaningJob && cleaningJob.agent!==self && !task && !workTask){
      if(commandSignalKey!==null)seenCommandSignal.current=commandSignalKey;
      returningForCommand.current=false;commandPauseUntil.current=0;
      if(cleaningState.current!=="idle" && !carryingVacuum){
        cleaningState.current="idle";cleaningCycleKey.current=null;route.current=[];routeIndex.current=0;
      }
      if(!waitingCleaning.current){
        waitingCleaning.current=true;
        const from=position.current.clone(),next=loungeRoute(from,false),goal=next[next.length-1]??from;
        waitingCleaningUntil.current=0;
        if(!installRoute(next,from,goal,"Agent chờ lượt vệ sinh trong khu giải trí")){
          waitingCleaningUntil.current=-1;
        }
      }
    }else if(!cleaningJob){
      waitingCleaning.current=false;
      if(cleaningState.current!=="idle"){
        if(carryingVacuum){
          cleaningState.current="interruptedToHub";
          const from=position.current.clone();
          if(installRoute(findOfficePath(from,HUB_PICKUP_POINT),from,HUB_PICKUP_POINT,"Khẩn cấp trả máy hút bụi")){
            cleaningState.current="interruptedToHub";cleaningWaitUntil.current=0;
          }else{
            cleaningState.current="routeFailed";
          }
        }else{
          cleaningState.current="idle";cleaningCycleKey.current=null;route.current=[];routeIndex.current=0;
          if(commandSignalKey!==null && seenCommandSignal.current!==commandSignalKey && !task && !workTask){
            seenCommandSignal.current=commandSignalKey;
            beginCommandReturn();
          }
        }
      }
    }
    if(workTask && activeWorkKey.current!==workTask.key && !task){
      returningForCommand.current=false;commandPauseUntil.current=0;
      activeWorkKey.current=workTask.key;
      workStage.current="toDesk";
      idleMode.current="working";idleTargetRoom.current=null;
      idleStarted.current=false;
      const from=position.current.clone();
      if(!installRoute(findOfficePath(from,desk),from,desk,"Đến workstation nhận nhiệm vụ")){
        workStage.current="routeFailed";
      }else{
        workStage.current="toDesk";
      }
      workUntil.current=0;
      workReturning.current=false;
      idleWalkingState(true);
      setGesture(null);
    }
    if(!workTask && activeWorkKey.current!==null){
      activeWorkKey.current=null;workUntil.current=0;workStage.current="idle";
      if(idleMode.current!=="toBreak"){
        route.current=[];routeIndex.current=0;idleStarted.current=false;
      }
    }
    if(commandSignalKey!==null && seenCommandSignal.current!==commandSignalKey && !task && !workTask && cleaningState.current==="idle" && !carryingVacuum){
      seenCommandSignal.current=commandSignalKey;
      beginCommandReturn();
    }
    if(task && activeTaskKey.current!==task.key){
      activeTaskKey.current=task.key;
      const targetRoom=departments.find(item=>item.id===task.to);
      const destination=targetRoom?roomVisitPoint(targetRoom,Math.abs(Math.round(position.current.x*10))):position.current.clone();
      const outward=buildHallRoute(position.current,task.to);
      if(outward.length<2){
        route.current=[];routeIndex.current=0;
        onNavigationError({agent:activeRobots[index],reason:`Di chuyển tới phòng ${task.to}`,from:position.current.toArray() as [number,number,number],to:destination.toArray() as [number,number,number]});
      }else{
        route.current=[...outward,...outward.slice(0,-1).reverse().map(point=>point.clone())];
        destinationIndex.current=outward.length-1;
        routeIndex.current=1;
      }
      waitUntil.current=0;
      stopPhase.current=null;
      setGesture(null);
      setIdleWalking(false);
    }else if(!task && activeTaskKey.current!==null){
      activeTaskKey.current=null;
      destinationIndex.current=null;
      route.current=[];
      routeIndex.current=0;
      waitUntil.current=0;
      stopPhase.current=null;
      setGesture(null);
      idleStarted.current=false;
    }
  },[task?.key,task?.to,workTask?.key,commandSignalKey,cleaningJob?.cycleKey,cleaningJob?.agent,cleaningJob?.phase,cleaningJob?.zoneIndex,carryingVacuum,index,home,desk]);

  useFrame(({clock},delta)=>{
    if(!root.current)return;
    // TEMPORARY HOLD: suspend every autonomous route, handoff walk and leisure loop.
    // Keep each Agent anchored at its workstation until movement rules are reintroduced.
    if(movementHold.current){
      root.current.position.set(home.x, home.y + Math.abs(Math.sin(clock.getElapsedTime()*1.7+index))*.018, home.z);
      root.current.rotation.y = 0; // Facing is applied once by the nested Robot component.
      return;
    }
    const now=clock.getElapsedTime();
    const advanceCleaningRoute=(arrivalState:"pickupWait"|"zoneWait"|"dropWait"|"interruptedDropWait")=>{
      const target=route.current[routeIndex.current];
      const goal=arrivalState==="zoneWait"?(CLEANING_ZONES[cleaningZoneIndex.current]??position.current):HUB_PICKUP_POINT;
      if(!target){
        cleaningState.current="routeFailed";route.current=[];routeIndex.current=0;
        onNavigationError({agent:activeRobots[index],reason:"Lộ trình vệ sinh bị thiếu waypoint",from:position.current.toArray() as [number,number,number],to:goal.toArray() as [number,number,number]});
        return;
      }
      const direction=target.clone().sub(position.current),distance=direction.length();
      if(distance<.07){
        position.current.copy(target);routeIndex.current++;
        if(routeIndex.current>=route.current.length){
          route.current=[];routeIndex.current=0;cleaningState.current=arrivalState;
          if(arrivalState==="zoneWait"){
            // Sweep continuously through each zone: no 3s dwell and no receive gesture.
            cleaningWaitUntil.current=now;
            setGesture(null);
          }else{
            // Only pickup/drop-off at Boss AI use the 3s interaction pause.
            root.current!.rotation.y=-Math.PI/2;
            cleaningWaitUntil.current=now+3;
            setGesture("receive");
          }
          setIdleWalking(false);
        }
      }else{
        direction.normalize();position.current.addScaledVector(direction,Math.min(distance,speed*delta));
        root.current!.rotation.y=Math.atan2(direction.x,direction.z);
      }
    };
    if(cleaningState.current!=="idle"){
      switch(cleaningState.current){
        case "toPickup": advanceCleaningRoute("pickupWait"); break;
        case "pickupWait":
          if(now>=cleaningWaitUntil.current){
            cleaningWaitUntil.current=0;
            // The tool appears only after the Agent has stood at Boss AI for the full 3 seconds.
            setCarryingVacuum(true);cleaningState.current="awaitSweep";
            onCleaningEvent({cycleKey:cleaningCycleKey.current!,agent:activeRobots[index],type:"picked"});
          }
          break;
        case "awaitSweep":
          break;
        case "toZone": advanceCleaningRoute("zoneWait"); break;
        case "zoneWait":
          if(now>=cleaningWaitUntil.current){
            cleaningWaitUntil.current=0;cleaningState.current="awaitSweep";
            onCleaningEvent({cycleKey:cleaningCycleKey.current!,agent:activeRobots[index],type:"zone-complete",zoneIndex:cleaningZoneIndex.current});
          }
          break;
        case "toHub": advanceCleaningRoute("dropWait"); break;
        case "interruptedToHub": advanceCleaningRoute("interruptedDropWait"); break;
        case "dropWait":
        case "interruptedDropWait":
          if(now>=cleaningWaitUntil.current){
            const interrupted=cleaningState.current==="interruptedDropWait";
            cleaningWaitUntil.current=0;setCarryingVacuum(false);setGesture(null);
            const cycleKey=cleaningCycleKey.current!;
            cleaningState.current="idle";cleaningCycleKey.current=null;route.current=[];routeIndex.current=0;
            onCleaningEvent({cycleKey,agent:activeRobots[index],type:interrupted?"interrupted-return":"returned"});
            if(interrupted && commandSignalKey!==null && seenCommandSignal.current!==commandSignalKey){
              seenCommandSignal.current=commandSignalKey;beginCommandReturn();
            }
          }
          break;
        case "routeFailed":
          break;
      }
      root.current.position.copy(position.current);
      root.current.position.y+=Math.abs(Math.sin(now*3.8+index))*.02;
      return;
    }
    if(waitingCleaning.current){
      if(waitingCleaningUntil.current<0){
        root.current.position.copy(position.current);
        return;
      }
      if(route.current.length>1 && routeIndex.current<route.current.length){
        const target=route.current[routeIndex.current];
        const direction=target.clone().sub(position.current),distance=direction.length();
        if(distance<.07){
          position.current.copy(target);routeIndex.current++;
          if(routeIndex.current>=route.current.length){
            route.current=[];routeIndex.current=0;waitingCleaningUntil.current=now+20;setIdleWalking(false);
          }
        }else{
          direction.normalize();position.current.addScaledVector(direction,Math.min(distance,speed*delta));
          root.current.rotation.y=Math.atan2(direction.x,direction.z);
        }
      }else if(waitingCleaningUntil.current===0 || now>=waitingCleaningUntil.current){
        const from=position.current.clone(),next=loungeRoute(from,false),goal=next[next.length-1]??from;
        waitingCleaningUntil.current=0;
        if(!installRoute(next,from,goal,"Agent tiếp tục tuyến giải trí trong khi chờ vệ sinh")){
          waitingCleaningUntil.current=-1;
        }
      }
      root.current.position.copy(position.current);
      root.current.position.y+=Math.abs(Math.sin(now*3.1+index*1.7))*.018;
      return;
    }
    if(workTask && !task && workStage.current==="routeFailed"){
      root.current.position.copy(position.current);
      return;
    }
    if(workTask && !task && (workStage.current==="toDesk" || workStage.current==="starting" || workStage.current==="returningToDesk" || workStage.current==="finishing")){
      if(workStage.current==="toDesk" || workStage.current==="returningToDesk"){
        if(route.current.length>1 && routeIndex.current<route.current.length){
          const target=route.current[routeIndex.current];
          if(target){
            const direction=target.clone().sub(position.current),distance=direction.length();
            if(distance<.07){
              position.current.copy(target);routeIndex.current++;
              if(routeIndex.current>=route.current.length){
                route.current=[];routeIndex.current=0;
                workStage.current=workStage.current==="toDesk"?"starting":"finishing";
                workUntil.current=now+3;setGesture("receive");setIdleWalking(false);
              }
            }else{
              direction.normalize();position.current.addScaledVector(direction,Math.min(distance,speed*delta));
              root.current.rotation.y=Math.atan2(direction.x,direction.z);
            }
          }
        }else{
          workStage.current=workStage.current==="toDesk"?"starting":"finishing";
          workUntil.current=now+3;setGesture("receive");setIdleWalking(false);
        }
      }else if(workStage.current==="starting" && now>=workUntil.current){
        workStage.current="running";workUntil.current=now+300;
        onCommandReady(activeRobots[index]);setGesture(null);idleStarted.current=false;workingUntil.current=now+randomBetween(3,12);
      }else if(workStage.current==="finishing" && now>=workUntil.current){
        workStage.current="done";setGesture(null);
        onCommandReady(activeRobots[index]);
        onWorkComplete(workTask.key,workTask.taskId);
        beginLoungeAfterDesk();
      }
      root.current.position.copy(position.current);root.current.position.y+=Math.abs(Math.sin(now*3.8+index))*.02;return;
    }
    if(workTask && !task && workStage.current==="running" && now>=workUntil.current && activeWorkKey.current===workTask.key){
      workStage.current="returningToDesk";
      const from=position.current.clone();
      if(!installRoute(findOfficePath(from,desk),from,desk,"Quay về workstation sau xử lý")){
        workStage.current="routeFailed";
      }else setIdleWalking(true);
      setGesture(null);
    }
    if(returningForCommand.current && commandPauseUntil.current<0){
      root.current.position.copy(position.current);
      return;
    }
    if(returningForCommand.current){
      if(route.current.length>1 && routeIndex.current<route.current.length){
        const target=route.current[routeIndex.current];
        const direction=target.clone().sub(position.current),distance=direction.length();
        if(distance<.07){
          position.current.copy(target);routeIndex.current++;
          if(routeIndex.current>=route.current.length){
            route.current=[];routeIndex.current=0;commandPauseUntil.current=now+3;setGesture("receive");setIdleWalking(false);
          }
        }else{
          direction.normalize();position.current.addScaledVector(direction,Math.min(distance,speed*delta));
          root.current.rotation.y=Math.atan2(direction.x,direction.z);setIdleWalking(true);
        }
      }else if(commandPauseUntil.current===0){
        commandPauseUntil.current=now+3;setGesture("receive");setIdleWalking(false);
      }else if(now>=commandPauseUntil.current){
        onCommandReady(activeRobots[index]);
        beginLoungeAfterDesk();
      }
      root.current.position.copy(position.current);root.current.position.y+=Math.abs(Math.sin(now*3.8+index))*.02;return;
    }
    if(task){
      if(route.current.length<2){root.current.position.copy(position.current);return;}
      if(now<waitUntil.current){root.current.position.copy(position.current);return;}
      if(waitUntil.current>0){
        waitUntil.current=0;
        if(stopPhase.current==="destination"){stopPhase.current=null;setGesture(null);}
        else if(stopPhase.current==="home"){
          stopPhase.current=null;setGesture(null);
          if(activeTaskKey.current===task.key){onComplete(task.key);return;}
        }
      }
      const target=route.current[routeIndex.current];
      if(!target)return;
      const direction=target.clone().sub(position.current),distance=direction.length();
      if(distance<.055){
        position.current.copy(target);
        const reached=routeIndex.current++;
        if(activeTaskKey.current!==null&&reached===destinationIndex.current){
          stopPhase.current="destination";setGesture("handoff");waitUntil.current=now+3;
        }else if(activeTaskKey.current!==null&&routeIndex.current>=route.current.length){
          stopPhase.current="home";setGesture("receive");waitUntil.current=now+3;
        }
        if(routeIndex.current>=route.current.length && stopPhase.current!=="home"){
          stopPhase.current="home";setGesture("receive");waitUntil.current=now+3;
        }
      }else{
        const step=Math.min(distance,speed*delta);direction.normalize();
        position.current.addScaledVector(direction,step);
        root.current.position.copy(position.current);
        root.current.rotation.y=Math.atan2(direction.x,direction.z);
        root.current.position.y+=Math.abs(Math.sin(now*4+index))*.022;
      }
      return;
    }

    // Ambient office life: each robot follows its own work/rest cycle.
    if(!idleStarted.current){
      idleStarted.current=true;
      idleMode.current="working";
      workingUntil.current=now+randomBetween(8,90);
      route.current=[];
      routeIndex.current=0;
      setIdleWalking(false);
    }
    if(now>=workingUntil.current && route.current.length===0){
      if(idleMode.current==="working"){
        const otherRooms=departments.map(item=>item.id).filter(id=>id!==activeRobots[index]);
        if(Math.random()<.72 && otherRooms.length){
          const destination=otherRooms[Math.floor(Math.random()*otherRooms.length)];
          const targetRoom=departments.find(item=>item.id===destination)!;
          const goal=roomVisitPoint(targetRoom,Math.abs(Math.round(position.current.x*10)));
          idleTargetRoom.current=destination;
          idleMode.current="visiting";
          if(!installRoute(buildHallRoute(position.current,destination),position.current,goal,`Ghé phòng ${destination}`)){
            idleMode.current="working";idleTargetRoom.current=null;workingUntil.current=now+3;
          }else setIdleWalking(true);
        }else{
          idleTargetRoom.current=null;
          idleMode.current="toBreak";
          const from=position.current.clone(),next=loungeRoute(from,false),goal=next[next.length-1]??from;
          if(!installRoute(next,from,goal,"Đi tới khu giải trí")){
            idleMode.current="working";workingUntil.current=now+3;
          }
        }
      }else if(idleMode.current==="resting"){
        if(idleTargetRoom.current){
          idleMode.current="returningVisit";
          const from=position.current.clone();
          if(!installRoute(findOfficePath(from,home),from,home,"Quay lại khu vực văn phòng")){
            idleMode.current="working";idleTargetRoom.current=null;workingUntil.current=now+3;
          }else setIdleWalking(true);
        }else if(position.current.x>9){
          idleMode.current="lounging";
          const from=position.current.clone(),next=loungeRoute(from,false),goal=next[next.length-1]??from;
          if(!installRoute(next,from,goal,"Di chuyển trong khu giải trí")){
            idleMode.current="resting";workingUntil.current=now+20;
          }
        }else{
          idleMode.current="working";
          workingUntil.current=now+randomBetween(8,45);
          setIdleWalking(false);
        }
      }else if(idleMode.current==="toBreak"){
        idleMode.current="resting";
        workingUntil.current=now+20;
        setIdleWalking(false);
      }else{
        idleMode.current="working";
        workingUntil.current=now+3;
        setIdleWalking(false);
      }
    }
    if(route.current.length>1){
      const target=route.current[routeIndex.current];
      if(target){
        const direction=target.clone().sub(position.current),distance=direction.length();
        if(distance<.07){
          position.current.copy(target);
          routeIndex.current++;
          if(routeIndex.current>=route.current.length){
            route.current=[];
            routeIndex.current=0;
            if(idleMode.current==="toBreak" || idleMode.current==="lounging"){
              idleMode.current="resting";
              workingUntil.current=now+20;
            }else if(idleMode.current==="visiting"){
              idleMode.current="resting";
              workingUntil.current=now+3;
            }else if(idleMode.current==="returning" || idleMode.current==="returningVisit"){
              idleMode.current="working";
              idleTargetRoom.current=null;
              workingUntil.current=now+3;
            }
            setIdleWalking(false);
          }
        }else{
          direction.normalize();
          position.current.addScaledVector(direction,Math.min(distance,speed*delta));
          root.current.rotation.y=Math.atan2(direction.x,direction.z);
        }
      }
    }
    root.current.position.copy(position.current);
    root.current.position.y+=Math.abs(Math.sin(now*3.1+index*1.7))*.018;
  });
  const isWorking=Boolean(task)||(!idleWalking&&idleMode.current==="working");
  return <group ref={root} position={[home.x,home.y,home.z]}><Robot position={[0,0,0]} color={color} label={label} facing={room.side === "north" ? Math.PI : 0} selected={selected} onClick={()=>onSelect(activeRobots[index])} walking={false} working={Boolean(task)||isWorking} cleaning={false} showLabel={!compact} warningCount={warningCount} gesture={gesture}/></group>;
}

function makeGlobeTexture() {
  const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext("2d")!;
  const bg=ctx.createLinearGradient(0,0,0,512);bg.addColorStop(0,"#17627b");bg.addColorStop(.5,"#0c4564");bg.addColorStop(1,"#082b49");
  ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512);
  ctx.strokeStyle="rgba(140,236,235,.24)";ctx.lineWidth=1;
  for(let y=0;y<=512;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1024,y);ctx.stroke();}
  for(let x=0;x<=1024;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,512);ctx.stroke();}
  const land="#66c8a8";ctx.fillStyle=land;
  const shapes=[
    [[90,95],[135,58],[195,65],[224,102],[205,145],[175,168],[160,220],[128,205],[110,155]],
    [[205,230],[245,250],[260,302],[240,370],[215,420],[190,365],[178,300]],
    [[390,95],[440,72],[490,92],[512,132],[480,155],[450,142],[430,180],[395,145]],
    [[440,178],[485,190],[510,250],[488,330],[455,385],[430,320],[415,245]],
    [[510,85],[575,55],[660,70],[720,110],[700,150],[635,160],[590,140],[550,175],[510,140]],
    [[590,185],[655,170],[710,205],[725,270],[680,300],[640,265],[600,245]],
    [[760,330],[810,310],[850,335],[835,380],[790,390]],
    [[850,95],[900,82],[935,115],[910,150],[870,145]]
  ];
  for(const pts of shapes){ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fill();ctx.strokeStyle="rgba(204,255,231,.38)";ctx.stroke();}
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}

function DepartmentSignalBurst({ signalKey, priority = false }: { signalKey: number; priority?: boolean }) {
  const particles = useRef<THREE.Mesh[]>([]);
  const startedAt = useRef(0);
  const paths = useMemo(() => departments.map((room) => {
    const north = room.side === "north";
    return {
      curve: new THREE.CubicBezierCurve3(
        new THREE.Vector3(0, 2.4, 0),
        new THREE.Vector3(room.position[0] * 0.18, 4.1, room.position[2] * 0.18),
        new THREE.Vector3(room.position[0] * 0.82, 2.5, room.position[2] * 0.82),
        new THREE.Vector3(room.position[0] - 0.43, 1.16, room.position[2] + (north ? -0.82 : 0.18))
      ),
      color: priority ? "#ff2020" : room.color
    };
  }), []);
  useEffect(() => { startedAt.current = 0; }, [signalKey]);
  useFrame(({ clock }) => {
    if (!startedAt.current) startedAt.current = clock.getElapsedTime();
    const elapsed = clock.getElapsedTime() - startedAt.current;
    paths.forEach((path, roomIndex) => {
      for (let i = 0; i < 7; i++) {
        const mesh = particles.current[roomIndex * 7 + i];
        if (!mesh) continue;
        const progress = THREE.MathUtils.clamp((elapsed - i * 0.035) / 2.2, 0, 1);
        mesh.position.copy(path.curve.getPoint(progress));
        const material = mesh.material as THREE.MeshBasicMaterial;
        material.opacity = progress >= 1 ? 0 : Math.min(1, 0.3 + Math.sin(progress * Math.PI) * 0.7);
        mesh.scale.setScalar(0.65 + Math.sin((elapsed * 9) + i) * 0.18);
      }
    });
  });
  return <group>
    {paths.map((path, roomIndex) => Array.from({ length: 7 }, (_, i) => (
      <mesh key={`${roomIndex}-${i}`} ref={(node) => { if (node) particles.current[roomIndex * 7 + i] = node; }}>
        <sphereGeometry args={[0.06, 12, 10]} />
        <meshBasicMaterial color={path.color} transparent opacity={0} toneMapped={false} />
      </mesh>
    )))}
  </group>;
}

function AIProjection({ stage, actorPosition, actorYaw }: { stage: AiViewStage; actorPosition: { current: THREE.Vector3 }; actorYaw: { current: number } }) {
  const root = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const lastActorPosition = useRef(new THREE.Vector3(999, 0, 999));
  const walkPhase = useRef(0);
  const startedAt = useRef(0);
  useEffect(() => { startedAt.current = 0; lastActorPosition.current.copy(actorPosition.current); walkPhase.current = 0; }, [stage, actorPosition]);
  useFrame(({ clock }, delta) => {
    const group = root.current;
    if (!group) return;
    const now = clock.getElapsedTime();
    if (!startedAt.current) startedAt.current = now;
    const elapsed = now - startedAt.current;
    const appearing = stage === "revealing";
    const disappearing = stage === "despawning";
    const progress = appearing ? THREE.MathUtils.clamp(elapsed / 2.2, 0, 1)
      : disappearing ? 1 - THREE.MathUtils.clamp(elapsed / 1.1, 0, 1) : 1;
    const glitch = (appearing && progress < 0.96) || (disappearing && progress > 0.04);
    const moved = lastActorPosition.current.distanceToSquared(actorPosition.current) > 0.000002;
    if (moved) walkPhase.current += delta * 10.5;
    else walkPhase.current *= Math.max(0, 1 - delta * 8);
    lastActorPosition.current.copy(actorPosition.current);
    const stride = moved ? Math.sin(walkPhase.current) * 0.48 : 0;
    if (leftArm.current) leftArm.current.rotation.x = stride;
    if (rightArm.current) rightArm.current.rotation.x = -stride;
    if (leftLeg.current) leftLeg.current.rotation.x = -stride;
    if (rightLeg.current) rightLeg.current.rotation.x = stride;
    group.visible = progress > 0.005;
    group.scale.setScalar(0.25 + progress * 0.75);
    group.position.copy(actorPosition.current);
    group.position.x += glitch ? Math.sin(now * 57) * 0.035 * (1 - progress * 0.45) : 0;
    group.position.y += (moved ? Math.abs(stride) * 0.018 : 0) + (glitch ? Math.sin(now * 39) * 0.012 : 0);
    group.rotation.set(0, actorYaw.current + Math.PI, 0);
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      mats.forEach((material) => {
        const mat = material as THREE.Material & { opacity?: number; transparent?: boolean };
        if (typeof mat.opacity === "number") {
          mat.transparent = true;
          mat.opacity = progress * (glitch ? (0.68 + 0.32 * Math.sin(now * 44 + object.id)) : 1);
        }
      });
    });
  });
  return <group ref={root}>
    {/* A separate black/red AI avatar materializes beside the globe; the globe remains intact. */}
    <mesh position={[0, 1.04, 0]} castShadow><RoundedBox args={[0.62, 0.82, 0.36]} radius={0.14} smoothness={5}/><meshStandardMaterial color="#05070b" metalness={0.9} roughness={0.17} transparent opacity={1}/></mesh>
    <mesh position={[0, 1.22, 0.19]}><boxGeometry args={[0.38, 0.035, 0.025]}/><meshBasicMaterial color="#ec203e" toneMapped={false} transparent opacity={1}/></mesh>
    <mesh position={[0, 1.72, 0]} castShadow><sphereGeometry args={[0.29, 28, 22]}/><meshStandardMaterial color="#030509" metalness={0.92} roughness={0.12} transparent opacity={1}/></mesh>
    <mesh position={[0, 1.7, 0.255]}><RoundedBox args={[0.42, 0.15, 0.055]} radius={0.055} smoothness={4}/><meshStandardMaterial color="#010204" metalness={0.8} roughness={0.1} transparent opacity={1}/></mesh>
    {[-0.105, 0.105].map(x => <mesh key={x} position={[x, 1.71, 0.29]}><sphereGeometry args={[0.035, 16, 12]}/><meshBasicMaterial color="#ff193d" toneMapped={false} transparent opacity={1}/></mesh>)}
    {[-1, 1].map(side => <group key={side} ref={side < 0 ? leftArm : rightArm} position={[side * 0.39, 1.28, 0]} rotation={[0, 0, side * -0.12]}>
      <mesh position={[0, -0.3, 0]}><capsuleGeometry args={[0.105, 0.54, 5, 10]}/><meshStandardMaterial color="#070a0f" metalness={0.88} roughness={0.2} transparent opacity={1}/></mesh>
      <mesh position={[0, -0.59, 0.015]}><sphereGeometry args={[0.11, 16, 12]}/><meshStandardMaterial color="#05070b" metalness={0.9} roughness={0.16} transparent opacity={1}/></mesh>
      <mesh position={[0, -0.59, 0.09]}><boxGeometry args={[0.13, 0.025, 0.018]}/><meshBasicMaterial color="#e52240" toneMapped={false} transparent opacity={1}/></mesh>
    </group>)}
    {[-0.18, 0.18].map(x => <group key={x} ref={x < 0 ? leftLeg : rightLeg} position={[x, 0.58, 0]}>
      <mesh position={[0, -0.19, 0]}><capsuleGeometry args={[0.12, 0.55, 5, 10]}/><meshStandardMaterial color="#06090e" metalness={0.88} roughness={0.2} transparent opacity={1}/></mesh>
      <mesh position={[0, -0.52, 0.035]}><RoundedBox args={[0.22, 0.12, 0.38]} radius={0.045} smoothness={3}/><meshStandardMaterial color="#030509" metalness={0.84} roughness={0.2} transparent opacity={1}/></mesh>
    </group>)}
    <mesh position={[0, 0.98, 0.196]}><boxGeometry args={[0.48, 0.018, 0.025]}/><meshBasicMaterial color="#fa163c" toneMapped={false} transparent opacity={1}/></mesh>
    {[0, 1, 2].map(i => <mesh key={i} position={[Math.sin(i * 2.1) * (0.42 + i * 0.06), 1.2 - i * 0.37, 0.02 + i * 0.025]}>
      <boxGeometry args={[0.16 + i * 0.045, 0.018, 0.018]}/>
      <meshBasicMaterial color="#ff2445" toneMapped={false} transparent opacity={0.7}/>
    </mesh>)}
    <pointLight position={[0, 1.4, 0.35]} color="#ff1539" intensity={1.2} distance={3.5}/>
  </group>;
}

function Hub({ selected, onSelect, menuMode }: { selected: boolean; onSelect: () => void; menuMode: boolean }) {
  const root = useRef<THREE.Group>(null);
  const core = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const aura = useRef<THREE.Mesh>(null);
  const globeTexture = useMemo(() => makeGlobeTexture(), []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (core.current) { core.current.rotation.y = t * 0.22; core.current.rotation.x = Math.sin(t * 0.18) * 0.08; }
    if (rings.current) { rings.current.rotation.y = -t * 0.13; rings.current.rotation.x = Math.sin(t * 0.2) * 0.12; }
    if (aura.current) aura.current.scale.setScalar(1.62 + Math.sin(t * 1.05) * 0.045);
  });
  return <group ref={root} onClick={(event) => { event.stopPropagation(); onSelect(); }}>
    <mesh position={[0, 0.16, 0]} onClick={(event)=>{event.stopPropagation(); onSelect();}}><cylinderGeometry args={[1.82, 1.82, 0.22, 56]} /><meshStandardMaterial color="#224b59" roughness={0.58} metalness={0.18} /></mesh>
    <mesh position={[0, 0.29, 0]}><torusGeometry args={[1.52, 0.045, 12, 56]} /><meshBasicMaterial color="#69e3cc" /></mesh>
    <group position={[0, 1.2, 0]}>
      <mesh ref={aura} scale={1.62}><sphereGeometry args={[0.76, 40, 32]} /><meshBasicMaterial color="#32d8e8" transparent opacity={0.075} depthWrite={false} /></mesh>
      <group ref={core}>
        <mesh castShadow onClick={(event)=>{event.stopPropagation(); if(!menuMode) onSelect();}}><sphereGeometry args={[0.76,64,48]}/><meshPhysicalMaterial map={globeTexture} emissive="#063c58" emissiveIntensity={.12} metalness={.28} roughness={.38} clearcoat={.95} clearcoatRoughness={.14}/></mesh>
        {/* Geographic globe: raised latitude/longitude lines and luminous continental silhouettes. */}
        <mesh rotation={[0,0,0]}><sphereGeometry args={[.766,64,48]}/><meshBasicMaterial color="#4bc9c5" wireframe transparent opacity={.13}/></mesh>
        <mesh rotation={[.32,.4,.08]}><torusGeometry args={[.77,.012,8,96]}/><meshBasicMaterial color="#b6fff1" transparent opacity={.9}/></mesh>
        <mesh rotation={[Math.PI/2,.25,.2]}><torusGeometry args={[.77,.009,8,96]}/><meshBasicMaterial color="#6ee6f1" transparent opacity={.72}/></mesh>
        <mesh><sphereGeometry args={[.2,32,24]}/><meshBasicMaterial color="#eaffff" transparent opacity={.28}/></mesh>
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
    {!menuMode && <Html position={[0, 2.65, -0.1]} center zIndexRange={[25, 0]}><div className="ceo-sign" style={{pointerEvents:"none",userSelect:"none"}}>BOSS · AI CORE <span>TRUNG TÂM ĐIỀU PHỐI</span></div></Html>}
  </group>;
}


function seeded(index: number, salt: number) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function GalaxyBackdrop() {
  const field = useMemo(() => {
    const starPositions = new Float32Array(3200 * 3);
    const starColors = new Float32Array(3200 * 3);
    for (let i = 0; i < 3200; i++) {
      const radius = 58 + seeded(i, 1) * 115;
      const theta = seeded(i, 2) * Math.PI * 2;
      const vertical = (seeded(i, 3) - 0.5) * 110;
      starPositions.set([Math.cos(theta) * radius, vertical, Math.sin(theta) * radius], i * 3);
      const tint = seeded(i, 4);
      const color = new THREE.Color(tint > 0.86 ? "#b9a8ff" : tint > 0.65 ? "#9bdcff" : "#e8f5ff");
      starColors.set([color.r, color.g, color.b], i * 3);
    }
    const cloudPositions = new Float32Array(2400 * 3);
    const cloudColors = new Float32Array(2400 * 3);
    const palettes = ["#526ed0", "#8c4da8", "#287f9b", "#c06a8c"];
    for (let i = 0; i < 2400; i++) {
      const cluster = i % 4;
      const centers = [[-62, 20, -76], [65, -18, -64], [78, 27, 42], [-82, -24, 34]];
      const center = centers[cluster];
      const u = seeded(i, 5) * Math.PI * 2;
      const v = Math.acos(2 * seeded(i, 6) - 1);
      const radius = 5 + Math.pow(seeded(i, 7), 0.7) * 23;
      cloudPositions.set([
        center[0] + Math.sin(v) * Math.cos(u) * radius,
        center[1] + Math.cos(v) * radius * 0.62,
        center[2] + Math.sin(v) * Math.sin(u) * radius
      ], i * 3);
      const color = new THREE.Color(palettes[cluster]);
      const fade = 0.55 + seeded(i, 8) * 0.45;
      cloudColors.set([color.r * fade, color.g * fade, color.b * fade], i * 3);
    }
    return { starPositions, starColors, cloudPositions, cloudColors };
  }, []);
  const drift = useRef<THREE.Group>(null);
  useFrame((_, delta) => { if (drift.current) drift.current.rotation.y += delta * 0.0012; });
  return <group ref={drift}>
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[field.starPositions, 3]} />
        <bufferAttribute attach="attributes-color" args={[field.starColors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.22} sizeAttenuation vertexColors transparent opacity={0.96} depthWrite={false} />
    </points>
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[field.cloudPositions, 3]} />
        <bufferAttribute attach="attributes-color" args={[field.cloudColors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={2.1} sizeAttenuation vertexColors transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
    <mesh position={[-62, 20, -76]} scale={[25, 17, 25]}>
      <sphereGeometry args={[1, 24, 18]} />
      <meshBasicMaterial color="#344fba" transparent opacity={0.055} depthWrite={false} side={THREE.BackSide} />
    </mesh>
    <mesh position={[65, -18, -64]} scale={[30, 19, 24]}>
      <sphereGeometry args={[1, 24, 18]} />
      <meshBasicMaterial color="#9a3c9c" transparent opacity={0.05} depthWrite={false} side={THREE.BackSide} />
    </mesh>
    <mesh position={[78, 27, 42]} scale={[28, 18, 22]}>
      <sphereGeometry args={[1, 24, 18]} />
      <meshBasicMaterial color="#197d91" transparent opacity={0.05} depthWrite={false} side={THREE.BackSide} />
    </mesh>
  </group>;
}

function SpaceDebris() {
  const group = useRef<THREE.Group>(null);
  const rocks = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    position: [Math.cos(i * 2.17) * (39 + (i % 5) * 8), ((i * 17) % 31) - 15, Math.sin(i * 2.17) * (37 + (i % 4) * 9)] as [number, number, number],
    scale: 0.18 + (i % 4) * 0.12,
    spin: 0.08 + (i % 3) * 0.045,
    drift: 0.12 + (i % 4) * 0.035
  })), []);
  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.children.forEach((rock, i) => {
      rock.rotation.x += delta * rocks[i].spin;
      rock.rotation.y += delta * rocks[i].spin * 0.7;
      rock.position.x += delta * rocks[i].drift;
      if (rock.position.x > 92) rock.position.x = -92;
    });
  });
  return <group ref={group}>{rocks.map((rock, i) => <mesh key={i} position={rock.position} scale={rock.scale}>
    <dodecahedronGeometry args={[1, 1]} />
    <meshStandardMaterial color={i % 3 === 0 ? "#827b83" : "#536572"} roughness={0.96} metalness={0.08} />
  </mesh>)}</group>;
}

function MeteorStreams() {
  const meteors = useRef<THREE.Group>(null);
  const paths = useMemo(() => Array.from({ length: 5 }, (_, i) => ({
    start: new THREE.Vector3(-72 + i * 29, 24 - i * 11, -58 + i * 21),
    velocity: new THREE.Vector3(5.5 + i * 0.8, -1.4 - i * 0.25, 3.2 + i * 0.45),
    length: 2.8 + i * 0.65
  })), []);
  useFrame(({ clock }) => {
    if (!meteors.current) return;
    meteors.current.children.forEach((item, i) => {
      const p = paths[i];
      const t = (clock.elapsedTime * (0.055 + i * 0.009) + i * 0.21) % 1;
      item.position.copy(p.start).addScaledVector(p.velocity, t * 18);
    });
  });
  return <group ref={meteors}>{paths.map((p, i) => <group key={i}>
    <mesh>
      <sphereGeometry args={[0.055, 8, 8]} />
      <meshBasicMaterial color="#c7edff" />
    </mesh>
    <mesh position={[-p.length * 0.45, p.length * 0.12, -p.length * 0.25]} rotation={[0, -0.58, -0.2]}>
      <cylinderGeometry args={[0.008, 0.045, p.length, 6]} />
      <meshBasicMaterial color="#70bde8" transparent opacity={0.38} />
    </mesh>
  </group>)}</group>;
}


function ShipCabin({ onComputerSelect }: { onComputerSelect: (station: number) => void }) {
  const engineLights = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (engineLights.current) {
      const pulse = 0.72 + Math.sin(clock.elapsedTime * 2.1) * 0.18;
      engineLights.current.children.forEach((child) => {
        const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (material?.color) material.opacity = pulse;
      });
    }
  });
  return <group>
    {/* Lower armored keel: sits below the existing office floor and never covers the rooms. */}
    <mesh position={[0, -0.82, 0]} scale={[1, 1, 1]}>
      <boxGeometry args={[35.2, 0.72, 20.8]} />
      <meshStandardMaterial color="#172c3b" metalness={0.86} roughness={0.28} />
    </mesh>
    {/* Removed the two dark cone-shaped protrusions from the bow and stern. */}
    {/* Side wings removed; preserve the main hull, cockpit and pointed bow. */}
    {/* Replace the old continuous glass perimeter with a low, armored spacecraft hull. */}
    {[-1, 1].map((side) => <group key={side} position={[0, -0.02, side * 9.1]} rotation={[0, Math.PI / 2, 0]}>
      <RoundedBox args={[0.72, 0.72, 18.2]} radius={0.16} smoothness={5}>
        <meshStandardMaterial color="#203e53" metalness={0.88} roughness={0.27} />
      </RoundedBox>
      <mesh position={[side * 0.03, 0.37, 0]}>
        <boxGeometry args={[0.78, 0.08, 17.8]} />
        <meshStandardMaterial color="#4d8ba5" metalness={0.78} roughness={0.22} emissive="#14506a" emissiveIntensity={0.3} />
      </mesh>
      {[-7.2, -3.6, 0, 3.6, 7.2].map((z, i) => <group key={z} position={[0, 0.42, z]}>
        <mesh><boxGeometry args={[0.78, 0.045, 0.72]} /><meshStandardMaterial color={i % 2 ? "#6b9db0" : "#294e65"} metalness={0.82} roughness={0.24} /></mesh>
        <mesh position={[side * 0.405, 0, 0]}><boxGeometry args={[0.018, 0.055, 0.42]} /><meshBasicMaterial color={i % 2 ? "#69e9f1" : "#f4bd70"} /></mesh>
      </group>)}
      <mesh position={[0, -0.31, 0]}><boxGeometry args={[0.9, 0.12, 17.2]} /><meshStandardMaterial color="#101f2d" metalness={0.82} roughness={0.3} /></mesh>
    </group>)}

    {/* ANGULAR COCKPIT — fits only the existing 5-column x 16-row forward deck gap.
        Bounds: X -16.7..-9.625, Z -9..9. No rounded geometry; existing rooms/hull untouched. */}
    <group position={[-13.16, 0, 0]}>
      {/* Deck insert, flush with the existing tiled floor */}
      <mesh position={[0,0.018,0]} receiveShadow>
        <boxGeometry args={[7.02,0.075,17.88]}/>
        <meshStandardMaterial color="#172d3e" metalness={0.72} roughness={0.32}/>
      </mesh>
      <mesh position={[0,0.06,0]}>
        <boxGeometry args={[6.82,0.018,17.68]}/>
        <meshBasicMaterial color="#173f55"/>
      </mesh>
      {/* Front faceted panoramic glazing: three flat panes and straight mullions */}
      <group position={[-3.37,1.72,0]}>
        {/* Removed the three broad front glass slabs: they sat directly in front of
            the three command displays and visually obscured their screens. Keep the
            mullions and cyan rails as the cockpit frame. */}
        {[-8.75,-2.92,2.92,8.75].map(z=><mesh key={z} position={[0,0,z]}>
          <boxGeometry args={[0.16,3.35,0.12]}/>
          <meshStandardMaterial color="#385d70" metalness={0.82} roughness={0.24}/>
        </mesh>)}
        {/* Rails are offset from glass edges to avoid coplanar flicker. */}
        <mesh position={[0,1.66,0]}><boxGeometry args={[0.16,0.07,17.72]}/><meshBasicMaterial color="#28dfff" depthWrite={false}/></mesh>
        <mesh position={[0,-1.62,0]}><boxGeometry args={[0.16,0.07,17.72]}/><meshBasicMaterial color="#28dfff" depthWrite={false}/></mesh>
      </group>
      {/* Straight side glass walls, each split into flat rectangular panes */}
      {[-1,1].map(side=><group key={side} position={[0,0,side*8.82]}>
        <mesh position={[0,1.58,0]}>
          <boxGeometry args={[6.62,2.82,0.075]}/>
          <meshPhysicalMaterial color="#24647e" transparent opacity={0.16} metalness={0.35} roughness={0.2} depthWrite={false}/>
        </mesh>
        {[-3.25,-1.1,1.1,3.25].map(x=><mesh key={x} position={[x,1.62,0]}>
          <boxGeometry args={[0.11,3.18,0.16]}/>
          <meshStandardMaterial color="#385d70" metalness={0.82} roughness={0.24}/>
        </mesh>)}
        <mesh position={[0,3.17,0]}><boxGeometry args={[6.9,0.1,0.2]}/><meshBasicMaterial color="#28dfff"/></mesh>
        <mesh position={[0,0.12,0]}><boxGeometry args={[6.9,0.12,0.22]}/><meshStandardMaterial color="#27495d" metalness={0.82}/></mesh>
      </group>)}
      {/* Rear partition with a square doorway aligned to the office entrance */}
      {[-6.25,6.25].map(z=><mesh key={z} position={[3.43,1.55,z]}>
        <boxGeometry args={[0.16,3.0,5.35]}/>
        <meshPhysicalMaterial color="#24647e" transparent opacity={0.2} metalness={0.4} roughness={0.18}/>
      </mesh>)}
      <mesh position={[3.43,2.98,0]}><boxGeometry args={[0.18,0.14,5.35]}/><meshStandardMaterial color="#385d70" metalness={0.82}/></mesh>
      {[-8.8,8.8].map(z=><mesh key={z} position={[3.43,1.58,z]}><boxGeometry args={[0.2,3.18,0.18]}/><meshStandardMaterial color="#385d70" metalness={0.82}/></mesh>)}
      {/* Three forward-facing command stations, screens, keyboards and angular pilot chairs */}
      {[-5.55,0,5.55].map((z,i)=><group key={z} position={[0.72,0,z]}>
        {/* Console desk with a thin surface and visible support frame. */}
        <mesh position={[-0.25,0.88,0]}><boxGeometry args={[1.78,0.13,2.42]}/><meshStandardMaterial color="#263f50" metalness={0.72} roughness={0.3}/></mesh>
        <mesh position={[-0.25,0.955,0]}><boxGeometry args={[1.58,0.018,2.18]}/><meshStandardMaterial color="#7896a2" metalness={0.55} roughness={0.35}/></mesh>
        {[-0.95,0.95].map(side=><mesh key={side} position={[-0.25+side*0.68,0.56,0]}><boxGeometry args={[0.055,0.62,0.055]}/><meshStandardMaterial color="#506d7a" metalness={0.82}/></mesh>)}
        {/* Landscape command display: correct the old portrait-oriented screen plane. */}
        <group position={[-1.05,1.48,0]} rotation={[0,0,-0.08]} onClick={(event)=>{event.stopPropagation();onComputerSelect(i);}} onPointerOver={(event)=>{event.stopPropagation();document.body.style.cursor="pointer";}} onPointerOut={()=>{document.body.style.cursor="auto";}}>
          <mesh>
            <boxGeometry args={[0.075,0.92,2.02]}/>
            <meshStandardMaterial color="#101d29" metalness={0.82} roughness={0.22}/>
          </mesh>
          <mesh position={[0.041,0,0]} rotation={[0,Math.PI/2,0]}><planeGeometry args={[1.9,0.82]}/><meshBasicMaterial color="#061b2a" side={THREE.DoubleSide}/></mesh>
          <mesh position={[0.043,0.29,0]} rotation={[0,Math.PI/2,0]}><planeGeometry args={[1.72,0.012]}/><meshBasicMaterial color="#46dfff" side={THREE.DoubleSide}/></mesh>
          {[-0.28,-0.08,0.12].map((y,n)=><mesh key={y} position={[0.044,y,-0.48]} rotation={[0,Math.PI/2,0]}><planeGeometry args={[0.48,0.012]}/><meshBasicMaterial color={n===1?"#7df0d0":"#4d9fca"} side={THREE.DoubleSide}/></mesh>)}
          {[-0.58,-0.38,-0.18,0.02,0.22,0.42].map((z,n)=><mesh key={z} position={[0.045,-0.12,z]} rotation={[0,Math.PI/2,0]}><planeGeometry args={[0.012,0.18+(n%2)*0.12]}/><meshBasicMaterial color={n%2?"#43d7e8":"#72e5c5"} side={THREE.DoubleSide}/></mesh>)}
          <mesh position={[0.046,-0.32,0.42]} rotation={[0,Math.PI/2,0]}><planeGeometry args={[0.58,0.012]}/><meshBasicMaterial color="#f0c778" side={THREE.DoubleSide}/></mesh>
        </group>
        {/* Keyboard + mouse rebuilt from scratch. Every component clears the desktop surface (top y=0.964). */}
        <group position={[-0.34,0.984,0.56]}>
          <RoundedBox args={[0.29,0.035,0.82]} radius={0.025} smoothness={5}>
            <meshStandardMaterial color="#101c28" metalness={0.38} roughness={0.3}/>
          </RoundedBox>
          {Array.from({length:5},(_,row)=>Array.from({length:14},(_,col)=>
            <RoundedBox key={`${row}-${col}`} args={[0.036,0.012,0.047]} radius={0.006} smoothness={3}
              position={[-0.112+row*0.055,0.022,-0.365+col*0.054]}>
              <meshStandardMaterial color={(row===4&&col>10)?"#287b85":"#718b98"} metalness={0.22} roughness={0.4}/>
            </RoundedBox>
          ))}
          <mesh position={[0,0.022,0.285]}><boxGeometry args={[0.12,0.006,0.018]}/><meshBasicMaterial color="#65e8df"/></mesh>
        </group>
        <group position={[0.18,0.99,0.56]}>
          <RoundedBox args={[0.19,0.045,0.27]} radius={0.085} smoothness={10}>
            <meshStandardMaterial color="#172a38" metalness={0.38} roughness={0.26}/>
          </RoundedBox>
          <mesh position={[0,0.024,-0.045]}><boxGeometry args={[0.009,0.004,0.075]}/><meshBasicMaterial color="#6bdde8"/></mesh>
          <mesh position={[0,0.024,0.018]}><boxGeometry args={[0.12,0.003,0.006]}/><meshBasicMaterial color="#385b6c"/></mesh>
        </group>
        {/* Ergonomic pilot chair with pedestal, cushion, backrest and arm supports. */}
        <mesh position={[1.55,0.12,0]}><cylinderGeometry args={[0.34,0.38,0.09,24]}/><meshStandardMaterial color="#263d4c" metalness={0.78}/></mesh>
        <mesh position={[1.55,0.43,0]}><cylinderGeometry args={[0.075,0.09,0.56,16]}/><meshStandardMaterial color="#8aa3ad" metalness={0.86}/></mesh>
        <mesh position={[1.55,0.75,0]}><RoundedBox args={[0.92,0.2,0.9]} radius={0.12} smoothness={5}><meshStandardMaterial color="#263f51" metalness={0.58} roughness={0.3}/></RoundedBox></mesh>
        <mesh position={[1.9,1.25,0]} rotation={[0,0,-0.08]}><RoundedBox args={[0.2,0.98,0.9]} radius={0.1} smoothness={5}><meshStandardMaterial color="#345a6d" metalness={0.58} roughness={0.3}/></RoundedBox></mesh>
        {[-0.42,0.42].map(side=><mesh key={side} position={[1.55,0.98,side*0.43]}><RoundedBox args={[0.78,0.09,0.1]} radius={0.035} smoothness={3}><meshStandardMaterial color="#506c79" metalness={0.72}/></RoundedBox></mesh>)}
      </group>)}
      {/* Overhead straight beams, leaving the center open and preserving the original camera */}
      {[-8.78,8.78].map(z=><mesh key={z} position={[0,3.28,z]}><boxGeometry args={[6.95,0.14,0.18]}/><meshStandardMaterial color="#203c50" metalness={0.82}/></mesh>)}
      <mesh position={[-3.36,3.28,0]}><boxGeometry args={[0.18,0.14,17.7]}/><meshStandardMaterial color="#203c50" metalness={0.82}/></mesh>
      <pointLight position={[-1.8,2.65,0]} color="#26cfff" intensity={1.1} distance={10}/>
    </group>

    {/* STERN: armored transverse bulkhead framing the twin aft engines. */}
    <group position={[17.4, -0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
      <RoundedBox args={[24.5, 0.82, 1.25]} radius={0.22} smoothness={5}>
        <meshStandardMaterial color="#1c3549" metalness={0.9} roughness={0.24} />
      </RoundedBox>
      <mesh position={[0, 0.47, 0.08]}><boxGeometry args={[21.8, 0.09, 1.05]} /><meshStandardMaterial color="#477f9b" metalness={0.8} roughness={0.2} emissive="#174b67" emissiveIntensity={0.36} /></mesh>
      {[-1, 1].map((side) => <group key={side} position={[side * 9.1, 0.28, 0.5]} rotation={[0, side * 0.12, 0]}>
        <mesh><boxGeometry args={[4.4, 0.58, 1.55]} /><meshStandardMaterial color="#294b62" metalness={0.88} roughness={0.23} /></mesh>
        <mesh position={[0, 0.32, 0.04]}><boxGeometry args={[3.55, 0.055, 1.18]} /><meshBasicMaterial color="#70e8f4" /></mesh>
      </group>)}
      {Array.from({length: 9}, (_, i) => <mesh key={i} position={[-9.6 + i * 2.4, 0.52, 0.68]}><boxGeometry args={[0.78, 0.045, 0.035]} /><meshBasicMaterial color={i % 2 ? "#68dfe8" : "#f2b96d"} /></mesh>)}
      <mesh position={[0, -0.48, 0.12]}><boxGeometry args={[19.8, 0.14, 1.35]} /><meshStandardMaterial color="#101f2d" metalness={0.9} roughness={0.28} /></mesh>
    </group>
    {/* Regression guard: removing this Html node previously made all Robot Html labels disappear.
        Keep it until the Drei Html overlay behavior is independently refactored and regression-tested. */}
    <Html position={[-12.25, 2.55, 0]} center distanceFactor={22} zIndexRange={[15, 0]}>
      <div style={{ color: "#8ce8df", fontSize: "10px", letterSpacing: "5px", fontWeight: 800, textShadow: "0 0 14px #3ccfc0" }}>AVP · DEEP SPACE OPERATIONS</div>
    </Html>
    <group ref={engineLights}>
      {[-1, 1].map((side) => <mesh key={side} position={[17.8, 0.15, side * 6.65]}>
        <circleGeometry args={[0.48, 24]} />
        <meshBasicMaterial color="#79eaff" transparent opacity={0.8} />
      </mesh>)}
    </group>
  </group>;
}


function CockpitAgents({ onComputerSelect, compact }: { onComputerSelect: (station: number) => void; compact: boolean }) {
  // Keep the three role avatars at the existing left, centre and right cockpit workstations.
  // Console geometry, room layout and camera remain unchanged.
  return <>
    <Robot position={[-11.72, 0, -5.55]} color="#62d9bc" label="EXECUTIVE & PLANNING" facing={-Math.PI / 2} showLabel={!compact} onClick={() => onComputerSelect(0)} />
    <Robot position={[-11.72, 0, 0]} color="#f0c778" label="CEO" ceo facing={-Math.PI / 2} showLabel={!compact} onClick={() => onComputerSelect(1)} />
    <Robot position={[-11.72, 0, 5.55]} color="#82a8ff" label="RESEARCH & DATA" facing={-Math.PI / 2} showLabel={!compact} onClick={() => onComputerSelect(2)} />
  </>;
}

function OfficeFloor() {
  const deckTexture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createLinearGradient(0, 0, 512, 512);
    gradient.addColorStop(0, "#263f50"); gradient.addColorStop(.5, "#1d3445"); gradient.addColorStop(1, "#142b3b");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 512);
    const pixels = ctx.getImageData(0, 0, 512, 512); let seed = 9371;
    for (let i = 0; i < pixels.data.length; i += 4) { seed = seed * 16807 % 2147483647; const n = (seed / 2147483647 - .5) * 13; pixels.data[i] += n; pixels.data[i+1] += n; pixels.data[i+2] += n; }
    ctx.putImageData(pixels, 0, 0);
    for (let y=0;y<512;y+=128) for(let x=0;x<512;x+=128) {
      ctx.strokeStyle="rgba(3,12,21,.72)";ctx.lineWidth=3;ctx.strokeRect(x+1.5,y+1.5,125,125);
      ctx.strokeStyle="rgba(151,211,224,.14)";ctx.lineWidth=1;ctx.strokeRect(x+4,y+4,120,120);
      ctx.fillStyle="rgba(118,190,204,.07)";ctx.fillRect(x+8,y+8,1,112);
    }
    for(let i=0;i<1450;i++){seed=seed*16807%2147483647;const x=seed/2147483647*512;seed=seed*16807%2147483647;const y=seed/2147483647*512;ctx.fillStyle=i%5===0?"rgba(120,220,224,.16)":"rgba(190,220,230,.055)";ctx.fillRect(x,y,1+i%5,1);}
    const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(6,4);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;return texture;
  }, []);
  return <group>
    <mesh position={[0,-.25,0]} receiveShadow><boxGeometry args={[34.8,.4,19.2]}/><meshStandardMaterial color="#102432" roughness={.48} metalness={.58}/></mesh>
    <mesh position={[0,-.035,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[33.4,18]}/><meshPhysicalMaterial map={deckTexture} color="#b5c8d0" roughness={.31} metalness={.34} clearcoat={.62} clearcoatRoughness={.24}/></mesh>
    {[-8.55,8.55].map(z=><mesh key={z} position={[0,.004,z]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[32.2,.018]}/><meshBasicMaterial color="#8ad8e0" transparent opacity={.34}/></mesh>)}
    {Array.from({length:12},(_,i)=><group key={i} position={[-12.4+i*2.25,.018,i%2?-8.15:8.15]}>
      <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.055,16]}/><meshBasicMaterial color="#83f5e4"/></mesh>
      <mesh position={[0,.012,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.13,16]}/><meshBasicMaterial color="#35d8ce" transparent opacity={.12} depthWrite={false}/></mesh>
    </group>)}
  </group>;
}

function Scene({ selected, onSelect, onBackground, dispatches, onDispatchComplete, simulationJobs, onSimulationJobComplete, onCommandReady, cleaningJob, onCleaningEvent, onNavigationError, compact, aiViewStage, onComputerSelect, computerFocus, onComputerFocusComplete, onComputerReturnComplete, broadcastKey, prioritySignalKey }: { selected: AreaId; onSelect: (id: AreaId) => void; onBackground: () => void; dispatches: { from: RoomId; to: RoomId; key: number }[]; onDispatchComplete: (keys: number[]) => void; simulationJobs: { agent: RoomId; key: number; taskId: string }[]; onSimulationJobComplete: (key: number, taskId: string) => void; onCommandReady: (agent:RoomId)=>void; cleaningJob:CleaningJob|null; onCleaningEvent:(event:CleaningEvent)=>void; onNavigationError:(event:NavigationEvent)=>void; compact: boolean; aiViewStage: AiViewStage; onComputerSelect: (station: number) => void; computerFocus: number | null; onComputerFocusComplete: () => void; onComputerReturnComplete: () => void; broadcastKey: number | null; prioritySignalKey: number | null }) {
  const agentQueues = activeRobots.map((from) => dispatches.filter((task) => task.from === from));
  const aiActorPosition = useRef(new THREE.Vector3(0, 0, 1.98));
  const aiActorYaw = useRef(0);
  return <Canvas
    // Keep the 3D office responsive on integrated GPUs and laptop displays.
    shadows={false}
    dpr={[1, 1.2]}
    camera={{ position: [20, 21, 23], fov: 38, near: 0.1, far: 260 }}
    gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
    onPointerMissed={onBackground}
  >
    <color attach="background" args={["#020812"]} />
    <fog attach="fog" args={["#071522", 125, 220]} />
    <GalaxyBackdrop />
    <SpaceDebris />
    <MeteorStreams />
    <ambientLight intensity={1.45} />
    <hemisphereLight args={["#d3f5ff", "#1b2930", 1.1]} />
    <directionalLight position={[10, 19, 10]} intensity={2.1} />
    <ShipCabin onComputerSelect={onComputerSelect} />
    <CockpitAgents onComputerSelect={onComputerSelect} compact={compact} />
    <OfficeFloor />
    {departments.map((room) => <Room key={room.id} room={room} />)}
    {agentQueues.map((tasks,index) => <HallCourier key={activeRobots[index]} index={index} color={departments[index].color} label={departments[index].title} commandSignalKey={broadcastKey} cleaningJob={cleaningJob} onCleaningEvent={onCleaningEvent} onNavigationError={onNavigationError} warningCount={tasks.length} task={tasks[0] ? {to:tasks[0].to,key:tasks[0].key} : undefined} workTask={simulationJobs.find(job=>job.agent===activeRobots[index])} onCommandReady={onCommandReady} onWorkComplete={onSimulationJobComplete} onComplete={(key) => onDispatchComplete([key])} onSelect={onSelect} selected={selected===activeRobots[index]} compact={compact} />)}
    {broadcastKey !== null && <DepartmentSignalBurst key={broadcastKey} signalKey={broadcastKey} />}
    {prioritySignalKey !== null && <DepartmentSignalBurst key={`priority-${prioritySignalKey}`} signalKey={prioritySignalKey} priority />}
    {!compact && <Hub selected={selected === "ceo"} onSelect={() => onSelect("ceo")} menuMode={false} />}
    {aiViewStage !== "off" && <AIProjection key="avp-ai-projection" stage={aiViewStage} actorPosition={aiActorPosition} actorYaw={aiActorYaw} />}
    <Lounge />
    <SideEngines />
    <PowerConduits />

    <CameraRig selected={selected} compact={compact} aiViewStage={aiViewStage} aiActorPosition={aiActorPosition} aiActorYaw={aiActorYaw} computerFocus={computerFocus} onComputerFocusComplete={onComputerFocusComplete} onComputerReturnComplete={onComputerReturnComplete} />
  </Canvas>
}

function CameraRig({ selected, compact, aiViewStage, aiActorPosition, aiActorYaw, computerFocus, onComputerFocusComplete, onComputerReturnComplete }: { selected: AreaId; compact: boolean; aiViewStage: AiViewStage; aiActorPosition: { current: THREE.Vector3 }; aiActorYaw: { current: number }; computerFocus: number | null; onComputerFocusComplete: () => void; onComputerReturnComplete: () => void }) {
  const orbit = useRef<React.ElementRef<typeof OrbitControls>>(null);
  const { camera, gl } = useThree();
  const destination = useRef(new THREE.Vector3(20, 21, 23));
  const target = useRef(new THREE.Vector3(0, 0, 0));
  const focusArrived = useRef(false);
  const returnArrived = useRef(false);
  const pitch = useRef(-0.025);
  const pressedKeys = useRef(new Set<string>());
  const mobileInput = useRef({ x: 0, y: 0 });
  const destinations = useMemo(() => new Map<AreaId, [THREE.Vector3, THREE.Vector3]>([
    [null, [new THREE.Vector3(20, 21, 23), new THREE.Vector3(0, 0, 0)]],
    ["ceo", [new THREE.Vector3(12, 12, 14), new THREE.Vector3(0, 0.6, 0)]],
    ...departments.map((room) => [room.id, [new THREE.Vector3(room.position[0] + 9.5, 11.5, room.position[2] + (room.side === "north" ? 11 : -11)), new THREE.Vector3(room.position[0], 0.4, room.position[2])]] as [RoomId, [THREE.Vector3, THREE.Vector3]]),
  ]), []);

  useEffect(() => {
    const controls = orbit.current;
    const firstPerson = aiViewStage === "entering" || aiViewStage === "active" || aiViewStage === "despawning";
    if (controls) controls.enabled = !firstPerson;
    if (aiViewStage === "entering") {
      aiActorPosition.current.set(0, 0, 1.98);
      aiActorYaw.current = 0;
      pitch.current = -0.025;
      pressedKeys.current.clear();
      mobileInput.current = { x: 0, y: 0 };
    }
    if (aiViewStage === "despawning" && document.pointerLockElement === gl.domElement) {
      document.exitPointerLock?.();
    }
    if (aiViewStage === "off") {
      pressedKeys.current.clear();
      if (controls) {
        controls.enabled = true;
        controls.target.set(0, 0, 0);
        controls.update();
      }
    }
    return () => { if (controls) controls.enabled = true; };
  }, [aiViewStage, gl.domElement]);

  useEffect(() => {
    if (aiViewStage !== "active") return;
    const canvas = gl.domElement;
    const editableTarget = (target: EventTarget | null) => target instanceof HTMLElement && Boolean(target.closest("input,textarea,select,[contenteditable=true]"));
    const onKeyDown = (event: KeyboardEvent) => {
      if (editableTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"," "].includes(key)) event.preventDefault();
      pressedKeys.current.add(key);
      if (key === "escape" && document.pointerLockElement === canvas) document.exitPointerLock?.();
    };
    const onKeyUp = (event: KeyboardEvent) => pressedKeys.current.delete(event.key.toLowerCase());
    const onBlur = () => pressedKeys.current.clear();
    const onTouchControl = (event: Event) => {
      const detail = (event as CustomEvent<{ kind: "move" | "look"; x: number; y: number }>).detail;
      if (!detail) return;
      if (detail.kind === "move") {
        mobileInput.current.x = THREE.MathUtils.clamp(detail.x, -1, 1);
        mobileInput.current.y = THREE.MathUtils.clamp(detail.y, -1, 1);
      } else {
        aiActorYaw.current -= detail.x * 0.0042;
        pitch.current = THREE.MathUtils.clamp(pitch.current - detail.y * 0.0034, -1.15, 1.15);
      }
    };
    const onCanvasClick = () => {
      if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
        try { void canvas.requestPointerLock(); } catch { /* Pointer lock is optional; click-to-interact remains available. */ }
      }
    };
    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      aiActorYaw.current -= event.movementX * 0.0022;
      pitch.current = THREE.MathUtils.clamp(pitch.current - event.movementY * 0.002, -1.15, 1.15);
    };
    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("avp:fp-control", onTouchControl);
    canvas.addEventListener("click", onCanvasClick);
    document.addEventListener("mousemove", onMouseMove);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("avp:fp-control", onTouchControl);
      mobileInput.current = { x: 0, y: 0 };
      canvas.removeEventListener("click", onCanvasClick);
      document.removeEventListener("mousemove", onMouseMove);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    };
  }, [aiViewStage, gl.domElement]);

  useEffect(() => {
    if (computerFocus !== null) {
      const z = [-5.55, 0, 5.55][computerFocus];
      destination.current.set(-11.95, 1.72, z);
      target.current.set(-13.48, 1.48, z);
      focusArrived.current = false;
      return;
    }
    returnArrived.current = false;
    if (aiViewStage === "entering" || aiViewStage === "active") return;
    if (aiViewStage === "despawning") {
      destination.current.set(compact ? 25 : 20, compact ? 26 : 21, compact ? 29 : 23);
      target.current.set(0, 0, 0);
      return;
    }
    if (compact) {
      destination.current.set(25, 26, 29);
      target.current.set(0, 0, 0);
      return;
    }
    const next = destinations.get(selected)!;
    destination.current.copy(next[0]);
    target.current.copy(next[1]);
  }, [compact, destinations, selected, computerFocus, aiViewStage]);

  useFrame((_, delta) => {
    const controls = orbit.current;
    if (!controls) return;
    const blend = 1 - Math.exp(-delta * 2.1);

    if (aiViewStage === "entering") {
      controls.enabled = false;
      const eyeOffset = new THREE.Vector3(0, 1.68, -0.44).applyAxisAngle(new THREE.Vector3(0, 1, 0), aiActorYaw.current);
      const firstPersonTarget = aiActorPosition.current.clone().add(eyeOffset);
      if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 72) { camera.fov = 72; camera.updateProjectionMatrix(); }
      camera.position.lerp(firstPersonTarget, 1 - Math.exp(-delta * 2.7));
      const desiredRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch.current, aiActorYaw.current, 0, "YXZ"));
      camera.quaternion.slerp(desiredRotation, 1 - Math.exp(-delta * 2.4));
      return;
    }

    if (aiViewStage === "active") {
      controls.enabled = false;
      if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 72) { camera.fov = 72; camera.updateProjectionMatrix(); }
      const keys = pressedKeys.current;
      const direction = new THREE.Vector3();
      const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), aiActorYaw.current);
      const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), aiActorYaw.current);
      if (keys.has("w") || keys.has("arrowup")) direction.add(forward);
      if (keys.has("s") || keys.has("arrowdown")) direction.sub(forward);
      if (keys.has("d") || keys.has("arrowright")) direction.add(right);
      if (keys.has("a") || keys.has("arrowleft")) direction.sub(right);
      direction.addScaledVector(forward, mobileInput.current.y);
      direction.addScaledVector(right, mobileInput.current.x);
      if (direction.lengthSq() > 0) {
        direction.normalize();
        const speed = (keys.has("shift") ? 5.4 : 3.0) * Math.min(delta, 0.05);
        const current = aiActorPosition.current;
        const nextX = THREE.MathUtils.clamp(current.x + direction.x * speed, -16.15, 16.15);
        const nextZ = THREE.MathUtils.clamp(current.z + direction.z * speed, -8.45, 8.45);
        const collidesWithRoomWall = (x: number, z: number) => departments.some((room) => {
          const halfWidth = ROOM_W / 2;
          const halfDepth = ROOM_D / 2;
          const leftWall = Math.abs(x - (room.position[0] - halfWidth)) < 0.28 && z >= room.position[2] - halfDepth - 0.16 && z <= room.position[2] + halfDepth + 0.16;
          const rightWall = Math.abs(x - (room.position[0] + halfWidth)) < 0.28 && z >= room.position[2] - halfDepth - 0.16 && z <= room.position[2] + halfDepth + 0.16;
          const backZ = room.position[2] + (room.side === "north" ? -halfDepth : halfDepth);
          const backWall = Math.abs(z - backZ) < 0.28 && Math.abs(x - room.position[0]) <= halfWidth + 0.16;
          return leftWall || rightWall || backWall;
        });
        if (!collidesWithRoomWall(nextX, current.z)) current.x = nextX;
        if (!collidesWithRoomWall(current.x, nextZ)) current.z = nextZ;
      }
      const eyeOffset = new THREE.Vector3(0, 1.68, -0.44).applyAxisAngle(new THREE.Vector3(0, 1, 0), aiActorYaw.current);
      camera.position.copy(aiActorPosition.current).add(eyeOffset);
      camera.rotation.order = "YXZ";
      camera.rotation.set(pitch.current, aiActorYaw.current, 0);
      return;
    }

    if (aiViewStage === "despawning") {
      controls.enabled = false;
      if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 38) { camera.fov = THREE.MathUtils.lerp(camera.fov, 38, blend); camera.updateProjectionMatrix(); }
      camera.position.lerp(destination.current, blend);
      camera.lookAt(target.current);
      if (camera.position.distanceTo(destination.current) < 0.18) {
        controls.target.copy(target.current);
      }
      return;
    }

    controls.enabled = true;
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 38) { camera.fov = 38; camera.updateProjectionMatrix(); }
    camera.position.lerp(destination.current, blend);
    controls.target.lerp(target.current, blend);
    controls.update();
    if (computerFocus !== null && !focusArrived.current && camera.position.distanceTo(destination.current) < 0.18) {
      focusArrived.current = true;
      onComputerFocusComplete();
    }
    if (computerFocus === null && !returnArrived.current && camera.position.distanceTo(destination.current) < 0.18) {
      returnArrived.current = true;
      onComputerReturnComplete();
    }
  });
  return <OrbitControls ref={orbit} makeDefault enableDamping dampingFactor={0.08} minDistance={computerFocus !== null ? 1.1 : 9.5} maxDistance={90} minPolarAngle={0.25} maxPolarAngle={Math.PI / 2.08} enabled={aiViewStage === "off" || aiViewStage === "revealing" || aiViewStage === "settling"} autoRotate={selected === null && !compact && computerFocus === null && aiViewStage === "off"} autoRotateSpeed={0.12} />;
}


export default function OfficeScene({ selected, onSelect, onBackground, dispatches, onDispatchComplete, simulationJobs = [], onSimulationJobComplete = () => undefined, onCommandReady = () => undefined, cleaningJob = null, onCleaningEvent = () => undefined, onNavigationError = () => undefined, compact = false, aiViewStage = "off", onComputerSelect, computerFocus = null, onComputerFocusComplete = () => undefined, onComputerReturnComplete = () => undefined, broadcastKey = null, prioritySignalKey = null }: { selected: AreaId; onSelect: (id: AreaId) => void; onBackground: () => void; dispatches: { from: RoomId; to: RoomId; key: number }[]; onDispatchComplete: (keys: number[]) => void; simulationJobs?: { agent: RoomId; key: number; taskId: string }[]; onSimulationJobComplete?: (key: number, taskId: string) => void; onCommandReady?: (agent:RoomId)=>void; cleaningJob?:CleaningJob|null; onCleaningEvent?:(event:CleaningEvent)=>void; onNavigationError?:(event:NavigationEvent)=>void; compact?: boolean; aiViewStage?: AiViewStage; onComputerSelect: (station: number) => void; computerFocus?: number | null; onComputerFocusComplete?: () => void; onComputerReturnComplete?: () => void; broadcastKey?: number | null; prioritySignalKey?: number | null }) {
  return <Scene selected={selected} onSelect={onSelect} onBackground={onBackground} dispatches={dispatches} onDispatchComplete={onDispatchComplete} simulationJobs={simulationJobs} onSimulationJobComplete={onSimulationJobComplete} onCommandReady={onCommandReady} cleaningJob={cleaningJob} onCleaningEvent={onCleaningEvent} onNavigationError={onNavigationError} compact={compact} aiViewStage={aiViewStage} broadcastKey={broadcastKey} prioritySignalKey={prioritySignalKey} onComputerSelect={onComputerSelect} computerFocus={computerFocus} onComputerFocusComplete={onComputerFocusComplete} onComputerReturnComplete={onComputerReturnComplete} />;
}

