import * as React from 'react';
import type { DashboardOverviewStats } from '@autoapply/shared-types';
import { apiRequest, ApiError } from '@/lib/api';
import { listResumesFromIndexedDB } from '@/lib/indexeddb';
import { OverviewPage } from '@/pages/overview-page';
import { useToast } from '@/components/ui/toast';

export function OverviewContainer() {
  const { toast } = useToast();
  const [stats, setStats] = React.useState<DashboardOverviewStats | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [data, localResumes] = await Promise.all([
          apiRequest<{ stats: DashboardOverviewStats }>('/api/overview'),
          listResumesFromIndexedDB().catch(() => []),
        ]);
        if (!active) return;

        // Include local-only resumes stored solely in IndexedDB without double-counting cloud caches
        const cloudIds = new Set(data.stats.recentResumes.map((r) => r.id));
        const localOnly = localResumes
          .filter((r) => r.metadata.storageMode === 'local' && !cloudIds.has(r.id))
          .map((r) => r.metadata);

        setStats({
          ...data.stats,
          totalResumes: data.stats.totalResumes + localOnly.length,
          recentResumes: [...localOnly, ...data.stats.recentResumes].slice(0, 5),
        });
      } catch (err) {
        if (active) {
          toast({
            title: 'Could not load dashboard overview',
            description: err instanceof ApiError ? err.message : undefined,
            variant: 'error',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [toast]);

  return <OverviewPage stats={stats} loading={loading} />;
}
