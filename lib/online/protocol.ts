// Messages between the browser and the WebSocket server (types only).
import type { Cell, PieceType, Shape } from "../stackfall/constants.ts";

export interface PublicUser {
  username: string;
  country: string | null;
  wins: number;
  losses: number;
}

/** a player in the lobby list; busy = in a match, a room or the quick-match queue */
export interface LobbyUser extends PublicUser {
  status: "idle" | "busy";
}

/** what a player's board looks like right now, sent to the opponent several times a second */
export interface BoardSnapshot {
  grid: Cell[][];
  current: { type: PieceType; shape: Shape; color: string; x: number; y: number } | null;
  queue: PieceType[];
  hold: PieceType | null;
  score: number;
  lines: number;
  level: number;
}

export interface Attack {
  /** board rows that were cleared (for the flying animation) */
  rows: number[];
  /** the cleared rows' cells */
  colors: Cell[][];
  /** shared gap column, so both screens show the same incoming rows */
  gap: number;
}

export type ClientMsg =
  | { t: "quick" }
  | { t: "create" }
  | { t: "join"; code: string }
  | { t: "cancel" }
  | { t: "state"; s: BoardSnapshot }
  | ({ t: "attack" } & Attack)
  | { t: "dead" }
  | { t: "rematch" }
  | { t: "leave" }
  | { t: "invite"; to: string } // challenge a player from the lobby
  | { t: "uninvite" } // take back your challenge
  | { t: "accept"; from: string }
  | { t: "decline"; from: string };

export type EndReason = "topout" | "left";

export type ServerMsg =
  | { t: "hello"; user: PublicUser }
  | { t: "waiting"; code: string | null }
  | { t: "error"; message: string }
  | { t: "matched"; opponent: PublicUser }
  | { t: "countdown"; seconds: number }
  | { t: "start"; startRows: boolean[][] }
  | { t: "opp"; s: BoardSnapshot }
  | ({ t: "attack" } & Attack)
  | { t: "end"; result: "win" | "lose"; reason: EndReason; you: PublicUser; opponent: PublicUser }
  | { t: "opp-rematch" }
  | { t: "opp-left" }
  | { t: "lobby"; users: LobbyUser[] }
  | { t: "invited"; from: PublicUser } // someone challenged you
  | { t: "invite-sent"; to: PublicUser }
  | { t: "invite-gone"; from: string } // a challenge to you was taken back or expired
  | { t: "declined"; by: string; reason: "declined" | "busy" | "gone" }; // your challenge did not happen
