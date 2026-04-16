import { Environment, Model, resetRuns, runs, type Action, type GameDef } from './environment';

// ANSI Colors
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';

interface State {
  board: string[][];
  currentPlayer: 'X' | 'O';
  winner: 'X' | 'O' | 'Draw' | null;
}

const initialState: State = {
  board: Array(3).fill(null).map(() => Array(3).fill('')),
  currentPlayer: 'X',
  winner: null,
};

function checkWin(board: string[][]): 'X' | 'O' | 'Draw' | null {
  const lines = [
    // Rows
    [[0, 0], [0, 1], [0, 2]],
    [[1, 0], [1, 1], [1, 2]],
    [[2, 0], [2, 1], [2, 2]],
    // Cols
    [[0, 0], [1, 0], [2, 0]],
    [[0, 1], [1, 1], [2, 1]],
    [[0, 2], [1, 2], [2, 2]],
    // Diagonals
    [[0, 0], [1, 1], [2, 2]],
    [[0, 2], [1, 1], [2, 0]],
  ];

  for (const line of lines) {
    const [[r1, c1], [r2, c2], [r3, c3]] = line;
    if (board[r1]![c1] && board[r1]![c1] === board[r2]![c2] && board[r1]![c1] === board[r3]![c3]) {
      return board[r1]![c1] as 'X' | 'O';
    }
  }

  if (board.every(row => row.every(cell => cell !== ''))) {
    return 'Draw';
  }

  return null;
}

const tictactoeDef: GameDef<State> = {
  variables: [
    { name: 'move', values: Array.from({ length: 9 }, (_, i) => [i % 3, Math.floor(i / 3)]) },
  ],
  perform: (state, action) => {
    const [x, y] = action.find(a => a.variable === 'move')!.value;

    if (state.winner) return state;

    if (state.board[y]![x] !== '') {
      return { ...state, winner: state.currentPlayer === 'X' ? 'O' : 'X' };
    }

    const newBoard = state.board.map(row => [...row]);
    newBoard[y]![x] = state.currentPlayer;

    return {
      board: newBoard,
      currentPlayer: state.currentPlayer === 'X' ? 'O' : 'X',
      winner: checkWin(newBoard),
    };
  },
  reward: (state, action) => {
    const [x, y] = action.find(a => a.variable === 'move')!.value;
    if (state.board[y]![x] !== '') return -1000;

    const nextState = tictactoeDef.perform(state, action);
    
    // Reward for the player who is currently acting
    if (nextState.winner === state.currentPlayer) return 100;
    if (nextState.winner === (state.currentPlayer === 'X' ? 'O' : 'X')) return -100;
    if (nextState.winner === 'Draw') return 0;

    return 0;
  },
  isTerminal: (state) => !!state.winner,
};

function renderBoard(state: State) {
  process.stdout.write('\n  ' + YELLOW + '0 1 2' + RESET + '\n');
  state.board.forEach((row, y) => {
    process.stdout.write(YELLOW + y + RESET + ' ');
    row.forEach(cell => {
      if (cell === 'X') process.stdout.write(RED + BOLD + 'X ' + RESET);
      else if (cell === 'O') process.stdout.write(BLUE + BOLD + 'O ' + RESET);
      else process.stdout.write(CYAN + '. ' + RESET);
    });
    process.stdout.write('\n');
  });
  process.stdout.write('\n');
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getUserAction(state: State): Promise<Action> {
  while (true) {
    const input = prompt(BOLD + YELLOW + "Your move (x y) or 'q' to quit: " + RESET);
    if (!input) continue;
    
    const trimmed = input.trim().toLowerCase();
    if (trimmed === 'q' || trimmed === 'quit') {
      console.log(CYAN + "Exiting game..." + RESET);
      process.exit(0);
    }

    const [xStr, yStr] = trimmed.split(/\s+/);
    const x = parseInt(xStr ?? "");
    const y = parseInt(yStr ?? "");

    if (isNaN(x) || isNaN(y) || x < 0 || x > 2 || y < 0 || y > 2) {
      console.log(RED + "Invalid input. Enter two numbers between 0 and 2 separated by space." + RESET);
      continue;
    }

    if (state.board[y]![x] !== '') {
      console.log(RED + "Cell already occupied. Try again." + RESET);
      continue;
    }

    return [{ variable: 'move', value: [x, y] }];
  }
}

async function main() {
  const environment = new Environment(tictactoeDef, initialState);
  const model = new Model(environment);
  
  // Set the future reward multiplier to -1.0 for zero-sum (minimax) behavior
  model.futureRewardMultiplier = -1.0;

  console.clear();
  console.log(BOLD + YELLOW + '--- Tic-Tac-Toe: User vs AI ---' + RESET);
  console.log(CYAN + 'You are ' + RED + BOLD + 'X' + RESET + CYAN + '. AI is ' + BLUE + BOLD + 'O' + RESET + CYAN + '.' + RESET);
  renderBoard(model.environment.state);

  while (!model.environment.isTerminal()) {
    const player = model.environment.state.currentPlayer;
    let action: Action;

    if (player === 'X') {
      action = await getUserAction(model.environment.state);
    } else {
      const color = player === 'X' ? RED : BLUE;
      process.stdout.write(`Player ${color}${BOLD}${player}${RESET}'s turn thinking...`);
      
      const startTime = Date.now();
      const predictions = model.predict(9, 1);
      action = predictions[0]!.action;
      const duration = Date.now() - startTime;
      
      process.stdout.write(` (${duration}ms, ${runs} runs)\n`);
      resetRuns();
    }
    
    model.perform(action);
    renderBoard(model.environment.state);
    
    if (player === 'O') {
      await sleep(300);
    }
  }

  const winner = model.environment.state.winner;
  if (winner === 'Draw') {
    console.log(BOLD + GREEN + 'Game Over: It\'s a Draw!' + RESET);
  } else {
    const color = winner === 'X' ? RED : BLUE;
    const name = winner === 'X' ? 'You' : 'AI';
    console.log(BOLD + GREEN + `Game Over: ${color}${name}${GREEN} wins!${RESET}`);
  }
}

main();
