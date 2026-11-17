import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import type { CompetitionGroup } from "@workspace/api-client-react";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

type LeagueControlsProps = {
  groups: CompetitionGroup[];
  selectedGroupId: string;
  favoriteTeam: string | null;
  onSelectGroup: (groupId: string) => void;
  onSelectTeam: (team: string | null) => void;
};

export function LeagueControls({
  groups,
  selectedGroupId,
  favoriteTeam,
  onSelectGroup,
  onSelectTeam,
}: LeagueControlsProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [teamPickerOpen, setTeamPickerOpen] = useState(false);
  const selectedGroup = groups.find((group) => group.id === selectedGroupId);
  const teams = useMemo(
    () => selectedGroup?.standings.map((standing) => standing.team) ?? [],
    [selectedGroup],
  );

  const selectTeam = (team: string | null) => {
    onSelectTeam(team);
    setTeamPickerOpen(false);
    if (Platform.OS !== "web") void Haptics.selectionAsync();
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.groupList}
      >
        {groups.map((group) => {
          const active = group.id === selectedGroupId;
          return (
            <Pressable
              key={group.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              testID={`group-${group.id}`}
              onPress={() => {
                onSelectGroup(group.id);
                if (Platform.OS !== "web") void Haptics.selectionAsync();
              }}
              style={({ pressed }) => [
                styles.groupPill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.groupText,
                  { color: active ? colors.primaryForeground : colors.foreground },
                ]}
              >
                {group.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Elegir equipo favorito"
        testID="choose-team"
        onPress={() => setTeamPickerOpen(true)}
        style={({ pressed }) => [
          styles.teamSelector,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <View style={styles.teamSelectorCopy}>
          <Feather name="star" size={16} color={colors.accent} />
          <Text style={[styles.teamSelectorText, { color: colors.foreground }]}>
            {favoriteTeam ?? "Todos los equipos"}
          </Text>
        </View>
        <Feather name="chevron-down" size={17} color={colors.mutedForeground} />
      </Pressable>

      <Modal
        visible={teamPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTeamPickerOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar selección de equipo"
            onPress={() => setTeamPickerOpen(false)}
            style={[StyleSheet.absoluteFill, styles.backdrop]}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.background,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
              Elige tu equipo
            </Text>
            <Text style={[styles.sheetSubtitle, { color: colors.mutedForeground }]}>
              Guardaremos la selección en este dispositivo.
            </Text>
            <FlatList
              data={[null, ...teams]}
              keyExtractor={(team) => team ?? "all-teams"}
              renderItem={({ item }) => {
                const active = item === favoriteTeam;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    testID={item ? `favorite-${selectedGroupId}-${item}` : "all-teams"}
                    onPress={() => selectTeam(item)}
                    style={({ pressed }) => [
                      styles.teamOption,
                      {
                        borderBottomColor: colors.border,
                        backgroundColor: active ? colors.secondary : "transparent",
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    {item ? (
                      <TeamLogo
                        name={item}
                        logo={
                          selectedGroup?.standings.find((team) => team.team === item)
                            ?.logo
                        }
                        size={36}
                      />
                    ) : (
                      <View
                        style={[
                          styles.allTeamsIcon,
                          { backgroundColor: colors.secondary },
                        ]}
                      >
                        <Feather name="users" size={17} color={colors.primary} />
                      </View>
                    )}
                    <Text style={[styles.teamOptionText, { color: colors.foreground }]}>
                      {item ?? "Todos los equipos"}
                    </Text>
                    {active ? (
                      <Feather name="check" size={18} color={colors.accent} />
                    ) : null}
                  </Pressable>
                );
              }}
              style={styles.teamList}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function TeamLogo({
  name,
  logo,
  size = 34,
}: {
  name: string;
  logo?: string | null;
  size?: number;
}) {
  const colors = useColors();
  const initial = name.trim().charAt(0).toUpperCase() || "V";
  if (logo) {
    return (
      <Image
        source={{ uri: logo }}
        accessibilityLabel={`Escudo de ${name}`}
        resizeMode="contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <View
      style={[
        styles.logoFallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.secondary,
        },
      ]}
    >
      <Text style={[styles.logoInitial, { color: colors.primary }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    marginBottom: 18,
  },
  groupList: {
    gap: 8,
    paddingRight: 12,
  },
  groupPill: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  groupText: {
    fontSize: 13,
    fontWeight: "600",
  },
  teamSelector: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  teamSelectorCopy: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    flex: 1,
    paddingRight: 8,
  },
  teamSelectorText: {
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    backgroundColor: "rgba(4, 18, 30, 0.55)",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
    maxHeight: "82%",
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 3,
    alignSelf: "center",
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "700",
  },
  sheetSubtitle: {
    fontSize: 13,
    marginTop: 5,
    marginBottom: 14,
  },
  teamList: {
    flexGrow: 0,
  },
  teamOption: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  teamOptionText: {
    fontSize: 14,
    fontWeight: "500",
    flex: 1,
  },
  allTeamsIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  logoFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  logoInitial: {
    fontSize: 15,
    fontWeight: "700",
  },
});
