const path = require("path");
const readline = require("readline");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const connectDB = require("../config/db");
const User = require("../models/User");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const askQuestion = (rl, prompt) =>
  new Promise((resolve) => {
    rl.question(prompt, (answer) => resolve(answer.trim()));
  });

/**
 * Prompts for hidden input on interactive terminals so the admin password
 * is not echoed to the screen.
 */
const askHidden = (prompt) =>
  new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });
      rl.question(prompt, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
      return;
    }

    process.stdout.write(prompt);
    const stdin = process.stdin;
    const onData = (char) => {
      const str = char.toString("utf8");
      if (str === "\n" || str === "\r" || str === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        resolve(input.trim());
      } else if (str === "\u0003") {
        stdin.setRawMode(false);
        process.exit(130);
      } else if (str === "\u007f" || str === "\b") {
        if (input.length > 0) {
          input = input.slice(0, -1);
          process.stdout.write("\b \b");
        }
      } else {
        input += str;
        process.stdout.write("*");
      }
    };

    let input = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });

const getAdminInput = async () => {
  const envName = process.env.ADMIN_NAME;
  const envEmail = process.env.ADMIN_EMAIL;
  const envPassword = process.env.ADMIN_PASSWORD;

  if (envName && envEmail && envPassword) {
    return {
      name: envName.trim(),
      email: envEmail.trim().toLowerCase(),
      password: envPassword,
    };
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const name = envName || (await askQuestion(rl, "Admin full name: "));
    const email = (
      envEmail || (await askQuestion(rl, "Admin email: "))
    ).toLowerCase();
    rl.close();

    const password =
      envPassword ||
      (await askHidden("Admin password (min 6 characters): "));

    return { name, email, password };
  } catch (error) {
    rl.close();
    throw error;
  }
};

const seedAdmin = async () => {
  try {
    const { name, email, password } = await getAdminInput();

    if (!name || !email || !password) {
      throw new Error(
        "Admin name, email, and password are required. Provide them interactively or via ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD."
      );
    }

    if (password.length < 6) {
      throw new Error("Admin password must be at least 6 characters long.");
    }

    await connectDB();

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      if (existingUser.role === "admin") {
        console.log(`Admin account already exists for ${email}. No changes made.`);
        return;
      }
      throw new Error(
        `A user with email ${email} already exists with role "${existingUser.role}".`
      );
    }

    // Explicitly documented trusted CLI provisioning process for the initial admin
    const admin = await User.create({
      name,
      email,
      password,
      role: "admin",
      isEmailVerified: true,
    });

    console.log(
      `Admin account created successfully via trusted CLI setup: ${admin.name} (${admin.email}, role: ${admin.role}, verified: ${admin.isEmailVerified})`
    );
  } catch (error) {
    console.error(`Admin seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

if (require.main === module) {
  seedAdmin();
}

module.exports = seedAdmin;
