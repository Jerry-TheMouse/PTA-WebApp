import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Message from "../models/Message.js";
import { verifyRoomAccess } from "../controllers/chatController.js";
import { sendPushToUsers } from "../services/pushService.js";

// Track online users: userId -> Set of active socketIds
const onlineUsers = new Map();

export const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(userId?.toString());
  return Boolean(sockets && sockets.size > 0);
};

export const initChatSocket = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error("Authentication token missing."));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).populate(
        "assignedRoom",
        "grade section roomName teacherOnlyMode"
      );

      if (!user) {
        return next(new Error("User not found."));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error("Invalid or expired session."));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user._id.toString();

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    socket.join(`user:${userId}`);

    const roomId = socket.user.assignedRoom?._id
      ? socket.user.assignedRoom._id.toString()
      : socket.user.assignedRoom
      ? socket.user.assignedRoom.toString()
      : "";

    if (roomId) {
      socket.join(roomId);
      await markRoomMessagesDelivered(io, roomId, socket.user._id);
    }

    socket.on("join_room", async ({ roomId: targetRoomId }) => {
      const check = await verifyRoomAccess(socket.user, targetRoomId);
      if (!check.allowed) {
        socket.emit("chat_error", { message: check.message });
        return;
      }
      socket.join(targetRoomId.toString());
      await markRoomMessagesDelivered(io, targetRoomId.toString(), socket.user._id);
    });

    socket.on("send_message", async ({ roomId: targetRoomId, text }) => {
      try {
        const cleanText = (text || "").trim();
        if (!cleanText) return;

        const check = await verifyRoomAccess(socket.user, targetRoomId);
        if (!check.allowed) {
          socket.emit("chat_error", { message: check.message });
          return;
        }

        const room = check.room;

        if (room.teacherOnlyMode && socket.user.role === "parent") {
          socket.emit("chat_error", {
            message:
              "Teacher-Only mode is active. Only the Teacher Adviser can post messages right now.",
          });
          return;
        }

        const roomParents = await User.find({ role: "parent", assignedRoom: room._id }).select(
          "_id"
        );
        const allMemberIds = new Set(roomParents.map((p) => p._id.toString()));
        if (room.adviser?._id) {
          allMemberIds.add(room.adviser._id.toString());
        }

        const now = new Date();
        const deliveredTo = [{ user: socket.user._id, deliveredAt: now }];

        allMemberIds.forEach((memberIdStr) => {
          if (memberIdStr !== userId && isUserOnline(memberIdStr)) {
            deliveredTo.push({ user: memberIdStr, deliveredAt: now });
          }
        });

        const created = await Message.create({
          room: room._id,
          sender: socket.user._id,
          text: cleanText,
          deliveredTo,
          readBy: [{ user: socket.user._id, readAt: now }],
        });

        const populatedMessage = await Message.findById(created._id)
          .populate("sender", "fullName role profilePhoto")
          .populate("deliveredTo.user", "fullName role")
          .populate("readBy.user", "fullName role");

        io.to(room._id.toString()).emit("new_message", {
          message: populatedMessage,
          roomId: room._id.toString(),
        });

        // Unique tag per message lets Android stack/count unread notifications on the app icon
        const recipientIds = [...allMemberIds].filter((id) => id !== userId);
        const preview =
          cleanText.length > 90 ? `${cleanText.slice(0, 90)}...` : cleanText;

        await sendPushToUsers(recipientIds, {
          title: `${room.roomName} • ${socket.user.fullName}`,
          body: preview,
          url: "/chat",
          tag: `msg-${created._id}`,
        });
      } catch (error) {
        console.error("Socket send_message error:", error);
        socket.emit("chat_error", { message: "Failed to send message." });
      }
    });

    socket.on("mark_messages_read", async ({ roomId: targetRoomId }) => {
      try {
        const check = await verifyRoomAccess(socket.user, targetRoomId);
        if (!check.allowed) return;

        const roomStr = check.room._id.toString();
        const now = new Date();

        await Message.updateMany(
          {
            room: check.room._id,
            sender: { $ne: socket.user._id },
            "deliveredTo.user": { $ne: socket.user._id },
          },
          {
            $push: { deliveredTo: { user: socket.user._id, deliveredAt: now } },
          }
        );

        const result = await Message.updateMany(
          {
            room: check.room._id,
            sender: { $ne: socket.user._id },
            "readBy.user": { $ne: socket.user._id },
          },
          {
            $push: { readBy: { user: socket.user._id, readAt: now } },
          }
        );

        if (result.modifiedCount > 0) {
          const updatedMessages = await Message.find({ room: check.room._id })
            .populate("sender", "fullName role profilePhoto")
            .populate("deliveredTo.user", "fullName role")
            .populate("readBy.user", "fullName role")
            .sort({ createdAt: 1 })
            .limit(200);

          io.to(roomStr).emit("messages_receipt_updated", {
            roomId: roomStr,
            messages: updatedMessages,
          });
        }
      } catch (error) {
        console.error("Socket mark_messages_read error:", error);
      }
    });

    socket.on("disconnect", () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
        }
      }
    });
  });
};

async function markRoomMessagesDelivered(io, roomId, recipientId) {
  try {
    const now = new Date();
    const res = await Message.updateMany(
      {
        room: roomId,
        sender: { $ne: recipientId },
        "deliveredTo.user": { $ne: recipientId },
      },
      {
        $push: { deliveredTo: { user: recipientId, deliveredAt: now } },
      }
    );

    if (res.modifiedCount > 0) {
      const updatedMessages = await Message.find({ room: roomId })
        .populate("sender", "fullName role profilePhoto")
        .populate("deliveredTo.user", "fullName role")
        .populate("readBy.user", "fullName role")
        .sort({ createdAt: 1 })
        .limit(200);

      io.to(roomId).emit("messages_receipt_updated", {
        roomId,
        messages: updatedMessages,
      });
    }
  } catch (err) {
    console.error("markRoomMessagesDelivered error:", err);
  }
}