export type Player = 1 | 2;
export type Cell = 0 | Player; // 0 = فاضي
export type Board = Cell[][];

export const ROWS = 6;
export const COLS = 7;

// لوحة فاضية 6×7
export const createBoard = (): Board =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0));

// يرمي قرص بالعمود. يرجّع لوحة جديدة، أو null إذا العمود ممتلئ
export function dropDisc(board: Board, col: number, player: Player): Board | null {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) {
      const next = board.map((row) => [...row]);
      next[r][col] = player;
      return next;
    }
  }
  return null;
}

// هل اللاعب عنده 4 متتالية؟
export function checkWin(board: Board, player: Player): boolean {
  const dirs = [
    [0, 1], // أفقي
    [1, 0], // عمودي
    [1, 1], // قطري ↘
    [1, -1], // قطري ↙
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of dirs) {
        let count = 0;
        for (let i = 0; i < 4; i++) {
          if (board[r + dr * i]?.[c + dc * i] === player) count++;
        }
        if (count === 4) return true;
      }
    }
  }
  return false;
}

// تعادل: الصف الأول كله ممتلئ
export const isDraw = (board: Board): boolean =>
  board[0].every((cell) => cell !== 0);
export type Position = [row: number, col: number];

// الصف اللي رح ينزل فيه القرص (أو -1 إذا العمود ممتلئ)
export function getDropRow(board: Board, col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

// ترجّع إحداثيات الأقراص الأربعة الفائزة، أو null إذا ما في فوز
export function getWinningCells(board: Board, player: Player): Position[] | null {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of dirs) {
        const cells: Position[] = [];
        for (let i = 0; i < 4; i++) {
          const rr = r + dr * i;
          const cc = c + dc * i;
          if (board[rr]?.[cc] === player) cells.push([rr, cc]);
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return null;
}