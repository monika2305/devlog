const mongoose = require('mongoose');
const { Issue } = require('../models/Issue');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { similarity, keywords, DEFAULT_THRESHOLD } = require('../utils/duplicate');
const { serialize, populateIssue } = require('./issueController');

const SCAN_LIMIT = 300; // open issues compared per scan (pairs grow with n², so keep it bounded)

/** Loads the other issue and checks it can be linked to req.issue. */
async function loadOther(req, otherId) {
  if (!mongoose.Types.ObjectId.isValid(otherId)) {
    throw ApiError.unprocessable('Please choose an issue', { originalId: 'Invalid issue id' });
  }
  if (String(otherId) === String(req.issue._id)) {
    throw ApiError.unprocessable('An issue cannot be a duplicate of itself', { originalId: 'Choose a different issue' });
  }
  const other = await Issue.findById(otherId);
  if (!other || String(other.project) !== String(req.project._id)) {
    throw ApiError.unprocessable('That issue is not in this project', { originalId: 'Choose an issue from this project' });
  }
  return other;
}

/**
 * POST /api/issues/:id/duplicate  { originalId }
 * Marks this issue as a duplicate of an original. Links always point at the
 * original report, never at another duplicate, so groups stay one level deep.
 */
const markDuplicate = asyncHandler(async (req, res) => {
  const { issue, user } = req;
  const original = await loadOther(req, req.body.originalId);

  if (original.duplicateOf) {
    throw ApiError.unprocessable('That issue is itself a duplicate. Link to its original instead.', {
      originalId: `Use #${String(original.duplicateOf).slice(-5)}`,
    });
  }
  if (await Issue.exists({ duplicateOf: issue._id })) {
    throw ApiError.unprocessable('Other reports are already linked to this issue as their original', {
      originalId: 'Unlink those first, or mark them as duplicates of the new original',
    });
  }

  issue.duplicateOf = original._id;
  issue.activity.push({ actor: user._id, type: 'duplicate', from: null, to: original.title });
  await issue.save();
  await populateIssue(issue);
  res.json(await serialize(issue, req));
});

/** DELETE /api/issues/:id/duplicate - removes the link. */
const unlinkDuplicate = asyncHandler(async (req, res) => {
  const { issue, user } = req;
  if (!issue.duplicateOf) throw ApiError.unprocessable('This issue is not marked as a duplicate');

  const original = await Issue.findById(issue.duplicateOf).select('title').lean();
  issue.activity.push({ actor: user._id, type: 'duplicate', from: original ? original.title : 'deleted issue', to: null });
  issue.duplicateOf = null;
  await issue.save();
  await populateIssue(issue);
  res.json(await serialize(issue, req));
});

/** POST /api/issues/:id/not-duplicate  { otherId } - "these look alike but are different bugs". */
const notDuplicate = asyncHandler(async (req, res) => {
  const other = await loadOther(req, req.body.otherId);
  await Promise.all([
    Issue.updateOne({ _id: req.issue._id }, { $addToSet: { notDuplicateOf: other._id } }),
    Issue.updateOne({ _id: other._id }, { $addToSet: { notDuplicateOf: req.issue._id } }),
  ]);
  res.status(204).end();
});

/**
 * GET /api/projects/:id/duplicates
 * Compares every pair of unfinished issues and returns the likely duplicates,
 * best match first, plus the groups that have already been linked.
 */
const scanDuplicates = asyncHandler(async (req, res) => {
  const issues = await Issue.find({ project: req.project._id, status: { $ne: 'closed' }, duplicateOf: null })
    .select('title status priority assignee createdBy createdAt notDuplicateOf')
    .populate('assignee', 'name')
    .populate('createdBy', 'name')
    .sort({ createdAt: 1, _id: 1 })
    .limit(SCAN_LIMIT)
    .lean();

  const brief = (i) => ({
    _id: i._id,
    title: i.title,
    status: i.status,
    priority: i.priority,
    assignee: i.assignee,
    createdBy: i.createdBy,
    createdAt: i.createdAt,
  });

  const pairs = [];
  for (let a = 0; a < issues.length; a += 1) {
    const dismissed = new Set((issues[a].notDuplicateOf || []).map(String));
    for (let b = a + 1; b < issues.length; b += 1) {
      if (dismissed.has(String(issues[b]._id))) continue;
      const score = similarity(issues[a].title, issues[b].title);
      // The older report is treated as the likely original.
      if (score >= DEFAULT_THRESHOLD) {
        // "Why": the keywords both titles share, shown to the user as evidence.
        const kb = keywords(issues[b].title);
        const shared = [...keywords(issues[a].title)].filter((w) => kb.has(w));
        pairs.push({ original: brief(issues[a]), duplicate: brief(issues[b]), score, shared });
      }
    }
  }
  pairs.sort((x, y) => y.score - x.score);

  const linked = await Issue.aggregate([
    { $match: { project: req.project._id, duplicateOf: { $ne: null } } },
    { $sort: { createdAt: 1 } },
    { $group: { _id: '$duplicateOf', duplicates: { $push: { _id: '$_id', title: '$title', status: '$status', createdAt: '$createdAt' } } } },
    { $lookup: { from: 'issues', localField: '_id', foreignField: '_id', as: 'original' } },
    { $unwind: '$original' },
    {
      $project: {
        _id: 0,
        original: { _id: '$original._id', title: '$original.title', status: '$original.status', priority: '$original.priority' },
        duplicates: 1,
        count: { $size: '$duplicates' },
      },
    },
    { $sort: { count: -1 } },
  ]);

  res.json({ scanned: issues.length, pairs: pairs.slice(0, 30), totalPairs: pairs.length, linked });
});

module.exports = { markDuplicate, unlinkDuplicate, notDuplicate, scanDuplicates };
