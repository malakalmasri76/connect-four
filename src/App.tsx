import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import {
  createBoard,
  dropDisc,
  getDropRow,
  getWinningCells,
  isDraw,
  COLS,
  ROWS,
  type Player,
  type Position,
} from "./game";
import { getBestMove } from "./ai";
import { play, isMuted, setMuted } from "./sound";
import "./App.css";

type Mode = "pvp" | "pvc" | "campaign";
type Difficulty = "easy" | "medium" | "hard";
type Palette = "red" | "yellow" | "mixed";

type Score = {
  p1: number;
  p2: number;
  draws: number;
  streak: number;
  best: number;
};
type Scores = Record<Mode, Score>;

const NAMES: Record<Player, string> = { 1: "Red", 2: "Yellow" };
const DEPTH: Record<Difficulty, number> = { easy: 2, medium: 4, hard: 6 };

const LEVELS: { name: string; depth: number; time: number | null }[] = [
  { name: "Rookie", depth: 1, time: null },
  { name: "Apprentice", depth: 2, time: 20 },
  { name: "Strategist", depth: 3, time: 15 },
  { name: "Expert", depth: 4, time: 10 },
  { name: "Grandmaster", depth: 6, time: 8 },
];

const PALETTES: Record<Palette, string[]> = {
  red: ["#ef4444", "#fca5a5", "#ffffff"],
  yellow: ["#facc15", "#fde68a", "#ffffff"],
  mixed: ["#ef4444", "#facc15", "#60a5fa", "#ffffff"],
};

/* ---------- Storage helpers ---------- */
const STORAGE_KEY = "connect-four-unlocked";
const SCORES_KEY = "connect-four-scores";

function loadUnlocked(): number {
  try {
    return Math.min(
      Number(localStorage.getItem(STORAGE_KEY)) || 0,
      LEVELS.length - 1,
    );
  } catch {
    return 0;
  }
}

function saveUnlocked(n: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(n));
  } catch {
    /* ignore */
  }
}

const emptyScore = (): Score => ({
  p1: 0,
  p2: 0,
  draws: 0,
  streak: 0,
  best: 0,
});

function loadScores(): Scores {
  const base: Scores = {
    pvp: emptyScore(),
    pvc: emptyScore(),
    campaign: emptyScore(),
  };
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Scores>;
    return {
      pvp: { ...base.pvp, ...parsed.pvp },
      pvc: { ...base.pvc, ...parsed.pvc },
      campaign: { ...base.campaign, ...parsed.campaign },
    };
  } catch {
    return base;
  }
}

function saveScores(scores: Scores) {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
  } catch {
    /* ignore */
  }
}

function applyResult(s: Score, result: Player | "draw"): Score {
  if (result === 1) {
    const streak = s.streak + 1;
    return { ...s, p1: s.p1 + 1, streak, best: Math.max(s.best, streak) };
  }
  if (result === 2) return { ...s, p2: s.p2 + 1, streak: 0 };
  return { ...s, draws: s.draws + 1, streak: 0 };
}

/* ---------- Confetti ---------- */
// Pseudo-random number in [0, 1) that is pure: same inputs, same output
function seeded(i: number, k: number): number {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function Confetti({ palette }: { palette: Palette }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: seeded(i, 1) * 100,
        delay: seeded(i, 2) * 0.8,
        duration: 2.2 + seeded(i, 3) * 1.8,
        size: 6 + seeded(i, 4) * 8,
        color: PALETTES[palette][i % PALETTES[palette].length],
      })),
    [palette],
  );

  return (
    <div className="confetti">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.45,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------- App ---------- */
export default function App() {
  const [mode, setMode] = useState<Mode>("pvp");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [levelIndex, setLevelIndex] = useState(0);
  const [unlocked, setUnlocked] = useState(loadUnlocked);
  const [scores, setScores] = useState(loadScores);
  const [soundOn, setSoundOn] = useState(() => !isMuted());

  const [board, setBoard] = useState(createBoard);
  const [player, setPlayer] = useState<Player>(1);
  const [winner, setWinner] = useState<Player | null>(null);
  const [winningCells, setWinningCells] = useState<Position[]>([]);
  const [lastMove, setLastMove] = useState<Position | null>(null);
  const [draw, setDraw] = useState(false);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);

  const level = LEVELS[levelIndex];
  const timeLimit = mode === "campaign" ? level.time : null;
  const aiDepth = mode === "campaign" ? level.depth : DEPTH[difficulty];

  const gameOver = winner !== null || draw;
  const isAiTurn = mode !== "pvp" && player === 2 && !gameOver;

  // Save scores whenever they change
  useEffect(() => {
    saveScores(scores);
  }, [scores]);

  // Show the result card shortly after the game ends
  useEffect(() => {
    if (!gameOver) return;
    const id = setTimeout(() => setShowResult(true), 1400);
    return () => clearTimeout(id);
  }, [gameOver]);

  const makeMove = useCallback(
    (col: number) => {
      if (gameOver) return;
      const row = getDropRow(board, col);
      const next = dropDisc(board, col, player);
      if (row === -1 || !next) return; // column is full

      setBoard(next);
      setLastMove([row, col]);

      // The disc lands when the CSS drop animation ends
      const landDelay = 0.2 + (row + 1) * 0.06;
      play.drop(landDelay);

      const line = getWinningCells(next, player);
      if (line) {
        setWinner(player);
        setWinningCells(line);
        setScores((prev) => ({
          ...prev,
          [mode]: applyResult(prev[mode], player),
        }));

        if (mode === "pvp" || player === 1) play.win(landDelay + 0.15);
        else play.lose(landDelay + 0.15);

        if (mode === "campaign" && player === 1) {
          const nextLevel = levelIndex + 1;
          if (nextLevel < LEVELS.length && nextLevel > unlocked) {
            setUnlocked(nextLevel);
            saveUnlocked(nextLevel);
          }
        }
      } else if (isDraw(next)) {
        setDraw(true);
        setScores((prev) => ({
          ...prev,
          [mode]: applyResult(prev[mode], "draw"),
        }));
        play.draw(landDelay + 0.15);
      } else {
        const nextPlayer: Player = player === 1 ? 2 : 1;
        setPlayer(nextPlayer);
        setTimeLeft(nextPlayer === 1 ? timeLimit : null);
      }
    },
    [board, player, gameOver, mode, levelIndex, unlocked, timeLimit],
  );

  // Computer's turn
  useEffect(() => {
    if (!isAiTurn) return;
    const timer = setTimeout(() => {
      makeMove(getBestMove(board, 2, aiDepth));
    }, 500);
    return () => clearTimeout(timer);
  }, [isAiTurn, board, aiDepth, makeMove]);

  // Turn timer (campaign only, human turn)
  useEffect(() => {
    if (timeLeft === null || gameOver || player !== 1) return;
    if (timeLeft <= 3) play.tick();

    const id = setTimeout(() => {
      if (timeLeft <= 1) {
        // time's up: play a random column
        const open = Array.from({ length: COLS }, (_, c) => c).filter(
          (c) => board[0][c] === 0,
        );
        makeMove(open[Math.floor(Math.random() * open.length)]);
      } else {
        setTimeLeft(timeLeft - 1);
      }
    }, 1000);

    return () => clearTimeout(id);
  }, [timeLeft, gameOver, player, board, makeMove]);

  function reset(m: Mode = mode, li: number = levelIndex) {
    setShowResult(false);
    setBoard(createBoard());
    setPlayer(1);
    setWinner(null);
    setWinningCells([]);
    setLastMove(null);
    setDraw(false);
    setTimeLeft(m === "campaign" ? LEVELS[li].time : null);
  }

  function changeMode(m: Mode) {
    setMode(m);
    reset(m);
  }

  function selectLevel(i: number) {
    setLevelIndex(i);
    reset("campaign", i);
  }

  function handleColumnClick(col: number) {
    if (isAiTurn) return; // not your turn
    makeMove(col);
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setMuted(!next);
    if (next) play.tick(); // quick feedback
  }

  function resetScores() {
    setScores((prev) => ({ ...prev, [mode]: emptyScore() }));
  }

  function statusText() {
    if (winner) {
      if (mode === "pvp") return `🏆 ${NAMES[winner]} wins!`;
      if (winner === 1)
        return mode === "campaign" ? "🏆 Level cleared!" : "🏆 You win!";
      return "🤖 Computer wins!";
    }
    if (draw) return "🤝 It's a draw!";
    if (isAiTurn) return "Computer is thinking...";
    if (mode !== "pvp") return "Your turn";
    return `${NAMES[player]}'s turn`;
  }

  const score = scores[mode];
  const labels = mode === "pvp" ? ["Red", "Yellow"] : ["You", "Computer"];

  const showConfetti = winner !== null && (mode === "pvp" || winner === 1);
  const confettiPalette: Palette =
    mode === "pvp" && winner ? (winner === 1 ? "red" : "yellow") : "mixed";

  return (
    <div className="app">
      {showConfetti && <Confetti palette={confettiPalette} />}

      <button
        className="icon-btn"
        onClick={toggleSound}
        aria-label={soundOn ? "Mute sound" : "Unmute sound"}
        title={soundOn ? "Sound on" : "Sound off"}
      >
        {soundOn ? "🔊" : "🔇"}
      </button>

      <h1 className="title">Connect Four</h1>

      <div className="controls">
        <div className="segmented">
          <button
            className={mode === "pvp" ? "active" : ""}
            onClick={() => changeMode("pvp")}
          >
            Two Players
          </button>
          <button
            className={mode === "pvc" ? "active" : ""}
            onClick={() => changeMode("pvc")}
          >
            vs Computer
          </button>
          <button
            className={mode === "campaign" ? "active" : ""}
            onClick={() => changeMode("campaign")}
          >
            Campaign
          </button>
        </div>

        {mode === "pvc" && (
          <select
            className="difficulty"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value as Difficulty);
              reset();
            }}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        )}
      </div>

      {mode === "campaign" && (
        <>
          <div className="levels">
            {LEVELS.map((lv, i) => (
              <button
                key={lv.name}
                className={`level ${i === levelIndex ? "active" : ""}`}
                disabled={i > unlocked}
                onClick={() => selectLevel(i)}
              >
                <span className="level-num">{i > unlocked ? "🔒" : i + 1}</span>
                <span className="level-name">{lv.name}</span>
              </button>
            ))}
          </div>
          <p className="level-info">
            Level {levelIndex + 1}: {level.name} ·{" "}
            {level.time ? `${level.time}s per move` : "no timer"}
          </p>
        </>
      )}

      <div className="status">
        {!gameOver && <span className={`dot p${player}`} />}
        {statusText()}
      </div>

      {timeLimit !== null && (
        <div className="timer-slot">
          {!gameOver && timeLeft !== null && (
            <div className={`timer ${timeLeft <= 3 ? "danger" : ""}`}>
              <div
                className="timer-bar"
                style={{ width: `${(timeLeft / timeLimit) * 100}%` }}
              />
              <span>{timeLeft}s</span>
            </div>
          )}
        </div>
      )}

      <div className="board-wrap">
        <div className="preview-row">
          {Array.from({ length: COLS }, (_, c) => (
            <div key={c} className="preview-slot">
              {hoverCol === c &&
                !gameOver &&
                !isAiTurn &&
                board[0][c] === 0 && (
                  <div className={`cell p${player} ghost`} />
                )}
            </div>
          ))}
        </div>

        <div className={`board ${gameOver || isAiTurn ? "over" : ""}`}>
          {Array.from({ length: COLS }, (_, c) => (
            <div
              key={c}
              className="column"
              onClick={() => handleColumnClick(c)}
              onPointerEnter={(e) =>
                e.pointerType === "mouse" && setHoverCol(c)
              }
              onPointerLeave={() => setHoverCol(null)}
            >
              {Array.from({ length: ROWS }, (_, r) => {
                const isLast = lastMove?.[0] === r && lastMove?.[1] === c;
                const isWin = winningCells.some(
                  ([wr, wc]) => wr === r && wc === c,
                );
                const className = [
                  "cell",
                  board[r][c] && `p${board[r][c]}`,
                  isLast && "drop",
                  isWin && "win",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <div
                    key={r}
                    className={className}
                    style={
                      isLast
                        ? ({ "--rows-above": r + 1 } as CSSProperties)
                        : undefined
                    }
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="actions">
        {gameOver && !showResult && (
          <button className="restart" onClick={() => setShowResult(true)}>
            Scores
          </button>
        )}
        {mode === "campaign" &&
          winner === 1 &&
          levelIndex < LEVELS.length - 1 && (
            <button
              className="restart primary"
              onClick={() => selectLevel(levelIndex + 1)}
            >
              Next Level →
            </button>
          )}
        <button className="restart" onClick={() => reset()}>
          {mode === "campaign" && gameOver && winner !== 1
            ? "Retry"
            : "New Game"}
        </button>
      </div>

      {mode === "campaign" &&
        winner === 1 &&
        levelIndex === LEVELS.length - 1 && (
          <p className="level-info">
            🎉 Campaign complete! You beat the Grandmaster.
          </p>
        )}

      {gameOver && showResult && (
        <div className="overlay" onClick={() => setShowResult(false)}>
          <div className="result-card" onClick={(e) => e.stopPropagation()}>
            <button
              className="close-btn"
              onClick={() => setShowResult(false)}
              aria-label="Close"
            >
              ✕
            </button>

            <h2 className="result-title">{statusText()}</h2>

            <div className="scoreboard">
              <div className={`score-item ${winner === 1 ? "highlight" : ""}`}>
                <span className="score-label">
                  <span className="dot p1" /> {labels[0]}
                </span>
                <span className="score-value">{score.p1}</span>
              </div>
              <div className={`score-item ${draw ? "highlight" : ""}`}>
                <span className="score-label">Draws</span>
                <span className="score-value">{score.draws}</span>
              </div>
              <div className={`score-item ${winner === 2 ? "highlight" : ""}`}>
                <span className="score-label">
                  <span className="dot p2" /> {labels[1]}
                </span>
                <span className="score-value">{score.p2}</span>
              </div>
            </div>

            <div className="score-meta">
              {mode !== "pvp" && (
                <span>
                  🔥 Streak {score.streak} · Best {score.best}
                </span>
              )}
              <button className="link-btn" onClick={resetScores}>
                Reset scores
              </button>
            </div>

            <div className="actions">
              {mode === "campaign" &&
                winner === 1 &&
                levelIndex < LEVELS.length - 1 && (
                  <button
                    className="restart primary"
                    onClick={() => selectLevel(levelIndex + 1)}
                  >
                    Next Level →
                  </button>
                )}
              <button className="restart" onClick={() => reset()}>
                {mode === "campaign" && winner !== 1 && !draw
                  ? "Retry"
                  : "Play Again"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
