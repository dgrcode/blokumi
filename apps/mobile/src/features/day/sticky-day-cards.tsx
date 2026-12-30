import type { ComponentProps, ReactNode } from 'react';
import type { ViewProps } from 'react-native';
import Animated, {
  scrollTo,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { cn } from '@/lib/utils';

export type DaySection = {
  title: ReactNode;
  body: ReactNode;
  bodyClassName?: string;
};

type StickyDaySection = DaySection & {
  key: string;
  before?: ReactNode;
  headingClassName?: string;
};
type HeadingLayout = { y: number; height: number };
type SectionLayouts = Partial<
  Record<
    string,
    {
      heading?: HeadingLayout;
      bodyBottom?: number;
      /** Where a section's `before` content starts, when it has some. */
      top?: number;
    }
  >
>;

const cardRadius = 24; // The same radius as rounded-3xl.

/** Animates sections to their new position when a card above changes height. Off by default. */
type SectionLayoutTransition = ComponentProps<typeof Animated.View>['layout'];

function scrollProgress(value: number) {
  'worklet';
  const progress = Math.min(1, Math.max(0, value));
  return progress * progress * (3 - 2 * progress);
}

function StickyCardHeading({
  section,
  nextKey,
  layouts,
  scrollY,
  layoutTransition,
}: {
  section: StickyDaySection;
  nextKey?: string;
  layouts: SharedValue<SectionLayouts>;
  scrollY: SharedValue<number>;
  layoutTransition?: SectionLayoutTransition;
}) {
  const { key, title } = section;
  const hasBefore = section.before != null;
  const position = useDerivedValue(() => {
    const bounds = layouts.get();
    const current = bounds[key]?.heading;
    const bodyBottom = bounds[key]?.bodyBottom;
    const nextTop = nextKey
      ? (bounds[nextKey]?.top ?? bounds[nextKey]?.heading?.y)
      : undefined;
    const offset = scrollY.get();
    if (!current || offset < current.y) {
      return {
        translateY: 0,
        pinned: false,
        opacity: 1,
        edgeOffset: cardRadius,
        maskOffset: 0,
      };
    }

    const edgeOffset =
      bodyBottom === undefined
        ? cardRadius
        : Math.min(
            cardRadius,
            Math.max(0, bodyBottom - offset - current.height)
          );
    const fadeStart =
      bodyBottom === undefined ? undefined : bodyBottom - current.height;
    const fadeEnd =
      nextTop !== undefined ? nextTop - current.height * 0.6 : undefined;
    const fade =
      fadeStart !== undefined && fadeEnd !== undefined
        ? scrollProgress(
            (offset - fadeStart) / Math.max(1, fadeEnd - fadeStart)
          )
        : 0;
    const bodyBehind =
      bodyBottom === undefined
        ? current.height
        : Math.min(current.height, Math.max(0, bodyBottom - offset));
    return {
      translateY: Math.max(0, Math.min(offset, nextTop ?? offset) - current.y),
      pinned: nextTop === undefined || offset < nextTop,
      opacity: 1 - fade,
      edgeOffset,
      maskOffset: bodyBehind - current.height,
    };
  });
  const positionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: position.get().translateY }],
  }));
  const maskStyle = useAnimatedStyle(() => {
    const { pinned, maskOffset } = position.get();
    return {
      opacity: pinned ? 1 : 0,
      transform: [{ translateY: maskOffset }],
    };
  });
  const titleStyle = useAnimatedStyle(() => ({
    opacity: position.get().opacity,
  }));
  const edgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: position.get().edgeOffset }],
  }));
  const titleProps = useAnimatedProps<ViewProps>(() => {
    const concealed = position.get().opacity === 0;
    return {
      pointerEvents: concealed ? 'none' : 'box-none',
      accessibilityElementsHidden: concealed,
      importantForAccessibility: concealed ? 'no-hide-descendants' : 'auto',
    };
  });

  return (
    <Animated.View
      className='z-10'
      pointerEvents='box-none'
      layout={layoutTransition}
      onLayout={event => {
        const { y, height } = event.nativeEvent.layout;
        layouts.modify(previous => {
          'worklet';
          return {
            ...previous,
            [key]: {
              ...previous[key],
              heading: { y, height },
              top: hasBefore ? previous[key]?.top : undefined,
            },
          };
        });
      }}
      style={positionStyle}
    >
      <Animated.View
        className='bg-background absolute inset-0'
        pointerEvents='none'
        style={maskStyle}
      />
      <Animated.View
        className={cn(
          'overflow-hidden rounded-t-3xl px-4 pt-4 pb-4',
          section.headingClassName
        )}
        animatedProps={titleProps}
        style={titleStyle}
      >
        <Animated.View
          className='bg-soft-cloud absolute inset-x-0 -top-6 bottom-0 rounded-b-3xl'
          pointerEvents='none'
          style={edgeStyle}
        />
        {title}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Content that opens a group of cards, such as the Meals header. It pins at
 * the top like a card title. It fades out while the title of its section moves
 * up over it.
 */
function StickyBefore({
  section,
  layouts,
  scrollY,
  layoutTransition,
}: {
  section: StickyDaySection;
  layouts: SharedValue<SectionLayouts>;
  scrollY: SharedValue<number>;
  layoutTransition?: SectionLayoutTransition;
}) {
  const { key } = section;
  const position = useDerivedValue(() => {
    const bounds = layouts.get()[key];
    const top = bounds?.top;
    const next = bounds?.heading?.y;
    const offset = scrollY.get();
    if (top === undefined || next === undefined || offset <= top) {
      return { translateY: 0, opacity: 1 };
    }
    return {
      translateY: Math.min(offset, next) - top,
      opacity: 1 - scrollProgress((offset - top) / Math.max(1, next - top)),
    };
  });
  const style = useAnimatedStyle(() => ({
    opacity: position.get().opacity,
    transform: [{ translateY: position.get().translateY }],
  }));
  const animatedProps = useAnimatedProps<ViewProps>(() => {
    const concealed = position.get().opacity === 0;
    return {
      pointerEvents: concealed ? 'none' : 'box-none',
      accessibilityElementsHidden: concealed,
      importantForAccessibility: concealed ? 'no-hide-descendants' : 'auto',
    };
  });

  return (
    <Animated.View
      animatedProps={animatedProps}
      style={style}
      layout={layoutTransition}
      onLayout={event => {
        const { y } = event.nativeEvent.layout;
        layouts.modify(previous => {
          'worklet';
          return { ...previous, [key]: { ...previous[key], top: y } };
        });
      }}
    >
      {section.before}
    </Animated.View>
  );
}

/**
 * The space below a revealed section, in points. The tab bar and the home
 * indicator cover this part of the list.
 */
const revealMargin = 140;

export function StickyDayCards({
  sections,
  allowFinalHeadingToPin = false,
  layoutTransition,
  revealKey,
}: {
  sections: readonly StickyDaySection[];
  allowFinalHeadingToPin?: boolean;
  layoutTransition?: SectionLayoutTransition;
  /**
   * A section to keep in view while it is set: the list scrolls when the
   * section appears or grows. It scrolls only down, and only as far as the
   * section's bottom needs.
   */
  revealKey?: string;
}) {
  const lastHeading = sections[sections.length - 1]?.key;
  const scrollY = useSharedValue(0);
  const viewportHeight = useSharedValue(0);
  const sectionLayouts = useSharedValue<SectionLayouts>({});
  const endY = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  useAnimatedReaction(
    () =>
      revealKey ? (sectionLayouts.get()[revealKey]?.bodyBottom ?? null) : null,
    bottom => {
      if (bottom === null || viewportHeight.get() === 0) return;
      const target = bottom + revealMargin - viewportHeight.get();
      if (target > scrollY.get()) scrollTo(scrollRef, 0, target, true);
    }
  );

  const onScroll = useAnimatedScrollHandler(event => {
    scrollY.set(Math.max(0, event.contentOffset.y));
  });
  const scrollRoom = useAnimatedStyle(() => {
    const end = endY.get();
    const lastTitle = lastHeading
      ? sectionLayouts.get()[lastHeading]?.heading
      : undefined;
    return {
      height:
        lastTitle && end > 0
          ? Math.max(0, viewportHeight.get() - (end - lastTitle.y))
          : 0,
    };
  });

  return (
    <Animated.ScrollView
      ref={scrollRef}
      className='flex-1'
      contentContainerClassName='px-4'
      showsVerticalScrollIndicator={false}
      onLayout={event => viewportHeight.set(event.nativeEvent.layout.height)}
      onScroll={onScroll}
      scrollEventThrottle={16}
    >
      {sections.flatMap((section, index) => [
        section.before ? (
          <StickyBefore
            key={`${section.key}-before`}
            section={section}
            layouts={sectionLayouts}
            scrollY={scrollY}
            layoutTransition={layoutTransition}
          />
        ) : null,
        <StickyCardHeading
          key={`${section.key}-title`}
          section={section}
          nextKey={sections[index + 1]?.key}
          layouts={sectionLayouts}
          scrollY={scrollY}
          layoutTransition={layoutTransition}
        />,
        <Animated.View
          key={`${section.key}-body`}
          className='mb-3'
          layout={layoutTransition}
          onLayout={event => {
            const { y, height } = event.nativeEvent.layout;
            const key = section.key;
            sectionLayouts.modify(previous => {
              'worklet';
              return {
                ...previous,
                [key]: { ...previous[key], bodyBottom: y + height },
              };
            });
          }}
        >
          <Animated.View
            className={cn(
              'bg-soft-cloud rounded-b-3xl px-4 pb-4',
              'gap-4',
              section.bodyClassName
            )}
            layout={layoutTransition}
          >
            {section.body}
          </Animated.View>
        </Animated.View>,
      ])}

      <Animated.View className='pb-safe-offset-22' layout={layoutTransition} />
      {allowFinalHeadingToPin ? (
        <Animated.View
          pointerEvents='none'
          onLayout={event => endY.set(event.nativeEvent.layout.y)}
          style={scrollRoom}
        />
      ) : null}
    </Animated.ScrollView>
  );
}
