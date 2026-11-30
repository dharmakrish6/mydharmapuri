import { Children, useState, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { columnsFor } from '@/lib/layout';
import { space } from '@/theme';

/**
 * Responsive grid: fits as many columns of at least `minItemWidth` as its own width allows (up to `maxColumns`,
 * or only the counts in `allowed`), so it adapts to phones, tablets, landscape, split-screen and desktop alike.
 * Until it has measured itself (e.g. in pre-rendered HTML) it shows `initialColumns`.
 */
export function Grid({ children, minItemWidth, gap = space.md, rowGap, maxColumns, allowed, initialColumns = 1, style }: {
  children: ReactNode;
  minItemWidth: number;
  gap?: number;
  rowGap?: number;
  maxColumns?: number;
  allowed?: number[];
  initialColumns?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = useState(0);
  const cols = width ? columnsFor(width, minItemWidth, gap, { max: maxColumns, allowed }) : initialColumns;
  const itemWidth = width ? (width - gap * (cols - 1)) / cols : undefined;
  return (
    <View
      style={[{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: rowGap ?? gap }, style]}
      onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
    >
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={itemWidth ? { width: itemWidth } : fallbackWidth(cols, gap)}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Column width before measuring: CSS calc() on the web (pre-rendered HTML), a plain share elsewhere. */
function fallbackWidth(cols: number, gap: number): ViewStyle {
  if (cols === 1) return { width: '100%' };
  if (Platform.OS === 'web') return { width: `calc(${100 / cols}% - ${(gap * (cols - 1)) / cols}px)` as unknown as number };
  return { width: `${Math.floor(100 / cols) - 2}%` as `${number}%` };
}
