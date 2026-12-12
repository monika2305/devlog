const { Notification } = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/** GET /api/notifications?unread=true - my latest 30 notifications and the unread count. */
const listNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;

  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).populate('actor', 'name').sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ items, unreadCount });
});

/** PATCH /api/notifications/:id/read - only your own notifications. */
const markRead = asyncHandler(async (req, res) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { read: true } },
    { new: true }
  );
  if (!updated) throw ApiError.notFound('Notification not found');
  res.json({ notification: updated });
});

/** PATCH /api/notifications/read-all */
const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  res.json({ updated: result.modifiedCount });
});

module.exports = { listNotifications, markRead, markAllRead };
