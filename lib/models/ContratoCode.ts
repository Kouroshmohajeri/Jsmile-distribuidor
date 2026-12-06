import mongoose, { Schema, Model } from "mongoose";

/** Personal access code a comercial types to open /contrato. */
export interface IContratoCode {
  code: string;
  fullName: string;
  dni: string;
  active: boolean;
  lastUsedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ContratoCodeSchema = new Schema<IContratoCode>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true },
    dni: { type: String, required: true, uppercase: true, trim: true },
    active: { type: Boolean, default: true, required: true },
    lastUsedAt: { type: Date },
  },
  { timestamps: true },
);

const ContratoCode: Model<IContratoCode> =
  mongoose.models.ContratoCode ||
  mongoose.model<IContratoCode>("ContratoCode", ContratoCodeSchema);

export default ContratoCode;
