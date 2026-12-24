import { Router } from 'express';
import type { DashboardOverviewStats } from '@autoapply/shared-types';
import { requireAuth } from '../middleware/auth.js';
import { ApplicationModel } from '../models/Application.js';
import { ExtensionActivityModel } from '../models/ExtensionActivity.js';
import { ProfileModel } from '../models/Profile.js';
import { ResumeModel } from '../models/Resume.js';
import { UserModel } from '../models/User.js';

export const overviewRouter = Router();

overviewRouter.get('/', requireAuth(['dashboard']), async (req, res, next) => {
  try {
    const userId = req.auth!.userId;

    const [
      user,
      profile,
      totalResumes,
      applicationsTracked,
      activityAgg,
      recentResumes,
      recentApplications,
      recentActivity,
    ] = await Promise.all([
      UserModel.findById(userId),
      ProfileModel.findOne({ userId }),
      ResumeModel.countDocuments({ userId }),
      ApplicationModel.countDocuments({ userId }),
      ExtensionActivityModel.aggregate<{ count: number; totalFields: number }>([
        { $match: { userId: new (await import('mongoose')).default.Types.ObjectId(userId) } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalFields: { $sum: '$fieldsFilled' },
          },
        },
      ]),
      ResumeModel.find({ userId })
        .sort({ lastUsedAt: -1, updatedAt: -1 })
        .limit(5),
      ApplicationModel.find({ userId })
        .sort({ applicationDate: -1, createdAt: -1 })
        .limit(5),
      ExtensionActivityModel.find({ userId }).sort({ createdAt: -1 }).limit(6),
    ]);

    const stats: DashboardOverviewStats = {
      totalResumes,
      activeProfiles: profile ? 1 : 0,
      applicationsTracked,
      autofillActions: activityAgg[0]?.count ?? 0,
      totalFieldsFilled: activityAgg[0]?.totalFields ?? 0,
      extensionConnected: Boolean(user?.extensionConnectedAt),
      extensionConnectedAt: user?.extensionConnectedAt
        ? user.extensionConnectedAt.toISOString()
        : null,
      recentResumes: recentResumes.map((r) => r.toPublicJSON()),
      recentApplications: recentApplications.map((a) => a.toPublicJSON()),
      recentActivity: recentActivity.map((act) => act.toPublicJSON()),
    };

    res.json({ stats });
  } catch (err) {
    next(err);
  }
});
