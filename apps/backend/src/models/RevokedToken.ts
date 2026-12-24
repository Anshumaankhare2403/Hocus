import mongoose, { Schema, type Document } from 'mongoose';

export interface RevokedTokenDocument extends Document {
  jti: string;
  expiresAt: Date;
}

const revokedTokenSchema = new Schema<RevokedTokenDocument>({
  jti: { type: String, required: true, unique: true, index: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const RevokedTokenModel = mongoose.model<RevokedTokenDocument>(
  'RevokedToken',
  revokedTokenSchema
);
