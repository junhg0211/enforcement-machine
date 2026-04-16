import {Environment, Model, type Action, type GameDef} from './environment';

interface State {
  board: string[][];
  player: 'X' | 'O';
  winner: 'X' | 'O' | null;
}

const initialState: State = {
  board: [
    ['', '', ''],
    ['', '', ''],
    ['', '', ''],
  ],
  player: 'X',
  winner: null,
};

const tictactoeDef: GameDef<State> = {
  variables: [
    { name: 'move', values: [[0,0], [0,1], [0,2], [1,0], [1,1], [1,2], [2,0], [2,1], [2,2]] },
  ],
  perform: (state, action) => {
    const { board, player } = state;
    const [x, y] = action.find(a => a.variable === 'move')!.value;

    // check resign
    if (board[y]![x] !== '') return { board, player, winner: player === 'X' ? 'O' : 'X' }; // Invalid move results in opponent winning

    // check win
    const newBoard = board.map(row => row.slice());
    newBoard[y]![x] = player;

    if (newBoard[0]![0] && newBoard[0]![0] === newBoard[1]![1] && newBoard[1]![1] === newBoard[2]![2]) {
      return { board: newBoard, player: newBoard[0]![0] as 'X' | 'O', winner: newBoard[0]![0] as 'X' | 'O' };
    }
    if (newBoard[0]![2] && newBoard[0]![2] === newBoard[1]![1] && newBoard[1]![1] === newBoard[2]![0]) {
      return { board: newBoard, player: newBoard[0]![2] as 'X' | 'O', winner: newBoard[0]![2] as 'X' | 'O' };
    }
    for (let i = 0; i < 3; i++) {
      if (newBoard[i]![0] && newBoard[i]![0] === newBoard[i]![1] && newBoard[i]![1] === newBoard[i]![2]) {
        return { board: newBoard, player: newBoard[i]![0] as 'X' | 'O', winner: newBoard[i]![0] as 'X' | 'O' };
      }
      if (newBoard[0]![i] && newBoard[0]![i] === newBoard[1]![i] && newBoard[1]![i] === newBoard[2]![i]) {
        return { board: newBoard, player: newBoard[0]![i] as 'X' | 'O', winner: newBoard[0]![i] as 'X' | 'O' };
      }
    }

    // No winner, switch player
    return { board: newBoard, player: player === 'X' ? 'O' : 'X', winner: null };
  },
  reward: (state: State, action: Action) => {
    const move = action.find(a => a.variable === 'move')!.value;
    const [movex, movey] = move;

    const loseReward = -2;
    const winReward = 2;
    const invalidMoveReward = -10;

    if (state.board[movey]![movex] !== '') return invalidMoveReward; // Penalty for invalid move

    const afterState = tictactoeDef.perform(state, action);

    if (afterState.winner === state.player) return winReward; // Reward for winning
    if (afterState.winner && afterState.winner !== state.player) return loseReward; // Penalty for opponent winning

    return -2; // Neutral reward for non-terminal moves
  },
  isTerminal: (state: State) => {
    if (state.winner) return true;
    return state.board.every(row => row.every(cell => cell !== '')); // Terminal if board is full
  },
};

const environment = new Environment(tictactoeDef, initialState);
const model = new Model(environment);

while (!model.environment.isTerminal()) {
  console.log(model.environment.state);
  for (const row of model.environment.state.board) {
    for (const cell of row) {
      process.stdout.write(cell || '-');
    }
    console.log();
  }
  console.log('---');

  const predictions = model.predict(6);
  model.perform(predictions[0]!.action);
  predictions.forEach(prediction => {
    console.log(`Action: ${JSON.stringify(prediction.action)}, Reward: ${prediction.reward}`);
  });
}

console.log(model.environment.state);
for (const row of model.environment.state.board) {
  for (const cell of row) {
    process.stdout.write(cell || '-');
  }
  console.log();
}
console.log('---');
