import { MongoClient } from "mongodb";
import "dotenv/config";

const uri = process.env.MONGODB_URI || process.env.DATABASE_URL || "mongodb://127.0.0.1:27017/codevector";
const dbName = process.env.MONGODB_DB || process.env.DB_NAME || "codevector";

const client = new MongoClient(uri, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5_000,
});

let dbInstance = null;

export async function connectToDatabase() {
  if (!dbInstance) {
    await client.connect();
    dbInstance = client.db(dbName);
    await dbInstance.collection("products").createIndex({ createdAt: -1, id: -1 });
    await dbInstance.collection("products").createIndex({ category: 1, createdAt: -1, id: -1 });
  }

  return dbInstance;
}

export const connectDb = connectToDatabase;

export async function closeDatabase() {
  if (client.topology?.isConnected()) {
    await client.close();
  }
  dbInstance = null;
}

export default client;
