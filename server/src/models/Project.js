const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Always includes the owner. Membership is the basis of every access check.
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

// "Which projects is this user in?" is the most common project query.
projectSchema.index({ members: 1 });

projectSchema.methods.isMember = function isMember(userId) {
  return this.members.some((m) => String(m._id || m) === String(userId));
};

projectSchema.methods.isOwner = function isOwner(userId) {
  return String(this.owner._id || this.owner) === String(userId);
};

module.exports = mongoose.model('Project', projectSchema);
