import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGetCompetition, type Standing } from "@workspace/api-client-react";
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

function predict(home: Standing, away: Standing): number {
  const strength = (team: Standing) => {
    const sets = team.setsFor + team.setsAgainst;
    const points = team.pointsFor + team.pointsAgainst;
    return (team.points / Math.max(1, team.played * 3)) * .45
      + ((team.wins3 + team.wins2) / Math.max(1, team.played)) * .2
      + (sets ? team.setsFor / sets : .5) * .2
      + (points ? team.pointsFor / points : .5) * .15;
  };
  const raw = 1 / (1 + Math.exp(-((strength(home) + .025) - strength(away)) * 7));
  const reliability = Math.min(1, Math.sqrt(Math.min(home.played, away.played) / 8));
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
  const [scenario, setScenario] = useState<Record<string, string>>({});
  const [monthOffset, setMonthOffset] = useState(0);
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
        if (home && away && home.played >= 2 && away.played >= 2 && !byId.has(match.id)) {
          const record = { id: match.id, homeTeam: match.homeTeam, awayTeam: match.awayTeam, homeProbability: predict(home, away), createdAt: new Date().toISOString() };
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

  const upcoming = matches.filter((match) => !["finished", "postponed", "suspended", "bye"].includes(match.status));
  const simulated = sorted.map((standing) => ({ ...standing }));
  for (const match of upcoming) {
    const winner = scenario[match.id];
    if (!winner) continue;
    const home = simulated.find((item) => item.team === match.homeTeam);
    const away = simulated.find((item) => item.team === match.awayTeam);
    if (!home || !away) continue;
    home.played += 1; away.played += 1;
    if (winner === match.homeTeam) {
      home.wins3 += 1; home.points += 3; home.setsFor += 3; home.setsAgainst += 1;
      away.losses0 += 1; away.setsFor += 1; away.setsAgainst += 3;
    } else {
      away.wins3 += 1; away.points += 3; away.setsFor += 3; away.setsAgainst += 1;
      home.losses0 += 1; home.setsFor += 1; home.setsAgainst += 3;
    }
  }
  simulated.sort((a,b) => b.points-a.points || (b.wins3+b.wins2)-(a.wins3+a.wins2) || (b.setsFor-b.setsAgainst)-(a.setsFor-a.setsAgainst));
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

    <Panel title="Simulador de clasificación" subtitle="Marca un ganador en los partidos pendientes para ver una tabla hipotética. No modifica los datos oficiales.">
      <Text style={[styles.muted,{color:colors.mutedForeground}]}>Supuesto simplificado: cada victoria simulada es 3–1 y otorga 3 puntos al ganador y 0 al perdedor.</Text>
      {upcoming.slice(0,12).map((match) => <View key={match.id} style={[styles.scenarioRow,{borderTopColor:colors.border}]}>
        <View style={{flex:1}}><Text style={[styles.scenarioTitle,{color:colors.foreground}]}>{match.homeTeam} – {match.awayTeam}</Text><Text style={[styles.muted,{color:colors.mutedForeground}]}>{match.round ? "Jornada "+match.round : "Próximo partido"}</Text></View>
        {([match.homeTeam,match.awayTeam] as const).map((team) => <Pressable key={team} onPress={() => setScenario((old) => ({...old,[match.id]:old[match.id]===team ? "" : team}))} style={[styles.pick,{backgroundColor:scenario[match.id]===team?colors.accent:colors.secondary}]}><Text numberOfLines={1} style={{fontSize:10,fontWeight:"700",color:scenario[match.id]===team?colors.accentForeground:colors.foreground}}>{team}</Text></Pressable>)}
      </View>)}
      <View style={styles.simHeading}><Text style={[styles.panelTitle,{color:colors.foreground}]}>Clasificación simulada</Text><Pressable onPress={() => setScenario({})}><Text style={{color:colors.primary,fontSize:11,fontWeight:"700"}}>Reiniciar</Text></Pressable></View>
      {simulated.map((team,index) => <View key={team.team} style={[styles.tableRow,{borderTopColor:colors.border}]}><Text style={[styles.position,{color:colors.mutedForeground}]}>{index+1}</Text><Text numberOfLines={1} style={[styles.tableTeam,{color:colors.foreground}]}>{team.team}</Text><Text style={[styles.tablePoints,{color:colors.primary}]}>{team.points} pts</Text></View>)}
    </Panel>

    <Panel title="Calendario mensual" subtitle={calendarMatches.length + " partidos en el mes seleccionado."}>
      <View style={styles.monthNav}><Pressable onPress={() => setMonthOffset((v)=>v-1)}><Feather name="chevron-left" size={22} color={colors.primary}/></Pressable><Text style={[styles.panelTitle,{color:colors.foreground}]}>{calendarDate.toLocaleDateString("es-ES",{month:"long",year:"numeric"})}</Text><Pressable onPress={() => setMonthOffset((v)=>v+1)}><Feather name="chevron-right" size={22} color={colors.primary}/></Pressable></View>
      {calendarMatches.length ? calendarMatches.map((match) => <View key={match.id} style={[styles.calendarRow,{borderTopColor:colors.border}]}><View style={[styles.dayBadge,{backgroundColor:colors.secondary}]}><Text style={[styles.dayText,{color:colors.primary}]}>{new Date(match.date!).getDate()}</Text></View><View style={{flex:1}}><Text style={[styles.scenarioTitle,{color:colors.foreground}]}>{match.homeTeam} – {match.awayTeam}</Text><Text style={[styles.muted,{color:colors.mutedForeground}]}>{match.time ?? "Hora pendiente"} · {match.statusLabel}</Text></View><Text style={[styles.calendarScore,{color:colors.primary}]}>{match.score ?? "vs"}</Text></View>) : <Text style={[styles.muted,{color:colors.mutedForeground}]}>No hay partidos programados para este mes.</Text>}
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
  scenarioRow:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:9,flexDirection:"row",alignItems:"center",gap:5},
  scenarioTitle:{fontSize:11,fontWeight:"700"},
  pick:{maxWidth:78,minWidth:56,paddingHorizontal:7,paddingVertical:8,borderRadius:9,alignItems:"center"},
  simHeading:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},
  tableRow:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:8,flexDirection:"row",alignItems:"center",gap:10},
  position:{width:20,fontSize:11,fontWeight:"800"},
  tableTeam:{flex:1,fontSize:11,fontWeight:"700"},
  tablePoints:{fontSize:11,fontWeight:"800"},
  monthNav:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  calendarRow:{borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:9,flexDirection:"row",alignItems:"center",gap:10},
  dayBadge:{width:34,height:34,borderRadius:10,alignItems:"center",justifyContent:"center"},
  dayText:{fontSize:13,fontWeight:"900"},
  calendarScore:{fontSize:11,fontWeight:"800"},
  accuracyRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},
  accuracyValue:{fontSize:20,fontWeight:"900"},
});
