import { departments, type RoomId } from "./agentCatalog";

export type AgentMode = "STATIONED" | "IDLE" | "MOVING" | "ARRIVING" | "WORKING" | "BREAK";
export type Point3 = [number, number, number];

const byId = new Map(departments.map((room) => [room.id, room]));

export function getRoom(roomId: RoomId) {
  return byId.get(roomId)!;
}

/**
 * Routes between departments use the open central aisle. The route deliberately
 * exits each room through its open front before crossing the aisle; it does not
 * cut through transparent walls or desks.
 */
export function buildAgentRoute(
  fromRoomId: RoomId,
  toRoomId: RoomId,
  destination: Point3,
): Point3[] {
  if (fromRoomId === toRoomId) return [destination];

  const from = getRoom(fromRoomId);
  const to = getRoom(toRoomId);
  const fromDoor: Point3 = [from.position[0], 0.48, from.side === "north" ? -3.02 : 3.02];
  const fromAisle: Point3 = [from.position[0], 0.48, 0];
  const toAisle: Point3 = [to.position[0], 0.48, 0];
  const toDoor: Point3 = [to.position[0], 0.48, to.side === "north" ? -3.02 : 3.02];

  return [fromDoor, fromAisle, toAisle, toDoor, destination];
}

export function chooseWorkRoom(homeRoomId: RoomId, tripNumber: number): RoomId {
  const homeIndex = departments.findIndex((room) => room.id === homeRoomId);
  const offset = 1 + (tripNumber % (departments.length - 1));
  return departments[(homeIndex + offset) % departments.length].id;
}

export function getAgentModeLabel(mode: AgentMode): string {
  switch (mode) {
    case "STATIONED": return "TRỰC BUỒNG LÁI";
    case "IDLE": return "SẴN SÀNG";
    case "MOVING": return "DI CHUYỂN";
    case "ARRIVING": return "ĐANG ỔN ĐỊNH";
    case "WORKING": return "ĐANG XỬ LÝ";
    case "BREAK": return "GIẢI LAO";
  }
}
