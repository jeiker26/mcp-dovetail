import { normalizeProject } from "../normalizers/project.js";
import { normalizeInsight } from "../normalizers/insight.js";
import { normalizeHighlight } from "../normalizers/highlight.js";
import { normalizeTag } from "../normalizers/tag.js";
import type { DovetailProject, DovetailInsight, DovetailHighlight, DovetailTag } from "../dovetailClient/types.js";

describe("normalizeProject", () => {
  it("maps all fields correctly", () => {
    const raw: DovetailProject = {
      id: "proj-1",
      title: "User Research Q1",
      author: { id: "user-1", name: "Alice", email: "alice@example.com" },
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-02-01T00:00:00Z",
      folder_id: "folder-1",
      url: "https://dovetail.com/projects/proj-1",
    };

    const result = normalizeProject(raw);

    expect(result).toEqual({
      id: "proj-1",
      title: "User Research Q1",
      author: "Alice",
      folderId: "folder-1",
      createdAt: "2024-01-01T00:00:00Z",
      updatedAt: "2024-02-01T00:00:00Z",
      url: "https://dovetail.com/projects/proj-1",
    });
  });

  it("falls back to email when name is missing", () => {
    const raw: DovetailProject = {
      id: "proj-2",
      title: "Project B",
      author: { id: "user-2", email: "bob@example.com" },
      created_at: "2024-01-01T00:00:00Z",
    };
    const result = normalizeProject(raw);
    expect(result.author).toBe("bob@example.com");
  });

  it("builds default URL when none provided", () => {
    const raw: DovetailProject = {
      id: "proj-3",
      title: "Project C",
      created_at: "2024-01-01T00:00:00Z",
    };
    const result = normalizeProject(raw);
    expect(result.url).toBe("https://dovetail.com/projects/proj-3");
  });
});

describe("normalizeInsight", () => {
  it("maps tags to title strings", () => {
    const raw: DovetailInsight = {
      id: "ins-1",
      title: "Users prefer dark mode",
      content: "Across interviews, 80% preferred dark mode.",
      project_id: "proj-1",
      tags: [
        { id: "tag-1", title: "UX", created_at: "2024-01-01T00:00:00Z" },
        { id: "tag-2", title: "Preferences", created_at: "2024-01-01T00:00:00Z" },
      ],
      created_at: "2024-03-01T00:00:00Z",
    };

    const result = normalizeInsight(raw);

    expect(result.tags).toEqual(["UX", "Preferences"]);
    expect(result.projectId).toBe("proj-1");
    expect(result.url).toBe("https://dovetail.com/insights/ins-1");
  });
});

describe("normalizeHighlight", () => {
  it("maps fields correctly", () => {
    const raw: DovetailHighlight = {
      id: "hl-1",
      content: "I really love the onboarding flow",
      note_id: "note-1",
      project_id: "proj-1",
      tags: [],
      created_at: "2024-03-01T00:00:00Z",
    };

    const result = normalizeHighlight(raw);

    expect(result.id).toBe("hl-1");
    expect(result.noteId).toBe("note-1");
    expect(result.tags).toEqual([]);
  });
});

describe("normalizeTag", () => {
  it("defaults highlightCount to 0 when missing", () => {
    const raw: DovetailTag = {
      id: "tag-1",
      title: "Usability",
      created_at: "2024-01-01T00:00:00Z",
    };
    const result = normalizeTag(raw);
    expect(result.highlightCount).toBe(0);
  });
});
