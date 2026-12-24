export type RoomId = "research" | "content" | "media" | "customer" | "technology" | "social";
export type AreaId = RoomId | "ceo" | "boss-core" | null;
export type RoomSide = "north" | "south";

export type DepartmentDefinition = {
  id: RoomId;
  title: string;
  color: string;
  locked: boolean;
  position: [number, number, number];
  side: RoomSide;
};

export const departments: DepartmentDefinition[] = [
  { id: "research", title: "Quality Assurance", color: "#8BEA42", locked: false, position: [-6.6, 0, -5.15], side: "north" },
  { id: "content", title: "Content & Education", color: "#F044A5", locked: false, position: [0, 0, -5.15], side: "north" },
  { id: "media", title: "Media Production", color: "#00CFFF", locked: false, position: [6.6, 0, -5.15], side: "north" },
  { id: "customer", title: "Client & Projects", color: "#A855F7", locked: false, position: [-6.6, 0, 5.15], side: "south" },
  { id: "technology", title: "Web & Technology", color: "#AEB9D0", locked: false, position: [0, 0, 5.15], side: "south" },
  { id: "social", title: "Social & Communications", color: "#FF922E", locked: false, position: [6.6, 0, 5.15], side: "south" },
];

export type AgentKind = "cockpit" | "department";
export type AgentDefinition = {
  id: string;
  title: string;
  role: string;
  summary: string;
  color: string;
  kind: AgentKind;
  homePosition: [number, number, number];
  roomId?: RoomId;
  computerStation?: number;
  ceo?: boolean;
};

const cockpitAgents: AgentDefinition[] = [
  {
    id: "executive",
    title: "Executive & Planning",
    role: "Executive & Planning",
    summary: "Lập kế hoạch và điều phối công việc.",
    color: "#00D6B2",
    kind: "cockpit",
    homePosition: [-10.89, 1.22, -5.55],
    computerStation: 0,
  },
  {
    id: "ceo",
    title: "CEO",
    role: "CEO / AI Director",
    summary: "Đầu mối chỉ huy và phân công.",
    color: "#FFC928",
    kind: "cockpit",
    homePosition: [-10.89, 1.32, 0],
    computerStation: 1,
    ceo: true,
  },
  {
    id: "research-data",
    title: "Research & Data",
    role: "Research & Data",
    summary: "Nghiên cứu, phân tích và kiểm chứng dữ liệu.",
    color: "#318BFF",
    kind: "cockpit",
    homePosition: [-10.89, 1.22, 5.55],
    computerStation: 2,
  },
];

const departmentAgents: AgentDefinition[] = departments.map((room) => ({
  id: room.id,
  title: room.title,
  role: room.title,
  summary: `Agent chuyên trách bộ phận ${room.title}.`,
  color: room.color,
  kind: "department",
  roomId: room.id,
  homePosition: [
    room.position[0] - 0.45,
    0.48,
    room.position[2] + (room.side === "north" ? 0.4 : -0.5),
  ] as [number, number, number],
}));

export const AGENT_DEFINITIONS: AgentDefinition[] = [...cockpitAgents, ...departmentAgents];
