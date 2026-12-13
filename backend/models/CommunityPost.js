const mongoose = require("mongoose");

const CROPS = [
  "rice", "cotton", "chilli", "maize", "groundnut", "tomato",
  "wheat", "sugarcane", "tur", "soybean", "potato", "banana", "other",
];
const ROLES = ["farmer", "expert"];

const authorLocationSchema = new mongoose.Schema(
  {
    state: { type: String, default: "", trim: true, maxlength: 100 },
    district: { type: String, default: "", trim: true, maxlength: 100 },
    mandal: { type: String, default: "", trim: true, maxlength: 100 },
  },
  { _id: false }
);

const replySchema = new mongoose.Schema(
  {
    authorName: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, enum: ROLES, default: "farmer" },
    text: { type: String, required: true, trim: true, maxlength: 4000 },
    isAcceptedAnswer: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

const communityPostSchema = new mongoose.Schema(
  {
    authorName: { type: String, required: true, trim: true, maxlength: 120 },
    authorLocation: authorLocationSchema,
    crop: { type: String, enum: CROPS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    imageDataUrl: { type: String, default: "", maxlength: 2000000 },
    isSolved: { type: Boolean, default: false },
    upvotes: { type: Number, default: 0, min: 0 },
    replies: { type: [replySchema], default: [] },
  },
  { timestamps: true }
);

const CommunityPost =
  mongoose.models.CommunityPost ||
  mongoose.model("CommunityPost", communityPostSchema);

module.exports = CommunityPost;
module.exports.CROPS = CROPS;
module.exports.ROLES = ROLES;
module.exports.communityPostSchema = communityPostSchema;
