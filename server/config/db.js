const dns = require("dns");
const mongoose = require("mongoose");

/**
 * On some Windows setups, Node.js's c-ares DNS resolver defaults to loopback
 * (127.0.0.1 / ::1), causing mongodb+srv:// SRV lookups to fail with ETIMEOUT.
 * If only loopback DNS servers are detected, fall back to reliable public DNS
 * resolvers so Atlas SRV resolution works without altering MONGO_URI.
 */
const ensureSrvDnsResolution = (mongoUri) => {
  if (!mongoUri.startsWith("mongodb+srv://")) {
    return;
  }

  const servers = dns.getServers();
  const onlyLoopback =
    servers.length === 0 ||
    servers.every((addr) => addr === "127.0.0.1" || addr === "::1");

  if (onlyLoopback) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }
};

/**
 * Connect to MongoDB Atlas using the MONGO_URI environment variable.
 * Throws an error if MONGO_URI is missing or connection fails so the
 * Express server does not start without a working database connection.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is not defined in environment variables.");
  }

  ensureSrvDnsResolution(mongoUri);

  const conn = await mongoose.connect(mongoUri);
  console.log(
    `MongoDB connected: ${conn.connection.host} (database: ${conn.connection.name})`
  );

  return conn;
};

module.exports = connectDB;
