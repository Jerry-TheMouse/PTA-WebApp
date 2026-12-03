import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Helper to create a signed JWT token that lasts 30 days
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
};

// Helper to format safe user data sent to the frontend (never sends password)
const formatUserResponse = (user) => ({
  _id: user._id,
  role: user.role,
  firstName: user.firstName,
  middleInitial: user.middleInitial || "",
  lastName: user.lastName,
  fullName: user.fullName,
  email: user.email,
  profilePhoto: user.profilePhoto || "",
  assignedRoom: user.assignedRoom || null,
  student: user.student || { firstName: "", lastName: "", fullName: "" },
});

// POST /api/auth/login
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Please enter both email and password." });
    }

    // Explicitly include password because User model hides it by default
    const user = await User.findOne({ email: email.trim().toLowerCase() })
      .select("+password")
      .populate("assignedRoom", "grade section roomName teacherOnlyMode");

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = generateToken(user._id);

    res.json({
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error during login." });
  }
};

// GET /api/auth/me
export const getCurrentUser = async (req, res) => {
  try {
    res.json({ user: formatUserResponse(req.user) });
  } catch (error) {
    res.status(500).json({ message: "Failed to load user profile." });
  }
};

// PUT /api/auth/password
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "Please fill in all password fields." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "New password and confirm password do not match." });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const isCurrentValid = await user.matchPassword(currentPassword);
    if (!isCurrentValid) {
      return res.status(400).json({ message: "Current password is incorrect." });
    }

    user.password = newPassword;
    await user.save(); // User model pre-save hook encrypts the new password automatically

    res.json({ message: "Password updated successfully." });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ message: "Failed to update password." });
  }
};

// PUT /api/auth/profile-photo
// Stores compressed image directly in MongoDB. Updating overwrites and permanently deletes the old photo.
export const updateProfilePhoto = async (req, res) => {
  try {
    const { profilePhoto } = req.body;

    if (typeof profilePhoto !== "string") {
      return res.status(400).json({ message: "Invalid image format." });
    }

    // Allow empty string to permanently remove the profile photo
    if (profilePhoto !== "" && !profilePhoto.startsWith("data:image/")) {
      return res.status(400).json({ message: "Only image files are allowed." });
    }

    // Protect database performance by keeping compressed photos lightweight (~500KB max)
    if (profilePhoto.length > 700000) {
      return res.status(400).json({ message: "Image is too large. Please choose a smaller photo." });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { profilePhoto },
      { new: true }
    ).populate("assignedRoom", "grade section roomName teacherOnlyMode");

    res.json({
      message: profilePhoto ? "Profile photo updated (previous photo permanently deleted)." : "Profile photo removed.",
      user: formatUserResponse(updatedUser),
    });
  } catch (error) {
    console.error("Profile photo update error:", error);
    res.status(500).json({ message: "Failed to update profile photo." });
  }
};