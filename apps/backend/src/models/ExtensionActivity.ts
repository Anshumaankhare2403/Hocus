import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ExtensionActivityRecord, PlatformId } from '@autoapply/shared-types';

export interface ExtensionActivityDocument extends Document {
  userId: Types.ObjectId;
  platform: PlatformId;
  domain: string;
  jobTitle: string;
  companyName: string;
  fieldsDetected: number;
  fieldsFilled: number;
  manualAttentionCount: number;
  resumeId: Types.ObjectId | null;
  resumeAttached: boolean;
  createdAt: Date;
  toPublicJSON(): ExtensionActivityRecord;
}

const extensionActivitySchema = new Schema<ExtensionActivityDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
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
      required: true,
    },
    domain: { type: String, required: true, trim: true },
    jobTitle: { type: String, default: '', trim: true },
    companyName: { type: String, default: '', trim: true },
    fieldsDetected: { type: Number, required: true, min: 0 },
    fieldsFilled: { type: Number, required: true, min: 0 },
    manualAttentionCount: { type: Number, required: true, min: 0 },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', default: null },
    resumeAttached: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

extensionActivitySchema.methods.toPublicJSON = function (): ExtensionActivityRecord {
  return {
    id: this._id.toString(),
    platform: this.platform,
    domain: this.domain,
    jobTitle: this.jobTitle,
    companyName: this.companyName,
    fieldsDetected: this.fieldsDetected,
    fieldsFilled: this.fieldsFilled,
    manualAttentionCount: this.manualAttentionCount,
    resumeId: this.resumeId ? this.resumeId.toString() : null,
    resumeAttached: this.resumeAttached,
    createdAt: this.createdAt.toISOString(),
  };
};

export const ExtensionActivityModel = mongoose.model<ExtensionActivityDocument>(
  'ExtensionActivity',
  extensionActivitySchema
);
