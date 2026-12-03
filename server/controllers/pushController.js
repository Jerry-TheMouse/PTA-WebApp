import PushSubscription from "../models/PushSubscription.js";

// GET /api/push/vapid-public-key
export const getVapidPublicKey = (req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
};

// POST /api/push/subscribe
// Saves or updates a device's push subscription for the logged-in user (supports multiple devices)
export const subscribeDevice = async (req, res) => {
  try {
    const { subscription, userAgent = "" } = req.body;

    if (
      !subscription ||
      !subscription.endpoint ||
      !subscription.keys?.p256dh ||
      !subscription.keys?.auth
    ) {
      return res.status(400).json({ message: "Valid push subscription object is required." });
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        user: req.user._id,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        userAgent: String(userAgent).slice(0, 300),
      },
      { upsert: true, new: true }
    );

    res.status(201).json({ message: "Push notifications enabled on this device." });
  } catch (error) {
    console.error("Subscribe device error:", error);
    res.status(500).json({ message: "Failed to register push subscription." });
  }
};

// DELETE /api/push/unsubscribe
export const unsubscribeDevice = async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (endpoint) {
      await PushSubscription.deleteOne({ user: req.user._id, endpoint });
    }
    res.json({ message: "Push subscription removed." });
  } catch (error) {
    console.error("Unsubscribe error:", error);
    res.status(500).json({ message: "Failed to remove push subscription." });
  }
};