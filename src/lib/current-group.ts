import "server-only";
import { cookies } from "next/headers";
import { myGroups } from "./data";

/** The group someone last looked at, for links that start outside a group. */
export async function currentGroup() {
  const groups = await myGroups();
  const last = (await cookies()).get("group")?.value;
  return groups.find((g) => g.id === last) ?? groups[0];
}
