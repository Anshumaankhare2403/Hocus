import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { SkillCategory, SkillProficiency, SkillRecord } from '@autoapply/shared-types';

export interface SkillDocument extends Document {
  userId: Types.ObjectId;
  category: SkillCategory;
  name: string;
  proficiency?: SkillProficiency;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  credentialUrl: string;
  createdAt: Date;
  updatedAt: Date;
  toPublicJSON(): SkillRecord;
}

const skillSchema = new Schema<SkillDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: [
        'technical',
        'programming_language',
        'framework',
        'cloud',
        'database',
        'soft_skill',
        'certification',
        'language',
      ],
      required: true,
    },
    name: { type: String, required: true, trim: true },
    proficiency: {
      type: String,
      enum: [
        'beginner',
        'intermediate',
        'advanced',
        'expert',
        'native',
        'fluent',
        'conversational',
      ],
    },
    issuer: { type: String, default: '', trim: true },
    issueDate: { type: String, default: '', trim: true },
    expiryDate: { type: String, default: '', trim: true },
    credentialUrl: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

skillSchema.methods.toPublicJSON = function (): SkillRecord {
  return {
    id: this._id.toString(),
    category: this.category,
    name: this.name,
    proficiency: this.proficiency,
    issuer: this.issuer,
    issueDate: this.issueDate,
    expiryDate: this.expiryDate,
    credentialUrl: this.credentialUrl,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const SkillModel = mongoose.model<SkillDocument>('Skill', skillSchema);
