export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  description: string;
  language: string;
  stars: number;
  status: "synchronized" | "pending_sync";
}

export interface NetlifyDeploy {
  id: string;
  site: string;
  branch: string;
  status: "Ready" | "Building" | "Failed";
  duration: string;
  time: string;
}

export interface DbStatus {
  status: string;
  provider: string;
  latency: string;
  tablesCount: number;
  recordsCount: number;
  records: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    created_at: string;
  }>;
}

export interface DbQueryResult {
  success: boolean;
  headers?: string[];
  rows?: any[];
  message: string;
  error?: string;
}
