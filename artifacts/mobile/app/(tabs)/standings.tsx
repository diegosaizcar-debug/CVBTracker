import { Feather } from "@expo/vector-icons";
import {
  getCompetition,
  getGetCompetitionQueryKey,
  useGetCompetition,
  customFetch,
  type Standing,
  type Match,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import Svg, { Circle, Polyline } from "react-native-svg";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LeagueControls, TeamLogo } from "@/components/LeagueControls";
import { useLeagueSelection } from "@/contexts/LeagueSelectionContext";
import { useColors } from "@/hooks/useColors";

const HOUR_MS = 60 * 60 * 1000;
type StandingRow = Standing;

type EvolutionSnapshot = {
  id: number;
  capturedAt: string;
  standings: Array<Pick<Standing, "team" | "logo" | "position" | "played" | "wins3" | "wins2" | "losses1" | "losses0" | "noShows" | "setsFor" | "setsAgainst" | "pointsFor" | "pointsAgainst" | "points">>;
};

type CompetitionEvolutionResponse = {
  competition: string | null;
  seasonKey: string | null;
  updatedAt: string | null;
  groups: Array<{ id: string; name: string; snapshots: EvolutionSnapshot[] }>;
};


type VenueRecord = { played: number; wins: number; losses: number };

function getVenueRecord(team: string, matches: Match[], venue: "home" | "away"): VenueRecord {
  const record: VenueRecord = { played: 0, wins: 0, losses: 0 };
  for (const match of matches) {
    if (match.status !== "finished") continue;
    const isHome = match.homeTeam === team;
    const isAway = match.awayTeam === team;
    if (venue === "home" ? !isHome : !isAway) continue;
    const score = match.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
    if (!score) continue;
    const teamSets = Number(isHome ? score[1] : score[2]);
    const opponentSets = Number(isHome ? score[2] : score[1]);
    if (teamSets === opponentSets) continue;
    record.played += 1;
    if (teamSets > opponentSets) record.wins += 1;
    else record.losses += 1;
  }
  return record;
}

function StandingItem({
  standing,
  isFavorite,
  movement,
  form,
  streak,
  onPress,
}: {
  standing: StandingRow;
  isFavorite: boolean;
  movement: number | null;
  form: Array<"W" | "L">;
  streak: number;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${standing.team}, puesto ${standing.position}, ${standing.points} puntos, racha de ${streak} victorias`}
      accessibilityState={{ selected: isFavorite }}
      testID={`standing-${standing.position}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.standingRow,
        {
          backgroundColor: isFavorite ? colors.secondary : colors.card,
          borderColor: isFavorite ? colors.accent : colors.border,
          borderLeftColor: isFavorite ? colors.accent : colors.border,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.rank,
          {
            backgroundColor:
              standing.position === 1 ? colors.accent : colors.secondary,
          },
        ]}
      >
        <Text
          style={[
            styles.rankText,
            {
              color:
                standing.position === 1
                  ? colors.accentForeground
                  : colors.primary,
            },
          ]}
        >
          {standing.position}
        </Text>
      </View>
      <TeamLogo name={standing.team} logo={standing.logo} size={34} />
      <View style={styles.teamDetails}>
        <View style={styles.teamTitleRow}>
          <Text
            numberOfLines={2}
            style={[styles.teamTitle, { color: colors.foreground }]}
          >
            {standing.team}
          </Text>
          {streak > 0 ? (
            <View style={styles.streakBadge} testID={`streak-${standing.position}`}>
              <Text style={styles.streakFlame}>🔥</Text>
              <Text style={styles.streakText}>{streak}</Text>
            </View>
          ) : null}
          {isFavorite ? (
            <Feather name="star" size={13} color={colors.accent} />
          ) : null}
        </View>
        <Text style={[styles.teamStats, { color: colors.mutedForeground }]}>
          {standing.played} PJ · {standing.wins3} PG3 · {standing.wins2} PG2 ·{" "}
          {standing.losses1} PP1 · {standing.losses0} PP0
        </Text>
        <Text style={[styles.setStats, { color: colors.mutedForeground }]}>
          Sets {standing.setsFor}–{standing.setsAgainst}
        </Text>
      </View>
      <View style={styles.sideIndicators}>
        {movement !== null ? (
          <View style={[styles.movementPill, { backgroundColor: movement > 0 ? "#16A34A18" : movement < 0 ? "#DC262618" : colors.secondary }]}>
            <Feather
              name={movement > 0 ? "trending-up" : movement < 0 ? "trending-down" : "minus"}
              size={12}
              color={movement > 0 ? "#16A34A" : movement < 0 ? "#DC2626" : colors.mutedForeground}
            />
            <Text style={[styles.movementText, { color: movement > 0 ? "#16A34A" : movement < 0 ? "#DC2626" : colors.mutedForeground }]}>
              {movement > 0 ? `+${movement}` : movement < 0 ? `${movement}` : "0"}
            </Text>
          </View>
        ) : null}
        {form.length > 0 ? (
          <View style={styles.formRow}>
            {form.map((result, index) => (
              <View key={`${standing.team}-form-${index}`} style={[styles.formDot, { backgroundColor: result === "W" ? "#16A34A" : "#DC2626" }]} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.pointsBlock}>
        <Text style={[styles.pointsValue, { color: colors.primary }]}>
          {standing.points}
        </Text>
        <Text style={[styles.pointsLabel, { color: colors.mutedForeground }]}>
          PTS
        </Text>
      </View>
    </Pressable>
  );
}

export default function StandingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { groupId, favoriteTeam, selectGroup, selectFavoriteTeam } =
    useLeagueSelection();
  const [refreshing, setRefreshing] = useState(false);
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  const [teamSearch, setTeamSearch] = useState("");
  const [sortMode, setSortMode] = useState<"official" | "wins" | "sets">("official");
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const { data, error, isLoading, refetch } = useGetCompetition(
    { refresh: false },
    {
      query: {
        refetchInterval: HOUR_MS,
        refetchIntervalInBackground: false,
        refetchOnReconnect: true,
        refetchOnWindowFocus: true,
      },
    },
  );
  const group =
    data?.groups?.find((item) => item.id === groupId) ?? data?.groups?.[0];
  const evolutionQuery = useQuery({
    queryKey: ["competition-evolution", group?.id],
    queryFn: () => customFetch<CompetitionEvolutionResponse>("/api/competition/evolution?groupId=" + encodeURIComponent(group!.id), { responseType: "json" }),
    enabled: Boolean(group?.id),
    staleTime: HOUR_MS,
    refetchInterval: HOUR_MS,
  });
  const groupSnapshots = evolutionQuery.data?.groups.find((item) => item.id === group?.id)?.snapshots ?? [];
  const previousSnapshot = groupSnapshots.length > 1 ? groupSnapshots[groupSnapshots.length - 2] : undefined;
  const getMovement = (team: string, position: number) => {
    const previousPosition = previousSnapshot?.standings.find((item) => item.team === team)?.position;
    return previousPosition === undefined ? null : previousPosition - position;
  };
  const getTeamForm = (team: string): Array<"W" | "L"> => {
    const finished = (group?.matches ?? [])
      .filter((match) => match.status === "finished" && (match.homeTeam === team || match.awayTeam === team) && Boolean(match.score))
      .map((match) => {
        const score = match.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
        if (!score) return null;
        const homeSets = Number(score[1]);
        const awaySets = Number(score[2]);
        if (homeSets === awaySets) return null;
        const won = match.homeTeam === team ? homeSets > awaySets : awaySets > homeSets;
        return { date: match.date ? new Date(match.date).getTime() : 0, result: won ? "W" as const : "L" as const };
      })
      .filter((item): item is { date: number; result: "W" | "L" } => item !== null)
      .sort((a, b) => b.date - a.date)
      .slice(0, 5);
    return finished.map((item) => item.result).reverse();
  };
  const getWinStreak = (team: string): number => {
    const results = (group?.matches ?? [])
      .filter((match) => match.status === "finished" &&
        (match.homeTeam === team || match.awayTeam === team) && Boolean(match.score))
      .map((match) => {
        const score = match.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
        if (!score) return null;
        const homeSets = Number(score[1]);
        const awaySets = Number(score[2]);
        if (homeSets === awaySets) return null;
        return {
          date: match.date ? new Date(match.date).getTime() : 0,
          won: match.homeTeam === team ? homeSets > awaySets : awaySets > homeSets,
        };
      })
      .filter((item): item is { date: number; won: boolean } => item !== null)
      .sort((a, b) => b.date - a.date);
    let streak = 0;
    for (const result of results) {
      if (!result.won) break;
      streak += 1;
    }
    return streak;
  };
  const favoriteSnapshots = groupSnapshots;
  const favoriteHistory = favoriteSnapshots.map((snapshot) => ({
    capturedAt: snapshot.capturedAt,
    standing: snapshot.standings.find((item) => item.team === favoriteTeam),
  })).filter((item) => item.standing !== undefined);
  const firstFavoriteStanding = favoriteHistory[0]?.standing;
  const latestFavoriteStanding = favoriteHistory[favoriteHistory.length - 1]?.standing;
  const rankValues = favoriteHistory.map((item) => item.standing!.position);
  const minRank = rankValues.length ? Math.min(...rankValues) : 1;
  const maxRank = rankValues.length ? Math.max(...rankValues) : 1;
  const evolutionLinePoints = rankValues.map((rank, index) => ({
    x: rankValues.length === 1 ? 110 : 8 + (index / (rankValues.length - 1)) * 204,
    y: 10 + ((rank - minRank) / Math.max(1, maxRank - minRank)) * 48,
  }));

  const refreshNow = async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const freshData = await getCompetition({ refresh: true });
      queryClient.setQueryData(
        getGetCompetitionQueryKey({ refresh: false }),
        freshData,
      );
    } catch {
      setRefreshError(
        "No se pudo actualizar ahora. Comprueba tu conexión e inténtalo de nuevo.",
      );
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const updatedAt = data
    ? new Date(data.updatedAt).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  const sortedStandings = [...(group?.standings ?? [])]
    .filter((standing) => standing.team.toLocaleLowerCase("es-ES").includes(teamSearch.trim().toLocaleLowerCase("es-ES")))
    .sort((a, b) => {
      if (sortMode === "wins") return (b.wins3 + b.wins2) - (a.wins3 + a.wins2) || b.points - a.points || a.position - b.position;
      if (sortMode === "sets") return (b.setsFor - b.setsAgainst) - (a.setsFor - a.setsAgainst) || b.points - a.points || a.position - b.position;
      return a.position - b.position;
    });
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshNow()}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Platform.OS === "web" ? 118 : 28 },
        ]}
      >
        <View style={styles.topLine}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              {data?.competition ?? "FVBCV · TEMPORADA ACTUAL"}
            </Text>
            <View style={styles.titleRow}>
              <View
                style={[styles.titleMark, { backgroundColor: colors.accent }]}
              />
              <Text style={[styles.title, { color: colors.foreground }]}>
                Clasificación
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Actualizar clasificación"
            testID="refresh-standings"
            onPress={() => void refreshNow()}
            style={({ pressed }) => [
              styles.refreshButton,
              {
                backgroundColor: colors.accent,
                borderColor: colors.accent,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Feather
              name="refresh-cw"
              size={18}
              color={colors.accentForeground}
            />
          </Pressable>
        </View>

        <View style={styles.syncRow}>
          <View
            style={[
              styles.syncDot,
              {
                backgroundColor: data?.stale
                  ? colors.destructive
                  : colors.accent,
              },
            ]}
          />
          <Text style={[styles.syncText, { color: colors.mutedForeground }]}>
            {data?.stale
              ? "Sin conexión con la federación"
              : updatedAt
                ? `Actualizado a las ${updatedAt} · cada hora`
                : "Actualización automática cada hora"}
          </Text>
        </View>
        {data?.stale ? (
          <View
            style={[
              styles.staleBanner,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
          >
            <Feather name="alert-circle" size={16} color={colors.destructive} />
            <Text style={[styles.staleText, { color: colors.foreground }]}>
              Mostrando los últimos datos disponibles.
            </Text>
          </View>
        ) : null}
        {refreshError ? (
          <Text style={[styles.inlineError, { color: colors.destructive }]}>
            {refreshError}
          </Text>
        ) : null}

        <LeagueControls
          groups={data?.groups ?? []}
          selectedGroupId={group?.id ?? groupId}
          favoriteTeam={favoriteTeam}
          onSelectGroup={selectGroup}
          onSelectTeam={selectFavoriteTeam}
        />

        <View style={{ marginTop: 12, marginBottom: 12, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 }}>
            <Feather name="search" size={16} color={colors.mutedForeground} />
            <TextInput value={teamSearch} onChangeText={setTeamSearch} placeholder="Buscar equipo..." placeholderTextColor={colors.mutedForeground} accessibilityLabel="Buscar equipo en la clasificación" returnKeyType="search" style={{ flex: 1, minHeight: 42, color: colors.foreground, fontSize: 13 }} />
            {teamSearch ? <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => setTeamSearch("")}><Feather name="x-circle" size={16} color={colors.mutedForeground} /></Pressable> : null}
          </View>
          <View style={{ flexDirection: "row", gap: 7 }}>
            {([{ key: "official", label: "Orden oficial" }, { key: "wins", label: "Victorias" }, { key: "sets", label: "Diferencia de sets" }] as const).map((option) => {
              const active = sortMode === option.key;
              return <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setSortMode(option.key)} style={{ flex: 1, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 5, alignItems: "center", backgroundColor: active ? colors.accent : colors.secondary, borderWidth: 1, borderColor: active ? colors.accent : colors.border }}><Text numberOfLines={1} style={{ color: active ? colors.accentForeground : colors.mutedForeground, fontSize: 10, fontWeight: "800" }}>{option.label}</Text></Pressable>;
            })}
          </View>
        </View>

        {group?.standings?.length ? (
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            {group.standings.slice().sort((a, b) => a.position - b.position).slice(0, 3).map((team, index) => (
              <View key={team.team} style={{ flex: 1, minWidth: 0, borderRadius: 13, padding: 10, alignItems: "center", backgroundColor: colors.card, borderWidth: 1, borderColor: index === 0 ? colors.accent : colors.border }}>
                <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "900" }}>{index === 0 ? "🥇 1.º" : index === 1 ? "🥈 2.º" : "🥉 3.º"}</Text>
                <TeamLogo name={team.team} logo={team.logo} size={30} />
                <Text numberOfLines={2} style={{ color: colors.foreground, fontSize: 10, fontWeight: "800", textAlign: "center", marginTop: 5 }}>{team.team}</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 10, marginTop: 2 }}>{team.points} pts</Text>
              </View>
            ))}
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              Cargando clasificación
            </Text>
          </View>
        ) : error ? (
          <View style={styles.emptyState}>
            <Feather name="wifi-off" size={26} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No se pudo cargar la clasificación
            </Text>
            <Pressable
              accessibilityRole="button"
              testID="retry-standings"
              onPress={() => void refetch()}
              style={({ pressed }) => [
                styles.retryButton,
                { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text
                style={[styles.retryText, { color: colors.primaryForeground }]}
              >
                Reintentar
              </Text>
            </Pressable>
          </View>
        ) : group ? (
          <>
            <View
              style={[
                styles.tableHeading,
                { borderBottomColor: colors.border },
              ]}
            >
              <View>
                <Text style={[styles.groupTitle, { color: colors.foreground }]}>
                  {group.name}
                </Text>
                <Text
                  style={[
                    styles.tableSubtitle,
                    { color: colors.mutedForeground },
                  ]}
                >
                  {sortedStandings.length} equipos · toca tu equipo para
                  marcarlo
                </Text>
              </View>
              <View
                style={[
                  styles.pointsHeading,
                  { backgroundColor: colors.accent },
                ]}
              >
                <Text
                  style={[
                    styles.pointsHeadingText,
                    { color: colors.accentForeground },
                  ]}
                >
                  PTS
                </Text>
              </View>
            </View>

            <View style={styles.standingsList}>
              {sortedStandings.map((standing) => (
                <React.Fragment key={`${group.id}-${standing.position}-${standing.team}`}>
                  <StandingItem
                    standing={standing}
                    isFavorite={favoriteTeam === standing.team}
                    movement={getMovement(standing.team, standing.position)}
                    form={getTeamForm(standing.team)}
                    streak={getWinStreak(standing.team)}
                    onPress={() => {
                      const nextTeam = expandedTeam === standing.team ? null : standing.team;
                      setExpandedTeam(nextTeam);
                      selectFavoriteTeam(nextTeam);
                    }}
                  />
                  {expandedTeam === standing.team ? (
                  <View style={[styles.teamProfileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.evolutionHeader}>
                  <View style={{ flex: 1 }}>
                  <Text style={[styles.evolutionTitle, { color: colors.foreground }]}>Ficha de {expandedTeam}</Text>
                  <Text style={[styles.evolutionSubtitle, { color: colors.mutedForeground }]}>Resumen de la temporada actual</Text>
                  </View>
                  <TeamLogo name={expandedTeam} logo={sortedStandings.find((item) => item.team === expandedTeam)?.logo} size={38} />
                  </View>
                  {(() => {
                  const selected = sortedStandings.find((item) => item.team === expandedTeam);
                  return selected ? (
                  <>
                  <View style={styles.profileStats}>
                  {[
                  { label: "PARTIDOS", value: selected.played, icon: "calendar" as const },
                  { label: "VICTORIAS", value: selected.wins3 + selected.wins2, icon: "trending-up" as const },
                  { label: "DERROTAS", value: selected.losses1 + selected.losses0, icon: "trending-down" as const },
                  { label: "PUNTOS", value: selected.points, icon: "award" as const },
                  ].map((stat) => (
                  <View key={stat.label} style={[styles.profileStatTile, { backgroundColor: colors.secondary }]}>
                  <Feather name={stat.icon} size={13} color={colors.primary} />
                  <Text style={[styles.profileStatValue, { color: colors.foreground }]}>{stat.value}</Text>
                  <Text style={[styles.profileStatLabel, { color: colors.mutedForeground }]}>{stat.label}</Text>
                  </View>
                  ))}
                  </View>
                  <View style={styles.profileFormHeader}>
                  <Text style={[styles.profileFormTitle, { color: colors.foreground }]}>RENDIMIENTO POR SEDE</Text>
                  <Text style={[styles.evolutionSubtitle, { color: colors.mutedForeground }]}>Solo partidos finalizados</Text>
                  </View>
                  <View style={styles.venueStatsRow}>
                  {([
                  { label: "EN CASA", record: getVenueRecord(expandedTeam, group?.matches ?? [], "home"), icon: "home" as const },
                  { label: "FUERA", record: getVenueRecord(expandedTeam, group?.matches ?? [], "away"), icon: "navigation" as const },
                  ]).map((item) => (
                  <View key={item.label} style={[styles.venueStatCard, { backgroundColor: colors.secondary }]}>
                  <View style={styles.venueStatHeading}>
                  <Feather name={item.icon} size={13} color={colors.primary} />
                  <Text style={[styles.profileStatLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                  </View>
                  <Text style={[styles.venueStatValue, { color: colors.foreground }]}>{item.record.wins}V · {item.record.losses}D</Text>
                  <Text style={[styles.evolutionSubtitle, { color: colors.mutedForeground }]}>{item.record.played} partidos</Text>
                  {item.record.played > 0 ? (
                  <Text style={[styles.venueWinRate, { color: colors.primary }]}>{Math.round(item.record.wins / item.record.played * 100)}% victorias</Text>
                  ) : (
                  <Text style={[styles.evolutionSubtitle, { color: colors.mutedForeground }]}>Sin datos todavía</Text>
                  )}
                  </View>
                  ))}
                  </View>
                  <View style={styles.profileFormHeader}>
                  <Text style={[styles.profileFormTitle, { color: colors.foreground }]}>RACHA RECIENTE</Text>
                  <Text style={[styles.evolutionSubtitle, { color: colors.mutedForeground }]}>Últimos 5 partidos</Text>
                  </View>
                  <View style={styles.profileFormRow}>
                  {getTeamForm(expandedTeam).length ? getTeamForm(expandedTeam).map((result, index) => (
                  <View key={`profile-form-${index}`} style={[styles.profileFormItem, { backgroundColor: result === "W" ? "#16A34A" : "#DC2626" }]}>
                  <Text style={styles.profileFormText}>{result === "W" ? "V" : "D"}</Text>
                  </View>
                  )) : <Text style={[styles.evolutionEmpty, { color: colors.mutedForeground }]}>Aún no hay resultados suficientes.</Text>}
                  </View>
                  </>
                  ) : null;
                  })()}
                  </View>
                  ) : null}
                  {expandedTeam === standing.team ? (
                  <View style={[styles.evolutionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.evolutionHeader}>
                  <View style={{ flex: 1 }}>
                  <Text style={[styles.evolutionTitle, { color: colors.foreground }]}>Evolución de {expandedTeam}</Text>
                  <Text style={[styles.evolutionSubtitle, { color: colors.mutedForeground }]}>Historial de la temporada actual</Text>
                  </View>
                  {latestFavoriteStanding ? (
                  <View style={[styles.evolutionPosition, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.evolutionPositionText, { color: colors.primary }]}>#{latestFavoriteStanding.position}</Text>
                  </View>
                  ) : null}
                  </View>
                  {evolutionQuery.isLoading ? (
                  <ActivityIndicator color={colors.accent} />
                  ) : evolutionQuery.isError ? (
                  <Text style={[styles.evolutionEmpty, { color: colors.mutedForeground }]}>Historial temporalmente no disponible.</Text>
                  ) : latestFavoriteStanding ? (
                  <>
                  {evolutionLinePoints.length > 1 ? (
                  <Svg width="100%" height={76} viewBox="0 0 220 76">
                  <Polyline points={evolutionLinePoints.map((point) => point.x + "," + point.y).join(" ")} fill="none" stroke={colors.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  {evolutionLinePoints.map((point, index) => <Circle key={index} cx={point.x} cy={point.y} r={3.5} fill={colors.accent} />)}
                  </Svg>
                  ) : (
                  <Text style={[styles.evolutionEmpty, { color: colors.mutedForeground }]}>Se ha guardado el primer registro. La evolución aparecerá cuando cambie la clasificación.</Text>
                  )}
                  <View style={styles.evolutionStats}>
                  <View>
                  <Text style={[styles.evolutionStatLabel, { color: colors.mutedForeground }]}>PUESTO</Text>
                  <Text style={[styles.evolutionStatValue, { color: colors.foreground }]}>{firstFavoriteStanding?.position ?? latestFavoriteStanding.position} → {latestFavoriteStanding.position}</Text>
                  </View>
                  <View>
                  <Text style={[styles.evolutionStatLabel, { color: colors.mutedForeground }]}>PUNTOS</Text>
                  <Text style={[styles.evolutionStatValue, { color: colors.foreground }]}>{firstFavoriteStanding?.points ?? latestFavoriteStanding.points} → {latestFavoriteStanding.points}</Text>
                  </View>
                  <View>
                  <Text style={[styles.evolutionStatLabel, { color: colors.mutedForeground }]}>REGISTROS</Text>
                  <Text style={[styles.evolutionStatValue, { color: colors.foreground }]}>{favoriteHistory.length}</Text>
                  </View>
                  </View>
                  </>
                  ) : (
                  <Text style={[styles.evolutionEmpty, { color: colors.mutedForeground }]}>Todavía no hay snapshots para este equipo.</Text>
                  )}
                  </View>
                  ) : null}
                </React.Fragment>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No hay clasificación disponible
            </Text>
          </View>
        )}

        {data ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(data.sourceUrl)}
            style={({ pressed }) => [
              styles.sourceLink,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Text
              style={[styles.sourceText, { color: colors.mutedForeground }]}
            >
              Clasificación oficial · Federación de Voleibol de la Comunitat
              Valenciana
            </Text>
            <Feather
              name="external-link"
              size={13}
              color={colors.mutedForeground}
            />
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  topLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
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
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 5,
    marginBottom: 18,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  syncText: {
    fontSize: 12,
  },
  staleBanner: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  staleText: {
    fontSize: 12,
    flex: 1,
  },
  inlineError: {
    fontSize: 12,
    marginTop: -8,
    marginBottom: 12,
  },
  tableHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    marginBottom: 12,
    paddingBottom: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  tableSubtitle: {
    fontSize: 12,
    marginTop: 3,
  },
  pointsHeading: {
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pointsHeadingText: {
    fontSize: 10,
    fontWeight: "700",
  },
  standingsList: {
    gap: 8,
  },
  standingRow: {
    minHeight: 77,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  rank: {
    width: 27,
    height: 27,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: {
    fontSize: 12,
    fontWeight: "700",
  },
  teamDetails: {
    flex: 1,
    minWidth: 0,
  },
  teamTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  teamTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  streakBadge: { flexDirection: "row", alignItems: "center", gap: 2, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 2, backgroundColor: "#F9731618" },
  streakText: { color: "#F97316", fontSize: 11, fontWeight: "900" },
  streakFlame: { fontSize: 15, lineHeight: 18 },
  teamStats: {
    fontSize: 10,
    marginTop: 3,
  },
  setStats: {
    fontSize: 10,
    marginTop: 2,
  },
  sideIndicators: { minWidth: 34, alignItems: "center", justifyContent: "center", gap: 5 },
  movementPill: { minWidth: 34, height: 23, borderRadius: 8, paddingHorizontal: 5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2 },
  movementText: { fontSize: 9, fontWeight: "800" },
  formRow: { flexDirection: "row", gap: 3, marginTop: 1 },
  formDot: { width: 6, height: 6, borderRadius: 3 },
  teamProfileCard: { borderWidth: 1, borderRadius: 18, padding: 16, marginTop: 16, gap: 13 },
  profileStats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  venueStatsRow: { flexDirection: "row", gap: 9 },
  venueStatCard: { flex: 1, minWidth: 0, borderRadius: 13, padding: 11, gap: 5 },
  venueStatHeading: { flexDirection: "row", alignItems: "center", gap: 6 },
  venueStatValue: { fontSize: 17, fontWeight: "800" },
  venueWinRate: { fontSize: 11, fontWeight: "700" },
  profileStatTile: { flexGrow: 1, flexBasis: "21%", minWidth: 62, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 8, alignItems: "center", gap: 4 },
  profileStatValue: { fontSize: 17, fontWeight: "800" },
  profileStatLabel: { fontSize: 8, fontWeight: "800", letterSpacing: 0.4 },
  profileFormHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  profileFormTitle: { fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  profileFormRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  profileFormItem: { width: 29, height: 29, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  profileFormText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  pointsBlock: {
    minWidth: 35,
    alignItems: "center",
  },
  pointsValue: {
    fontSize: 20,
    fontWeight: "800",
  },
  pointsLabel: {
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginTop: 1,
  },
  emptyState: {
    minHeight: 190,
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  retryButton: {
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 5,
  },
  retryText: {
    fontSize: 13,
    fontWeight: "700",
  },
  evolutionCard: { borderWidth: 1, borderRadius: 16, padding: 14, marginTop: 18, gap: 9 },
  evolutionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  evolutionTitle: { fontSize: 14, fontWeight: "700" },
  evolutionSubtitle: { fontSize: 11, marginTop: 3 },
  evolutionPosition: { borderRadius: 10, minWidth: 42, minHeight: 34, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  evolutionPositionText: { fontSize: 15, fontWeight: "800" },
  evolutionEmpty: { fontSize: 11, lineHeight: 17 },
  evolutionStats: { flexDirection: "row", justifyContent: "space-between", gap: 10, marginTop: 2 },
  evolutionStatLabel: { fontSize: 9, fontWeight: "700", letterSpacing: 0.6 },
  evolutionStatValue: { fontSize: 14, fontWeight: "800", marginTop: 3 },
  sourceLink: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    marginTop: 9,
  },
  sourceText: {
    fontSize: 10,
    textAlign: "center",
    flexShrink: 1,
  },
});
