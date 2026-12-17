import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "./Card";

const media = <img alt="" src="data:," />;

describe("Card", () => {
  it("renders the title and description", () => {
    render(<Card media={media} title="Card Header" description="This is a card description" />);
    expect(screen.getByText("Card Header")).toBeInTheDocument();
    expect(screen.getByText("This is a card description")).toBeInTheDocument();
  });

  it("defaults to a boxed card, body at the bottom, default state, slider off", () => {
    render(<Card media={media} title="Title" />);
    const card = screen.getByRole("article");
    expect(card).toHaveClass("boxed", "bottom");
    expect(card).toHaveAttribute("data-state", "default");
    expect(screen.queryByText(/\d+\/\d+/)).not.toBeInTheDocument();
  });

  it.each(["boxed", "unboxed", "inside"] as const)("applies the %s card type", (cardType) => {
    render(<Card media={media} title="Title" cardType={cardType} />);
    expect(screen.getByRole("article")).toHaveClass(cardType);
  });

  it("applies the body position", () => {
    render(<Card media={media} title="Title" body="top" />);
    expect(screen.getByRole("article")).toHaveClass("top");
  });

  it.each(["default", "hover", "pressing", "active"] as const)("shows the %s state", (state) => {
    render(<Card media={media} title="Title" state={state} />);
    expect(screen.getByRole("article")).toHaveAttribute("data-state", state);
  });

  it("renders the action, footer and trailing slots", () => {
    render(
      <Card media={media} title="Title" action={<button>More</button>} footer={<span>Rating</span>} trailing={<button>Go</button>} />
    );
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
    expect(screen.getByText("Rating")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
  });

  it("does not render the trailing slot on an inside card", () => {
    render(<Card media={media} title="Title" cardType="inside" trailing={<button>Go</button>} />);
    expect(screen.queryByRole("button", { name: "Go" })).not.toBeInTheDocument();
  });

  it("only adds the interactive look when asked", () => {
    const { rerender } = render(<Card media={media} title="Title" />);
    expect(screen.getByRole("article")).not.toHaveClass("interactive");
    rerender(<Card media={media} title="Title" interactive />);
    expect(screen.getByRole("article")).toHaveClass("interactive");
  });

  it("passes extra props to the root element", () => {
    render(<Card media={media} title="Title" data-testid="card" />);
    expect(screen.getByTestId("card")).toBeInTheDocument();
  });

  describe("slider", () => {
    const slides = [<img key="1" alt="" src="data:," />, <img key="2" alt="" src="data:," />, <img key="3" alt="" src="data:," />];

    it("shows a counter for the slides", () => {
      render(<Card media={media} title="Title" slider slides={slides} />);
      expect(screen.getByText("1/3")).toBeInTheDocument();
    });

    it("falls back to the media as a single slide", () => {
      render(<Card media={media} title="Title" slider />);
      expect(screen.getByText("1/1")).toBeInTheDocument();
    });

    it("updates the counter as the images are swiped", () => {
      const { container } = render(<Card media={media} title="Title" slider slides={slides} />);
      const scroller = container.querySelector(".scroller") as HTMLElement;
      Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 300 });
      Object.defineProperty(scroller, "scrollLeft", { configurable: true, value: 300 });
      fireEvent.scroll(scroller);
      expect(screen.getByText("2/3")).toBeInTheDocument();
    });
  });

  describe("loading", () => {
    it("shows placeholders instead of the content", () => {
      render(
        <Card media={media} title="Card Header" description="Hidden" state="loading" action={<button>More</button>} footer={<span>Rating</span>} />
      );
      const card = screen.getByRole("article");
      expect(card).toHaveAttribute("aria-busy", "true");
      expect(card).toHaveAttribute("data-state", "loading");
      expect(screen.getByText("Loading")).toBeInTheDocument();
      expect(screen.queryByText("Card Header")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "More" })).not.toBeInTheDocument();
      expect(screen.queryByText("Rating")).not.toBeInTheDocument();
    });

    it("is never interactive", () => {
      render(<Card media={media} title="Title" state="loading" interactive />);
      expect(screen.getByRole("article")).not.toHaveClass("interactive");
    });
  });
});
