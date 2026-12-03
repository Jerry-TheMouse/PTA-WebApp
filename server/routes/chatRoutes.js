import express from "express";
import {
  getChatRooms,
  getRoomMessages,
  toggleTeacherOnlyMode,
} from "../controllers/chatController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/rooms", getChatRooms);
router.get("/rooms/:roomId/messages", getRoomMessages);
router.patch("/rooms/:roomId/teacher-only", toggleTeacherOnlyMode);

export default router;