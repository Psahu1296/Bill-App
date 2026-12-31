import React, { useEffect, useState } from "react";
import { CURRENT_VERSION } from "./updater";

interface ReleaseNote {
  version: string;
  date: string;
  changes: string[];
  tag: "latest" | "stable" | "beta";
}

interface GithubRelease {
  tag_name: string;
  published_at: string;
  body?: string;
  prerelease: boolean;
}

const TAG_TONES = {
  latest: "bg-dhaba-success/15 text-dhaba-success",
  beta: "bg-dhaba-warning/15 text-dhaba-warning",
  stable: "bg-dhaba-muted/15 text-dhaba-muted",
} as const;

/** The bullet lines of a release's text, or the whole text when it has none. */
const changesOf = (body?: string) => {
  if (!body) return ["No release notes provided."];
  const bullets = body.split("\n").filter((l) => l.trim().startsWith("-") || l.trim().startsWith("*")).map((l) => l.replace(/^[-*]\s*/, "").trim());
  return bullets.length > 0 ? bullets : [body.trim()];
};

const ReleaseNotes: React.FC = () => {
  const [notes, setNotes] = useState<ReleaseNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch("/api/updates/releases");
        if (!response.ok) throw new Error(`Failed to fetch releases (${response.status})`);
        const json: { data: GithubRelease[] } = await response.json();
        setNotes(json.data.map((release, index) => ({
          version: release.tag_name.replace(/^v/, ""),
          date: new Date(release.published_at).toISOString().split("T")[0],
          changes: changesOf(release.body),
          tag: index === 0 ? "latest" : release.prerelease ? "beta" : "stable",
        })));
      } catch (err) {
        console.error("Error fetching release notes:", err);
        setNotes([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold text-dhaba-text">Release notes</h2>
      {loading ? (
        <p className="text-sm text-dhaba-muted">Loading…</p>
      ) : notes.length === 0 ? (
        <p className="text-sm text-dhaba-muted">No release notes found.</p>
      ) : (
        notes.map((release) => (
          <article key={release.version} className={`surface space-y-1.5 rounded-xl p-4 ${release.version === CURRENT_VERSION ? "ring-1 ring-dhaba-accent/40" : ""}`}>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-sm font-bold text-dhaba-text">v{release.version}</span>
              <span className="mr-auto text-dhaba-muted">{release.date}</span>
              {release.version === CURRENT_VERSION && <span className="font-bold text-dhaba-accent">Installed</span>}
              <span className={`rounded-md px-2 py-0.5 font-bold ${TAG_TONES[release.tag]}`}>{release.tag}</span>
            </div>
            <ul className="list-inside list-disc space-y-1 text-xs text-dhaba-muted">
              {release.changes.map((change, i) => <li key={i} className="whitespace-pre-wrap">{change}</li>)}
            </ul>
          </article>
        ))
      )}
    </section>
  );
};

export default ReleaseNotes;
