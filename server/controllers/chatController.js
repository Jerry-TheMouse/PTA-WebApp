import Room from "../models/Room.js";
import Message from "../models/Message.js";
import User from "../models/User.js";

// Helper: verifies the user is allowed to access the requested room
export const verifyRoomAccess = async (user, roomId) => {
  if (!user || !roomId) {
    return { allowed: false, message: "Room ID is required." };
  }

  const room = await Room.findById(roomId).populate(
    "adviser",
    "firstName middleInitial lastName fullName email profilePhoto role"
  );

  if (!room) {
    return { allowed: false, message: "Classroom room not found." };
  }

  // Admins can inspect rooms if needed, while Teachers & Parents must match assignedRoom
  if (user.role === "admin") {
    return { allowed: true, room };
  }

  const userRoomId = user.assignedRoom?._id
    ? user.assignedRoom._id.toString()
    : user.assignedRoom
    ? user.assignedRoom.toString()
    : "";

  const isAdviser = room.adviser?._id?.toString() === user._id.toString();

  if (userRoomId !== room._id.toString() && !isAdviser) {
    return {
      allowed: false,
      message: "You do not have permission to access this classroom group chat.",
    };
  }

  return { allowed: true, room };
};

// GET /api/chat/rooms
// Returns accessible room(s), classroom members, and unread message counts
export const getChatRooms = async (req, res) => {
  try {
    const userId = req.user._id;
    const userIdStr = userId.toString();

    let rooms = [];
    if (req.user.role === "admin") {
      rooms = await Room.find()
        .populate("adviser", "firstName middleInitial lastName fullName email profilePhoto role")
        .sort({ grade: 1, section: 1 });
    } else if (req.user.assignedRoom) {
      const roomDoc = await Room.findById(req.user.assignedRoom._id || req.user.assignedRoom).populate(
        "adviser",
        "firstName middleInitial lastName fullName email profilePhoto role"
      );
      if (roomDoc) rooms = [roomDoc];
    }

    const enriched = await Promise.all(
      rooms.map(async (room) => {
        const parents = await User.find({ role: "parent", assignedRoom: room._id })
          .select("firstName middleInitial lastName fullName email profilePhoto student role")
          .sort({ fullName: 1 });

        const lastMessage = await Message.findOne({ room: room._id })
          .populate("sender", "fullName role")
          .sort({ createdAt: -1 });

        // Count messages in this room not sent by me and not yet in my readBy list
        const unreadCount = await Message.countDocuments({
          room: room._id,
          sender: { $ne: userId },
          "readBy.user": { $ne: userId },
        });

        const members = [
          ...(room.adviser
            ? [
                {
                  _id: room.adviser._id,
                  fullName: room.adviser.fullName,
                  email: room.adviser.email,
                  profilePhoto: room.adviser.profilePhoto || "",
                  role: "teacher",
                  badge: "Adviser",
                },
              ]
            : []),
          ...parents.map((p) => ({
            _id: p._id,
            fullName: p.fullName,
            email: p.email,
            profilePhoto: p.profilePhoto || "",
            role: "parent",
            badge: p.student?.fullName ? `Parent of ${p.student.fullName}` : "Parent",
          })),
        ];

        // Total recipients for a message in this group (excluding sender)
        const memberIds = members.map((m) => m._id.toString());

        return {
          _id: room._id,
          grade: room.grade,
          section: room.section,
          roomName: room.roomName,
          adviser: room.adviser,
          teacherOnlyMode: Boolean(room.teacherOnlyMode),
          members,
          memberIds,
          lastMessage: lastMessage
            ? {
                _id: lastMessage._id,
                text: lastMessage.text,
                senderName:
                  lastMessage.sender?._id?.toString() === userIdStr
                    ? "You"
                    : lastMessage.sender?.fullName || "Member",
                createdAt: lastMessage.createdAt,
              }
            : null,
          unreadCount,
        };
      })
    );

    const totalUnread = enriched.reduce((sum, r) => sum + (r.unreadCount || 0), 0);

    res.json({ rooms: enriched, totalUnread });
  } catch (error) {
    console.error("Get chat rooms error:", error);
    res.status(500).json({ message: "Failed to load group chats." });
  }
};

// GET /api/chat/rooms/:roomId/messages
export const getRoomMessages = async (req, res) => {
  try {
    const { allowed, room, message } = await verifyRoomAccess(req.user, req.params.roomId);
    if (!allowed) {
      return res.status(403).json({ message });
    }

    const messages = await Message.find({ room: room._id })
      .populate("sender", "fullName role profilePhoto")
      .populate("deliveredTo.user", "fullName role")
      .populate("readBy.user", "fullName role")
      .sort({ createdAt: 1 })
      .limit(200);

    res.json({ messages, teacherOnlyMode: Boolean(room.teacherOnlyMode) });
  } catch (error) {
    console.error("Get room messages error:", error);
    res.status(500).json({ message: "Failed to load message history." });
  }
};

// PATCH /api/chat/rooms/:roomId/teacher-only
// Only the assigned Teacher Adviser (or Admin) can toggle Teacher-Only messaging mode
export const toggleTeacherOnlyMode = async (req, res) => {
  try {
    const { allowed, room, message } = await verifyRoomAccess(req.user, req.params.roomId);
    if (!allowed) {
      return res.status(403).json({ message });
    }

    const isAdviser = room.adviser?._id?.toString() === req.user._id.toString();
    if (req.user.role !== "admin" && !isAdviser) {
      return res.status(403).json({
        message: "Only the room's Teacher Adviser can toggle Teacher-Only mode.",
      });
    }

    const nextMode =
      typeof req.body.teacherOnlyMode === "boolean"
        ? req.body.teacherOnlyMode
        : !room.teacherOnlyMode;

    room.teacherOnlyMode = nextMode;
    await room.save();

    // Notify everyone connected to this room via Socket.IO
    const io = req.app.get("io");
    if (io) {
      io.to(room._id.toString()).emit("teacher_only_updated", {
        roomId: room._id.toString(),
        teacherOnlyMode: room.teacherOnlyMode,
      });
    }

    res.json({
      message: room.teacherOnlyMode
        ? "Teacher-Only mode is now ON. Parents can read messages."
        : "Teacher-Only mode is now OFF. Parents can send messages.",
      teacherOnlyMode: room.teacherOnlyMode,
    });
  } catch (error) {
    console.error("Toggle teacher-only mode error:", error);
    res.status(500).json({ message: "Failed to update Teacher-Only mode." });
  }
};