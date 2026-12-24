import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserProfile } from '@autoapply/shared-types';

export interface ProfileDocument extends Document {
  userId: Types.ObjectId;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  alternatePhone: string;
  dateOfBirth: string;
  gender: string;
  currentCity: string;
  state: string;
  country: string;
  postalCode: string;
  fullAddress: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  headline: string;
  summary: string;
  updatedAt: Date;
  toPublicJSON(): UserProfile;
}

const profileSchema = new Schema<ProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    alternatePhone: { type: String, default: '', trim: true },
    dateOfBirth: { type: String, default: '', trim: true },
    gender: { type: String, default: '', trim: true },
    currentCity: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    fullAddress: { type: String, required: true, trim: true },
    linkedinUrl: { type: String, default: '', trim: true },
    githubUrl: { type: String, default: '', trim: true },
    portfolioUrl: { type: String, default: '', trim: true },
    headline: { type: String, default: '', trim: true },
    summary: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

profileSchema.methods.toPublicJSON = function (): UserProfile {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: this.fullName,
    email: this.email,
    phone: this.phone,
    alternatePhone: this.alternatePhone,
    dateOfBirth: this.dateOfBirth,
    gender: this.gender,
    currentCity: this.currentCity,
    state: this.state,
    country: this.country,
    postalCode: this.postalCode,
    fullAddress: this.fullAddress,
    linkedinUrl: this.linkedinUrl,
    githubUrl: this.githubUrl,
    portfolioUrl: this.portfolioUrl,
    headline: this.headline,
    summary: this.summary,
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ProfileModel = mongoose.model<ProfileDocument>('Profile', profileSchema);
