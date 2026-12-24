import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { EducationRecord, ScoreType } from '@autoapply/shared-types';

export interface EducationDocument extends Document {
  userId: Types.ObjectId;
  institution: string;
  degree: string;
  specialization: string;
  startYear: number;
  graduationYear: number | null;
  score: string;
  scoreType: ScoreType;
  isCurrent: boolean;
  createdAt: Date;
  updatedAt: Date;
  toPublicJSON(): EducationRecord;
}

const educationSchema = new Schema<EducationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    institution: { type: String, required: true, trim: true },
    degree: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    startYear: { type: Number, required: true },
    graduationYear: { type: Number, default: null },
    score: { type: String, required: true, trim: true },
    scoreType: { type: String, enum: ['cgpa', 'percentage'], required: true },
    isCurrent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

educationSchema.methods.toPublicJSON = function (): EducationRecord {
  return {
    id: this._id.toString(),
    institution: this.institution,
    degree: this.degree,
    specialization: this.specialization,
    startYear: this.startYear,
    graduationYear: this.graduationYear,
    score: this.score,
    scoreType: this.scoreType,
    isCurrent: this.isCurrent,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const EducationModel = mongoose.model<EducationDocument>('Education', educationSchema);
