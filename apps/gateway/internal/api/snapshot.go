package api

import (
	"context"
	"time"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/cache"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
)

// Snapshot collects every tab from the same sanitised values the API serves. It reports false
// when any part is missing or stale, so a degraded state never replaces a good snapshot.
func (s *Server) Snapshot(ctx context.Context) (model.Snapshot, bool) {
	snap := model.Snapshot{AsOf: time.Now().UnixMilli()}
	c, r1, err := s.cluster(ctx)
	if err != nil || r1 == cache.Stale {
		return snap, false
	}
	d, r2, err := s.delivery(ctx)
	if err != nil || r2 == cache.Stale {
		return snap, false
	}
	t, r3, err := cache.Get(ctx, s.Cache, "traffic", func(ctx context.Context) (model.Traffic, error) {
		return s.Store.Traffic(ctx, s.Cfg.SLOPct)
	})
	if err != nil || r3 == cache.Stale {
		return snap, false
	}
	data, r4, err := cache.Get(ctx, s.Cache, "data", s.Store.Data)
	if err != nil || r4 == cache.Stale {
		return snap, false
	}
	snap.Cluster, snap.Delivery, snap.Traffic, snap.Data = c.Cluster, d.Delivery, t, data
	snap.Health = s.health(ctx)
	return snap, snap.Health.Status == "ok"
}
