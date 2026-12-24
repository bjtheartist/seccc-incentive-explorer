// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LakefrontSlider } from "./LakefrontSlider";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const position = (container: HTMLElement) =>
  (container.firstElementChild as HTMLElement).style.getPropertyValue("--slide");

describe("LakefrontSlider", () => {
  it("moves the divider with the range input", () => {
    const { container } = render(<LakefrontSlider past={<a href="/map">Map</a>} today={<p>today</p>} />);
    fireEvent.input(screen.getByRole("slider"), { target: { value: "20" } });
    expect(position(container)).toBe("0.2");
  });

  it("uncovers a footer link that receives keyboard focus", () => {
    const { container } = render(<LakefrontSlider past={<a href="/map">Map</a>} today={<p>today</p>} />);
    const slider = screen.getByRole("slider") as HTMLInputElement;
    fireEvent.input(slider, { target: { value: "20" } });
    const link = screen.getByRole("link", { name: "Map" });
    vi.spyOn(link, "matches").mockImplementation((selector) => selector === ":focus-visible");
    fireEvent.focusIn(link);
    expect(position(container)).toBe("1");
    expect(slider.value).toBe("100");
  });
});
