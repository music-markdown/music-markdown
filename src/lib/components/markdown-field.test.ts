import { flushSync, mount, unmount } from "svelte";
import MarkdownField from "./markdown-field.svelte";

it("draws exactly the text that's in the textarea", () => {
  const value = [
    "---",
    "youTubeId: abc",
    "---",
    "# Song",
    "",
    "c1:  G   Gmja7 | (riff)",
    "l1:  When  you're\tdown  ",
    "",
    "Some prose",
  ].join("\n");
  const field = mount(MarkdownField, {
    target: document.body,
    props: { value },
  });
  flushSync();
  const drawn = document.querySelector("[aria-hidden=true] > div")!;
  const lines = [...drawn.children].map((line) => line.textContent);
  expect(lines).toEqual(value.split("\n"));
  unmount(field);
});
