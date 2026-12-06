import AppSetting from "@/lib/models/AppSetting";
import { dbConnect } from "../mongodb";

const AI_MODEL_KEY = "gemini_model";

const DEFAULT_GEMINI_MODEL = "gemini-3.7-flash";

export async function getGeminiModel(): Promise<string> {
  await dbConnect();

  const setting = await AppSetting.findOne({
    key: AI_MODEL_KEY,
  })
    .lean()
    .exec();

  return setting?.value || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
}
