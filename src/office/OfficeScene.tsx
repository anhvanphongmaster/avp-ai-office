import { useEffect, useMemo, useRef, useState } from "react";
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

function Robot({ position, color, label, ceo = false, selected = false, onClick, walking = false, facing = 0, working = false, interactive = true, showLabel = true, gesture = null }: { position: [number, number, number]; color: string; label: string; ceo?: boolean; selected?: boolean; onClick?: () => void; walking?: boolean; facing?: number; working?: boolean; interactive?: boolean; showLabel?: boolean; gesture?: "handoff" | "receive" | null }) {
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
      {selected && <pointLight position={[0, 0.7, 0.5]} color={color} intensity={1.4} distance={2.8} />}
      {showLabel && <Html position={[0, 1.12, 0]} center distanceFactor={15} zIndexRange={[30, 0]}>
        <div className={`bot-label ${ceo ? "bot-ceo" : ""}`} style={{ "--bot-color": color } as React.CSSProperties}>
          <i />{label}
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
    <group position={[0,0,.88]}><mesh position={[0,.35,0]}><cylinderGeometry args={[.055,.065,.7,20]}/><meshStandardMaterial color="#596d75" metalness={.72} roughness={.26}/></mesh><RoundedBox args={[.52,.1,.5]} radius={.08} smoothness={4} position={[0,.72,.1]}><meshStandardMaterial color="#34464e" roughness={.4}/></RoundedBox><mesh position={[0,.49,-.17]}><boxGeometry args={[.48,.12,.12]}/><meshStandardMaterial color="#34464e"/></mesh></group>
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

function Room({ room, onSelect }: { room: (typeof departments)[number]; onSelect: () => void }) {
  const frontZ = room.side === "north" ? ROOM_D / 2 : -ROOM_D / 2;
  const backZ = -frontZ;
  const tileTexture = useMemo(() => makeTileTexture("#263944", room.color), [room.color]);
  const glassMaterial = <meshPhysicalMaterial color="#a8d8e2" transparent opacity={0.2} roughness={0.12} metalness={0.16} clearcoat={1} clearcoatRoughness={0.06} side={THREE.DoubleSide} depthWrite={false} />;
  return (
    <group position={room.position} onClick={(event) => { event.stopPropagation(); onSelect(); }}>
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

function Lounge({ selected, onSelect, menuMode }: { selected: boolean; onSelect: () => void; menuMode: boolean }) {
  const w = 7.1; const d = 8.8; const h = 1.42; const opening = 1.45; const side = (d - opening) / 2;
  const loungeTiles = useMemo(() => makeTileTexture("#38291f", "#9b7658"), []);
  const brownGlass = <meshPhysicalMaterial color="#b88960" transparent opacity={0.25} roughness={0.14} metalness={0.12} clearcoat={1} side={THREE.DoubleSide} depthWrite={false}/>;
  return (
    <group position={[13.25, 0, 0]} onClick={(event) => { event.stopPropagation(); onSelect(); }}>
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
      {!menuMode && <Html position={[0, 2, 0]} center distanceFactor={17} zIndexRange={[20, 0]}><div className={`room-tag ${selected ? "room-tag-selected" : ""}`} style={{ "--accent": "#d7b575" } as React.CSSProperties}><i />Sảnh giải trí</div></Html>}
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


function FrontBridge() {
  return <group>
    {/* BOW: the ship points toward negative X. Keep the cockpit fully ahead
        of the office deck; the two shoulders spread sideways on the Z axis. */}
    <group position={[-22.55, 0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow receiveShadow>
        <coneGeometry args={[2.45, 5.2, 10, 1]} />
        <meshPhysicalMaterial color="#17364f" metalness={0.92} roughness={0.2} clearcoat={1} />
      </mesh>
      <mesh position={[0, -2.48, 0]}>
        <cylinderGeometry args={[2.42, 2.42, 0.18, 10]} />
        <meshStandardMaterial color="#416f88" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0, -2.59, 0]}>
        <torusGeometry args={[2.18, 0.075, 12, 48]} />
        <meshBasicMaterial color="#5deaff" />
      </mesh>
    </group>

    {/* INTEGRATED COMMAND BRIDGE: a full-width, armored cockpit spanning the
        empty bow-to-office gap. The aft collar lands at the office deck edge. */}
    <group position={[-15.35, 0.18, 0]}>
      {/* Continuous load-bearing keel and broad landing deck. */}
      <RoundedBox args={[11.35, 0.72, 7.05]} radius={0.48} smoothness={8} position={[0, 0.05, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#102a40" metalness={0.94} roughness={0.2} clearcoat={1} />
      </RoundedBox>
      <RoundedBox args={[10.65, 0.18, 6.55]} radius={0.34} smoothness={7} position={[0, 0.48, 0]}>
        <meshStandardMaterial color="#315b78" metalness={0.9} roughness={0.22} />
      </RoundedBox>
      <mesh position={[0, 0.585, 0]}>
        <boxGeometry args={[9.95, 0.035, 5.92]} />
        <meshStandardMaterial color="#102638" metalness={0.78} roughness={0.3} />
      </mesh>
      {/* Massive raised bridge shell with a tapered forward prow and aft docking collar. */}
      <RoundedBox args={[9.7, 1.92, 5.95]} radius={0.72} smoothness={10} position={[-0.25, 1.42, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#183d59" metalness={0.91} roughness={0.19} clearcoat={1} clearcoatRoughness={0.12} />
      </RoundedBox>
      <RoundedBox args={[4.1, 2.15, 6.35]} radius={0.62} smoothness={9} position={[-3.35, 1.58, 0]} castShadow>
        <meshPhysicalMaterial color="#214d6c" metalness={0.9} roughness={0.2} clearcoat={1} />
      </RoundedBox>
      <RoundedBox args={[2.15, 2.02, 6.15]} radius={0.4} smoothness={8} position={[4.55, 1.42, 0]} castShadow>
        <meshStandardMaterial color="#294e67" metalness={0.9} roughness={0.22} />
      </RoundedBox>
      {/* Panoramic forward observation glass, split into engineered panes. */}
      <mesh position={[-5.31, 1.72, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.12, 1.12, 5.05]} />
        <meshPhysicalMaterial color="#071b2c" metalness={0.72} roughness={0.08} transmission={0.32} transparent opacity={0.92} clearcoat={1} emissive="#087da4" emissiveIntensity={0.24} />
      </mesh>
      {[-1.72, 0, 1.72].map((z, i) => <mesh key={z} position={[-5.39, 1.72, z]}>
        <boxGeometry args={[0.035, 0.92, 0.035]} />
        <meshBasicMaterial color={i === 1 ? "#8af5ff" : "#4bc8ed"} />
      </mesh>)}
      {/* Long wraparound side glazing and heavy structural window frames. */}
      {[-1, 1].map(side => <group key={side}>
        <mesh position={[-2.15, 1.73, side * 3.01]} rotation={[0, 0, 0.08]}>
          <boxGeometry args={[5.65, 0.88, 0.1]} />
          <meshPhysicalMaterial color="#08243a" metalness={0.72} roughness={0.1} transparent opacity={0.86} emissive={side < 0 ? "#075d83" : "#075b68"} emissiveIntensity={0.22} clearcoat={1} />
        </mesh>
        {[-4.45, -2.7, -0.95, 0.8].map((x) => <mesh key={x} position={[x, 1.73, side * 3.09]} rotation={[0, 0, 0.08]}>
          <boxGeometry args={[0.075, 1.18, 0.16]} />
          <meshStandardMaterial color="#83aebe" metalness={0.92} roughness={0.18} />
        </mesh>)}
        <mesh position={[-2.05, 2.34, side * 3.02]}>
          <boxGeometry args={[5.8, 0.12, 0.22]} />
          <meshStandardMaterial color="#6b9db2" metalness={0.92} roughness={0.18} emissive="#164b65" emissiveIntensity={0.22} />
        </mesh>
        <mesh position={[-2.0, 1.12, side * 3.02]}>
          <boxGeometry args={[5.8, 0.13, 0.22]} />
          <meshStandardMaterial color="#416c82" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>)}
      {/* Roof armor: layered plates, heat vents and illuminated data channels. */}
      <RoundedBox args={[7.35, 0.28, 5.2]} radius={0.3} smoothness={7} position={[-0.25, 2.52, 0]}>
        <meshStandardMaterial color="#244c68" metalness={0.94} roughness={0.2} />
      </RoundedBox>
      {[-1.72, 0, 1.72].map((z, i) => <group key={z} position={[-0.15, 2.72, z]}>
        <RoundedBox args={[6.2, 0.12, 1.28]} radius={0.16} smoothness={5}>
          <meshStandardMaterial color={i === 1 ? "#39799a" : "#1b3d58"} metalness={0.92} roughness={0.18} />
        </RoundedBox>
        <mesh position={[0, 0.068, 0]}>
          <boxGeometry args={[4.9, 0.025, 0.045]} />
          <meshBasicMaterial color={i === 1 ? "#8af5ff" : "#3dbbe7"} />
        </mesh>
      </group>)}
      {[-3.9, -2.9, -1.9, -0.9, 0.1, 1.1, 2.1, 3.1].map((x, i) => <group key={x} position={[x, 2.72, 0]}>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.28, 0.16, 4.72]} />
          <meshStandardMaterial color={i % 2 ? "#426d83" : "#182f43"} metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.205, 0]}>
          <boxGeometry args={[0.09, 0.018, 3.9]} />
          <meshBasicMaterial color={i % 2 ? "#64d9ed" : "#f2b96b"} />
        </mesh>
      </group>)}
      {/* Aft docking ring physically bridges the cockpit into the office spine. */}
      <RoundedBox args={[1.15, 2.25, 6.65]} radius={0.22} smoothness={6} position={[5.08, 1.48, 0]}>
        <meshStandardMaterial color="#7898a7" metalness={0.94} roughness={0.18} />
      </RoundedBox>
      <mesh position={[5.68, 1.48, 0]}>
        <boxGeometry args={[0.08, 1.78, 5.9]} />
        <meshBasicMaterial color="#62eaff" />
      </mesh>
      {/* Command pit: pilot stations, floating instrument screens and central holo table. */}
      {[-1.62, 1.62].map((z, i) => <group key={z} position={[1.45, 0.72, z]}>
        <RoundedBox args={[1.42, 0.16, 1.18]} radius={0.12} smoothness={5} position={[0, 0.34, 0]}>
          <meshStandardMaterial color="#101d2b" metalness={0.8} roughness={0.24} />
        </RoundedBox>
        <RoundedBox args={[0.92, 0.62, 0.09]} radius={0.06} smoothness={5} position={[-0.18, 0.82, -0.34]} rotation={[-0.2, 0, 0]}>
          <meshPhysicalMaterial color="#020a12" metalness={0.86} roughness={0.12} clearcoat={1} emissive={i ? "#075c70" : "#07517a"} emissiveIntensity={0.35} />
        </RoundedBox>
        <mesh position={[-0.18, 0.83, -0.285]} rotation={[-0.2, 0, 0]}>
          <planeGeometry args={[0.76, 0.46]} />
          <meshBasicMaterial color={i ? "#2ce1cf" : "#42c9ff"} />
        </mesh>
        {[-0.38, -0.12, 0.14].map((x, k) => <mesh key={x} position={[x, 0.45, 0.22]}>
          <boxGeometry args={[0.16, 0.035, 0.13]} />
          <meshStandardMaterial color={k === 1 ? "#66e8ef" : "#7896a5"} metalness={0.8} />
        </mesh>)}
      </group>)}
      <group position={[-1.05, 0.76, 0]}>
        <mesh position={[0, 0.48, 0]}>
          <cylinderGeometry args={[0.78, 0.92, 0.18, 32]} />
          <meshPhysicalMaterial color="#163e56" metalness={0.9} roughness={0.18} emissive="#087da4" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <sphereGeometry args={[0.48, 24, 18]} />
          <meshBasicMaterial color="#5beaff" transparent opacity={0.42} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <torusGeometry args={[0.62, 0.035, 10, 40]} />
          <meshBasicMaterial color="#8af5ff" />
        </mesh>
      </group>
      {/* Perimeter light strips, access hatches and exposed armored underside. */}
      {[-1, 1].map(side => <group key={side}>
        <mesh position={[0, 0.43, side * 3.48]}>
          <boxGeometry args={[10.25, 0.075, 0.075]} />
          <meshBasicMaterial color={side < 0 ? "#50d8f5" : "#5ce4d1"} />
        </mesh>
        {[-4.35, -2.55, -0.75, 1.05, 2.85, 4.45].map((x, i) => <group key={x} position={[x, 0.03, side * 3.28]}>
          <RoundedBox args={[0.72, 0.16, 0.34]} radius={0.06} smoothness={4}>
            <meshStandardMaterial color="#52778a" metalness={0.88} roughness={0.24} />
          </RoundedBox>
          <mesh position={[0, 0.09, side * 0.02]}>
            <boxGeometry args={[0.32, 0.025, 0.025]} />
            <meshBasicMaterial color={i % 2 ? "#5ce4d1" : "#f2b96b"} />
          </mesh>
        </group>)}
      </group>)}
      <pointLight position={[-3.8, 2.15, 0]} color="#38c9f2" intensity={1.2} distance={9} />
      <pointLight position={[2.8, 2.1, 0]} color="#39e1ce" intensity={0.8} distance={7} />
    </group>
    {/* Twin lateral shoulders are pulled OUT to port and starboard (Z +/-).
        Their inner edges remain outside the office footprint (|Z| > 7.2). */}
    {[-1, 1].map((side) => <group key={side} position={[-14.85, 0.22, side * 8.25]}>
      <RoundedBox args={[8.1, 0.78, 1.35]} radius={0.2} smoothness={6} castShadow receiveShadow>
        <meshStandardMaterial color="#203f56" metalness={0.9} roughness={0.22} />
      </RoundedBox>
      <RoundedBox args={[6.85, 0.18, 1.18]} radius={0.12} smoothness={5} position={[0.1, 0.48, 0]}>
        <meshStandardMaterial color="#315f7a" metalness={0.9} roughness={0.2} />
      </RoundedBox>
      {[-2.7, -0.9, 0.9, 2.7].map((x, i) => <group key={x} position={[x, 0.61, 0]}>
        <mesh><boxGeometry args={[0.72, 0.06, 1.02]} /><meshStandardMaterial color={i % 2 ? "#6b9db0" : "#294e65"} metalness={0.86} roughness={0.22} /></mesh>
        <mesh position={[0, 0.04, side * 0.53]}><boxGeometry args={[0.42, 0.025, 0.025]} /><meshBasicMaterial color={i % 2 ? "#69e9f1" : "#f4bd70"} /></mesh>
      </group>)}
      <mesh position={[0, -0.42, 0]}><boxGeometry args={[7.55, 0.12, 1.48]} /><meshStandardMaterial color="#101f2d" metalness={0.86} roughness={0.28} /></mesh>
      {/* Short illuminated coupler points inward toward the cockpit. */}
      <mesh position={[3.9, 0.02, -side * 0.48]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 0.9, 24]} />
        <meshStandardMaterial color="#416f86" metalness={0.9} roughness={0.2} emissive="#14506a" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[3.9, 0.02, -side * 0.48]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.27, 0.045, 10, 28]} />
        <meshBasicMaterial color="#6ce9f2" />
      </mesh>
    </group>)}
  </group>;
}


function EnergyPods() {
  // Two large, mirrored blue reactor bays fill the previously empty tiled pads.
  // The deck, bridge shell and existing ship perimeter rails remain unchanged.
  return <group>
    {([-1, 1] as const).map((side) => {
      const centerZ = side * 6.12;
      const makeConduit = (from: number, to: number, key: string, radius: number, material: string) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-14.85, 1.02, from),
          new THREE.Vector3(-14.85, 1.02, (from + to) / 2),
          new THREE.Vector3(-14.85, .86, to)
        ]);
        return <mesh key={key} castShadow>
          <tubeGeometry args={[curve, 40, radius, 16, false]} />
          <meshPhysicalMaterial color={material} metalness={.88} roughness={.16} clearcoat={1} emissive="#087fd8" emissiveIntensity={.42} />
        </mesh>;
      };
      return <group key={side} position={[-14.85, .04, centerZ]}>
        {/* Full-footprint armored plinth: fills the tiled bay, not just its center. */}
        <RoundedBox args={[7.45, .34, 4.55]} radius={.24} smoothness={8} position={[0, .18, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#153b59" metalness={.92} roughness={.2} clearcoat={1} />
        </RoundedBox>
        <RoundedBox args={[7.08, .12, 4.18]} radius={.16} smoothness={6} position={[0, .405, 0]}>
          <meshStandardMaterial color="#17608d" metalness={.88} roughness={.2} emissive="#087ac4" emissiveIntensity={.28} />
        </RoundedBox>
        {/* Large luminous plasma sphere, scaled to dominate the entire bay. */}
        <group position={[0, 1.92, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[1.82, 64, 48]} />
            <meshPhysicalMaterial color="#087dc5" metalness={.48} roughness={.12} emissive="#087bff" emissiveIntensity={1.15} clearcoat={1} transparent opacity={.94} />
          </mesh>
          <mesh>
            <sphereGeometry args={[1.53, 56, 40]} />
            <meshBasicMaterial color="#16baff" transparent opacity={.52} />
          </mesh>
          <mesh>
            <sphereGeometry args={[1.08, 48, 36]} />
            <meshBasicMaterial color="#65eaff" transparent opacity={.58} />
          </mesh>
          <mesh>
            <sphereGeometry args={[.62, 40, 32]} />
            <meshBasicMaterial color="#d8fbff" transparent opacity={.92} />
          </mesh>
          {/* Heavy containment hoops and segmented outer clamps. */}
          {[1.72, 1.94].map((radius, index) => <mesh key={index} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[radius, index ? .105 : .14, 16, 64]} />
            <meshPhysicalMaterial color="#80c9ed" metalness={.94} roughness={.14} emissive="#168fff" emissiveIntensity={.72} />
          </mesh>)}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.78, .075, 14, 64]} />
            <meshBasicMaterial color="#70eaff" />
          </mesh>
          {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((angle, index) => <group key={index} rotation={[0, angle, 0]}>
            <mesh position={[1.84, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[.13, .13, 3.35, 16]} />
              <meshStandardMaterial color="#397fa8" metalness={.94} roughness={.18} emissive="#087fd8" emissiveIntensity={.5} />
            </mesh>
            <mesh position={[1.84, 0, 0]}>
              <sphereGeometry args={[.19, 20, 16]} />
              <meshBasicMaterial color="#9af3ff" />
            </mesh>
          </group>)}
          <pointLight color="#078fff" intensity={4.2} distance={9} />
          <pointLight color="#4be4ff" intensity={2.1} distance={5} />
        </group>
        {/* Blue armored service panels and luminous edge rails complete the bay. */}
        {[-3.42, 3.42].map((x, index) => <group key={index} position={[x, .58, 0]}>
          <RoundedBox args={[.34, .22, 3.85]} radius={.08} smoothness={4}>
            <meshStandardMaterial color="#39799b" metalness={.92} roughness={.2} />
          </RoundedBox>
          <mesh position={[index ? .18 : -.18, .12, 0]}>
            <boxGeometry args={[.035, .025, 3.52]} />
            <meshBasicMaterial color="#54dfff" />
          </mesh>
        </group>)}
        {[-1.72, 1.72].map((z, index) => <mesh key={index} position={[0, .49, z]}>
          <boxGeometry args={[6.65, .035, .055]} />
          <meshBasicMaterial color="#42cfff" />
        </mesh>)}
        {/* Inner branch plugs into the cockpit side; outer branch joins the existing power rail. */}
        {makeConduit(side * 4.08, side * 3.42, "inner-armour", .22, "#286b91")}
        {makeConduit(side * 4.08, side * 3.42, "inner-core", .105, "#5ce8ff")}
        {makeConduit(side * 8.16, side * 8.88, "outer-armour", .22, "#286b91")}
        {makeConduit(side * 8.16, side * 8.88, "outer-core", .105, "#5ce8ff")}
        {[side * 3.42, side * 8.88].map((z, index) => <group key={index} position={[0, .96, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[.29, .075, 12, 36]} />
            <meshStandardMaterial color="#a6dff0" metalness={.94} roughness={.16} emissive="#168fff" emissiveIntensity={.5} />
          </mesh>
          <mesh><sphereGeometry args={[.13, 20, 16]} /><meshBasicMaterial color="#b8faff" /></mesh>
        </group>)}
      </group>;
    })}
  </group>;
}

function buildHallRoute(from: RoomId, to: AreaId) {
  const room = departments.find((item) => item.id === from)!;
  const north = room.side === "north";
  const home = new THREE.Vector3(room.position[0] - .45, .16, north ? -4.87 : 4.77);
  const exit = new THREE.Vector3(room.position[0] - .45, .16, north ? -3.1 : 3.1);
  const laneZ = north ? -2.35 : 2.35;
  const points: THREE.Vector3[] = [home, exit, new THREE.Vector3(room.position[0], .16, laneZ)];
  if (to === "ceo") {
    // Keep a wide berth around the central holographic globe and its pedestal.
    // Orthogonal waypoints prevent interpolation from cutting the globe's collision radius.
    points.push(
      new THREE.Vector3(-4.25,.16,laneZ),
      new THREE.Vector3(-4.25,.16,0),
      new THREE.Vector3(-2.15,.16,0)
    );
    return points;
  }
  if (to === "lounge") {
    points.push(new THREE.Vector3(3.45,.16,laneZ),new THREE.Vector3(8.7,.16,laneZ),new THREE.Vector3(9.35,.16,0),new THREE.Vector3(10.0,.16,-1.0));
    return points;
  }
  const target = departments.find((item) => item.id === to)!;
  const targetNorth = target.side === "north";
  const targetLane = targetNorth ? -2.35 : 2.35;
  if (north !== targetNorth) {
    // Cross the central hall on the east or west bypass, never through the globe.
    // The globe and its illuminated base occupy the middle of the hall.
    // Route agents around a wider outer corridor (not the globe's near edge).
    const bypassX = Math.abs(room.position[0] - 4.25) + Math.abs(target.position[0] - 4.25)
      <= Math.abs(room.position[0] + 4.25) + Math.abs(target.position[0] + 4.25) ? 4.25 : -4.25;
    points.push(new THREE.Vector3(bypassX,.16,laneZ),new THREE.Vector3(bypassX,.16,0),new THREE.Vector3(bypassX,.16,targetLane));
  }
  points.push(new THREE.Vector3(target.position[0],.16,targetLane),new THREE.Vector3(target.position[0]-.45,.16,targetNorth?-3.1:3.1),new THREE.Vector3(target.position[0]-.45,.16,targetNorth?-4.87:4.77));
  return points;
}

function loungePath(fromWorld: THREE.Vector3, toWorld: THREE.Vector3) {
  const cell=.35, minX=-3.15, minZ=-4.0, cols=19, rows=23;
  const toGrid=(p:THREE.Vector3)=>({x:Math.max(0,Math.min(cols-1,Math.round((p.x-13.25-minX)/cell))),z:Math.max(0,Math.min(rows-1,Math.round((p.z-minZ)/cell)))});
  const toWorldPoint=(x:number,z:number)=>new THREE.Vector3(13.25+minX+x*cell,.16,minZ+z*cell);
  const blocked=(x:number,z:number)=>{
    const lx=minX+x*cell,lz=minZ+z*cell;
    const rect=(cx:number,cz:number,hw:number,hd:number)=>Math.abs(lx-cx)<hw&&Math.abs(lz-cz)<hd;
    if(rect(.2,1.5,1.48,1.02)) return true; // billiards table + safety clearance
    if(rect(-2.25,-.15,1.08,.68)) return true; // sofa
    if(rect(2.05,2.85,1.08,1.38)) return true; // rest bed
    if(rect(-2.45,-2.65,.98,.72)) return true; // charging dock
    if(Math.hypot(lx-1.65,lz+2.25)<.82) return true; // boxing bag
    return false;
  };
  const start=toGrid(fromWorld), goal=toGrid(toWorld);
  const key=(x:number,z:number)=>z*cols+x;
  const open=[{...start,g:0,f:0}], came=new Map<number,number>(), cost=new Map<number,number>([[key(start.x,start.z),0]]);
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  let found=false,guard=0;
  while(open.length&&guard++<3000){
    open.sort((a,b)=>a.f-b.f);
    const cur=open.shift()!;
    if(cur.x===goal.x&&cur.z===goal.z){found=true;break;}
    for(const [dx,dz] of dirs){
      const x=cur.x+dx,z=cur.z+dz;
      if(x<0||x>=cols||z<0||z>=rows||blocked(x,z))continue;
      if(dx&&dz&&(blocked(cur.x+dx,cur.z)||blocked(cur.x,cur.z+dz)))continue;
      const k=key(x,z),g=cur.g+(dx&&dz?1.414:1);
      if(g>=(cost.get(k)??Infinity))continue;
      cost.set(k,g);came.set(k,key(cur.x,cur.z));
      const h=Math.hypot(goal.x-x,goal.z-z);
      open.push({x,z,g,f:g+h});
    }
  }
  if(!found)return [toWorld.clone()];
  const keys=[key(goal.x,goal.z)];let k=keys[0];
  while(k!==key(start.x,start.z)&&came.has(k)){k=came.get(k)!;keys.push(k);}
  keys.reverse();
  // Keep each grid waypoint: the route stays inside the A* corridor around furniture.
  return keys.slice(1).map(v=>toWorldPoint(v%cols,Math.floor(v/cols)));
}

const loungePatrols: [number,number][][] = [
  [[-2.8,2.8],[2.9,.8],[0,-3.8]],
  [[2.9,.8],[0,-3.8],[-2.8,2.8]],
  [[0,-3.8],[-2.8,2.8],[2.9,.8]],
  [[-2.8,3.7],[2.9,-3.7],[0,3.8]],
  [[2.9,-3.7],[0,3.8],[-2.8,3.7]],
  [[0,3.8],[-2.8,3.7],[2.9,-3.7]],
];

function HallCourier({ index, color, label, task, onComplete }: { index: number; color: string; label: string; task?: { to: AreaId; key: number }; onComplete: (key: number) => void }) {
  const root=useRef<THREE.Group>(null);
  const position=useRef(new THREE.Vector3());
  const route=useRef<THREE.Vector3[]>([]);
  const stopIndices=useRef<number[]>([]);
  const routeIndex=useRef(0);
  const waitUntil=useRef(0);
  const completedKey=useRef<number|null>(null);
  const activeTaskKey=useRef<number|null>(null);
  const destinationIndex=useRef<number|null>(null);
  const stopPhase=useRef<"destination"|"home"|null>(null);
  const [gesture,setGesture]=useState<"handoff"|"receive"|null>(null);
  const speed=.62;
  const home=useMemo(()=>{
    const room=departments.find(item=>item.id===activeRobots[index])!;
    return new THREE.Vector3(room.position[0]-.45,.16,room.side==="north"?-4.87:4.77);
  },[index]);

  const makeLeisureRoute=(from:THREE.Vector3)=>{
    const commute=buildHallRoute(activeRobots[index],"lounge");
    const points=[from.clone(),...commute.slice(1)];
    const stops:number[]=[];
    let current=commute[commute.length-1].clone();
    loungePatrols[index].forEach(([x,z])=>{
      const target=new THREE.Vector3(13.25+x,.16,z);
      points.push(...loungePath(current,target));
      current=target;
      stops.push(points.length-1);
    });
    const first=new THREE.Vector3(13.25+loungePatrols[index][0][0],.16,loungePatrols[index][0][1]);
    points.push(...loungePath(current,first));
    stops.push(points.length-1);
    return {points,stops};
  };

  useEffect(()=>{
    if(position.current.lengthSq()<.001)position.current.copy(home);
    const current=position.current.clone();
    if(task&&activeTaskKey.current!==task.key){
      activeTaskKey.current=task.key;completedKey.current=null;stopIndices.current=[];
      // Return along the corridor the agent actually used; never draw a
      // straight line from an arbitrary position through department glass walls.
      let returningHome: THREE.Vector3[];
      if(current.x>9.6){
        returningHome=[current,...loungePath(current,new THREE.Vector3(10.0,.16,-1.0)),new THREE.Vector3(8.7,.16,-2.35),...buildHallRoute(activeRobots[index],"lounge").slice(0,3).reverse(),home.clone()];
      }else if(route.current.length>1 && routeIndex.current>0){
        const oldRoute=route.current;
        const oldIndex=Math.min(routeIndex.current,oldRoute.length);
        const oldDestination=destinationIndex.current;
        const headingHome=activeTaskKey.current!==null && oldDestination!==null && oldIndex>oldDestination;
        returningHome=headingHome
          ? [current,...oldRoute.slice(oldIndex)]
          : [current,...oldRoute.slice(0,oldIndex).reverse()];
        if(returningHome.length<2 || returningHome[returningHome.length-1].distanceTo(home)>.35) returningHome.push(home.clone());
      }else{
        returningHome=[current,home.clone()];
      }
      const outward=buildHallRoute(activeRobots[index],task.to);
      route.current=[...returningHome,...outward.slice(1),...outward.slice(0,-1).reverse().map(p=>p.clone())];
      destinationIndex.current=returningHome.length+outward.length-2;
      stopPhase.current=null;setGesture(null);
      routeIndex.current=1;waitUntil.current=0;
    }else if(!task&&activeTaskKey.current!==null){
      activeTaskKey.current=null;
      const idle=makeLeisureRoute(current.distanceTo(home)<.6?home.clone():current);
      route.current=idle.points;stopIndices.current=idle.stops;routeIndex.current=1;waitUntil.current=0;
    }else if(!task&&route.current.length===0){
      position.current.copy(home);
      const idle=makeLeisureRoute(home);
      route.current=idle.points;stopIndices.current=idle.stops;routeIndex.current=1;
    }
  },[task?.key,task?.to,index,home]);

  useFrame(({clock},delta)=>{
    if(!root.current)return;
    if(route.current.length<2){position.current.copy(home);root.current.position.copy(position.current);return;}
    const now=clock.getElapsedTime();
    if(now<waitUntil.current){root.current.position.copy(position.current);return;}
    if(waitUntil.current>0){
      waitUntil.current=0;
      if(stopPhase.current==="destination"){stopPhase.current=null;setGesture(null);}
      else if(stopPhase.current==="home"){
        stopPhase.current=null;setGesture(null);
        if(task&&completedKey.current!==task.key){completedKey.current=task.key;onComplete(task.key);return;}
      }
    }
    const target=route.current[routeIndex.current];
    if(!target)return;
    const direction=target.clone().sub(position.current),distance=direction.length();
    if(distance<.055){
      position.current.copy(target);
      const reached=routeIndex.current++;
      if(activeTaskKey.current!==null&&reached===destinationIndex.current){stopPhase.current="destination";setGesture("handoff");waitUntil.current=now+3;}
      else if(activeTaskKey.current!==null&&routeIndex.current>=route.current.length){stopPhase.current="home";setGesture("receive");waitUntil.current=now+3;}
      else if(activeTaskKey.current===null&&stopIndices.current.includes(reached))waitUntil.current=now+20;
      if(routeIndex.current>=route.current.length){
        if(activeTaskKey.current!==null&&task){
          if(stopPhase.current!=="home"){stopPhase.current="home";setGesture("receive");waitUntil.current=now+3;}
        }else if(activeTaskKey.current===null){
          // Return to stop one, then repeat the three-stop circuit.
          routeIndex.current=stopIndices.current[0]+1;
        }
      }
    }else{
      const step=Math.min(distance,speed*delta);direction.normalize();
      position.current.addScaledVector(direction,step);
      root.current.position.copy(position.current);
      root.current.rotation.y=Math.atan2(direction.x,direction.z);
      root.current.position.y+=Math.abs(Math.sin(now*4+index))*.022;
    }
  });
  return <group ref={root} position={[home.x,home.y,home.z]}><Robot position={[0,0,0]} color={color} label={label} walking showLabel gesture={gesture}/></group>;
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

function Hub({ selected, onSelect, menuMode }: { selected: boolean; onSelect: () => void; menuMode: boolean }) {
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
  return <group onClick={(event) => { event.stopPropagation(); if (!menuMode) onSelect(); }}>
    <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[1.82, 1.82, 0.22, 56]} /><meshStandardMaterial color="#224b59" roughness={0.58} metalness={0.18} /></mesh>
    <mesh position={[0, 0.29, 0]}><torusGeometry args={[1.52, 0.045, 12, 56]} /><meshBasicMaterial color="#69e3cc" /></mesh>
    <group position={[0, 1.2, 0]}>
      <mesh ref={aura} scale={1.62}><sphereGeometry args={[0.76, 40, 32]} /><meshBasicMaterial color="#32d8e8" transparent opacity={0.075} depthWrite={false} /></mesh>
      <group ref={core}>
        <mesh castShadow><sphereGeometry args={[0.76,64,48]}/><meshPhysicalMaterial map={globeTexture} emissive="#063c58" emissiveIntensity={.12} metalness={.28} roughness={.38} clearcoat={.95} clearcoatRoughness={.14}/></mesh>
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
    {!menuMode && <Html position={[0, 2.65, -0.1]} center distanceFactor={16} zIndexRange={[25, 0]}><div className="ceo-sign">BOSS · AI CORE <span>TRUNG TÂM ĐIỀU PHỐI</span></div></Html>}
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




function ShipCabin() {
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

    {/* Rebuilt bow and bridge are rendered by FrontBridge. */}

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
    <group ref={engineLights}>
      {[-1, 1].map((side) => <mesh key={side} position={[17.8, 0.15, side * 6.65]}>
        <circleGeometry args={[0.48, 24]} />
        <meshBasicMaterial color="#79eaff" transparent opacity={0.8} />
      </mesh>)}
    </group>

  </group>;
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

function Scene({ selected, onSelect, onBackground, dispatches, onDispatchComplete, compact }: { selected: AreaId; onSelect: (id: AreaId) => void; onBackground: () => void; dispatches: { from: RoomId; to: AreaId; key: number }[]; onDispatchComplete: (keys: number[]) => void; compact: boolean }) {
  const agentQueues = activeRobots.map((from) => dispatches.filter((task) => task.from === from));
  return <Canvas
    // Keep the 3D office responsive on integrated GPUs and laptop displays.
    shadows={false}
    dpr={[0.72, 1.08]}
    camera={{ position: [20, 21, 23], fov: 38, near: 0.1, far: 260 }}
    gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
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
    <ShipCabin />
    <OfficeFloor />
    <FrontBridge />
    <EnergyPods />
    {departments.map((room) => <Room key={room.id} room={room} onSelect={() => onSelect(room.id)} />)}
    {agentQueues.map((tasks,index) => <HallCourier key={activeRobots[index]} index={index} color={departments[index].color} label={departments[index].title} task={tasks[0] ? {to:tasks[0].to,key:tasks[0].key} : undefined} onComplete={(key) => onDispatchComplete([key])} />)}
    <Hub selected={selected === "ceo"} onSelect={() => onSelect("ceo")} menuMode={compact} />
    <Lounge selected={selected === "lounge"} onSelect={() => onSelect("lounge")} menuMode={compact} />
    <SideEngines />
    <PowerConduits />

    <CameraRig selected={selected} compact={compact} />
  </Canvas>;
}

function CameraRig({ selected, compact }: { selected: AreaId; compact: boolean }) {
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
    if (compact) {
      destination.current.set(40, 43, 47);
      target.current.set(0, 0, 0);
      return;
    }
    const next = destinations.get(selected)!;
    destination.current.copy(next[0]);
    target.current.copy(next[1]);
  }, [compact, destinations, selected]);
  useFrame((_, delta) => {
    const controls = orbit.current;
    if (!controls) return;
    const blend = 1 - Math.exp(-delta * 2.1);
    camera.position.lerp(destination.current, blend);
    controls.target.lerp(target.current, blend);
    controls.update();
  });
  return <OrbitControls ref={orbit} makeDefault enableDamping dampingFactor={0.08} minDistance={7} maxDistance={90} minPolarAngle={0.25} maxPolarAngle={Math.PI / 2.08} autoRotate={selected === null && !compact} autoRotateSpeed={0.12} />;
}

export default function OfficeScene({ selected, onSelect, onBackground, dispatches, onDispatchComplete, compact = false }: { selected: AreaId; onSelect: (id: AreaId) => void; onBackground: () => void; dispatches: { from: RoomId; to: AreaId; key: number }[]; onDispatchComplete: (keys: number[]) => void; compact?: boolean }) {
  return <Scene selected={selected} onSelect={onSelect} onBackground={onBackground} dispatches={dispatches} onDispatchComplete={onDispatchComplete} compact={compact} />;
}
