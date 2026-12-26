import { fireEvent, renderHook } from "@testing-library/react";
import { useKeyboardShortcuts } from "./shortcuts";

function press(target: Element, init: KeyboardEventInit) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  fireEvent(target, event);
  return event;
}

describe("useKeyboardShortcuts", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("calls the handler for its key and prevents the default", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ "/": handler }));

    const event = press(document.body, { key: "/" });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves unbound keys alone", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ a: handler }));

    const event = press(document.body, { key: "b" });

    expect(handler).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it.each(["ctrlKey", "metaKey", "altKey"])(
    "ignores presses with %s held",
    (modifier) => {
      const handler = vi.fn();
      renderHook(() => useKeyboardShortcuts({ "0": handler }));

      const event = press(document.body, { key: "0", [modifier]: true });

      expect(handler).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    },
  );

  it("allows Shift, which is needed for ?", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ "?": handler }));

    press(document.body, { key: "?", shiftKey: true });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it.each(["input", "textarea", "select"])(
    "ignores presses while typing in a %s",
    (tagName) => {
      const handler = vi.fn();
      renderHook(() => useKeyboardShortcuts({ e: handler }));
      const field = document.createElement(tagName);
      document.body.appendChild(field);

      press(field, { key: "e" });

      expect(handler).not.toHaveBeenCalled();
    },
  );

  it("does nothing when disabled", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ e: handler }, false));

    press(document.body, { key: "e" });

    expect(handler).not.toHaveBeenCalled();
  });

  it("uses the latest handler after a re-render", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ handler }) => useKeyboardShortcuts({ e: handler }),
      { initialProps: { handler: first } },
    );

    rerender({ handler: second });
    press(document.body, { key: "e" });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("stops listening on unmount", () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useKeyboardShortcuts({ e: handler }));

    unmount();
    press(document.body, { key: "e" });

    expect(handler).not.toHaveBeenCalled();
  });
});
