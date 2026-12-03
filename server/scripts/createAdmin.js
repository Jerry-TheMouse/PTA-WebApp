import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";

// Load server/.env safely on Windows and Linux
dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const createAdminAccount = async () => {
  const rl = readline.createInterface({ input, output });

  try {
    await connectDB();

    console.log("\n=== Create Admin Account in MongoDB ===");
    const firstName = (await rl.question("First Name (e.g. School): ")).trim() || "School";
    const middleInitial = (await rl.question("Middle Initial (optional, press Enter to skip): "))
      .trim()
      .toUpperCase()
      .slice(0, 1);
    const lastName = (await rl.question("Last Name (e.g. Admin): ")).trim() || "Admin";
    const email = (await rl.question("Admin Email (e.g. admin@pta.com): ")).trim().toLowerCase();
    const password = (await rl.question("Admin Password (min 6 characters): ")).trim();

    if (!email || !email.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }

    if (password.length < 6) {
      throw new Error("Password must be at least 6 characters long.");
    }

    const existing = await User.findOne({ email });
    if (existing) {
      console.log(`\nAn account with email "${email}" already exists in MongoDB.`);
      return;
    }

    const adminUser = await User.create({
      role: "admin",
      firstName,
      middleInitial,
      lastName,
      email,
      password,
    });

    console.log("\nSUCCESS! Admin account saved directly into MongoDB:");
    console.log(`- ID: ${adminUser._id}`);
    console.log(`- Name: ${adminUser.fullName}`);
    console.log(`- Email: ${adminUser.email}`);
    console.log(`- Role: ${adminUser.role}`);
    console.log("- Password: [Encrypted with bcrypt in MongoDB]");
  } catch (error) {
    console.error("\nFailed to create Admin:", error.message);
  } finally {
    rl.close();
    await mongoose.connection.close();
    process.exit(0);
  }
};

createAdminAccount();