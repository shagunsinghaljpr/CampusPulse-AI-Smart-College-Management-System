import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { io } from 'socket.io-client';
import {
  BadgeCheck,
  BookOpen,
  Brain,
  Code2,
  Gift,
  LocateFixed,
  MapPin,
  RotateCw,
  Trophy,
  Users
} from 'lucide-react';
import CampusAppFrame from '../components/CampusAppFrame';
import { useAuth } from '../context/AuthContext';
import { getApiOrigin } from '../api';

const QUIZ = [
  { question: 'What is the primary focus of a computer science degree?', options: ['Computing systems', 'Ancient history', 'Food science', 'Astronomy'], answer: 0 },
  { question: 'Which tool is commonly used to verify student attendance?', options: ['Library card', 'QR session', 'Lunch card', 'Sports trial'], answer: 1 },
  { question: 'Which tool converts source code into instructions for a computer?', options: ['Compiler', 'Projector', 'Scanner', 'Router'], answer: 0 },
  { question: 'What does a timetable organize for students?', options: ['Classes and exams', 'Only birthdays', 'Weather', 'Travel tickets'], answer: 0 },
  { question: 'Which value strengthens a campus community?', options: ['Collaboration', 'Cheating', 'Vandalism', 'Isolation'], answer: 0 }
];

const WORD_GRID = [
  ['C', 'A', 'M', 'P', 'U', 'S'],
  ['O', 'B', 'Q', 'R', 'S', 'T'],
  ['U', 'N', 'I', 'T', 'Y', 'D'],
  ['R', 'S', 'C', 'I', 'E', 'N'],
  ['S', 'T', 'U', 'D', 'Y', 'C'],
  ['E', 'V', 'E', 'N', 'T', 'E']
];

const SPIN_REWARDS = [
  { label: '25 points', points: 25 },
  { label: 'Try again', points: 0 },
  { label: '50 points', points: 50 },
  { label: 'Badge', points: 15 },
  { label: '10 points', points: 10 },
  { label: 'Mystery', points: 30 }
];

const TREASURE_STEPS = [
  { clue: 'Find a place where silence and stories share shelves.', answer: 'library', hint: 'Rows of books and quiet reading rooms.' },
  { clue: 'Look for the space where the campus competes in sport.', answer: 'field', hint: 'Football, cricket, and athletics happen here.' },
  { clue: 'Enter the place that turns software ideas into experiments.', answer: 'lab', hint: 'It often contains computers and equipment.' }
];

export default function GamesPage() {
  const [activeGame, setActiveGame] = useState('quiz');
  const [totalPoints, setTotalPoints] = useState(() => Number(localStorage.getItem('campuspulse-game-points') || 0));

  const addPoints = (amount) => {
    setTotalPoints((current) => {
      const next = current + amount;
      localStorage.setItem('campuspulse-game-points', String(next));
      return next;
    });
  };

  const games = [
    { id: 'quiz', label: 'Campus Quiz', icon: Brain },
    { id: 'words', label: 'Word Search', icon: BookOpen },
    { id: 'code', label: 'Coding Battle', icon: Code2 },
    { id: 'spin', label: 'Spin & Win', icon: Gift },
    { id: 'treasure', label: 'Treasure Hunt', icon: MapPin },
    { id: 'arena', label: 'Multiplayer Arena', icon: Users },
    { id: 'memory', label: 'Memory Match', icon: BadgeCheck },
    { id: 'tictactoe', label: 'Tic-Tac-Toe', icon: Users },
    { id: 'typing', label: 'Typing Sprint', icon: Code2 },
    { id: 'sudoku', label: 'Mini Sudoku', icon: Brain },
    { id: 'sequence', label: 'Number Sequence', icon: Brain },
    { id: 'riddle', label: 'Riddle Quest', icon: BadgeCheck },
    { id: 'hangman', label: 'Campus Hangman', icon: BookOpen },
    { id: 'crossword', label: 'Quick Crossword', icon: BookOpen },
    { id: 'reaction', label: 'Reaction Test', icon: Gift },
    { id: '2048', label: '2048 Lite', icon: Brain },
    { id: 'pattern', label: 'Pattern Lock', icon: BadgeCheck },
    { id: 'emoji', label: 'Emoji Decoder', icon: Users },
    { id: 'math', label: 'Quick Math', icon: Code2 },
    { id: 'maze', label: 'Maze Runner', icon: MapPin }
  ];

  return (
    <CampusAppFrame currentPage="Campus Games" actions={<div className="games-points"><Trophy size={18} /> {totalPoints} points</div>}>
      <main className="games-page games-content">
        <motion.div className="module-title" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <span className="eyebrow alt">Campus Play</span>
          <h1>Learn, compete, and have fun.</h1>
          <p>Choose a challenge and turn your campus knowledge into points.</p>
        </motion.div>

        <div className="games-layout">
          <aside className="games-sidebar glass-panel" aria-label="Choose a game">
            {games.map(({ id, label, icon: Icon }) => (
              <button type="button" key={id} className={`game-nav-item ${activeGame === id ? 'active' : ''}`} onClick={() => setActiveGame(id)}>
                <Icon size={18} /><span>{label}</span>
              </button>
            ))}
          </aside>
          <section className="games-stage glass-panel">
            {activeGame === 'quiz' && <QuizChallenge onComplete={addPoints} />}
            {activeGame === 'words' && <WordSearch onComplete={addPoints} />}
            {activeGame === 'code' && <CodingBattle onComplete={addPoints} />}
            {activeGame === 'spin' && <SpinWheel onComplete={addPoints} />}
            {activeGame === 'treasure' && <TreasureHunt onComplete={addPoints} />}
            {activeGame === 'arena' && <MultiplayerArena />}
            {activeGame === 'memory' && <MemoryMatch onComplete={addPoints} />}
            {activeGame === 'tictactoe' && <TicTacToe onComplete={addPoints} />}
            {activeGame === 'typing' && <TypingSprint onComplete={addPoints} />}
            {activeGame === 'sudoku' && <MiniSudoku onComplete={addPoints} />}
            {activeGame === 'sequence' && <QuickChallenge title="Number Sequence" badge="Logic · 35 points" prompt="What comes next: 2, 6, 12, 20, ?" choices={['28', '30', '32', '36']} answer="30" onComplete={addPoints} />}
            {activeGame === 'riddle' && <QuickChallenge title="Riddle Quest" badge="Brain teaser · 35 points" prompt="I have keys but no locks. I have space but no room. What am I?" choices={['Keyboard', 'Map', 'Calendar', 'Door']} answer="Keyboard" onComplete={addPoints} />}
            {activeGame === 'hangman' && <HangmanGame onComplete={addPoints} />}
            {activeGame === 'crossword' && <QuickChallenge title="Quick Crossword" badge="Vocabulary · 35 points" prompt="A place where you borrow books is called the…?" choices={['Library', 'Laboratory', 'Canteen', 'Auditorium']} answer="Library" onComplete={addPoints} />}
            {activeGame === 'reaction' && <ReactionTest onComplete={addPoints} />}
            {activeGame === '2048' && <TilePuzzle onComplete={addPoints} />}
            {activeGame === 'pattern' && <QuickChallenge title="Pattern Lock" badge="Pattern · 35 points" prompt="Complete the pattern: Circle, Square, Triangle, Circle, Square, ?" choices={['Triangle', 'Circle', 'Square', 'Diamond']} answer="Triangle" onComplete={addPoints} />}
            {activeGame === 'emoji' && <QuickChallenge title="Emoji Decoder" badge="Fun clue · 30 points" prompt="📚 + 🧠 = ?" choices={['Knowledge', 'Lunch', 'Travel', 'Sports']} answer="Knowledge" onComplete={addPoints} />}
            {activeGame === 'math' && <QuickMath onComplete={addPoints} />}
            {activeGame === 'maze' && <MazeRunner onComplete={addPoints} />}
          </section>
        </div>
      </main>
    </CampusAppFrame>
  );
}

function GameHeader({ title, badge }) {
  return (
    <div className="game-header">
      <div><span className="eyebrow alt">Live challenge</span><h2>{title}</h2></div>
      <span className="pill">{badge}</span>
    </div>
  );
}

function GameResult({ title, points, detail, onReset }) {
  return (
    <div className="game-result">
      <div className="result-icon"><BadgeCheck size={30} /></div>
      <span className="eyebrow alt">Challenge complete</span>
      <h2>{title}</h2>
      <strong>{points} points</strong>
      <p>{detail}</p>
      <button type="button" className="secondary-btn" onClick={onReset}><RotateCw size={16} /> Play again</button>
    </div>
  );
}

function QuizChallenge({ onComplete }) {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(20);
  const [finished, setFinished] = useState(false);
  const [awarded, setAwarded] = useState(false);

  useEffect(() => {
    if (finished) return undefined;
    if (time === 0) {
      if (index + 1 >= QUIZ.length) setFinished(true);
      else {
        setIndex((current) => current + 1);
        setTime(20);
      }
      return undefined;
    }
    const timer = window.setTimeout(() => setTime((current) => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [time, index, finished]);

  useEffect(() => {
    if (finished && !awarded) {
      onComplete(score * 10);
      setAwarded(true);
    }
  }, [finished, awarded, onComplete, score]);

  const answer = (optionIndex) => {
    const nextScore = QUIZ[index].answer === optionIndex ? score + 1 : score;
    setScore(nextScore);
    if (index + 1 >= QUIZ.length) setFinished(true);
    else {
      setIndex((current) => current + 1);
      setTime(20);
    }
  };

  const reset = () => {
    setIndex(0); setScore(0); setTime(20); setFinished(false); setAwarded(false);
  };

  if (finished) return <GameResult title="Campus Quiz complete!" points={score * 10} detail={`${score} of ${QUIZ.length} correct`} onReset={reset} />;
  const question = QUIZ[index];

  return (
    <div className="game-workspace">
      <GameHeader title="Campus Quiz Challenge" badge={`${index + 1} / ${QUIZ.length}`} />
      <div className="quiz-progress"><span style={{ width: `${((index + 1) / QUIZ.length) * 100}%` }} /></div>
      <div className="quiz-meta"><span>Timed challenge</span><strong className={time <= 5 ? 'danger-text' : ''}>0:{String(time).padStart(2, '0')}</strong></div>
      <h2 className="quiz-question">{question.question}</h2>
      <div className="quiz-options">
        {question.options.map((option, optionIndex) => (
          <button type="button" key={option} onClick={() => answer(optionIndex)}>{option}</button>
        ))}
      </div>
    </div>
  );
}

function WordSearch({ onComplete }) {
  const [selected, setSelected] = useState([]);
  const [claimed, setClaimed] = useState(false);
  const words = ['CAMPUS', 'UNITY', 'STUDY', 'EVENT'];
  const completed = [
    selected.includes('0-0') && selected.includes('0-5'),
    selected.includes('2-1') && selected.includes('2-4'),
    selected.includes('4-0') && selected.includes('4-4'),
    selected.includes('5-1') && selected.includes('5-5')
  ];
  const allComplete = completed.every(Boolean);

  const claim = () => {
    if (!claimed) {
      onComplete(40);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Campus Word Search" badge="Daily puzzle" />
      <div className="word-search-layout">
        <div className="word-grid" aria-label="Word search puzzle">
          {WORD_GRID.flatMap((row, rowIndex) => row.map((letter, columnIndex) => {
            const key = `${rowIndex}-${columnIndex}`;
            return (
              <button type="button" className={selected.includes(key) ? 'selected' : ''} key={key} onClick={() => setSelected((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key])}>
                {letter}
              </button>
            );
          }))}
        </div>
        <div className="word-list">
          <span>Find these words</span>
          {words.map((word, index) => <strong className={completed[index] ? 'found' : ''} key={word}>{completed[index] ? '✓ ' : ''}{word}</strong>)}
          {allComplete && (
            <button type="button" className="primary-btn small" onClick={claim} disabled={claimed}>
              {claimed ? '40 points claimed' : 'Claim 40 points'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CodingBattle({ onComplete }) {
  const [code, setCode] = useState('function solve(arr) {\n  // Return the sum of all numbers\n  return arr.reduce((sum, value) => sum + value, 0);\n}');
  const [result, setResult] = useState('');
  const [passed, setPassed] = useState(false);

  const runTests = () => {
    try {
      const solve = new Function(`${code}; return solve;`)();
      const tests = [
        [[], 0],
        [[1, 2, 3], 6],
        [[-2, 5, 7], 10]
      ];
      const failures = tests.filter(([input, expected]) => solve(input) !== expected);
      if (failures.length === 0) {
        setPassed(true);
        setResult('3 of 3 test cases passed');
        onComplete(60);
      } else {
        setPassed(false);
        setResult(`${3 - failures.length} of 3 test cases passed`);
      }
    } catch (error) {
      setPassed(false);
      setResult(`Code error: ${error.message}`);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Coding Battle" badge="Easy · 60 points" />
      <div className="coding-layout">
        <div className="coding-task">
          <span className="pill primary">Array sum</span>
          <h3>Write a function that returns the sum of an array.</h3>
          <p>Test cases include an empty array, positive values, and negative values.</p>
        </div>
        <div className="code-editor">
          <div className="code-editor-bar"><span>solution.js</span><button type="button" onClick={runTests}>Run tests</button></div>
          <textarea value={code} onChange={(event) => setCode(event.target.value)} spellCheck="false" aria-label="Coding solution" />
        </div>
      </div>
      {result && <div className={passed ? 'success-banner' : 'warning-banner'}>{result}</div>}
      <div className="coding-leaderboard">
        <span>Weekly leaderboard</span>
        {['Aarav · 420', 'Meera · 380', 'Kabir · 350'].map((entry, index) => (
          <div key={entry}><strong>#{index + 1}</strong><span>{entry}</span></div>
        ))}
      </div>
    </div>
  );
}

function SpinWheel({ onComplete }) {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [reward, setReward] = useState('');
  const [spunToday, setSpunToday] = useState(() => localStorage.getItem('campuspulse-spin-date') === new Date().toDateString());

  const spin = () => {
    if (spinning || spunToday) return;
    const rewardIndex = Math.floor(Math.random() * SPIN_REWARDS.length);
    const nextRotation = rotation + 1080 + (rewardIndex * 60);
    setSpinning(true);
    setRotation(nextRotation);
    window.setTimeout(() => {
      const selected = SPIN_REWARDS[rewardIndex];
      setReward(selected.label);
      setSpinning(false);
      setSpunToday(true);
      localStorage.setItem('campuspulse-spin-date', new Date().toDateString());
      if (selected.points) onComplete(selected.points);
    }, 1200);
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Daily Spin & Win" badge={spunToday ? 'Come back tomorrow' : 'One spin daily'} />
      <div className="spin-layout">
        <div className="spin-wheel-wrap">
          <div className="spin-pointer" />
          <div className="spin-wheel" style={{ transform: `rotate(${rotation}deg)` }}>
            {SPIN_REWARDS.map((item, index) => (
              <span key={item.label} style={{ transform: `rotate(${index * 60}deg) translateY(-78px)` }}>{item.points || 'Again'}</span>
            ))}
          </div>
        </div>
        <div className="spin-copy">
          <Gift size={28} />
          <h3>{reward ? `You won ${reward}!` : 'Spin for campus points'}</h3>
          <p>Every reward is non-monetary and helps you climb the campus leaderboard.</p>
          <button type="button" className="primary-btn" onClick={spin} disabled={spinning || spunToday}>
            {spinning ? 'Spinning...' : spunToday ? 'Spun today' : 'Spin the wheel'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TreasureHunt({ onComplete }) {
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [completed, setCompleted] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    if (answer.trim().toLowerCase() === TREASURE_STEPS[step].answer) {
      if (step + 1 >= TREASURE_STEPS.length) {
        setCompleted(true);
        setFeedback('');
        onComplete(80);
      } else {
        setStep((current) => current + 1);
        setAnswer('');
        setFeedback('Clue solved! A new location is open.');
      }
    } else {
      setFeedback('Not quite. Use the hint and try again.');
    }
  };

  const reset = () => {
    setStep(0); setAnswer(''); setFeedback(''); setCompleted(false);
  };

  if (completed) return <GameResult title="Treasure found!" points={80} detail="3 campus clues solved" onReset={reset} />;

  return (
    <div className="game-workspace">
      <GameHeader title="Campus Treasure Hunt" badge={`Clue ${step + 1} / ${TREASURE_STEPS.length}`} />
      <div className="treasure-layout">
        <div className="treasure-map">
          <LocateFixed size={28} />
          <div className="map-route" />
          {[12, 42, 72].map((position, index) => (
            <span key={position} className={index <= step ? 'active' : ''} style={{ left: `${position}%` }}>{index + 1}</span>
          ))}
        </div>
        <form className="treasure-clue" onSubmit={submit}>
          <span className="pill primary">Your clue</span>
          <h3>{TREASURE_STEPS[step].clue}</h3>
          <p>Hint: {TREASURE_STEPS[step].hint}</p>
          <input value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Name the location" aria-label="Treasure answer" />
          <label className="location-toggle">
            <input type="checkbox" checked={locationEnabled} onChange={(event) => setLocationEnabled(event.target.checked)} />
            Optional: share my location
          </label>
          {feedback && <div className={feedback.startsWith('Clue') ? 'success-banner' : 'warning-banner'}>{feedback}</div>}
          <button type="submit" className="primary-btn">Submit clue</button>
        </form>
      </div>
    </div>
  );
}

function MultiplayerArena() {
  const { token, user } = useAuth();
  const socketRef = useRef(null);
  const questionKeyRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const [room, setRoom] = useState(null);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [answerResult, setAnswerResult] = useState('');
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    if (!token) {
      setConnecting(false);
      setNotice('Sign in to play a live match.');
      return undefined;
    }

    setConnecting(true);
    const socket = io(getApiOrigin(), { auth: { token } });
    socketRef.current = socket;
    socket.on('connect', () => {
      setConnected(true);
      setConnecting(false);
      setNotice('');
    });
    socket.on('disconnect', () => {
      setConnected(false);
      questionKeyRef.current = null;
      setRoom(null);
      setNotice('Connection lost. Reconnecting to the arena…');
    });
    socket.on('connect_error', (error) => {
      setConnected(false);
      setConnecting(false);
      setNotice(error.message || 'Could not connect to the multiplayer arena.');
    });
    socket.on('arena:state', (nextRoom) => {
      const questionKey = `${nextRoom.roomCode}:${nextRoom.status}:${nextRoom.question?.number || ''}`;
      if (questionKeyRef.current !== questionKey) {
        questionKeyRef.current = questionKey;
        setSelectedAnswer(null);
        setAnswered(false);
        setAnswerResult('');
      }
      setRoom(nextRoom);
      setNotice('');
    });
    socket.on('arena:expired', () => {
      questionKeyRef.current = null;
      setRoom(null);
      setNotice('This room has expired. Create or join another match.');
    });

    return () => {
      socket.emit('arena:leave');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  const deadlineAt = room?.question?.deadlineAt;
  useEffect(() => {
    if (!deadlineAt) return undefined;
    const interval = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [deadlineAt]);

  const createRoom = () => {
    const socket = socketRef.current;
    if (!socket?.connected) return setNotice('Wait for the arena connection, then try again.');
    socket.emit('arena:create', {}, (response) => {
      if (!response?.ok) return setNotice(response?.message || 'Could not create a room.');
      setNotice(`Room ${response.roomCode} is ready. Share the code with classmates.`);
    });
  };

  const joinRoom = (event) => {
    event.preventDefault();
    const socket = socketRef.current;
    if (!socket?.connected) return setNotice('Wait for the arena connection, then try again.');
    socket.emit('arena:join', { roomCode: roomCodeInput }, (response) => {
      if (!response?.ok) return setNotice(response?.message || 'Could not join this room.');
      setRoomCodeInput('');
      setNotice(`Joined room ${response.roomCode}.`);
    });
  };

  const startMatch = () => {
    socketRef.current?.emit('arena:start', {}, (response) => {
      if (!response?.ok) setNotice(response?.message || 'Could not start the match.');
    });
  };

  const submitAnswer = (answerIndex) => {
    if (answered) return;
    setSelectedAnswer(answerIndex);
    socketRef.current?.emit('arena:answer', { answerIndex }, (response) => {
      if (!response?.ok) {
        setSelectedAnswer(null);
        setNotice(response?.message || 'Could not submit your answer.');
        return;
      }
      setAnswered(true);
      setAnswerResult(response.correct ? 'Correct answer!' : 'Answer recorded.');
    });
  };

  const leaveRoom = () => {
    socketRef.current?.emit('arena:leave');
    questionKeyRef.current = null;
    setRoom(null);
    setSelectedAnswer(null);
    setAnswered(false);
    setAnswerResult('');
    setNotice('You left the room.');
  };

  const secondsRemaining = deadlineAt ? Math.max(0, Math.ceil((deadlineAt - clock) / 1000)) : 0;
  const isHost = room?.hostId === user?.id;

  return (
    <div className="game-workspace">
      <GameHeader title="Multiplayer Arena" badge="Live matches" />
      <div className="arena-layout">
        <div className="arena-room">
          <div className={`arena-connection ${connected ? 'connected' : ''}`}>
            <span /> {connecting ? 'Connecting…' : connected ? 'Connected' : 'Offline'}
          </div>
          {!room ? (
            <>
              <Users size={30} />
              <h3>Play a live campus quiz</h3>
              <p>Create a room or join a classmate. Matches support up to four players.</p>
              <div className="arena-actions">
                <button type="button" className="primary-btn" onClick={createRoom} disabled={!connected}>Create room</button>
                <form className="arena-join-form" onSubmit={joinRoom}>
                  <input
                    value={roomCodeInput}
                    onChange={(event) => setRoomCodeInput(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 6))}
                    placeholder="6-character code"
                    aria-label="Room code"
                    maxLength={6}
                    required
                  />
                  <button type="submit" className="secondary-btn" disabled={!connected || roomCodeInput.length !== 6}>Join room</button>
                </form>
              </div>
            </>
          ) : (
            <>
              <div className="arena-room-heading">
                <span className="eyebrow alt">{room.status === 'playing' ? 'Match in progress' : room.status === 'finished' ? 'Match complete' : 'Waiting room'}</span>
                <button type="button" className="arena-leave-btn" onClick={leaveRoom}>Leave room</button>
              </div>
              <div className="room-code"><span>Room code · share with classmates</span><strong>{room.roomCode}</strong></div>
              {room.status === 'waiting' && (
                <div className="arena-actions">
                  {isHost ? (
                    <button type="button" className="primary-btn" onClick={startMatch} disabled={!connected || room.players.length < 2}>
                      {room.players.length < 2 ? 'Waiting for a classmate' : 'Start match'}
                    </button>
                  ) : <p>The host will start the match when everyone is ready.</p>}
                </div>
              )}
              {room.status === 'playing' && room.question && (
                <div className="arena-question">
                  <div className="arena-question-meta">
                    <span>Question {room.question.number} of {room.question.total}</span>
                    <strong className={secondsRemaining <= 5 ? 'danger-text' : ''}>0:{String(secondsRemaining).padStart(2, '0')}</strong>
                  </div>
                  <h3>{room.question.question}</h3>
                  <div className="quiz-options">
                    {room.question.options.map((option, index) => (
                      <button
                        type="button"
                        key={option}
                        className={selectedAnswer === index ? 'selected-choice' : ''}
                        onClick={() => submitAnswer(index)}
                        disabled={answered || !connected}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  <p className="arena-answer-feedback" role="status">
                    {answerResult || `${room.question.answeredCount} of ${room.players.length} players answered`}
                  </p>
                </div>
              )}
              {room.status === 'finished' && (
                <div className="arena-final-result">
                  <Trophy size={27} />
                  <h3>{[...room.players].sort((a, b) => b.score - a.score)[0]?.name || 'Match'} wins!</h3>
                  <p>Final scores are shown in the player list.</p>
                </div>
              )}
            </>
          )}
          {notice && <p className="arena-notice" role="status">{notice}</p>}
        </div>
        <div className="arena-roster">
          <span>Players</span>
          {room?.players.map((player) => (
            <div key={player.id} className={player.isHost ? 'ready' : ''}>
              <div className="arena-avatar">{player.name[0]}</div>
              <strong>{player.name}{player.id === user?.id ? ' (You)' : ''}</strong>
              <span>{room.status === 'waiting' ? player.isHost ? 'Host' : 'Joined' : `${player.score} pts`}</span>
            </div>
          ))}
          {!room && <p className="arena-roster-empty">Create or join a room to see classmates here.</p>}
        </div>
      </div>
    </div>
  );
}

function QuickChallenge({ title, badge, prompt, choices, answer, onComplete }) {
  const [selected, setSelected] = useState('');
  const [completed, setCompleted] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const choose = (option) => {
    setSelected(option);
    if (option === answer) setCompleted(true);
  };

  const claim = () => {
    if (!claimed) {
      onComplete(35);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title={title} badge={badge} />
      <h2 className="quiz-question">{prompt}</h2>
      <div className="quiz-options">
        {choices.map((choice) => (
          <button type="button" key={choice} className={selected === choice ? (choice === answer ? 'correct-choice' : 'wrong-choice') : ''} onClick={() => choose(choice)}>
            {choice}
          </button>
        ))}
      </div>
      {completed && (
        <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>
          {claimed ? 'Points claimed' : 'Claim 35 points'}
        </button>
      )}
    </div>
  );
}

function MemoryMatch({ onComplete }) {
  const symbols = ['C', 'A', 'M', 'P', 'U', 'S'];
  const [cards, setCards] = useState(() => [...symbols, ...symbols].sort(() => Math.random() - 0.5));
  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState([]);
  const [claimed, setClaimed] = useState(false);

  const flip = (symbol, index) => {
    if (open.length === 2 || open.some((card) => card.index === index) || matched.includes(symbol)) return;
    const next = [...open, { symbol, index }];
    setOpen(next);
    if (next.length === 2) {
      if (next[0].symbol === next[1].symbol) {
        setMatched((current) => [...current, symbol]);
        setOpen([]);
      } else {
        window.setTimeout(() => setOpen([]), 650);
      }
    }
  };

  const complete = matched.length === symbols.length;
  const claim = () => {
    if (!claimed) {
      onComplete(45);
      setClaimed(true);
    }
  };

  const reset = () => {
    setCards([...symbols, ...symbols].sort(() => Math.random() - 0.5));
    setOpen([]); setMatched([]); setClaimed(false);
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Memory Match" badge={`${matched.length} / ${symbols.length} pairs`} />
      <div className="memory-grid">
        {cards.map((symbol, index) => {
          const visible = matched.includes(symbol) || open.some((card) => card.index === index);
          return <button type="button" key={`${symbol}-${index}`} className={visible ? 'visible' : ''} onClick={() => flip(symbol, index)}>{visible ? symbol : '?'}</button>;
        })}
      </div>
      {complete && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 45 points'}</button>}
      {complete && <button type="button" className="secondary-btn tiny" onClick={reset}>Reset</button>}
    </div>
  );
}

function TicTacToe({ onComplete }) {
  const [board, setBoard] = useState(Array(9).fill(''));
  const [turn, setTurn] = useState('X');
  const [claimed, setClaimed] = useState(false);
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const winner = wins.map((line) => line.map((index) => board[index]).join('')).find((line) => line === 'XXX' || line === 'OOO');

  const move = (index) => {
    if (board[index] || winner) return;
    const next = [...board];
    next[index] = turn;
    setBoard(next);
    setTurn(turn === 'X' ? 'O' : 'X');
  };

  const claim = () => {
    if (!claimed) {
      onComplete(40);
      setClaimed(true);
    }
  };

  const reset = () => {
    setBoard(Array(9).fill('')); setTurn('X'); setClaimed(false);
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Tic-Tac-Toe" badge={winner ? `${winner[0]} wins` : `${turn}'s turn`} />
      <div className="tic-board">
        {board.map((cell, index) => <button type="button" key={index} onClick={() => move(index)}>{cell}</button>)}
      </div>
      {winner === 'XXX' && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 40 points'}</button>}
      <button type="button" className="secondary-btn tiny extra-game-claim" onClick={reset}>Reset board</button>
    </div>
  );
}

function TypingSprint({ onComplete }) {
  const text = 'Learn daily, build boldly, and solve problems kindly.';
  const [value, setValue] = useState('');
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(30);
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    if (!started || time === 0 || value === text) return undefined;
    const timer = window.setTimeout(() => setTime((current) => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [started, time, value, text]);

  const complete = value === text;
  const claim = () => {
    if (!claimed) {
      onComplete(50);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Typing Sprint" badge={`0:${String(time).padStart(2, '0')}`} />
      <div className="typing-copy">{text}</div>
      <textarea className="typing-input" value={value} disabled={time === 0} onFocus={() => setStarted(true)} onChange={(event) => setValue(event.target.value)} aria-label="Typing sprint text" />
      {complete && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 50 points'}</button>}
    </div>
  );
}

function MiniSudoku({ onComplete }) {
  const solution = [1,2,3, 2,3,1, 3,1,2];
  const initial = [1,'',3, '',3,1, 3,'',2];
  const [cells, setCells] = useState(initial);
  const [claimed, setClaimed] = useState(false);
  const complete = cells.every((cell, index) => Number(cell) === solution[index]);

  const change = (index, value) => setCells((current) => current.map((cell, cellIndex) => cellIndex === index ? value : cell));
  const claim = () => {
    if (!claimed) {
      onComplete(55);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Mini Sudoku" badge="3 × 3 logic" />
      <div className="sudoku-grid">
        {cells.map((cell, index) => (
          <input key={index} value={cell} disabled={initial[index] !== ''} onChange={(event) => change(index, event.target.value.replace(/[^1-3]/g, '').slice(-1))} aria-label={`Sudoku row cell ${index + 1}`} />
        ))}
      </div>
      {complete && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 55 points'}</button>}
    </div>
  );
}

function HangmanGame({ onComplete }) {
  const word = 'CAMPUS';
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const [used, setUsed] = useState([]);
  const [claimed, setClaimed] = useState(false);
  const misses = used.filter((letter) => !word.includes(letter)).length;
  const complete = word.split('').every((letter) => used.includes(letter));

  const claim = () => {
    if (!claimed) {
      onComplete(40);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Campus Hangman" badge={`${misses} misses`} />
      <div className="hangman-word">{word.split('').map((letter, index) => <span key={index}>{used.includes(letter) ? letter : '_'}</span>)}</div>
      <div className="letter-grid">
        {letters.map((letter) => <button type="button" key={letter} disabled={used.includes(letter)} onClick={() => setUsed((current) => [...current, letter])}>{letter}</button>)}
      </div>
      {complete && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 40 points'}</button>}
    </div>
  );
}

function ReactionTest({ onComplete }) {
  const [phase, setPhase] = useState('idle');
  const [startedAt, setStartedAt] = useState(0);
  const [result, setResult] = useState('');
  const [claimed, setClaimed] = useState(false);

  const start = () => {
    setPhase('waiting');
    setResult('');
    window.setTimeout(() => {
      setStartedAt(performance.now());
      setPhase('ready');
    }, 900 + Math.random() * 1800);
  };

  const clickTarget = () => {
    if (phase === 'waiting') {
      setResult('Too soon! Wait for the green signal.');
      setPhase('idle');
    } else if (phase === 'ready') {
      setResult(`${Math.round(performance.now() - startedAt)} ms reaction`);
      setPhase('done');
    }
  };

  const claim = () => {
    if (!claimed) {
      onComplete(35);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Reaction Test" badge="Campus reflex" />
      <button type="button" className={`reaction-target ${phase}`} onClick={phase === 'idle' || phase === 'done' ? start : clickTarget}>
        {phase === 'ready' ? 'NOW!' : phase === 'waiting' ? 'Wait...' : 'Start'}
      </button>
      {result && <div className={phase === 'done' ? 'success-banner' : 'warning-banner'}>{result}</div>}
      {phase === 'done' && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 35 points'}</button>}
    </div>
  );
}

function TilePuzzle({ onComplete }) {
  const [tiles, setTiles] = useState([2,0,4,0, 0,2,0,0, 0,0,0,0, 0,0,0,0]);
  const [claimed, setClaimed] = useState(false);
  const merge = () => {
    setTiles([16,8,4,2, 8,4,2,0, 4,2,0,0, 2,0,0,0]);
  };
  const complete = tiles.some((tile) => tile >= 16);
  const claim = () => {
    if (!claimed) {
      onComplete(50);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="2048 Lite" badge="Merge · reach 16" />
      <div className="tile-grid">{tiles.map((tile, index) => <div key={index}>{tile || ''}</div>)}</div>
      <button type="button" className="primary-btn small extra-game-claim" onClick={merge}>Add / shift tiles</button>
      {complete && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 50 points'}</button>}
    </div>
  );
}

function QuickMath({ onComplete }) {
  const questions = [
    { prompt: '18 + 27', answer: 45 },
    { prompt: '9 × 7', answer: 63 },
    { prompt: '144 ÷ 12', answer: 12 }
  ];
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState('');
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const nextScore = Number(value) === questions[index].answer ? score + 1 : score;
    setScore(nextScore);
    setValue('');
    if (index + 1 === questions.length) setFinished(true);
    else setIndex((current) => current + 1);
  };

  const claim = () => {
    if (!claimed) {
      onComplete(score * 20);
      setClaimed(true);
    }
  };

  if (finished) return <GameResult title="Quick Math complete!" points={score * 20} detail={`${score} of ${questions.length} correct`} onReset={() => { setIndex(0); setScore(0); setFinished(false); setClaimed(false); }} />;

  return (
    <div className="game-workspace">
      <GameHeader title="Quick Math" badge={`${index + 1} / ${questions.length}`} />
      <form className="quick-math" onSubmit={submit}>
        <h2>{questions[index].prompt} = ?</h2>
        <input type="number" value={value} onChange={(event) => setValue(event.target.value)} aria-label="Math answer" required />
        <button type="submit" className="primary-btn">Submit</button>
      </form>
    </div>
  );
}

function MazeRunner({ onComplete }) {
  const [position, setPosition] = useState(0);
  const [claimed, setClaimed] = useState(false);
  const complete = position === 8;
  const move = (next) => setPosition((current) => Math.min(8, Math.max(0, next)));
  const claim = () => {
    if (!claimed) {
      onComplete(45);
      setClaimed(true);
    }
  };

  return (
    <div className="game-workspace">
      <GameHeader title="Maze Runner" badge={complete ? 'Campus exit reached' : 'Find the exit'} />
      <div className="maze-board">
        {Array.from({ length: 9 }, (_, index) => (
          <button type="button" key={index} className={position === index ? 'player' : index === 8 ? 'exit' : ''} disabled={Math.abs(position - index) !== 1 && position !== index} onClick={() => move(index)}>
            {position === index ? '●' : index === 8 ? 'EXIT' : ''}
          </button>
        ))}
      </div>
      {complete && <button type="button" className="primary-btn small extra-game-claim" onClick={claim} disabled={claimed}>{claimed ? 'Points claimed' : 'Claim 45 points'}</button>}
    </div>
  );
}
