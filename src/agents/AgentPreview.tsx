import { Canvas } from "@react-three/fiber";
import { OrbitControls, RoundedBox, ContactShadows, Environment } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";

function PreviewBot({ color }: { color: string }) {
  const root = useRef<THREE.Group>(null);
  return <group ref={root} scale={1.3} position={[0, -0.82, 0]}>
    <mesh position={[0, 0.18, 0]} castShadow><cylinderGeometry args={[0.24,0.29,0.46,20]}/><meshStandardMaterial color={color} roughness={0.38} metalness={0.2}/></mesh>
    <RoundedBox args={[0.43,0.285,0.055]} radius={0.07} smoothness={6} position={[0,0.205,0.205]} castShadow><meshStandardMaterial color="#05070b" metalness={0.58} roughness={0.27}/></RoundedBox>
    <RoundedBox args={[0.34,0.105,0.05]} radius={0.03} smoothness={6} position={[0,-0.025,0.205]} castShadow><meshStandardMaterial color="#05070b" metalness={0.58} roughness={0.27}/></RoundedBox>
    <mesh position={[0,0.49,0]} castShadow><sphereGeometry args={[0.29,24,16]}/><meshStandardMaterial color={color} roughness={0.34} metalness={0.18}/></mesh>
    <mesh position={[0,0.79,0]}><cylinderGeometry args={[0.075,0.09,0.1,20]}/><meshStandardMaterial color="#637f89" metalness={0.72} roughness={0.28}/></mesh>
    {([-1,1] as const).map(side=><mesh key={side} position={[side*0.285,0.34,0]}><sphereGeometry args={[0.105,20,16]}/><meshPhysicalMaterial color={color} metalness={0.62} roughness={0.3}/></mesh>)}
    <group position={[0,0.49,0]}>
      <RoundedBox args={[0.43,0.205,0.055]} radius={0.075} smoothness={6} position={[0,-0.025,0.326]}><meshBasicMaterial color="#05070b" toneMapped={false}/></RoundedBox>
      {([-1,1] as const).map(side=><mesh key={side} position={[side*0.082,-0.02,0.359]}><sphereGeometry args={[0.032,20,16]}/><meshBasicMaterial color={color} toneMapped={false}/></mesh>)}
      <mesh position={[0,0.29,0]}><cylinderGeometry args={[0.025,0.035,0.18,12]}/><meshStandardMaterial color="#a9bbc0" metalness={0.45} roughness={0.3}/></mesh>
      <mesh position={[0,0.39,0]}><sphereGeometry args={[0.055,20,14]}/><meshBasicMaterial color={color} toneMapped={false}/></mesh>
    </group>
    {([-1,1] as const).map(side=><group key={side}>
      <mesh position={[side*0.31,0.21,0]} rotation={[0,0,side*0.16]}><capsuleGeometry args={[0.075,0.2,5,10]}/><meshStandardMaterial color={color} roughness={0.4} metalness={0.16}/></mesh>
      <mesh position={[side*0.32,0.06,0]}><sphereGeometry args={[0.075,16,12]}/><meshStandardMaterial color="#637f89"/></mesh>
      <mesh position={[side*0.105,-0.11,0]}><capsuleGeometry args={[0.09,0.18,5,10]}/><meshStandardMaterial color={color} roughness={0.42} metalness={0.14}/></mesh>
      <RoundedBox args={[0.18,0.07,0.29]} radius={0.025} smoothness={4} position={[side*0.105,-0.24,0.055]}><meshStandardMaterial color="#526b77" metalness={0.46} roughness={0.34}/></RoundedBox>
    </group>)}
  </group>;
}

export default function AgentPreview({ color }: { color: string }) {
  return <div className="agent-preview-canvas">
    <Canvas camera={{ position:[0,0.15,3.5], fov:38 }} dpr={[1,1.6]} shadows>
      <color attach="background" args={["#07141e"]}/>
      <ambientLight intensity={1.15}/>
      <directionalLight position={[3,4,4]} intensity={2.2} castShadow/>
      <pointLight position={[-3,1,1]} color={color} intensity={16}/>
      <PreviewBot color={color}/>
      <ContactShadows position={[0,-0.9,0]} opacity={0.4} scale={3.5} blur={2.4}/>
      <Environment preset="city"/>
      <OrbitControls autoRotate autoRotateSpeed={1.25} enablePan={false} enableZoom={false} minPolarAngle={Math.PI/2.7} maxPolarAngle={Math.PI/1.8}/>
    </Canvas>
    <span className="agent-preview-hint">360° · KÉO ĐỂ XOAY</span>
  </div>;
}
