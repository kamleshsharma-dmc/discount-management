
import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    time: {
      type: Date,
      default: Date.now,
    },
    id: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      default: "Unknown Discount",
    },
    code: {
      type: String,
      default: "—",
    },
    success: {
      type: Boolean,
      default: false,
    },
    message: {
      type: String,
      default: "",
    },
  },
  {
    versionKey: false,
  }
);

const ActivityLog = mongoose.model(
  "ActivityLog",
  activityLogSchema
);

// Get latest 200 activity logs
export async function readActivityLogs() {
  return await ActivityLog.find()
    .sort({ time: -1 })
    .limit(200)
    .lean();
}

// Save activity logs
export async function appendActivityLogs(entries) {
  try {
    console.log("Received entries:", entries);

    if (!Array.isArray(entries) || entries.length === 0) {
      console.log("No activity logs received");
      return await readActivityLogs();
    }

    const savedLogs = await ActivityLog.insertMany(entries);

    console.log("Inserted logs count:", savedLogs.length);
    console.log("MongoDB collection:", ActivityLog.collection.name);

    return await readActivityLogs();
  } catch (error) {
    console.error("Activity log save error:", error);
    throw error;
  }
}

// Clear all activity logs
export async function clearActivityLogs() {
  await ActivityLog.deleteMany({});
  return [];
}
