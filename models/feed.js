const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const feedSchema = new mongoose.Schema(
  {
    uuid: {
      type: String,
      default: uuidv4,
      unique: true, 
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 280,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    likes: [String],
    comments: [
      {
        username: { type: String, trim: true },
        text: { type: String, trim: true, maxlength: 180 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "feed" }
); 

module.exports = mongoose.model("Feed", feedSchema);
