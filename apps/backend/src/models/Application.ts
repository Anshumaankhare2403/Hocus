import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  ApplicationRecord,
  ApplicationStatus,
  PlatformId,
  RecruiterDetails,
} from '@autoapply/shared-types';

export interface ApplicationDocument extends Document {
  userId: Types.ObjectId;
  companyName: string;
  jobTitle: string;
  jobUrl: string;
  applicationDate: string;
  resumeId: Types.ObjectId | null;
  resumeTitle: string;
  status: ApplicationStatus;
  notes: string;
  recruiterDetails: RecruiterDetails;
  platform: PlatformId;
  createdAt: Date;
  updatedAt: Date;
  toPublicJSON(): ApplicationRecord;
}

const applicationSchema = new Schema<ApplicationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyName: { type: String, required: true, trim: true },
    jobTitle: { type: String, required: true, trim: true },
    jobUrl: { type: String, required: true, trim: true },
    applicationDate: { type: String, required: true, trim: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', default: null },
    resumeTitle: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['interested', 'applied', 'assessment', 'interview', 'selected', 'rejected', 'withdrawn'],
      default: 'interested',
    },
    notes: { type: String, default: '', trim: true },
    recruiterDetails: {
      name: { type: String, default: '', trim: true },
      email: { type: String, default: '', trim: true },
      phone: { type: String, default: '', trim: true },
    },
    platform: {
      type: String,
      enum: [
        'linkedin',
        'indeed',
        'naukri',
        'internshala',
        'wellfound',
        'greenhouse',
        'lever',
        'workday',
        'generic',
      ],
      default: 'generic',
    },
  },
  { timestamps: true }
);

applicationSchema.methods.toPublicJSON = function (): ApplicationRecord {
  return {
    id: this._id.toString(),
    companyName: this.companyName,
    jobTitle: this.jobTitle,
    jobUrl: this.jobUrl,
    applicationDate: this.applicationDate,
    resumeId: this.resumeId ? this.resumeId.toString() : null,
    resumeTitle: this.resumeTitle,
    status: this.status,
    notes: this.notes,
    recruiterDetails: this.recruiterDetails,
    platform: this.platform,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ApplicationModel = mongoose.model<ApplicationDocument>('Application', applicationSchema);
