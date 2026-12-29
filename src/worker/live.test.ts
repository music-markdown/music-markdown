// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterPush, type LiveEnv, type Push, receiveWebhook } from "./live.js";

function push(...commits: Partial<Push["commits"][number]>[]): Push {
  return {
    ref: "refs/heads/main",
    after: "newest",
    deleted: false,
    commits: commits.map((commit) => ({
      added: [],
      modified: [],
      removed: [],
      ...commit,
    })),
    repository: { full_name: "O/r", default_branch: "main", private: false },
  };
}

function pathsAfter(...pushes: Push[]) {
  const latest = pushes.reduce<ReturnType<typeof afterPush> | undefined>(
    (before, push, time) => afterPush(before, push, time),
    undefined,
  );
  return latest?.added.map(({ path }) => path);
}

describe("recently added songs", () => {
  it("are newest first, without other files", () => {
    expect(
      pathsAfter(
        push({ added: ["a.md"] }, { added: ["b.md", "cover.png"] }),
        push({ added: ["Folk/c.md"] }),
      ),
    ).toEqual(["Folk/c.md", "b.md", "a.md"]);
  });

  it("leave out songs that were deleted or moved since", () => {
    expect(
      pathsAfter(
        push({ added: ["a.md", "b.md"] }),
        push({ removed: ["a.md"] }, { removed: ["b.md"], added: ["c.md"] }),
      ),
    ).toEqual(["c.md"]);
  });

  it("list a song once when it's added again", () => {
    expect(
      pathsAfter(
        push({ added: ["a.md"] }),
        push({ removed: ["a.md"] }),
        push({ added: ["b.md"] }, { added: ["a.md"] }),
      ),
    ).toEqual(["a.md", "b.md"]);
  });
});

it("edited songs are listed once, with their latest edit", () => {
  const before = afterPush(undefined, push({ modified: ["a.md", "b.md"] }), 1);
  const edits = push({ modified: ["b.md"] }, { modified: ["b.md", "x.png"] });
  expect(afterPush(before, edits, 2).edited).toEqual([
    { path: "b.md", at: 2 },
    { path: "a.md", at: 1 },
  ]);
});

describe("GitHub's notifications", () => {
  const relayed = vi.fn();
  const env = {
    GITHUB_WEBHOOK_SECRET: "webhook secret",
    RELAY: {
      getByName: (repo: string) => ({ fetch: () => relayed(repo) }),
    },
  } as unknown as LiveEnv;

  beforeEach(() => relayed.mockReset());

  function notify(event: Push, secret = "webhook secret") {
    const body = JSON.stringify(event);
    const digest = createHmac("sha256", secret).update(body).digest("hex");
    return receiveWebhook(
      new Request("https://musicmd.app/live", {
        method: "POST",
        headers: {
          "X-GitHub-Event": "push",
          "X-Hub-Signature-256": `sha256=${digest}`,
        },
        body,
      }),
      env,
    );
  }

  it("reach the repository's relay, whatever capitals its name has", async () => {
    expect((await notify(push())).status).toEqual(204);
    expect(relayed).toHaveBeenCalledWith("o/r");
  });

  it("are refused unless GitHub signed them", async () => {
    expect((await notify(push(), "a guess")).status).toEqual(401);
    expect(relayed).not.toHaveBeenCalled();
  });

  it("are ignored for branches other than the default", async () => {
    await notify({ ...push(), ref: "refs/heads/draft" });
    expect(relayed).not.toHaveBeenCalled();
  });
});
