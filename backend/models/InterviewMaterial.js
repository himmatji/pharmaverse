const mongoose = require("mongoose");

const InterviewMaterialSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    fileName: {
      type: String,
      required: true,
    },

    fileType: {
      type: String,
      required: true,
    },

    fileSize: {
      type: String,
      default: "",
    },

    // New disk-storage field used by chunked uploads.
    // Keep optional so older Base64 records continue to work.
    filePath: {
      type: String,
      default: "",
    },

    // Legacy Base64 field. It is no longer required for new disk uploads,
    // but remains available for existing records and old upload clients.
    fileData: {
      type: String,
      default: "",
    },

    downloadCount: {
      type: Number,
      default: 0,
    },

    viewCount: {
      type: Number,
      default: 0,
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },

    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "interviewmaterials",
  }
);

InterviewMaterialSchema.methods.incrementDownloads = async function () {
  this.downloadCount = (this.downloadCount || 0) + 1;
  this.updatedAt = new Date();
  await this.save();
};

module.exports = mongoose.model(
  "InterviewMaterial",
  InterviewMaterialSchema
);
