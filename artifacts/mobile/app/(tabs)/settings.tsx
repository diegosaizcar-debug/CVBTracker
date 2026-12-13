import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGetCompetition } from "@workspace/api-client-react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  paletteOptions,
  type ColorTokens,
  type PaletteId,
} from "@/constants/colors";
import { useThemePreference } from "@/contexts/ThemeContext";
import { useColors } from "@/hooks/useColors";

type AppNotification = { id: string; kind: "result" | "schedule" | "standings"; title: string; message: string; createdAt: string };
const NOTIFICATIONS_KEY = "cvbtracker.notifications.v1";
const BASELINE_KEY = "cvbtracker.notification-baseline.v1";
const HOUR_MS = 60 * 60 * 1000;

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { paletteId, isReady, storageError, selectPalette } =
    useThemePreference();
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsReady, setNotificationsReady] = useState(false);
  const { data: competition } = useGetCompetition({ refresh: false }, {
    query: { refetchInterval: HOUR_MS, refetchIntervalInBackground: false, refetchOnReconnect: true, refetchOnWindowFocus: true },
  });

  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      try {
        const values = await Promise.all([AsyncStorage.getItem(NOTIFICATIONS_KEY), AsyncStorage.getItem(BASELINE_KEY)]);
        let current: AppNotification[] = values[0] ? JSON.parse(values[0]) : [];
        if (competition && !competition.stale) {
          const next = {
            matches: competition.groups.flatMap((group) => group.matches.map((m) => ({
              id: m.id, group: group.name, homeTeam: m.homeTeam, awayTeam: m.awayTeam,
              status: m.status, score: m.score, date: m.date, time: m.time, changeNotice: m.changeNotice,
            }))),
            standings: competition.groups.flatMap((group) => group.standings.map((row) => ({
              group: group.name, team: row.team, position: row.position,
            }))),
          };
          if (values[1]) {
            const previous = JSON.parse(values[1]) as typeof next;
            const oldMatches = new Map(previous.matches.map((m) => [m.id, m]));
            const oldPositions = new Map(previous.standings.map((r) => [r.group + "::" + r.team, r.position]));
            const created: AppNotification[] = [];
            for (const m of next.matches) {
              const oldMatch = oldMatches.get(m.id);
              if (!oldMatch) continue;
              if (m.status === "finished" && (oldMatch.status !== "finished" || oldMatch.score !== m.score)) {
                created.push({ id: "result:" + m.id + ":" + (m.score || "final"), kind: "result", title: "Nuevo resultado", message: m.homeTeam + " " + (m.score || "") + " " + m.awayTeam + " · " + m.group, createdAt: competition.updatedAt });
              } else if (oldMatch.date !== m.date || oldMatch.time !== m.time || oldMatch.status !== m.status || oldMatch.changeNotice !== m.changeNotice) {
                created.push({ id: "schedule:" + m.id + ":" + [m.date, m.time, m.status].join(":"), kind: "schedule", title: m.status === "postponed" ? "Partido aplazado" : "Cambio en un partido", message: m.homeTeam + " – " + m.awayTeam + (m.date ? " · " + m.date : "") + (m.time ? " · " + m.time : "") + " · " + m.group, createdAt: competition.updatedAt });
              }
            }
            for (const row of next.standings) {
              const oldPosition = oldPositions.get(row.group + "::" + row.team);
              if (oldPosition !== undefined && oldPosition !== row.position) {
                created.push({ id: "standing:" + row.group + ":" + row.team + ":" + row.position, kind: "standings", title: "Cambio en la clasificación", message: row.team + " pasa del puesto " + oldPosition + " al " + row.position + " · " + row.group, createdAt: competition.updatedAt });
              }
            }
            const known = new Set(current.map((item) => item.id));
            current = [...created.filter((item) => !known.has(item.id)), ...current].slice(0, 40);
            await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(current));
          }
          await AsyncStorage.setItem(BASELINE_KEY, JSON.stringify(next));
        }
        if (!cancelled) setNotifications(current);
      } catch (error) {
        console.warn("No se pudo actualizar el centro de avisos.", error);
      } finally {
        if (!cancelled) setNotificationsReady(true);
      }
    };
    void sync();
    return () => { cancelled = true; };
  }, [competition]);

  const clearNotifications = async () => {
    setNotifications([]);
    try { await AsyncStorage.setItem(NOTIFICATIONS_KEY, "[]"); }
    catch (error) { console.warn("No se pudieron borrar los avisos.", error); }
  };
  const selectedPalette = paletteOptions.find(
    (option) => option.id === paletteId,
  );

  const choosePalette = async (nextPalette: PaletteId) => {
    setSelectionError(null);
    try {
      await selectPalette(nextPalette);
    } catch (error) {
      console.error("No se pudo guardar la paleta elegida.", error);
      setSelectionError(
        "No se pudo guardar el cambio. Comprueba el almacenamiento del dispositivo e inténtalo otra vez.",
      );
    }
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop:
            Platform.OS === "web" ? Math.max(insets.top, 22) : insets.top + 8,
        },
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Platform.OS === "web" ? 118 : 32 },
        ]}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              MI LIGA CVB · PERSONALIZACIÓN
            </Text>
            <View style={styles.titleRow}>
              <View
                style={[styles.titleMark, { backgroundColor: colors.accent }]}
              />
              <Text style={[styles.title, { color: colors.foreground }]}>
                Ajustes
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.headerIcon,
              { backgroundColor: colors.secondary },
            ]}
          >
            <Feather name="sliders" size={19} color={colors.primary} />
          </View>
        </View>

        <View
          style={[
            styles.introCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.introCopy}>
            <Text
              style={[
                styles.introEyebrow,
                { color: colors.accent },
              ]}
            >
              APARIENCIA
            </Text>
            <Text
              style={[
                styles.introTitle,
                { color: colors.foreground },
              ]}
            >
              Ponle tus colores
            </Text>
            <Text
              style={[
                styles.introDescription,
                { color: colors.mutedForeground },
              ]}
            >
              Elige una paleta para botones, filtros, pestañas y destacados.
            </Text>
          </View>
          <View
            style={[
              styles.introAccent,
              { backgroundColor: colors.accent },
            ]}
          />
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Paleta de colores
            </Text>
            <Text
              style={[
                styles.sectionDescription,
                { color: colors.mutedForeground },
              ]}
            >
              También se guarda para la próxima vez.
            </Text>
          </View>
          {isReady ? (
            <Feather name="check-circle" size={17} color={colors.primary} />
          ) : (
            <ActivityIndicator size="small" color={colors.primary} />
          )}
        </View>

        <View style={styles.paletteList}>
          {paletteOptions.map((option) => {
            const selected = option.id === paletteId;
            return (
              <PaletteCard
                key={option.id}
                option={option}
                colors={colors}
                selected={selected}
                disabled={!isReady}
                onPress={() => void choosePalette(option.id)}
              />
            );
          })}
        </View>

        {selectedPalette ? (
          <View
            style={[
              styles.currentPalette,
              { backgroundColor: colors.secondary },
            ]}
          >
            <View
              style={[
                styles.currentDot,
                { backgroundColor: colors.accent },
              ]}
            />
            <Text
              style={[
                styles.currentPaletteText,
                { color: colors.secondaryForeground },
              ]}
            >
              Activa: {selectedPalette.label}
            </Text>
          </View>
        ) : null}

        <View style={[styles.notificationsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.notificationsHeader}>
            <View style={{ flex: 1 }}><Text style={[styles.sectionTitle, { color: colors.foreground }]}>Centro de avisos</Text><Text style={[styles.sectionDescription, { color: colors.mutedForeground }]}>Cambios detectados en los datos oficiales</Text></View>
            <View style={[styles.notificationCount, { backgroundColor: colors.secondary }]}><Text style={[styles.notificationCountText, { color: colors.primary }]}>{notifications.length}</Text></View>
          </View>
          {!notificationsReady ? <ActivityIndicator size="small" color={colors.primary} /> : notifications.length === 0 ? (
            <View style={styles.notificationsEmpty}><Feather name="bell" size={20} color={colors.mutedForeground} /><Text style={[styles.notificationEmptyText, { color: colors.mutedForeground }]}>Todavía no hay avisos nuevos. Se mostrarán cuando cambien resultados, horarios o puestos.</Text></View>
          ) : (
            <>
              {notifications.slice(0, 12).map((item) => <View key={item.id} style={[styles.notificationRow, { borderTopColor: colors.border }]}><View style={[styles.notificationIcon, { backgroundColor: colors.secondary }]}><Feather name={item.kind === "result" ? "check-circle" : item.kind === "schedule" ? "calendar" : "trending-up"} size={15} color={colors.primary} /></View><View style={{ flex: 1, gap: 3 }}><Text style={[styles.notificationTitle, { color: colors.foreground }]}>{item.title}</Text><Text style={[styles.notificationMessage, { color: colors.mutedForeground }]}>{item.message}</Text><Text style={[styles.notificationDate, { color: colors.mutedForeground }]}>{new Date(item.createdAt).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}</Text></View></View>)}
              <Pressable accessibilityRole="button" onPress={() => void clearNotifications()} style={[styles.clearNotifications, { backgroundColor: colors.secondary }]}><Feather name="trash-2" size={13} color={colors.primary} /><Text style={[styles.clearNotificationsText, { color: colors.primary }]}>Limpiar avisos</Text></Pressable>
            </>
          )}
        </View>

        {selectionError || storageError ? (
          <View
            style={[
              styles.errorNotice,
              {
                backgroundColor: colors.secondary,
                borderColor: colors.border,
              },
            ]}
          >
            <Feather
              name="alert-circle"
              size={16}
              color={colors.destructive}
            />
            <Text
              style={[styles.errorText, { color: colors.foreground }]}
            >
              {selectionError ?? storageError}
            </Text>
          </View>
        ) : null}

        <Text style={[styles.footer, { color: colors.mutedForeground }]}>
          El fondo oscuro se mantiene en todas las paletas.
        </Text>
      </ScrollView>
    </View>
  );
}

function PaletteCard({
  option,
  colors,
  selected,
  disabled,
  onPress,
}: {
  option: (typeof paletteOptions)[number];
  colors: ColorTokens;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${option.label}: ${option.description}`}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.paletteCard,
        {
          backgroundColor: colors.card,
          borderColor: selected ? colors.accent : colors.border,
          opacity: disabled ? 0.65 : pressed ? 0.82 : 1,
        },
        selected && styles.selectedPaletteCard,
      ]}
    >
      <View style={styles.cardTopRow}>
        <View style={styles.swatchRow}>
          {option.swatches.map((color, index) => (
            <View
              key={`${option.id}-${color}`}
              style={[
                styles.swatch,
                {
                  backgroundColor: color,
                  borderColor: colors.border,
                  marginLeft: index === 0 ? 0 : -8,
                  zIndex: option.swatches.length - index,
                },
              ]}
            />
          ))}
        </View>
        <View
          style={[
            styles.radio,
            {
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : "transparent",
            },
          ]}
        >
          {selected ? (
            <Feather name="check" size={13} color={colors.primaryForeground} />
          ) : null}
        </View>
      </View>
      <Text style={[styles.paletteName, { color: colors.foreground }]}>
        {option.label}
      </Text>
      <Text style={[styles.paletteDescription, { color: colors.mutedForeground }]}>
        {option.description}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 19,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 3,
  },
  titleMark: {
    width: 5,
    height: 29,
    borderRadius: 3,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  introCard: {
    minHeight: 145,
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    overflow: "hidden",
  },
  introCopy: {
    flex: 1,
    maxWidth: "82%",
    gap: 6,
    zIndex: 1,
  },
  introEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  introTitle: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  introDescription: {
    fontSize: 12,
    lineHeight: 17,
    maxWidth: 240,
  },
  introAccent: {
    position: "absolute",
    width: 118,
    height: 118,
    borderRadius: 59,
    right: -38,
    bottom: -54,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: -7,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  sectionDescription: {
    fontSize: 12,
    marginTop: 3,
  },
  notificationsCard: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 11 },
  notificationsHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  notificationCount: { minWidth: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  notificationCountText: { fontSize: 13, fontWeight: "800" },
  notificationsEmpty: { alignItems: "center", gap: 8, paddingVertical: 15 },
  notificationEmptyText: { fontSize: 12, lineHeight: 18, textAlign: "center" },
  notificationRow: { flexDirection: "row", gap: 10, paddingTop: 11, borderTopWidth: StyleSheet.hairlineWidth },
  notificationIcon: { width: 31, height: 31, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  notificationTitle: { fontSize: 12, fontWeight: "800" },
  notificationMessage: { fontSize: 11, lineHeight: 16 },
  notificationDate: { fontSize: 10 },
  clearNotifications: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8 },
  clearNotificationsText: { fontSize: 11, fontWeight: "700" },
  paletteList: {
    gap: 10,
  },
  paletteCard: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  selectedPaletteCard: {
    borderWidth: 2,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  swatchRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  swatch: {
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 1,
  },
  radio: {
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  paletteName: {
    fontSize: 14,
    fontWeight: "800",
  },
  paletteDescription: {
    fontSize: 11,
    marginTop: 2,
  },
  currentPalette: {
    minHeight: 37,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  currentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  currentPaletteText: {
    fontSize: 12,
    fontWeight: "700",
  },
  errorNotice: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    paddingHorizontal: 12,
    marginTop: -7,
  },
});
