import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAppSetting extends Document {
  key: string;
  value: string;
  updatedAt: Date;
  createdAt: Date;
}

const AppSettingSchema = new Schema<IAppSetting>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    value: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

const AppSetting: Model<IAppSetting> =
  mongoose.models.AppSetting ||
  mongoose.model<IAppSetting>("AppSetting", AppSettingSchema);

export default AppSetting;
