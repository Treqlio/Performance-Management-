export interface PublicStats {
  enabled: boolean;
  title?: string;
  description?: string;
  stats?: { label: string; value: number }[];
}

export async function fetchPublicStats(): Promise<PublicStats> {
  try {
    const response = await fetch("/api/public-stats");
    if (!response.ok) return { enabled: false };
    return (await response.json()) as PublicStats;
  } catch {
    return { enabled: false };
  }
}
