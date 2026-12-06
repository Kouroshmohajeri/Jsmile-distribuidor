import AppSetting from "@/lib/models/AppSetting";
import { dbConnect } from "@/lib/mongodb";

async function seed() {
  try {
    await dbConnect();

    await AppSetting.findOneAndUpdate(
      { key: "gemini_model" },
      {
        $set: {
          value: "gemini-3.7-flash",
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );

    console.log("✅ Gemini model seeded: gemini-3.7-flash");
  } catch (error) {
    console.error("❌ Seed failed:", error);
    process.exit(1);
  }
}

seed();
