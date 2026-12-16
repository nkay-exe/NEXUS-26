import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ROLES } from "@/modules/identity";

const userRowSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  display_name: z.string(),
  roles: z.array(z.enum(ROLES)),
  created_at: z.string(),
});
export type UserRow = z.infer<typeof userRowSchema>;

export async function listUsers(options: { limit?: number; offset?: number } = {}): Promise<UserRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_users", {
    p_limit: options.limit ?? 50,
    p_offset: options.offset ?? 0,
  });
  if (error) throw new Error(`Could not load users: ${error.message}`);
  return z.array(userRowSchema).parse(data);
}
