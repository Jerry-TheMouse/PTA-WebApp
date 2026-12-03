import Announcement from "../models/Announcement.js";
import User from "../models/User.js";
import { sendPushToUsers } from "../services/pushService.js";

// GET /api/announcements
export const getAnnouncements = async (req, res) => {
  try {
    const announcements = await Announcement.find()
      .populate("author", "fullName role profilePhoto")
      .sort({ createdAt: -1 })
      .limit(50);

    const userId = req.user._id.toString();

    const formatted = announcements.map((item) => {
      const isRead = item.readBy.some((r) => r.user?.toString() === userId);
      return {
        ...item.toObject(),
        isRead,
        readCount: item.readBy.length,
      };
    });

    const unreadCount = formatted.filter((a) => !a.isRead).length;

    res.json({ announcements: formatted, unreadCount });
  } catch (error) {
    console.error("Get announcements error:", error);
    res.status(500).json({ message: "Failed to load announcements." });
  }
};

// POST /api/announcements (Admin only)
export const createAnnouncement = async (req, res) => {
  try {
    const { title, content, category } = req.body;

    if (!title?.trim() || !content?.trim()) {
      return res.status(400).json({ message: "Title and message content are required." });
    }

    const allowedCategories = ["Announcement", "Memo", "Urgent"];
    const safeCategory = allowedCategories.includes(category) ? category : "Announcement";

    const announcement = await Announcement.create({
      title: title.trim(),
      content: content.trim(),
      category: safeCategory,
      author: req.user._id,
      readBy: [{ user: req.user._id, readAt: new Date() }],
    });

    const populated = await Announcement.findById(announcement._id).populate(
      "author",
      "fullName role profilePhoto"
    );

    const formattedItem = { ...populated.toObject(), isRead: true, readCount: 1 };

    // Notify all Teachers and Parents via Socket.IO (when open) and Web Push (when background/closed)
    const io = req.app.get("io");
    if (io) {
      io.emit("new_announcement", { announcement: formattedItem });
    }

    const recipients = await User.find({ role: { $in: ["teacher", "parent"] } }).select("_id");
    const recipientIds = recipients.map((u) => u._id);

    const preview =
      content.trim().length > 90 ? `${content.trim().slice(0, 90)}...` : content.trim();

    await sendPushToUsers(recipientIds, {
      title: `${safeCategory}: ${title.trim()}`,
      body: preview,
      url: "/announcements",
      tag: `announcement-${announcement._id}`,
    });

    res.status(201).json({
      message: "Announcement posted to the school feed.",
      announcement: formattedItem,
    });
  } catch (error) {
    console.error("Create announcement error:", error);
    res.status(500).json({ message: "Failed to post announcement." });
  }
};

// POST /api/announcements/mark-read
export const markAllAnnouncementsRead = async (req, res) => {
  try {
    const userId = req.user._id;

    await Announcement.updateMany(
      { "readBy.user": { $ne: userId } },
      { $push: { readBy: { user: userId, readAt: new Date() } } }
    );

    res.json({ message: "Announcements marked as read." });
  } catch (error) {
    console.error("Mark announcements read error:", error);
    res.status(500).json({ message: "Failed to update read status." });
  }
};

// DELETE /api/announcements/:id (Admin only)
export const deleteAnnouncement = async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: "Announcement not found." });
    }

    await announcement.deleteOne();
    res.json({ message: "Announcement deleted." });
  } catch (error) {
    console.error("Delete announcement error:", error);
    res.status(500).json({ message: "Failed to delete announcement." });
  }
};