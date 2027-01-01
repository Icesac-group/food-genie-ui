import { http, unwrap } from "./http";

// Real backend routes (UsersController, JWT required; list/delete are admin).
export async function getProfile() { return unwrap(await http("/users/profile")); }
export async function updateProfile(data: any) { return unwrap(await http("/users/profile", { method: "PUT", body: JSON.stringify(data) })); }
export async function getUsers() { return unwrap(await http("/users")); }
export async function getUser(id: string) {
  if (id === "me" || id === "profile") return getProfile();
  throw new Error("Backend has no GET /users/:id; use getProfile() for the signed-in user.");
}
export async function deleteUser(id: string) { return unwrap(await http(`/users/${id}`, { method: "DELETE" })); }
