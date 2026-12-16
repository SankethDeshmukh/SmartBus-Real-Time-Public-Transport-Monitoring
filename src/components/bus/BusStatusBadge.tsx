import { Badge } from "@/components/ui/badge";
import type { BusOnlineStatus } from "@/types/transport";

interface BusStatusBadgeProps {
  status: BusOnlineStatus;
}

export function BusStatusBadge({ status }: BusStatusBadgeProps) {
  switch (status) {
    case "online":
      return (
        <Badge variant="success" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Online
        </Badge>
      );
    case "offline":
      return (
        <Badge variant="destructive" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          Offline
        </Badge>
      );
    case "invalid_gps":
      return (
        <Badge variant="warning" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          No GPS Fix
        </Badge>
      );
    case "unregistered":
    default:
      return (
        <Badge variant="neutral" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
          Not Active in DB
        </Badge>
      );
  }
}
