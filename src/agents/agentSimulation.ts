import { departments, type RoomId } from "./agentCatalog";

export type AgentMode = "STATIONED" | "IDLE" | "MOVING" | "ARRIVING" | "WORKING" | "BREAK";
export type AgentLocation = RoomId | "lounge";
export type Point3 = [number, number, number];

const byId = new Map(departments.map((room) => [room.id, room]));

export function getRoom(roomId: RoomId) {
  return byId.get(roomId)!;
}

/**
 * Department-to-department travel goes through each room's open front and the
 * central aisle. Lounge travel enters/exits through the west-side opening.
 * No route is allowed to cross a room's glass walls.
 */
export function buildAgentRoute(
  fromLocation: AgentLocation,
  toLocation: AgentLocation,
  destination: Point3,
): Point3[] {
  if (fromLocation === toLocation) return [destination];

  const points: Point3[] = [];
  if (fromLocation === "lounge") {
    points.push([9.55, 0.48, 0]);
  } else {
    const from = getRoom(fromLocation);
    points.push(
      [from.position[0], 0.48, from.side === "north" ? -3.02 : 3.02],
      [from.position[0], 0.48, 0],
    );
  }

  if (toLocation === "lounge") {
    points.push([9.55, 0.48, 0], destination);
  } else {
    const to = getRoom(toLocation);
    points.push(
      [to.position[0], 0.48, 0],
      [to.position[0], 0.48, to.side === "north" ? -3.02 : 3.02],
      destination,
    );
  }

  return points;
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
