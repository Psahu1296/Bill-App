import mongoose from "mongoose";
import { User } from "../models";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toApi(doc: any) {
  if (!doc) return null;
  return {
    _id: String(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone ?? "",
    password: doc.password,
    role: doc.role,
    passwordChangedAt: (doc.passwordChangedAt as Date | null) ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function findByEmail(email: string) {
  const doc = await User.findOne({ email }).lean();
  return toApi(doc);
}

/** null means no such user. A database error throws. */
export async function findById(id: string) {
  if (!mongoose.isValidObjectId(id)) return null;
  const doc = await User.findById(id).lean();
  return toApi(doc);
}

export async function findAll() {
  const docs = await User.find().select("-password").sort({ name: 1 }).lean();
  return docs.map(toApi);
}

export async function setPassword(id: string, password: string) {
  await User.updateOne({ _id: id }, { $set: { password, passwordChangedAt: new Date() } });
}

export async function remove(id: string) {
  await User.deleteOne({ _id: id });
}

export async function findByIdWithoutPassword(id: string) {
  try {
    const doc = await User.findById(id).select("-password").lean();
    return toApi(doc);
  } catch { return null; }
}

export async function create(data: {
  name: string; email: string; phone: string; password: string; role: string;
}) {
  const doc = await User.create(data);
  return toApi(doc.toObject())!;
}
