export interface ServerStatus {
  id: string;
  name: string;
  url: string;
  status: 'online' | 'offline';
  lastChecked?: string;
  statusDetails?: string;
}

export interface ServerSettings {
  gptServerUrl: string; // This will be the OpenAI Status API URL
  difyServerUrl: string;
  ttsServerUrl: string;
}

export interface OpenAIStatusResponse {
  page: {
    id: string;
    name: string;
    url: string;
    updated_at: string;
  };
  status: {
    description: string;
    indicator: 'none' | 'minor' | 'major' | 'critical';
  };
  components: Array<{
    id: string;
    name: string;
    status: 'operational' | 'degraded_performance' | 'partial_outage' | 'major_outage';
    created_at: string;
    updated_at: string;
    position: number;
    page_id: string;
  }>;
}

export interface SystemStatus {
  type: 'normal' | 'warning' | 'critical_external' | 'critical_internal';
  message: string;
  icon: '●' | '▲' | '×';
  color: 'green' | 'yellow' | 'red';
}