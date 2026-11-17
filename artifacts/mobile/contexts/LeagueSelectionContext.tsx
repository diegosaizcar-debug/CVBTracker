import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "mi-liga-cvb-selection";

type Selection = {
  groupId: string;
  favoriteTeam: string | null;
};

type LeagueSelectionValue = Selection & {
  selectGroup: (groupId: string) => void;
  selectFavoriteTeam: (team: string | null) => void;
};

const LeagueSelectionContext = createContext<LeagueSelectionValue | null>(null);

export function LeagueSelectionProvider({ children }: React.PropsWithChildren) {
  const [selection, setSelection] = useState<Selection>({
    groupId: "1",
    favoriteTeam: null,
  });

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (!value) return;
        const saved: unknown = JSON.parse(value);
        if (
          typeof saved === "object" &&
          saved !== null &&
          "groupId" in saved &&
          typeof saved.groupId === "string" &&
          "favoriteTeam" in saved &&
          (typeof saved.favoriteTeam === "string" || saved.favoriteTeam === null)
        ) {
          setSelection({
            groupId: saved.groupId,
            favoriteTeam: saved.favoriteTeam,
          });
        }
      })
      .catch((error: unknown) => {
        console.warn("No se pudo recuperar el equipo favorito guardado.", error);
      });
  }, []);

  const persist = (next: Selection) => {
    setSelection(next);
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(
      (error: unknown) => {
        console.warn("No se pudo guardar la selección de equipo.", error);
      },
    );
  };

  const value = useMemo<LeagueSelectionValue>(
    () => ({
      ...selection,
      selectGroup: (groupId) => persist({ groupId, favoriteTeam: null }),
      selectFavoriteTeam: (favoriteTeam) =>
        persist({ ...selection, favoriteTeam }),
    }),
    [selection],
  );

  return (
    <LeagueSelectionContext.Provider value={value}>
      {children}
    </LeagueSelectionContext.Provider>
  );
}

export function useLeagueSelection() {
  const context = useContext(LeagueSelectionContext);
  if (!context) {
    throw new Error("useLeagueSelection debe usarse dentro de su proveedor.");
  }
  return context;
}
