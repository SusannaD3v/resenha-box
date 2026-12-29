export type GameId = "quiplash" | "fibbage" | "drawful" | "pictionary";

export type IntensityLevel = "leve" | "acido" | "sem-filtro";

export type GameCategory = "classico" | "o-tema-e-voce";

export type PictionaryDifficulty = "facil" | "media" | "dificil";

export type DisplayMode = "mobile-only" | "stage-tv";

export type AvatarId =
  | "cifrao"
  | "playboy"
  | "coroa"
  | "caveira-oculos"
  | "fogo"
  | "dado"
  | "raio"
  | "martini"
  | "royal-salute"
  | "latao-skol"
  | "sonic"
  | "dinossauro"
  | "pica-pau"
  | "hello-kitty"
  | "uno-mais-4"
  | "isqueiro-bic"
  | "alien"
  | "bateria-1"
  | "cone"
  | "bola-8"
  | "maconha";

export interface AvatarOption {
  id: AvatarId;
  emoji: string;
  label: string;
  accent: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: "cifrao", emoji: "💲", label: "Cifrão ($)", accent: "#d4af37" },
  { id: "playboy", emoji: "🐰", label: "Coelhinho da Playboy", accent: "#f3d98b" },
  { id: "coroa", emoji: "👑", label: "Coroa", accent: "#facc15" },
  { id: "caveira-oculos", emoji: "💀", label: "Caveira de Óculos", accent: "#e4e4e7" },
  { id: "fogo", emoji: "🔥", label: "Fogo", accent: "#f97316" },
  { id: "dado", emoji: "🎲", label: "Dado", accent: "#f3d98b" },
  { id: "raio", emoji: "⚡", label: "Raio", accent: "#facc15" },
  { id: "martini", emoji: "🍸", label: "Taça de Martini", accent: "#5fd1d1" },
  { id: "royal-salute", emoji: "🥃", label: "Royal Salute", accent: "#3b82f6" },
  { id: "latao-skol", emoji: "🍺", label: "Latão de Skol", accent: "#facc15" },
  { id: "sonic", emoji: "🦔", label: "Sonic", accent: "#38bdf8" },
  { id: "dinossauro", emoji: "🦖", label: "Dinossauro T-Rex", accent: "#9ca3af" },
  { id: "pica-pau", emoji: "🐦", label: "Pica-Pau", accent: "#ef4444" },
  { id: "hello-kitty", emoji: "🎀", label: "Hello Kitty Dark", accent: "#c026d3" },
  { id: "uno-mais-4", emoji: "🃏", label: "Carta +4 do Uno", accent: "#facc15" },
  { id: "isqueiro-bic", emoji: "🔥", label: "Isqueiro Bic", accent: "#fb923c" },
  { id: "alien", emoji: "👽", label: "Alien", accent: "#4ade80" },
  { id: "bateria-1", emoji: "🪫", label: "Bateria 1%", accent: "#ef4444" },
  { id: "cone", emoji: "🚧", label: "Cone de Trânsito", accent: "#fb923c" },
  { id: "bola-8", emoji: "🎱", label: "Bola 8", accent: "#d4af37" },
  { id: "maconha", emoji: "🌿", label: "Folha de Maconha", accent: "#22c55e" },
];

export const GAME_META: Record<
  GameId,
  {
    id: GameId;
    name: string;
    subtitle: string;
    shortRule: string;
    supportsCategory: boolean;
    supportsIntensity: boolean;
    badge: string;
  }
> = {
  quiplash: {
    id: "quiplash",
    name: "Quiplash",
    subtitle: "Batalha de Respostas",
    shortRule: "Duelos 1v1 com pareamento circular. A sala vota na resposta mais criativa.",
    supportsCategory: false,
    supportsIntensity: true,
    badge: "1v1",
  },
  fibbage: {
    id: "fibbage",
    name: "Fibbage",
    subtitle: "Jogo do Blefe",
    shortRule: "Invente uma mentira convincente, engane a mesa e acerte a verdade.",
    supportsCategory: true,
    supportsIntensity: true,
    badge: "Blefe",
  },
  drawful: {
    id: "drawful",
    name: "Drawful",
    subtitle: "Desenho & Blefe",
    shortRule: "Desenhe sem borracha, crie títulos falsos pros rabiscos e ache o original.",
    supportsCategory: false,
    supportsIntensity: false,
    badge: "Caos",
  },
  pictionary: {
    id: "pictionary",
    name: "Pictionary",
    subtitle: "Adivinhe o Desenho",
    shortRule: "Escolha Fácil (+1), Média (+2) ou Difícil (+3). Quem acertar primeiro leva.",
    supportsCategory: false,
    supportsIntensity: true,
    badge: "60s",
  },
};

export const INTENSITY_META: Record<
  IntensityLevel,
  { label: string; description: string }
> = {
  leve: {
    label: "Leve",
    description: "Aquecimento e humor cotidiano",
  },
  acido: {
    label: "Ácido",
    description: "Constrangedor, vida noturna e indiretas",
  },
  "sem-filtro": {
    label: "Sem Filtro (+18)",
    description: "Picante, pesado e sem noção",
  },
};

export function mergesSpicyIntensity(gameId: GameId): boolean {
  return gameId === "quiplash" || gameId === "fibbage";
}

export function getIntensityOptions(
  gameId: GameId
): { value: IntensityLevel; label: string }[] {
  if (mergesSpicyIntensity(gameId)) {
    return [
      { value: "leve", label: INTENSITY_META.leve.label },
      { value: "acido", label: "Ácido / Sem Filtro (+18)" },
    ];
  }
  return (Object.keys(INTENSITY_META) as IntensityLevel[]).map((lvl) => ({
    value: lvl,
    label: INTENSITY_META[lvl].label,
  }));
}

export function getIntensityLabel(
  gameId: GameId,
  intensity: IntensityLevel
): string {
  if (
    mergesSpicyIntensity(gameId) &&
    (intensity === "acido" || intensity === "sem-filtro")
  ) {
    return "Ácido / Sem Filtro (+18)";
  }
  return INTENSITY_META[intensity].label;
}

export const CATEGORY_META: Record<
  GameCategory,
  { label: string; description: string }
> = {
  classico: {
    label: "Clássico",
    description: "Prompts gerais de festa e absurdos",
  },
  "o-tema-e-voce": {
    label: "O Tema é Você",
    description: "Perguntas usando os nomes da galera na sala",
  },
};

export interface Player {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  isBot: boolean;
  score: number;
  lastRoundDelta: number;
  connected: boolean;
}

export interface RoomConfig {
  gameId: GameId;
  rounds: number; // minimum 2
  intensity: IntensityLevel;
  category: GameCategory;
  drinkMode: boolean;
  displayMode: DisplayMode;
  fibbageTruthSec?: number;
  fibbageBluffSec?: number;
}

// --- Deck JSON schemas ---

export interface QuiplashPromptItem {
  id: string;
  category: GameCategory;
  level: IntensityLevel;
  prompt: string;
}

export interface FibbagePromptItem {
  id: string;
  category: GameCategory;
  level: IntensityLevel;
  prompt?: string; // classico
  answer?: string; // classico
  secretQuestion?: string; // o-tema-e-voce
  stagePrompt?: string; // o-tema-e-voce (uses {{jogador}})
}

export interface DrawfulPromptItem {
  id: string;
  category: GameCategory;
  level: IntensityLevel;
  prompt: string;
}

export interface PictionaryPromptItem {
  id: string;
  category: GameCategory;
  level: IntensityLevel;
  difficulty: PictionaryDifficulty;
  word: string;
}

// --- Game State Slices ---

export interface QuiplashDuel {
  id: string;
  prompt: string;
  playerAId: string;
  playerBId: string;
  answerA: string | null;
  answerB: string | null;
  timedOutA?: boolean;
  timedOutB?: boolean;
  votes: Record<string, "A" | "B">; // voterId -> choice
  pointsAwarded?: {
    playerA: number;
    playerB: number;
    unanimousWinner?: "A" | "B";
  };
}

export interface QuiplashState {
  phase:
    | "answering"
    | "voting"
    | "duel-reveal"
    | "drink-penalty"
    | "round-scoreboard"
    | "game-over";
  duels: QuiplashDuel[];
  activeDuelIndex: number;
  isDoubleRound: boolean;
  timerEndsAt?: number;
  timerDurationSec?: number;
  shotsCount?: Record<string, number>;
  pendingBonusShot?: {
    winnerId: string;
    loserId: string;
    chosenVictimId?: string;
  } | null;
}

export interface FibbageOption {
  id: string;
  text: string;
  authorIds: string[]; // empty if real truth or house lie
  isTruth: boolean;
  isHouseLie?: boolean;
}

export interface FibbageSecretEntry {
  playerId: string;
  roundNumber: number;
  questionId: string;
  secretQuestion: string;
  stagePrompt: string;
  realAnswer: string | null;
}

export interface FibbageBestBluff {
  text: string;
  authorIds: string[];
  victimsCount: number;
}

export interface FibbageMatchStats {
  fooledCount: Record<string, number>; // playerId -> total people fooled
  gotFooledCount: Record<string, number>; // playerId -> total times fell for a bluff
  truthCount: Record<string, number>; // playerId -> total truths guessed right
  shotsCount: Record<string, number>; // playerId -> total shots taken (Modo Copo)
  bestBluff: FibbageBestBluff | null; // single bluff that fooled the most people
}

export interface FibbageState {
  phase:
    | "secret-setup"
    | "bluffing"
    | "voting"
    | "reveal"
    | "round-scoreboard"
    | "drink-penalty"
    | "awards"
    | "game-over";
  secrets: FibbageSecretEntry[];
  turnIndex: number;
  totalTurnsInRound: number;
  currentPrompt: string;
  currentTruth: string;
  subjectPlayerId: string | null; // for o-tema-e-voce
  lies: Record<string, string>; // playerId -> lie text
  options: FibbageOption[];
  votes: Record<string, string>; // voterId -> optionId
  turnPoints: Record<string, number>;
  stats: FibbageMatchStats;
  isDoubleRound: boolean;
  phaseEndsAt: number | null;
  phaseDurationSec: number;
}

export interface DrawfulDrawing {
  id: string;
  artistId: string;
  realPrompt: string;
  imageDataUrl: string | null;
  lies: Record<string, string>; // playerId -> fake title
  options: FibbageOption[];
  votes: Record<string, string>; // voterId -> optionId
  ratings: Record<string, "like" | "dislike">; // playerId -> like/dislike
  turnPoints: Record<string, number>;
}

export interface DrawfulGalleryEntry {
  id: string;
  artistId: string;
  realPrompt: string;
  imageDataUrl: string;
  likes: number;
  dislikes: number;
}

export interface DrawfulMatchStats {
  artistGuessedCount: Record<string, number>; // artistId -> total people who guessed their drawings
  artistMissedCount: Record<string, number>; // artistId -> total people who failed to guess their drawings
  correctGuessCount: Record<string, number>; // playerId -> total other drawings guessed right
  fooledCount: Record<string, number>; // playerId -> total people fooled by fake titles
  shotsCount: Record<string, number>; // playerId -> total shots taken (Modo Shot)
  gallery: DrawfulGalleryEntry[];
}

export interface DrawfulState {
  phase:
    | "drawing"
    | "titling"
    | "voting"
    | "reveal"
    | "round-scoreboard"
    | "drink-penalty"
    | "awards"
    | "game-over";
  drawings: DrawfulDrawing[];
  activeDrawingIndex: number;
  stats: DrawfulMatchStats;
  phaseEndsAt: number | null;
  phaseDurationSec: number;
}

export interface PictionaryOption {
  difficulty: PictionaryDifficulty;
  word: string;
  points: 1 | 2 | 3;
}

export interface PictionaryGuess {
  id: string;
  playerId: string;
  text: string;
  isCorrect: boolean;
  timestamp: number;
}

export interface PictionaryState {
  phase:
    | "choosing"
    | "drawing"
    | "turn-reveal"
    | "round-scoreboard"
    | "game-over";
  turnOrder: string[]; // player IDs for the current round
  activeTurnIndex: number;
  drawerId: string;
  wordOptions: PictionaryOption[];
  chosenOption: PictionaryOption | null;
  canvasDataUrl: string | null;
  timerEndsAt: number | null;
  guesses: PictionaryGuess[];
  winnerId: string | null;
  pointsAwarded: number;
}

export interface DrinkPenalty {
  playerId: string;
  reason: string;
}

export type RoomStatus = "lobby" | "playing" | "finished";

export interface RoomState {
  code: string;
  createdAt: number;
  updatedAt: number;
  /** Monotonic counter bumped on startGame / returnToLobby so resets always beat stale states */
  matchGeneration?: number;
  status: RoomStatus;
  config: RoomConfig;
  players: Player[];
  currentRound: number;
  usedPromptIds: string[];
  drinkPenalties: DrinkPenalty[];
  quiplash?: QuiplashState;
  fibbage?: FibbageState;
  drawful?: DrawfulState;
  pictionary?: PictionaryState;
}
