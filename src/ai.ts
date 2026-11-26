import { COLS, ROWS, checkWin, dropDisc, type Board, type Player } from "./game";

// نجرّب الأعمدة من الوسط للأطراف: الوسط أقوى، وبيخلّي الـ pruning أسرع
const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];

const opponent = (p: Player): Player => (p === 1 ? 2 : 1);

const validColumns = (board: Board): number[] =>
  COLUMN_ORDER.filter((c) => board[0][c] === 0);

// تقييم نافذة من 4 خانات
function scoreWindow(cells: number[], ai: Player): number {
  const me = cells.filter((c) => c === ai).length;
  const them = cells.filter((c) => c === opponent(ai)).length;
  const empty = cells.filter((c) => c === 0).length;

  if (me === 3 && empty === 1) return 5;
  if (me === 2 && empty === 2) return 2;
  if (them === 3 && empty === 1) return -4;
  return 0;
}

// تقييم اللوحة لما نوصل لآخر العمق بدون فائز
function evaluate(board: Board, ai: Player): number {
  let score = 0;

  // العمود الأوسط بيعطي فرص أكثر
  for (let r = 0; r < ROWS; r++) {
    if (board[r][3] === ai) score += 3;
  }

  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of dirs) {
        const endR = r + dr * 3;
        const endC = c + dc * 3;
        if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) continue;
        const cells = [0, 1, 2, 3].map((i) => board[r + dr * i][c + dc * i]);
        score += scoreWindow(cells, ai);
      }
    }
  }
  return score;
}

function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  aiTurn: boolean,
  ai: Player
): number {
  // الفوز الأسرع أحسن، والخسارة الأبطأ أحسن (بسبب + depth)
  if (checkWin(board, ai)) return 1_000_000 + depth;
  if (checkWin(board, opponent(ai))) return -1_000_000 - depth;

  const cols = validColumns(board);
  if (cols.length === 0) return 0; // تعادل
  if (depth === 0) return evaluate(board, ai);

  if (aiTurn) {
    let best = -Infinity;
    for (const col of cols) {
      const next = dropDisc(board, col, ai)!;
      best = Math.max(best, minimax(next, depth - 1, alpha, beta, false, ai));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break; // قصّ الفرع
    }
    return best;
  }

  let best = Infinity;
  for (const col of cols) {
    const next = dropDisc(board, col, opponent(ai))!;
    best = Math.min(best, minimax(next, depth - 1, alpha, beta, true, ai));
    beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

// يرجّع رقم العمود الأفضل للـ AI
export function getBestMove(board: Board, ai: Player, depth: number): number {
  let bestScore = -Infinity;
  let bestCol = validColumns(board)[0];
  let alpha = -Infinity;

  for (const col of validColumns(board)) {
    const next = dropDisc(board, col, ai)!;
    const score = minimax(next, depth - 1, alpha, Infinity, false, ai);
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
    alpha = Math.max(alpha, bestScore);
  }
  return bestCol;
}