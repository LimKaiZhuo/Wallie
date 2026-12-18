import { env } from "cloudflare:workers";
import { handle } from "../../../db/api";
export const dynamic = "force-dynamic";
export function GET(req: Request) {
  return handle(req, env.DB);
}
export function POST(req: Request) {
  return handle(req, env.DB);
}
