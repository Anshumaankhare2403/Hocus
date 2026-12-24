import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { EmploymentType, ExperienceRecord } from '@autoapply/shared-types';

export interface ExperienceDocument extends Document {
  userId: Types.ObjectId;
  companyName: string;
  jobTitle: string;
  employmentType: EmploymentType;
  startDate: string;
  endDate: string | null;
  currentlyWorking: boolean;
  jobDescription: string;
  responsibilities: string[];
  createdAt: Date;
  updatedAt: Date;
  toPublicJSON(): ExperienceRecord;
}

const experienceSchema = new Schema<ExperienceDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyName: { type: String, required: true, trim: true },
    jobTitle: { type: String, required: true, trim: true },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'internship', 'contract', 'freelance'],
      required: true,
    },
    startDate: { type: String, required: true, trim: true },
    endDate: { type: String, default: null, trim: true },
    currentlyWorking: { type: Boolean, default: false },
    jobDescription: { type: String, default: '', trim: true },
    responsibilities: { type: [String], default: [] },
  },
  { timestamps: true }
);

experienceSchema.methods.toPublicJSON = function (): ExperienceRecord {
  return {
    id: this._id.toString(),
    companyName: this.companyName,
    jobTitle: this.jobTitle,
    employmentType: this.employmentType,
    startDate: this.startDate,
    endDate: this.endDate,
    currentlyWorking: this.currentlyWorking,
    jobDescription: this.jobDescription,
    responsibilities: this.responsibilities,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ExperienceModel = mongoose.model<ExperienceDocument>('Experience', experienceSchema);
