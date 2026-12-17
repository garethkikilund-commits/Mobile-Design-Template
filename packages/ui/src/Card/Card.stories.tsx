import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties, ReactNode } from "react";
import { Card, type CardBody, type CardState, type CardType } from "./Card";

// Placeholder images and icons. Swap for the real image and icon set once they are added to the library.
const Placeholder = ({ label }: { label?: string }) => (
  <svg viewBox="0 0 342 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="342" height="200" fill="#f2f2f2" />
    <rect x="151" y="75" width="40" height="40" rx="4" fill="#b2b2b2" />
    {label ? (
      <text x="171" y="150" textAnchor="middle" fontFamily="sans-serif" fontSize="14" fill="#808080">
        {label}
      </text>
    ) : null}
  </svg>
);
const iconProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", width: 24, height: 24 } as const;
const roundButton = (size: number, children: ReactNode) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: size,
      height: size,
      borderRadius: "var(--size-full)",
      color: "var(--color-icon-neutral-primary)",
    }}
  >
    {children}
  </span>
);
const MoreButton = () =>
  roundButton(
    32,
    <svg {...iconProps} width={20} height={20} fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
    </svg>
  );
const ArrowButton = () =>
  roundButton(
    40,
    <svg {...iconProps}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
const Stars = ({ filled = 4 }: { filled?: number }) => (
  <div style={{ display: "flex", gap: "var(--size-3xs)" }} role="img" aria-label={`${filled} out of 5`}>
    {[0, 1, 2, 3, 4].map((i) => (
      <svg key={i} {...iconProps} fill={i < filled ? "currentColor" : "none"} aria-hidden="true">
        <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
      </svg>
    ))}
  </div>
);
const slides = [1, 2, 3, 4].map((n) => <Placeholder key={n} label={`Image ${n}`} />);

const cardTypes: CardType[] = ["boxed", "unboxed", "inside"];
const bodies: CardBody[] = ["bottom", "top"];
const states: CardState[] = ["default", "hover", "pressing", "active", "loading"];

const meta = {
  title: "Components/Card",
  component: Card,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Mirrors the Figma **Card / Media Card** component set. The four Figma properties are the controls below: **Card type** (`cardType`), **State** (`state`), **Body** (`body`) and **Slider** (`slider`). " +
          "`state` forces a look so you can see it here; with `interactive` set, Hover and Pressing also happen when you point at or press the card. " +
          "Styling comes from the `--card-*` component tokens. Details Figma does not show (for example Hover on Unboxed, or Pressing on Inside) follow the boxed card.",
      },
    },
  },
  args: {
    cardType: "boxed",
    state: "default",
    body: "bottom",
    slider: false,
    interactive: true,
    title: "Card Header",
    description: "Subheader",
    media: <Placeholder />,
    slides,
    action: <MoreButton />,
    footer: <Stars />,
    trailing: <ArrowButton />,
  },
  argTypes: {
    cardType: { name: "Card type", control: "inline-radio", options: cardTypes, table: { category: "Figma properties" } },
    state: { name: "State", control: "select", options: states, table: { category: "Figma properties" } },
    body: { name: "Body", control: "inline-radio", options: bodies, table: { category: "Figma properties" } },
    slider: { name: "Slider", control: "boolean", table: { category: "Figma properties" } },
    interactive: { control: "boolean" },
    media: { control: false },
    slides: { control: false },
    action: { control: false },
    footer: { control: false },
    trailing: { control: false },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Use the controls to try every combination of the Figma properties. */
export const Playground: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 342 }}>
        <Story />
      </div>
    ),
  ],
};

const label: CSSProperties = { font: "12px/16px ui-monospace, SFMono-Regular, Menlo, monospace", color: "var(--color-text-neutral-secondary)", margin: "0 0 8px" };
const gridStyle: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, 342px)", gap: 32, alignItems: "start" };

const Grid = ({ children }: { children: ReactNode }) => <div style={gridStyle}>{children}</div>;
const Cell = ({ name, children }: { name: string; children: ReactNode }) => (
  <div>
    <p style={label}>{name}</p>
    {children}
  </div>
);

export const CardTypes: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Grid>
      {cardTypes.map((cardType) => (
        <Cell key={cardType} name={`cardType="${cardType}"`}>
          <Card {...args} cardType={cardType} />
        </Cell>
      ))}
    </Grid>
  ),
};

export const States: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Grid>
      {states.map((state) => (
        <Cell key={state} name={`state="${state}"`}>
          <Card {...args} state={state} />
        </Cell>
      ))}
    </Grid>
  ),
};

export const BodyPosition: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Grid>
      {cardTypes.flatMap((cardType) =>
        bodies.map((body) => (
          <Cell key={`${cardType}-${body}`} name={`cardType="${cardType}" body="${body}"`}>
            <Card {...args} cardType={cardType} body={body} />
          </Cell>
        ))
      )}
    </Grid>
  ),
};

export const Slider: Story = {
  parameters: { layout: "padded" },
  args: { slider: true },
  render: (args) => (
    <Grid>
      {cardTypes.map((cardType) => (
        <Cell key={cardType} name={`cardType="${cardType}" slider`}>
          <Card {...args} cardType={cardType} />
        </Cell>
      ))}
    </Grid>
  ),
};

/** Every Figma variant in one place: card type by state, for each body position and slider setting. */
export const AllVariants: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <div style={{ display: "grid", gap: 48 }}>
      {[false, true].flatMap((slider) =>
        bodies.map((body) => (
          <section key={`${slider}-${body}`}>
            <h3 style={{ ...label, fontWeight: 700, fontSize: 14, color: "var(--color-text-neutral-primary)" }}>
              slider={String(slider)} body="{body}"
            </h3>
            <Grid>
              {cardTypes.flatMap((cardType) =>
                states.map((state) => (
                  <Cell key={`${cardType}-${state}`} name={`${cardType} / ${state}`}>
                    <Card {...args} slider={slider} body={body} cardType={cardType} state={state} />
                  </Cell>
                ))
              )}
            </Grid>
          </section>
        ))
      )}
    </div>
  ),
};
