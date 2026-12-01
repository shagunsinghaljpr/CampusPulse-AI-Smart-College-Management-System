import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';

const QUESTIONS = [
  { question: 'Which campus service helps students find books and journals?', options: ['Library', 'Cafeteria', 'Transport desk', 'Sports office'], answer: 0 },
  { question: 'What does a compiler translate?', options: ['A timetable', 'Source code', 'A map', 'An email'], answer: 1 },
  { question: 'Which habit best supports collaborative learning?', options: ['Hiding resources', 'Skipping group work', 'Sharing useful notes', 'Ignoring questions'], answer: 2 },
  { question: 'Which data structure follows FIFO order?', options: ['Stack', 'Tree', 'Graph', 'Queue'], answer: 3 },
  { question: 'What is the safest way to verify a campus notice?', options: ['Forward an unverified message', 'Check an official campus channel', 'Trust an unknown link', 'Share it without reading'], answer: 1 }
];
const MAX_PLAYERS = 4;
const QUESTION_DURATION_MS = 20000;
const ROOM_EXPIRY_MS = 5 * 60 * 1000;

export function configureArena(io, { jwtSecret, findUserById }) {
  const rooms = new Map();

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('Sign in to enter the multiplayer arena.'));
    }

    try {
      const payload = jwt.verify(token, jwtSecret);
      const user = findUserById(payload.id);
      if (!user) return next(new Error('Your account could not be found.'));
      socket.data.user = { id: user.id, name: user.name || 'Campus member' };
      return next();
    } catch {
      return next(new Error('Your session is invalid or has expired.'));
    }
  });

  const roomChannel = (code) => `arena:${code}`;

  function snapshot(room) {
    const question = room.status === 'playing' ? QUESTIONS[room.questionIndex] : null;
    return {
      roomCode: room.code,
      hostId: room.hostId,
      status: room.status,
      players: [...room.players.values()].map(({ id, name, score }) => ({
        id,
        name,
        score,
        isHost: id === room.hostId
      })),
      question: question
        ? {
            question: question.question,
            options: question.options,
            number: room.questionIndex + 1,
            total: QUESTIONS.length,
            deadlineAt: room.deadlineAt,
            answeredCount: room.answers.size
          }
        : null
    };
  }

  function broadcast(room) {
    io.to(roomChannel(room.code)).emit('arena:state', snapshot(room));
  }

  function finishRoom(room) {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
    room.status = 'finished';
    broadcast(room);
    const expiry = setTimeout(() => {
      if (rooms.get(room.code) !== room) return;
      rooms.delete(room.code);
      for (const player of room.players.values()) {
        io.to(player.socketId).emit('arena:expired');
      }
    }, ROOM_EXPIRY_MS);
    expiry.unref?.();
  }

  function advanceQuestion(room) {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
    room.questionIndex += 1;
    if (room.questionIndex >= QUESTIONS.length) {
      finishRoom(room);
      return;
    }
    room.status = 'playing';
    room.answers.clear();
    room.firstCorrect = false;
    room.deadlineAt = Date.now() + QUESTION_DURATION_MS;
    broadcast(room);
    room.timer = setTimeout(() => advanceQuestion(room), QUESTION_DURATION_MS);
    room.timer.unref?.();
  }

  function removePlayer(socket) {
    const code = socket.data.roomCode;
    if (!code) return;
    socket.data.roomCode = null;
    socket.leave(roomChannel(code));
    const room = rooms.get(code);
    if (!room) return;

    room.players.delete(socket.data.user.id);
    if (!room.players.size) {
      if (room.timer) clearTimeout(room.timer);
      rooms.delete(code);
      return;
    }
    if (room.hostId === socket.data.user.id) {
      room.hostId = room.players.keys().next().value;
    }
    if (room.status === 'playing' && room.answers.size >= room.players.size) {
      advanceQuestion(room);
    } else {
      broadcast(room);
    }
  }

  io.on('connection', (socket) => {
    socket.on('arena:create', (_payload, acknowledge) => {
      removePlayer(socket);
      let code;
      do {
        code = randomBytes(3).toString('hex').toUpperCase();
      } while (rooms.has(code));

      const user = socket.data.user;
      const room = {
        code,
        hostId: user.id,
        players: new Map([[user.id, { id: user.id, name: user.name, score: 0, socketId: socket.id }]]),
        status: 'waiting',
        questionIndex: -1,
        answers: new Set(),
        firstCorrect: false,
        deadlineAt: null,
        timer: null
      };
      rooms.set(code, room);
      socket.data.roomCode = code;
      socket.join(roomChannel(code));
      broadcast(room);
      if (typeof acknowledge === 'function') acknowledge({ ok: true, roomCode: code });
    });

    socket.on('arena:join', (payload, acknowledge) => {
      const code = typeof payload?.roomCode === 'string' ? payload.roomCode.trim().toUpperCase() : '';
      const room = rooms.get(code);
      if (!room) return acknowledge?.({ ok: false, message: 'Room not found. Check the code and try again.' });
      if (room.status !== 'waiting') return acknowledge?.({ ok: false, message: 'This match has already started.' });
      if (room.players.size >= MAX_PLAYERS) return acknowledge?.({ ok: false, message: 'This room is full.' });
      if (room.players.has(socket.data.user.id)) {
        return acknowledge?.({ ok: false, message: 'You are already in this room.' });
      }

      removePlayer(socket);
      const user = socket.data.user;
      room.players.set(user.id, { id: user.id, name: user.name, score: 0, socketId: socket.id });
      socket.data.roomCode = code;
      socket.join(roomChannel(code));
      broadcast(room);
      if (typeof acknowledge === 'function') acknowledge({ ok: true, roomCode: code });
    });

    socket.on('arena:start', (_payload, acknowledge) => {
      const room = rooms.get(socket.data.roomCode);
      if (!room) return acknowledge?.({ ok: false, message: 'Create or join a room first.' });
      if (room.hostId !== socket.data.user.id) return acknowledge?.({ ok: false, message: 'Only the room host can start the match.' });
      if (room.status !== 'waiting') return acknowledge?.({ ok: false, message: 'This match has already started.' });
      if (room.players.size < 2) return acknowledge?.({ ok: false, message: 'Invite at least one classmate before starting.' });
      if (typeof acknowledge === 'function') acknowledge({ ok: true });
      advanceQuestion(room);
    });

    socket.on('arena:answer', (payload, acknowledge) => {
      const room = rooms.get(socket.data.roomCode);
      const question = room && QUESTIONS[room.questionIndex];
      const player = room?.players.get(socket.data.user.id);
      if (!room || room.status !== 'playing' || !player || !question) {
        return acknowledge?.({ ok: false, message: 'There is no active question to answer.' });
      }
      if (room.answers.has(player.id)) {
        return acknowledge?.({ ok: false, message: 'Your answer has already been recorded.' });
      }
      if (!Number.isInteger(payload?.answerIndex) || payload.answerIndex < 0 || payload.answerIndex >= question.options.length) {
        return acknowledge?.({ ok: false, message: 'Select a valid answer.' });
      }

      room.answers.add(player.id);
      const correct = payload.answerIndex === question.answer;
      if (correct) {
        player.score += 100 + (room.firstCorrect ? 0 : 50);
        room.firstCorrect = true;
      }
      if (typeof acknowledge === 'function') acknowledge({ ok: true, correct });
      broadcast(room);
      if (room.answers.size >= room.players.size) advanceQuestion(room);
    });

    socket.on('arena:leave', () => removePlayer(socket));
    socket.on('disconnect', () => removePlayer(socket));
  });
}
