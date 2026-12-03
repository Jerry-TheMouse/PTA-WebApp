import express from "express";
import {
  getAnnouncements,
  createAnnouncement,
  markAllAnnouncementsRead,
  deleteAnnouncement,
} from "../controllers/announcementController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getAnnouncements);
router.post("/", authorizeRoles("admin"), createAnnouncement);
router.post("/mark-read", markAllAnnouncementsRead);
router.delete("/:id", authorizeRoles("admin"), deleteAnnouncement);

export default router;