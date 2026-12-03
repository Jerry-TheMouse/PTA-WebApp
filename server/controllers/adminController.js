import User from "../models/User.js";
import Room from "../models/Room.js";
import Message from "../models/Message.js";

// ==================== ROOMS CRUD ====================

// GET /api/admin/rooms
export const getAllRooms = async (req, res) => {
  try {
    const rooms = await Room.find()
      .populate("adviser", "firstName middleInitial lastName fullName email profilePhoto")
      .sort({ grade: 1, section: 1 });

    // Count how many parents belong to each room
    const parentCounts = await User.aggregate([
      { $match: { role: "parent", assignedRoom: { $ne: null } } },
      { $group: { _id: "$assignedRoom", count: { $sum: 1 } } },
    ]);

    const countMap = {};
    parentCounts.forEach((item) => {
      countMap[item._id.toString()] = item.count;
    });

    const enrichedRooms = rooms.map((room) => ({
      ...room.toObject(),
      parentCount: countMap[room._id.toString()] || 0,
    }));

    res.json({ rooms: enrichedRooms });
  } catch (error) {
    console.error("Get rooms error:", error);
    res.status(500).json({ message: "Failed to load rooms." });
  }
};

// POST /api/admin/rooms
export const createRoom = async (req, res) => {
  try {
    const { grade, section, adviserId } = req.body;
    const gradeNum = Number(grade);

    if (!gradeNum || gradeNum < 1 || gradeNum > 6) {
      return res.status(400).json({ message: "Please select a valid grade (1 to 6)." });
    }

    if (!section || !section.trim()) {
      return res.status(400).json({ message: "Please enter a section name." });
    }

    let validAdviser = null;
    if (adviserId) {
      validAdviser = await User.findOne({ _id: adviserId, role: "teacher" });
      if (!validAdviser) {
        return res.status(404).json({ message: "Selected teacher was not found." });
      }
      if (validAdviser.assignedRoom) {
        return res.status(400).json({
          message: `${validAdviser.fullName} is already assigned to another room. One teacher can advise only one room.`,
        });
      }
    }

    const room = await Room.create({
      grade: gradeNum,
      section: section.trim(),
      adviser: validAdviser ? validAdviser._id : null,
    });

    if (validAdviser) {
      validAdviser.assignedRoom = room._id;
      await validAdviser.save();
    }

    const populatedRoom = await Room.findById(room._id).populate(
      "adviser",
      "firstName middleInitial lastName fullName email profilePhoto"
    );

    res.status(201).json({
      message: `${populatedRoom.roomName} created successfully.`,
      room: { ...populatedRoom.toObject(), parentCount: 0 },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: "That Grade & Section already exists, or the selected teacher already advises a room.",
      });
    }
    console.error("Create room error:", error);
    res.status(500).json({ message: "Failed to create room." });
  }
};

// PUT /api/admin/rooms/:id
export const updateRoom = async (req, res) => {
  try {
    const { grade, section, adviserId } = req.body;
    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({ message: "Room not found." });
    }

    if (grade) {
      const gradeNum = Number(grade);
      if (gradeNum < 1 || gradeNum > 6) {
        return res.status(400).json({ message: "Grade must be between 1 and 6." });
      }
      room.grade = gradeNum;
    }

    if (section && section.trim()) {
      room.section = section.trim();
    }

    // Handle Adviser change while keeping 1-teacher-per-room strict
    const currentAdviserId = room.adviser ? room.adviser.toString() : "";
    const nextAdviserId = adviserId || "";

    if (currentAdviserId !== nextAdviserId) {
      if (nextAdviserId) {
        const newTeacher = await User.findOne({ _id: nextAdviserId, role: "teacher" });
        if (!newTeacher) {
          return res.status(404).json({ message: "Selected teacher was not found." });
        }
        if (newTeacher.assignedRoom && newTeacher.assignedRoom.toString() !== room._id.toString()) {
          return res.status(400).json({
            message: `${newTeacher.fullName} already advises another room.`,
          });
        }

        // Free previous adviser if there was one
        if (currentAdviserId) {
          await User.findByIdAndUpdate(currentAdviserId, { assignedRoom: null });
        }

        newTeacher.assignedRoom = room._id;
        await newTeacher.save();
        room.adviser = newTeacher._id;
      } else {
        // Unassigning adviser
        if (currentAdviserId) {
          await User.findByIdAndUpdate(currentAdviserId, { assignedRoom: null });
        }
        room.adviser = null;
      }
    }

    await room.save();

    const updatedRoom = await Room.findById(room._id).populate(
      "adviser",
      "firstName middleInitial lastName fullName email profilePhoto"
    );

    res.json({
      message: `${updatedRoom.roomName} updated successfully.`,
      room: updatedRoom,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: "Duplicate Grade & Section or teacher already assigned to another room.",
      });
    }
    console.error("Update room error:", error);
    res.status(500).json({ message: "Failed to update room." });
  }
};

// DELETE /api/admin/rooms/:id
export const deleteRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ message: "Room not found." });
    }

    // Unassign all teachers and parents linked to this room
    await User.updateMany({ assignedRoom: room._id }, { $set: { assignedRoom: null } });

    // Remove chat messages inside the deleted room
    await Message.deleteMany({ room: room._id });

    await room.deleteOne();

    res.json({ message: `${room.roomName} deleted successfully.` });
  } catch (error) {
    console.error("Delete room error:", error);
    res.status(500).json({ message: "Failed to delete room." });
  }
};

// ==================== USERS CRUD (TEACHERS & PARENTS) ====================

// GET /api/admin/users?role=teacher&search=...&page=1&limit=10
export const getUsers = async (req, res) => {
  try {
    const { role, search = "", page = 1, limit = 10, all } = req.query;
    const query = { role: { $in: ["teacher", "parent"] } };

    if (role === "teacher" || role === "parent") {
      query.role = role;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { fullName: regex },
        { email: regex },
        { "student.fullName": regex },
      ];
    }

    // Optional unpaginated fetch for dropdown lists
    if (all === "true") {
      const users = await User.find(query)
        .populate("assignedRoom", "grade section roomName")
        .sort({ fullName: 1 });
      return res.json({ users, total: users.length, page: 1, totalPages: 1 });
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(query)
        .populate("assignedRoom", "grade section roomName")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(query),
    ]);

    res.json({
      users,
      total,
      page: pageNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({ message: "Failed to load users." });
  }
};

// POST /api/admin/users
export const createUser = async (req, res) => {
  try {
    const {
      role,
      firstName,
      middleInitial,
      lastName,
      email,
      password,
      assignedRoomId,
      studentFirstName,
      studentLastName,
    } = req.body;

    if (!["teacher", "parent"].includes(role)) {
      return res.status(400).json({ message: "Role must be either teacher or parent." });
    }

    if (!firstName?.trim() || !lastName?.trim()) {
      return res.status(400).json({ message: "First name and last name are required." });
    }

    if (!email?.trim() || !email.includes("@")) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: "An account with this email already exists." });
    }

    let validRoom = null;
    if (role === "parent") {
      if (!studentFirstName?.trim() || !studentLastName?.trim()) {
        return res.status(400).json({
          message: "Student first name and last name are required for a parent account.",
        });
      }

      if (assignedRoomId) {
        validRoom = await Room.findById(assignedRoomId);
        if (!validRoom) {
          return res.status(404).json({ message: "Selected room was not found." });
        }
      }
    }

    const newUser = await User.create({
      role,
      firstName: firstName.trim(),
      middleInitial: (middleInitial || "").trim().slice(0, 1).toUpperCase(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      password,
      assignedRoom: validRoom ? validRoom._id : null,
      student:
        role === "parent"
          ? {
              firstName: studentFirstName.trim(),
              lastName: studentLastName.trim(),
            }
          : { firstName: "", lastName: "", fullName: "" },
    });

    const populatedUser = await User.findById(newUser._id).populate(
      "assignedRoom",
      "grade section roomName"
    );

    res.status(201).json({
      message: `${role === "teacher" ? "Teacher" : "Parent"} account created for ${populatedUser.fullName}.`,
      user: populatedUser,
    });
  } catch (error) {
    console.error("Create user error:", error);
    res.status(500).json({ message: "Failed to create account." });
  }
};

// PUT /api/admin/users/:id
export const updateUser = async (req, res) => {
  try {
    const {
      firstName,
      middleInitial,
      lastName,
      email,
      password,
      assignedRoomId,
      studentFirstName,
      studentLastName,
    } = req.body;

    const user = await User.findById(req.params.id).select("+password");
    if (!user || user.role === "admin") {
      return res.status(404).json({ message: "Teacher or Parent account not found." });
    }

    if (firstName?.trim()) user.firstName = firstName.trim();
    if (typeof middleInitial === "string") {
      user.middleInitial = middleInitial.trim().slice(0, 1).toUpperCase();
    }
    if (lastName?.trim()) user.lastName = lastName.trim();

    if (email?.trim() && email.trim().toLowerCase() !== user.email) {
      const emailTaken = await User.findOne({
        email: email.trim().toLowerCase(),
        _id: { $ne: user._id },
      });
      if (emailTaken) {
        return res.status(400).json({ message: "Another account is already using this email." });
      }
      user.email = email.trim().toLowerCase();
    }

    if (password && password.trim()) {
      if (password.trim().length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters." });
      }
      user.password = password.trim();
    }

    if (user.role === "parent") {
      if (typeof assignedRoomId === "string") {
        if (assignedRoomId === "") {
          user.assignedRoom = null;
        } else {
          const roomExists = await Room.findById(assignedRoomId);
          if (!roomExists) {
            return res.status(404).json({ message: "Selected room not found." });
          }
          user.assignedRoom = roomExists._id;
        }
      }

      if (studentFirstName?.trim()) user.student.firstName = studentFirstName.trim();
      if (studentLastName?.trim()) user.student.lastName = studentLastName.trim();
    }

    await user.save();

    const updatedUser = await User.findById(user._id).populate(
      "assignedRoom",
      "grade section roomName"
    );

    res.json({
      message: `${updatedUser.fullName} updated successfully.`,
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update user error:", error);
    res.status(500).json({ message: "Failed to update account." });
  }
};

// DELETE /api/admin/users/:id
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === "admin") {
      return res.status(404).json({ message: "Teacher or Parent account not found." });
    }

    // If deleting a teacher who advises a room, free up that room automatically
    if (user.role === "teacher") {
      await Room.updateMany({ adviser: user._id }, { $set: { adviser: null } });
    }

    await user.deleteOne();

    res.json({ message: `${user.fullName}'s account has been deleted.` });
  } catch (error) {
    console.error("Delete user error:", error);
    res.status(500).json({ message: "Failed to delete account." });
  }
};