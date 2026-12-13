import { apiRequest } from "@/api/client";

export interface AgentEvent {
  id: string;
  title: string;
  venue_name: string;
  venue_city: string;
  start_date: string;
  status: string;
}

export function getAgentEvents(token: string): Promise<AgentEvent[]> {
  return apiRequest<AgentEvent[]>("/tickets/agent/events", {}, token);
}
