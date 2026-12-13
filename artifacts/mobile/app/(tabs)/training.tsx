import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

type Drill = { name: string; focus: string; dose: string; rest: string; detail: string };
type Position = { id: string; name: string; short: string; role: string; drills: Drill[] };

const POSITIONS: Position[] = [
  { id: "setter", name: "Colocador/a", short: "COLOCADOR", role: "Precisión, toma de decisiones y conexión con los atacantes.", drills: [
    { name: "Toques de colocación a zonas", focus: "Precisión de manos y orientación del cuerpo", dose: "3 × 12 colocaciones", rest: "45 s", detail: "Coloca balones altos y cómodos hacia zona 4, 3 y 2. Prioriza una trayectoria repetible." },
    { name: "Desplazamiento + colocación", focus: "Llegar equilibrado al balón", dose: "3 × 8 repeticiones", rest: "60 s", detail: "Parte desde distintas posiciones, desplázate con pasos cortos y coloca después de frenar y estabilizarte." },
    { name: "Lectura de recepción", focus: "Decisión y distribución", dose: "4 × 6 balones", rest: "60 s", detail: "Un compañero varía la recepción. Decide rápidamente la opción de ataque más cómoda y comunica la llamada." },
  ]},
  { id: "outside", name: "Receptor/a - atacante", short: "RECEPTOR/A", role: "Recepción estable, transición y ataque desde las bandas.", drills: [
    { name: "Recepción a objetivo", focus: "Plataforma y control del primer toque", dose: "4 × 8 balones", rest: "60 s", detail: "Recibe saques dirigidos a distintas zonas e intenta enviar el balón a un objetivo marcado." },
    { name: "Recepción + transición", focus: "Pasar de defender a atacar", dose: "3 × 6 secuencias", rest: "75 s", detail: "Tras recibir, sal de la red, prepara la carrera y completa un ataque controlado." },
    { name: "Ataque a zonas", focus: "Dirección y variedad", dose: "3 × 8 ataques", rest: "60 s", detail: "Alterna diagonal larga, diagonal corta y línea. Busca control antes que máxima potencia." },
  ]},
  { id: "middle", name: "Central", short: "CENTRAL", role: "Lectura del colocador rival, desplazamiento lateral y bloqueo.", drills: [
    { name: "Pasos de bloqueo", focus: "Desplazamiento lateral y cierre", dose: "4 × 5 desplazamientos", rest: "60 s", detail: "Practica pasos cruzados y de ajuste a ambos lados, terminando equilibrado frente a la red." },
    { name: "Lectura y salto de bloqueo", focus: "Timing y manos sobre la red", dose: "3 × 6 saltos", rest: "75 s", detail: "Lee la trayectoria del colocador y salta cuando corresponda. Aterriza con ambos pies y rodillas flexionadas." },
    { name: "Ataque rápido controlado", focus: "Coordinación con el colocador", dose: "3 × 6 ataques", rest: "75 s", detail: "Coordina la carrera con una señal acordada y prioriza el contacto alto y el control." },
  ]},
  { id: "opposite", name: "Opuesto/a", short: "OPUESTO/A", role: "Ataque por zona 2, transición y apoyo en bloqueo.", drills: [
    { name: "Ataque desde zona 2", focus: "Carrera, batida y dirección", dose: "3 × 8 ataques", rest: "60 s", detail: "Trabaja diagonal y línea con colocaciones cómodas. Mantén una carrera constante." },
    { name: "Bloqueo frente a zona 4", focus: "Lectura del atacante rival", dose: "3 × 6 repeticiones", rest: "60 s", detail: "Ajusta tu posición con el central y cierra el espacio entre ambos bloqueadores." },
    { name: "Defensa + contraataque", focus: "Transición rápida y controlada", dose: "3 × 5 secuencias", rest: "75 s", detail: "Defiende un balón dirigido y reorganízate para atacar por zona 2." },
  ]},
  { id: "libero", name: "Líbero", short: "LÍBERO", role: "Lectura, defensa baja, control y comunicación.", drills: [
    { name: "Plataforma a objetivos", focus: "Control de antebrazos", dose: "4 × 8 balones", rest: "45 s", detail: "Recibe balones a derecha, izquierda y al centro. Mantén la plataforma estable y orientada." },
    { name: "Defensa con lectura", focus: "Anticipación y colocación", dose: "4 × 6 balones", rest: "60 s", detail: "Un compañero simula distintas opciones de ataque. Ajusta la posición antes del golpeo y defiende con control." },
    { name: "Cobertura y comunicación", focus: "Organización defensiva", dose: "3 × 6 secuencias", rest: "60 s", detail: "Practica coberturas cortas y profundas, avisando claramente qué balón vas a jugar." },
  ]},
  { id: "universal", name: "Universal", short: "UNIVERSAL", role: "Fundamentos completos para adaptarse a varias funciones.", drills: [
    { name: "Circuito de fundamentos", focus: "Toque, antebrazos y saque", dose: "3 vueltas de 3 min", rest: "90 s", detail: "Alterna colocaciones, pases de antebrazos y saques controlados, manteniendo la técnica." },
    { name: "Ataque desde ambas bandas", focus: "Adaptación y coordinación", dose: "3 × 6 ataques", rest: "60 s", detail: "Realiza ataques sencillos desde zona 4 y zona 2 con colocaciones cómodas." },
    { name: "Defensa y transición", focus: "Continuidad de juego", dose: "3 × 5 secuencias", rest: "75 s", detail: "Defiende un balón, levántate con control y vuelve a colocarte para la siguiente acción." },
  ]},
];

function Card({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>;
}

export default function TrainingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [selectedId, setSelectedId] = useState("setter");
  const [expanded, setExpanded] = useState<number | null>(0);
  const position = useMemo(() => POSITIONS.find((item) => item.id === selectedId) ?? POSITIONS[0], [selectedId]);

  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingTop: Math.max(insets.top, 16), paddingBottom: 120, gap: 14 }}>
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>VOLEIBOL · PLANES POR PUESTO</Text>
        <Text style={[styles.title, { color: colors.foreground }]}>Entrenamientos</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Ejercicios técnicos para cada posición.</Text>
      </View>
      <Feather name="activity" size={27} color={colors.primary} />
    </View>

    <Card>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Elige tu posición</Text>
      <View style={styles.positionGrid}>
        {POSITIONS.map((item) => {
          const active = item.id === selectedId;
          return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => { setSelectedId(item.id); setExpanded(0); }} style={[styles.positionButton, { backgroundColor: active ? colors.accent : colors.secondary, borderColor: active ? colors.accent : colors.border }]}>
            <Text style={[styles.positionLabel, { color: active ? colors.accentForeground : colors.foreground }]}>{item.short}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={[styles.role, { color: colors.mutedForeground }]}>{position.role}</Text>
    </Card>

    <View style={styles.sectionHeading}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Sesión recomendada</Text>
      <Text style={[styles.count, { color: colors.mutedForeground }]}>3 bloques</Text>
    </View>
    <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Empieza con 8–10 min de calentamiento general y movilidad dinámica. Descansa entre bloques.</Text>
    {position.drills.map((drill, index) => {
      const open = expanded === index;
      return <Card key={drill.name}>
        <Pressable onPress={() => setExpanded(open ? null : index)} style={styles.drillHeader} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <View style={[styles.number, { backgroundColor: colors.secondary }]}><Text style={[styles.numberText, { color: colors.primary }]}>{index + 1}</Text></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.drillName, { color: colors.foreground }]}>{drill.name}</Text>
            <Text style={[styles.focus, { color: colors.mutedForeground }]}>{drill.focus}</Text>
          </View>
          <Feather name={open ? "chevron-up" : "chevron-down"} size={19} color={colors.mutedForeground} />
        </Pressable>
        <View style={styles.doseRow}>
          <View style={[styles.dosePill, { backgroundColor: colors.secondary }]}><Feather name="repeat" size={12} color={colors.primary}/><Text style={[styles.doseText, { color: colors.foreground }]}>{drill.dose}</Text></View>
          <View style={[styles.dosePill, { backgroundColor: colors.secondary }]}><Feather name="clock" size={12} color={colors.primary}/><Text style={[styles.doseText, { color: colors.foreground }]}>Pausa {drill.rest}</Text></View>
        </View>
        {open ? <Text style={[styles.detail, { color: colors.mutedForeground }]}>{drill.detail}</Text> : null}
      </Card>;
    })}

    <Card>
      <View style={styles.noteHeader}><Feather name="shield" size={18} color={colors.primary}/><Text style={[styles.sectionTitle, { color: colors.foreground }]}>Entrena con cabeza</Text></View>
      <Text style={[styles.detail, { color: colors.mutedForeground }]}>Ajusta repeticiones y dificultad a tu edad, nivel y experiencia. Prioriza la técnica, hidrátate y para si aparece dolor. Deja al menos un día de recuperación entre sesiones intensas y pide a tu entrenador/a que adapte los ejercicios a tu equipo.</Text>
      <Text style={[styles.detail, { color: colors.mutedForeground, marginTop: 8 }]}>Termina con 5–8 min suaves de vuelta a la calma. Estos bloques son una guía general, no sustituyen la planificación de tu entrenador/a.</Text>
    </Card>
  </ScrollView>;
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 3 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  title: { fontSize: 31, fontWeight: "800", letterSpacing: -0.7, marginTop: 3 },
  subtitle: { fontSize: 12, lineHeight: 18 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 15, fontWeight: "800" },
  count: { fontSize: 11, fontWeight: "700" },
  positionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  positionButton: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10 },
  positionLabel: { fontSize: 10, fontWeight: "800" },
  role: { fontSize: 12, lineHeight: 18 },
  drillHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  number: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  numberText: { fontSize: 13, fontWeight: "900" },
  drillName: { fontSize: 14, fontWeight: "800" },
  focus: { fontSize: 11, lineHeight: 16 },
  doseRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginLeft: 40 },
  dosePill: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  doseText: { fontSize: 10, fontWeight: "700" },
  detail: { fontSize: 12, lineHeight: 19 },
  noteHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
});
