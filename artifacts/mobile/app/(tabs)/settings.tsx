import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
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

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { paletteId, isReady, storageError, selectPalette } =
    useThemePreference();
  const [selectionError, setSelectionError] = useState<string | null>(null);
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
            { backgroundColor: colors.primary, borderColor: colors.primary },
          ]}
        >
          <View style={styles.introCopy}>
            <Text
              style={[
                styles.introEyebrow,
                { color: colors.primaryForeground, opacity: 0.78 },
              ]}
            >
              APARIENCIA
            </Text>
            <Text
              style={[
                styles.introTitle,
                { color: colors.primaryForeground },
              ]}
            >
              Ponle tus colores
            </Text>
            <Text
              style={[
                styles.introDescription,
                { color: colors.primaryForeground, opacity: 0.82 },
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
          El modo claro u oscuro sigue el ajuste de apariencia de tu dispositivo.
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
