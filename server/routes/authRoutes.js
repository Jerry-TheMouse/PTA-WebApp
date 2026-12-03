import express from "express";
import {
  loginUser,
  getCurrentUser,
  changePassword,
  updateProfilePhoto,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/login", loginUser);
router.get("/me", protect, getCurrentUser);
router.put("/password", protect, changePassword);
router.put("/profile-photo", protect, updateProfilePhoto);

export default router;