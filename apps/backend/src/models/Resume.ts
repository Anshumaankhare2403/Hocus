import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ParsedResumePreview, ResumeMetadata, ResumeMimeType } from '@autoapply/shared-types';

export interface ResumeDocument extends Document {
  userId: Types.ObjectId;
  title: string;
  originalFilename: string;
  storedFilename: string;
  mimeType: ResumeMimeType;
  fileSize: number;
  sha256: string;
  category: string;
  keywords: string[];
  isDefault: boolean;
  storageMode: 'cloud' | 'local';
  lastUsedAt: Date | null;
  usageCount: number;
  parsedPreview: ParsedResumePreview | null;
  createdAt: Date;
  updatedAt: Date;
  toPublicJSON(): ResumeMetadata;
}

const resumeSchema = new Schema<ResumeDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    originalFilename: { type: String, required: true, trim: true },
    storedFilename: { type: String, required: true },
    mimeType: {
      type: String,
      enum: [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      required: true,
    },
    fileSize: { type: Number, required: true },
    sha256: { type: String, required: true },
    category: { type: String, default: 'General', trim: true },
    keywords: { type: [String], default: [] },
    isDefault: { type: Boolean, default: false },
    storageMode: { type: String, enum: ['cloud', 'local'], default: 'cloud' },
    lastUsedAt: { type: Date, default: null },
    usageCount: { type: Number, default: 0 },
    parsedPreview: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

resumeSchema.methods.toPublicJSON = function (): ResumeMetadata {
  return {
    id: this._id.toString(),
    title: this.title,
    originalFilename: this.originalFilename,
    mimeType: this.mimeType,
    fileSize: this.fileSize,
    category: this.category,
    keywords: this.keywords,
    isDefault: this.isDefault,
    storageMode: this.storageMode,
    lastUsedAt: this.lastUsedAt ? this.lastUsedAt.toISOString() : null,
    usageCount: this.usageCount,
    parsedPreview: this.parsedPreview,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ResumeModel = mongoose.model<ResumeDocument>('Resume', resumeSchema);
