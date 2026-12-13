import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGetCompetition, type Match, type Standing } from "@workspace/api-client-react";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LeagueControls, TeamLogo } from "@/components/LeagueControls";
import { useLeagueSelection } from "@/contexts/LeagueSelectionContext";
import { useColors } from "@/hooks/useColors";

const HOUR_MS = 60 * 60 * 1000;
const FORECAST_KEY = "cvbtracker.forecast-history.v1";
type Forecast = { id: string; homeTeam: string; awayTeam: string; homeProbability: number; createdAt: string };
type Metric = { label: string; a: number; b: number; format: (value: number) => string; neutral?: boolean };

function parseSets(score: string | null): [number, number] | null {
  const match = score?.match(/^\s*(\d+)\s*[-–:]\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}

type RateSample = { rate: number; count: number };

function recentRate(team: string, matches: Match[]): RateSample | null {
  const values = matches.filter((match) => match.status === "finished" && (match.homeTeam === team || match.awayTeam === team))
    .map((match) => {
      const sets = parseSets(match.score);
      if (!sets || sets[0] === sets[1]) return null;
      return { date: match.date ? new Date(match.date).getTime() : 0, won: match.homeTeam === team ? sets[0] > sets[1] : sets[1] > sets[0] };
    }).filter((item): item is { date: number; won: boolean } => item !== null)
    .sort((a,b) => b.date-a.date).slice(0,5);
  return values.length ? { rate: values.filter((item) => item.won).length / values.length, count: values.length } : null;
}

function venueRate(team: string, matches: Match[], venue: "home" | "away"): RateSample | null {
  const values = matches.filter((match) => match.status === "finished" && (venue === "home" ? match.homeTeam === team : match.awayTeam === team))
    .map((match) => {
      const sets = parseSets(match.score);
      if (!sets || sets[0] === sets[1]) return null;
      return venue === "home" ? sets[0] > sets[1] : sets[1] > sets[0];
    }).filter((item): item is boolean => item !== null);
  return values.length ? { rate: values.filter(Boolean).length / values.length, count: values.length } : null;
}

function strength(team: Standing, matches: Match[], venue: "home" | "away") {
  if (team.played < 2) return null;
  const totalSets = team.setsFor + team.setsAgainst;
  const totalPoints = team.pointsFor + team.pointsAgainst;
  const base = Math.max(0, Math.min(1, team.points / (team.played * 3))) * .45
    + Math.max(0, Math.min(1, (team.wins3 + team.wins2) / team.played)) * .2
    + (totalSets ? team.setsFor / totalSets : .5) * .2
    + (totalPoints ? team.pointsFor / totalPoints : .5) * .15;
  const recent = recentRate(team.team, matches);
  const atVenue = venueRate(team.team, matches, venue);
  let total = base * .8;
  let weight = .8;
  if (recent) { total += recent.rate * .12; weight += .12; }
  if (atVenue) { total += atVenue.rate * .08; weight += .08; }
  return { value: total / weight, recentCount: recent?.count ?? 0, venueCount: atVenue?.count ?? 0 };
}

function predict(home: Standing, away: Standing, matches: Match[]): number | null {
  const homeStrength = strength(home, matches, "home");
  const awayStrength = strength(away, matches, "away");
  if (!homeStrength || !awayStrength) return null;
  const sample = Math.min(home.played, away.played);
  const raw = 1 / (1 + Math.exp(-((homeStrength.value + .025) - awayStrength.value) * 7));
  const reliability = Math.min(1, Math.sqrt(sample / 8));
  return Math.round((.5 + (raw - .5) * reliability) * 100);
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const colors = useColors();
  return <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <View style={styles.panelHeading}><View style={{ flex: 1 }}><Text style={[styles.panelTitle, { color: colors.foreground }]}>{title}</Text>
      {subtitle ? <Text style={[styles.muted, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}</View></View>
    {children}
  </View>;
}

export default function AnalysisScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { groupId, favoriteTeam, selectGroup, selectFavoriteTeam } = useLeagueSelection();
  const { data, isLoading, error } = useGetCompetition({ refresh: false }, { query: {
    refetchInterval: HOUR_MS, refetchIntervalInBackground: false, refetchOnReconnect: true, refetchOnWindowFocus: true,
  }});
  const group = data?.groups.find((item) => item.id === groupId) ?? data?.groups[0];
  const standings = group?.standings ?? [];
  const matches = group?.matches ?? [];
  const sorted = useMemo(() => [...standings].sort((a,b) => a.position-b.position), [standings]);
  const [teamA, setTeamA] = useState<string | null>(null);
  const [teamB, setTeamB] = useState<string | null>(null);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number | null>(null);
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [forecastReady, setForecastReady] = useState(false);

  useEffect(() => {
    if (!sorted.length) return;
    setTeamA((current) => current && sorted.some((item) => item.team === current) ? current : sorted[0].team);
    setTeamB((current) => current && sorted.some((item) => item.team === current) ? current : sorted.find((item) => item.team !== (teamA ?? sorted[0].team))?.team ?? null);
  }, [group?.id, sorted]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(FORECAST_KEY).then((raw) => {
      if (!cancelled) setForecasts(raw ? JSON.parse(raw) as Forecast[] : []);
    }).catch(() => undefined).finally(() => { if (!cancelled) setForecastReady(true); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!forecastReady || !group) return;
    const next = [...forecasts];
    const byId = new Map(next.map((item) => [item.id, item]));
    let added = false;
    for (const match of matches) {
      if (match.status !== "finished" && match.status !== "postponed" && match.status !== "suspended" && match.status !== "bye") {
        const home = standings.find((item) => item.team === match.homeTeam);
        const away = standings.find((item) => item.team === match.awayTeam);
        if (home && away && home.played >= 2 && away.played >= 2 && predict(home, away, matches) !== null && !byId.has(match.id)) {
          const record = { id: match.id, homeTeam: match.homeTeam, awayTeam: match.awayTeam, homeProbability: predict(home, away, matches) ?? 50, createdAt: new Date().toISOString() };
          next.push(record);
          byId.set(match.id, record);
          added = true;
        }
      }
    }
    if (!added) return;
    const bounded = next.slice(-250);
    setForecasts(bounded);
    void AsyncStorage.setItem(FORECAST_KEY, JSON.stringify(bounded));
  }, [forecastReady, group?.id, matches, standings]);

  const comparisonA = sorted.find((item) => item.team === teamA) ?? sorted[0];
  const comparisonB = sorted.find((item) => item.team === teamB && item.team !== comparisonA?.team)
    ?? sorted.find((item) => item.team !== comparisonA?.team);
  const cycleTeam = (side: "a" | "b", delta: number) => {
    if (!sorted.length) return;
    const current = side === "a" ? comparisonA : comparisonB;
    const index = sorted.findIndex((item) => item.team === current?.team);
    const next = sorted[(index + delta + sorted.length) % sorted.length];
    if (side === "a") {
      setTeamA(next.team);
      if (next.team === comparisonB?.team) setTeamB(comparisonA?.team ?? null);
    } else {
      setTeamB(next.team);
      if (next.team === comparisonA?.team) setTeamA(comparisonB?.team ?? null);
    }
  };
  const metrics: Metric[] = comparisonA && comparisonB ? [
    { label: "Puntos", a: comparisonA.points, b: comparisonB.points, format: String },
    { label: "Puntos / partido", a: comparisonA.played ? comparisonA.points / comparisonA.played : 0, b: comparisonB.played ? comparisonB.points / comparisonB.played : 0, format: (v) => v.toFixed(2) },
    { label: "Victorias", a: comparisonA.played ? (comparisonA.wins3 + comparisonA.wins2) / comparisonA.played * 100 : 0, b: comparisonB.played ? (comparisonB.wins3 + comparisonB.wins2) / comparisonB.played * 100 : 0, format: (v) => Math.round(v) + "%" },
    { label: "Ratio de sets", a: comparisonA.setsFor + comparisonA.setsAgainst ? comparisonA.setsFor / (comparisonA.setsFor + comparisonA.setsAgainst) * 100 : 0, b: comparisonB.setsFor + comparisonB.setsAgainst ? comparisonB.setsFor / (comparisonB.setsFor + comparisonB.setsAgainst) * 100 : 0, format: (v) => Math.round(v) + "%" },
    { label: "Partidos jugados", a: comparisonA.played, b: comparisonB.played, format: String, neutral: true },
  ] : [];

  const settled = forecasts.map((forecast) => {
    const match = matches.find((item) => item.id === forecast.id);
    const sets = match?.status === "finished" ? parseSets(match.score) : null;
    if (!sets) return null;
    const actualHomeWon = sets[0] > sets[1];
    return { forecast, correct: (forecast.homeProbability >= 50) === actualHomeWon };
  }).filter((item): item is { forecast: Forecast; correct: boolean } => item !== null);

  const calendarDate = new Date();
  calendarDate.setDate(1);
  calendarDate.setMonth(calendarDate.getMonth() + monthOffset);
  const calendarMatches = matches.filter((match) => {
    if (!match.date) return false;
    const date = new Date(match.date);
    return date.getMonth() === calendarDate.getMonth() && date.getFullYear() === calendarDate.getFullYear();
  }).sort((a,b) => new Date(a.date!).getTime()-new Date(b.date!).getTime());
  const calendarDays = [...new Set(calendarMatches.map((match) => new Date(match.date!).getDate()))].sort((a,b) => a-b);
  const visibleCalendarMatches = selectedCalendarDay === null ? calendarMatches : calendarMatches.filter((match) => new Date(match.date!).getDate() === selectedCalendarDay);

  if (isLoading) return <View style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.accent} size="large" /></View>;
  if (error || !data || !group) return <View style={[styles.center, { backgroundColor: colors.background }]}><Text style={{ color: colors.foreground }}>No se han podido cargar los datos de FVBCV.</Text></View>;

  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingTop: Math.max(insets.top, 16), paddingBottom: 120, gap: 14 }}>
    <View style={styles.top}><View><Text style={[styles.eyebrow, { color: colors.primary }]}>FVBCV · TEMPORADA ACTUAL</Text><Text style={[styles.title, { color: colors.foreground }]}>Análisis</Text></View>
      <Feather name="activity" size={25} color={colors.primary} /></View>
    <LeagueControls groups={data.groups} selectedGroupId={group.id} favoriteTeam={favoriteTeam} onSelectGroup={selectGroup} onSelectTeam={selectFavoriteTeam} />

    <Panel title="Comparador de equipos" subtitle="Elige dos equipos del grupo para comparar sus números.">
      {comparisonA && comparisonB ? <>
        <View style={styles.teamPair}>{(["a","b"] as const).map((side) => { const team = side === "a" ? comparisonA : comparisonB; return <View key={side} style={[styles.teamCard, { backgroundColor: colors.secondary }]}>
          <TeamLogo name={team.team} logo={team.logo} size={36} /><Text numberOfLines={2} style={[styles.teamName, { color: colors.foreground }]}>{team.team}</Text>
          <View style={styles.arrows}><Pressable onPress={() => cycleTeam(side,-1)}><Feather name="chevron-left" size={22} color={colors.primary}/></Pressable><Text style={[styles.muted,{color:colors.mutedForeground}]}>#{team.position}</Text><Pressable onPress={() => cycleTeam(side,1)}><Feather name="chevron-right" size={22} color={colors.primary}/></Pressable></View>
        </View>; })}</View>
        {metrics.map((metric) => { const winner = metric.neutral || metric.a === metric.b ? null : metric.a > metric.b ? "a" : "b"; return <View key={metric.label} style={[styles.metricRow,{borderTopColor:colors.border}]}><Text style={[styles.metricValue,{color:winner==="a"?colors.primary:colors.foreground}]}>{metric.format(metric.a)}</Text><Text style={[styles.metricLabel,{color:colors.mutedForeground}]}>{metric.label}</Text><Text style={[styles.metricValue,{color:winner==="b"?colors.primary:colors.foreground}]}>{metric.format(metric.b)}</Text></View>; })}
      </> : <Text style={{ color: colors.mutedForeground }}>Se necesitan al menos dos equipos.</Text>}
      <Text style={[styles.muted,{color:colors.mutedForeground}]}>La ventaja estadística no garantiza el resultado de un partido.</Text>
    </Panel>

    <Panel title="Calendario mensual" subtitle={calendarMatches.length + " partidos en el mes seleccionado."}>
      <View style={styles.monthNav}><Pressable onPress={() => { setMonthOffset((v)=>v-1); setSelectedCalendarDay(null); }}><Feather name="chevron-left" size={22} color={colors.primary}/></Pressable><Text style={[styles.panelTitle,{color:colors.foreground}]}>{calendarDate.toLocaleDateString("es-ES",{month:"long",year:"numeric"})}</Text><Pressable onPress={() => { setMonthOffset((v)=>v+1); setSelectedCalendarDay(null); }}><Feather name="chevron-right" size={22} color={colors.primary}/></Pressable></View>
      <View style={styles.calendarDays}>
        <Pressable onPress={() => setSelectedCalendarDay(null)} style={[styles.calendarDayButton,{backgroundColor:selectedCalendarDay===null?colors.accent:colors.secondary}]}>
          <Text style={{color:selectedCalendarDay===null?colors.accentForeground:colors.foreground,fontSize:10,fontWeight:"800"}}>Todos</Text>
        </Pressable>
        {calendarDays.map((day) => <Pressable key={day} onPress={() => setSelectedCalendarDay(day)} style={[styles.calendarDayButton,{backgroundColor:selectedCalendarDay===day?colors.accent:colors.secondary}]}>
          <Text style={{color:selectedCalendarDay===day?colors.accentForeground:colors.foreground,fontSize:10,fontWeight:"800"}}>{day}</Text>
        </Pressable>)}
      </View>
      {visibleCalendarMatches.length ? visibleCalendarMatches.map((match) => <View key={match.id} style={[styles.calendarRow,{borderTopColor:colors.border}]}><View style={[styles.dayBadge,{backgroundColor:colors.secondary}]}><Text style={[styles.dayText,{color:colors.primary}]}>{new Date(match.date!).getDate()}</Text></View><View style={{flex:1}}><Text style={[styles.scenarioTitle,{color:colors.foreground}]}>{match.homeTeam} – {match.awayTeam}</Text><Text style={[styles.muted,{color:colors.mutedForeground}]}>{match.time ?? "Hora pendiente"} · {match.statusLabel}</Text></View><Text style={[styles.calendarScore,{color:colors.primary}]}>{match.score ?? "vs"}</Text></View>) : <Text style={[styles.muted,{color:colors.mutedForeground}]}>No hay partidos programados para este mes.</Text>}
    </Panel>

    <Panel title="Precisión de pronósticos" subtitle="Solo cuenta predicciones guardadas antes de que el partido finalice.">
      {!forecastReady ? <ActivityIndicator color={colors.accent}/> : <>
        <View style={styles.accuracyRow}><Text style={[styles.accuracyValue,{color:colors.foreground}]}>{settled.filter((item)=>item.correct).length}/{settled.length}</Text><Text style={[styles.muted,{color:colors.mutedForeground}]}>Aciertos de ganador</Text><Text style={[styles.accuracyValue,{color:colors.primary}]}>{settled.length ? Math.round(settled.filter((item)=>item.correct).length/settled.length*100)+"%" : "—"}</Text></View>
        <Text style={[styles.muted,{color:colors.mutedForeground}]}>{forecasts.length} pronósticos guardados · {settled.length} partidos evaluados. El historial se almacena en este dispositivo.</Text>
      </>}
    </Panel>
  </ScrollView>;
}

const styles = StyleSheet.create({
  center:{flex:1,alignItems:"center",justifyContent:"center",padding:24},
  top:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:2},
  eyebrow:{fontSize:10,fontWeight:"800",letterSpacing:1},
  title:{fontSize:30,fontWeight:"900"},
  panel:{borderWidth:1,borderRadius:16,padding:14,gap:11},
  panelHeading:{flexDirection:"row",alignItems:"center"},
  panelTitle:{fontSize:14,fontWeight:"800"},
  muted:{fontSize:11,lineHeight:16},
  teamPair:{flexDirection:"row",gap:9},
  teamCard:{flex:1,minWidth:0,borderRadius:12,padding:10,alignItems:"center",gap:6},
  teamName:{fontSize:11,fontWeight:"800",textAlign:"center",minHeight:30},
  arrows:{flexDirection:"row",alignItems:"center",gap:12},
  metricRow:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:8,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},
  metricValue:{minWidth:45,textAlign:"center",fontSize:12,fontWeight:"800"},
  metricLabel:{flex:1,textAlign:"center",fontSize:10,fontWeight:"600"},
  monthNav:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  scenarioTitle:{fontSize:11,fontWeight:"700"},
  calendarDays:{flexDirection:"row",flexWrap:"wrap",gap:6},
  calendarDayButton:{minWidth:31,height:30,borderRadius:8,alignItems:"center",justifyContent:"center",paddingHorizontal:8},
  calendarRow:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:9,flexDirection:"row",alignItems:"center",gap:10},
  dayBadge:{width:34,height:34,borderRadius:10,alignItems:"center",justifyContent:"center"},
  dayText:{fontSize:13,fontWeight:"900"},
  calendarScore:{fontSize:11,fontWeight:"800"},
  accuracyRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},
  accuracyValue:{fontSize:20,fontWeight:"900"},
});
