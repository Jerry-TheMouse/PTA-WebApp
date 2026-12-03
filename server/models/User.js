import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["admin", "teacher", "parent"],
      required: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    middleInitial: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 1,
      default: "",
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    fullName: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    profilePhoto: {
      type: String,
      default: "",
    },
    assignedRoom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      default: null,
    },
    student: {
      firstName: {
        type: String,
        trim: true,
        default: "",
      },
      lastName: {
        type: String,
        trim: true,
        default: "",
      },
      fullName: {
        type: String,
        trim: true,
        default: "",
      },
    },
  },
  { timestamps: true }
);

// Automatically build fullName, student.fullName, and encrypt password before saving
userSchema.pre("save", async function () {
  const mi = this.middleInitial ? `${this.middleInitial}. ` : "";
  this.fullName = `${this.firstName} ${mi}${this.lastName}`.replace(/\s+/g, " ").trim();

  if (this.role === "parent" && (this.student?.firstName || this.student?.lastName)) {
    this.student.fullName = `${this.student.firstName || ""} ${this.student.lastName || ""}`
      .replace(/\s+/g, " ")
      .trim();
  }

  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare a typed password during login against the encrypted password in MongoDB
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);
export default User;