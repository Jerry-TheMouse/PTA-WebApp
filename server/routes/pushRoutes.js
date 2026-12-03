import express from "express";
import {
  getVapidPublicKey,
  subscribeDevice,
  unsubscribeDevice,
} from "../controllers/pushController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/vapid-public-key", protect, getVapidPublicKey);
router.post("/subscribe", protect, subscribeDevice);
router.delete("/unsubscribe", protect, unsubscribeDevice);

export default router;