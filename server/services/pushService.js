import webpush from "web-push";
import PushSubscription from "../models/PushSubscription.js";
import User from "../models/User.js";
import Announcement from "../models/Announcement.js";
import Message from "../models/Message.js";

let isConfigured = false;

const ensureVapidConfigured = () => {
  if (isConfigured) return true;

  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@pta.com";

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  isConfigured = true;
  return true;
};

// Computes total unread announcements + unread room messages for a single user
const getTotalUnreadForUser = async (userDoc) => {
  try {
    const unreadAnnouncements = await Announcement.countDocuments({
      "readBy.user": { $ne: userDoc._id },
    });

    let unreadMessages = 0;
    if (userDoc.assignedRoom) {
      unreadMessages = await Message.countDocuments({
        room: userDoc.assignedRoom,
        sender: { $ne: userDoc._id },
        "readBy.user": { $ne: userDoc._id },
      });
    }

    return unreadAnnouncements + unreadMessages;
  } catch {
    return 1;
  }
};

/**
 * Sends a Web Push notification to all registered devices of the given user IDs,
 * including each user's live unread badge count for installed phone app icons.
 */
export const sendPushToUsers = async (userIds = [], payload = {}) => {
  try {
    if (!ensureVapidConfigured()) {
      return;
    }

    const cleanIds = [...new Set(userIds.map((id) => id?.toString()).filter(Boolean))];
    if (cleanIds.length === 0) return;

    const subscriptions = await PushSubscription.find({ user: { $in: cleanIds } });
    if (subscriptions.length === 0) return;

    const subscribedUserIds = [...new Set(subscriptions.map((s) => s.user.toString()))];
    const users = await User.find({ _id: { $in: subscribedUserIds } }).select("_id assignedRoom");

    const badgeMap = {};
    await Promise.all(
      users.map(async (u) => {
        badgeMap[u._id.toString()] = await getTotalUnreadForUser(u);
      })
    );

    await Promise.all(
      subscriptions.map(async (sub) => {
        const userBadge = badgeMap[sub.user.toString()] ?? 1;

        const notificationData = JSON.stringify({
          title: payload.title || "Lamion Walking (ANNEX) PTA",
          body: payload.body || "You have a new update.",
          url: payload.url || "/announcements",
          tag: payload.tag || `pta-${Date.now()}`,
          badgeCount: userBadge,
        });

        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys,
            },
            notificationData
          );
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id });
          } else {
            console.error("WebPush send error:", err.message || err);
          }
        }
      })
    );
  } catch (error) {
    console.error("sendPushToUsers error:", error);
  }
};