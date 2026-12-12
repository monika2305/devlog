const mongoose = require('mongoose');
const { STATUSES, RESOLUTIONS } = require('../utils/statusFlow');

const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const ACTIVITY_TYPES = ['created', 'status', 'assignee', 'priority', 'comment', 'due', 'labels', 'duplicate'];
const LABELS = ['frontend', 'backend', 'ui', 'database', 'security', 'performance'];

const { ObjectId } = mongoose.Schema.Types;

/*
 * Comments and activity are embedded rather than stored in their own
 * collections: they always belong to exactly one issue, are always read
 * together with it, and stay small. One query loads the whole issue.
 * The trade-off is MongoDB's 16 MB document limit, which a small team's
 * issue will not reach.
 */
const commentSchema = new mongoose.Schema(
  {
    author: { type: ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const activitySchema = new mongoose.Schema(
  {
    actor: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    from: { type: String, default: null },
    to: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const issueSchema = new mongoose.Schema(
  {
    project: { type: ObjectId, ref: 'Project', required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    stepsToReproduce: { type: String, trim: true, maxlength: 3000, default: '' },
    expectedBehavior: { type: String, trim: true, maxlength: 1000, default: '' },
    actualBehavior: { type: String, trim: true, maxlength: 1000, default: '' },
    environment: { type: String, trim: true, maxlength: 200, default: '' },
    linkedUrl: { type: String, trim: true, default: '' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    // Numeric copy of priority (critical = 4 ... low = 1) so lists can sort by it.
    priorityRank: { type: Number, default: 2, select: false },
    status: { type: String, enum: STATUSES, default: 'open' },
    resolution: { type: String, enum: [...RESOLUTIONS, null], default: null },
    resolvedAt: { type: Date, default: null },
    assignee: { type: ObjectId, ref: 'User', default: null },
    dueDate: { type: Date, default: null },
    // Duplicate Detective: the original issue this one duplicates, and pairs
    // a person has confirmed are NOT duplicates (so the scan stops suggesting them).
    duplicateOf: { type: ObjectId, ref: 'Issue', default: null },
    notDuplicateOf: [{ type: ObjectId, ref: 'Issue' }],
    labels: {
      type: [{ type: String, enum: { values: LABELS, message: 'Invalid label: {VALUE}' } }],
      default: [],
    },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    comments: [commentSchema],
    activity: [activitySchema],
  },
  { timestamps: true }
);

issueSchema.pre('validate', function syncPriorityRank() {
  this.priorityRank = PRIORITIES.indexOf(this.priority) + 1;
});

// Every list query is scoped to a project and usually filters on one of these.
issueSchema.index({ project: 1, status: 1 });
issueSchema.index({ project: 1, priority: 1 });
issueSchema.index({ project: 1, assignee: 1 });
issueSchema.index({ project: 1, createdAt: -1 });
issueSchema.index({ project: 1, dueDate: 1 });
issueSchema.index({ project: 1, labels: 1 });
issueSchema.index({ duplicateOf: 1 });

const Issue = mongoose.model('Issue', issueSchema);

module.exports = { Issue, PRIORITIES, ACTIVITY_TYPES, LABELS };
