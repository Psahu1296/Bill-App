import { JwtPayload } from "jsonwebtoken";
import * as userRepo from "../repositories/userRepo";
import { CustomRequest as Request } from "../types";

export interface Actor { name: string; isAdmin: boolean }

/** Who is making this request. Use after isVerifiedUser. The role comes from the database. */
export async function actorOf(req: Request): Promise<Actor> {
  const user = await userRepo.findById((req.user as JwtPayload)._id);
  return { name: user?.name ?? "", isAdmin: user?.role === "Admin" };
}
