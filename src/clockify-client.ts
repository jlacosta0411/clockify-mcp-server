const BASE_URL = "https://api.clockify.me/api/v1";

export interface Workspace {
  id: string;
  name: string;
}

export interface Project {
  id: string;
  name: string;
  clientName: string;
  color: string;
  archived: boolean;
}

export interface TimeInterval {
  start: string;
  end: string | null;
  duration: string | null;
}

export interface TimeEntry {
  id: string;
  description: string;
  projectId: string | null;
  timeInterval: TimeInterval;
  billable: boolean;
  taskId: string | null;
  tagIds: string[];
}

export interface Task {
  id: string;
  name: string;
  projectId: string;
  status: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  activeWorkspace: string;
  defaultWorkspace: string;
}

export interface CreateTimeEntryParams {
  workspaceId: string;
  projectId?: string;
  description?: string;
  start: string;
  end?: string;
  billable?: boolean;
  taskId?: string;
  tagIds?: string[];
}

export class ClockifyClient {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${BASE_URL}${path}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        "X-Api-Key": this.apiKey,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Clockify API error ${response.status}: ${body}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  async getCurrentUser(): Promise<User> {
    return this.request<User>("/user");
  }

  async getWorkspaces(): Promise<Workspace[]> {
    return this.request<Workspace[]>("/workspaces");
  }

  async getProjects(workspaceId: string): Promise<Project[]> {
    return this.request<Project[]>(
      `/workspaces/${workspaceId}/projects?archived=false&page-size=500`
    );
  }

  async getTimeEntries(
    workspaceId: string,
    userId: string,
    options?: { start?: string; end?: string; pageSize?: number }
  ): Promise<TimeEntry[]> {
    const params = new URLSearchParams();
    if (options?.start) params.set("start", options.start);
    if (options?.end) params.set("end", options.end);
    params.set("page-size", String(options?.pageSize ?? 50));

    return this.request<TimeEntry[]>(
      `/workspaces/${workspaceId}/user/${userId}/time-entries?${params.toString()}`
    );
  }

  async addTimeEntry(params: CreateTimeEntryParams): Promise<TimeEntry> {
    const body: Record<string, unknown> = {
      start: params.start,
      description: params.description ?? "",
      billable: params.billable ?? false,
    };
    if (params.projectId) body.projectId = params.projectId;
    if (params.end) body.end = params.end;
    if (params.taskId) body.taskId = params.taskId;
    if (params.tagIds?.length) body.tagIds = params.tagIds;

    return this.request<TimeEntry>(
      `/workspaces/${params.workspaceId}/time-entries`,
      { method: "POST", body: JSON.stringify(body) }
    );
  }

  async getTasks(workspaceId: string, projectId: string): Promise<Task[]> {
    return this.request<Task[]>(
      `/workspaces/${workspaceId}/projects/${projectId}/tasks?is-active=true&page-size=500`
    );
  }

  async deleteTimeEntry(workspaceId: string, timeEntryId: string): Promise<void> {
    await this.request<void>(
      `/workspaces/${workspaceId}/time-entries/${timeEntryId}`,
      { method: "DELETE" }
    );
  }
}
