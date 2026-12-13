import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { pusher } from "@/lib/jadwal/realtime";
import { scheduleChannel } from "@/lib/jadwal/realtimeChannels";

// Otorisasi channel privat (setara routes/channels.php di Laravel): user hanya boleh mendengar channel miliknya.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || !pusher) return new Response("Forbidden", { status: 403 });

  const form = await req.formData();
  const socketId = String(form.get("socket_id") ?? "");
  const channel = String(form.get("channel_name") ?? "");
  if (!socketId || channel !== scheduleChannel(session.user.id)) return new Response("Forbidden", { status: 403 });

  return Response.json(pusher.authorizeChannel(socketId, channel));
}
