import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { paletteOptions, type PaletteId } from "@/constants/colors";

const STORAGE_KEY = "mi-liga-cvb-palette";
const paletteIds = new Set<string>(paletteOptions.map((option) => option.id));

type ThemePreferenceValue = {
  paletteId: PaletteId;
  isReady: boolean;
  storageError: string | null;
  selectPalette: (paletteId: PaletteId) => Promise<void>;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

export function ThemePreferenceProvider({
  children,
}: React.PropsWithChildren) {
  const [paletteId, setPaletteId] = useState<PaletteId>("cancha");
  const [isReady, setIsReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((storedPalette) => {
        if (!active) return;
        if (storedPalette && paletteIds.has(storedPalette)) {
          setPaletteId(storedPalette as PaletteId);
        }
        setIsReady(true);
      })
      .catch((error: unknown) => {
        console.warn("No se pudo cargar la paleta guardada.", error);
        if (!active) return;
        setStorageError("No se pudo leer el color guardado en este dispositivo.");
        setIsReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectPalette = useCallback(async (nextPalette: PaletteId) => {
    await AsyncStorage.setItem(STORAGE_KEY, nextPalette);
    setPaletteId(nextPalette);
    setStorageError(null);
  }, []);

  const value = useMemo(
    () => ({ paletteId, isReady, storageError, selectPalette }),
    [paletteId, isReady, storageError, selectPalette],
  );

  return (
    <ThemePreferenceContext.Provider value={value}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useThemePreference() {
  const context = useContext(ThemePreferenceContext);
  if (!context) {
    throw new Error(
      "useThemePreference debe usarse dentro de ThemePreferenceProvider.",
    );
  }
  return context;
}
