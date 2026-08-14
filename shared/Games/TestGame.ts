
import { MovingPlayerGame, type MovingPlayerMsg, type MovingPlayerState, type MultiplayerState } from "./MovingPlayers";
import { GameProd } from "../GameClasses/Game";
import { polygonEnvironment } from "../Util/Polygons";
import { parsePolygons } from "../Util/SVGPolygons";
import type { XmlElement } from "../Util/XmlElements";

type Gametype = {
    player: { msg: MovingPlayerMsg, state: MovingPlayerState, own: MultiplayerState }
}

export const TestGame = (layers: { [s: string]: XmlElement }) => GameProd<Gametype>(
  { player: MovingPlayerGame(32) },
  { player: (state) => ({
      environment: polygonEnvironment(parsePolygons(layers["Walls"])),
      players: state.player,
    }) },
);
