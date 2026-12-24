import mongoose, { Schema, type Document } from 'mongoose';
import type { ThemeMode, UserAccount } from '@autoapply/shared-types';

export interface UserDocument extends Document {
  email: string;
  name: string;
  passwordHash: string;
  themePreference: ThemeMode;
  localOnlyMode: boolean;
  tokenVersion: number;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
  extensionConnectedAt?: Date | null;
  extensionDeviceName?: string | null;
  createdAt: Date;
  updatedAt: Date;
  toPublicJSON(): UserAccount;
}

const userSchema = new Schema<UserDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'dark',
    },
    localOnlyMode: {
      type: Boolean,
      default: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    passwordResetTokenHash: {
      type: String,
      default: null,
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
    },
    extensionConnectedAt: {
      type: Date,
      default: null,
    },
    extensionDeviceName: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.methods.toPublicJSON = function (): UserAccount {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    themePreference: this.themePreference,
    localOnlyMode: this.localOnlyMode,
    extensionConnectedAt: this.extensionConnectedAt
      ? this.extensionConnectedAt.toISOString()
      : null,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
