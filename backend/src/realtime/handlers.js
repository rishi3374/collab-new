const presenceByRoom = new Map(); // projectId -> Map<socketId, { id, name }>

export function registerRealtimeHandlers({ io, socket, redis }) {
  function broadcastPresence(projectId) {
    const room = presenceByRoom.get(projectId) || new Map();
    const users = Array.from(room.values());
    io.to(projectId).emit('presence', { users, count: users.length });
  }

  // Allow clients to ask for a presence snapshot without joining the room
  socket.on('peek_presence', ({ projectId }) => {
    if (!projectId) return;
    const room = presenceByRoom.get(projectId) || new Map();
    const users = Array.from(room.values());
    socket.emit('presence_peek', { projectId, users, count: users.length });
  });

  // Directory sync relay: newcomers ask peers for file list
  socket.on('request_dir', ({ projectId }) => {
    if (!projectId) return;
    socket.to(projectId).emit('request_dir', { requesterId: socket.id, projectId });
  });

  socket.on('dir_snapshot', ({ projectId, files, requesterId }) => {
    if (!requesterId || !projectId || !Array.isArray(files)) return;
    io.to(requesterId).emit('dir_snapshot', { projectId, files });
  });

  socket.on('join_project', ({ projectId, name }) => {
    socket.join(projectId);
    const room = presenceByRoom.get(projectId) || new Map();
    const displayName = name || socket.user?.email || socket.user?.id || `Guest-${socket.id.slice(-4)}`;
    room.set(socket.id, { id: socket.user?.id || socket.id, name: displayName });
    presenceByRoom.set(projectId, room);
    broadcastPresence(projectId);
    io.to(projectId).emit('user_joined', { userId: socket.user.id });
  });

  socket.on('leave_project', ({ projectId }) => {
    socket.leave(projectId);
    const room = presenceByRoom.get(projectId);
    if (room) {
      room.delete(socket.id);
      if (room.size === 0) presenceByRoom.delete(projectId); else presenceByRoom.set(projectId, room);
      broadcastPresence(projectId);
    }
    io.to(projectId).emit('user_left', { userId: socket.user.id });
  });

  socket.on('disconnect', () => {
    // Remove from all rooms
    for (const [projectId, room] of presenceByRoom.entries()) {
      if (room.has(socket.id)) {
        room.delete(socket.id);
        if (room.size === 0) presenceByRoom.delete(projectId); else presenceByRoom.set(projectId, room);
        broadcastPresence(projectId);
      }
    }
  });

  socket.on('code_change', ({ projectId, fileId, changes }) => {
    socket.to(projectId).emit('code_change', { userId: socket.user.id, fileId, changes });
  });

  socket.on('cursor_update', ({ projectId, fileId, cursor }) => {
    socket.to(projectId).emit('cursor_update', { userId: socket.user.id, fileId, cursor });
  });

  // Request initial snapshot from peers
  socket.on('request_sync', ({ projectId, fileId }) => {
    socket.to(projectId).emit('request_sync', { requesterId: socket.id, fileId });
  });

  socket.on('code_snapshot', ({ projectId, fileId, content, requesterId }) => {
    io.to(requesterId).emit('code_snapshot', { fileId, content, userId: socket.user.id });
  });

  // Authoritative save broadcast: everyone should adopt this content
  socket.on('saved_content', ({ projectId, fileId, content }) => {
    socket.to(projectId).emit('saved_content', { fileId, content, userId: socket.user.id });
  });
}


