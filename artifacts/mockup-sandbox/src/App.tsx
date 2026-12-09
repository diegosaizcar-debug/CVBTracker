import { useEffect, useState, type ComponentType } from "react";

import { ThemeProvider } from "./theme-context";
import { useTheme } from "./theme-context";

import { modules as discoveredModules } from "./.generated/mockup-components";

type ModuleMap = Record<string, () => Promise<Record<string, unknown>>>;

function _resolveComponent(
  mod: Record<string, unknown>,
  name: string,
): ComponentType | undefined {
  const fns = Object.values(mod).filter(
    (v) => typeof v === "function",
  ) as ComponentType[];
  return (
    (mod.default as ComponentType) ||
    (mod.Preview as ComponentType) ||
    (mod[name] as ComponentType) ||
    fns[fns.length - 1]
  );
}

function PreviewRenderer({
  componentPath,
  modules,
}: {
  componentPath: string;
  modules: ModuleMap;
}) {
  const [Component, setComponent] = useState<ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setComponent(null);
    setError(null);

    async function loadComponent(): Promise<void> {
      const key = `./components/mockups/${componentPath}.tsx`;
      const loader = modules[key];
      if (!loader) {
        setError(`No component found at ${componentPath}.tsx`);
        return;
      }

      try {
        const mod = await loader();
        if (cancelled) {
          return;
        }
        const name = componentPath.split("/").pop()!;
        const comp = _resolveComponent(mod, name);
        if (!comp) {
          setError(
            `No exported React component found in ${componentPath}.tsx\n\nMake sure the file has at least one exported function component.`,
          );
          return;
        }
        setComponent(() => comp);
      } catch (e) {
        if (cancelled) {
          return;
        }

        const message = e instanceof Error ? e.message : String(e);
        setError(`Failed to load preview.\n${message}`);
      }
    }

    void loadComponent();

    return () => {
      cancelled = true;
    };
  }, [componentPath, modules]);

  if (error) {
    return (
      <pre style={{ color: "red", padding: "2rem", fontFamily: "system-ui" }}>
        {error}
      </pre>
    );
  }

  if (!Component) return null;

  return <Component />;
}

function getBasePath(): string {
  return import.meta.env.BASE_URL.replace(/\/$/, "");
}

function getPreviewExamplePath(): string {
  const basePath = getBasePath();
  return `${basePath}/preview/ComponentName`;
}

function Gallery() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-semibold text-gray-900 mb-3">
          Component Preview Server
        </h1>
        <p className="text-gray-500 mb-4">
          This server renders individual components for the workspace canvas.
        </p>
        <p className="text-sm text-gray-400">
          Access component previews at{" "}
          <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">
            {getPreviewExamplePath()}
          </code>
        </p>
      </div>
    </div>
  );
}

function getPreviewPath(): string | null {
  const basePath = getBasePath();
  const { pathname } = window.location;
  const local =
    basePath && pathname.startsWith(basePath)
      ? pathname.slice(basePath.length) || "/"
      : pathname;
  const match = local.match(/^\/preview\/(.+)$/);
  return match ? match[1] : null;
}

function ThemeToggle() {
  const { mode, setMode, themes } = useTheme()

  const themeNames: Record<ThemeMode, string> = {
    light: "Luz",
    dark: "Oscuro",
    retro: "Retro",
    cyberpunk: "Cyberpunk",
    forest: "Bosque",
    "high-contrast": "Alto contraste",
  }

  return (
    <div className="absolute top-4 right-4 flex items-center gap-2">
      <button
        onClick={() => setMode((m) => {
          const modes: ThemeMode[] = ["light", "retro", "cyberpunk", "forest", "high-contrast", "dark"]
          const currentIndex = modes.indexOf(m)
          return modes[(currentIndex + 1) % modes.length]
        })}
        className="rounded-full p-2 transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        aria-label="Cambiar tema"
      >
        <span className="sr-only">Cambiar tema</span>
        <svg
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 6v6l4 2"
          />
        </svg>
      </button>

      <div className="hidden sm:flex items-center gap-2">
        {Object.keys(themes).map((key) => {
          const themeKey = key as ThemeMode
          return (
            <button
              key={key}
              onClick={() => setMode(themeKey as ThemeMode)}
              className=`rounded-md p-1.5 ${mode === themeKey ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/50"}`
              title={themeNames[themeKey]}
              aria-label={themeNames[themeKey]}
            >
              {key}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type ThemeMode = "light" | "dark" | "retro" | "cyberpunk" | "forest" | "high-contrast"

function App() {
  const previewPath = getPreviewPath();

  if (previewPath) {
    return (
      <ThemeProvider>
        <PreviewRenderer
          componentPath={previewPath}
          modules={discoveredModules}
        />
        <ThemeToggle />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <Gallery />
      <ThemeToggle />
    </ThemeProvider>
  )
}

export default App;
