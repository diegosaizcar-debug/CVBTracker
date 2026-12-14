import { Feather } from "@expo/vector-icons";
import {
  getCompetition,
  getGetCompetitionQueryKey,
  useGetCompetition,
  type Match,
  type Standing,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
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
import { useColors } from "@/hooks/useColors";
import { useLeagueSelection } from "@/contexts/LeagueSelectionContext";

const HOUR_MS = 60 * 60 * 1000;
type MatchFilter = "upcoming" | "results" | "all" | "incidents";

function formatMatchDate(value: string | null): string {
  if (!value) return "Fecha pendiente";
  return new Date(value).toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

type MatchPrediction = {
  home: number;
  away: number;
  confidence: "baja" | "media" | "alta";
  sample: number;
};

type TeamFormSample = { rate: number; count: number };

function getRecentForm(team: string, matches: Match[]): TeamFormSample | null {
  const results = matches
    .filter((match) => match.status === "finished" &&
      (match.homeTeam === team || match.awayTeam === team))
    .map((match) => {
      const score = match.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
      if (!score) return null;
      const homeSets = Number(score[1]);
      const awaySets = Number(score[2]);
      if (homeSets === awaySets) return null;
      const won = match.homeTeam === team ? homeSets > awaySets : awaySets > homeSets;
      return { date: match.date ? new Date(match.date).getTime() : 0, won };
    })
    .filter((item): item is { date: number; won: boolean } => item !== null)
    .sort((a, b) => b.date - a.date)
    .slice(0, 5);
  return results.length
    ? { rate: results.filter((item) => item.won).length / results.length, count: results.length }
    : null;
}

function getVenueForm(
  team: string,
  matches: Match[],
  venue: "home" | "away",
): TeamFormSample | null {
  const results = matches
    .filter((match) => match.status === "finished" &&
      (venue === "home" ? match.homeTeam === team : match.awayTeam === team))
    .map((match) => {
      const score = match.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
      if (!score) return null;
      const homeSets = Number(score[1]);
      const awaySets = Number(score[2]);
      if (homeSets === awaySets) return null;
      return venue === "home" ? homeSets > awaySets : awaySets > homeSets;
    })
    .filter((won): won is boolean => won !== null);
  return results.length
    ? { rate: results.filter(Boolean).length / results.length, count: results.length }
    : null;
}

function teamStrength(
  standing: Standing,
  matches: Match[],
  venue: "home" | "away",
): { strength: number; recentCount: number; venueCount: number } | null {
  if (standing.played < 2) return null;
  const totalSets = standing.setsFor + standing.setsAgainst;
  const totalPoints = standing.pointsFor + standing.pointsAgainst;
  const pointsPerMatch = Math.max(0, Math.min(1, standing.points / (standing.played * 3)));
  const winRate = Math.max(0, Math.min(1, (standing.wins3 + standing.wins2) / standing.played));
  const setRate = totalSets > 0 ? standing.setsFor / totalSets : 0.5;
  const pointRate = totalPoints > 0 ? standing.pointsFor / totalPoints : 0.5;
  const baseStrength = pointsPerMatch * 0.45 + winRate * 0.2 + setRate * 0.2 + pointRate * 0.15;
  const recent = getRecentForm(standing.team, matches);
  const venueForm = getVenueForm(standing.team, matches, venue);
  let weightedStrength = baseStrength * 0.8;
  let totalWeight = 0.8;
  if (recent) {
    weightedStrength += recent.rate * 0.12;
    totalWeight += 0.12;
  }
  if (venueForm) {
    weightedStrength += venueForm.rate * 0.08;
    totalWeight += 0.08;
  }
  return {
    strength: weightedStrength / totalWeight,
    recentCount: recent?.count ?? 0,
    venueCount: venueForm?.count ?? 0,
  };
}

function predictMatch(
  match: Match,
  standings: Standing[],
  matches: Match[],
): MatchPrediction | null {
  if (match.status === "finished" || match.status === "postponed" ||
      match.status === "suspended" || match.status === "bye") return null;
  const home = standings.find((item) => item.team === match.homeTeam);
  const away = standings.find((item) => item.team === match.awayTeam);
  if (!home || !away) return null;
  const homeProfile = teamStrength(home, matches, "home");
  const awayProfile = teamStrength(away, matches, "away");
  if (!homeProfile || !awayProfile) return null;
  const sample = Math.min(home.played, away.played);
  const rawHomeProbability = 1 / (1 + Math.exp(-((homeProfile.strength + 0.025) - awayProfile.strength) * 7));
  const reliability = Math.min(1, Math.sqrt(sample / 8));
  const homeProbability = 0.5 + (rawHomeProbability - 0.5) * reliability;
  const homePercent = Math.round(homeProbability * 100);
  const confidence = sample >= 7 && homeProfile.recentCount >= 3 && awayProfile.recentCount >= 3 &&
    homeProfile.venueCount >= 2 && awayProfile.venueCount >= 2
      ? "alta"
      : sample >= 4 ? "media" : "baja";
  return { home: homePercent, away: 100 - homePercent, confidence, sample };
}

function MatchCard({
  match,
  standings,
  matches,
}: {
  match: Match;
  standings: Standing[];
  matches: Match[];
}) {
  const colors = useColors();
  const isCritical =
    match.status === "postponed" || match.status === "suspended";
  const score = match.score?.split("(")[0]?.trim();
  const prediction = predictMatch(match, standings, matches);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const headToHead = matches.filter((item) => item.status === "finished" && ((item.homeTeam === match.homeTeam && item.awayTeam === match.awayTeam) || (item.homeTeam === match.awayTeam && item.awayTeam === match.homeTeam))).map((item) => ({ match: item, sets: item.score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/) })).filter((item) => item.sets).slice(-5);
  const headToHeadTotals = headToHead.reduce((totals, item) => {
    const homeSets = Number(item.sets?.[1] ?? 0);
    const awaySets = Number(item.sets?.[2] ?? 0);
    const homeIsCurrentHome = item.match.homeTeam === match.homeTeam;
    const currentHomeSets = homeIsCurrentHome ? homeSets : awaySets;
    const currentAwaySets = homeIsCurrentHome ? awaySets : homeSets;
    totals.homeSets += currentHomeSets;
    totals.awaySets += currentAwaySets;
    if (currentHomeSets > currentAwaySets) totals.homeWins += 1;
    else if (currentAwaySets > currentHomeSets) totals.awayWins += 1;
    return totals;
  }, { homeWins: 0, awayWins: 0, homeSets: 0, awaySets: 0 });
  const homeStanding = standings.find((item) => item.team === match.homeTeam);
  const awayStanding = standings.find((item) => item.team === match.awayTeam);

  return (
    <View
      testID={`match-${match.id}`}
      style={[
        styles.matchCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderLeftColor: colors.accent,
        },
      ]}
    >
      <View style={styles.matchMeta}>
        <View style={styles.dateCopy}>
          <Text style={[styles.round, { color: colors.primary }]}>
            {match.round ? `Jornada ${match.round}` : "Liga"}
          </Text>
          <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
            {formatMatchDate(match.date)}
            {match.time ? ` · ${match.time}` : ""}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: isCritical
                ? colors.destructive
                : colors.secondary,
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color: isCritical
                  ? colors.destructiveForeground
                  : colors.secondaryForeground,
              },
            ]}
          >
            {match.statusLabel}
          </Text>
        </View>
      </View>

      <View style={styles.teamsRow}>
        <View style={styles.teamBlock}>
          <TeamLogo name={match.homeTeam} logo={match.homeLogo} size={34} />
          <Text
            numberOfLines={2}
            style={[styles.teamName, { color: colors.foreground }]}
          >
            {match.homeTeam}
          </Text>
          {prediction ? (
            <View style={styles.predictionValue}>
              <Text style={[styles.predictionPercent, { color: colors.accent }]}>
                {prediction.home}%
              </Text>
              <Text style={[styles.predictionLabel, { color: colors.mutedForeground }]}>
                prob. victoria
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.scoreBlock}>
          <Text style={[styles.scoreText, { color: colors.primary }]}>
            {score ?? (isCritical ? "—" : "vs")}
          </Text>
          {match.score?.includes("(") ? (
            <Text
              numberOfLines={1}
              style={[styles.setScore, { color: colors.mutedForeground }]}
            >
              {match.score.slice(match.score.indexOf("("))}
            </Text>
          ) : null}
        </View>
        <View style={styles.teamBlock}>
          <TeamLogo name={match.awayTeam} logo={match.awayLogo} size={34} />
          <Text
            numberOfLines={2}
            style={[styles.teamName, { color: colors.foreground }]}
          >
            {match.awayTeam}
          </Text>
          {prediction ? (
            <View style={styles.predictionValue}>
              <Text style={[styles.predictionPercent, { color: colors.accent }]}>
                {prediction.away}%
              </Text>
              <Text style={[styles.predictionLabel, { color: colors.mutedForeground }]}>
                prob. victoria
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {prediction ? (
        <Text style={[styles.predictionInfo, { color: colors.mutedForeground }]}>
          Estimación orientativa · confianza {prediction.confidence} · {prediction.sample} PJ mínimo · racha reciente y rendimiento por sede
        </Text>
      ) : match.status !== "finished" && match.status !== "postponed" &&
          match.status !== "suspended" && match.status !== "bye" ? (
        <Text style={[styles.predictionInfo, { color: colors.mutedForeground }]}>
          Pronóstico no disponible: faltan estadísticas suficientes de uno o ambos equipos.
        </Text>
      ) : null}
      {match.changeNotice ? (
        <View
          style={[styles.changeNotice, { backgroundColor: colors.secondary }]}
        >
          <Feather name="bell" size={13} color={colors.primary} />
          <Text style={[styles.changeNoticeText, { color: colors.primary }]}>
            {match.changeNotice}
          </Text>
        </View>
      ) : null}
      {match.venue ? (
        <View style={styles.venueRow}>
          <Feather name="map-pin" size={13} color={colors.mutedForeground} />
          <Text
            numberOfLines={1}
            style={[styles.venueText, { color: colors.mutedForeground }]}
          >
            {match.venue}
          </Text>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" onPress={() => setDetailsOpen((value) => !value)} style={{ marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
        <Text style={{ color: colors.primary, fontSize: 11, fontWeight: "800" }}>{detailsOpen ? "Cerrar ficha" : "Ver ficha y enfrentamientos"}</Text>
        <Feather name={detailsOpen ? "chevron-up" : "chevron-down"} size={14} color={colors.primary} />
      </Pressable>
      {detailsOpen ? (
        <View style={{ marginTop: 10, gap: 8 }}>
          <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: "800" }}>FICHA DEL PARTIDO</Text>
          <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>Jornada {match.round ?? "—"} · {formatMatchDate(match.date)} {match.time ?? ""}</Text>
          {homeStanding && awayStanding ? <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>Clasificación actual: {match.homeTeam} #{homeStanding.position} · {homeStanding.points} pts | {match.awayTeam} #{awayStanding.position} · {awayStanding.points} pts</Text> : null}
          {match.venue ? <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>Pabellón: {match.venue}</Text> : null}
          {prediction ? <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>Estimación actual: {match.homeTeam} {prediction.home}% · {match.awayTeam} {prediction.away}% · confianza {prediction.confidence}.</Text> : <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>No hay datos suficientes para estimar este partido.</Text>}
          <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: "800", marginTop: 3 }}>ENFRENTAMIENTOS DE ESTA TEMPORADA</Text>
          {headToHead.length ? <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>{match.homeTeam}: {headToHeadTotals.homeWins} victorias · {match.awayTeam}: {headToHeadTotals.awayWins} · Sets {headToHeadTotals.homeSets}–{headToHeadTotals.awaySets}</Text> : null}
          {headToHead.length ? headToHead.map(({ match: previous, sets }) => <Text key={previous.id} style={{ color: colors.mutedForeground, fontSize: 11 }}>{previous.homeTeam} {sets?.[1]}–{sets?.[2]} {previous.awayTeam} · {formatMatchDate(previous.date)}</Text>) : <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>Todavía no hay enfrentamientos directos finalizados esta temporada.</Text>}
        </View>
      ) : null}
    </View>
  );
}

export default function MatchesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { groupId, favoriteTeam, selectGroup, selectFavoriteTeam } =
    useLeagueSelection();
  const [filter, setFilter] = useState<MatchFilter>("upcoming");
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [teamSearch, setTeamSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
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
  const rounds = useMemo(
    () =>
      Array.from(
        new Set(
          (group?.matches ?? [])
            .map((match) => match.round)
            .filter((round): round is number => round !== null),
        ),
      ).sort((a, b) => a - b),
    [group],
  );
  const matches = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedMatches = (group?.matches ?? []).filter((match) => {
      if (selectedRound !== null && match.round !== selectedRound) return false;
      const query = teamSearch.trim().toLocaleLowerCase("es-ES");
      if (query && !match.homeTeam.toLocaleLowerCase("es-ES").includes(query) && !match.awayTeam.toLocaleLowerCase("es-ES").includes(query)) return false;
      if (filter === "incidents" && match.status !== "postponed" && match.status !== "suspended" && !match.changeNotice) return false;
      if (
        favoriteTeam &&
        match.homeTeam !== favoriteTeam &&
        match.awayTeam !== favoriteTeam
      ) {
        return false;
      }
      if (filter === "results") return match.status === "finished";
      if (filter === "upcoming") {
        if (match.status === "postponed" || match.status === "suspended")
          return true;
        if (match.status === "finished") return false;
        return !match.date || new Date(match.date).getTime() >= today.getTime();
      }
      return true;
    });

    return selectedMatches.sort((a, b) => {
      const first = a.date
        ? new Date(a.date).getTime()
        : Number.MAX_SAFE_INTEGER;
      const second = b.date
        ? new Date(b.date).getTime()
        : Number.MAX_SAFE_INTEGER;
      return filter === "results" ? second - first : first - second;
    });
  }, [filter, favoriteTeam, group, selectedRound, teamSearch]);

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
  const filters: { key: MatchFilter; label: string }[] = [
    { key: "upcoming", label: "Próximos" },
    { key: "results", label: "Resultados" },
    { key: "all", label: "Todos" },
    { key: "incidents", label: "Avisos" },
  ];

  const header = (
    <View>
      <View style={styles.topLine}>
        <View>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>
            FVBCV · TEMPORADA 2026/27
          </Text>
          <View style={styles.titleRow}>
            <View
              style={[styles.titleMark, { backgroundColor: colors.accent }]}
            />
            <Text style={[styles.title, { color: colors.foreground }]}>
              Partidos
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Actualizar partidos"
          testID="refresh-matches"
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
              backgroundColor: data?.stale ? colors.destructive : colors.accent,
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
        onSelectGroup={(nextGroupId) => {
          selectGroup(nextGroupId);
          setSelectedRound(null);
          setFilter("upcoming");
        }}
        onSelectTeam={selectFavoriteTeam}
      />

      <View style={{ marginTop: 12, marginBottom: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 }}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput value={teamSearch} onChangeText={setTeamSearch} placeholder="Buscar equipo en los partidos..." placeholderTextColor={colors.mutedForeground} accessibilityLabel="Buscar equipo en los partidos" returnKeyType="search" style={{ flex: 1, minHeight: 42, color: colors.foreground, fontSize: 13, outlineStyle: "none" as never }} />
          {teamSearch ? <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => setTeamSearch("")}><Feather name="x-circle" size={16} color={colors.mutedForeground} /></Pressable> : null}
        </View>
      </View>
      <View style={styles.roundSection}>
        <View style={styles.roundHeader}>
          <Text
            style={[styles.roundSectionTitle, { color: colors.foreground }]}
          >
            JORNADAS
          </Text>
          <Text style={[styles.roundCount, { color: colors.mutedForeground }]}>
            {selectedRound === null
              ? `${rounds.length} jornadas`
              : `Jornada ${selectedRound} de ${rounds.length}`}
          </Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.roundList}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver todas las jornadas"
            accessibilityState={{ selected: selectedRound === null }}
            testID="round-all"
            onPress={() => {
              setSelectedRound(null);
              setFilter("all");
            }}
            style={[
              styles.roundChip,
              {
                backgroundColor:
                  selectedRound === null ? colors.accent : colors.card,
                borderColor:
                  selectedRound === null ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.roundChipText,
                {
                  color:
                    selectedRound === null
                      ? colors.accentForeground
                      : colors.mutedForeground,
                },
              ]}
            >
              Todas
            </Text>
          </Pressable>
          {rounds.map((round) => {
            const active = selectedRound === round;
            return (
              <Pressable
                key={round}
                accessibilityRole="button"
                accessibilityLabel={`Ver jornada ${round}`}
                accessibilityState={{ selected: active }}
                testID={`round-${round}`}
                onPress={() => {
                  setSelectedRound(round);
                  setFilter("all");
                }}
                style={[
                  styles.roundChip,
                  {
                    backgroundColor: active ? colors.accent : colors.card,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.roundChipText,
                    {
                      color: active
                        ? colors.accentForeground
                        : colors.foreground,
                    },
                  ]}
                >
                  J{round}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={[styles.filterBar, { backgroundColor: colors.secondary }]}>
        {filters.map((item) => {
          const active = filter === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              testID={`match-filter-${item.key}`}
              onPress={() => setFilter(item.key)}
              style={[
                styles.filterItem,
                active && { backgroundColor: colors.accent },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  {
                    color: active
                      ? colors.accentForeground
                      : colors.mutedForeground,
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {favoriteTeam ? (
        <Text
          style={[styles.favoriteCaption, { color: colors.mutedForeground }]}
        >
          Mostrando los partidos de {favoriteTeam}
        </Text>
      ) : null}
    </View>
  );

  const emptyContent = isLoading ? (
    <View style={styles.emptyState}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
        Cargando datos oficiales
      </Text>
      <Text style={[styles.emptyCaption, { color: colors.mutedForeground }]}>
        Consultando calendario y resultados de la federación.
      </Text>
    </View>
  ) : error ? (
    <View style={styles.emptyState}>
      <Feather name="wifi-off" size={26} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
        No se pudieron cargar los partidos
      </Text>
      <Text style={[styles.emptyCaption, { color: colors.mutedForeground }]}>
        Revisa tu conexión e inténtalo otra vez.
      </Text>
      <Pressable
        accessibilityRole="button"
        testID="retry-matches"
        onPress={() => void refetch()}
        style={({ pressed }) => [
          styles.retryButton,
          { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Text style={[styles.retryText, { color: colors.primaryForeground }]}>
          Reintentar
        </Text>
      </Pressable>
    </View>
  ) : (
    <View style={styles.emptyState}>
      <Feather name="calendar" size={26} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
        No hay partidos en esta vista
      </Text>
      <Text style={[styles.emptyCaption, { color: colors.mutedForeground }]}>
        Prueba con otro filtro o cambia de grupo.
      </Text>
    </View>
  );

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
      <FlatList
        data={matches}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <MatchCard match={item} standings={group?.standings ?? []} matches={group?.matches ?? []} />}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyContent}
        ListFooterComponent={
          data ? (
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
                Datos oficiales · Federación de Voleibol de la Comunitat
                Valenciana
              </Text>
              <Feather
                name="external-link"
                size={13}
                color={colors.mutedForeground}
              />
            </Pressable>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshNow()}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom: Platform.OS === "web" ? 118 : 28,
            flexGrow: matches.length === 0 ? 1 : undefined,
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEnabled={
          matches.length > 0 || Boolean(data) || isLoading || Boolean(error)
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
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
  roundSection: {
    marginTop: -4,
    marginBottom: 12,
  },
  roundHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  roundSectionTitle: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  roundCount: {
    fontSize: 10,
    fontWeight: "600",
  },
  roundList: {
    gap: 7,
    paddingRight: 12,
  },
  roundChip: {
    minWidth: 42,
    height: 36,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  roundChipText: {
    fontSize: 11,
    fontWeight: "800",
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
  filterBar: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 4,
    marginTop: 1,
    marginBottom: 14,
  },
  filterItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 9,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
  },
  favoriteCaption: {
    fontSize: 12,
    marginTop: -8,
    marginBottom: 12,
  },
  matchCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 14,
    marginBottom: 11,
    elevation: 1,
  },
  matchMeta: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 14,
  },
  dateCopy: {
    flex: 1,
  },
  round: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  dateText: {
    fontSize: 12,
    marginTop: 3,
    textTransform: "capitalize",
  },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
  },
  teamsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  teamBlock: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 7,
  },
  teamName: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15,
    textAlign: "center",
  },
  scoreBlock: {
    minWidth: 58,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreText: {
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
  },
  setScore: {
    fontSize: 8,
    marginTop: 3,
    maxWidth: 68,
  },
  predictionValue: {
    alignItems: "center",
    marginTop: 1,
    gap: 1,
  },
  predictionPercent: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: "800",
  },
  predictionLabel: {
    fontSize: 8,
    fontWeight: "600",
  },
  predictionInfo: {
    fontSize: 9,
    lineHeight: 14,
    textAlign: "center",
    marginTop: 11,
  },
  changeNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 7,
    marginTop: 12,
  },
  changeNoticeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  venueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 11,
  },
  venueText: {
    fontSize: 11,
    flex: 1,
  },
  emptyState: {
    flex: 1,
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    gap: 9,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 4,
  },
  emptyCaption: {
    fontSize: 13,
    lineHeight: 19,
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
  sourceLink: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    marginTop: 3,
  },
  sourceText: {
    fontSize: 10,
    textAlign: "center",
    flexShrink: 1,
  },
});
