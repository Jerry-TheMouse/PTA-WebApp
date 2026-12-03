import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
  {
    grade: {
      type: Number,
      required: true,
      min: 1,
      max: 6,
    },
    section: {
      type: String,
      required: true,
      trim: true,
    },
    roomName: {
      type: String,
      trim: true,
    },
    adviser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    teacherOnlyMode: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Prevent duplicate Grade + Section
roomSchema.index({ grade: 1, section: 1 }, { unique: true });

// Strictly enforce: ONE room per teacher adviser only
roomSchema.index(
  { adviser: 1 },
  {
    unique: true,
    partialFilterExpression: { adviser: { $type: "objectId" } },
  }
);

roomSchema.pre("save", async function () {
  this.roomName = `Grade ${this.grade} - ${this.section}`;
});

const Room = mongoose.model("Room", roomSchema);
export default Room;