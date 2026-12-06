// PDF SECTION: Input, rod stacks and saved steps
// Based on the project file: src/lib/hanoi.js
// Commented study copy; the puzzle logic is unchanged.
// Screen text and animation-only fields are omitted.

const RODS = ['A', 'B', 'C'];

// Each rod is a stack. Its last item is the top disk.
function initialRods(n) {
  if (!Number.isInteger(n) || n < 1 || n > 7) {
    throw new RangeError('Choose 1 to 7 disks.');
  }
  // For 3 disks, A starts as [3, 2, 1]. Disk 1 is smallest.
  return { A: Array.from({ length: n }, (_, i) => n - i),
           B: [], C: [] };
}

// Copy the arrays so later moves do not change saved steps.
function copyRods(rods) {
  return { A: [...rods.A], B: [...rods.B], C: [...rods.C] };
}

function buildTrace(n) {
  const rods = initialRods(n);
  const frames = [];  // Function calls that have not finished.
  const events = [];  // Saved steps for the visual simulator.
  let calls = 0;
  let moves = 0;
  let maxDepth = 0;

  // Save the rods, call stack and counters at this moment.
  function record(type) {
    events.push({
      type,
      rods: copyRods(rods),
      stack: frames.map(frame => ({ ...frame })),
      calls, moves, maxDepth
    });
  }

  // pop() removes the top disk; push() puts it on another rod.
  function move(from, to) {
    rods[to].push(rods[from].pop());
    moves++;
    record('move');
  }

// PDF SECTION: The recursive Tower of Hanoi algorithm
  // from = source, to = destination, via = helper rod.
  function hanoi(count, from, to, via) {
    const frame = {
      n: count, from, to, via,
      left: null, right: null, returned: null
    };
    // Push a new call and update the counters.
    frames.push(frame);
    calls++;
    maxDepth = Math.max(maxDepth, frames.length);
    record('call');
    let result;

    if (count === 1) {
      // BASE CASE: move one disk without calling hanoi again.
      record('base');
      move(from, to);
      result = 1;
    } else {
      // 1. Move the smaller stack to the helper rod.
      record('recurse');
      frame.left = hanoi(count - 1, from, via, to);
      record('resume');

      // 2. Move the largest remaining disk to the destination.
      move(from, to);

      // 3. Put the smaller stack on top of that disk.
      record('recurse');
      frame.right = hanoi(count - 1, via, to, from);
      record('resume');
      result = frame.left + 1 + frame.right;
    }

    // Show the move count returned by this function call.
    frame.returned = result;
    record('return');
    frames.pop();  // The call is finished; remove its frame.
    record('pop');
    return result;
  }

  // Start on A, finish on C, and use B as the helper.
  record('ready');
  hanoi(n, 'A', 'C', 'B');
  record('complete');
  return events;  // The interface plays these saved steps.
}

// PDF SECTION: Manual play and legal move checks
function createGame(n) {
  return { n, rods: initialRods(n), history: [] };
}

function tryMove(game, from, to) {
  // An invalid move returns the original game unchanged.
  const reject = message => ({ ok: false, error: message, game });

  if (!RODS.includes(from) || !RODS.includes(to)) {
    return reject('Choose rods A, B or C.');
  }
  if (from === to) {
    return reject('Choose a different destination rod.');
  }
  if (game.rods.C.length === game.n) {
    return reject('The puzzle is already complete.');
  }

  // at(-1) reads the top disk without removing it.
  const disk = game.rods[from].at(-1);
  if (disk === undefined) {
    return reject('The source rod is empty.');
  }

  const top = game.rods[to].at(-1);
  // A larger number means a larger disk.
  if (top !== undefined && disk > top) {
    return reject('A larger disk cannot go on a smaller disk.');
  }

  // The move is legal. Update a copy of the rod stacks.
  const rods = copyRods(game.rods);
  rods[to].push(rods[from].pop());
  const movement = { disk, from, to };

  // Save this move so it can be shown in history or undone.
  return {
    ok: true,
    game: {
      ...game,
      rods,
      history: [...game.history, movement]
    }
  };
}

// PDF SECTION: Undo and a small working example
function undoMove(game) {
  if (game.history.length === 0) return game;

  // Read the most recent move and reverse it.
  const previous = game.history.at(-1);
  const rods = copyRods(game.rods);
  rods[previous.from].push(rods[previous.to].pop());

  return {
    ...game,
    rods,
    // Remove the last entry from the move history.
    history: game.history.slice(0, -1)
  };
}

// ** means "to the power of" in JavaScript.
function minimumMoves(n) {
  return 2 ** n - 1;
}

// EXAMPLE 1: Solve 3 disks automatically.
const steps = buildTrace(3);
const finalStep = steps.at(-1);
console.log(finalStep.rods.C);  // [3, 2, 1]
console.log(finalStep.moves);   // 7
console.log(finalStep.calls);   // 7
console.log(finalStep.stack);   // []: every call has returned.
console.log(minimumMoves(3));   // 7

// EXAMPLE 2: Make a manual move, reject a wrong move, then undo.
let game = createGame(3);
const firstMove = tryMove(game, 'A', 'C');
if (firstMove.ok) game = firstMove.game;
console.log(game.rods.C);       // [1]

const wrongMove = tryMove(game, 'A', 'C');
console.log(wrongMove.ok);      // false: disk 2 cannot cover disk 1.

game = undoMove(game);
console.log(game.rods.A);       // [3, 2, 1]
console.log(game.history);      // []: the move was undone.
