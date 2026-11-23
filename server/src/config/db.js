import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    console.log('No MONGO_URI provided. Running in demo mode with in-memory mock data.');
    return false;
  }

  try {
    await mongoose.connect(uri);
    console.log('MongoDB connected successfully.');
    return true;
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    throw error;
  }
}
