import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ClockifyClient } from "./clockify-client.js";

const apiKey = process.env.CLOCKIFY_API_KEY;
if (!apiKey) {
  console.error("Error: CLOCKIFY_API_KEY environment variable is required.");
  process.exit(1);
}

const client = new ClockifyClient(apiKey);

const server = new McpServer({
  name: "clockify",
  version: "1.0.0",
});

// ── Tool: get_current_user ──────────────────────────────────────────────────
server.tool(
  "get_current_user",
  "Get the currently authenticated Clockify user (includes userId and default workspace)",
  {},
  async () => {
    const user = await client.getCurrentUser();
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(user, null, 2),
        },
      ],
    };
  }
);

// ── Tool: get_workspaces ────────────────────────────────────────────────────
server.tool(
  "get_workspaces",
  "List all workspaces the user has access to",
  {},
  async () => {
    const workspaces = await client.getWorkspaces();
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(workspaces, null, 2),
        },
      ],
    };
  }
);

// ── Tool: get_projects ──────────────────────────────────────────────────────
server.tool(
  "get_projects",
  "List all active projects in a workspace",
  {
    workspaceId: z.string().describe("The workspace ID"),
  },
  async ({ workspaceId }) => {
    const projects = await client.getProjects(workspaceId);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(projects, null, 2),
        },
      ],
    };
  }
);

// ── Tool: get_tasks ───────────────────────────────────────────────────────
server.tool(
  "get_tasks",
  "List all active tasks (activities) for a project in a workspace",
  {
    workspaceId: z.string().describe("The workspace ID"),
    projectId: z.string().describe("The project ID"),
  },
  async ({ workspaceId, projectId }) => {
    const tasks = await client.getTasks(workspaceId, projectId);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(tasks, null, 2),
        },
      ],
    };
  }
);

// ── Tool: get_time_entries ──────────────────────────────────────────────────
server.tool(
  "get_time_entries",
  "Get time entries for the current user in a workspace. Optionally filter by date range (ISO 8601).",
  {
    workspaceId: z.string().describe("The workspace ID"),
    userId: z.string().describe("The user ID (get it from get_current_user)"),
    start: z
      .string()
      .optional()
      .describe("Start date filter in ISO 8601 format, e.g. 2025-03-01T00:00:00Z"),
    end: z
      .string()
      .optional()
      .describe("End date filter in ISO 8601 format, e.g. 2025-03-31T23:59:59Z"),
  },
  async ({ workspaceId, userId, start, end }) => {
    const entries = await client.getTimeEntries(workspaceId, userId, {
      start,
      end,
    });
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(entries, null, 2),
        },
      ],
    };
  }
);

// ── Tool: add_time_entry ────────────────────────────────────────────────────
server.tool(
  "add_time_entry",
  "Add a new time entry to a workspace timesheet",
  {
    workspaceId: z.string().describe("The workspace ID"),
    start: z
      .string()
      .describe("Start time in ISO 8601 format, e.g. 2025-03-28T09:00:00Z"),
    end: z
      .string()
      .optional()
      .describe("End time in ISO 8601 format. Omit to start a running timer."),
    description: z
      .string()
      .optional()
      .describe("Description of the work performed"),
    projectId: z.string().optional().describe("Project ID to assign the entry to"),
    billable: z.boolean().optional().describe("Whether the entry is billable (default false)"),
    taskId: z.string().optional().describe("Task ID within the project"),
    tagIds: z
      .array(z.string())
      .optional()
      .describe("Array of tag IDs to attach"),
  },
  async ({ workspaceId, start, end, description, projectId, billable, taskId, tagIds }) => {
    const entry = await client.addTimeEntry({
      workspaceId,
      start,
      end,
      description,
      projectId,
      billable,
      taskId,
      tagIds,
    });
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(entry, null, 2),
        },
      ],
    };
  }
);

// ── Tool: delete_time_entry ─────────────────────────────────────────────────
server.tool(
  "delete_time_entry",
  "Delete a time entry from a workspace timesheet",
  {
    workspaceId: z.string().describe("The workspace ID"),
    timeEntryId: z.string().describe("The ID of the time entry to delete"),
  },
  async ({ workspaceId, timeEntryId }) => {
    await client.deleteTimeEntry(workspaceId, timeEntryId);
    return {
      content: [
        {
          type: "text" as const,
          text: `Time entry ${timeEntryId} deleted successfully.`,
        },
      ],
    };
  }
);

// ── Start server ────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Clockify MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
