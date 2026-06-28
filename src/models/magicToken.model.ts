import { Schema, Types, model } from "mongoose";

export interface IMagicToken {
  candidateId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

const magicTokenSchema = new Schema<IMagicToken>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

magicTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const MagicToken = model<IMagicToken>("MagicToken", magicTokenSchema);
