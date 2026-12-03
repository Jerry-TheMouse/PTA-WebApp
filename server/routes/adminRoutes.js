import express from "express";
import {
  getAllRooms,
  createRoom,
  updateRoom,
  deleteRoom,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
} from "../controllers/adminController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// Every route in this file requires a logged-in Admin
router.use(protect, authorizeRoles("admin"));

// Rooms
router.get("/rooms", getAllRooms);
router.post("/rooms", createRoom);
router.put("/rooms/:id", updateRoom);
router.delete("/rooms/:id", deleteRoom);

// Users (Teachers & Parents)
router.get("/users", getUsers);
router.post("/users", createUser);
router.put("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

export default router;