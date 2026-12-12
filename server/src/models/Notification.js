const mongoose = require('mongoose');

const NOTIFICATION_TYPES = ['assigned', 'comment', 'status'];
const { ObjectId } = mongoose.Schema.Types;

/*
 * One document per person to notify. Unlike comments, notifications live in
 * their own collection: they are read per *user* (the bell), not per issue.
 * The issue title is copied in so the bell can render without a join, and
 * still makes sense if the issue is later deleted.
 */
const notificationSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    actor: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    project: { type: ObjectId, ref: 'Project', required: true },
    issue: { type: ObjectId, ref: 'Issue', required: true },
    issueTitle: { type: String, required: true },
    detail: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The bell asks: "my latest notifications" and "how many are unread".
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, read: 1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = { Notification, NOTIFICATION_TYPES };
