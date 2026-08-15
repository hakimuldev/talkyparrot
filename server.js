// Nowline signaling server
// Handles matchmaking (pairing two waiting users) and relaying WebRTC
// offer/answer/ICE messages between them. It never sees video/audio —
// only small JSON connection-setup messages pass through it.

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.get('/', (req, res) => res.send('Nowline signaling server is running.'));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// queue of socket ids currently waiting for a partner (FIFO)
let waitingQueue = [];

function broadcastOnlineCount() {
  io.emit('online-count', io.of('/').sockets.size);
}

function findWaitingMatch(country) {
  // prefer someone waiting with the same country, if specified
  if (country) {
    const idx = waitingQueue.findIndex((id) => {
      const s = io.sockets.sockets.get(id);
      return s && s.data.country === country;
    });
    if (idx !== -1) return waitingQueue.splice(idx, 1)[0];
  }
  // otherwise take the longest-waiting valid socket (any country)
  while (waitingQueue.length) {
    const id = waitingQueue.shift();
    if (io.sockets.sockets.get(id)) return id;
  }
  return null;
}

io.on('connection', (socket) => {
  socket.data.partnerId = null;
  socket.data.country = null;
  broadcastOnlineCount();

  socket.on('find-partner', (opts = {}) => {
    leaveCurrentRoom(socket);
    socket.data.country = opts && opts.country ? opts.country : null;

    const partnerId = findWaitingMatch(socket.data.country);
    const partnerSocket = partnerId ? io.sockets.sockets.get(partnerId) : null;

    if (partnerSocket) {
      socket.data.partnerId = partnerSocket.id;
      partnerSocket.data.partnerId = socket.id;

      // whoever was waiting becomes the WebRTC offerer
      partnerSocket.emit('matched', { role: 'offerer' });
      socket.emit('matched', { role: 'answerer' });
    } else {
      waitingQueue.push(socket.id);
      socket.emit('waiting');
    }
  });

  // relay WebRTC offer/answer/ICE candidates to whoever we're paired with
  socket.on('signal', (payload) => {
    const partnerId = socket.data.partnerId;
    if (partnerId) io.to(partnerId).emit('signal', payload);
  });

  socket.on('leave', () => leaveCurrentRoom(socket));

  socket.on('disconnect', () => {
    waitingQueue = waitingQueue.filter((id) => id !== socket.id);
    leaveCurrentRoom(socket);
    broadcastOnlineCount();
  });
});

function leaveCurrentRoom(socket) {
  waitingQueue = waitingQueue.filter((id) => id !== socket.id);
  const partnerId = socket.data.partnerId;
  if (partnerId) {
    io.to(partnerId).emit('partner-left');
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) partnerSocket.data.partnerId = null;
  }
  socket.data.partnerId = null;
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Signaling server listening on port ${PORT}`));
