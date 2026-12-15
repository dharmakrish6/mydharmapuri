import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Input } from '@/components/Form';
import { Chip, PressableScale } from '@/components/ui';
import { usePlaces } from '@/lib/places';
import { SERVICE_GROUPS, SERVICE_TYPES, SERVICE_TYPE_MAX, SERVICE_TYPE_MIN, normalizeServiceType, serviceTypesInUse } from '@/lib/services';
import { radius, space, useTheme } from '@/theme';

/** Pick an urban service category, or type a new one when it isn't listed. `value` is '' until chosen. */
export function ServiceTypePicker({ value, onChange }: { value: string; onChange: (type: string) => void }) {
  const { c } = useTheme();
  const { places } = usePlaces();
  const [q, setQ] = useState('');

  // Built-in groups, then the categories other users added (approved listings only).
  const groups = useMemo(() => {
    const added = serviceTypesInUse(places).filter((t) => !SERVICE_TYPES.includes(t)).sort((a, b) => a.localeCompare(b));
    return [
      ...SERVICE_GROUPS.map((g) => ({ title: g.title, types: Object.keys(g.types) })),
      ...(added.length ? [{ title: 'More services', types: added }] : []),
    ];
  }, [places]);
  const known = useMemo(() => groups.flatMap((g) => g.types), [groups]);

  const pick = (type: string) => {
    onChange(type);
    setQ('');
  };

  if (value) {
    return (
      <View style={[styles.chosen, { backgroundColor: c.card, borderColor: c.teal }]}>
        <Ionicons name="checkmark-circle" size={20} color={c.teal} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.chosenText, { color: c.ink }]}>{value}</Text>
          {!known.includes(value) && (
            <Text style={{ color: c.muted, fontSize: 12.5 }}>New category. It is added once your listing is approved.</Text>
          )}
        </View>
        <PressableScale onPress={() => onChange('')} haptic={false} accessibilityLabel="Change service category">
          <Text style={{ color: c.teal, fontWeight: '700' }}>Change</Text>
        </PressableScale>
      </View>
    );
  }

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = groups
    .map((g) => ({ ...g, types: g.types.filter((t) => words.every((w) => `${t} ${g.title}`.toLowerCase().includes(w))) }))
    .filter((g) => g.types.length);
  const typed = normalizeServiceType(q, known);
  const canAdd = typed.length >= SERVICE_TYPE_MIN && !known.includes(typed);

  return (
    <View style={{ gap: space.md }}>
      <Input
        value={q}
        onChangeText={setQ}
        maxLength={SERVICE_TYPE_MAX}
        placeholder="Search, or type your own category"
        accessibilityLabel="Search or type a service category"
      />
      {canAdd ? (
        <PressableScale onPress={() => pick(typed)} scaleTo={0.98} style={[styles.add, { borderColor: c.teal }]}>
          <Ionicons name="add-circle" size={20} color={c.teal} />
          <Text style={{ color: c.ink, flex: 1, fontWeight: '700' }}>Add “{typed}” as a new category</Text>
        </PressableScale>
      ) : !q.trim() && (
        <Text style={{ color: c.muted, fontSize: 12.5 }}>{"Can't find your category? Type its name above to add it."}</Text>
      )}
      {shown.map((g) => (
        <View key={g.title} style={{ gap: space.sm }}>
          <Text style={[styles.groupTitle, { color: c.muted }]}>{g.title}</Text>
          <View style={styles.wrap}>
            {g.types.map((t) => <Chip key={t} label={t} color="teal" onPress={() => pick(t)} />)}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  groupTitle: { fontSize: 12.5, fontWeight: '700' },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md },
  chosenText: { fontSize: 15, fontWeight: '700' },
  add: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: space.md },
});
