export type Signal = {
  to: string;
  from: string;
  kind: "join" | "offer" | "answer" | "ice";
  data?: unknown;
};

// Free public STUN servers. For viewers behind strict mobile/NAT networks you may add a TURN server (see README).
export function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const url = process.env.NEXT_PUBLIC_TURN_URL;
  if (url) {
    servers.push({
      urls: url.split(",").map((u) => u.trim()),
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }
  return servers;
}

export async function flushIce(pc: RTCPeerConnection, list: RTCIceCandidateInit[] | undefined) {
  for (const c of list ?? []) {
    try {
      await pc.addIceCandidate(c);
    } catch {}
  }
}
