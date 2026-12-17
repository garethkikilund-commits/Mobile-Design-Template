import { forwardRef, useState, type HTMLAttributes, type ReactNode, type UIEvent } from "react";
import styles from "./Card.module.css";

/** Figma property "Card type". */
export type CardType = "boxed" | "unboxed" | "inside";
/** Figma property "Body": where the text sits. */
export type CardBody = "bottom" | "top";
/** Figma property "State". Hover and Pressing also happen on their own when `interactive` is set. */
export type CardState = "default" | "hover" | "pressing" | "active" | "loading";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Figma "Card type". Defaults to `boxed`. */
  cardType?: CardType;
  /** Figma "State". Forces that look, which is how Storybook shows each state. Defaults to `default`. */
  state?: CardState;
  /** Figma "Body": where the text sits. Defaults to `bottom`. */
  body?: CardBody;
  /** Figma "Slider" (On / Off): shows a swipeable set of images with a "1/24" counter. Defaults to `false`. */
  slider?: boolean;
  /** Adds the real Hover and Pressing looks and a pointer cursor. Wire up `onClick`, or put a link in `title`, for keyboard access. */
  interactive?: boolean;
  /** The image. Pass an `<img>` (or any element); it is stretched to fill the media area. */
  media: ReactNode;
  /** The images for the slider. Falls back to `media` as a single slide. */
  slides?: ReactNode[];
  /** Card header text. */
  title: ReactNode;
  /** Card description text. */
  description?: ReactNode;
  /** Extra content under the text, for example a rating. */
  footer?: ReactNode;
  /** Small round control over the top right of the image, for example a "more" button. */
  action?: ReactNode;
  /** Control at the end of the text area, for example an arrow button. Not shown on `inside` cards. */
  trailing?: ReactNode;
}

const cx = (...names: Array<string | false | undefined>) => names.filter(Boolean).join(" ");

export const Card = forwardRef<HTMLElement, CardProps>(function Card(
  {
    cardType = "boxed",
    state = "default",
    body = "bottom",
    slider = false,
    interactive = false,
    media,
    slides,
    title,
    description,
    footer,
    action,
    trailing,
    className,
    ...rest
  },
  ref
) {
  const [current, setCurrent] = useState(0);
  const loading = state === "loading";
  const items = slides && slides.length > 0 ? slides : [media];

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    if (el.clientWidth > 0) setCurrent(Math.round(el.scrollLeft / el.clientWidth));
  };

  const classes = cx(styles.card, styles[cardType], styles[body], interactive && !loading && styles.interactive, className);

  if (loading) {
    return (
      <article {...rest} ref={ref} className={classes} data-state="loading" aria-busy="true">
        <div className={styles.media}>
          <div className={cx(styles.shimmer, styles.mediaSkeleton)} aria-hidden="true" />
        </div>
        <div className={styles.body}>
          <div className={styles.content} aria-hidden="true">
            <div className={cx(styles.shimmer, styles.loader)} />
            <div className={cx(styles.shimmer, styles.loader, styles.loaderShort)} />
          </div>
          <span className={styles.visuallyHidden}>Loading</span>
        </div>
      </article>
    );
  }

  return (
    <article {...rest} ref={ref} className={classes} data-state={state}>
      <div className={styles.media}>
        {slider ? (
          <>
            <div className={styles.scroller} onScroll={handleScroll}>
              {items.map((item, i) => (
                <div className={styles.slide} key={i}>
                  {item}
                </div>
              ))}
            </div>
            <span className={styles.indicator} aria-label={`Image ${current + 1} of ${items.length}`}>
              {current + 1}/{items.length}
            </span>
          </>
        ) : (
          media
        )}
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
      <div className={styles.body}>
        <div className={styles.content}>
          <div className={styles.copy}>
            <p className={styles.title}>{title}</p>
            {description ? <p className={styles.description}>{description}</p> : null}
          </div>
          {footer}
        </div>
        {cardType !== "inside" && trailing ? <div className={styles.trailing}>{trailing}</div> : null}
      </div>
    </article>
  );
});
